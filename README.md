# 💧 水排序杯子（Water Sort Puzzle）

> 一款基于微信小游戏原生 Canvas 2D API 开发的益智游戏，**零依赖**，不使用任何第三方游戏引擎。

## 🎮 游戏玩法

将混合的彩色水按颜色分类——点击源杯子，再点击目标杯子完成倒水。当所有杯子都装满同一种颜色的水（或为空）时，即为过关。

**操作规则：**
- 目标杯子必须有空间且为空，或顶部颜色与源杯子相同
- 一次操作会倒出所有连续同色的水
- 支持**撤销**和**重玩**

## ✨ 特性亮点

| 特性 | 说明 |
|------|------|
| 🧩 50 关卡 | 全部经 BFS 算法验证有解，从 3 色入门到 8 色挑战 |
| 🎬 流畅动画 | 倒水飞行弧线、选中弹起、水面波浪、胜利粒子爆发 |
| 🎨 精致 UI | 渐变背景 + 浮动气泡 + 玻璃质感杯子 + 完成发光 |
| ⚡ 高性能 | 原生 Canvas 2D + requestAnimationFrame，零依赖 |
| 📱 自适应 | 多行杯子自动布局，适配各种屏幕尺寸 |

## 🚀 快速开始

### 环境要求
- [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)（最新版本）

### 运行步骤
1. 克隆项目
   ```bash
   git clone https://github.com/mabaoguo9527/vibe-water-sort.git
   ```
2. 打开**微信开发者工具** → 导入项目 → 选择本项目目录
3. AppID 选择「测试号」或填入自己的 AppID
4. 点击「编译」即可运行

## 📁 项目结构

```
vibe-water-sort/
├── game.js                # 入口文件
├── game.json              # 微信小游戏配置
├── js/
│   ├── config.js          # 设计 tokens（颜色、尺寸、动画参数）
│   ├── levels.js          # 50 关卡数据（BFS 验证有解）
│   ├── renderer.js        # Canvas 2D 渲染引擎（动画增强版）
│   └── game-core.js       # 游戏核心（状态管理、交互、游戏循环）
├── tools/
│   └── generate-levels.js # 关卡生成 & BFS 验证工具
├── doc/
│   ├── design-mockup.html # 高保真设计原型
│   └── ...                # 设计文档 & 备用关卡数据
└── README.md
```

## 🏗️ 技术架构

```
game.js (入口)
  └── game-core.js (WaterSortGame)
        ├── config.js    — DESIGN tokens + COLOR_MAP
        ├── levels.js    — 50 关固定数据
        └── renderer.js  — Renderer 类（所有绘制逻辑）
```

### 核心模块

- **`config.js`** — 集中管理所有设计参数：背景渐变色、杯子尺寸、动画时长、粒子配置、颜色映射等
- **`levels.js`** — 50 关卡数据，每关包含杯子初始状态，全部经 BFS 宽度优先搜索算法验证确保有解
- **`renderer.js`** — Canvas 2D 渲染引擎，负责背景气泡、杯子绘制、水面波浪、倒水飞行动画、胜利粒子等
- **`game-core.js`** — 游戏状态机：关卡加载、触摸交互、倒水逻辑、动画调度、胜利判定、撤销/重玩

### 动画系统

| 动画 | 实现方式 |
|------|---------|
| 渐变背景 + 暖光光晕 | 线性渐变 + 径向渐变叠加 |
| 浮动气泡 | 15 个粒子，正弦漂移 + 匀速上升 |
| 选中弹起 | `easeOutBack` 缓动（过冲回弹） |
| 倒水飞行 | 二次贝塞尔曲线 + 4 帧拖尾 |
| 水面波浪 | 实时正弦波 + 半透明叠加 |
| 完成发光 | `shadowBlur` 外发光 |
| 胜利粒子 | 40 个彩色粒子（圆形 + 方形），重力下落 + 旋转衰减 |

### 数据结构

```javascript
// 杯子 = 数组栈，索引 0 = 杯底，末尾 = 杯顶
tubes = [
  ['red', 'blue', 'red', 'blue'],   // 杯子 1（满）
  ['blue', 'red', 'blue', 'red'],   // 杯子 2（满）
  []                                 // 空杯
]
```

### 颜色映射

| 逻辑色名 | 渲染色值 |
|----------|---------|
| red | `#FF4757` |
| blue | `#3742FA` |
| green | `#2ED573` |
| yellow | `#FFA502` |
| purple | `#A55EEA` |
| cyan | `#1E90FF` |
| orange | `#FF7F50` |
| pink | `#FF6B81` |

## 🔧 关卡生成

使用 `tools/generate-levels.js` 可自动生成关卡并通过 BFS 验证可解性：

```bash
node tools/generate-levels.js
```

难度曲线设计：
- **第 1~10 关**：3 色 / 5 杯，入门教学
- **第 11~25 关**：4~5 色 / 6~7 杯，中等挑战
- **第 26~40 关**：6~7 色 / 8~9 杯，进阶难度
- **第 41~50 关**：7~8 色 / 9~10 杯，高手挑战

## 📄 License

[MIT](LICENSE)