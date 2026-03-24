// =============================================================
// 关卡数据模块：50 关经过 BFS 严格验证的可解关卡
// 每种颜色恰好 4 个，全部保证有解
// =============================================================

const LEVELS = [
  // ==================== 启蒙篇 (1-6) - 2 色 3 杯 ====================
  {
    level: 1, colors: 2, emptyTubes: 1,
    tubes: [['#FF4C4C', '#FF4C4C', '#4C84FF', '#4C84FF'], ['#FF4C4C', '#4C84FF', '#4C84FF', '#FF4C4C'], []]
  },
  {
    level: 2, colors: 2, emptyTubes: 1,
    tubes: [['#4C84FF', '#FF4C4C', '#FF4C4C', '#4C84FF'], ['#4C84FF', '#4C84FF', '#FF4C4C', '#FF4C4C'], []]
  },
  {
    level: 3, colors: 2, emptyTubes: 1,
    tubes: [['#FF4C4C', '#FF4C4C', '#FF4C4C', '#4C84FF'], ['#4C84FF', '#4C84FF', '#FF4C4C', '#4C84FF'], []]
  },
  {
    level: 4, colors: 2, emptyTubes: 1,
    tubes: [['#4C84FF', '#4C84FF', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#FF4C4C'], []]
  },
  {
    level: 5, colors: 2, emptyTubes: 1,
    tubes: [['#4C84FF', '#FF4C4C', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#4C84FF', '#4C84FF', '#FF4C4C'], []]
  },
  {
    level: 6, colors: 2, emptyTubes: 1,
    tubes: [['#FF4C4C', '#FF4C4C', '#4C84FF', '#4C84FF'], ['#4C84FF', '#FF4C4C', '#FF4C4C', '#4C84FF'], []]
  },
  // ==================== 入门篇 (7-18) - 3 色 4-5 杯 ====================
  {
    level: 7, colors: 3, emptyTubes: 1,
    tubes: [['#FF4C4C', '#4CDB8C', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#4C84FF', '#4CDB8C', '#4C84FF'], ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'], []]
  },
  {
    level: 8, colors: 3, emptyTubes: 1,
    tubes: [['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF4C4C'], ['#4C84FF', '#4C84FF', '#FF4C4C', '#4CDB8C'], ['#4CDB8C', '#4CDB8C', '#4C84FF', '#FF4C4C'], []]
  },
  {
    level: 9, colors: 3, emptyTubes: 1,
    tubes: [['#4C84FF', '#FF4C4C', '#FF4C4C', '#FF4C4C'], ['#4CDB8C', '#4CDB8C', '#4C84FF', '#4CDB8C'], ['#4C84FF', '#FF4C4C', '#4CDB8C', '#4C84FF'], []]
  },
  {
    level: 10, colors: 3, emptyTubes: 1,
    tubes: [['#4C84FF', '#FF4C4C', '#4CDB8C', '#4C84FF'], ['#4CDB8C', '#FF4C4C', '#FF4C4C', '#4CDB8C'], ['#FF4C4C', '#4C84FF', '#4C84FF', '#4CDB8C'], []]
  },
  {
    level: 11, colors: 3, emptyTubes: 1,
    tubes: [['#4CDB8C', '#FF4C4C', '#4CDB8C', '#FF4C4C'], ['#4C84FF', '#4CDB8C', '#4C84FF', '#FF4C4C'], ['#4C84FF', '#4C84FF', '#4CDB8C', '#FF4C4C'], []]
  },
  {
    level: 12, colors: 3, emptyTubes: 1,
    tubes: [['#FF4C4C', '#4CDB8C', '#4C84FF', '#4CDB8C'], ['#FF4C4C', '#4CDB8C', '#4C84FF', '#FF4C4C'], ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4C84FF'], []]
  },
  {
    level: 13, colors: 3, emptyTubes: 2,
    tubes: [['#4C84FF', '#FF4C4C', '#4CDB8C', '#4C84FF'], ['#4CDB8C', '#4CDB8C', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4CDB8C'], [], []]
  },
  {
    level: 14, colors: 3, emptyTubes: 2,
    tubes: [['#FF4C4C', '#4C84FF', '#4CDB8C', '#4C84FF'], ['#4CDB8C', '#4CDB8C', '#4C84FF', '#FF4C4C'], ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF4C4C'], [], []]
  },
  {
    level: 15, colors: 3, emptyTubes: 2,
    tubes: [['#FF4C4C', '#4CDB8C', '#4C84FF', '#4CDB8C'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4CDB8C'], ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'], [], []]
  },
  {
    level: 16, colors: 3, emptyTubes: 2,
    tubes: [['#4CDB8C', '#4C84FF', '#4CDB8C', '#4CDB8C'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#FF4C4C', '#4C84FF', '#4CDB8C'], [], []]
  },
  {
    level: 17, colors: 3, emptyTubes: 2,
    tubes: [['#4CDB8C', '#4CDB8C', '#FF4C4C', '#4CDB8C'], ['#4C84FF', '#4CDB8C', '#4C84FF', '#4C84FF'], ['#4C84FF', '#FF4C4C', '#FF4C4C', '#FF4C4C'], [], []]
  },
  {
    level: 18, colors: 3, emptyTubes: 2,
    tubes: [['#4C84FF', '#4CDB8C', '#FF4C4C', '#FF4C4C'], ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4CDB8C'], ['#FF4C4C', '#4CDB8C', '#4C84FF', '#4C84FF'], [], []]
  },
  // ==================== 成长篇 (19-28) - 4 色 6 杯 ====================
  {
    level: 19, colors: 4, emptyTubes: 2,
    tubes: [['#FF4C4C', '#FF4C4C', '#4C84FF', '#4CDB8C'], ['#4C84FF', '#4CDB8C', '#4CDB8C', '#4C84FF'], ['#FF9F43', '#FF9F43', '#4C84FF', '#FF4C4C'], ['#FF9F43', '#4CDB8C', '#FF4C4C', '#FF9F43'], [], []]
  },
  {
    level: 20, colors: 4, emptyTubes: 2,
    tubes: [['#FF9F43', '#FF4C4C', '#4C84FF', '#4CDB8C'], ['#FF4C4C', '#FF9F43', '#4CDB8C', '#4CDB8C'], ['#4C84FF', '#4C84FF', '#FF9F43', '#4C84FF'], ['#FF4C4C', '#FF9F43', '#4CDB8C', '#FF4C4C'], [], []]
  },
  {
    level: 21, colors: 4, emptyTubes: 2,
    tubes: [['#FF9F43', '#FF4C4C', '#FF9F43', '#4C84FF'], ['#4CDB8C', '#FF4C4C', '#FF4C4C', '#FF9F43'], ['#4CDB8C', '#FF4C4C', '#4CDB8C', '#FF9F43'], ['#4C84FF', '#4C84FF', '#4C84FF', '#4CDB8C'], [], []]
  },
  {
    level: 22, colors: 4, emptyTubes: 2,
    tubes: [['#4CDB8C', '#4C84FF', '#4CDB8C', '#FF4C4C'], ['#FF4C4C', '#FF4C4C', '#FF4C4C', '#4C84FF'], ['#4C84FF', '#FF9F43', '#4C84FF', '#FF9F43'], ['#4CDB8C', '#FF9F43', '#4CDB8C', '#FF9F43'], [], []]
  },
  {
    level: 23, colors: 4, emptyTubes: 2,
    tubes: [['#FF4C4C', '#4CDB8C', '#FF4C4C', '#4C84FF'], ['#4CDB8C', '#FF9F43', '#4CDB8C', '#4CDB8C'], ['#FF9F43', '#FF9F43', '#FF4C4C', '#4C84FF'], ['#4C84FF', '#FF9F43', '#4C84FF', '#FF4C4C'], [], []]
  },
  {
    level: 24, colors: 4, emptyTubes: 2,
    tubes: [['#4CDB8C', '#4CDB8C', '#FF4C4C', '#4CDB8C'], ['#FF9F43', '#4C84FF', '#4CDB8C', '#FF9F43'], ['#4C84FF', '#FF4C4C', '#FF4C4C', '#FF4C4C'], ['#4C84FF', '#FF9F43', '#FF9F43', '#4C84FF'], [], []]
  },
  {
    level: 25, colors: 4, emptyTubes: 2,
    tubes: [['#4C84FF', '#4CDB8C', '#4C84FF', '#FF4C4C'], ['#4C84FF', '#4CDB8C', '#FF4C4C', '#FF9F43'], ['#FF9F43', '#FF9F43', '#4CDB8C', '#FF4C4C'], ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF9F43'], [], []]
  },
  {
    level: 26, colors: 4, emptyTubes: 2,
    tubes: [['#4C84FF', '#4C84FF', '#FF4C4C', '#4C84FF'], ['#4CDB8C', '#4CDB8C', '#FF9F43', '#FF9F43'], ['#4CDB8C', '#4CDB8C', '#FF9F43', '#FF4C4C'], ['#FF4C4C', '#4C84FF', '#FF9F43', '#FF4C4C'], [], []]
  },
  {
    level: 27, colors: 4, emptyTubes: 2,
    tubes: [['#4CDB8C', '#FF9F43', '#4C84FF', '#FF4C4C'], ['#FF9F43', '#4CDB8C', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#4CDB8C', '#FF9F43', '#FF4C4C'], ['#4CDB8C', '#FF9F43', '#4C84FF', '#4C84FF'], [], []]
  },
  {
    level: 28, colors: 4, emptyTubes: 2,
    tubes: [['#4C84FF', '#4CDB8C', '#FF4C4C', '#FF9F43'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4CDB8C'], ['#FF4C4C', '#4C84FF', '#4CDB8C', '#4CDB8C'], ['#FF9F43', '#4C84FF', '#FF9F43', '#FF9F43'], [], []]
  },
  // ==================== 成长篇 (29-38) - 5 色 7 杯 ====================
  {
    level: 29, colors: 5, emptyTubes: 2,
    tubes: [['#A855F7', '#A855F7', '#FF9F43', '#4C84FF'], ['#4C84FF', '#FF9F43', '#FF9F43', '#4C84FF'], ['#4CDB8C', '#FF4C4C', '#4CDB8C', '#FF9F43'], ['#A855F7', '#FF4C4C', '#4CDB8C', '#A855F7'], ['#4C84FF', '#FF4C4C', '#4CDB8C', '#FF4C4C'], [], []]
  },
  {
    level: 30, colors: 5, emptyTubes: 2,
    tubes: [['#4C84FF', '#FF4C4C', '#4CDB8C', '#FF9F43'], ['#FF4C4C', '#4CDB8C', '#4CDB8C', '#4C84FF'], ['#4C84FF', '#FF4C4C', '#FF9F43', '#FF9F43'], ['#FF4C4C', '#A855F7', '#FF9F43', '#A855F7'], ['#4C84FF', '#A855F7', '#A855F7', '#4CDB8C'], [], []]
  },
  {
    level: 31, colors: 5, emptyTubes: 2,
    tubes: [['#A855F7', '#FF4C4C', '#4CDB8C', '#FF4C4C'], ['#4CDB8C', '#A855F7', '#FF4C4C', '#A855F7'], ['#4C84FF', '#FF9F43', '#FF4C4C', '#FF9F43'], ['#4C84FF', '#4C84FF', '#4CDB8C', '#A855F7'], ['#FF9F43', '#4C84FF', '#4CDB8C', '#FF9F43'], [], []]
  },
  {
    level: 32, colors: 5, emptyTubes: 2,
    tubes: [['#FF9F43', '#4C84FF', '#4CDB8C', '#A855F7'], ['#FF9F43', '#FF4C4C', '#4C84FF', '#A855F7'], ['#4C84FF', '#FF4C4C', '#FF9F43', '#4C84FF'], ['#4CDB8C', '#FF9F43', '#4CDB8C', '#4CDB8C'], ['#A855F7', '#FF4C4C', '#A855F7', '#FF4C4C'], [], []]
  },
  {
    level: 33, colors: 5, emptyTubes: 2,
    tubes: [['#4CDB8C', '#FF9F43', '#4CDB8C', '#A855F7'], ['#4C84FF', '#FF9F43', '#FF4C4C', '#A855F7'], ['#A855F7', '#4CDB8C', '#FF9F43', '#FF4C4C'], ['#4C84FF', '#A855F7', '#FF4C4C', '#4C84FF'], ['#FF9F43', '#FF4C4C', '#4CDB8C', '#4C84FF'], [], []]
  },
  {
    level: 34, colors: 5, emptyTubes: 2,
    tubes: [['#4C84FF', '#FF9F43', '#4C84FF', '#4C84FF'], ['#4CDB8C', '#4C84FF', '#A855F7', '#FF4C4C'], ['#FF9F43', '#A855F7', '#FF4C4C', '#4CDB8C'], ['#4CDB8C', '#FF4C4C', '#A855F7', '#FF9F43'], ['#A855F7', '#4CDB8C', '#FF4C4C', '#FF9F43'], [], []]
  },
  {
    level: 35, colors: 5, emptyTubes: 2,
    tubes: [['#FF4C4C', '#A855F7', '#A855F7', '#4CDB8C'], ['#4C84FF', '#4C84FF', '#FF9F43', '#FF9F43'], ['#A855F7', '#4CDB8C', '#FF9F43', '#4CDB8C'], ['#4C84FF', '#A855F7', '#4C84FF', '#FF4C4C'], ['#FF9F43', '#FF4C4C', '#4CDB8C', '#FF4C4C'], [], []]
  },
  {
    level: 36, colors: 5, emptyTubes: 2,
    tubes: [['#4C84FF', '#4CDB8C', '#4CDB8C', '#FF4C4C'], ['#4C84FF', '#A855F7', '#A855F7', '#FF9F43'], ['#FF9F43', '#FF9F43', '#FF4C4C', '#A855F7'], ['#FF9F43', '#FF4C4C', '#4CDB8C', '#A855F7'], ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'], [], []]
  },
  {
    level: 37, colors: 5, emptyTubes: 2,
    tubes: [['#4CDB8C', '#4CDB8C', '#FF4C4C', '#4CDB8C'], ['#A855F7', '#A855F7', '#FF4C4C', '#A855F7'], ['#4C84FF', '#4CDB8C', '#4C84FF', '#4C84FF'], ['#FF9F43', '#4C84FF', '#FF4C4C', '#FF9F43'], ['#FF4C4C', '#A855F7', '#FF9F43', '#FF9F43'], [], []]
  },
  {
    level: 38, colors: 5, emptyTubes: 2,
    tubes: [['#4C84FF', '#FF9F43', '#A855F7', '#A855F7'], ['#FF9F43', '#A855F7', '#FF9F43', '#FF4C4C'], ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'], ['#A855F7', '#FF9F43', '#4C84FF', '#4CDB8C'], ['#4CDB8C', '#4CDB8C', '#FF4C4C', '#FF4C4C'], [], []]
  },
  // ==================== 挑战篇 (39-50) - 6 色 8 杯 ====================
  {
    level: 39, colors: 6, emptyTubes: 2,
    tubes: [['#FF4C4C', '#4CDB8C', '#22D3EE', '#4CDB8C'], ['#22D3EE', '#4CDB8C', '#A855F7', '#22D3EE'], ['#4C84FF', '#4C84FF', '#FF9F43', '#22D3EE'], ['#FF4C4C', '#FF4C4C', '#FF4C4C', '#A855F7'], ['#FF9F43', '#4C84FF', '#A855F7', '#FF9F43'], ['#FF9F43', '#4CDB8C', '#A855F7', '#4C84FF'], [], []]
  },
  {
    level: 40, colors: 6, emptyTubes: 2,
    tubes: [['#4C84FF', '#22D3EE', '#4CDB8C', '#4C84FF'], ['#FF4C4C', '#22D3EE', '#22D3EE', '#4CDB8C'], ['#4CDB8C', '#FF9F43', '#FF4C4C', '#FF4C4C'], ['#A855F7', '#A855F7', '#FF4C4C', '#A855F7'], ['#4CDB8C', '#FF9F43', '#A855F7', '#22D3EE'], ['#4C84FF', '#FF9F43', '#4C84FF', '#FF9F43'], [], []]
  },
  {
    level: 41, colors: 6, emptyTubes: 2,
    tubes: [['#22D3EE', '#A855F7', '#A855F7', '#FF9F43'], ['#4CDB8C', '#4C84FF', '#4CDB8C', '#FF9F43'], ['#FF4C4C', '#FF4C4C', '#4C84FF', '#22D3EE'], ['#22D3EE', '#FF4C4C', '#4CDB8C', '#4C84FF'], ['#4C84FF', '#FF9F43', '#A855F7', '#4CDB8C'], ['#FF9F43', '#FF4C4C', '#A855F7', '#22D3EE'], [], []]
  },
  {
    level: 42, colors: 6, emptyTubes: 2,
    tubes: [['#A855F7', '#A855F7', '#22D3EE', '#4CDB8C'], ['#22D3EE', '#FF9F43', '#4C84FF', '#A855F7'], ['#FF4C4C', '#FF9F43', '#FF4C4C', '#FF4C4C'], ['#A855F7', '#FF9F43', '#4C84FF', '#22D3EE'], ['#22D3EE', '#FF9F43', '#4CDB8C', '#FF4C4C'], ['#4CDB8C', '#4CDB8C', '#4C84FF', '#4C84FF'], [], []]
  },
  {
    level: 43, colors: 6, emptyTubes: 2,
    tubes: [['#22D3EE', '#4CDB8C', '#22D3EE', '#FF4C4C'], ['#FF9F43', '#4C84FF', '#FF4C4C', '#FF9F43'], ['#A855F7', '#4C84FF', '#22D3EE', '#4CDB8C'], ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'], ['#4C84FF', '#4C84FF', '#FF4C4C', '#22D3EE'], ['#4CDB8C', '#A855F7', '#A855F7', '#FF9F43'], [], []]
  },
  {
    level: 44, colors: 6, emptyTubes: 2,
    tubes: [['#FF9F43', '#FF9F43', '#A855F7', '#22D3EE'], ['#FF4C4C', '#FF9F43', '#FF4C4C', '#4C84FF'], ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'], ['#4C84FF', '#A855F7', '#4CDB8C', '#A855F7'], ['#FF9F43', '#22D3EE', '#FF4C4C', '#4C84FF'], ['#4CDB8C', '#22D3EE', '#4CDB8C', '#22D3EE'], [], []]
  },
  {
    level: 45, colors: 6, emptyTubes: 2,
    tubes: [['#FF4C4C', '#FF9F43', '#A855F7', '#4CDB8C'], ['#4C84FF', '#FF4C4C', '#A855F7', '#22D3EE'], ['#4CDB8C', '#A855F7', '#A855F7', '#22D3EE'], ['#4C84FF', '#4C84FF', '#4CDB8C', '#4CDB8C'], ['#22D3EE', '#FF9F43', '#FF4C4C', '#FF4C4C'], ['#FF9F43', '#FF9F43', '#22D3EE', '#4C84FF'], [], []]
  },
  {
    level: 46, colors: 6, emptyTubes: 2,
    tubes: [['#4CDB8C', '#4C84FF', '#22D3EE', '#4C84FF'], ['#A855F7', '#FF9F43', '#A855F7', '#22D3EE'], ['#A855F7', '#FF4C4C', '#A855F7', '#4C84FF'], ['#FF4C4C', '#FF9F43', '#FF9F43', '#4C84FF'], ['#22D3EE', '#FF4C4C', '#4CDB8C', '#22D3EE'], ['#4CDB8C', '#FF4C4C', '#4CDB8C', '#FF9F43'], [], []]
  },
  {
    level: 47, colors: 6, emptyTubes: 2,
    tubes: [['#4CDB8C', '#FF9F43', '#4C84FF', '#FF4C4C'], ['#A855F7', '#FF4C4C', '#A855F7', '#4C84FF'], ['#22D3EE', '#FF4C4C', '#4CDB8C', '#4C84FF'], ['#22D3EE', '#FF4C4C', '#4CDB8C', '#4C84FF'], ['#FF9F43', '#FF9F43', '#A855F7', '#A855F7'], ['#4CDB8C', '#FF9F43', '#22D3EE', '#22D3EE'], [], []]
  },
  {
    level: 48, colors: 6, emptyTubes: 2,
    tubes: [['#22D3EE', '#4C84FF', '#FF9F43', '#4CDB8C'], ['#FF4C4C', '#22D3EE', '#FF9F43', '#FF9F43'], ['#22D3EE', '#22D3EE', '#A855F7', '#4C84FF'], ['#4CDB8C', '#4C84FF', '#FF4C4C', '#A855F7'], ['#FF4C4C', '#A855F7', '#FF4C4C', '#A855F7'], ['#4CDB8C', '#FF9F43', '#4CDB8C', '#4C84FF'], [], []]
  },
  {
    level: 49, colors: 6, emptyTubes: 2,
    tubes: [['#FF9F43', '#4C84FF', '#FF4C4C', '#A855F7'], ['#4C84FF', '#22D3EE', '#FF4C4C', '#4CDB8C'], ['#FF9F43', '#22D3EE', '#4CDB8C', '#4C84FF'], ['#A855F7', '#22D3EE', '#A855F7', '#FF4C4C'], ['#FF4C4C', '#FF9F43', '#4CDB8C', '#A855F7'], ['#4CDB8C', '#4C84FF', '#22D3EE', '#FF9F43'], [], []]
  },
  {
    level: 50, colors: 6, emptyTubes: 2,
    tubes: [['#A855F7', '#FF9F43', '#FF4C4C', '#4CDB8C'], ['#4C84FF', '#A855F7', '#4CDB8C', '#FF9F43'], ['#22D3EE', '#FF4C4C', '#4C84FF', '#FF9F43'], ['#FF4C4C', '#4C84FF', '#22D3EE', '#4C84FF'], ['#A855F7', '#22D3EE', '#FF9F43', '#A855F7'], ['#FF4C4C', '#4CDB8C', '#4CDB8C', '#22D3EE'], [], []]
  },
];

module.exports = LEVELS;
