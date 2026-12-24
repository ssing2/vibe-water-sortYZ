// =============================================================
// 游戏核心模块：状态机、布局、交互、动画、存档与提示调度
// 数据结构：每个杯子是一个数组，索引 0 = 杯底，末尾 = 杯顶（栈）
// 状态：home | levelSelect | game | pause | win | settings
// =============================================================

'use strict';

const { DESIGN, COLOR_MAP } = require('./config');
const Renderer = require('./renderer');
const solver = require('./solver');
const rating = require('./rating');
const saveModule = require('./save');
const feedbackModule = require('./feedback');

const SaveManager = saveModule.SaveManager || saveModule;
const SAVE_VERSION = saveModule.SAVE_VERSION || 2;
const Feedback = feedbackModule.Feedback || feedbackModule;

const SCREENS = {
  HOME: 'home',
  LEVEL_SELECT: 'levelSelect',
  GAME: 'game',
  PAUSE: 'pause',
  WIN: 'win',
  SETTINGS: 'settings',
};

const HINT_MAX_NODES = 300000;
const HINT_MAX_TIME_MS = 800;
const MAX_HISTORY = 200;

function cloneTubes(tubes) {
  return (tubes || []).map((tube) => tube.slice());
}

function cloneHistory(history) {
  return (history || []).map((snap) => ({
    tubes: cloneTubes(snap.tubes),
    moves: snap.moves,
  }));
}

function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

class WaterSortGame {
  constructor(options) {
    this.options = options || {};
    this.wx = this.options.wx || (typeof wx !== 'undefined' ? wx : null);
    if (!this.wx) throw new Error('微信小游戏 API (wx) 不可用');

    this.now = typeof this.options.now === 'function' ? this.options.now : () => Date.now();
    this.raf = this.options.raf || (typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : (cb) => setTimeout(cb, 16));

    this.DESIGN = DESIGN;
    this.COLOR_MAP = COLOR_MAP;
    this.LEVELS = this.options.levels || require('./levels');

    // -------------------- 画布 --------------------
    this.canvas = null;
    this.ctx = null;
    this.canvasWidth = 0;
    this.canvasHeight = 0;
    this.dpr = 1;
    this.safeTop = 0;
    this.safeBottom = 0;

    // -------------------- 游戏状态 --------------------
    this.screen = SCREENS.HOME;
    this.currentLevel = 0;
    this.tubes = [];
    this.capacity = 4;
    this.selectedTube = -1;
    this.moves = 0;
    this.gameWon = false;
    this.history = [];
    this.lastResult = null;

    // -------------------- 进度 / 存档 --------------------
    this.completedLevels = [];
    this.stars = {};
    this.bestMoves = {};
    this.settings = { sound: true, vibration: true };
    this.inProgress = null;
    this.hasProgress = false;
    this.levelSelectPage = 0;
    this.confirmClear = false;

    // -------------------- 提示 / 反馈 --------------------
    this.hint = null;
    this.hintCache = null;
    this.toast = null;
    this.invalid = null;
    this.buttons = [];

    // -------------------- 动画 --------------------
    this.animating = false;
    this._pourTarget = null;
    this._movePreKey = null;
    this._moveFrom = -1;
    this._moveTo = -1;
    this.pourAnim = {
      active: false,
      fromIndex: -1,
      toIndex: -1,
      color: '#FFF',
      count: 0,
      progress: 0,
      startTime: 0,
      currentStep: 0,
    };

    this.winAnimProgress = 0;
    this.winAnimStartTime = 0;
    this.selectAnimProgress = 0;
    this.selectAnimStartTime = 0;
    this.selectAnimTarget = -1;

    // -------------------- 内部标记 --------------------
    this._loopRunning = false;
    this._loopHandle = null;
    this._destroyed = false;
    this._eventsBound = false;

    // -------------------- 依赖 --------------------
    this.renderer = null;
    this.saveManager = new SaveManager(this.options.storage || this.wx, {
      levels: this.LEVELS,
      levelCount: this.LEVELS.length,
      key: this.options.saveKey,
    });
    this.feedback = this.options.feedback || new Feedback({
      wx: this.wx,
      getSettings: () => this.settings,
    });

    this.init();
  }

  // ================================================================
  // 初始化
  // ================================================================
  init() {
    this.canvas = this.options.canvas || this.wx.createCanvas();
    this.ctx = this.canvas.getContext('2d');

    const info = this.options.systemInfo || this._getSystemInfo();
    this.dpr = info.pixelRatio || 2;
    this.canvasWidth = info.windowWidth || info.screenWidth || 375;
    this.canvasHeight = info.windowHeight || info.screenHeight || 667;

    this.canvas.width = Math.round(this.canvasWidth * this.dpr);
    this.canvas.height = Math.round(this.canvasHeight * this.dpr);
    if (this.ctx && typeof this.ctx.scale === 'function') {
      this.ctx.scale(this.dpr, this.dpr);
    }

    this._computeSafeArea(info);
    this.renderer = this.options.renderer || new Renderer(this.ctx, DESIGN, COLOR_MAP);

    this.restoreProgress();
    this.screen = SCREENS.HOME;
    this.bindEvents();

    if (this.options.autoLoop !== false) this.startLoop();
  }

  _getSystemInfo() {
    const w = this.wx;
    try {
      if (typeof w.getWindowInfo === 'function') return w.getWindowInfo();
    } catch (e) {
      // 回退到 getSystemInfoSync
    }
    try {
      if (typeof w.getSystemInfoSync === 'function') return w.getSystemInfoSync();
    } catch (e) {
      // 使用默认值
    }
    return { windowWidth: 375, windowHeight: 667, pixelRatio: 2, statusBarHeight: 20 };
  }

  _computeSafeArea(info) {
    let safeTop = (info.statusBarHeight || 20) + 8;
    let safeBottom = 0;

    let rect = this.options.menuButtonRect;
    if (!rect && typeof this.wx.getMenuButtonBoundingClientRect === 'function') {
      try {
        rect = this.wx.getMenuButtonBoundingClientRect();
      } catch (e) {
        rect = null;
      }
    }
    if (rect && typeof rect.bottom === 'number' && rect.bottom > 0) {
      safeTop = Math.max(safeTop, rect.bottom + 6);
    }
    if (info.safeArea && typeof info.safeArea.bottom === 'number' && info.screenHeight) {
      safeBottom = Math.max(0, info.screenHeight - info.safeArea.bottom);
    }
    // 极端小屏保护：顶部安全区不超过屏幕高度的 22%
    this.safeTop = Math.min(safeTop, Math.round(this.canvasHeight * 0.22));
    this.safeBottom = safeBottom;
  }

  // ================================================================
  // 存档读取 / 写入
  // ================================================================
  restoreProgress() {
    try {
      const save = this.saveManager.load();
      const last = Math.max(0, this.LEVELS.length - 1);
      this.currentLevel = clamp(save.currentLevel || 0, 0, last);
      this.completedLevels = Array.isArray(save.completedLevels) ? save.completedLevels.slice() : [];
      this.stars = save.stars && typeof save.stars === 'object' ? Object.assign({}, save.stars) : {};
      this.bestMoves = save.bestMoves && typeof save.bestMoves === 'object' ? Object.assign({}, save.bestMoves) : {};
      this.settings = save.settings && typeof save.settings === 'object'
        ? { sound: save.settings.sound !== false, vibration: save.settings.vibration !== false }
        : { sound: true, vibration: true };
      this.inProgress = save.inProgress ? {
        level: save.inProgress.level,
        tubes: cloneTubes(save.inProgress.tubes),
        moves: save.inProgress.moves,
        capacity: save.inProgress.capacity,
        history: cloneHistory(save.inProgress.history),
      } : null;
      if (this.inProgress && typeof this.inProgress.level === 'number') {
        this.currentLevel = clamp(this.inProgress.level, 0, last);
      }
    } catch (e) {
      this.currentLevel = 0;
      this.completedLevels = [];
      this.stars = {};
      this.bestMoves = {};
      this.settings = { sound: true, vibration: true };
      this.inProgress = null;
    }
    this.refreshHasProgress();
  }

  refreshHasProgress() {
    this.hasProgress = this.completedLevels.length > 0 || !!this.inProgress || this.currentLevel > 0;
  }

  _syncInProgress() {
    this.inProgress = {
      level: this.currentLevel,
      tubes: cloneTubes(this.tubes),
      moves: this.moves,
      capacity: this.capacity,
      history: cloneHistory(this.history.slice(-MAX_HISTORY)),
    };
  }

  saveProgress() {
    // 动画未完成时绝不保存不完整中间状态
    if (this.animating) return false;
    if (this.screen === SCREENS.GAME || this.screen === SCREENS.PAUSE) {
      this._syncInProgress();
    }
    const inProgress = this.inProgress ? {
      level: this.inProgress.level,
      tubes: cloneTubes(this.inProgress.tubes),
      moves: this.inProgress.moves,
      capacity: this.inProgress.capacity,
      history: cloneHistory(this.inProgress.history),
    } : null;

    const payload = {
      saveVersion: SAVE_VERSION,
      currentLevel: this.currentLevel,
      completedLevels: this.completedLevels.slice(),
      stars: Object.assign({}, this.stars),
      bestMoves: Object.assign({}, this.bestMoves),
      settings: { sound: !!this.settings.sound, vibration: !!this.settings.vibration },
      inProgress,
      updatedAt: this.now(),
    };

    let ok = false;
    try {
      ok = this.saveManager.save(payload) !== false;
    } catch (e) {
      ok = false;
    }
    this.refreshHasProgress();
    return ok;
  }

  // ================================================================
  // 关卡加载 / 进度查询
  // ================================================================
  loadLevel(levelIndex, resume) {
    if (!this.LEVELS.length) return false;
    let idx = Number.isInteger(levelIndex) ? levelIndex : 0;
    idx = clamp(idx, 0, this.LEVELS.length - 1);
    const level = this.LEVELS[idx];

    this.currentLevel = idx;
    this.capacity = level.capacity || 4;

    const saved = resume && this.inProgress && this.inProgress.level === idx ? this.inProgress : null;
    if (saved && Array.isArray(saved.tubes)) {
      this.tubes = cloneTubes(saved.tubes);
      this.moves = Math.max(0, Number(saved.moves) || 0);
      this.history = cloneHistory(saved.history);
    } else {
      this.tubes = cloneTubes(level.tubes);
      this.moves = 0;
      this.history = [];
    }

    this.screen = SCREENS.GAME;
    this.selectedTube = -1;
    this.gameWon = false;
    this.lastResult = null;
    this.hint = null;
    this.hintCache = null;
    this.invalid = null;
    this.toast = null;
    this.animating = false;
    this._pourTarget = null;
    this._movePreKey = null;
    this.pourAnim = {
      active: false,
      fromIndex: -1,
      toIndex: -1,
      color: '#FFF',
      count: 0,
      progress: 0,
      startTime: 0,
      currentStep: 0,
    };
    this.winAnimProgress = 0;
    this.winAnimStartTime = 0;
    this.selectAnimProgress = 0;
    this.selectAnimStartTime = 0;
    this.selectAnimTarget = -1;
    this.confirmClear = false;
    if (this.renderer) {
      this.renderer.winParticlesInited = false;
      this.renderer.winParticles = [];
    }

    this._syncInProgress();
    this.saveProgress();
    return true;
  }

  getResumeLevel() {
    const last = Math.max(0, this.LEVELS.length - 1);
    if (this.inProgress && Number.isInteger(this.inProgress.level) && this.inProgress.level >= 0 && this.inProgress.level < this.LEVELS.length) {
      return this.inProgress.level;
    }
    if (this.completedLevels.indexOf(this.currentLevel) !== -1 && this.currentLevel < last) {
      return this.currentLevel + 1;
    }
    return clamp(this.currentLevel, 0, last);
  }

  getUnlockedCount() {
    let maxCompleted = -1;
    for (let i = 0; i < this.completedLevels.length; i++) {
      if (this.completedLevels[i] > maxCompleted) maxCompleted = this.completedLevels[i];
    }
    const unlocked = Math.max(this.currentLevel + 1, maxCompleted + 2, 1);
    return Math.min(this.LEVELS.length, unlocked);
  }

  isLevelUnlocked(index) {
    return Number.isInteger(index) && index >= 0 && index < this.getUnlockedCount();
  }

  getTotalStars() {
    let total = 0;
    for (let i = 0; i < this.LEVELS.length; i++) {
      const s = this.stars[String(i)];
      if (Number.isInteger(s) && s > 0 && s <= 3) total += s;
    }
    return total;
  }

  getAllCompleted() {
    return this.completedLevels.length >= this.LEVELS.length && this.LEVELS.length > 0;
  }

  getLevelSelectPageCount() {
    const perPage = DESIGN.levelSelectPerPage || 25;
    return Math.max(1, Math.ceil(this.LEVELS.length / perPage));
  }

  // ================================================================
  // 事件绑定（只绑定一次）
  // ================================================================
  bindEvents() {
    if (this._eventsBound) return;
    this._eventsBound = true;
    const w = this.wx;

    if (typeof w.onTouchStart === 'function') {
      w.onTouchStart((event) => {
        if (this._destroyed || this.animating) return;
        const touch = event && event.touches && event.touches[0];
        if (!touch) return;
        this.handleTouch(touch.clientX, touch.clientY);
      });
    }
    if (typeof w.onHide === 'function') {
      w.onHide(() => this.handleHide());
    }
    if (typeof w.onShow === 'function') {
      w.onShow(() => this.handleShow());
    }
  }

  handleHide() {
    if (this._destroyed) return;
    // 后台切换：先完成动画，避免保存不完整中间状态
    if (this.animating) this.finishPourAnimation();
    if (this.screen === SCREENS.GAME) this.screen = SCREENS.PAUSE;
    this.saveProgress();
  }

  handleShow() {
    // 回到前台时重新计算安全区（部分机型横竖屏/刘海信息可能变化）
    try {
      const info = this._getSystemInfo();
      this._computeSafeArea(info);
    } catch (e) {
      // 忽略
    }
  }

  // ================================================================
  // 触摸分发
  // ================================================================
  handleTouch(x, y) {
    if (this._destroyed || this.animating) return;

    // 结算弹窗入场动画未完成时忽略点击，避免误触半透明按钮
    if (this.screen === SCREENS.WIN && this.winAnimProgress < 1) return;

    // 确保按钮与当前屏幕一致（也避免同一帧内连续点击使用旧按钮）
    this.render();

    switch (this.screen) {
      case SCREENS.HOME:
        this._handleHomeTouch(x, y);
        break;
      case SCREENS.LEVEL_SELECT:
        this._handleLevelSelectTouch(x, y);
        break;
      case SCREENS.SETTINGS:
        this._handleSettingsTouch(x, y);
        break;
      case SCREENS.PAUSE:
        this._handlePauseTouch(x, y);
        break;
      case SCREENS.WIN:
        this._handleWinTouch(x, y);
        break;
      case SCREENS.GAME:
        this._handleGameTouch(x, y);
        break;
      default:
        break;
    }
  }

  _findButton(id) {
    for (let i = 0; i < this.buttons.length; i++) {
      if (this.buttons[i].id === id) return this.buttons[i];
    }
    return null;
  }

  _hitButton(id, x, y) {
    const btn = this._findButton(id);
    return !!(btn && this.hitTest(x, y, btn));
  }

  _handleHomeTouch(x, y) {
    if (this._hitButton('startGame', x, y)) {
      const idx = this.getResumeLevel();
      const resume = !!(this.inProgress && this.inProgress.level === idx);
      this.feedback.play('click');
      this.loadLevel(idx, resume);
      return;
    }
    if (this._hitButton('openLevelSelect', x, y)) {
      this.feedback.play('click');
      this.openLevelSelect();
      return;
    }
    if (this._hitButton('openSettings', x, y)) {
      this.feedback.play('click');
      this.openSettings();
      return;
    }
  }

  _handleLevelSelectTouch(x, y) {
    if (this._hitButton('backHome', x, y)) {
      this.feedback.play('click');
      this.screen = SCREENS.HOME;
      return;
    }
    if (this._hitButton('levelPrev', x, y)) {
      this.feedback.play('click');
      this.levelSelectPage = Math.max(0, this.levelSelectPage - 1);
      return;
    }
    if (this._hitButton('levelNext', x, y)) {
      this.feedback.play('click');
      const maxPage = this.getLevelSelectPageCount() - 1;
      this.levelSelectPage = Math.min(maxPage, this.levelSelectPage + 1);
      return;
    }

    for (let i = 0; i < this.buttons.length; i++) {
      const btn = this.buttons[i];
      if (btn.id.indexOf('level_') !== 0) continue;
      if (!this.hitTest(x, y, btn)) continue;
      const idx = parseInt(btn.id.slice(6), 10);
      if (!Number.isInteger(idx)) return;
      if (!this.isLevelUnlocked(idx)) {
        this.toast = { text: '先通过上一关才能解锁', until: this.now() + DESIGN.toastDuration };
        this.feedback.play('error');
        this.feedback.vibrate('light');
        return;
      }
      const resume = !!(this.inProgress && this.inProgress.level === idx);
      this.feedback.play('click');
      this.loadLevel(idx, resume);
      return;
    }
  }

  _handleSettingsTouch(x, y) {
    if (this.confirmClear) {
      if (this._hitButton('confirmClear', x, y)) {
        this.clearProgress();
        return;
      }
      if (this._hitButton('cancelClear', x, y)) {
        this.confirmClear = false;
        this.feedback.play('click');
        return;
      }
      return;
    }

    if (this._hitButton('backHome', x, y)) {
      this.feedback.play('click');
      this.screen = SCREENS.HOME;
      this.confirmClear = false;
      return;
    }
    if (this._hitButton('toggleSound', x, y)) {
      this.settings.sound = !this.settings.sound;
      this.feedback.play('toggle');
      this.saveProgress();
      return;
    }
    if (this._hitButton('toggleVibration', x, y)) {
      this.settings.vibration = !this.settings.vibration;
      if (this.settings.vibration) this.feedback.vibrate('light');
      this.feedback.play('toggle');
      this.saveProgress();
      return;
    }
    if (this._hitButton('clearProgress', x, y)) {
      this.confirmClear = true;
      this.feedback.play('click');
      return;
    }
  }

  _handlePauseTouch(x, y) {
    if (this._hitButton('resume', x, y)) {
      this.feedback.play('click');
      this.screen = SCREENS.GAME;
      return;
    }
    if (this._hitButton('pauseReset', x, y)) {
      this.feedback.play('click');
      this.loadLevel(this.currentLevel, false);
      return;
    }
    if (this._hitButton('pauseHome', x, y)) {
      this.feedback.play('click');
      this.goHome();
      return;
    }
  }

  _handleWinTouch(x, y) {
    const isLast = this.currentLevel >= this.LEVELS.length - 1;

    if (!isLast && this._hitButton('nextLevel', x, y)) {
      this.feedback.play('click');
      this.loadLevel(this.currentLevel + 1, false);
      return;
    }
    if (this._hitButton('replay', x, y)) {
      this.feedback.play('click');
      this.loadLevel(this.currentLevel, false);
      return;
    }
    if (this._hitButton('home', x, y)) {
      this.feedback.play('click');
      this.goHome();
      return;
    }
    if (this._hitButton('levelSelect', x, y)) {
      this.feedback.play('click');
      this.openLevelSelect();
      return;
    }
  }

  _handleGameTouch(x, y) {
    if (this._hitButton('pause', x, y)) {
      this.pause();
      return;
    }
    if (this._hitButton('undo', x, y)) {
      this.undo();
      return;
    }
    if (this._hitButton('reset', x, y)) {
      this.feedback.play('click');
      this.loadLevel(this.currentLevel, false);
      return;
    }
    if (this._hitButton('hint', x, y)) {
      this.showHint();
      return;
    }

    const tubeIndex = this.getTubeAtPosition(x, y);
    if (tubeIndex === -1) {
      if (this.selectedTube !== -1) {
        this.selectedTube = -1;
        this.selectAnimProgress = 0;
      }
      return;
    }

    if (this.selectedTube === -1) {
      if (this.tubes[tubeIndex] && this.tubes[tubeIndex].length > 0) {
        this.selectedTube = tubeIndex;
        this.selectAnimTarget = tubeIndex;
        this.selectAnimStartTime = this.now();
        this.selectAnimProgress = 0;
        this.feedback.play('select');
      }
      return;
    }

    if (this.selectedTube === tubeIndex) {
      this.selectedTube = -1;
      this.selectAnimProgress = 0;
      this.feedback.play('click');
      return;
    }

    this.tryPourWithAnimation(this.selectedTube, tubeIndex);
  }

  // ================================================================
  // 屏幕切换
  // ================================================================
  openLevelSelect() {
    const perPage = DESIGN.levelSelectPerPage || 25;
    this.levelSelectPage = clamp(Math.floor(this.getResumeLevel() / perPage), 0, this.getLevelSelectPageCount() - 1);
    this.screen = SCREENS.LEVEL_SELECT;
    this.confirmClear = false;
  }

  openSettings() {
    this.screen = SCREENS.SETTINGS;
    this.confirmClear = false;
  }

  pause() {
    if (this.screen !== SCREENS.GAME || this.animating || this.gameWon) return false;
    this.screen = SCREENS.PAUSE;
    this.saveProgress();
    this.feedback.play('click');
    return true;
  }

  goHome() {
    if (this.screen === SCREENS.WIN) {
      if (this.currentLevel < this.LEVELS.length - 1) this.currentLevel = this.currentLevel + 1;
      this.screen = SCREENS.HOME;
      this.confirmClear = false;
      this.saveProgress();
    } else {
      if (this.screen === SCREENS.GAME || this.screen === SCREENS.PAUSE) {
        this._syncInProgress();
      }
      this.screen = SCREENS.HOME;
      this.confirmClear = false;
      this.saveProgress();
    }
    this.feedback.play('click');
  }

  clearProgress() {
    this.completedLevels = [];
    this.stars = {};
    this.bestMoves = {};
    this.inProgress = null;
    this.currentLevel = 0;
    this.hasProgress = false;
    this.tubes = [];
    this.moves = 0;
    this.history = [];
    this.selectedTube = -1;
    this.gameWon = false;
    this.lastResult = null;
    this.hint = null;
    this.hintCache = null;
    this.invalid = null;
    this.screen = SCREENS.HOME;
    this.confirmClear = false;
    this.levelSelectPage = 0;
    this.winAnimProgress = 0;
    try {
      this.saveManager.clear();
    } catch (e) {
      // 忽略清除异常，继续写默认进度
    }
    this.saveProgress();
    this.toast = { text: '进度已清除', until: this.now() + DESIGN.toastDuration };
    this.feedback.play('click');
    return true;
  }

  // ================================================================
  // 碰撞检测
  // ================================================================
  hitTest(x, y, btn) {
    if (!btn) return false;
    const expand = btn.expand !== undefined ? btn.expand : DESIGN.hitExpand;
    if (btn.isCircle) {
      const dx = x - btn.cx;
      const dy = y - btn.cy;
      return (dx * dx + dy * dy) <= Math.pow(btn.r + expand, 2);
    }
    return x >= btn.x - expand && x <= btn.x + btn.w + expand &&
           y >= btn.y - expand && y <= btn.y + btn.h + expand;
  }

  // ================================================================
  // 杯子布局（自适应缩放 + 最多两行）
  // ================================================================
  getTubeLayout() {
    const D = DESIGN;
    const tubeCount = this.tubes.length;
    if (!tubeCount) return [];

    const cw = this.canvasWidth;
    const ch = this.canvasHeight;
    const areaTop = this.safeTop + D.headerHeight + 10 + D.statRowHeight + 18;
    const bottomBarY = ch - this.safeBottom - D.bottomBarMargin - D.bottomBarHeight;
    const areaBottom = bottomBarY - 16;
    const areaH = Math.max(60, areaBottom - areaTop);
    const availWidth = cw - 40;

    let rows;
    const tubesPerRow = [];
    if (tubeCount <= 4) {
      rows = 1;
      tubesPerRow.push(tubeCount);
    } else if (tubeCount <= 8) {
      rows = 2;
      const first = Math.ceil(tubeCount / 2);
      tubesPerRow.push(first, tubeCount - first);
    } else {
      rows = 3;
      const base = Math.ceil(tubeCount / 3);
      let remaining = tubeCount;
      for (let r = 0; r < rows; r++) {
        const count = Math.min(base, remaining);
        tubesPerRow.push(count);
        remaining -= count;
      }
    }

    const maxRowCount = Math.max.apply(null, tubesPerRow);
    const neededWidth = maxRowCount * D.tubeWidth + (maxRowCount - 1) * D.tubeGap;
    let scale = Math.min(1, availWidth / neededWidth);

    const rowGapBase = 40;
    const neededHeight = rows * D.tubeHeight + (rows - 1) * rowGapBase;
    const vScale = areaH / neededHeight;
    if (vScale < scale) scale = vScale;
    scale = Math.max(scale, 0.3);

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
          scale,
        });
        tubeIdx++;
      }
    }
    return layouts;
  }

  getTubeAtPosition(x, y) {
    const layouts = this.getTubeLayout();
    const D = DESIGN;
    const pad = D.hitExpand;
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < layouts.length; i++) {
      const layout = layouts[i];
      const lift = layout.index === this.selectedTube ? D.selectLift * layout.scale : 0;
      const lx = layout.x - pad;
      const ly = layout.y - lift - pad;
      const lw = layout.width + pad * 2;
      const lh = layout.height + lift + pad * 2;
      if (x >= lx && x <= lx + lw && y >= ly && y <= ly + lh) {
        const dx = x - (layout.x + layout.width / 2);
        const dy = y - (layout.y - lift + layout.height / 2);
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          best = layout.index;
        }
      }
    }
    return best;
  }

  // ================================================================
  // 倒水（带动画）
  // ================================================================
  tryPourWithAnimation(fromIndex, toIndex) {
    if (this.animating || this.gameWon || this.screen !== SCREENS.GAME) return false;
    if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return false;

    const count = solver.getPourCount(this.tubes, fromIndex, toIndex, this.capacity);
    if (count <= 0) {
      // 非法操作：保留选中源杯，给红框 + 轻提示 + 错误音
      this.invalid = { tube: toIndex, until: this.now() + DESIGN.invalidFlashDuration };
      this.toast = { text: '不能倒在这里', until: this.now() + 1200 };
      this.feedback.play('error');
      this.feedback.vibrate('light');
      return false;
    }

    const fromTube = this.tubes[fromIndex];
    const toTube = this.tubes[toIndex];
    const color = fromTube[fromTube.length - 1];

    this.history.push({ tubes: cloneTubes(this.tubes), moves: this.moves });
    if (this.history.length > MAX_HISTORY) this.history.shift();

    this._movePreKey = solver.stateKey(this.tubes);
    this._moveFrom = fromIndex;
    this._moveTo = toIndex;

    for (let i = 0; i < count; i++) fromTube.pop();
    this.moves++;

    this.animating = true;
    this.selectedTube = -1;
    this.selectAnimProgress = 0;
    this.hint = null;
    this.invalid = null;

    this.pourAnim = {
      active: true,
      fromIndex,
      toIndex,
      color,
      count,
      progress: 0,
      startTime: this.now(),
      currentStep: 0,
    };
    this._pourTarget = { toIndex, color, count };

    this.feedback.play('pour');
    this.feedback.vibrate('light');
    return true;
  }

  // 直接版倒水（测试/工具用；不经过飞行动画）
  tryPour(fromIndex, toIndex) {
    if (this.animating) return false;
    const count = solver.getPourCount(this.tubes, fromIndex, toIndex, this.capacity);
    if (count <= 0) return false;
    const color = this.tubes[fromIndex][this.tubes[fromIndex].length - 1];
    this.history.push({ tubes: cloneTubes(this.tubes), moves: this.moves });
    if (this.history.length > MAX_HISTORY) this.history.shift();
    const preKey = solver.stateKey(this.tubes);
    for (let i = 0; i < count; i++) this.tubes[toIndex].push(this.tubes[fromIndex].pop());
    this.moves++;
    this.selectedTube = -1;
    this.selectAnimProgress = 0;
    this.hint = null;
    this.invalid = null;
    this._movePreKey = preKey;
    this._moveFrom = fromIndex;
    this._moveTo = toIndex;
    this._updateHintCacheAfterMove();
    this.checkWinCondition();
    if (!this.gameWon) this.saveProgress();
    return true;
  }

  // 动画结束（幂等）
  finishPourAnimation() {
    if (!this.pourAnim.active && !this._pourTarget) {
      this.animating = false;
      return;
    }
    if (this._pourTarget) {
      const target = this.tubes[this._pourTarget.toIndex];
      if (target) {
        for (let i = 0; i < this._pourTarget.count; i++) {
          target.push(this._pourTarget.color);
        }
      }
      this._pourTarget = null;
    }
    this.pourAnim.active = false;
    this.pourAnim.progress = 1;
    this.animating = false;

    this._updateHintCacheAfterMove();
    this.checkWinCondition();
    if (!this.gameWon && this.screen !== SCREENS.WIN) this.saveProgress();
  }

  _updateHintCacheAfterMove() {
    if (this.hintCache) {
      const cache = this.hintCache;
      if (cache.key === this._movePreKey && cache.moves && cache.moves.length > 0 &&
          cache.moves[0].from === this._moveFrom && cache.moves[0].to === this._moveTo) {
        const remaining = cache.moves.slice(1);
        this.hintCache = remaining.length > 0 ? { key: solver.stateKey(this.tubes), moves: remaining } : null;
      } else if (cache.key !== solver.stateKey(this.tubes)) {
        this.hintCache = null;
      }
    }
    this.hint = null;
    this._movePreKey = null;
    this._moveFrom = -1;
    this._moveTo = -1;
  }

  // ================================================================
  // 撤销 / 重玩 / 提示
  // ================================================================
  undo() {
    if (this.animating || this.gameWon || this.screen !== SCREENS.GAME) return false;
    if (this.history.length === 0) {
      this.toast = { text: '没有可撤销的步骤', until: this.now() + 1200 };
      this.feedback.play('error');
      return false;
    }
    const snap = this.history.pop();
    this.tubes = cloneTubes(snap.tubes);
    this.moves = Math.max(0, Number(snap.moves) || 0);
    this.selectedTube = -1;
    this.selectAnimProgress = 0;
    this.hint = null;
    this.hintCache = null;
    this.invalid = null;
    this.feedback.play('click');

    const won = this.checkWinCondition();
    if (!won) this.saveProgress();
    return true;
  }

  resetLevel() {
    if (this.animating) return false;
    this.feedback.play('click');
    return this.loadLevel(this.currentLevel, false);
  }

  showHint() {
    if (this.animating || this.gameWon || this.screen !== SCREENS.GAME) return null;
    const key = solver.stateKey(this.tubes);
    let moves = null;

    if (this.hintCache && this.hintCache.key === key && this.hintCache.moves && this.hintCache.moves.length > 0) {
      moves = this.hintCache.moves;
      if (solver.getPourCount(this.tubes, moves[0].from, moves[0].to, this.capacity) <= 0) {
        this.hintCache = null;
        moves = null;
      }
    }

    if (!moves) {
      const level = this.LEVELS[this.currentLevel];
      if (level && Array.isArray(level.solution) && Array.isArray(level.tubes) &&
          solver.stateKey(level.tubes) === key) {
        const solMoves = [];
        for (let i = 0; i < level.solution.length; i++) {
          const step = level.solution[i];
          if (Array.isArray(step) && step.length >= 2) {
            solMoves.push({ from: step[0], to: step[1] });
          }
        }
        if (solMoves.length > 0 && solver.getPourCount(this.tubes, solMoves[0].from, solMoves[0].to, this.capacity) > 0) {
          moves = solMoves;
        }
      }
    }

    if (!moves) {
      let res = null;
      try {
        res = solver.solve(this.tubes, this.capacity, {
          maxNodes: HINT_MAX_NODES,
          maxTimeMs: HINT_MAX_TIME_MS,
        });
      } catch (e) {
        res = null;
      }
      if (res && res.solvable && res.moves && res.moves.length > 0) {
        moves = res.moves;
      } else if (res && res.solvable && res.moves && res.moves.length === 0) {
        this.toast = { text: '已经完成啦', until: this.now() + DESIGN.toastDuration };
        return null;
      }
    }

    if (!moves || moves.length === 0) {
      this.toast = { text: '暂时没找到提示，试试撤销或重玩', until: this.now() + DESIGN.toastDuration };
      this.feedback.play('error');
      return null;
    }

    const first = moves[0];
    if (solver.getPourCount(this.tubes, first.from, first.to, this.capacity) <= 0) {
      this.hintCache = null;
      this.toast = { text: '暂时没找到提示，试试撤销或重玩', until: this.now() + DESIGN.toastDuration };
      this.feedback.play('error');
      return null;
    }

    this.hint = { from: first.from, to: first.to };
    this.hintCache = {
      key,
      moves: moves.map((m) => ({ from: m.from, to: m.to, count: m.count, color: m.color })),
    };
    this.feedback.play('select');
    return this.hint;
  }

  // ================================================================
  // 胜利判定与记录
  // ================================================================
  checkWinCondition() {
    if (!this.tubes.length) return false;
    if (this.gameWon) return true;
    const won = solver.isSolved(this.tubes, this.capacity);
    if (!won) return false;

    const level = this.LEVELS[this.currentLevel];
    const par = level && Number.isInteger(level.par) && level.par > 0 ? level.par : 1;
    const key = String(this.currentLevel);
    const prev = {
      bestMoves: this.bestMoves[key] !== undefined ? this.bestMoves[key] : null,
      bestStars: this.stars[key] !== undefined ? this.stars[key] : null,
    };
    const ev = rating.evaluateRecord(prev, this.moves, par, DESIGN.twoStarFactor);

    this.bestMoves[key] = ev.bestMoves;
    this.stars[key] = ev.bestStars;
    if (this.completedLevels.indexOf(this.currentLevel) === -1) {
      this.completedLevels.push(this.currentLevel);
      this.completedLevels.sort((a, b) => a - b);
    }

    this.gameWon = true;
    this.inProgress = null;
    this.hint = null;
    this.hintCache = null;
    this.invalid = null;
    this.selectedTube = -1;
    this.selectAnimProgress = 0;
    this.lastResult = {
      level: this.currentLevel,
      moves: this.moves,
      par,
      stars: ev.stars,
      bestMoves: ev.bestMoves,
      bestStars: ev.bestStars,
      isNewBest: ev.isNewBest,
      firstClear: ev.firstClear,
      isLastLevel: this.currentLevel === this.LEVELS.length - 1,
    };

    this.screen = SCREENS.WIN;
    this.winAnimStartTime = this.now();
    this.winAnimProgress = 0;
    this.feedback.play('win');
    this.feedback.vibrate('medium');
    this.saveProgress();
    return true;
  }

  // ================================================================
  // 每帧更新
  // ================================================================
  update() {
    const now = this.now();

    if (this.screen === SCREENS.WIN && this.winAnimProgress < 1) {
      const elapsed = now - this.winAnimStartTime;
      this.winAnimProgress = Math.min(1, elapsed / DESIGN.winAnimDuration);
    }

    if (this.selectedTube >= 0 && this.selectAnimProgress < 1) {
      const elapsed = now - this.selectAnimStartTime;
      this.selectAnimProgress = Math.min(1, elapsed / DESIGN.selectAnimDuration);
    }

    if (this.pourAnim.active) {
      const elapsed = now - this.pourAnim.startTime;
      this.pourAnim.progress = Math.min(1, elapsed / DESIGN.pourDuration);
      if (this.pourAnim.progress >= 1) this.finishPourAnimation();
    }

    if (this.toast && now >= this.toast.until) this.toast = null;
    if (this.invalid && now >= this.invalid.until) this.invalid = null;
  }

  // ================================================================
  // 渲染
  // ================================================================
  render() {
    const ctx = this.ctx;
    const cw = this.canvasWidth;
    const ch = this.canvasHeight;
    const r = this.renderer;
    if (!ctx || !r) return;

    ctx.clearRect(0, 0, cw, ch);
    this.buttons = [];
    r.drawBackground(cw, ch);

    if (this.screen === SCREENS.HOME) {
      this.buttons = r.drawHome(cw, ch, {
        currentLevel: this.getResumeLevel(),
        totalLevels: this.LEVELS.length,
        hasProgress: this.hasProgress,
        completedCount: this.completedLevels.length,
        totalStars: this.getTotalStars(),
        maxStars: this.LEVELS.length * 3,
        allCompleted: this.getAllCompleted(),
        safeTop: this.safeTop,
        safeBottom: this.safeBottom,
      }) || [];
      if (this.toast) r.drawToast(cw, ch, this.toast);
      return;
    }

    if (this.screen === SCREENS.LEVEL_SELECT) {
      this.buttons = r.drawLevelSelect(cw, ch, {
        page: this.levelSelectPage,
        perPage: DESIGN.levelSelectPerPage,
        totalLevels: this.LEVELS.length,
        currentLevel: this.getResumeLevel(),
        unlockedCount: this.getUnlockedCount(),
        completedLevels: this.completedLevels.slice(),
        stars: this.stars,
        allCompleted: this.getAllCompleted(),
        safeTop: this.safeTop,
        safeBottom: this.safeBottom,
      }) || [];
      if (this.toast) r.drawToast(cw, ch, this.toast);
      return;
    }

    if (this.screen === SCREENS.SETTINGS) {
      this.buttons = r.drawSettings(cw, ch, {
        sound: this.settings.sound,
        vibration: this.settings.vibration,
        confirmClear: this.confirmClear,
        completedCount: this.completedLevels.length,
        totalStars: this.getTotalStars(),
        safeTop: this.safeTop,
        safeBottom: this.safeBottom,
      }) || [];
      if (this.toast) r.drawToast(cw, ch, this.toast);
      return;
    }

    // 游戏 / 暂停 / 结算：绘制棋盘 + 覆盖层
    const level = this.LEVELS[this.currentLevel];
    const par = level && Number.isInteger(level.par) ? level.par : 0;
    const best = this.bestMoves[String(this.currentLevel)];

    const headerBtns = r.drawHeader(cw, ch, {
      currentLevel: this.currentLevel,
      totalLevels: this.LEVELS.length,
      moves: this.moves,
      par,
      bestMoves: best !== undefined ? best : null,
      safeTop: this.safeTop,
    }) || [];
    // 暂停 / 结算弹窗打开时，弹窗后的头部与底部栏只绘制、不响应点击
    if (this.screen === SCREENS.GAME) {
      this.buttons.push.apply(this.buttons, headerBtns);
    }

    const layouts = this.getTubeLayout();
    const invalidTube = this.invalid && this.now() < this.invalid.until ? this.invalid.tube : -1;
    r.drawTubes(
      this.tubes,
      layouts,
      this.selectedTube,
      this.selectAnimProgress,
      this.pourAnim,
      this.capacity,
      this.hint,
      invalidTube
    );

    const bottomBtns = r.drawBottomBar(cw, ch, {
      canUndo: this.history.length > 0,
      hintEnabled: !this.animating,
      hintActive: !!this.hint,
      safeBottom: this.safeBottom,
    }) || [];
    if (this.screen === SCREENS.GAME) {
      this.buttons.push.apply(this.buttons, bottomBtns);
    }

    if (this.screen === SCREENS.PAUSE) {
      const pauseBtns = r.drawPauseOverlay(cw, ch, {
        currentLevel: this.currentLevel,
        totalLevels: this.LEVELS.length,
        moves: this.moves,
        par,
        safeTop: this.safeTop,
        safeBottom: this.safeBottom,
      }) || [];
      this.buttons.push.apply(this.buttons, pauseBtns);
    } else if (this.screen === SCREENS.WIN) {
      const lr = this.lastResult || {
        level: this.currentLevel,
        moves: this.moves,
        par,
        stars: rating.starsForMoves(this.moves, par, DESIGN.twoStarFactor),
        bestMoves: best !== undefined ? best : this.moves,
        bestStars: this.stars[String(this.currentLevel)] || 1,
        isNewBest: false,
        firstClear: false,
        isLastLevel: this.currentLevel === this.LEVELS.length - 1,
      };
      const progress = Math.max(0.001, Math.min(1, this.winAnimProgress));
      const winBtns = r.drawWinOverlay(cw, ch, {
        progress,
        moves: lr.moves,
        par: lr.par,
        stars: lr.stars,
        bestMoves: lr.bestMoves,
        bestStars: lr.bestStars,
        isNewBest: lr.isNewBest,
        isLastLevel: lr.isLastLevel,
        currentLevel: this.currentLevel,
        totalLevels: this.LEVELS.length,
        totalStars: this.getTotalStars(),
        maxStars: this.LEVELS.length * 3,
        completedCount: this.completedLevels.length,
        safeTop: this.safeTop,
        safeBottom: this.safeBottom,
      }) || [];
      this.buttons.push.apply(this.buttons, winBtns);
    }

    if (this.toast) r.drawToast(cw, ch, this.toast);
  }

  // ================================================================
  // 主循环（可销毁，避免泄漏）
  // ================================================================
  startLoop() {
    if (this._loopRunning || this._destroyed) return;
    this._loopRunning = true;
    this.gameLoop();
  }

  gameLoop() {
    if (this._destroyed) {
      this._loopRunning = false;
      return;
    }
    this.update();
    this.render();
    this._loopHandle = this.raf(() => this.gameLoop());
  }

  destroy() {
    this._destroyed = true;
    this._loopRunning = false;
    if (this._loopHandle && typeof cancelAnimationFrame === 'function') {
      try {
        cancelAnimationFrame(this._loopHandle);
      } catch (e) {
        // 忽略
      }
    }
    if (this.feedback && typeof this.feedback.destroy === 'function') {
      try {
        this.feedback.destroy();
      } catch (e) {
        // 忽略
      }
    }
  }
}

module.exports = WaterSortGame;
