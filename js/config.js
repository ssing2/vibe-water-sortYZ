// =============================================================
// 配置模块：设计 tokens 与颜色映射
// =============================================================

/**
 * 设计稿 Design Tokens
 * 包含颜色、杯子尺寸、间距、动画参数等所有视觉配置
 */
const DESIGN = {
  // —— 颜色主题（渐变背景）——
  bgGradientTop: '#0f0c29',
  bgGradientMid: '#1a1a3e',
  bgGradientBot: '#24243e',
  bgPrimary: '#1a1a2e',
  bgSecondary: '#16213e',
  textPrimary: '#e8e8e8',
  textSecondary: '#8899aa',
  textAccent: '#ffd369',
  borderTube: 'rgba(255,255,255,0.35)',
  borderTubeHighlight: 'rgba(255,255,255,0.7)',

  // —— 杯子尺寸 @1x 逻辑像素 ——
  tubeWidth: 56,
  tubeHeight: 200,
  waterUnit: 44,
  tubeGap: 24,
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
  completedGlowColor: 'rgba(255,211,105,0.3)',
  completedGlowBlur: 16,
};

/**
 * 颜色映射表（设计稿色板）
 * key 为逻辑色名，value 为实际渲染色值
 */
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

module.exports = {
  DESIGN,
  COLOR_MAP,
};
