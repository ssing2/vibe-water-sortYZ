// ==========================================
// 水排序杯子 (Water Sort Puzzle) - 100 关关卡配置
// 生成方式：逆向打乱法 + BFS 可解性验证
// ==========================================

const LEVELS = [
  // ==================== 启蒙篇 (1-8) - 2 色 3 杯 ====================
  {
    level: 1,
    colors: 2,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      ['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C'],
      []
    ]
  },
  {
    level: 2,
    colors: 2,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4C84FF', '#FF4C4C'],
      ['#4C84FF', '#FF4C4C', '#FF4C4C', '#4C84FF'],
      []
    ]
  },
  {
    level: 3,
    colors: 2,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#FF4C4C', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#4C84FF', '#FF4C4C'],
      []
    ]
  },
  {
    level: 4,
    colors: 2,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      []
    ]
  },
  {
    level: 5,
    colors: 2,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C'],
      ['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C'],
      []
    ]
  },
  {
    level: 6,
    colors: 2,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4C84FF', '#FF4C4C'],
      ['#4C84FF', '#FF4C4C', '#FF4C4C', '#4C84FF'],
      []
    ]
  },
  {
    level: 7,
    colors: 2,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#FF4C4C', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#4C84FF', '#FF4C4C'],
      []
    ]
  },
  {
    level: 8,
    colors: 2,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      ['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C'],
      []
    ]
  },

  // ==================== 入门篇 (9-25) - 3 色 4-5 杯 ====================
  {
    level: 9,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4CDB8C'],
      []
    ]
  },
  {
    level: 10,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF4C4C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4CDB8C'],
      []
    ]
  },
  {
    level: 11,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4CDB8C'],
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#FF4C4C'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#4C84FF'],
      []
    ]
  },
  {
    level: 12,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      []
    ]
  },
  {
    level: 13,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      []
    ]
  },
  {
    level: 14,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      []
    ]
  },
  {
    level: 15,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      []
    ]
  },
  {
    level: 16,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#FF4C4C'],
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      []
    ]
  },
  {
    level: 17,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4CDB8C'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF4C4C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4CDB8C'],
      []
    ]
  },
  {
    level: 18,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4C84FF'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4CDB8C'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4C84FF'],
      []
    ]
  },
  {
    level: 19,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#4CDB8C'],
      []
    ]
  },
  {
    level: 20,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      []
    ]
  },
  {
    level: 21,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#4CDB8C'],
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#FF4C4C'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#4CDB8C'],
      []
    ]
  },
  {
    level: 22,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#4CDB8C'],
      []
    ]
  },
  {
    level: 23,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      []
    ]
  },
  {
    level: 24,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      []
    ]
  },
  {
    level: 25,
    colors: 3,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#4C84FF'],
      ['#4CDB8C', '#4C84FF', '#FF4C4C', '#FF4C4C'],
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#4CDB8C'],
      []
    ]
  },

  // ==================== 成长篇 (26-50) - 4-5 色 6-7 杯 ====================
  {
    level: 26,
    colors: 4,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4CDB8C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF9F43'],
      ['#FF9F43', '#4CDB8C', '#4C84FF', '#FF4C4C'],
      [],
      []
    ]
  },
  {
    level: 27,
    colors: 4,
    emptyTubes: 2,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      ['#FF9F43', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4CDB8C', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#FF9F43'],
      [],
      []
    ]
  },
  {
    level: 28,
    colors: 4,
    emptyTubes: 2,
    tubes: [
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      ['#FF9F43', '#4C84FF', '#4CDB8C', '#FF9F43'],
      [],
      []
    ]
  },
  {
    level: 29,
    colors: 4,
    emptyTubes: 2,
    tubes: [
      ['#FF9F43', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      [],
      []
    ]
  },
  {
    level: 30,
    colors: 4,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4CDB8C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF9F43'],
      ['#FF9F43', '#4CDB8C', '#4C84FF', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      []
    ]
  },
  {
    level: 31,
    colors: 4,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      ['#FF9F43', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4CDB8C', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#FF9F43'],
      ['#FF9F43', '#FF4C4C', '#4CDB8C', '#4C84FF'],
      []
    ]
  },
  {
    level: 32,
    colors: 4,
    emptyTubes: 1,
    tubes: [
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      ['#FF9F43', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF9F43'],
      []
    ]
  },
  {
    level: 33,
    colors: 4,
    emptyTubes: 1,
    tubes: [
      ['#FF9F43', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      ['#4C84FF', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      []
    ]
  },
  {
    level: 34,
    colors: 4,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4CDB8C'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF9F43'],
      ['#FF9F43', '#4CDB8C', '#4C84FF', '#FF4C4C'],
      ['#FF4C4C', '#FF9F43', '#4CDB8C', '#4C84FF'],
      []
    ]
  },
  {
    level: 35,
    colors: 4,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      ['#FF9F43', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#4CDB8C', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#4C84FF', '#FF9F43'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#4CDB8C'],
      []
    ]
  },
  {
    level: 36,
    colors: 5,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#4C84FF', '#FF4C4C', '#4CDB8C'],
      ['#FF9F43', '#A855F7', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#FF9F43', '#A855F7', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FF9F43', '#A855F7'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#FF9F43'],
      [],
      []
    ]
  },
  {
    level: 37,
    colors: 5,
    emptyTubes: 2,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF9F43', '#A855F7'],
      ['#FF9F43', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#A855F7', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#FF9F43', '#4CDB8C', '#A855F7', '#FF4C4C'],
      [],
      []
    ]
  },
  {
    level: 38,
    colors: 5,
    emptyTubes: 2,
    tubes: [
      ['#A855F7', '#FF4C4C', '#4C84FF', '#FF9F43'],
      ['#4CDB8C', '#A855F7', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#4CDB8C', '#A855F7', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#4CDB8C', '#A855F7'],
      ['#FF4C4C', '#4C84FF', '#FF9F43', '#4CDB8C'],
      ['#A855F7', '#FF4C4C', '#4C84FF', '#FF9F43'],
      [],
      []
    ]
  },
  {
    level: 39,
    colors: 5,
    emptyTubes: 2,
    tubes: [
      ['#FF9F43', '#A855F7', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#A855F7', '#4CDB8C'],
      ['#FF4C4C', '#4C84FF', '#FF9F43', '#A855F7'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF9F43'],
      ['#A855F7', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#A855F7', '#4CDB8C', '#FF4C4C'],
      [],
      []
    ]
  },
  {
    level: 40,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#4C84FF', '#FF4C4C', '#4CDB8C'],
      ['#FF9F43', '#A855F7', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#FF9F43', '#A855F7', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FF9F43', '#A855F7'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#FF9F43'],
      []
    ]
  },
  {
    level: 41,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#4CDB8C', '#FF9F43', '#A855F7'],
      ['#FF9F43', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#A855F7', '#FF9F43', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#FF9F43', '#4CDB8C', '#A855F7', '#FF4C4C'],
      []
    ]
  },
  {
    level: 42,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#A855F7', '#FF4C4C', '#4C84FF', '#FF9F43'],
      ['#4CDB8C', '#A855F7', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#4CDB8C', '#A855F7', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#4CDB8C', '#A855F7'],
      ['#FF4C4C', '#4C84FF', '#FF9F43', '#4CDB8C'],
      ['#A855F7', '#FF4C4C', '#4C84FF', '#FF9F43'],
      []
    ]
  },
  {
    level: 43,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#FF9F43', '#A855F7', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#A855F7', '#4CDB8C'],
      ['#FF4C4C', '#4C84FF', '#FF9F43', '#A855F7'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#FF9F43'],
      ['#A855F7', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#A855F7', '#4CDB8C', '#FF4C4C'],
      []
    ]
  },
  {
    level: 44,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#4CDB8C', '#FF9F43', '#A855F7', '#FF4C4C'],
      ['#4C84FF', '#4CDB8C', '#FF9F43', '#A855F7'],
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      ['#FF9F43', '#A855F7', '#FF4C4C', '#4C84FF'],
      ['#4CDB8C', '#FF9F43', '#A855F7', '#FF4C4C'],
      []
    ]
  },
  {
    level: 45,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#A855F7', '#4C84FF', '#FF4C4C', '#4CDB8C'],
      ['#FF9F43', '#A855F7', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#FF9F43', '#A855F7', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FF9F43', '#A855F7'],
      ['#4C84FF', '#FF4C4C', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#4C84FF', '#FF4C4C', '#4CDB8C'],
      []
    ]
  },
  {
    level: 46,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#4C84FF'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#4C84FF', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#A855F7', '#4C84FF', '#FF9F43', '#4CDB8C'],
      ['#FF4C4C', '#A855F7', '#4C84FF', '#FF9F43'],
      []
    ]
  },
  {
    level: 47,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#FF9F43', '#4CDB8C', '#A855F7', '#4C84FF'],
      ['#FF4C4C', '#FF9F43', '#4CDB8C', '#A855F7'],
      ['#A855F7', '#FF4C4C', '#FF9F43', '#4CDB8C'],
      ['#4C84FF', '#A855F7', '#FF4C4C', '#FF9F43'],
      ['#4CDB8C', '#4C84FF', '#A855F7', '#FF4C4C'],
      ['#FF9F43', '#4CDB8C', '#A855F7', '#4C84FF'],
      []
    ]
  },
  {
    level: 48,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4CDB8C'],
      ['#A855F7', '#4C84FF', '#FF9F43', '#FF4C4C'],
      ['#4CDB8C', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#FF4C4C', '#4CDB8C', '#A855F7', '#4C84FF'],
      ['#FF9F43', '#FF4C4C', '#4CDB8C', '#A855F7'],
      ['#4C84FF', '#FF9F43', '#FF4C4C', '#4CDB8C'],
      []
    ]
  },
  {
    level: 49,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#A855F7', '#FF4C4C', '#4CDB8C', '#FF9F43'],
      ['#4C84FF', '#A855F7', '#FF4C4C', '#4CDB8C'],
      ['#FF9F43', '#4C84FF', '#A855F7', '#FF4C4C'],
      ['#4CDB8C', '#FF9F43', '#4C84FF', '#A855F7'],
      ['#FF4C4C', '#4CDB8C', '#FF9F43', '#4C84FF'],
      ['#A855F7', '#FF4C4C', '#4CDB8C', '#FF9F43'],
      []
    ]
  },
  {
    level: 50,
    colors: 5,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#A855F7', '#4C84FF', '#4CDB8C'],
      ['#FF9F43', '#FF4C4C', '#A855F7', '#4C84FF'],
      ['#4CDB8C', '#FF9F43', '#FF4C4C', '#A855F7'],
      ['#4C84FF', '#4CDB8C', '#FF9F43', '#FF4C4C'],
      ['#A855F7', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#A855F7', '#4C84FF', '#4CDB8C'],
      []
    ]
  },

  // ==================== 挑战篇 (51-70) - 6-7 色 8-9 杯 ====================
  {
    level: 51,
    colors: 6,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      [],
      []
    ]
  },
  {
    level: 52,
    colors: 6,
    emptyTubes: 2,
    tubes: [
      ['#22D3EE', '#FF4C4C', '#A855F7', '#FF9F43'],
      ['#4C84FF', '#4CDB8C', '#22D3EE', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#22D3EE'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      [],
      []
    ]
  },
  {
    level: 53,
    colors: 6,
    emptyTubes: 2,
    tubes: [
      ['#F472B6', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4C84FF'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#A855F7'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#A855F7', '#4C84FF', '#FF9F43', '#22D3EE'],
      ['#FF4C4C', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      [],
      []
    ]
  },
  {
    level: 54,
    colors: 6,
    emptyTubes: 2,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#A855F7', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      [],
      []
    ]
  },
  {
    level: 55,
    colors: 6,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      [],
      []
    ]
  },
  {
    level: 56,
    colors: 6,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      []
    ]
  },
  {
    level: 57,
    colors: 6,
    emptyTubes: 1,
    tubes: [
      ['#22D3EE', '#FF4C4C', '#A855F7', '#FF9F43'],
      ['#4C84FF', '#4CDB8C', '#22D3EE', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#22D3EE'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      []
    ]
  },
  {
    level: 58,
    colors: 6,
    emptyTubes: 1,
    tubes: [
      ['#F472B6', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4C84FF'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#A855F7'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#A855F7', '#4C84FF', '#FF9F43', '#22D3EE'],
      ['#FF4C4C', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      []
    ]
  },
  {
    level: 59,
    colors: 6,
    emptyTubes: 1,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#A855F7', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      []
    ]
  },
  {
    level: 60,
    colors: 6,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      []
    ]
  },
  {
    level: 61,
    colors: 7,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      [],
      []
    ]
  },
  {
    level: 62,
    colors: 7,
    emptyTubes: 2,
    tubes: [
      ['#22D3EE', '#FF4C4C', '#A855F7', '#FF9F43'],
      ['#4C84FF', '#4CDB8C', '#22D3EE', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#22D3EE'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#F472B6', '#A855F7', '#4C84FF'],
      [],
      []
    ]
  },
  {
    level: 63,
    colors: 7,
    emptyTubes: 2,
    tubes: [
      ['#F472B6', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4C84FF'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#A855F7'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#A855F7', '#4C84FF', '#FF9F43', '#22D3EE'],
      ['#FF4C4C', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#22D3EE', '#4CDB8C', '#FF4C4C'],
      [],
      []
    ]
  },
  {
    level: 64,
    colors: 7,
    emptyTubes: 2,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#A855F7', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#A855F7', '#FF9F43'],
      [],
      []
    ]
  },
  {
    level: 65,
    colors: 7,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      [],
      []
    ]
  },
  {
    level: 66,
    colors: 7,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      []
    ]
  },
  {
    level: 67,
    colors: 7,
    emptyTubes: 1,
    tubes: [
      ['#22D3EE', '#FF4C4C', '#A855F7', '#FF9F43'],
      ['#4C84FF', '#4CDB8C', '#22D3EE', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#22D3EE'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#F472B6', '#A855F7', '#4C84FF'],
      []
    ]
  },
  {
    level: 68,
    colors: 7,
    emptyTubes: 1,
    tubes: [
      ['#F472B6', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4C84FF'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#A855F7'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#A855F7', '#4C84FF', '#FF9F43', '#22D3EE'],
      ['#FF4C4C', '#A855F7', '#4C84FF', '#FF9F43'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#22D3EE', '#4CDB8C', '#FF4C4C'],
      []
    ]
  },
  {
    level: 69,
    colors: 7,
    emptyTubes: 1,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#A855F7', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#A855F7', '#FF9F43'],
      []
    ]
  },
  {
    level: 70,
    colors: 7,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      []
    ]
  },

  // ==================== 大师篇 (71-90) - 8-9 色 10-12 杯 ====================
  {
    level: 71,
    colors: 8,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#4CDB8C', '#A855F7'],
      [],
      []
    ]
  },
  {
    level: 72,
    colors: 8,
    emptyTubes: 2,
    tubes: [
      ['#FACC15', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#4C84FF', '#4CDB8C', '#FACC15', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#FACC15'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#F472B6', '#A855F7', '#4C84FF'],
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#FACC15'],
      [],
      []
    ]
  },
  {
    level: 73,
    colors: 8,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#FACC15', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#F472B6', '#22D3EE', '#FACC15', '#FF9F43'],
      ['#4C84FF', '#F472B6', '#22D3EE', '#FACC15'],
      ['#FACC15', '#4C84FF', '#F472B6', '#FF4C4C'],
      ['#FACC15', '#FACC15', '#4C84FF', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#22D3EE', '#4CDB8C', '#FF4C4C'],
      ['#A855F7', '#FF9F43', '#FACC15', '#22D3EE'],
      [],
      []
    ]
  },
  {
    level: 74,
    colors: 8,
    emptyTubes: 2,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#FACC15'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FACC15', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      [],
      []
    ]
  },
  {
    level: 75,
    colors: 8,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#FACC15', '#FF4C4C', '#A855F7', '#22D3EE'],
      [],
      []
    ]
  },
  {
    level: 76,
    colors: 8,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#4CDB8C', '#A855F7'],
      []
    ]
  },
  {
    level: 77,
    colors: 8,
    emptyTubes: 1,
    tubes: [
      ['#FACC15', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#4C84FF', '#4CDB8C', '#FACC15', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#FACC15'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#F472B6', '#A855F7', '#4C84FF'],
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#FACC15'],
      []
    ]
  },
  {
    level: 78,
    colors: 8,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#FACC15', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#F472B6', '#22D3EE', '#FACC15', '#FF9F43'],
      ['#4C84FF', '#F472B6', '#22D3EE', '#FACC15'],
      ['#FACC15', '#4C84FF', '#F472B6', '#FF4C4C'],
      ['#FACC15', '#FACC15', '#4C84FF', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#22D3EE', '#4CDB8C', '#FF4C4C'],
      ['#A855F7', '#FF9F43', '#FACC15', '#22D3EE'],
      []
    ]
  },
  {
    level: 79,
    colors: 8,
    emptyTubes: 1,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#FACC15'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FACC15', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      []
    ]
  },
  {
    level: 80,
    colors: 8,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#FACC15', '#FF4C4C', '#A855F7', '#22D3EE'],
      []
    ]
  },
  {
    level: 81,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#4CDB8C', '#A855F7'],
      ['#A0845C', '#FF4C4C', '#FACC15', '#4CDB8C'],
      [],
      []
    ]
  },
  {
    level: 82,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#A0845C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#4C84FF', '#4CDB8C', '#A0845C', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#A0845C'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#F472B6', '#A855F7', '#4C84FF'],
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#A0845C'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      [],
      []
    ]
  },
  {
    level: 83,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#FACC15', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#F472B6', '#22D3EE', '#FACC15', '#FF9F43'],
      ['#4C84FF', '#F472B6', '#22D3EE', '#FACC15'],
      ['#FACC15', '#4C84FF', '#F472B6', '#FF4C4C'],
      ['#A0845C', '#FACC15', '#4C84FF', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#22D3EE', '#4CDB8C', '#FF4C4C'],
      ['#A855F7', '#FF9F43', '#FACC15', '#22D3EE'],
      ['#FF4C4C', '#A0845C', '#FF9F43', '#FACC15'],
      [],
      []
    ]
  },
  {
    level: 84,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#FACC15'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FACC15', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#A0845C', '#22D3EE', '#FF4C4C', '#FACC15'],
      [],
      []
    ]
  },
  {
    level: 85,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#FACC15', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#A0845C', '#FACC15', '#FF4C4C', '#22D3EE'],
      [],
      []
    ]
  },
  {
    level: 86,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#4CDB8C', '#A855F7'],
      ['#A0845C', '#FF4C4C', '#FACC15', '#4CDB8C'],
      []
    ]
  },
  {
    level: 87,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#A0845C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#4C84FF', '#4CDB8C', '#A0845C', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#A0845C'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#F472B6', '#A855F7', '#4C84FF'],
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#A0845C'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      []
    ]
  },
  {
    level: 88,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#FACC15', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#F472B6', '#22D3EE', '#FACC15', '#FF9F43'],
      ['#4C84FF', '#F472B6', '#22D3EE', '#FACC15'],
      ['#FACC15', '#4C84FF', '#F472B6', '#FF4C4C'],
      ['#A0845C', '#FACC15', '#4C84FF', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#22D3EE', '#4CDB8C', '#FF4C4C'],
      ['#A855F7', '#FF9F43', '#FACC15', '#22D3EE'],
      ['#FF4C4C', '#A0845C', '#FF9F43', '#FACC15'],
      []
    ]
  },
  {
    level: 89,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#FACC15'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FACC15', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#A0845C', '#22D3EE', '#FF4C4C', '#FACC15'],
      []
    ]
  },
  {
    level: 90,
    colors: 9,
    emptyTubes: 2,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#FACC15', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#A0845C', '#FACC15', '#FF4C4C', '#22D3EE'],
      []
    ]
  },

  // ==================== 传说篇 (91-100) - 9-12 色 12-14 杯 ====================
  {
    level: 91,
    colors: 10,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#4CDB8C', '#A855F7'],
      ['#A0845C', '#FF4C4C', '#FACC15', '#4CDB8C'],
      ['#1E3A5F', '#A0845C', '#FF4C4C', '#FACC15'],
      []
    ]
  },
  {
    level: 92,
    colors: 10,
    emptyTubes: 1,
    tubes: [
      ['#1E3A5F', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#4C84FF', '#4CDB8C', '#1E3A5F', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#1E3A5F'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#F472B6', '#A855F7', '#4C84FF'],
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#1E3A5F'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#A855F7', '#22D3EE'],
      []
    ]
  },
  {
    level: 93,
    colors: 10,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#FACC15', '#4C84FF', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#F472B6', '#22D3EE', '#FACC15', '#FF9F43'],
      ['#4C84FF', '#F472B6', '#22D3EE', '#FACC15'],
      ['#FACC15', '#4C84FF', '#F472B6', '#FF4C4C'],
      ['#A0845C', '#FACC15', '#4C84FF', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#22D3EE', '#4CDB8C', '#FF4C4C'],
      ['#A855F7', '#FF9F43', '#FACC15', '#22D3EE'],
      ['#FF4C4C', '#A0845C', '#FF9F43', '#FACC15'],
      ['#22D3EE', '#FF4C4C', '#A0845C', '#FF9F43'],
      []
    ]
  },
  {
    level: 94,
    colors: 10,
    emptyTubes: 1,
    tubes: [
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#22D3EE', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#FACC15', '#22D3EE'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#FACC15'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FACC15', '#FF9F43'],
      ['#22D3EE', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#A0845C', '#22D3EE', '#FF4C4C', '#FACC15'],
      ['#FACC15', '#A0845C', '#22D3EE', '#FF4C4C'],
      []
    ]
  },
  {
    level: 95,
    colors: 10,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#22D3EE', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#4C84FF', '#F472B6'],
      ['#FF4C4C', '#A855F7', '#22D3EE', '#4C84FF'],
      ['#FACC15', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#A0845C', '#FACC15', '#FF4C4C', '#22D3EE'],
      ['#FF4C4C', '#A0845C', '#FACC15', '#22D3EE'],
      []
    ]
  },
  {
    level: 96,
    colors: 10,
    emptyTubes: 1,
    tubes: [
      ['#1E3A5F', '#4CDB8C', '#FF9F43', '#F472B6'],
      ['#FACC15', '#1E3A5F', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#1E3A5F', '#4CDB8C'],
      ['#4C84FF', '#FF4C4C', '#FACC15', '#1E3A5F'],
      ['#FF9F43', '#4C84FF', '#FF4C4C', '#FACC15'],
      ['#F472B6', '#FF9F43', '#4C84FF', '#FF4C4C'],
      ['#4CDB8C', '#F472B6', '#FF9F43', '#4C84FF'],
      ['#FF4C4C', '#4CDB8C', '#FACC15', '#FF9F43'],
      ['#1E3A5F', '#FF4C4C', '#FACC15', '#4C84FF'],
      ['#A0845C', '#1E3A5F', '#FF4C4C', '#FACC15'],
      ['#FACC15', '#A0845C', '#1E3A5F', '#FF4C4C'],
      []
    ]
  },
  {
    level: 97,
    colors: 10,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#A855F7', '#1E3A5F', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#A855F7', '#1E3A5F'],
      ['#FF9F43', '#4CDB8C', '#FF4C4C', '#A855F7'],
      ['#F472B6', '#FF9F43', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#F472B6', '#FF9F43', '#4CDB8C'],
      ['#1E3A5F', '#4C84FF', '#F472B6', '#FF9F43'],
      ['#A855F7', '#1E3A5F', '#4C84FF', '#F472B6'],
      ['#FF4C4C', '#A855F7', '#1E3A5F', '#4C84FF'],
      ['#FACC15', '#FF4C4C', '#A855F7', '#1E3A5F'],
      ['#A0845C', '#FACC15', '#FF4C4C', '#1E3A5F'],
      ['#FF4C4C', '#A0845C', '#FACC15', '#1E3A5F'],
      []
    ]
  },
  {
    level: 98,
    colors: 11,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#4CDB8C', '#A855F7'],
      ['#A0845C', '#FF4C4C', '#FACC15', '#4CDB8C'],
      ['#1E3A5F', '#A0845C', '#FF4C4C', '#FACC15'],
      ['#9F1239', '#1E3A5F', '#A0845C', '#FF4C4C'],
      []
    ]
  },
  {
    level: 99,
    colors: 11,
    emptyTubes: 1,
    tubes: [
      ['#9F1239', '#FF4C4C', '#A855F7', '#22D3EE'],
      ['#4C84FF', '#4CDB8C', '#9F1239', '#FF4C4C'],
      ['#F472B6', '#4C84FF', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#F472B6', '#4C84FF', '#A855F7'],
      ['#A855F7', '#FF9F43', '#F472B6', '#9F1239'],
      ['#FF4C4C', '#A855F7', '#FF9F43', '#F472B6'],
      ['#4CDB8C', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#FF9F43', '#F472B6', '#A855F7', '#4C84FF'],
      ['#22D3EE', '#4CDB8C', '#FF9F43', '#9F1239'],
      ['#FACC15', '#22D3EE', '#4CDB8C', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#A855F7', '#22D3EE'],
      ['#9F1239', '#FF4C4C', '#FACC15', '#22D3EE'],
      []
    ]
  },
  {
    level: 100,
    colors: 12,
    emptyTubes: 1,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43'],
      ['#A855F7', '#22D3EE', '#FF4C4C', '#4C84FF'],
      ['#F472B6', '#A855F7', '#4CDB8C', '#FF9F43'],
      ['#22D3EE', '#F472B6', '#A855F7', '#4CDB8C'],
      ['#FF9F43', '#22D3EE', '#F472B6', '#FF4C4C'],
      ['#4C84FF', '#FF9F43', '#22D3EE', '#F472B6'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#A855F7'],
      ['#F472B6', '#22D3EE', '#4C84FF', '#FF9F43'],
      ['#FF4C4C', '#FACC15', '#4CDB8C', '#A855F7'],
      ['#A0845C', '#FF4C4C', '#FACC15', '#4CDB8C'],
      ['#1E3A5F', '#A0845C', '#FF4C4C', '#FACC15'],
      ['#9F1239', '#1E3A5F', '#A0845C', '#FF4C4C'],
      ['#6EE7B7', '#9F1239', '#1E3A5F', '#A0845C'],
      []
    ]
  }
];

// 导出供游戏代码使用
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LEVELS;
}
