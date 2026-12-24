// =============================================================
// 配置模块：设计 tokens 与颜色映射
// =============================================================

/**
 * 设计稿 Design Tokens
 * 包含颜色、杯子尺寸、间距、动画参数等所有视觉配置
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

  // —— 杯子尺寸 @1x 逻辑像素 ——
  tubeWidth: 58,
  tubeHeight: 184,
  waterUnit: 44,
  tubeGap: 18,
  tubeWall: 3,
  tubeRadius: 12,
  selectLift: 18,

  // —— 水块内缩 ——
  waterInset: 2,
  hitExpand: 20,

  // —— 倒水动画 ——
  pourDuration: 320,       // 倒水动画时长(ms)
  pourArcHeight: 80,       // 抛物线高度
  pourBlobSize: 20,        // 飞行水球大小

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

  // —— 杯子完成发光 ——
  completedGlowColor: 'rgba(84,199,162,0.35)',
  completedGlowBlur: 16,
};

/**
 * 颜色映射表（设计稿色板）
 * key 为逻辑色名，value 为实际渲染色值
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

module.exports = {
  DESIGN,
  COLOR_MAP,
};
