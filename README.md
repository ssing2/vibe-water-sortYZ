# 倒水瓶挑战大师

> 微信小游戏原生 Canvas 2D 益智游戏，**零运行时依赖**，不使用第三方游戏引擎。
>
> 仓库：[ssing2/vibe-water-sortYZ](https://github.com/ssing2/vibe-water-sortYZ)
>
> 开发分支：`feature/premium-mint-ui`（未合并 `main`，确认后再决定合并）

## 游戏玩法

把混在一起的颜色分层倒进瓶子，直到每个非空瓶都装满同一种颜色（空瓶允许存在）。

- 点击源瓶选中，再点击目标瓶倒水。
- 目标瓶必须为空，或顶部颜色与源瓶顶部相同，且还有剩余容量。
- 一次倒入源瓶顶部连续同色的全部水，或倒到目标瓶装满。
- 不允许把不同颜色混在一起。
- 支持撤销、重玩、真实算法提示。

## 已完成功能

| 功能 | 说明 |
| --- | --- |
| 完整流程 | HOME / GAME / WIN / LEVEL_SELECT / PAUSE / SETTINGS 状态机 |
| 50 个正式关卡 | 每关由 BFS 算出真实最短步数 `par` 与最短解 `solution`，50/50 离线验证通过 |
| 难度曲线 | 教学 1–5（par 3–7）→ 入门 6–10（8–12）→ 进阶 11–20（12–17）→ 挑战 21–30（17–20）→ 高手 31–40（20–23）→ 大师 41–50（23–27） |
| 真实提示 | 当前实际状态 BFS 搜索；初始状态优先用关卡最短解；不消耗步数、不修改瓶子和历史；超限时友好提示 |
| 真实三星 | `moves ≤ par` → 3 星；`moves ≤ ceil(par × 1.5)` → 2 星；否则 1 星；更差成绩不覆盖历史最佳 |
| 本地存档 v2 | `waterSortProgress_v2`；自动保存每个成功倒水/通关/进入下一关/暂停/返回首页/切后台；断点续玩真实瓶子、步数与撤销历史 |
| 存档安全 | 空数据、损坏 JSON、未知版本、越界关卡、非法瓶子/颜色计数/history、Storage 读写异常都会安全降级；v1 → v2 自动迁移 |
| 最后一关 | 显示“全部通关”结算页，按钮为返回首页 / 重玩本关 / 关卡选择；不存在下一关入口，绝不跳回第 1 关 |
| 设置 | 音效开关、震动开关、清除进度（二次确认，保留设置） |
| 视觉与动画 | 薄荷绿 / 奶油白 / 轻拟物；玻璃瓶高光、水体渐变、水面波浪、选中弹起、倒水飞行、胜利粒子、提示呼吸高亮、非法红框 |
| 适配 | 竖屏；安全区避让状态栏与右上角胶囊；5×5 关卡选择分页；杯子最多 8 个（两行布局） |
| 音效/震动 | WebAudio 合成短音（无外部音频资源） + `wx.vibrateShort`；能力缺失时静默降级；开关受设置控制 |

## 快速开始（微信开发者工具，需人工操作）

> 本项目**不自动操作微信开发者工具**；以下步骤需由你在 IDE 中完成。

1. 克隆仓库：

   ```bash
   git clone https://github.com/ssing2/vibe-water-sortYZ.git
   cd vibe-water-sortYZ
   git checkout feature/premium-mint-ui
   ```

2. 打开微信开发者工具 → 导入项目 → 目录选仓库根目录（包含 `game.js`、`game.json` 的那一层）。
3. 项目类型选择 **小游戏**；AppID 使用自己的小游戏 AppID 或“测试号”（`project.config.json` 被 `.gitignore` 忽略，由 IDE 本地生成，不要提交）。
4. 点击“编译”，在模拟器/真机预览中检查首页、关卡选择、倒水动画、提示、存档恢复和最后一关。
5. 逐项核对 [doc/wechat-devtools-checklist.md](doc/wechat-devtools-checklist.md)，把结果/截图反馈给开发。

> 我只做了 Node 静态检查、自动化测试与 mock 渲染/集成测试；**没有启动过微信开发者工具，也没有真机验证**。IDE/真机结果以你的实际运行和截图为最终依据。

## 本地 Node 工具

环境：Node.js ≥ 18（当前验证环境 Node v24.15.0）。**无需 `npm install`**，项目没有任何运行时/开发依赖。

```bash
npm test            # 全部 node:test 自动化测试
npm run validate    # 重新 BFS 校验 50 关并生成 doc/level-validation-report.md / .json
npm run check       # 语法、DOM/依赖、关卡、存档、接口、文档静态检查
npm run generate    # 用固定种子重新生成 js/levels.js（约 60–90 秒；结果可复现）
```

`npm run generate` 会覆盖 `js/levels.js`；除非要改关卡，否则不需要运行。确定性复跑已验证输出一致（固定 `BASE_SEED=20260418`）。

## 项目结构

```text
vibe-water-sortYZ/
├── game.js                     # 小游戏入口：new WaterSortGame()
├── game.json                   # 小游戏配置（竖屏、状态栏、网络超时、debug=false）
├── package.json                # 零依赖；test / validate / generate / check 脚本
├── js/
│   ├── config.js               # DESIGN tokens、COLOR_MAP、LEVEL_PALETTE（8 色）
│   ├── levels.js               # 50 关固定数据：{id, colors, emptyTubes, capacity, par, tubes, solution}
│   ├── solver.js               # BFS 最短解、状态编码、剪枝、超时/节点限制、validateLevel
│   ├── game-core.js            # 状态机、交互、动画、布局、提示调度、存档调度
│   ├── renderer.js             # Canvas 2D 渲染（全部页面、按钮命中区、粒子/瓶子/提示/结算）
│   ├── save.js                 # 存档 v2：normalizeSave / migrateSave / SaveManager
│   ├── rating.js               # 三星评价纯函数
│   └── feedback.js             # 合成音效 + 震动；静默降级
├── tools/
│   ├── generate-levels.js      # 确定性生成 50 关（BFS 真实 par/solution）
│   ├── validate-levels.js      # 批量验证并输出报告
│   └── static-check.js         # 全项目静态检查
├── tests/
│   ├── core.test.js            # 核心状态机/规则/动画/存档/布局/提示/最后一关
│   ├── flow.test.js            # 真实渲染器 + 真实 50 关的端到端流程
│   ├── solver.test.js          # BFS/剪枝/超时/对照暴力 BFS/validateLevel
│   ├── levels.test.js          # 50 关数据、难度曲线、唯一性、抽样重算
│   ├── save.test.js            # 存档异常、迁移、恢复场景
│   ├── rating.test.js          # 三星边界与最佳记录
│   └── helpers/mock-wx.js      # mock wx / canvas / storage / clock
├── doc/
│   ├── architecture.md         # 共享契约（接口、布局、状态、存档、测试、交付）
│   ├── level-validation-report.md / .json
│   ├── delivery-report.md      # 最终交付报告（功能、测试、已知问题、Git 记录）
│   ├── wechat-devtools-checklist.md
│   ├── preview-save-last-level.json  # 人工验证第 50 关用的存档样例
│   ├── preview-save-v1.json          # 人工验证 v1 迁移用的存档样例
│   ├── design-mockup.html      # 原始视觉原型
│   ├── levels.js / levels2.js  # 历史候选关卡，仅作参考，不参与运行时
│   └── level-gen-prompt.md     # 关卡生成提示词
├── README.md
├── LICENSE
└── .gitignore
```

## 技术架构

```text
game.js
  └── game-core.js  WaterSortGame
        ├── config.js       DESIGN / COLOR_MAP / LEVEL_PALETTE
        ├── levels.js       50 关固定数据（含 par 与最短解）
        ├── solver.js       BFS 最短解；提示与离线验证共用
        ├── rating.js       三星规则与历史最佳
        ├── save.js         存档 v2、迁移、校验、Storage 读写
        ├── feedback.js     WebAudio 合成音效 + 震动
        └── renderer.js     Canvas 2D 绘制与按钮命中区
```

- 游戏状态机：`home → levelSelect / game → pause / win → home / levelSelect / nextLevel`。
- 核心维护 `buttons`（每次 `render()` 重建），触摸按坐标命中；弹窗打开时只暴露弹窗按钮。
- 倒水动画期间锁定输入；动画结束才落水、判胜、存档，`finishPourAnimation()` 幂等。
- 首页“继续/重温”由 `getResumeLevel()` 决定：优先 `inProgress`，否则指向下一关；最后一关通关后仍指向最后一关，不会回到第 1 关。
- 提示数据字段 `hint` 与触发方法 `showHint()` 分开命名，避免实例字段遮蔽原型方法。

### BFS 与 Par

- `solver.solve(tubes, capacity, options)` 使用 BFS 按层扩展，首次生成通关状态即最短；父节点回溯还原 `moves`。
- 状态用“每杯整数编码 + 规范化键（各杯序列化后排序）”去重，与杯子顺序无关。
- 安全剪枝：完成杯不参与搜索倒出、纯色杯不倒空杯、多个空杯只取第一个空杯、规范化去重；`tests/solver.test.js` 用无剪枝暴力 BFS 对照小状态验证最短性。
- `maxNodes` / `maxTimeMs` / `maxDepth` 超限返回 `timeout:true`，不会把超时伪判为无解；只有搜索真正穷尽才返回 `solvable:false, exhausted:true`。
- `par` 不是启发式估算：`tools/validate-levels.js` 对 50 关重新跑 BFS，要求 `par === BFS 最短步数`，并逐步验证 `solution` 合法、长度等于 `par`、最终通关。
- 结果见 [doc/level-validation-report.md](doc/level-validation-report.md)：50/50 通过，par 范围 3–27，初态 0 重复，BFS 0 超时、0 无解。

### 本地存档 v2

Key：`waterSortProgress_v2`；兼容迁移旧 key：`waterSortProgress_v1`。

```js
{
  saveVersion: 2,
  currentLevel: 0,
  completedLevels: [0, 1],
  stars: { "0": 3, "1": 2 },
  bestMoves: { "0": 3, "1": 9 },
  settings: { sound: true, vibration: true },
  inProgress: {
    level: 2,
    tubes: [["#4C84FF", "#FF4C4C"] /* ... */],
    moves: 3,
    capacity: 4,
    history: [{ tubes: [/* ... */], moves: 0 }]
  },
  updatedAt: 0
}
```

- `inProgress` 会校验关卡范围、杯数、容量、颜色计数、history 结构；非法则丢弃，已通关状态不恢复。
- v1 存档按 `bestMoves + par` 推导 `stars`，补默认 `settings`，`inProgress.history` 置空。
- `SaveManager.load()` 优先新 key；新 key 不可用时回退 legacy；`save()` 先规范化再落盘；Storage 读写/删除异常均不抛到游戏流程。
- 清除进度会同时清理新 key 与 legacy key，但保留 `settings`。

### 三星评价

| 成绩 | 星级 |
| --- | --- |
| `moves ≤ par` | ★★★ |
| `par < moves ≤ ceil(par × 1.5)` | ★★☆ |
| `moves > ceil(par × 1.5)` | ★☆☆ |

`evaluateRecord(prev, moves, par)` 保证更差成绩不覆盖历史最佳步数/星级；结算页展示本次与历史最佳，空心星表示未获得。

## 修改记录与交付报告

- 交付报告（修改/新增清单、测试结果、已知问题、Git 提交记录）：[doc/delivery-report.md](doc/delivery-report.md)
- 关卡验证报告：[doc/level-validation-report.md](doc/level-validation-report.md) / [JSON](doc/level-validation-report.json)
- 微信开发者工具人工检查清单：[doc/wechat-devtools-checklist.md](doc/wechat-devtools-checklist.md)
- 共享架构契约：[doc/architecture.md](doc/architecture.md)

## 已知边界

- 未做云存档、账号系统、排行榜、内购/广告（任务书未要求）。
- 未记录“首次通关时间”（任务书标注为可选）。
- 大师段 41–50 的 par 为 23–27，落在任务书“约 22–35”区间的偏下侧；原因是 6 色容量 5 随机初态采样最短解上限约 27。没有伪造更高的 par。
- 未自动操作微信开发者工具，未做真机/IDE 目视验证；字体、阴影、动画手感与胶囊遮挡需按人工清单确认。
- `doc/levels.js`、`doc/levels2.js` 是历史候选数据，不参与运行时；正式数据以 `js/levels.js` 为准。

## License

MIT，见 [LICENSE](LICENSE)。
