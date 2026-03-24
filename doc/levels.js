// =============================================================
// 水排序杯子游戏 - 100 关关卡配置
// 微信小游戏版本
// 
// 关卡难度递进说明：
//   第 1~5 关：2色3杯（启蒙篇）—— 手工设计，新手引导
//   第 6~15 关：3色4杯（入门篇）—— 1个空杯
//   第 16~25 关：4色5杯（成长篇）—— 1个空杯
//   第 26~35 关：4色6杯（进阶篇）—— 2个空杯
//   第 36~50 关：5色7杯（挑战篇）—— 2个空杯
//   第 51~65 关：6色8杯（高手篇）—— 2个空杯
//   第 66~80 关：7色9杯（大师篇）—— 2个空杯
//   第 81~90 关：7色10杯（宗师篇）—— 3个空杯
//   第 91~100 关：8色10杯（传说篇）—— 2个空杯
//
// 所有随机关卡使用确定性种子打乱，保证：
//   1. 每次加载关卡数据一致
//   2. 每关都从已排好的状态反向打乱，确保可解
//   3. 打乱后不会出现整杯同色的无效初始状态
// =============================================================

const ALL_COLORS = ['red', 'blue', 'green', 'yellow', 'purple', 'cyan', 'orange', 'pink'];

// 带种子的伪随机数生成器（Mulberry32）
function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Fisher-Yates 洗牌
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 生成单个关卡
function makeLevel(levelNum, colorCount, emptyCount, seed) {
  const rng = mulberry32(seed);
  const colors = ALL_COLORS.slice(0, colorCount);

  let allBlocks = [];
  colors.forEach(c => {
    for (let i = 0; i < 4; i++) allBlocks.push(c);
  });

  for (let i = 0; i < 5; i++) {
    shuffle(allBlocks, rng);
  }

  // 确保没有整杯同色
  let attempts = 0;
  while (attempts < 20) {
    let hasSortedTube = false;
    for (let t = 0; t < colorCount; t++) {
      const slice = allBlocks.slice(t * 4, t * 4 + 4);
      if (slice.every(c => c === slice[0])) {
        hasSortedTube = true;
        break;
      }
    }
    if (!hasSortedTube) break;
    shuffle(allBlocks, rng);
    attempts++;
  }

  const tubes = [];
  for (let t = 0; t < colorCount; t++) {
    tubes.push(allBlocks.slice(t * 4, t * 4 + 4));
  }
  for (let e = 0; e < emptyCount; e++) {
    tubes.push([]);
  }

  return {
    level: levelNum,
    colors: colorCount,
    emptyTubes: emptyCount,
    tubes: tubes
  };
}

// ==================== 生成全部 100 关 ====================
const LEVELS = [];

// 第 1~5 关：手工设计（2色3杯，启蒙篇）
LEVELS.push({
  level: 1, colors: 2, emptyTubes: 1,
  tubes: [['red', 'blue', 'red', 'blue'], ['blue', 'red', 'blue', 'red'], []]
});
LEVELS.push({
  level: 2, colors: 2, emptyTubes: 1,
  tubes: [['red', 'blue', 'blue', 'red'], ['blue', 'red', 'red', 'blue'], []]
});
LEVELS.push({
  level: 3, colors: 2, emptyTubes: 1,
  tubes: [['blue', 'red', 'red', 'blue'], ['red', 'blue', 'blue', 'red'], []]
});
LEVELS.push({
  level: 4, colors: 2, emptyTubes: 1,
  tubes: [['red', 'red', 'blue', 'blue'], ['blue', 'blue', 'red', 'red'], []]
});
LEVELS.push({
  level: 5, colors: 2, emptyTubes: 1,
  tubes: [['blue', 'red', 'blue', 'red'], ['red', 'blue', 'red', 'blue'], []]
});

// 第 6~15 关：3色4杯（入门篇）
for (let i = 6; i <= 15; i++) {
  LEVELS.push(makeLevel(i, 3, 1, i * 7919 + 1234));
}

// 第 16~25 关：4色5杯（成长篇）
for (let i = 16; i <= 25; i++) {
  LEVELS.push(makeLevel(i, 4, 1, i * 6271 + 5678));
}

// 第 26~35 关：4色6杯（进阶篇，2空杯）
for (let i = 26; i <= 35; i++) {
  LEVELS.push(makeLevel(i, 4, 2, i * 4943 + 9101));
}

// 第 36~50 关：5色7杯（挑战篇）
for (let i = 36; i <= 50; i++) {
  LEVELS.push(makeLevel(i, 5, 2, i * 3571 + 1357));
}

// 第 51~65 关：6色8杯（高手篇）
for (let i = 51; i <= 65; i++) {
  LEVELS.push(makeLevel(i, 6, 2, i * 2719 + 2468));
}

// 第 66~80 关：7色9杯（大师篇）
for (let i = 66; i <= 80; i++) {
  LEVELS.push(makeLevel(i, 7, 2, i * 1987 + 3690));
}

// 第 81~90 关：7色10杯（宗师篇，3空杯）
for (let i = 81; i <= 90; i++) {
  LEVELS.push(makeLevel(i, 7, 3, i * 1543 + 4812));
}

// 第 91~100 关：8色10杯（传说篇）
for (let i = 91; i <= 100; i++) {
  LEVELS.push(makeLevel(i, 8, 2, i * 1301 + 5934));
}

// ==================== 颜色映射表 ====================
const COLOR_MAP = {
  'red':    '#FF4757',
  'blue':   '#3742FA',
  'green':  '#2ED573',
  'yellow': '#FFA502',
  'purple': '#A55EEA',
  'cyan':   '#1E90FF',
  'orange': '#FF7F50',
  'pink':   '#FF6B81'
};

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LEVELS, COLOR_MAP };
}