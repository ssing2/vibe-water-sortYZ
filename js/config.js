// =============================================================
// 配置模块：设计 tokens、颜色映射与全局参数
// =============================================================

/**
 * 设计稿 Design Tokens
 * 包含颜色、杯子尺寸、间距、动画参数、布局与评分参数等所有视觉配置。
 */
const DESIGN = {
  // —— 颜色主题（渐变背景）——
  bgGradientTop: '#DDF7EE',
  bgGradientMid: '#BCEBDD',
  bgGradientBot: '#EAF8F1',
  bgPrimary: '#FDFCF5',
  bgSecondary: '#DFF3E9',
  textPrimary: '#24443D',
  textSecondary: '#66877D',
  textAccent: '#D99A35',
  borderTube: 'rgba(255,255,255,0.92)',
  borderTubeHighlight: 'rgba(255,255,255,1)',

  // —— 强调色 / 状态色 ——
  accentGreen: '#32B987',
  accentGreenLight: '#65D5AD',
  accentGreenDark: '#24775D',
  accentGold: '#F5C84B',
  accentGoldDark: '#D99A35',
  accentDanger: '#E4675F',
  starEmpty: 'rgba(36,68,61,0.16)',
  cardBgTop: 'rgba(255,255,255,0.90)',
  cardBgBottom: 'rgba(245,252,246,0.76)',
  cardBorder: 'rgba(255,255,255,0.96)',
  overlayMask: 'rgba(31,75,61,0.42)',
  lockedBg: '#E8ECE6',
  lockedText: '#A9B7B0',

  // —— 杯子尺寸 @1x 逻辑像素 ——
  tubeWidth: 66,
  tubeHeight: 204,
  waterUnit: 44,
  tubeGap: 18,
  tubeWall: 3,
  tubeRadius: 12,
  selectLift: 18,

  // —— 水块内缩 ——
  waterInset: 2,
  hitExpand: 20,

  // —— 倒水动画 ——
  pourDuration: 320,        // 倒水动画时长(ms)
  pourArcHeight: 80,        // 抛物线高度
  pourBlobSize: 20,         // 飞行水球大小

  // —— 选中动画 ——
  selectAnimDuration: 150,  // 选中弹起动画时长(ms)

  // —— 水面波浪 ——
  waveAmplitude: 2,         // 波浪振幅(px)
  waveSpeed: 0.003,         // 波浪速度

  // —— 背景粒子（浮动气泡）——
  bubbleCount: 15,          // 背景气泡数量
  bubbleMinR: 2,
  bubbleMaxR: 6,
  bubbleSpeed: 0.3,         // 气泡上升速度

  // —— 胜利粒子 ——
  winParticleCount: 40,     // 胜利彩带粒子数
  winAnimDuration: 500,     // 结算弹窗入场动画(ms)

  // —— 交互反馈 ——
  invalidFlashDuration: 420, // 非法操作红框闪烁(ms)
  toastDuration: 1800,       // 轻提示停留(ms)
  hintPulseSpeed: 0.006,     // 提示高亮呼吸速度

  // —— 杯子完成发光 ——
  completedGlowColor: 'rgba(84,199,162,0.35)',
  completedGlowBlur: 16,

  // —— 布局参数（逻辑像素）——
  headerHeight: 72,
  statRowHeight: 36,
  bottomBarHeight: 58,
  bottomBarMargin: 14,
  levelSelectCols: 5,
  levelSelectRows: 5,
  levelSelectPerPage: 25,

  // —— 三星评价 ——
  twoStarFactor: 1.5,       // 二星阈值 = ceil(par * 1.5)
};

/**
 * 颜色映射表（设计稿色板）
 * key 为逻辑色名，value 为实际渲染色值。
 * 关卡数据统一使用 HEX 色值；此表保留用于兼容与语义化渲染。
 */
const COLOR_MAP = {
  'red':    '#F36B70',
  'blue':   '#4E9BE8',
  'green':  '#53C58B',
  'yellow': '#F5C84B',
  'purple': '#A68AE5',
  'cyan':   '#4FC7C9',
  'orange': '#F59B52',
  'pink':   '#E98AB9'
};

/**
 * 关卡生成使用的色板（HEX）。
 * 关卡中出现的颜色必须来自此表，且每种颜色恰好出现 capacity 次。
 */
const LEVEL_PALETTE = [
  '#FF4C4C', // 红
  '#4C84FF', // 蓝
  '#4CDB8C', // 绿
  '#FF9F43', // 橙
  '#A855F7', // 紫
  '#22D3EE', // 青
  '#F472B6', // 粉
  '#FACC15'  // 黄
];

module.exports = {
  DESIGN,
  COLOR_MAP,
  LEVEL_PALETTE,
};
