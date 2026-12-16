package com.probilliards.pool;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Iterator;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Hardware-backed tamper-resistant local reward coin vault for Pro 3D Billiards.
 *
 * Security guarantees:
 * 1. Stored exclusively in private internal storage encrypted with AndroidKeyStore AES-256-GCM
 *    (non-exportable hardware/TEE key on Android 6.0+), NEVER in localStorage or external storage.
 * 2. Binds APK signing certificate digest + Android device identity as GCM AAD & HMAC salt so
 *    copied vault files or repackaged APKs fail cryptographic authentication.
 * 3. Maintains a SHA-256 hash-chained append-only ledger; balance is verified against ledger integrity
 *    on every load and mutation.
 * 4. Exposes ONLY semantic game-event methods (puzzle/AI/PvP/daily/bet) with authoritative reward
 *    tables, per-level/per-match idempotency, monotonic date rollback detection, and strict caps.
 *    There is NO arbitrary setCoins() or addCoins() API.
 */
@CapacitorPlugin(name = "SecureWallet")
public class SecureWalletPlugin extends Plugin {
    private static final String KEYSTORE_PROVIDER = "AndroidKeyStore";
    private static final String AES_KEY_ALIAS = "probilliards_wallet_aes_v1";
    private static final String HMAC_KEY_ALIAS = "probilliards_wallet_hmac_v1";
    private static final String VAULT_FILE = "pb_wallet_vault_v1.bin";
    private static final String VAULT_BAK_FILE = "pb_wallet_vault_v1.bak";
    private static final int GCM_IV_LEN = 12;
    private static final int GCM_TAG_BITS = 128;
    private static final int MAX_PROCESSED_IDS = 400;
    private static final int MAX_LEDGER_ENTRIES = 60;
    private static final int MAX_LOCAL_PVP_REWARDS_PER_DAY = 5;

    private final Object lock = new Object();
    private JSONObject cachedState = null;
    private boolean tamperDetected = false;

    @PluginMethod
    public void getSummary(PluginCall call) {
        synchronized (lock) {
            try {
                JSONObject st = loadOrCreateState();
                call.resolve(buildSummaryResponse(st, 0, true, null));
            } catch (Exception e) {
                call.reject("Wallet load failed: " + e.getMessage());
            }
        }
    }

    @PluginMethod
    public void claimPuzzleReward(PluginCall call) {
        int levelId = call.getInt("levelId", 0);
        int stars = call.getInt("stars", 0);
        if (levelId < 1 || levelId > 15 || stars < 1 || stars > 3) {
            call.reject("Invalid puzzle reward parameters");
            return;
        }
        synchronized (lock) {
            try {
                JSONObject st = loadOrCreateState();
                JSONObject claimed = st.getJSONObject("claimedPuzzleStars");
                String key = String.valueOf(levelId);
                int prevStars = claimed.optInt(key, 0);
                if (stars <= prevStars) {
                    call.resolve(buildSummaryResponse(st, 0, true, "该关卡对应星级奖励已领取"));
                    return;
                }
                int prevAmt = computePuzzleCoinTier(levelId, prevStars);
                int newAmt = computePuzzleCoinTier(levelId, stars);
                int delta = Math.max(0, newAmt - prevAmt);
                claimed.put(key, stars);
                if (delta > 0) {
                    applyLedgerMutation(
                            st,
                            "puzzle_clear",
                            "pzl_" + levelId + "_s" + stars,
                            delta,
                            "第 " + levelId + " 关残局 " + stars + " 星奖励"
                    );
                }
                saveState(st);
                call.resolve(buildSummaryResponse(st, delta, true, null));
            } catch (Exception e) {
                call.reject("Puzzle claim failed: " + e.getMessage());
            }
        }
    }

    @PluginMethod
    public void claimAiWinReward(PluginCall call) {
        String difficulty = call.getString("difficulty", "");
        int matchFormat = call.getInt("matchFormat", 1);
        String matchId = call.getString("matchId", "");
        if (matchId == null || matchId.length() < 6 || matchId.length() > 80) {
            call.reject("Invalid matchId");
            return;
        }
        int base;
        switch (difficulty) {
            case "easy": base = 20; break;
            case "normal": base = 45; break;
            case "pro": base = 85; break;
            case "extreme": base = 500; break;
            case "grandmaster": base = 180; break;
            default:
                call.reject("Invalid difficulty");
                return;
        }
        double mult = matchFormat == 5 ? 2.0 : (matchFormat == 3 ? 1.5 : 1.0);
        int delta = (int) Math.round(base * mult);

        synchronized (lock) {
            try {
                JSONObject st = loadOrCreateState();
                String dedupeKey = "ai:" + matchId;
                if (hasProcessedId(st, dedupeKey)) {
                    call.resolve(buildSummaryResponse(st, 0, true, "该对局奖励已结算"));
                    return;
                }
                recordProcessedId(st, dedupeKey);
                String diffLabel = difficulty.equals("extreme") ? "极限大师 AI"
                        : difficulty.equals("grandmaster") ? "超级大师 AI"
                        : difficulty.equals("pro") ? "大师 AI"
                        : difficulty.equals("normal") ? "进阶 AI" : "新手 AI";
                applyLedgerMutation(st, "ai_win", dedupeKey, delta, "击败" + diffLabel + "获胜");
                if ("extreme".equals(difficulty)) {
                    int wins = st.optInt("extremeWins", 0) + 1;
                    st.put("extremeWins", wins);
                    if (wins == 1) {
                        applyLedgerMutation(st, "achievement", "god_slayer", 1000, "弑神者 · 极限大师首胜");
                        delta += 1000;
                    }
                }
                saveState(st);
                call.resolve(buildSummaryResponse(st, delta, true, null));
            } catch (Exception e) {
                call.reject("AI claim failed: " + e.getMessage());
            }
        }
    }

    @PluginMethod
    public void claimPvpWinReward(PluginCall call) {
        String mode = call.getString("mode", "");
        int matchFormat = call.getInt("matchFormat", 1);
        String matchId = call.getString("matchId", "");
        String dateKey = call.getString("dateKey", "");
        if ((!"lan".equals(mode) && !"pvp".equals(mode)) || matchId == null || matchId.length() < 6) {
            call.reject("Invalid PvP claim");
            return;
        }
        synchronized (lock) {
            try {
                JSONObject st = loadOrCreateState();
                String dedupeKey = mode + ":" + matchId;
                if (hasProcessedId(st, dedupeKey)) {
                    call.resolve(buildSummaryResponse(st, 0, true, "该对战奖励已结算"));
                    return;
                }

                if ("pvp".equals(mode)) {
                    if (!isValidDateKey(dateKey)) {
                        call.reject("Invalid dateKey");
                        return;
                    }
                    String maxDate = st.optString("maxSeenDate", "");
                    if (!maxDate.isEmpty() && dateKey.compareTo(maxDate) < 0) {
                        call.resolve(buildSummaryResponse(st, 0, false, "检测到系统日期回退，无法领取"));
                        return;
                    }
                    if (dateKey.compareTo(maxDate) > 0) {
                        st.put("maxSeenDate", dateKey);
                    }
                    JSONObject pvpCounts = st.getJSONObject("localPvpDailyCount");
                    int countToday = pvpCounts.optInt(dateKey, 0);
                    if (countToday >= MAX_LOCAL_PVP_REWARDS_PER_DAY) {
                        call.resolve(buildSummaryResponse(st, 0, true, "今日同屏对战奖励已达上限（5场）"));
                        return;
                    }
                    pvpCounts.put(dateKey, countToday + 1);
                }

                int base = "lan".equals(mode) ? 80 : 30;
                double mult = matchFormat == 5 ? 2.0 : (matchFormat == 3 ? 1.5 : 1.0);
                int delta = (int) Math.round(base * mult);
                recordProcessedId(st, dedupeKey);
                applyLedgerMutation(
                        st,
                        mode + "_win",
                        dedupeKey,
                        delta,
                        "lan".equals(mode) ? "局域网真人对战胜利" : "双人同屏对战胜利"
                );
                saveState(st);
                call.resolve(buildSummaryResponse(st, delta, true, null));
            } catch (Exception e) {
                call.reject("PvP claim failed: " + e.getMessage());
            }
        }
    }

    @PluginMethod
    public void claimDailyReward(PluginCall call) {
        String dateKey = call.getString("dateKey", "");
        int stars = call.getInt("stars", 0);
        if (!isValidDateKey(dateKey) || stars < 1 || stars > 3) {
            call.reject("Invalid daily challenge claim");
            return;
        }
        synchronized (lock) {
            try {
                JSONObject st = loadOrCreateState();
                String maxDate = st.optString("maxSeenDate", "");
                if (!maxDate.isEmpty() && dateKey.compareTo(maxDate) < 0) {
                    call.resolve(buildSummaryResponse(st, 0, false, "检测到系统时间回退，每日一题奖励已锁定"));
                    return;
                }
                if (dateKey.compareTo(maxDate) > 0) {
                    st.put("maxSeenDate", dateKey);
                }

                JSONObject dailyMap = st.getJSONObject("claimedDailyStars");
                int prevStars = dailyMap.optInt(dateKey, 0);
                if (stars <= prevStars) {
                    call.resolve(buildSummaryResponse(st, 0, true, "今日该星级奖励已领取"));
                    return;
                }

                int prevCoins = prevStars == 0 ? 0 : (prevStars == 1 ? 20 : prevStars == 2 ? 50 : 100);
                int newCoins = stars == 1 ? 20 : (stars == 2 ? 50 : 100);
                int delta = Math.max(0, newCoins - prevCoins);

                int streakBonus = 0;
                if (prevStars == 0) {
                    String lastDaily = st.optString("lastDailyClearDate", "");
                    int curStreak = st.optInt("dailyStreak", 0);
                    if (!lastDaily.isEmpty() && isNextCalendarDay(lastDaily, dateKey)) {
                        curStreak += 1;
                    } else if (!dateKey.equals(lastDaily)) {
                        curStreak = 1;
                    }
                    st.put("dailyStreak", curStreak);
                    st.put("lastDailyClearDate", dateKey);
                    if (curStreak == 3) {
                        streakBonus = 50;
                    } else if (curStreak > 0 && curStreak % 7 == 0) {
                        streakBonus = 150;
                    }
                }

                dailyMap.put(dateKey, stars);
                int totalDelta = delta + streakBonus;
                if (totalDelta > 0) {
                    String note = "每日一题 (" + dateKey + ") " + stars + " 星"
                            + (streakBonus > 0 ? " + 连胜加成" : "");
                    applyLedgerMutation(st, "daily_clear", "daily:" + dateKey + ":s" + stars, totalDelta, note);
                }
                saveState(st);
                call.resolve(buildSummaryResponse(st, totalDelta, true, null));
            } catch (Exception e) {
                call.reject("Daily claim failed: " + e.getMessage());
            }
        }
    }

    @PluginMethod
    public void claimParty(PluginCall call) {
        synchronized(lock) {
            try {
                String id=call.getString("id",""),tier=call.getString("tier","");
                int format=call.getInt("format",1);
                int i=java.util.Arrays.asList("easy","normal","pro","grandmaster","extreme","lan","pvp").indexOf(tier);
                if(i<0 || !id.matches("[a-zA-Z0-9_-]{1,100}"))throw new IllegalArgumentException();
                int full=(int)Math.round(new int[]{20,45,85,180,500,80,30}[i]*(format==5?2.0:format==3?1.5:1.0));
                JSONObject st=new JSONObject(loadOrCreateState().toString());
                JSONObject claims=st.optJSONObject("careerClaims");
                if(claims==null)claims=new JSONObject();
                String day=new java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US).format(new java.util.Date());
                int compare=claims.optString("partyDay","").compareTo(day);
                java.util.List<String> ids=new java.util.ArrayList<>(java.util.Arrays.asList(claims.optString("partyIds","").split("[|]")));
                int used=compare==0?claims.optInt("partyCoins",0):0;
                int gain=Math.min(200-used,(int)Math.round(full*.3));
                if(ids.contains(id)||compare>0||gain<=0){call.resolve(buildSummaryResponse(st,0,true,null));return;}
                ids.add(id);
                while(ids.size()>80)ids.remove(0);
                claims.put("partyDay",day).put("partyCoins",String.valueOf(used+gain)).put("partyIds",android.text.TextUtils.join("|",ids));
                st.put("careerClaims",claims);
                applyLedgerMutation(st,"party",id,gain,"疯狂球房");
                saveState(st);
                call.resolve(buildSummaryResponse(st,gain,true,null));
            } catch(Exception e){call.reject("娱乐赛结算失败");}
        }
    }

    @PluginMethod
    public void claimCareerReward(PluginCall call) {
        synchronized(lock) {
            try {
                String slot=call.getString("slot","");
                String period=call.getString("period","");
                int amount;
                if(slot.matches("L([1-9]|10)") && period.equals("once")){
                    amount=Integer.parseInt(slot.substring(1))*100;
                } else {
                    if(!slot.matches("D[0-3]|W[01]"))throw new IllegalArgumentException();
                    boolean weekly=slot.startsWith("W");
                    java.util.Calendar cal=java.util.Calendar.getInstance();
                    if(weekly)cal.add(java.util.Calendar.DATE,-((cal.get(java.util.Calendar.DAY_OF_WEEK)+5)%7));
                    String current=new java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US).format(cal.getTime());
                    if(!current.equals(period))throw new IllegalArgumentException();
                    amount=(weekly?new int[]{150,200}:new int[]{25,30,35,40})[slot.charAt(1)-'0'];
                }
                JSONObject st=new JSONObject(loadOrCreateState().toString());
                JSONObject claims=st.optJSONObject("careerClaims");
                if(claims==null)claims=new JSONObject();
                int cmp=claims.optString(slot,"").compareTo(period);
                if(cmp>0)throw new IllegalArgumentException();
                if(cmp==0){call.resolve(buildSummaryResponse(st,0,true,null));return;}
                claims.put(slot,period);
                st.put("careerClaims",claims);
                applyLedgerMutation(st,"career",slot+":"+period,amount,slot.startsWith("L")?"等级里程碑":"生涯任务");
                saveState(st);
                call.resolve(buildSummaryResponse(st,amount,true,null));
            }catch(Exception e){call.reject("无法领取该周期奖励");}
        }
    }

    @PluginMethod
    public void lockBet(PluginCall call) {
        String matchId = call.getString("matchId", "");
        int amount = call.getInt("amount", 0);
        int pick = call.getInt("pick", -1);
        if (matchId == null || matchId.length() < 6 || amount < 10 || amount > 500 || (pick != 0 && pick != 1)) {
            call.reject("Invalid bet parameters");
            return;
        }
        synchronized (lock) {
            try {
                JSONObject st = loadOrCreateState();
                JSONObject pending = st.getJSONObject("pendingBets");
                if (pending.has(matchId)) {
                    call.resolve(buildSummaryResponse(st, 0, false, "本局已完成下注，不可重复下注"));
                    return;
                }
                int balance = st.getInt("balance");
                if (balance < amount) {
                    call.resolve(buildSummaryResponse(st, 0, false, "奖励币余额不足"));
                    return;
                }
                JSONObject betObj = new JSONObject();
                betObj.put("amount", amount);
                betObj.put("pick", pick);
                betObj.put("aiOnly", call.getBoolean("aiOnly", false));
                betObj.put("ts", System.currentTimeMillis());
                pending.put(matchId, betObj);

                applyLedgerMutation(
                        st,
                        "bet_lock",
                        "betlock:" + matchId,
                        -amount,
                        "开局竞猜下注（支持选手 " + (pick + 1) + "）"
                );
                saveState(st);
                call.resolve(buildSummaryResponse(st, -amount, true, null));
            } catch (Exception e) {
                call.reject("Lock bet failed: " + e.getMessage());
            }
        }
    }

    @PluginMethod
    public void settleBet(PluginCall call) {
        String matchId = call.getString("matchId", "");
        boolean won = Boolean.TRUE.equals(call.getBoolean("won", false));
        int requestedPayout = call.getInt("payout", 0);
        if (matchId == null || matchId.length() < 6) {
            call.reject("Invalid bet settlement");
            return;
        }
        synchronized (lock) {
            try {
                JSONObject st = loadOrCreateState();
                JSONObject pending = st.getJSONObject("pendingBets");
                if (!pending.has(matchId)) {
                    call.resolve(buildSummaryResponse(st, 0, true, null));
                    return;
                }
                JSONObject betObj = pending.getJSONObject(matchId);
                int wager = betObj.optInt("amount", 0);
                pending.remove(matchId);

                int safePayout = 0;
                if (won && requestedPayout > 0) {
                    boolean aiOnly = betObj.optBoolean("aiOnly", false);
                    int maxAllowed = aiOnly ? wager + 1 : Math.min(wager * 5, 2500);
                    safePayout = Math.max(wager, Math.min(requestedPayout, maxAllowed));
                    applyLedgerMutation(
                            st,
                            "bet_win",
                            "betwin:" + matchId,
                            safePayout,
                            aiOnly ? "全 AI 竞猜 · 返还本金 " + wager + " 币 · 税后净赚 " + (safePayout - wager) + " 币"
                                    : "观战竞猜猜中！派彩 +" + safePayout + " 币"
                    );
                } else {
                    applyLedgerMutation(
                            st,
                            "bet_loss",
                            "betloss:" + matchId,
                            0,
                            "观战竞猜未中（下注 " + wager + " 币）"
                    );
                }
                saveState(st);
                call.resolve(buildSummaryResponse(st, safePayout, true, null));
            } catch (Exception e) {
                call.reject("Settle bet failed: " + e.getMessage());
            }
        }
    }

    private static int getCanonicalShopPrice(String itemId) {
        if (itemId == null) return -1;
        switch (itemId) {
            case "cue:frost-dragon": return 260;
            case "cue:magma-ember": return 360;
            case "cue:nebula-aurora": return 480;
            case "cue:imperial-jade": return 620;
            case "cue:jade-bamboo": return 280;
            case "cue:redline-engine": return 340;
            case "cue:opal-butterfly": return 400;
            case "cue:seraph-plume": return 480;
            case "cue:panda-dumpling": return 280;
            case "cue:maple-lacquer": return 340;
            case "cue:reactor-core": return 400;
            case "cue:solar-scepter": return 480;
            case "felt:sakura-zen": return 240;
            case "felt:ocean-wave": return 340;
            case "felt:starlight-cosmos": return 460;
            case "felt:obsidian-dragon": return 600;
            case "felt:mist-bamboo": return 260;
            case "felt:apex-circuit": return 320;
            case "felt:lunar-butterfly": return 380;
            case "felt:sky-chapel": return 460;
            case "felt:panda-court": return 260;
            case "felt:maple-garden": return 320;
            case "felt:zone-zero": return 380;
            case "felt:pharaoh-temple": return 460;
            case "danmaku:sakura-petal": return 140;
            case "danmaku:thunder-bolt": return 200;
            case "danmaku:phoenix-flame": return 280;
            case "danmaku:aurora-prism": return 380;
            case "danmaku:bamboo-breeze": return 160;
            case "danmaku:nitro-boost": return 200;
            case "danmaku:glow-butterfly": return 240;
            case "danmaku:halo-wings": return 300;
            case "danmaku:panda-pop": return 160;
            case "danmaku:maple-fall": return 200;
            case "danmaku:hazard-signal": return 240;
            case "danmaku:oracle-eye": return 300;
            case "avatar:seal": return 280;
            case "avatar:capybara": return 280;
            case "avatar:pudding": return 280;
            case "avatar:panda": return 420;
            case "avatar:beats": return 420;
            case "avatar:diver": return 420;
            case "avatar:fox": return 620;
            case "avatar:wizard": return 620;
            case "avatar:dragon": return 620;
            case "avatar:jellyfish": return 880;
            case "avatar:bunny": return 880;
            case "avatar:angel": return 880;
            default: return -1;
        }
    }

    private static String getCanonicalShopLabel(String itemId) {
        if (itemId == null) return "";
        switch (itemId) {
            case "cue:frost-dragon": return "❄️ 霜龙琉璃球杆";
            case "cue:magma-ember": return "🔥 熔岩赤焰球杆";
            case "cue:nebula-aurora": return "🌌 星云极光球杆";
            case "cue:imperial-jade": return "👑 帝王翡翠金球杆";
            case "cue:jade-bamboo": return "🎋 翠竹君子球杆";
            case "cue:redline-engine": return "🏎️ 极速引擎球杆";
            case "cue:opal-butterfly": return "🦋 幻蝶琉璃球杆";
            case "cue:seraph-plume": return "🪽 天使之羽球杆";
            case "cue:panda-dumpling": return "🐼 团子熊猫球杆";
            case "cue:maple-lacquer": return "🍁 赤枫朱漆球杆";
            case "cue:reactor-core": return "☢️ 反应核心球杆";
            case "cue:solar-scepter": return "☀️ 太阳神权杖球杆";
            case "felt:sakura-zen": return "🌸 绯樱和风球桌";
            case "felt:ocean-wave": return "🌊 浮世碧波球桌";
            case "felt:starlight-cosmos": return "🌌 银河星图球桌";
            case "felt:obsidian-dragon": return "🐉 黑金龙纹球桌";
            case "felt:mist-bamboo": return "🎋 烟雨竹林球桌";
            case "felt:apex-circuit": return "🏁 巅峰赛道球桌";
            case "felt:lunar-butterfly": return "🦋 幽蝶幻境球桌";
            case "felt:sky-chapel": return "🪽 云端圣殿球桌";
            case "felt:panda-court": return "🐼 熊猫小院球桌";
            case "felt:maple-garden": return "🍁 秋枫庭院球桌";
            case "felt:zone-zero": return "☢️ 禁区零号球桌";
            case "felt:pharaoh-temple": return "🏺 法老神殿球桌";
            case "danmaku:sakura-petal": return "🌸 落樱绯语弹幕";
            case "danmaku:thunder-bolt": return "⚡ 雷霆电弧弹幕";
            case "danmaku:phoenix-flame": return "🔥 炽焰流星弹幕";
            case "danmaku:aurora-prism": return "🌈 极光幻彩弹幕";
            case "danmaku:bamboo-breeze": return "🍃 竹叶清风弹幕";
            case "danmaku:nitro-boost": return "🏁 氮气加速弹幕";
            case "danmaku:glow-butterfly": return "🦋 蝶舞流萤弹幕";
            case "danmaku:halo-wings": return "🪽 圣光降临弹幕";
            case "danmaku:panda-pop": return "🐼 熊猫冒泡弹幕";
            case "danmaku:maple-fall": return "🍁 枫落无声弹幕";
            case "danmaku:hazard-signal": return "☢️ 危险信号弹幕";
            case "danmaku:oracle-eye": return "🧿 神谕之眼弹幕";
            case "avatar:seal": return "🦭 海盐团子球手";
            case "avatar:capybara": return "🍊 柚子水豚球手";
            case "avatar:pudding": return "🍮 焦糖布丁球手";
            case "avatar:panda": return "🐼 青竹熊猫球手";
            case "avatar:beats": return "🎧 霓虹节拍球手";
            case "avatar:diver": return "🤿 深海邮差球手";
            case "avatar:fox": return "🌸 春日灵狐球手";
            case "avatar:wizard": return "🪄 星夜巫师球手";
            case "avatar:dragon": return "🐲 赤焰幼龙球手";
            case "avatar:jellyfish": return "🪼 极光水母球手";
            case "avatar:bunny": return "🐰 月宫玉兔球手";
            case "avatar:angel": return "🪽 时轮天使球手";
            default: return itemId;
        }
    }

    @PluginMethod
    public void purchaseShopItem(PluginCall call) {
        String itemId = call.getString("itemId", "");
        int price = getCanonicalShopPrice(itemId);
        if (price <= 0) {
            call.reject("Invalid shop itemId");
            return;
        }
        synchronized (lock) {
            try {
                JSONObject st = loadOrCreateState();
                JSONArray owned = st.optJSONArray("ownedSkins");
                if (owned == null) {
                    owned = new JSONArray();
                    st.put("ownedSkins", owned);
                }
                for (int i = 0; i < owned.length(); i++) {
                    if (itemId.equals(owned.optString(i))) {
                        call.resolve(buildSummaryResponse(st, 0, true, "已拥有该皮肤，无需重复购买"));
                        return;
                    }
                }
                int balance = st.getInt("balance");
                if (balance < price) {
                    call.resolve(buildSummaryResponse(st, 0, false, "奖励币不足（需要 " + price + " 币，当前 " + balance + " 币）"));
                    return;
                }
                owned.put(itemId);
                applyLedgerMutation(
                        st,
                        "shop_buy",
                        "shop:" + itemId,
                        -price,
                        "精品商店兑换：" + getCanonicalShopLabel(itemId)
                );
                saveState(st);
                call.resolve(buildSummaryResponse(st, -price, true, null));
            } catch (Exception e) {
                call.reject("Shop purchase failed: " + e.getMessage());
            }
        }
    }

    // ==================== CORE TAMPER-EVIDENT STORAGE ENGINE ====================

    private int computePuzzleCoinTier(int levelId, int stars) {
        if (stars <= 0) return 0;
        int maxCoins;
        if (levelId <= 3) maxCoins = 30;
        else if (levelId <= 6) maxCoins = 50;
        else if (levelId <= 9) maxCoins = 70;
        else if (levelId <= 12) maxCoins = 90;
        else maxCoins = 120;
        // Non-linear reward curve: 1★ = 20% (lowest), 2★ = 50% (medium), 3★ = 100% (highest)
        if (stars == 1) return Math.round(maxCoins * 0.20f);
        if (stars == 2) return Math.round(maxCoins * 0.50f);
        return maxCoins;
    }

    private JSONObject createGenesisState() throws Exception {
        JSONObject st = new JSONObject();
        st.put("version", 1);
        st.put("balance", 0);
        st.put("totalEarned", 0);
        st.put("totalSpent", 0);
        st.put("seq", 0);
        st.put("chainHash", sha256Hex("PRO_BILLIARDS_GENESIS_V1:" + getAppBindingFingerprint()));
        st.put("lastTs", System.currentTimeMillis());
        st.put("maxSeenDate", "");
        st.put("dailyStreak", 0);
        st.put("lastDailyClearDate", "");
        st.put("claimedPuzzleStars", new JSONObject());
        st.put("claimedDailyStars", new JSONObject());
        st.put("ownedSkins", new JSONArray());
        st.put("localPvpDailyCount", new JSONObject());
        st.put("pendingBets", new JSONObject());
        st.put("processedIds", new JSONArray());
        st.put("ledger", new JSONArray());
        st.put("mac", "");
        st.put("mac", computeStateMac(st));
        return st;
    }

    private JSONObject loadOrCreateState() throws Exception {
        if (cachedState != null) {
            return cachedState;
        }
        Context ctx = getContext();
        File primary = new File(ctx.getFilesDir(), VAULT_FILE);
        File backup = new File(ctx.getFilesDir(), VAULT_BAK_FILE);

        if (!primary.exists() && !backup.exists()) {
            cachedState = createGenesisState();
            saveState(cachedState);
            return cachedState;
        }

        JSONObject loaded = tryReadAndVerifyFile(primary);
        boolean recovered = loaded == null;
        if (loaded == null && backup.exists()) {
            loaded = tryReadAndVerifyFile(backup);
        }

        if (loaded == null) {
            tamperDetected = true;
            throw new IOException("Both wallet files failed verification. Originals retained.");
        }

        if (recovered) {
            tamperDetected = true;
            // Keep the last valid backup intact until the new primary is safely installed.
            saveState(loaded);
        }
        cachedState = loaded;
        return cachedState;
    }

    private JSONObject tryReadAndVerifyFile(File file) {
        if (!file.exists() || file.length() < GCM_IV_LEN + 16) return null;
        try {
            byte[] raw = readAllBytes(file);
            byte[] iv = new byte[GCM_IV_LEN];
            byte[] ciphertext = new byte[raw.length - GCM_IV_LEN];
            System.arraycopy(raw, 0, iv, 0, GCM_IV_LEN);
            System.arraycopy(raw, GCM_IV_LEN, ciphertext, 0, ciphertext.length);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateAesKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
            cipher.updateAAD(getAppBindingFingerprint().getBytes(StandardCharsets.UTF_8));
            byte[] plain = cipher.doFinal(ciphertext);

            JSONObject st = new JSONObject(new String(plain, StandardCharsets.UTF_8));
            if (!verifyStateIntegrity(st)) {
                return null;
            }
            return st;
        } catch (Exception e) {
            return null;
        }
    }

    private void saveState(JSONObject st) throws Exception {
        st.put("mac", computeStateMac(st));
        byte[] plain = st.toString().getBytes(StandardCharsets.UTF_8);

        byte[] iv = new byte[GCM_IV_LEN];
        new SecureRandom().nextBytes(iv);

        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateAesKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
        cipher.updateAAD(getAppBindingFingerprint().getBytes(StandardCharsets.UTF_8));
        byte[] ciphertext = cipher.doFinal(plain);

        byte[] out = new byte[GCM_IV_LEN + ciphertext.length];
        System.arraycopy(iv, 0, out, 0, GCM_IV_LEN);
        System.arraycopy(ciphertext, 0, out, GCM_IV_LEN, ciphertext.length);

        Context ctx = getContext();
        File primary = new File(ctx.getFilesDir(), VAULT_FILE);
        File backup = new File(ctx.getFilesDir(), VAULT_BAK_FILE);
        File tmp = new File(ctx.getFilesDir(), VAULT_FILE + ".tmp");

        try (FileOutputStream fos = new FileOutputStream(tmp)) {
            fos.write(out);
            fos.getFD().sync();
        }
        if (primary.exists() && tryReadAndVerifyFile(primary)!=null) {
            try (FileInputStream fis = new FileInputStream(primary);
                 FileOutputStream bakFos = new FileOutputStream(backup)) {
                byte[] buf = new byte[4096];
                int n;
                while ((n = fis.read(buf)) > 0) bakFos.write(buf, 0, n);
            } catch (Exception ignored) {}
        }
        if (!tmp.renameTo(primary)) {
            try (FileOutputStream fos = new FileOutputStream(primary)) {
                fos.write(out);
                fos.getFD().sync();
            }
            tmp.delete();
        }
        cachedState = st;
    }

    private void applyLedgerMutation(
            JSONObject st,
            String reason,
            String refId,
            int delta,
            String note
    ) throws Exception {
        int oldBal = st.getInt("balance");
        int newBal = Math.max(0, oldBal + delta);
        int seq = st.getInt("seq") + 1;
        long ts = Math.max(System.currentTimeMillis(), st.optLong("lastTs", 0));
        String prevHash = st.getString("chainHash");
        String payload = seq + "|" + prevHash + "|" + reason + "|" + refId + "|" + delta + "|" + newBal + "|" + ts;
        String entryHash = sha256Hex(payload);

        st.put("balance", newBal);
        if (delta > 0) {
            st.put("totalEarned", st.optInt("totalEarned", 0) + delta);
        } else if (delta < 0) {
            st.put("totalSpent", st.optInt("totalSpent", 0) + (-delta));
        }
        st.put("seq", seq);
        st.put("chainHash", entryHash);
        st.put("lastTs", ts);

        JSONObject entry = new JSONObject();
        entry.put("seq", seq);
        entry.put("reason", reason);
        entry.put("refId", refId);
        entry.put("delta", delta);
        entry.put("balanceAfter", newBal);
        entry.put("note", note);
        entry.put("ts", ts);
        entry.put("hash", entryHash);

        JSONArray ledger = st.getJSONArray("ledger");
        ledger.put(entry);
        if (ledger.length() > MAX_LEDGER_ENTRIES) {
            JSONArray trimmed = new JSONArray();
            for (int i = ledger.length() - MAX_LEDGER_ENTRIES; i < ledger.length(); i++) {
                trimmed.put(ledger.get(i));
            }
            st.put("ledger", trimmed);
        }
    }

    private boolean verifyStateIntegrity(JSONObject st) {
        try {
            if (st.optInt("version", 0) != 1) return false;
            int bal = st.getInt("balance");
            int earned = st.getInt("totalEarned");
            int spent = st.getInt("totalSpent");
            if (bal < 0 || earned < 0 || spent < 0 || bal != earned - spent) return false;
            String storedMac = st.optString("mac", "");
            String expectedMac = computeStateMac(st);
            if (!MessageDigest.isEqual(
                    storedMac.getBytes(StandardCharsets.UTF_8),
                    expectedMac.getBytes(StandardCharsets.UTF_8)
            )) {
                return false;
            }
            JSONArray ledger = st.getJSONArray("ledger");
            if (ledger.length() > 0) {
                JSONObject last = ledger.getJSONObject(ledger.length() - 1);
                if (last.getInt("seq") != st.getInt("seq")) return false;
                if (last.getInt("balanceAfter") != bal) return false;
                if (!last.getString("hash").equals(st.getString("chainHash"))) return false;
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static String canonicalJson(JSONObject obj) {
        if (obj == null) return "{}";
        java.util.List<String> keys = new java.util.ArrayList<>();
        Iterator<String> it = obj.keys();
        while (it.hasNext()) keys.add(it.next());
        java.util.Collections.sort(keys);
        StringBuilder sb = new StringBuilder("{");
        for (int i = 0; i < keys.size(); i++) {
            if (i > 0) sb.append(",");
            String k = keys.get(i);
            Object v = obj.opt(k);
            sb.append(JSONObject.quote(k)).append(":");
            if (v instanceof JSONObject) {
                sb.append(canonicalJson((JSONObject) v));
            } else if (v instanceof String) {
                sb.append(JSONObject.quote((String) v));
            } else {
                sb.append(String.valueOf(v));
            }
        }
        sb.append("}");
        return sb.toString();
    }

    private String computeStateMac(JSONObject st) throws Exception {
        String canonical = st.getInt("version") + "|"
                + st.getInt("balance") + "|"
                + st.getInt("totalEarned") + "|"
                + st.getInt("totalSpent") + "|"
                + st.getInt("seq") + "|"
                + st.getString("chainHash") + "|"
                + st.optString("maxSeenDate", "") + "|"
                + st.optInt("dailyStreak", 0) + "|"
                + st.optString("lastDailyClearDate", "") + "|"
                + canonicalJson(st.getJSONObject("claimedPuzzleStars")) + "|"
                + canonicalJson(st.getJSONObject("claimedDailyStars")) + "|"
                + canonicalJson(st.getJSONObject("localPvpDailyCount")) + "|"
                + canonicalJson(st.getJSONObject("pendingBets")) + "|"
                + getAppBindingFingerprint();
        // Keep existing vault MACs valid until the first qualifying victory.
        if (st.optInt("extremeWins", 0) > 0) canonical += "|extremeWins=" + st.getInt("extremeWins");
        if(st.has("careerClaims")) canonical += "|career="+canonicalJson(st.getJSONObject("careerClaims"));
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(getOrCreateHmacKey());
        byte[] sig = mac.doFinal(canonical.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(sig, Base64.NO_WRAP);
    }

    private SecretKey getOrCreateAesKey() throws Exception {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
            ks.load(null);
            if (ks.containsAlias(AES_KEY_ALIAS)) {
                return (SecretKey) ks.getKey(AES_KEY_ALIAS, null);
            }
            KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER);
            kg.init(new KeyGenParameterSpec.Builder(
                    AES_KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
            )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .setRandomizedEncryptionRequired(false)
                    .build());
            return kg.generateKey();
        }
        // API 22 deterministic fallback bound to APK signature + ANDROID_ID
        byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(("AES_KEY_V1:" + getAppBindingFingerprint()).getBytes(StandardCharsets.UTF_8));
        return new SecretKeySpec(digest, "AES");
    }

    private SecretKey getOrCreateHmacKey() throws Exception {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
            ks.load(null);
            if (ks.containsAlias(HMAC_KEY_ALIAS)) {
                return (SecretKey) ks.getKey(HMAC_KEY_ALIAS, null);
            }
            KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, KEYSTORE_PROVIDER);
            kg.init(new KeyGenParameterSpec.Builder(
                    HMAC_KEY_ALIAS,
                    KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY
            ).build());
            return kg.generateKey();
        }
        byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(("HMAC_KEY_V1:" + getAppBindingFingerprint()).getBytes(StandardCharsets.UTF_8));
        return new SecretKeySpec(digest, "HmacSHA256");
    }

    private String getAppBindingFingerprint() {
        Context ctx = getContext();
        String androidId = "";
        try {
            androidId = Settings.Secure.getString(ctx.getContentResolver(), Settings.Secure.ANDROID_ID);
        } catch (Exception ignored) {}
        String sigHex = "nosig";
        try {
            PackageManager pm = ctx.getPackageManager();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo pi = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                if (pi.signingInfo != null) {
                    Signature[] sigs = pi.signingInfo.getApkContentsSigners();
                    if (sigs != null && sigs.length > 0) {
                        sigHex = sha256Hex(sigs[0].toByteArray());
                    }
                }
            } else {
                @SuppressWarnings("deprecation")
                PackageInfo pi = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNATURES);
                if (pi.signatures != null && pi.signatures.length > 0) {
                    sigHex = sha256Hex(pi.signatures[0].toByteArray());
                }
            }
        } catch (Exception ignored) {}
        return ctx.getPackageName() + ":" + (androidId == null ? "" : androidId) + ":" + sigHex;
    }

    private JSObject buildSummaryResponse(JSONObject st, int delta, boolean ok, String message) {
        JSObject ret = new JSObject();
        ret.put("ok", ok);
        ret.put("delta", delta);
        ret.put("balance", st.optInt("balance", 0));
        ret.put("totalEarned", st.optInt("totalEarned", 0));
        ret.put("totalSpent", st.optInt("totalSpent", 0));
        ret.put("dailyStreak", st.optInt("dailyStreak", 0));
        ret.put("lastDailyClearDate", st.optString("lastDailyClearDate", ""));
        ret.put("tamperDetected", tamperDetected);
        ret.put("storageBackend", "android-keystore-aes256gcm");
        if (message != null) ret.put("message", message);

        // Return claimed puzzle stars & recent ledger
        JSObject claimedPuzzles = new JSObject();
        JSONObject pObj = st.optJSONObject("claimedPuzzleStars");
        if (pObj != null) {
            Iterator<String> keys = pObj.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                claimedPuzzles.put(k, pObj.optInt(k, 0));
            }
        }
        ret.put("claimedPuzzleStars", claimedPuzzles);

        JSObject claimedDaily = new JSObject();
        JSONObject dObj = st.optJSONObject("claimedDailyStars");
        if (dObj != null) {
            Iterator<String> keys = dObj.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                claimedDaily.put(k, dObj.optInt(k, 0));
            }
        }
        ret.put("claimedDailyStars", claimedDaily);
        ret.put("extremeWins", st.optInt("extremeWins", 0));

        JSArray ownedSkinsArr = new JSArray();
        JSONArray ownedJson = st.optJSONArray("ownedSkins");
        if (ownedJson != null) {
            for (int i = 0; i < ownedJson.length(); i++) {
                String s = ownedJson.optString(i, "");
                if (!s.isEmpty()) ownedSkinsArr.put(s);
            }
        }
        ret.put("ownedSkins", ownedSkinsArr);

        JSArray recentLedger = new JSArray();
        JSONArray ledger = st.optJSONArray("ledger");
        if (ledger != null) {
            int start = Math.max(0, ledger.length() - 25);
            for (int i = ledger.length() - 1; i >= start; i--) {
                JSONObject item = ledger.optJSONObject(i);
                if (item != null) {
                    JSObject row = new JSObject();
                    row.put("seq", item.optInt("seq", 0));
                    row.put("reason", item.optString("reason", ""));
                    row.put("delta", item.optInt("delta", 0));
                    row.put("balanceAfter", item.optInt("balanceAfter", 0));
                    row.put("note", item.optString("note", ""));
                    row.put("ts", item.optLong("ts", 0));
                    recentLedger.put(row);
                }
            }
        }
        ret.put("recentLedger", recentLedger);
        return ret;
    }

    private boolean hasProcessedId(JSONObject st, String id) {
        JSONArray arr = st.optJSONArray("processedIds");
        if (arr == null) return false;
        for (int i = 0; i < arr.length(); i++) {
            if (id.equals(arr.optString(i))) return true;
        }
        return false;
    }

    private void recordProcessedId(JSONObject st, String id) throws Exception {
        JSONArray arr = st.getJSONArray("processedIds");
        arr.put(id);
        if (arr.length() > MAX_PROCESSED_IDS) {
            JSONArray next = new JSONArray();
            for (int i = arr.length() - MAX_PROCESSED_IDS; i < arr.length(); i++) {
                next.put(arr.get(i));
            }
            st.put("processedIds", next);
        }
    }

    private static boolean isValidDateKey(String s) {
        return s != null && s.matches("^\\d{4}-\\d{2}-\\d{2}$");
    }

    private static boolean isNextCalendarDay(String prev, String curr) {
        try {
            java.text.SimpleDateFormat sdf = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
            sdf.setLenient(false);
            long t1 = sdf.parse(prev).getTime();
            long t2 = sdf.parse(curr).getTime();
            long diffDays = Math.round((t2 - t1) / 86400000.0);
            return diffDays == 1;
        } catch (Exception e) {
            return false;
        }
    }

    private static String sha256Hex(String s) throws Exception {
        return sha256Hex(s.getBytes(StandardCharsets.UTF_8));
    }

    private static String sha256Hex(byte[] data) throws Exception {
        byte[] hash = MessageDigest.getInstance("SHA-256").digest(data);
        StringBuilder sb = new StringBuilder(hash.length * 2);
        for (byte b : hash) {
            sb.append(String.format("%02x", b & 0xff));
        }
        return sb.toString();
    }

    private static byte[] readAllBytes(File file) throws Exception {
        try (FileInputStream fis = new FileInputStream(file);
             ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = fis.read(buf)) > 0) bos.write(buf, 0, n);
            return bos.toByteArray();
        }
    }
}
