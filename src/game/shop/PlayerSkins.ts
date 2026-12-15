// The stable key is sent over LAN and stored with an avatar: prefix in the wallet.
export const PLAYER_SKINS = {
  seal: {
    name: '海盐团子', icon: '🦭', price: 280, accentColor: '#94daff', top: '#f8fdff', bottom: '#b2dbff',
    tagline: '小鳍轻摆 · 进球眨眼', desc: '戴着蓝色水手帽，进球后眯起眼睛，开心地拍动小鳍。',
  },
  capybara: {
    name: '柚子水豚', icon: '🍊', price: 280, accentColor: '#ffbd73', top: '#f2b875', bottom: '#98472a',
    tagline: '柚子弹跳 · 热气飘起', desc: '泡在温泉里的小水豚，热气从头顶的柚子旁缓缓升起。',
  },
  pudding: {
    name: '焦糖布丁', icon: '🍮', price: 280, accentColor: '#ff9885', top: '#fff3a2', bottom: '#ffad43',
    tagline: '奶冻颤动 · 樱桃摇摆', desc: '奶油顶上的樱桃随身体轻晃，进球时整颗布丁弹了弹。',
  },
  panda: {
    name: '青竹熊猫', icon: '🐼', price: 420, accentColor: '#9ce7a2', top: '#fffef4', bottom: '#cdd8dd',
    tagline: '竹叶轻晃 · 得分挥爪', desc: '竹叶随风摆动，进球时举起两只小爪庆祝。',
  },
  beats: {
    name: '霓虹节拍', icon: '🎧', price: 420, accentColor: '#59f5ee', top: '#444779', bottom: '#11102e',
    tagline: '耳机灯带 · 进球跳动音阶', desc: '耳机随节拍发光，进球后两侧音阶跟着一起跳。',
  },
  diver: {
    name: '深海邮差', icon: '🤿', price: 420, accentColor: '#5ed8ff', top: '#ffbd72', bottom: '#e84e36',
    tagline: '潜水镜反光 · 气泡上浮', desc: '镜片闪过一道亮光，呼吸管不断冒出小气泡。',
  },
  fox: {
    name: '春日灵狐', icon: '🌸', price: 620, accentColor: '#ff9fb6', top: '#fff4e8', bottom: '#ffcaca',
    tagline: '狐耳轻颤 · 进球飘落花瓣', desc: '双耳轻颤，进球后粉色花瓣在身边飘落。',
  },
  wizard: {
    name: '星夜巫师', icon: '🪄', price: 620, accentColor: '#be9cff', top: '#b8a3fa', bottom: '#6042be',
    tagline: '帽尖摆动 · 星屑绕行', desc: '帽尖来回摇摆，环绕的星星在进球时加速。',
  },
  dragon: {
    name: '赤焰幼龙', icon: '🐲', price: 620, accentColor: '#ff855e', top: '#ff7648', bottom: '#991e30',
    tagline: '熔纹呼吸 · 蓄力冒火 · 喷星火', desc: '金色熔纹随呼吸明暗交替，蓄力时冒火，进球时迸出火星。',
  },
  jellyfish: {
    name: '极光水母', icon: '🪼', price: 880, accentColor: '#71eeff', top: '#a2f7ff', bottom: '#6c62e9',
    tagline: '伞冠变色 · 触须律动 · 水波扩散', desc: '伞冠变幻极光色，触须随水流轻摆，进球时泛起涟漪。',
  },
  bunny: {
    name: '月宫玉兔', icon: '🐰', price: 880, accentColor: '#ffce87', top: '#fffbf6', bottom: '#e8c3ed',
    tagline: '长耳摆动 · 弯月环绕 · 桂花雨', desc: '弯月绕着长耳转动，进球时洒下一阵金色桂花。',
  },
  angel: {
    name: '时轮天使', icon: '🪽', price: 880, accentColor: '#f4ce76', top: '#53587d', bottom: '#111935',
    tagline: '机械翼展开 · 星环旋转 · 金羽落下', desc: '金色时轮缓缓旋转，进球时展开双翼，落下金羽。',
  },
} as const;

export type PlayerSkin = keyof typeof PLAYER_SKINS;
export const playerSkinIds = Object.keys(PLAYER_SKINS) as PlayerSkin[];

export function isPlayerSkin(key: string): key is PlayerSkin {
  return Object.prototype.hasOwnProperty.call(PLAYER_SKINS, key);
}
