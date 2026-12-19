export const TRACKS = [
  { id: 'valley', name: 'وادي الأخضر', env: 'forest', R: 330, harm: [[2, 0.22, 0.4], [3, 0.1, 1.7]], hw: 13, night: false,
    sky: ['#3d8fe6', '#d4ecff'], fog: 0xcfe6f7, ground: 0x3f7a35, sun: 0xfff1d0, sunI: 2.2, hemi: [0xbfe0ff, 0x4a6b3a, 0.9] },
  { id: 'canyon', name: 'كانيون الصحراء', env: 'desert', R: 380, harm: [[3, 0.26, 0.5], [5, 0.07, 2.0]], hw: 14, night: false,
    sky: ['#ff7f3f', '#ffe3b8'], fog: 0xf0c79a, ground: 0xc49a5e, sun: 0xffb070, sunI: 2.4, hemi: [0xffd9a8, 0x8a5a30, 0.9] },
  { id: 'neon', name: 'مدينة النيون', env: 'city', R: 300, harm: [[2, 0.3, 1.0], [4, 0.1, 0.0]], hw: 12, night: true,
    sky: ['#04041a', '#3a1670'], fog: 0x140a30, ground: 0x15151f, sun: 0x8899ff, sunI: 0.9, hemi: [0x6a5cff, 0x101020, 0.8] },
  { id: 'frost', name: 'قمة الجليد', env: 'snow', R: 350, harm: [[3, 0.22, 0.0], [4, 0.1, 1.3]], hw: 13, night: false,
    sky: ['#7fb0e6', '#f4f9ff'], fog: 0xdfeaf5, ground: 0xeaf1f8, sun: 0xffffff, sunI: 2.0, hemi: [0xdfefff, 0x8fa4b8, 1.0] },
];
export const CARS = [
  { id: 'falcon', name: 'Falcon GT', color: 0xd22c2c, vmax: 62, acc: 22, grip: 34, cost: 0, len: 4.4, wid: 1.9, wing: 1, low: 0.5 },
  { id: 'viper', name: 'Viper RS', color: 0x25a244, vmax: 67, acc: 24, grip: 36, cost: 400, len: 4.5, wid: 1.95, wing: 0, low: 0.45 },
  { id: 'phantom', name: 'Phantom X', color: 0x2b2f3a, vmax: 71, acc: 26, grip: 38, cost: 900, len: 4.6, wid: 2.0, wing: 1, low: 0.42 },
  { id: 'titan', name: 'Titan V8', color: 0xf2a900, vmax: 75, acc: 28, grip: 40, cost: 1600, len: 4.7, wid: 2.0, wing: 2, low: 0.45 },
  { id: 'nova', name: 'Nova R', color: 0x2d7ff9, vmax: 79, acc: 30, grip: 42, cost: 2600, len: 4.5, wid: 2.0, wing: 2, low: 0.4 },
  { id: 'specter', name: 'Specter Z', color: 0xb44cff, vmax: 84, acc: 33, grip: 45, cost: 4000, len: 4.8, wid: 2.05, wing: 2, low: 0.38 },
];
export const DIFF = {
  easy: { name: 'سهل', skill: [0.78, 0.85], rb: 1.0, coin: 0.8 },
  normal: { name: 'متوسط', skill: [0.88, 0.95], rb: 0.8, coin: 1.0 },
  hard: { name: 'صعب', skill: [0.97, 1.03], rb: 0.5, coin: 1.3 },
};
export const ROSTER = ['Rex', 'Mira', 'Kaz', 'Luca', 'Yuki'];
export const POINTS = [10, 8, 6, 5, 4, 3];
export const COINS = [200, 140, 100, 70, 50, 30];
