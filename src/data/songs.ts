export type SongVibe = 'all' | 'hype' | 'pop' | 'anime' | 'warm';

export interface HypeSong {
  id: string;
  title: string;
  artist: string;
  vibe: Exclude<SongVibe, 'all'>;
  vibeLabel: string;
  hook: string;
}

export const SONG_VIBE_LABELS: Record<SongVibe, string> = {
  all: '全部',
  hype: '华语燃曲',
  pop: '欧美提气',
  anime: '日系疾走',
  warm: '温润抚心',
};

export const HYPE_SONGS: HypeSong[] = [
  {
    id: 'juejiang',
    title: '倔强',
    artist: '五月天',
    vibe: 'hype',
    vibeLabel: '华语燃曲',
    hook: '我和我最后的倔强，握紧双手绝对不放。',
  },
  {
    id: 'zhui-meng',
    title: '追梦赤子心',
    artist: 'GALA',
    vibe: 'hype',
    vibeLabel: '华语燃曲',
    hook: '与其在原地内耗，不如迎着风跑起来。',
  },
  {
    id: 'xianyu',
    title: '咸鱼',
    artist: '五月天',
    vibe: 'hype',
    vibeLabel: '华语燃曲',
    hook: '我如果有梦，有没有错。',
  },
  {
    id: 'guangnian',
    title: '光年之外',
    artist: 'G.E.M. 邓紫棋',
    vibe: 'hype',
    vibeLabel: '华语燃曲',
    hook: '清亮高音劈开困意，适合深夜破局。',
  },
  {
    id: 'guyongzhe',
    title: '孤勇者',
    artist: '陈奕迅',
    vibe: 'hype',
    vibeLabel: '华语燃曲',
    hook: '谁说站在光里的才算英雄。',
  },
  {
    id: 'jiaoao',
    title: '骄傲的少年',
    artist: '南征北战 NZBZ',
    vibe: 'hype',
    vibeLabel: '华语燃曲',
    hook: '鼓点一落，心气便提了起来。',
  },
  {
    id: 'woniu',
    title: '蜗牛',
    artist: '周杰伦',
    vibe: 'warm',
    vibeLabel: '温润抚心',
    hook: '我要一步一步往上爬，等待阳光静静看着它的脸。',
  },
  {
    id: 'daoxiang',
    title: '稻香',
    artist: '周杰伦',
    vibe: 'warm',
    vibeLabel: '温润抚心',
    hook: '先松开紧皱的眉头，再轻装回到书桌前。',
  },
  {
    id: 'yekong',
    title: '夜空中最亮的星',
    artist: '逃跑计划',
    vibe: 'warm',
    vibeLabel: '温润抚心',
    hook: '给我再去相信的勇气，越过谎言去拥抱你。',
  },
  {
    id: 'wuming',
    title: '无名的人',
    artist: '毛不易',
    vibe: 'warm',
    vibeLabel: '温润抚心',
    hook: '敬你的沉默，也敬你跌倒后仍愿起身。',
  },
  {
    id: 'believer',
    title: 'Believer',
    artist: 'Imagine Dragons',
    vibe: 'pop',
    vibeLabel: '欧美提气',
    hook: '重鼓点震碎疲惫，三十秒内把精神拉回现场。',
  },
  {
    id: 'whatever-it-takes',
    title: 'Whatever It Takes',
    artist: 'Imagine Dragons',
    vibe: 'pop',
    vibeLabel: '欧美提气',
    hook: '紧凑利落的节奏，专治拖延与倦意。',
  },
  {
    id: 'unstoppable',
    title: 'Unstoppable',
    artist: 'Sia',
    vibe: 'pop',
    vibeLabel: '欧美提气',
    hook: 'I’m unstoppable — 把退缩关在门外。',
  },
  {
    id: 'counting-stars',
    title: 'Counting Stars',
    artist: 'OneRepublic',
    vibe: 'pop',
    vibeLabel: '欧美提气',
    hook: '清透轻快，适合伏案前的热身。',
  },
  {
    id: 'hall-of-fame',
    title: 'Hall of Fame',
    artist: 'The Script / will.i.am',
    vibe: 'pop',
    vibeLabel: '欧美提气',
    hook: '心底动摇时听，把底气一点点找回来。',
  },
  {
    id: 'viva-la-vida',
    title: 'Viva La Vida',
    artist: 'Coldplay',
    vibe: 'warm',
    vibeLabel: '温润抚心',
    hook: '弦乐一响，心境豁然开朗。',
  },
  {
    id: 'gunjou',
    title: '群青',
    artist: 'YOASOBI',
    vibe: 'anime',
    vibeLabel: '日系疾走',
    hook: '从迷茫不安到孤注一掷的少年心气。',
  },
  {
    id: 'peace-sign',
    title: 'ピースサイン (Peace Sign)',
    artist: '米津玄師',
    vibe: 'anime',
    vibeLabel: '日系疾走',
    hook: '明朗干脆的吉他前奏，听完便想立刻动笔。',
  },
  {
    id: 'gurenge',
    title: '紅蓮華',
    artist: 'LiSA',
    vibe: 'anime',
    vibeLabel: '日系疾走',
    hook: '火力全开，攻克硬骨头前的起手曲。',
  },
];

export function getSongSearchLinks(song: HypeSong) {
  const q = encodeURIComponent(`${song.title} ${song.artist}`);
  return {
    netease: `https://music.163.com/#/search/m/?s=${q}`,
    qq: `https://y.qq.com/n/ryqq/search?w=${q}`,
    bilibili: `https://search.bilibili.com/all?keyword=${q}`,
  };
}
