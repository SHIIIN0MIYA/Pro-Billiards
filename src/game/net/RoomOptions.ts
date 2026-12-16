export interface RoomOptions {
  party?:import('../party/Rules').Config;
  limit: number;
  watch: boolean;
  bets: boolean;
  chat: boolean;
  voice: boolean;
  cards: boolean;
  praise: boolean;
  funny: boolean;
  banter: boolean;
}
export const defaults: RoomOptions = {
  limit: 6,
  watch: true,
  bets: true,
  chat: true,
  voice: true,
  cards: true,
  praise: true,
  funny: true,
  banter: true,
};
export const phrases = [
  ['好球！', '打得漂亮！', '加油！', '不好意思。', '谢谢！', '再来一局！'],
  ['我手滑了！', '球桌有问题！', '白球别跑！', '我先冷静一下。', '这也能进？', '裁判呢？'],
  ['我故意的。', '让你一局。', '运气不错嘛。', '刚刚没认真。', '下一杆结束。', '真正的比赛才刚开始。'],
];
export const signs = [
  ['神之一杆', '世界冠军', '太强了', '完美走位', '教科书', '无敌'],
  ['这也能进', '裁判救我', '球桌有毒', '运气拉满', '重新开局', '看不懂但震撼'],
  ['就这？', '建议退役', '下饭操作', '大力出奇迹', '反向教学', '谢谢助攻'],
];
export function signGroup(tag: string) {
  return signs.findIndex((g) => g.includes(tag));
}
export function allowedSign(tag: string, opt: RoomOptions) {
  const i = signGroup(tag);
  return i >= 0 && opt.cards && [opt.praise, opt.funny, opt.banter][i];
}
export function full(opt: RoomOptions, n: number) {
  return n >= (opt.watch ? opt.limit : 2);
}
export function readOptions() {
  const root = document.getElementById('room-options')!;
  const val = (key: string) => root.querySelector<HTMLInputElement>('[name=' + key + ']')!;
  const options = { ...defaults };
  for (const key of ['watch', 'bets', 'chat', 'voice', 'cards', 'praise', 'funny', 'banter'] as const)
    options[key] = val(key).checked;
  options.limit = options.watch ? +val('limit').value : 2;
  if (!options.watch || options.limit === 2) options.bets = false;
  if (!options.watch) options.cards = false;
  if (!options.chat) options.voice = false;
  return { options, name: val('name').value.trim().slice(0, 18), pin: val('pin').value };
}
export type FanMsg = {
  type: 'fan';
  matchId: string;
  clientId: string;
  action: 'say' | 'support' | 'clap';
  value: number;
};
export function wireRoomOptions() {
  const root = document.getElementById('room-options')!;
  root.innerHTML =
    '<summary>房间偏好　·　名称、口令与互动权限</summary><div><label>房间名称<input name="name" maxlength="18" placeholder="默认使用房主昵称"></label><label>加入口令<input type="password" inputmode="numeric" name="pin" maxlength="6" autocomplete="off" placeholder="可选，4–6 位数字"></label><label>总席位（含 AI）<select name="limit">' +
    [2, 4, 6, 8, 10].map((n) => '<option ' + (n === 6 ? 'selected' : '') + '>' + n + '</option>').join('') +
    '</select></label>' +
    Object.entries({
      watch: '允许观战',
      bets: '允许竞猜',
      chat: '弹幕与气泡',
      voice: '快捷语音',
      cards: '文字举牌',
      praise: '夸赞牌',
      funny: '搞笑牌',
      banter: '吐槽互动',
    })
      .map(([k, v]) => '<label>' + v + '<input type="checkbox" name="' + k + '" checked></label>')
      .join('') +
    '</div><small>关闭观战后仅保留两个选手席。房间口令仅用于本地入房，请勿复用个人密码。</small>';
  root.onchange = () => {
    const { options: o } = readOptions();
    for (const [name, disabled] of Object.entries({
      limit: !o.watch,
      bets: !o.watch || o.limit === 2,
      voice: !o.chat,
      cards: !o.watch,
      praise: !o.cards,
      funny: !o.cards,
      banter: !o.chat && !o.cards,
    })) {
      root.querySelector<HTMLInputElement>('[name=' + name + ']')!.disabled = disabled;
    }
  };
}
