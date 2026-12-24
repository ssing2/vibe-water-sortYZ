// =============================================================
// 测试辅助：mock wx / canvas 2D context / 内存 storage / 可控时钟
// 仅用于 Node 测试，不进入小游戏运行时。
// =============================================================

'use strict';

const solver = require('../../js/solver');

function createMockContext() {
  const gradient = { addColorStop() {} };
  const ctx = {
    canvas: { width: 0, height: 0 },
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    globalCompositeOperation: 'source-over',
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    arcTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    rect() {},
    fill() {},
    stroke() {},
    clip() {},
    fillRect() {},
    strokeRect() {},
    clearRect() {},
    fillText() {},
    strokeText() {},
    measureText(text) { return { width: String(text).length * 8 }; },
    createLinearGradient() { return gradient; },
    createRadialGradient() { return gradient; },
    translate() {},
    rotate() {},
    scale() {},
    transform() {},
    setTransform() {},
    resetTransform() {},
    drawImage() {},
    ellipse() {},
    roundRect() {},
    setLineDash() {},
    getLineDash() { return []; },
    createPattern() { return null; },
    createImageData() { return { data: [] }; },
    getImageData() { return { data: [] }; },
    putImageData() {},
  };
  return ctx;
}

function createMockCanvas() {
  const ctx = createMockContext();
  const canvas = {
    width: 0,
    height: 0,
    getContext() { return ctx; },
  };
  ctx.canvas = canvas;
  return { canvas, ctx };
}

function createMemoryStorage(initial) {
  const data = Object.assign({}, initial || {});
  const state = {
    failGet: false,
    failSet: false,
    failRemove: false,
    getCalls: 0,
    setCalls: 0,
    removeCalls: 0,
  };
  const storage = {
    state,
    data,
    getStorageSync(key) {
      state.getCalls++;
      if (state.failGet) throw new Error('mock getStorageSync failed');
      return data[key];
    },
    setStorageSync(key, value) {
      state.setCalls++;
      if (state.failSet) throw new Error('mock setStorageSync failed');
      data[key] = value;
    },
    removeStorageSync(key) {
      state.removeCalls++;
      if (state.failRemove) throw new Error('mock removeStorageSync failed');
      delete data[key];
    },
  };
  return storage;
}

function createMockWx(options) {
  const opts = options || {};
  const { canvas, ctx } = createMockCanvas();
  const storage = opts.storage || createMemoryStorage(opts.initialStorage);
  const systemInfo = Object.assign({
    windowWidth: 375,
    windowHeight: 667,
    screenWidth: 375,
    screenHeight: 667,
    pixelRatio: 2,
    statusBarHeight: 20,
    safeArea: { bottom: 667 },
  }, opts.systemInfo || {});
  const menuButtonRect = Object.assign({
    top: 48, bottom: 80, left: 278, right: 365, width: 87, height: 32,
  }, opts.menuButtonRect || {});
  const handlers = { touchStart: [], touchMove: [], touchEnd: [], hide: [], show: [] };

  const wx = {
    createCanvas() { return canvas; },
    getWindowInfo() { return systemInfo; },
    getSystemInfoSync() { return systemInfo; },
    getMenuButtonBoundingClientRect() { return menuButtonRect; },
    getStorageSync(key) { return storage.getStorageSync(key); },
    setStorageSync(key, value) { return storage.setStorageSync(key, value); },
    removeStorageSync(key) { return storage.removeStorageSync(key); },
    onTouchStart(fn) { handlers.touchStart.push(fn); },
    onTouchMove(fn) { handlers.touchMove.push(fn); },
    onTouchEnd(fn) { handlers.touchEnd.push(fn); },
    onHide(fn) { handlers.hide.push(fn); },
    onShow(fn) { handlers.show.push(fn); },
    vibrateShort() {},
    createWebAudioContext: opts.createWebAudioContext,
  };

  return {
    wx,
    canvas,
    ctx,
    storage,
    systemInfo,
    menuButtonRect,
    handlers,
    tap(x, y) {
      const event = { touches: [{ clientX: x, clientY: y }] };
      handlers.touchStart.forEach((fn) => fn(event));
    },
    hide() { handlers.hide.forEach((fn) => fn()); },
    show() { handlers.show.forEach((fn) => fn()); },
  };
}

function createClock(start) {
  let current = typeof start === 'number' ? start : 1000000;
  return {
    now() { return current; },
    advance(ms) { current += ms; return current; },
    set(value) { current = value; },
  };
}

function createFeedbackSpy() {
  const calls = { play: [], vibrate: [], destroy: 0 };
  return {
    calls,
    play(name) { calls.play.push(name); },
    vibrate(type) { calls.vibrate.push(type); },
    destroy() { calls.destroy++; },
  };
}

const LEVEL_TEMPLATES = [
  {
    capacity: 4,
    tubes: [
      ['#FF4C4C', '#FF4C4C', '#FF4C4C', '#4C84FF'],
      ['#4C84FF', '#4C84FF', '#4C84FF', '#FF4C4C'],
      [], [],
    ],
  },
  {
    capacity: 4,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#FF4C4C', '#4C84FF'],
      ['#4C84FF', '#FF4C4C', '#4C84FF', '#FF4C4C'],
      [], [],
    ],
  },
  {
    capacity: 4,
    tubes: [
      ['#FF4C4C', '#4C84FF', '#4CDB8C', '#FF4C4C'],
      ['#4C84FF', '#4CDB8C', '#FF4C4C', '#4C84FF'],
      ['#4CDB8C', '#FF4C4C', '#4C84FF', '#4CDB8C'],
      [], [],
    ],
  },
];

function makeLevels(count) {
  const total = count || 3;
  const levels = [];
  for (let i = 0; i < total; i++) {
    const tpl = LEVEL_TEMPLATES[i % LEVEL_TEMPLATES.length];
    const tubes = tpl.tubes.map((t) => t.slice());
    const res = solver.solve(tubes, tpl.capacity, { maxNodes: 500000, maxTimeMs: 10000 });
    if (!res.solvable) throw new Error('fixture level unsolvable at ' + i);
    const colors = {};
    let emptyTubes = 0;
    tubes.forEach((t) => {
      if (t.length === 0) emptyTubes++;
      t.forEach((c) => { colors[c] = true; });
    });
    levels.push({
      id: i + 1,
      colors: Object.keys(colors).length,
      emptyTubes,
      capacity: tpl.capacity,
      par: res.steps,
      tubes,
      solution: res.moves.map((m) => [m.from, m.to]),
    });
  }
  return levels;
}

function createMockRenderer() {
  const r = {
    winParticlesInited: false,
    winParticles: [],
    drawBackground() {},
    drawHome(cw, ch, state) {
      return [
        { id: 'startGame', x: 10, y: 10, w: 100, h: 40 },
        { id: 'openLevelSelect', x: 10, y: 60, w: 100, h: 40 },
        { id: 'openSettings', x: 10, y: 110, w: 100, h: 40 },
      ];
    },
    drawLevelSelect(cw, ch, state) {
      const btns = [];
      const perPage = state.perPage || 25;
      const start = (state.page || 0) * perPage;
      for (let i = 0; i < perPage; i++) {
        const idx = start + i;
        if (idx >= state.totalLevels) break;
        const col = i % 5;
        const row = Math.floor(i / 5);
        btns.push({ id: 'level_' + idx, x: 10 + col * 60, y: 100 + row * 60, w: 50, h: 50, expand: 4 });
      }
      btns.push({ id: 'levelPrev', x: 10, y: 500, w: 60, h: 40 });
      btns.push({ id: 'levelNext', x: 80, y: 500, w: 60, h: 40 });
      btns.push({ id: 'backHome', x: 10, y: 10, w: 60, h: 40 });
      return btns;
    },
    drawHeader(cw, ch, state) {
      return [{ id: 'pause', x: 300, y: 10, w: 50, h: 30 }];
    },
    drawTubes() {},
    drawBottomBar(cw, ch, state) {
      return [
        { id: 'undo', x: 10, y: 600, w: 80, h: 40 },
        { id: 'reset', x: 100, y: 600, w: 80, h: 40 },
        { id: 'hint', x: 190, y: 600, w: 80, h: 40 },
      ];
    },
    drawPauseOverlay(cw, ch, state) {
      return [
        { id: 'resume', x: 100, y: 300, w: 100, h: 40 },
        { id: 'pauseReset', x: 100, y: 350, w: 100, h: 40 },
        { id: 'pauseHome', x: 100, y: 400, w: 100, h: 40 },
      ];
    },
    drawWinOverlay(cw, ch, state) {
      if (state.isLastLevel) {
        return [
          { id: 'home', x: 10, y: 300, w: 80, h: 40 },
          { id: 'replay', x: 100, y: 300, w: 80, h: 40 },
          { id: 'levelSelect', x: 190, y: 300, w: 80, h: 40 },
        ];
      }
      return [
        { id: 'nextLevel', x: 10, y: 300, w: 80, h: 40 },
        { id: 'replay', x: 100, y: 300, w: 80, h: 40 },
        { id: 'home', x: 190, y: 300, w: 80, h: 40 },
      ];
    },
    drawSettings(cw, ch, state) {
      if (state.confirmClear) {
        return [
          { id: 'confirmClear', x: 10, y: 300, w: 80, h: 40 },
          { id: 'cancelClear', x: 100, y: 300, w: 80, h: 40 },
        ];
      }
      return [
        { id: 'toggleSound', x: 10, y: 100, w: 100, h: 40 },
        { id: 'toggleVibration', x: 10, y: 150, w: 100, h: 40 },
        { id: 'clearProgress', x: 10, y: 200, w: 100, h: 40 },
        { id: 'backHome', x: 10, y: 10, w: 100, h: 40 },
      ];
    },
    drawToast() {},
  };
  return r;
}

function createGame(options) {
  const opts = options || {};
  const WaterSortGame = require('../../js/game-core');
  const mock = createMockWx({
    storage: opts.storage,
    initialStorage: opts.initialStorage,
    systemInfo: opts.systemInfo,
    menuButtonRect: opts.menuButtonRect,
  });
  const clock = opts.clock || createClock();
  const feedback = opts.feedback || createFeedbackSpy();
  const levels = opts.levels || makeLevels(3);
  const renderer = opts.renderer !== undefined
    ? opts.renderer
    : (opts.useRealRenderer ? undefined : createMockRenderer());
  const game = new WaterSortGame({
    wx: mock.wx,
    canvas: mock.canvas,
    storage: mock.storage,
    systemInfo: mock.systemInfo,
    menuButtonRect: mock.menuButtonRect,
    now: clock.now,
    autoLoop: false,
    feedback,
    levels,
    renderer,
  });
  return { game, mock, clock, feedback, levels };
}

function tapButton(game, id) {
  game.render();
  const btn = game.buttons.find((b) => b.id === id);
  if (!btn) throw new Error('button not found: ' + id + ' (have: ' + game.buttons.map((b) => b.id).join(',') + ')');
  const x = btn.x + btn.w / 2;
  const y = btn.y + btn.h / 2;
  game.handleTouch(x, y);
  // 模拟下一帧渲染，保证 buttons 反映操作后的页面
  game.render();
}

function tapLevelButton(game, index) {
  tapButton(game, 'level_' + index);
}

function tapTube(game, index) {
  const layout = game.getTubeLayout().find((l) => l.index === index);
  if (!layout) throw new Error('tube layout not found: ' + index);
  game.handleTouch(layout.x + layout.width / 2, layout.y + layout.height / 2);
}

function playSolutionDirect(game, level) {
  for (let i = 0; i < level.solution.length; i++) {
    const step = level.solution[i];
    const ok = game.tryPour(step[0], step[1]);
    if (!ok) throw new Error('solution move failed at step ' + i + ': ' + JSON.stringify(step));
  }
}

function playSolutionAnimated(game, clock, level) {
  for (let i = 0; i < level.solution.length; i++) {
    const step = level.solution[i];
    const started = game.tryPourWithAnimation(step[0], step[1]);
    if (!started) throw new Error('animated solution move failed at step ' + i + ': ' + JSON.stringify(step));
    clock.advance(1000);
    game.update();
  }
}

module.exports = {
  createMockContext,
  createMockCanvas,
  createMemoryStorage,
  createMockWx,
  createClock,
  createFeedbackSpy,
  createMockRenderer,
  makeLevels,
  createGame,
  tapButton,
  tapLevelButton,
  tapTube,
  playSolutionDirect,
  playSolutionAnimated,
  LEVEL_TEMPLATES,
};
