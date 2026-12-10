/**
 * Pro 3D Billiards — Official Tamper-Resistant Reward Coin Shop Catalog (v1.2.0)
 * Every shop item's canonical ID and price here MUST stay 100% synced with
 * SecureWallet.ts (Web) and SecureWalletPlugin.java (Android Keystore native vault).
 */

export type ShopCategory = 'cue' | 'felt' | 'danmaku';
export type ShopRarity = 'rare' | 'epic' | 'legendary';

export interface ShopItemDef {
  /** Canonical ID stored inside encrypted wallet `ownedSkins` (e.g. 'cue:frost-dragon') */
  id: string;
  category: ShopCategory;
  /** Underlying skin ID matching CueSkin | FeltTheme | DanmakuSkinId */
  skinId: string;
  icon: string;
  name: string;
  tagline: string;
  desc: string;
  price: number;
  rarity: ShopRarity;
  accentColor: string;
}

export const SHOP_CATALOG: readonly ShopItemDef[] = [
  // ==================== 4 PREMIUM 3D CUE SKINS ====================
  {
    id: 'cue:frost-dragon',
    category: 'cue',
    skinId: 'frost-dragon',
    icon: '❄️',
    name: '霜龙琉璃',
    tagline: '冰晶龙鳞 · 寒光前节',
    desc: '冰蓝琉璃前臂配霜白龙鳞纹理，出杆自带冷冽冰晶饰环反光',
    price: 260,
    rarity: 'rare',
    accentColor: '#38bdf8',
  },
  {
    id: 'cue:magma-ember',
    category: 'cue',
    skinId: 'magma-ember',
    icon: '🔥',
    name: '熔岩赤焰',
    tagline: '黑曜裂纹 · 炽核熔金',
    desc: '火山黑曜石裂纹渗出炽热熔岩纹理，中段镶嵌炙橙自发光熔核环',
    price: 360,
    rarity: 'epic',
    accentColor: '#f97316',
  },
  {
    id: 'cue:nebula-aurora',
    category: 'cue',
    skinId: 'nebula-aurora',
    icon: '🌌',
    name: '星云极光',
    tagline: '深空星尘 · 幻彩清漆',
    desc: '深空星云极光渐变烤漆配细碎星尘高光，紫青双流光金属环',
    price: 480,
    rarity: 'epic',
    accentColor: '#c084fc',
  },
  {
    id: 'cue:imperial-jade',
    category: 'cue',
    skinId: 'imperial-jade',
    icon: '👑',
    name: '帝王翡翠金',
    tagline: '祖母绿玉雕 · 24K 鎏金',
    desc: '温润帝王翠玉大理石纹前臂、纯金精雕饰环与象牙白精磨木杆',
    price: 620,
    rarity: 'legendary',
    accentColor: '#facc15',
  },

  // ==================== 4 PREMIUM 3D TABLE FELT SKINS ====================
  {
    id: 'felt:sakura-zen',
    category: 'felt',
    skinId: 'sakura-zen',
    icon: '🌸',
    name: '绯樱和风',
    tagline: '暮樱绯紫 · 金丝落花',
    desc: '暮樱绯紫锦标赛呢面点缀飘落樱瓣与雅致金丝边框，配樱粉桌底柔光',
    price: 240,
    rarity: 'rare',
    accentColor: '#f472b6',
  },
  {
    id: 'felt:ocean-wave',
    category: 'felt',
    skinId: 'ocean-wave',
    icon: '🌊',
    name: '浮世碧波',
    tagline: '孔雀碧青 · 航海罗盘',
    desc: '深海孔雀青蓝呢面印刻层叠海浪纹与鎏金航海星罗盘，冰青桌底霓虹',
    price: 340,
    rarity: 'epic',
    accentColor: '#22d3ee',
  },
  {
    id: 'felt:starlight-cosmos',
    category: 'felt',
    skinId: 'starlight-cosmos',
    icon: '🌌',
    name: '银河星图',
    tagline: '星穹深靛 · 烫金星盘',
    desc: '午夜星穹深蓝紫呢面绘制烫金黄道星盘与微光星轨，极光紫青氛围灯',
    price: 460,
    rarity: 'epic',
    accentColor: '#a78bfa',
  },
  {
    id: 'felt:obsidian-dragon',
    category: 'felt',
    skinId: 'obsidian-dragon',
    icon: '🐉',
    name: '黑金龙纹',
    tagline: '曜石丝绒 · 鎏金龙印',
    desc: '顶级曜石丝绒玄黑呢面镶嵌双层回字金边与帝王金龙图腾，尊享金光桌底',
    price: 600,
    rarity: 'legendary',
    accentColor: '#facc15',
  },

  // ==================== 4 PREMIUM SLIDING DANMAKU SKINS ====================
  {
    id: 'danmaku:sakura-petal',
    category: 'danmaku',
    skinId: 'sakura-petal',
    icon: '🌸',
    name: '落樱绯语',
    tagline: '樱粉轻透 · 花瓣微光',
    desc: '绯樱渐变半透玻璃弹幕，柔和粉金镶边与樱花徽记，低遮挡高颜值',
    price: 140,
    rarity: 'rare',
    accentColor: '#f472b6',
  },
  {
    id: 'danmaku:thunder-bolt',
    category: 'danmaku',
    skinId: 'thunder-bolt',
    icon: '⚡',
    name: '雷霆电弧',
    tagline: '脉冲蓝电 · 赛博呼吸光',
    desc: '深靛蓝电流呼吸描边配高对比冰蓝雷霆前缀，一出场即刻吸睛',
    price: 200,
    rarity: 'rare',
    accentColor: '#38bdf8',
  },
  {
    id: 'danmaku:phoenix-flame',
    category: 'danmaku',
    skinId: 'phoenix-flame',
    icon: '🔥',
    name: '炽焰流星',
    tagline: '熔金流火 · 炙热拖尾',
    desc: '绯红与熔金渐变拖尾光效，如流星般划过球馆上空',
    price: 280,
    rarity: 'epic',
    accentColor: '#fb923c',
  },
  {
    id: 'danmaku:aurora-prism',
    category: 'danmaku',
    skinId: 'aurora-prism',
    icon: '🌈',
    name: '极光幻彩',
    tagline: '流动霓虹 · 棱镜极光',
    desc: '动态流光极光渐变边框配高透棱镜弹幕胶囊，全房最耀眼尊享弹幕',
    price: 380,
    rarity: 'legendary',
    accentColor: '#34d399',
  },
];

export const SHOP_PRICE_MAP: Readonly<Record<string, number>> = Object.fromEntries(
  SHOP_CATALOG.map((item) => [item.id, item.price])
);

export function getShopItemById(id: string): ShopItemDef | undefined {
  return SHOP_CATALOG.find((item) => item.id === id);
}

export function getShopItemBySkin(category: ShopCategory, skinId: string): ShopItemDef | undefined {
  return SHOP_CATALOG.find((item) => item.category === category && item.skinId === skinId);
}

export function getShopItemsByCategory(category: ShopCategory): ShopItemDef[] {
  return SHOP_CATALOG.filter((item) => item.category === category);
}
