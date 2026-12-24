// =============================================================
// 游戏核心模块：状态管理、布局计算、交互逻辑、游戏循环
// 数据结构说明：每个杯子是一个数组，索引 0 = 杯底，末尾 = 杯顶（栈结构）
// =============================================================

const { DESIGN, COLOR_MAP } = require('./config');
const LEVELS_DATA = require('./levels');
const Renderer = require('./renderer');

class WaterSortGame {
  constructor() {
    // -------------------- 画布相关 --------------------
    this.canvas = null;
    this.ctx = null;
    this.canvasWidth = 0;
    this.canvasHeight = 0;
    this.dpr = 1;

    // -------------------- 游戏状态 --------------------
    this.currentLevel = 0;
    this.screen = 'home';
    this.saveKey = 'waterSortProgress_v1';
    this.completedLevels = [];
    this.bestMoves = {};
    this.pendingResume = null;
    this.hasProgress = false;
    this.tubes = [];
    this.capacity = 4;  // 当前关卡杯子容量（每杯最多几滴水）
    this.selectedTube = -1;
    if (!savedRun) this.moves = 0;
    this.gameWon = false;
    this.history = [];

    // -------------------- 动画 --------------------
    this.animating = false;
    this.winAnimProgress = 0;
    this.winAnimStartTime = 0;

    // -------------------- 选中弹起动画 --------------------
    this.selectAnimProgress = 0;
    this.selectAnimStartTime = 0;
    this.selectAnimTarget = -1;

    // -------------------- 倒水飞行动画 --------------------
    this.pourAnim = {
      active: false,
      fromIndex: -1,
      toIndex: -1,
      color: '#FFF',
      count: 0,
      progress: 0,
      startTime: 0,
      currentStep: 0,  // 当前是第几个水球(多球连倒)
    };

    // -------------------- 按钮（每帧渲染时更新） --------------------
    this.buttons = [];

    // -------------------- 配置引用 --------------------
    this.DESIGN = DESIGN;
    this.COLOR_MAP = COLOR_MAP;

    // -------------------- 使用 BFS 验证过的 50 关固定数据 --------------------
    this.LEVELS = LEVELS_DATA;

    // -------------------- 渲染器（init 中创建） --------------------
    this.renderer = null;

    // 启动
    this.init();
  }

  // ================================================================
  // 初始化画布与事件
  // ================================================================
  init() {
    this.canvas = wx.createCanvas();
    this.ctx = this.canvas.getContext('2d');

    const info = wx.getSystemInfoSync();
    this.dpr = info.pixelRatio || 2;
    this.canvasWidth = info.screenWidth;
    this.canvasHeight = info.screenHeight;

    this.canvas.width = this.canvasWidth * this.dpr;
    this.canvas.height = this.canvasHeight * this.dpr;
    this.ctx.scale(this.dpr, this.dpr);

    // 创建渲染器
    this.renderer = new Renderer(this.ctx, this.DESIGN, this.COLOR_MAP);

    this.restoreProgress();
    this.screen = 'home';
    this.bindEvents();
    this.gameLoop();
  }

  // ================================================================
  // 加载关卡
  // ================================================================
  restoreProgress() {
    try {
      const saved = wx.getStorageSync(this.saveKey);
      if (!saved || saved.saveVersion !== 1) return;
      this.currentLevel = Math.max(0, Math.min(this.LEVELS.length - 1, saved.currentLevel || 0));
      this.completedLevels = Array.isArray(saved.completedLevels) ? saved.completedLevels : [];
      this.bestMoves = saved.bestMoves && typeof saved.bestMoves === 'object' ? saved.bestMoves : {};
      this.pendingResume = saved.inProgress || null;
      this.hasProgress = this.completedLevels.length > 0 || !!this.pendingResume || this.currentLevel > 0;
    } catch (e) {
      console.warn('读取本地进度失败，将从第一关开始', e);
    }
  }

  saveProgress() {
    if (this.animating) return;
    try {
      const payload = {
        saveVersion: 1,
        currentLevel: this.currentLevel,
        completedLevels: this.completedLevels,
        bestMoves: this.bestMoves,
        inProgress: this.gameWon || !this.tubes.length ? null : {
          level: this.currentLevel,
          tubes: this.tubes.map(tube => [...tube]),
          moves: this.moves,
          capacity: this.capacity
        },
        updatedAt: Date.now()
      };
      wx.setStorageSync(this.saveKey, payload);
      this.hasProgress = this.completedLevels.length > 0 || !!payload.inProgress || this.currentLevel > 0;
    } catch (e) {
      console.warn('保存本地进度失败', e);
    }
  }

  loadLevel(levelIndex, resume) {
    this.screen = 'game';
    if (levelIndex >= this.LEVELS.length) levelIndex = this.LEVELS.length - 1;
    if (levelIndex < 0) levelIndex = 0;
    const level = this.LEVELS[levelIndex];
    this.currentLevel = levelIndex;
    this.capacity = level.capacity || 4;  // 读取关卡容量，默认4
    const savedRun = resume && this.pendingResume && this.pendingResume.level === levelIndex
      ? this.pendingResume : null;
    this.tubes = savedRun && Array.isArray(savedRun.tubes)
      ? savedRun.tubes.map(tube => [...tube])
      : level.tubes.map(tube => [...tube]);
    this.moves = savedRun ? Math.max(0, savedRun.moves || 0) : 0;
    this.pendingResume = null;
    this.selectedTube = -1;
    this.gameWon = false;
    this.history = [];
    this.animating = false;
    this.winAnimProgress = 0;
    this.winAnimStartTime = 0;
    this.selectAnimProgress = 0;
    this.selectAnimTarget = -1;
    this.pourAnim.active = false;

    // 重置胜利粒子
    this.renderer.winParticlesInited = false;
    this.saveProgress();
  }

  // ================================================================
  // 绑定触摸事件
  // ================================================================
  bindEvents() {
    wx.onHide(() => this.saveProgress());
    wx.onTouchStart((event) => {
      if (this.animating) return;
      const touch = event.touches[0];
      this.handleTouch(touch.clientX, touch.clientY);
    });
  }

  // ================================================================
  // 触摸处理（分发到按钮或杯子）
  // ================================================================
  handleTouch(x, y) {
    // 首页入口
    if (this.screen === 'home') {
      const startBtn = this.buttons.find(b => b.id === 'startGame');
      if (startBtn && this.hitTest(x, y, startBtn)) this.loadLevel(this.currentLevel, true);
      return;
    }

    // 胜利状态下只响应弹窗按钮
    if (this.gameWon) {
      const nextBtn = this.buttons.find(b => b.id === 'nextLevel');
      if (nextBtn && this.hitTest(x, y, nextBtn)) {
        const finished = this.currentLevel;
        const next = finished < this.LEVELS.length - 1 ? finished + 1 : 0;
        this.currentLevel = next;
        this.saveProgress();
        this.loadLevel(next, false);
        return;
      }
      const replayBtn = this.buttons.find(b => b.id === 'replay');
      if (replayBtn && this.hitTest(x, y, replayBtn)) {
        this.loadLevel(this.currentLevel);
        return;
      }
      return;
    }

    // 功能按钮
    const undoBtn = this.buttons.find(b => b.id === 'undo');
    if (undoBtn && this.hitTest(x, y, undoBtn)) { this.undo(); return; }
    const resetBtn = this.buttons.find(b => b.id === 'reset');
    if (resetBtn && this.hitTest(x, y, resetBtn)) { this.loadLevel(this.currentLevel); return; }

    // 杯子点击
    const tubeIndex = this.getTubeAtPosition(x, y);
    if (tubeIndex === -1) {
      if (this.selectedTube !== -1) {
        this.selectedTube = -1;
        this.selectAnimProgress = 0;
      }
      return;
    }

    if (this.selectedTube === -1) {
      // 选中源杯子（空杯不可选）
      if (this.tubes[tubeIndex].length > 0) {
        this.selectedTube = tubeIndex;
        this.selectAnimTarget = tubeIndex;
        this.selectAnimStartTime = Date.now();
        this.selectAnimProgress = 0;
      }
    } else {
      if (this.selectedTube === tubeIndex) {
        // 点同一个杯子：取消选中
        this.selectedTube = -1;
        this.selectAnimProgress = 0;
      } else {
        // 尝试倒水（带动画）
        this.tryPourWithAnimation(this.selectedTube, tubeIndex);
      }
    }
  }

  // ================================================================
  // 碰撞检测（支持圆形和矩形按钮）
  // ================================================================
  hitTest(x, y, btn) {
    const expand = this.DESIGN.hitExpand;
    if (btn.isCircle) {
      const dx = x - btn.cx;
      const dy = y - btn.cy;
      return (dx * dx + dy * dy) <= Math.pow(btn.r + expand, 2);
    }
    return x >= btn.x - expand && x <= btn.x + btn.w + expand &&
           y >= btn.y - expand && y <= btn.y + btn.h + expand;
  }

  // ================================================================
  // 杯子布局计算（自适应缩放 + 多行排列）
  // ================================================================
  getTubeLayout() {
    const D = this.DESIGN;
    const tubeCount = this.tubes.length;
    const cw = this.canvasWidth;
    const ch = this.canvasHeight;

    // 留出顶部信息栏与底部操作栏空间，主体略向上聚拢
    const areaTop = 168;
    const areaBottom = ch - 198;
    const areaH = areaBottom - areaTop;
    const availWidth = cw - 40;

    let maxPerRow = Math.floor((availWidth + D.tubeGap) / (D.tubeWidth + D.tubeGap));
    maxPerRow = Math.max(maxPerRow, 2);

    let rows, tubesPerRow;
    if (tubeCount <= maxPerRow) {
      rows = 1;
      tubesPerRow = [tubeCount];
    } else if (tubeCount <= maxPerRow * 2) {
      rows = 2;
      const firstRow = Math.ceil(tubeCount / 2);
      tubesPerRow = [firstRow, tubeCount - firstRow];
    } else {
      rows = Math.ceil(tubeCount / maxPerRow);
      tubesPerRow = [];
      let remaining = tubeCount;
      const perRow = Math.ceil(tubeCount / rows);
      for (let r = 0; r < rows; r++) {
        const count = Math.min(perRow, remaining);
        tubesPerRow.push(count);
        remaining -= count;
      }
    }

    const maxRowCount = Math.max(...tubesPerRow);
    const neededWidth = maxRowCount * D.tubeWidth + (maxRowCount - 1) * D.tubeGap;
    let scale = 1;
    if (neededWidth > availWidth) {
      scale = availWidth / neededWidth;
    }

    const rowGapBase = 40;
    const neededHeight = rows * D.tubeHeight + (rows - 1) * rowGapBase;
    const vScale = areaH / neededHeight;
    if (vScale < scale) {
      scale = vScale;
    }
    scale = Math.max(scale, 0.35);

    const tw = D.tubeWidth * scale;
    const th = D.tubeHeight * scale;
    const tg = D.tubeGap * scale;
    const rowGap = rowGapBase * scale;

    const totalH = rows * th + (rows - 1) * rowGap;
    const baseY = areaTop + (areaH - totalH) / 2;

    const layouts = [];
    let tubeIdx = 0;

    for (let row = 0; row < rows; row++) {
      const count = tubesPerRow[row];
      const rowWidth = count * tw + (count - 1) * tg;
      const startX = (cw - rowWidth) / 2;
      const startY = baseY + row * (th + rowGap);

      for (let col = 0; col < count; col++) {
        layouts.push({
          index: tubeIdx,
          x: startX + col * (tw + tg),
          y: startY,
          width: tw,
          height: th,
          scale: scale
        });
        tubeIdx++;
      }
    }
    return layouts;
  }

  // ================================================================
  // 根据触摸坐标获取杯子索引
  // ================================================================
  getTubeAtPosition(x, y) {
    const layouts = this.getTubeLayout();
    const D = this.DESIGN;
    const expand = D.hitExpand;

    for (const layout of layouts) {
      const lift = (layout.index === this.selectedTube) ? D.selectLift * layout.scale : 0;
      const lx = layout.x - expand;
      const ly = layout.y - lift - expand;
      const lw = layout.width + expand * 2;
      const lh = layout.height + lift + expand * 2;

      if (x >= lx && x <= lx + lw && y >= ly && y <= ly + lh) {
        return layout.index;
      }
    }
    return -1;
  }

  // ================================================================
  // 带动画的倒水（先做数据操作，再播放飞行动画）
  // ================================================================
  tryPourWithAnimation(fromIndex, toIndex) {
    const fromTube = this.tubes[fromIndex];
    const toTube = this.tubes[toIndex];

    if (fromTube.length === 0) { this.selectedTube = -1; this.selectAnimProgress = 0; return; }
    if (toTube.length >= this.capacity) { this.selectedTube = -1; this.selectAnimProgress = 0; return; }

    const topColor = fromTube[fromTube.length - 1];
    if (toTube.length > 0 && toTube[toTube.length - 1] !== topColor) {
      this.selectedTube = -1;
      this.selectAnimProgress = 0;
      return;
    }

    // 保存快照用于撤销
    this.history.push(this.tubes.map(tube => [...tube]));

    // 计算连续同色水的数量
    let pourCount = 0;
    for (let i = fromTube.length - 1; i >= 0; i--) {
      if (fromTube[i] === topColor) pourCount++;
      else break;
    }

    const space = this.capacity - toTube.length;
    const actual = Math.min(pourCount, space);

    // 开始倒水动画
    this.animating = true;
    this.selectedTube = -1;
    this.selectAnimProgress = 0;

    // 先从源杯移走水
    for (let i = 0; i < actual; i++) {
      fromTube.pop();
    }

    // 设置飞行动画
    this.pourAnim = {
      active: true,
      fromIndex: fromIndex,
      toIndex: toIndex,
      color: topColor,
      count: actual,
      progress: 0,
      startTime: Date.now(),
      currentStep: 0,
    };

    // 临时记住要添加到目标的数据
    this._pourTarget = { toIndex, color: topColor, count: actual };

    this.moves++;
  }

  // ================================================================
  // 倒水逻辑（直接版，用于撤销后恢复等场景）
  // ================================================================
  tryPour(fromIndex, toIndex) {
    const fromTube = this.tubes[fromIndex];
    const toTube = this.tubes[toIndex];

    if (fromTube.length === 0) return false;
    if (toTube.length >= this.capacity) return false;

    const topColor = fromTube[fromTube.length - 1];
    if (toTube.length > 0 && toTube[toTube.length - 1] !== topColor) return false;

    this.history.push(this.tubes.map(tube => [...tube]));

    let pourCount = 0;
    for (let i = fromTube.length - 1; i >= 0; i--) {
      if (fromTube[i] === topColor) pourCount++;
      else break;
    }

    const space = this.capacity - toTube.length;
    const actual = Math.min(pourCount, space);

    for (let i = 0; i < actual; i++) {
      toTube.push(fromTube.pop());
    }

    this.moves++;
    return true;
  }

  // ================================================================
  // 撤销上一步
  // ================================================================
  undo() {
    if (this.history.length === 0) return;
    this.tubes = this.history.pop();
    this.moves = Math.max(0, this.moves - 1);
    this.selectedTube = -1;
    this.selectAnimProgress = 0;
    this.saveProgress();
  }

  // ================================================================
  // 胜利判定
  // ================================================================
  checkWinCondition() {
    const won = this.tubes.every(tube => {
      if (tube.length === 0) return true;
      if (tube.length === this.capacity && tube.every(c => c === tube[0])) return true;
      return false;
    });
    if (won) {
      this.gameWon = true;
      this.winAnimStartTime = Date.now();
      if (!this.completedLevels.includes(this.currentLevel)) this.completedLevels.push(this.currentLevel);
      const key = String(this.currentLevel);
      if (!this.bestMoves[key] || this.moves < this.bestMoves[key]) this.bestMoves[key] = this.moves;
      this.saveProgress();
    }
  }

  // ================================================================
  // 游戏主循环
  // ================================================================
  gameLoop() {
    this.update();
    this.render();
    requestAnimationFrame(() => this.gameLoop());
  }

  // ================================================================
  // 更新状态（动画进度等）
  // ================================================================
  update() {
    const now = Date.now();

    // 胜利弹窗动画
    if (this.gameWon && this.winAnimProgress < 1) {
      const elapsed = now - this.winAnimStartTime;
      this.winAnimProgress = Math.min(1, elapsed / 500);
    }

    // 选中弹起动画
    if (this.selectedTube >= 0 && this.selectAnimProgress < 1) {
      const elapsed = now - this.selectAnimStartTime;
      this.selectAnimProgress = Math.min(1, elapsed / this.DESIGN.selectAnimDuration);
    }

    // 倒水飞行动画
    if (this.pourAnim.active) {
      const elapsed = now - this.pourAnim.startTime;
      this.pourAnim.progress = Math.min(1, elapsed / this.DESIGN.pourDuration);

      // 动画结束
      if (this.pourAnim.progress >= 1) {
        // 水球到达目标，添加到目标杯
        if (this._pourTarget) {
          const { toIndex, color, count } = this._pourTarget;
          for (let i = 0; i < count; i++) {
            this.tubes[toIndex].push(color);
          }
          this._pourTarget = null;
        }

        this.pourAnim.active = false;
        this.animating = false;
        this.checkWinCondition();
        if (!this.gameWon) this.saveProgress();
      }
    }
  }

  // ================================================================
  // 主渲染（委托给 Renderer）
  // ================================================================
  render() {
    const ctx = this.ctx;
    const cw = this.canvasWidth;
    const ch = this.canvasHeight;
    const r = this.renderer;

    ctx.clearRect(0, 0, cw, ch);
    this.buttons = [];

    // 1. 背景（渐变 + 气泡）
    r.drawBackground(cw, ch);

    // 首页
    if (this.screen === 'home') {
      this.buttons.push(...r.drawHome(cw, ch, this.currentLevel, this.LEVELS.length, this.hasProgress));
      return;
    }

    // 2. 顶部信息栏
    r.drawHeader(cw, this.currentLevel, this.moves);

    // 3. 杯子（带动画参数）
    const layouts = this.getTubeLayout();
    r.drawTubes(
      this.tubes, layouts, this.selectedTube,
      this.selectAnimProgress,
      this.pourAnim,
      this.capacity
    );

    // 4. 底部操作栏
    const bottomBtns = r.drawBottomBar(cw, ch, this.history.length > 0);
    this.buttons.push(...bottomBtns);

    // 5. 胜利弹窗
    if (this.gameWon) {
      const winBtns = r.drawWinOverlay(
        cw, ch, this.winAnimProgress,
        this.moves, this.currentLevel, this.LEVELS.length
      );
      this.buttons.push(...winBtns);
    }
  }
}

module.exports = WaterSortGame;
