# 倒水瓶挑战大师 — 开发架构与接口契约

> 本文件是本次开发的共享契约。所有模块实现必须遵守这里的接口、数据格式和按钮 ID，
> 以便核心、渲染、算法、存档和测试可以并行开发并一次集成成功。
>
> 目标分支：`feature/premium-mint-ui`（不要修改 `main`）。
> 运行环境：微信小游戏原生 Canvas 2D，JavaScript，CommonJS，零运行时第三方依赖。

## 1. 目录与文件归属

| 路径 | 归属 | 说明 |
| --- | --- | --- |
| `js/config.js` | Lead | 设计 tokens、调色板（已扩展） |
| `js/levels.js` | levels-solver | 50 关最终数据（由生成器写出） |
| `js/solver.js` | levels-solver | BFS 求解、提示、关卡校验纯函数 |
| `tools/generate-levels.js` | levels-solver | 确定性生成 50 关并写入 `js/levels.js` |
| `tools/validate-levels.js` | levels-solver | 批量校验 50 关并生成报告 |
| `tests/solver.test.js` | levels-solver | BFS / 提示 / 关卡校验单测 |
| `tests/levels.test.js` | levels-solver | 50 关数据质量测试 |
| `doc/level-validation-report.md` / `.json` | levels-solver | 关卡验证报告 |
| `js/save.js` | save-rating | 存档版本管理、迁移、校验、读写 |
| `js/rating.js` | save-rating | 三星评价与最佳成绩计算 |
| `js/feedback.js` | save-rating | 音效/震动反馈（安全降级） |
| `tests/save.test.js` | save-rating | 存档单测（含异常/迁移） |
| `tests/rating.test.js` | save-rating | 三星评价单测 |
| `js/renderer.js` | renderer-ui | 全部 Canvas 2D 绘制 |
| `js/game-core.js` | Lead | 状态机、交互、动画、存档调度、提示调度 |
| `game.js` | Lead | 入口，`new WaterSortGame()` |
| `game.json` | Lead | 微信小游戏配置（清理为小游戏 schema） |
| `package.json` | Lead | scripts：test / validate / generate / check |
| `tests/core.test.js` / `tests/flow.test.js` | Lead + qa | 核心规则与完整流程测试 |
| `tests/helpers/*` | Lead | mock wx / canvas / storage / clock |
| `tools/static-check.js` | qa | 静态检查（语法、禁用 API、文件完整性） |
| `README.md` / `doc/delivery-report.md` | Lead + qa | 使用说明、交付报告、微信工具人工检查清单 |

**写入范围互不重叠**：每个 teammate 只写自己归属的文件；不要改别人的文件。
如果发现契约有问题，在消息里报告，由 Lead 决定后修改契约。

## 2. 关卡数据格式（`js/levels.js`）

导出数组，长度必须为 50，按 `id` 升序：

```js
module.exports = [
  {
    id: 1,              // 1..50，等于数组下标 + 1
    colors: 2,          // 颜色种类数
    emptyTubes: 2,      // 初始空杯数
    capacity: 4,        // 每杯容量，4/5/6
    par: 3,             // BFS 最短步数（真实值，不得估算）
    tubes: [            // 索引 0 = 杯底，末尾 = 杯顶
      ['#FF4C4C', '#FF4C4C', '#FF4C4C', '#4C84FF'],
      ['#FF4C4C', '#4C84FF', '#4C84FF', '#4C84FF'],
      [], []
    ],
    solution: [[0, 2], [1, 2], [0, 1]] // 长度为 par 的最短解，元素为 [from, to]
  }
];
```

硬性要求：

1. `tubes.length === colors + emptyTubes`，总杯数 `<= 8`（保证竖屏最多两行）。
2. 颜色值来自 `config.LEVEL_PALETTE` 的 HEX；每种颜色恰好出现 `capacity` 次。
3. 初始状态不能已通关；每关至少 1 步。
4. `par` 必须等于 `solver.solve(tubes, capacity)` 返回的 `steps`（真实 BFS 最短步数）。
5. `solution` 必须是一条合法最短解，长度等于 `par`；用 `solver` 逐步验证。
6. 50 关初始状态互不重复（`solver.stateKey` 去重）。
7. 难度曲线：
   - 1–5：2–3 色，容量 4，1–2 空杯，par 约 3–8（教学）。
   - 6–10：3–4 色，容量 4，1–2 空杯，par 约 8–13。
   - 11–20：4 色，容量 4–5，1–2 空杯，par 约 12–20。
   - 21–30：4–5 色，容量 4–5，1–2 空杯，par 约 16–24。
   - 31–40：5 色，容量 4–5，1–2 空杯，par 约 18–28。
   - 41–50：5–6 色，容量 4–5，2 空杯，par 约 22–35（高难）。
   - 生成器必须保证每关 BFS 在合理节点/时间内完成；宁可调整随机种子/配置，也不要伪造 par。

## 3. 求解器（`js/solver.js`）

纯 CommonJS 模块，不依赖 `wx` / DOM，可在 Node 与微信小游戏运行。

```js
cloneState(tubes) -> string[][]
stateKey(tubes) -> string            // 规范化：每个杯子序列化后排序再 join('|')
isSolved(tubes, capacity) -> boolean
getPourCount(tubes, from, to, capacity) -> number  // 0 表示非法
applyMove(tubes, from, to, capacity) -> string[][] | null  // 纯函数，不修改入参
getLegalMoves(tubes, capacity) -> Array<{ from, to, count, color }>
solve(tubes, capacity, options) -> {
  solvable: boolean,
  steps: number,        // 找到解时为最短步数；否则 -1
  moves: Array<{ from, to, count, color }>, // 最短路径；无解/超限为 []
  nodes: number,
  visited: number,
  elapsedMs: number,
  exhausted: boolean,   // true：搜索空间已穷尽且无解
  timeout: boolean      // true：达到 maxNodes / maxTimeMs 限制
}
validateLevel(level, options) -> {
  ok: boolean,
  errors: string[],
  warnings: string[],
  stats: {
    solvable, minSteps, par, parMatches, nodes, visited, elapsedMs,
    tubeCount, colorCounts, totalCells
  }
}
```

- `options`：`{ maxNodes = 500000, maxTimeMs = 5000, maxDepth = 0 }`，`maxDepth=0` 表示不限。
- BFS 必须保证最短路径；父节点记录并还原 `moves`。
- 允许的安全剪枝：已完成杯不再倒出；纯色杯不倒入空杯；多个空杯只生成第一个；`stateKey` 规范化去重。
- 超限时必须返回 `timeout: true` 而不是假装无解。
- `getLegalMoves` / `solve` 的移动方向与游戏一致：`from` 为源杯下标，`to` 为目标杯下标。
- `validateLevel` 额外校验：格式、颜色计数、初始已通关、par 与 BFS 一致、`solution` 合法且长度等于 par。

## 4. 评分（`js/rating.js`）

```js
twoStarThreshold(par, factor = 1.5) -> number   // Math.ceil(par * factor)
starsForMoves(moves, par, factor = 1.5) -> 1 | 2 | 3
evaluateRecord(prev, moves, par, factor = 1.5) -> {
  stars,          // 本次星级
  bestMoves,      // 更新后的历史最佳步数
  bestStars,      // 更新后的历史最佳星级
  isNewBest,      // 首次通关或本次步数更少
  firstClear
}
```

- `prev`：`{ bestMoves: number|null|undefined, bestStars: number|null|undefined }` 或 `null`。
- 三星：`moves <= par`；二星：`moves <= ceil(par * 1.5)`；否则一星。
- 更差成绩不得覆盖历史最佳；`bestStars` 取历史与本次较大值。
- `par` 非法（<=0）时 `starsForMoves` 返回 1，不抛异常。

## 5. 存档（`js/save.js`）

```js
const SAVE_VERSION = 2;
const SAVE_KEY = 'waterSortProgress_v2';
const LEGACY_KEYS = ['waterSortProgress_v1'];

defaultSave() -> Save
normalizeSave(raw, { levels, levelCount }) -> Save   // 纯函数，永不抛异常
migrateSave(raw, { levels, levelCount }) -> Save     // v1 -> v2
class SaveManager {
  constructor(storage, { levels, levelCount, key, legacyKeys })
  load() -> Save
  save(save) -> boolean
  clear() -> boolean
  defaults() -> Save
}
```

Save 结构（v2）：

```js
{
  saveVersion: 2,
  currentLevel: 0,              // 0-based，最近所在关卡
  completedLevels: [0, 1],      // 0-based，去重、升序、范围内
  stars: { "0": 3, "1": 2 },    // 仅保留已完成关卡，值 1..3
  bestMoves: { "0": 8 },        // 仅保留已完成关卡，正整数
  settings: { sound: true, vibration: true },
  inProgress: null | {
    level: 0,                   // 0-based
    tubes: [['#FF4C4C', ...], []],
    moves: 5,
    capacity: 4,
    history: [ { tubes: [['...']], moves: 4 } ]  // 可撤销历史快照，最多 200 条
  },
  updatedAt: 0
}
```

`normalizeSave` 必须处理：

- `raw` 为 null/undefined/空字符串/非对象/JSON 字符串（能解析则解析）。
- `saveVersion` 缺失、为 1（迁移）、为 2、为未知高版本（尽力兼容已知字段）。
- `currentLevel` 越界 → clamp 到 `[0, levelCount-1]`。
- `completedLevels` 非法项、越界、重复、非数字 → 过滤；排序去重。
- `stars` / `bestMoves` 非法 key/value → 丢弃；只保留已完成关卡。
- 已完成关卡缺 stars：有 bestMoves 则按 `starsForMoves` 推导，否则 1。
- `inProgress`：校验 level 范围、tubes 结构、杯数等于关卡杯数、每杯长度 <= capacity、
  颜色集合与数量与关卡一致、moves 为非负整数、history 快照结构合法（非法 history 可清空但保留 inProgress）。
  已通关状态不应作为 inProgress 恢复（丢弃）。
- `settings` 缺失/非法 → 默认 `{ sound: true, vibration: true }`。
- 所有 storage 读写/删除异常必须被捕获；读取失败返回默认存档，写入失败返回 false，不抛异常。
- `load()`：优先当前 key；若当前 key 无有效数据则尝试 legacy key 并迁移；迁移后由核心保存到新 key。
- v1 迁移：旧结构 `{ saveVersion:1, currentLevel, completedLevels, bestMoves, inProgress:{level,tubes,moves,capacity}, updatedAt }`，
  迁移后补 `stars`（按 par 与 bestMoves 推导）、`settings`、`history: []`。
- `save(save)` 写入前做 normalize，`updatedAt` 缺失时用 `Date.now()`；返回是否成功。

## 6. 反馈（`js/feedback.js`）

```js
class Feedback {
  constructor({ wx, getSettings })
  play(name)    // 'click' | 'select' | 'pour' | 'win' | 'error' | 'toggle'
  vibrate(type) // 'light' | 'medium' | 'heavy'
  destroy()
}
```

- 音效使用 `wx.createWebAudioContext()` 合成短音（无外部音频资源），不可用时静默降级。
- 震动使用 `wx.vibrateShort`，不可用或失败时静默降级。
- 读取 `getSettings()` 的 `sound` / `vibration` 开关；关闭时不发声/不震动。
- 所有异常必须捕获，不能影响游戏流程。

## 7. 渲染器（`js/renderer.js`）

`class Renderer`，构造 `new Renderer(ctx, DESIGN, COLOR_MAP)`。所有方法同步绘制并返回可点击按钮数组
（`drawBackground` / `drawTubes` / `drawToast` 除外）。按钮结构：

```js
{ id: string, x, y, w, h, expand?: number }
// expand 可选；不传时核心用 DESIGN.hitExpand (20)。关卡格子建议传 expand: 4。
```

渲染器必须使用传入的 `safeTop` / `safeBottom`（由核心计算），不得依赖固定状态栏高度。
不得使用 DOM / `window` / `document`；只能使用 Canvas 2D 与 `Date.now()` / `Math`。

### 7.1 布局约定（核心与渲染器必须一致）

- 游戏页顶部：
  - 头部卡片：`x = 18`, `y = safeTop`, `w = cw - 36`, `h = 72`。
  - 状态行：`y = safeTop + 72 + 10`, `h = 36`。
  - 杯子区域顶部：`areaTop = safeTop + 72 + 10 + 36 + 18`（= `safeTop + 136`）。
  - 暂停按钮在头部卡片内：`id: 'pause'`，约 `x = cw - 18 - 62`, `y = safeTop + 38`, `w = 56`, `h = 26`。
- 底部操作栏：
  - `y = ch - safeBottom - DESIGN.bottomBarMargin - DESIGN.bottomBarHeight`（= `ch - safeBottom - 72`）。
  - 三个按钮 `undo` / `reset` / `hint`，高度 58，总宽自适应。
  - 杯子区域底部：`areaBottom = y - 16`。
- 核心的 `getTubeLayout()` 使用以上 `areaTop` / `areaBottom`。

### 7.2 方法签名

```js
drawBackground(cw, ch) -> void
drawHome(cw, ch, state) -> buttons
// state: {
//   currentLevel, totalLevels, hasProgress, completedCount, totalStars, maxStars,
//   allCompleted, safeTop, safeBottom
// }
// 按钮：startGame（开始挑战/继续挑战/重温）、openLevelSelect、openSettings

drawLevelSelect(cw, ch, state) -> buttons
// state: {
//   page, perPage, totalLevels, currentLevel, unlockedCount,
//   completedLevels: number[], stars: { [index]: 1|2|3 },
//   allCompleted, safeTop, safeBottom
// }
// 5 列 × 5 行网格，每页 25 关；按钮：level_<index>（expand: 4）、
// levelPrev、levelNext、backHome。锁定关卡也要返回按钮（核心负责拒绝并提示）。
// 每格显示关卡号、已获星星（0~3）、锁定态；当前关高亮。

drawHeader(cw, ch, state) -> buttons
// state: { currentLevel, totalLevels, moves, par, bestMoves, safeTop }
// 返回 [{ id:'pause', ... }]

drawTubes(tubes, layouts, selectedTube, selectAnimProgress, pourAnim, capacity, hint, invalidTube) -> void
// layouts: [{ index, x, y, width, height, scale }]
// hint: null | { from, to }  → 源杯/目标杯高亮（绿色/金色呼吸光）
// invalidTube: number（-1 表示无）→ 红框闪烁

drawBottomBar(cw, ch, state) -> buttons
// state: { canUndo, hintEnabled, hintActive, safeBottom }
// 按钮：undo、reset、hint；hintEnabled=false 时置灰

drawPauseOverlay(cw, ch, state) -> buttons
// state: { currentLevel, totalLevels, moves, par, safeTop, safeBottom }
// 按钮：resume、pauseReset、pauseHome

drawWinOverlay(cw, ch, state) -> buttons
// state: {
//   progress, moves, par, stars, bestMoves, bestStars, isNewBest,
//   isLastLevel, currentLevel, totalLevels, totalStars, maxStars,
//   completedCount, safeTop, safeBottom
// }
// 按实际 stars 绘制实心/空心星星（不得无条件三颗实心）。
// 展示：本次步数、Par、历史最佳步数/星级、新纪录标记。
// 非最后一关按钮：nextLevel、replay、home。
// 最后一关（isLastLevel=true）：显示“全部通关”完整通关页，
// 按钮：home、replay、levelSelect；不要返回 nextLevel。
// 粒子效果保留。

drawSettings(cw, ch, state) -> buttons
// state: { sound, vibration, confirmClear, completedCount, totalStars, safeTop, safeBottom }
// 按钮：toggleSound、toggleVibration、clearProgress、backHome；
// confirmClear=true 时额外返回 confirmClear、cancelClear（二次确认弹窗）。

drawToast(cw, ch, toast) -> void
// toast: { text, until }；在 safeTop 下方/底部上方绘制轻提示，alpha 随剩余时间衰减。
```

- 保留现有薄荷绿/奶油白/轻拟物风格与玻璃瓶高光、水体渐变、波浪、粒子。
- 文本字体使用 `-apple-system, PingFang SC, sans-serif`；不依赖 emoji（可用简单矢量图形代替）。
- 避免每帧创建大量对象；渐变可以按帧创建但不要缓存到失效。

## 8. 游戏核心（`js/game-core.js`）

`class WaterSortGame`，导出构造函数。`new WaterSortGame(options)`：

```js
options = {
  wx,              // 默认全局 wx
  canvas,          // 可选，默认 wx.createCanvas()
  storage,         // 可选，默认 wx（需有 getStorageSync/setStorageSync/removeStorageSync）
  systemInfo,      // 可选，默认 wx.getWindowInfo()/getSystemInfoSync()
  menuButtonRect,  // 可选，默认 wx.getMenuButtonBoundingClientRect()
  now,             // 可选，默认 () => Date.now()
  raf,             // 可选，默认 requestAnimationFrame 或 setTimeout
  autoLoop,        // 默认 true；测试可传 false
  feedback,        // 可选，默认 new Feedback(...)
  levels,          // 可选，默认 require('./levels')
}
```

### 8.1 状态字段

```js
screen: 'home' | 'levelSelect' | 'game' | 'pause' | 'win' | 'settings'
currentLevel: number      // 0-based
tubes, capacity, moves, history // history: [{ tubes, moves }]
selectedTube: -1 | number
gameWon: boolean
lastResult: null | {
  level, moves, par, stars, bestMoves, bestStars, isNewBest, firstClear, isLastLevel
}
settings: { sound, vibration }
completedLevels: number[]
stars: { [index]: 1|2|3 }
bestMoves: { [index]: number }
inProgress: null | { level, tubes, moves, capacity, history }
hasProgress: boolean
levelSelectPage: 0 | 1
confirmClear: boolean
hint: null | { from, to }
hintCache: null | { key, moves }
toast: null | { text, until }
invalid: null | { tube, until }
buttons: Button[]
animating: boolean
pourAnim: { active, fromIndex, toIndex, color, count, progress, startTime, currentStep }
winAnimProgress, winAnimStartTime
selectAnimProgress, selectAnimStartTime, selectAnimTarget
safeTop, safeBottom
```

### 8.2 屏幕与按钮行为

- **HOME**
  - `startGame`：`const idx = getResumeLevel()`；`loadLevel(idx, inProgress && inProgress.level === idx)`。
  - `openLevelSelect`：`screen='levelSelect'`，`levelSelectPage = Math.floor(getResumeLevel()/25)`。
  - `openSettings`：`screen='settings'`，`confirmClear=false`。
- **LEVEL_SELECT**
  - `level_<i>`：未解锁 → toast「先通过上一关」+ error 反馈；已解锁 → `loadLevel(i, inProgress && inProgress.level === i)`。
  - `levelPrev` / `levelNext`：翻页（clamp）。
  - `backHome`：`screen='home'`。
- **GAME**
  - `pause`：`screen='pause'`；保存（inProgress 保留）；不丢状态。
  - `undo`：无历史时忽略；恢复上一快照与步数，清 hint，重新 `checkWinCondition()`，保存。
  - `reset`：`loadLevel(currentLevel, false)`；保留历史最佳记录；清空撤销历史；步数归零。
  - `hint`：真实算法提示；高亮源杯/目标杯；不消耗步数；不修改 tubes/moves/history。
  - 杯子点击：选中/取消/倒水；非法操作 → toast「不能倒在这里」+ invalid 红框 + error 反馈，保持选中。
  - 动画期间 `animating=true`：忽略所有触摸输入（`handleTouch` 直接 return）。
- **PAUSE**
  - 弹窗打开时核心只把弹窗按钮（resume/pauseReset/pauseHome）放入可点击列表；头部与底部栏仍绘制但不响应。
  - `resume`：`screen='game'`。
  - `pauseReset`：`loadLevel(currentLevel, false)`。
  - `pauseHome`：`screen='home'`；inProgress 保留；保存。
- **WIN**
  - 入场动画 `winAnimProgress < 1` 期间忽略触摸，避免点到半透明按钮；动画完成后才响应。
  - 弹窗打开时核心只把结算按钮（非最后：nextLevel/replay/home；最后：home/replay/levelSelect）放入可点击列表。
  - `nextLevel`：仅当 `currentLevel < LEVELS.length - 1`；`loadLevel(currentLevel + 1, false)`。
    最后一关绝不能跳到第 1 关（按钮不存在，核心也拒绝）。
  - `replay`：`loadLevel(currentLevel, false)`。
  - `home`：若 `currentLevel < last` 则 `currentLevel = currentLevel + 1`（首页继续指向下一关），`screen='home'`，保存。
  - `levelSelect`（最后一关通关页）：`screen='levelSelect'`，`levelSelectPage=0`。
- **SETTINGS**
  - `toggleSound` / `toggleVibration`：取反并保存；播放对应反馈。
  - `clearProgress`：`confirmClear=true`（第一次点击只弹确认框）。
  - `confirmClear`：清除进度（保留 settings），`screen='home'`，toast「进度已清除」。
  - `cancelClear`：`confirmClear=false`。
  - `backHome`：`screen='home'`，`confirmClear=false`。

### 8.3 倒水与动画

- 合法性：源杯非空；目标杯未满；目标为空或顶部同色。一次倒出源杯顶部连续同色全部，或倒到目标满。
- 倒水开始时：保存 history 快照（`{ tubes, moves }`，深拷贝）、从源杯 pop、`moves++`、`animating=true`、`pourAnim.active=true`、`startTime=now()`。
- 动画结束（`update()` 中 `progress>=1`，或 `finishPourAnimation()`）：把水 push 到目标杯，清 `_pourTarget`，`animating=false`，`pourAnim.active=false`，`checkWinCondition()`，更新提示缓存，保存。
- 动画结束回调必须幂等：`_pourTarget` 置 null 后再次调用不能重复加水。
- 后台切换：`wx.onHide` 时若在动画中，立即完成倒水（finishPourAnimation）再保存；若 `screen==='game'` 自动切到 `'pause'` 并保存；`wx.onShow` 不重复绑定事件。
- 事件只绑定一次；`destroy()` 停止循环、销毁反馈。
- 撤销/重玩/下一关时清空 `selectedTube`、`hint`、`hintCache`、`invalid`、动画状态、`lastResult`（按场景）。
- 胜利判定：所有非空杯都满且同色。
- 通关时：
  - `evaluateRecord` 更新 `bestMoves` / `stars`；首次或更优才覆盖。
  - `completedLevels` 加入当前关。
  - `inProgress = null`。
  - `lastResult` 写入（含 `isLastLevel`）。
  - `screen='win'`, `gameWon=true`, `winAnimStartTime=now()`, `winAnimProgress=0`。
  - 保存；播放 win 反馈。
- 最后一关：`isLastLevel = currentLevel === LEVELS.length - 1`；`drawWinOverlay` 显示完整通关页；`nextLevel` 不可用。

### 8.4 提示

- `showHint()`（`hint` 是当前提示数据字段 `null | {from,to}`，故方法名用 `showHint` 避免同名遮蔽）：
  1. 若 `hintCache.key === stateKey(tubes)` 且 moves 非空 → 取第一条。
  2. 若当前状态等于关卡初始状态且 `level.solution` 存在 → 用 `solution` 构造 moves。
  3. 否则 `solver.solve(tubes, capacity, { maxNodes: 300000, maxTimeMs: 800 })`。
  4. 找到 → `hint = { from, to }`，`hintCache = { key, moves }`，播放 select 反馈；不消耗步数。
  5. 未找到 → toast「暂时没找到提示，试试撤销或重玩」；不抛异常。
- 每次成功倒水/撤销/重玩后清空 `hint`；成功倒水后按缓存首步更新 `hintCache`，不匹配则清空。

### 8.5 存档调度

- `restoreProgress()`：`saveManager.load()`；恢复 `currentLevel/completedLevels/stars/bestMoves/settings/inProgress`；`hasProgress`。
- `saveProgress()`：若 `animating` 直接返回（不保存不完整状态）；若在 `game/pause` 同步 `inProgress`；构造 v2 Save 交给 `saveManager.save()`；更新 `hasProgress`。
- 触发：成功倒水动画结束、通关、进入下一关、loadLevel、撤销、重玩、暂停、返回首页、`onHide`、设置开关/清进度。
- `loadLevel(index, resume)`：clamp；设置 `screen='game'`；优先用 `inProgress`（`resume && inProgress.level === index`）恢复 tubes/moves/history/capacity；否则用关卡初始数据；重置动画/选中/提示/胜利态；设置 `inProgress` 为当前状态；保存。
- 首页继续：`getResumeLevel()`：有 inProgress → `inProgress.level`；否则若 `completedLevels` 含 `currentLevel` 且 `currentLevel < last` → `currentLevel+1`；否则 `currentLevel`。
- `isLevelUnlocked(i)`：`i === 0` 或 `i < unlockedCount`；`unlockedCount = min(LEVELS.length, max(currentLevel+1, maxCompleted+2))`（至少 1）。
- `clearProgress()`：清 completed/stars/bestMoves/inProgress/currentLevel=0，保留 settings；`saveManager.clear()` 后保存默认进度；`hasProgress=false`。

## 9. 测试与验收

- `npm test` → `node --test tests/`，零第三方依赖，Node 18+ 可跑。
- 测试辅助（Lead 提供）：`tests/helpers/mock-wx.js` 等，构造 `wx` mock、内存 storage、mock canvas 2D context、可控时钟。
- 单测覆盖：倒水规则、非法操作、容量、胜利、撤销、重开、BFS、提示、关卡合法性、Par、三星、存档/迁移/异常恢复、首页继续、最后一关通关。
- `npm run validate` 输出 50 关验证报告；`npm run check` 做静态检查。
- 不自动操作微信开发者工具；真机/IDE 验证写入人工检查清单。

## 10. 交付纪律

- 不修改 `main`，不合并 main，不 force push。
- 所有改动集中在 `feature/premium-mint-ui`，最终统一提交并推送。
- 不允许伪造关卡解法、最短步数、星级或测试结果。
- 不能声称跑过未实际运行的测试；微信开发者工具/真机验证只能列为待人工确认。
