// =============================================================
// 关卡数据模块：20 关可变容量关卡（DFS+BFS 验证有解）
// capacity 字段控制每杯最大水滴数（4/5/6）
// 难度递增：颜色数↑ 容量↑ 空杯数↓
// =============================================================

const LEVELS = [
  // ==================== 容量4 入门（第1-6关）====================
  {
    level: 1, colors: 2, emptyTubes: 2, capacity: 4,
    tubes: [['#FF4C4C', '#FF4C4C', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#4C84FF', '#4C84FF', '#4C84FF'], [], []]
  },
  {
    level: 2, colors: 2, emptyTubes: 1, capacity: 4,
    tubes: [['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'], []]
  },
  {
    level: 3, colors: 3, emptyTubes: 2, capacity: 4,
    tubes: [['#4CDB8C', '#4C84FF', '#FF4C4C', '#4CDB8C'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'], ['#4CDB8C', '#4C84FF', '#4CDB8C', '#FF4C4C'], [], []]
  },
  {
    level: 4, colors: 3, emptyTubes: 1, capacity: 4,
    tubes: [['#4C84FF', '#4CDB8C', '#4C84FF', '#FF4C4C'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4CDB8C'], ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4CDB8C'], []]
  },
  {
    level: 5, colors: 4, emptyTubes: 2, capacity: 4,
    tubes: [['#4CDB8C', '#FF9F43', '#FF4C4C', '#4C84FF'], ['#4CDB8C', '#FF9F43', '#4C84FF', '#FF4C4C'], ['#4CDB8C', '#4C84FF', '#FF9F43', '#FF4C4C'], ['#4CDB8C', '#4C84FF', '#FF9F43', '#FF4C4C'], [], []]
  },
  {
    level: 6, colors: 4, emptyTubes: 1, capacity: 4,
    tubes: [['#FF4C4C', '#FF9F43', '#4CDB8C', '#4C84FF'], ['#FF4C4C', '#4CDB8C', '#FF9F43', '#4C84FF'], ['#FF4C4C', '#FF9F43', '#FF4C4C', '#4CDB8C'], ['#4C84FF', '#FF9F43', '#4C84FF', '#4CDB8C'], []]
  },
  // ==================== 容量5 中期（第7-12关）====================
  {
    level: 7, colors: 2, emptyTubes: 2, capacity: 5,
    tubes: [['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C'], ['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'], [], []]
  },
  {
    level: 8, colors: 3, emptyTubes: 2, capacity: 5,
    tubes: [['#FF4C4C', '#4C84FF', '#4CDB8C', '#4C84FF', '#FF4C4C'], ['#FF4C4C', '#4CDB8C', '#FF4C4C', '#4C84FF', '#FF4C4C'], ['#4CDB8C', '#4C84FF', '#4CDB8C', '#4C84FF', '#4CDB8C'], [], []]
  },
  {
    level: 9, colors: 3, emptyTubes: 1, capacity: 5,
    tubes: [['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C', '#4CDB8C'], ['#4C84FF', '#4CDB8C', '#4C84FF', '#4CDB8C', '#FF4C4C'], ['#4C84FF', '#4CDB8C', '#FF4C4C', '#FF4C4C', '#4C84FF'], []]
  },
  {
    level: 10, colors: 4, emptyTubes: 2, capacity: 5,
    tubes: [['#4C84FF', '#FF4C4C', '#4CDB8C', '#4C84FF', '#FF4C4C'], ['#4C84FF', '#FF9F43', '#4CDB8C', '#FF9F43', '#4C84FF'], ['#FF9F43', '#4C84FF', '#FF4C4C', '#FF9F43', '#4CDB8C'], ['#FF4C4C', '#4CDB8C', '#FF9F43', '#4CDB8C', '#FF4C4C'], [], []]
  },
  {
    level: 11, colors: 4, emptyTubes: 1, capacity: 5,
    tubes: [['#4C84FF', '#FF4C4C', '#FF9F43', '#4C84FF', '#FF4C4C'], ['#FF9F43', '#4C84FF', '#FF9F43', '#4CDB8C', '#FF4C4C'], ['#FF9F43', '#FF4C4C', '#4CDB8C', '#4CDB8C', '#FF4C4C'], ['#FF9F43', '#4CDB8C', '#4C84FF', '#4CDB8C', '#4C84FF'], []]
  },
  {
    level: 12, colors: 5, emptyTubes: 2, capacity: 5,
    tubes: [['#A855F7', '#4C84FF', '#4CDB8C', '#FF4C4C', '#FF9F43'], ['#4CDB8C', '#4C84FF', '#A855F7', '#4CDB8C', '#4C84FF'], ['#4CDB8C', '#FF9F43', '#FF4C4C', '#4CDB8C', '#FF4C4C'], ['#FF4C4C', '#4C84FF', '#A855F7', '#4C84FF', '#FF9F43'], ['#FF9F43', '#A855F7', '#FF4C4C', '#A855F7', '#FF9F43'], [], []]
  },
  // ==================== 容量6 后期（第13-17关）====================
  {
    level: 13, colors: 2, emptyTubes: 2, capacity: 6,
    tubes: [['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C'], ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'], [], []]
  },
  {
    level: 14, colors: 3, emptyTubes: 2, capacity: 6,
    tubes: [['#4C84FF', '#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF', '#4CDB8C'], ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF4C4C', '#4CDB8C', '#FF4C4C'], ['#4CDB8C', '#FF4C4C', '#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'], [], []]
  },
  {
    level: 15, colors: 3, emptyTubes: 1, capacity: 6,
    tubes: [['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'], ['#4C84FF', '#4CDB8C', '#4C84FF', '#FF4C4C', '#4CDB8C', '#4C84FF'], ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C', '#4CDB8C', '#FF4C4C'], []]
  },
  {
    level: 16, colors: 4, emptyTubes: 2, capacity: 6,
    tubes: [['#FF4C4C', '#4CDB8C', '#4C84FF', '#FF9F43', '#4C84FF', '#4CDB8C'], ['#4CDB8C', '#FF9F43', '#4C84FF', '#4CDB8C', '#FF9F43', '#FF4C4C'], ['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C', '#FF9F43', '#4CDB8C'], ['#4C84FF', '#FF9F43', '#FF4C4C', '#FF9F43', '#4CDB8C', '#FF4C4C'], [], []]
  },
  {
    level: 17, colors: 4, emptyTubes: 1, capacity: 6,
    tubes: [['#4CDB8C', '#FF4C4C', '#4CDB8C', '#4CDB8C', '#FF9F43', '#4CDB8C'], ['#4C84FF', '#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43', '#FF4C4C'], ['#FF9F43', '#4CDB8C', '#FF4C4C', '#4C84FF', '#FF9F43', '#4C84FF'], ['#4C84FF', '#FF9F43', '#4C84FF', '#FF4C4C', '#FF9F43', '#FF4C4C'], []]
  },
  // ==================== 终极混合（第18-20关）====================
  {
    level: 18, colors: 5, emptyTubes: 2, capacity: 6,
    tubes: [['#A855F7', '#FF9F43', '#4C84FF', '#FF9F43', '#4CDB8C', '#A855F7'], ['#FF9F43', '#4CDB8C', '#FF9F43', '#4C84FF', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C', '#A855F7', '#FF4C4C'], ['#A855F7', '#FF4C4C', '#4C84FF', '#FF9F43', '#4C84FF', '#4CDB8C'], ['#4CDB8C', '#A855F7', '#4CDB8C', '#A855F7', '#FF9F43', '#FF4C4C'], [], []]
  },
  {
    level: 19, colors: 5, emptyTubes: 1, capacity: 5,
    tubes: [['#4CDB8C', '#FF9F43', '#4CDB8C', '#4C84FF', '#FF4C4C'], ['#4C84FF', '#4C84FF', '#4CDB8C', '#FF4C4C', '#4CDB8C'], ['#A855F7', '#4C84FF', '#A855F7', '#FF9F43', '#FF4C4C'], ['#FF9F43', '#FF4C4C', '#A855F7', '#FF9F43', '#A855F7'], ['#A855F7', '#4CDB8C', '#FF9F43', '#FF4C4C', '#4C84FF'], []]
  },
  {
    level: 20, colors: 5, emptyTubes: 1, capacity: 6,
    tubes: [['#4CDB8C', '#A855F7', '#FF9F43', '#FF9F43', '#4C84FF', '#A855F7'], ['#FF9F43', '#A855F7', '#FF4C4C', '#4C84FF', '#4C84FF', '#FF9F43'], ['#4CDB8C', '#FF4C4C', '#A855F7', '#4C84FF', '#FF4C4C', '#4C84FF'], ['#FF4C4C', '#FF9F43', '#4CDB8C', '#FF4C4C', '#4CDB8C', '#4C84FF'], ['#4CDB8C', '#FF4C4C', '#4CDB8C', '#A855F7', '#A855F7', '#FF9F43'], []]
  },
];

module.exports = LEVELS;
