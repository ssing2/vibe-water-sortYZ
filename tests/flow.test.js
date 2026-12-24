'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const levels50 = require('../js/levels');
const solver = require('../js/solver');
const { SAVE_KEY, SAVE_VERSION } = require('../js/save');
const {
  createGame,
  createMemoryStorage,
  tapButton,
  tapLevelButton,
  playSolutionAnimated,
} = require('./helpers/mock-wx');

function ids(game) {
  return game.buttons.map((b) => b.id);
}

function makeCompletedSave(completedCount, currentLevel, settings) {
  const completedLevels = [];
  const stars = {};
  const bestMoves = {};
  for (let i = 0; i < completedCount; i++) {
    completedLevels.push(i);
    stars[String(i)] = 3;
    bestMoves[String(i)] = levels50[i].par;
  }
  return {
    saveVersion: SAVE_VERSION,
    currentLevel,
    completedLevels,
    stars,
    bestMoves,
    settings: Object.assign({ sound: true, vibration: true }, settings || {}),
    inProgress: null,
    updatedAt: 123456,
  };
}

function settleWin(ctx) {
  ctx.clock.advance(900);
  ctx.game.update();
  ctx.game.render();
}

function assertButtonsInScreen(game, label) {
  const cw = game.canvasWidth;
  const ch = game.canvasHeight;
  for (const b of game.buttons) {
    assert.ok(typeof b.id === 'string' && b.id.length > 0, label + ' button id');
    assert.ok(b.w > 0 && b.h > 0, label + ' button size: ' + b.id);
    assert.ok(b.x >= -0.51, label + ' button left: ' + b.id + ' x=' + b.x);
    assert.ok(b.y >= -0.51, label + ' button top: ' + b.id + ' y=' + b.y);
    assert.ok(b.x + b.w <= cw + 0.51, label + ' button right: ' + b.id + ' x+w=' + (b.x + b.w) + ' cw=' + cw);
    assert.ok(b.y + b.h <= ch + 0.51, label + ' button bottom: ' + b.id + ' y+h=' + (b.y + b.h) + ' ch=' + ch);
  }
}

test('真实 50 关 + 真实渲染器：首页→关卡选择→游戏→提示→胜利→下一关→暂停→设置', () => {
  const { game, mock, clock } = createGame({ levels: levels50, useRealRenderer: true });
  game.render();
  assert.equal(game.screen, 'home');
  assert.deepEqual(ids(game), ['startGame', 'openLevelSelect', 'openSettings']);

  // 首页 → 关卡选择
  tapButton(game, 'openLevelSelect');
  assert.equal(game.screen, 'levelSelect');
  assert.equal(game.levelSelectPage, 0);
  assert.equal(game.getUnlockedCount(), 1);
  assert.ok(ids(game).includes('backHome'));
  assert.ok(ids(game).includes('level_0'));
  assert.ok(ids(game).includes('level_24'));
  assert.ok(!ids(game).includes('level_25'));
  for (let i = 0; i < 25; i++) {
    const b = game.buttons.find((x) => x.id === 'level_' + i);
    assert.ok(b, '应有 level_' + i);
    assert.equal(b.expand, 4, 'level_' + i + ' 应带 expand:4');
  }
  assert.ok(ids(game).includes('levelPrev'));
  assert.ok(ids(game).includes('levelNext'));

  // 未解锁关卡不可进入
  tapLevelButton(game, 1);
  assert.equal(game.screen, 'levelSelect');
  assert.ok(game.toast);
  assert.equal(game.toast.text, '先通过上一关才能解锁');

  // 进入第 1 关
  tapLevelButton(game, 0);
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 0);
  assert.deepEqual(ids(game), ['pause', 'undo', 'reset', 'hint']);

  // 暂停/继续
  tapButton(game, 'pause');
  assert.equal(game.screen, 'pause');
  assert.deepEqual(ids(game), ['resume', 'pauseReset', 'pauseHome']);
  tapButton(game, 'resume');
  assert.equal(game.screen, 'game');
  assert.deepEqual(ids(game), ['pause', 'undo', 'reset', 'hint']);

  // 提示：不消耗步数，显示高亮
  tapButton(game, 'hint');
  assert.ok(game.hint);
  assert.equal(game.moves, 0);
  assert.equal(game.history.length, 0);
  tapButton(game, 'reset');
  assert.equal(game.hint, null);

  // 按真实最短解通关
  const lvl0 = levels50[0];
  playSolutionAnimated(game, clock, lvl0);
  assert.equal(game.screen, 'win');
  settleWin({ game, clock });
  assert.equal(game.moves, lvl0.par);
  assert.equal(game.stars['0'], 3);
  assert.equal(game.bestMoves['0'], lvl0.par);
  assert.deepEqual(game.completedLevels, [0]);
  assert.deepEqual(ids(game), ['nextLevel', 'replay', 'home']);
  assert.ok(!ids(game).includes('pause'), '结算时不应再响应棋盘按钮');

  // 下一关
  tapButton(game, 'nextLevel');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, levels50[1].tubes);
  assert.deepEqual(ids(game), ['pause', 'undo', 'reset', 'hint']);

  // 暂停返回首页，继续挑战应恢复第 2 关而不是从头
  tapButton(game, 'pause');
  tapButton(game, 'pauseHome');
  assert.equal(game.screen, 'home');
  assert.equal(game.hasProgress, true);
  assert.equal(game.getResumeLevel(), 1);
  assert.deepEqual(ids(game), ['startGame', 'openLevelSelect', 'openSettings']);
  tapButton(game, 'startGame');
  assert.equal(game.currentLevel, 1);
  assert.deepEqual(game.tubes, levels50[1].tubes);

  // 第 2 关通关 → 重玩 → 再通关 → 首页
  const lvl1 = levels50[1];
  playSolutionAnimated(game, clock, lvl1);
  assert.equal(game.screen, 'win');
  settleWin({ game, clock });
  assert.deepEqual(ids(game), ['nextLevel', 'replay', 'home']);
  tapButton(game, 'replay');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, lvl1.tubes);
  playSolutionAnimated(game, clock, lvl1);
  settleWin({ game, clock });
  tapButton(game, 'home');
  assert.equal(game.screen, 'home');
  assert.equal(game.currentLevel, 2);
  assert.equal(game.getResumeLevel(), 2);
  assert.equal(game.getUnlockedCount(), 3);
  assert.equal(game.getTotalStars(), 6);

  // 设置：开关 & 存档
  tapButton(game, 'openSettings');
  assert.equal(game.screen, 'settings');
  assert.deepEqual(ids(game), ['backHome', 'toggleSound', 'toggleVibration', 'clearProgress']);
  tapButton(game, 'toggleSound');
  assert.equal(game.settings.sound, false);
  assert.equal(mock.storage.data[SAVE_KEY].settings.sound, false);
  tapButton(game, 'toggleVibration');
  assert.equal(game.settings.vibration, false);
  assert.equal(mock.storage.data[SAVE_KEY].settings.vibration, false);
  tapButton(game, 'backHome');
  assert.equal(game.screen, 'home');

  // 第 3 关已解锁，第 4 关仍锁定
  tapButton(game, 'openLevelSelect');
  assert.equal(game.getUnlockedCount(), 3);
  tapLevelButton(game, 3);
  assert.equal(game.screen, 'levelSelect');
  assert.ok(game.toast);
  tapLevelButton(game, 2);
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 2);
  assert.equal(game.moves, 0);

  // 最终存档完整
  const raw = mock.storage.data[SAVE_KEY];
  assert.deepEqual(raw.completedLevels, [0, 1]);
  assert.equal(raw.stars['0'], 3);
  assert.equal(raw.stars['1'], 3);
  assert.equal(raw.settings.sound, false);
  assert.equal(raw.settings.vibration, false);
  assert.equal(raw.currentLevel, 2);
  assert.ok(raw.inProgress);
  assert.equal(raw.inProgress.level, 2);
});

test('真实 50 关：最后一关（第 50 关）通关页与“绝不跳回第 1 关”', () => {
  const storage = createMemoryStorage();
  storage.data[SAVE_KEY] = makeCompletedSave(49, 49);
  const { game, clock } = createGame({ levels: levels50, storage, useRealRenderer: true });

  assert.equal(game.screen, 'home');
  assert.equal(game.hasProgress, true);
  assert.equal(game.getAllCompleted(), false);
  assert.equal(game.getResumeLevel(), 49);

  tapButton(game, 'startGame');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 49);
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, levels50[49].tubes);
  assert.deepEqual(ids(game), ['pause', 'undo', 'reset', 'hint']);

  const last = levels50[49];
  assert.equal(last.par, 27);
  playSolutionAnimated(game, clock, last);
  assert.equal(game.screen, 'win');
  settleWin({ game, clock });
  assert.equal(game.lastResult.isLastLevel, true);
  assert.equal(game.getAllCompleted(), true);
  assert.equal(game.completedLevels.length, 50);
  assert.equal(game.stars['49'], 3);
  assert.equal(game.bestMoves['49'], last.par);
  assert.deepEqual(ids(game), ['home', 'replay', 'levelSelect']);
  assert.ok(!ids(game).includes('nextLevel'), '最后一关结算页绝不能有下一关按钮');
  assert.ok(!ids(game).includes('pause'));

  // 返回首页：继续/重温仍指向第 50 关
  tapButton(game, 'home');
  assert.equal(game.screen, 'home');
  assert.equal(game.currentLevel, 49);
  assert.equal(game.getResumeLevel(), 49);
  assert.equal(game.getAllCompleted(), true);
  assert.equal(game.getTotalStars(), 150);
  assert.deepEqual(ids(game), ['startGame', 'openLevelSelect', 'openSettings']);

  // 开始/继续挑战：加载第 50 关，而不是第 1 关
  tapButton(game, 'startGame');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 49);
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, levels50[49].tubes);

  // 从最后一关结算页的关卡选择入口进入第 2 页（含第 50 关）
  tapButton(game, 'pause');
  tapButton(game, 'pauseHome');
  assert.equal(game.screen, 'home');
  // 为再次触发最后一关结算，直接按真实解通关（不改变 completed 状态）
  tapButton(game, 'startGame');
  playSolutionAnimated(game, clock, last);
  settleWin({ game, clock });
  assert.deepEqual(ids(game), ['home', 'replay', 'levelSelect']);
  tapButton(game, 'levelSelect');
  assert.equal(game.screen, 'levelSelect');
  assert.equal(game.levelSelectPage, 1);
  assert.ok(ids(game).includes('level_49'));
  assert.ok(!ids(game).includes('level_0'));
  assert.equal(game.getUnlockedCount(), 50);

  // 从结算页重玩最后一关
  tapButton(game, 'backHome');
  tapButton(game, 'startGame');
  assert.equal(game.currentLevel, 49);
  playSolutionAnimated(game, clock, last);
  settleWin({ game, clock });
  tapButton(game, 'replay');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 49);
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, last.tubes);

  // 存档：currentLevel 仍为 49
  const raw = storage.data[SAVE_KEY];
  assert.equal(raw.currentLevel, 49);
  assert.equal(raw.completedLevels.length, 50);
  assert.ok(raw.inProgress);
  assert.equal(raw.inProgress.level, 49);
});

test('真实渲染器：设置页清除进度二次确认、保留设置、回到第 1 关', () => {
  const storage = createMemoryStorage();
  storage.data[SAVE_KEY] = makeCompletedSave(2, 2, { sound: false, vibration: false });
  const { game } = createGame({ levels: levels50, storage, useRealRenderer: true });

  assert.equal(game.hasProgress, true);
  tapButton(game, 'openSettings');
  assert.deepEqual(ids(game), ['backHome', 'toggleSound', 'toggleVibration', 'clearProgress']);

  tapButton(game, 'clearProgress');
  assert.equal(game.confirmClear, true);
  assert.deepEqual(ids(game), ['confirmClear', 'cancelClear']);
  assert.deepEqual(game.completedLevels, [0, 1]);
  tapButton(game, 'cancelClear');
  assert.equal(game.confirmClear, false);
  assert.equal(game.screen, 'settings');
  assert.deepEqual(game.completedLevels, [0, 1]);
  assert.deepEqual(ids(game), ['backHome', 'toggleSound', 'toggleVibration', 'clearProgress']);

  tapButton(game, 'clearProgress');
  tapButton(game, 'confirmClear');
  assert.equal(game.screen, 'home');
  assert.equal(game.confirmClear, false);
  assert.deepEqual(game.completedLevels, []);
  assert.deepEqual(game.stars, {});
  assert.deepEqual(game.bestMoves, {});
  assert.equal(game.currentLevel, 0);
  assert.equal(game.inProgress, null);
  assert.equal(game.hasProgress, false);
  assert.equal(game.settings.sound, false);
  assert.equal(game.settings.vibration, false);
  assert.deepEqual(ids(game), ['startGame', 'openLevelSelect', 'openSettings']);

  const raw = storage.data[SAVE_KEY];
  assert.deepEqual(raw.completedLevels, []);
  assert.deepEqual(raw.stars, {});
  assert.equal(raw.currentLevel, 0);
  assert.equal(raw.settings.sound, false);
  assert.equal(raw.settings.vibration, false);

  // 清除后开始 → 第 1 关
  tapButton(game, 'startGame');
  assert.equal(game.currentLevel, 0);
  assert.equal(game.screen, 'game');
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, levels50[0].tubes);
});

test('真实渲染器 + v1 旧存档：迁移后可继续挑战', () => {
  const level = levels50[1];
  const initial = level.tubes.map((t) => t.slice());
  const move = solver.getLegalMoves(initial, level.capacity)[0];
  const after = solver.applyMove(initial, move.from, move.to, level.capacity);
  const storage = createMemoryStorage();
  storage.data['waterSortProgress_v1'] = {
    saveVersion: 1,
    currentLevel: 1,
    completedLevels: [0],
    bestMoves: { '0': levels50[0].par },
    inProgress: { level: 1, tubes: after, moves: 1, capacity: level.capacity },
    updatedAt: 100,
  };
  const { game } = createGame({ levels: levels50, storage, useRealRenderer: true });
  assert.equal(game.screen, 'home');
  assert.equal(game.hasProgress, true);
  assert.equal(game.stars['0'], 3);
  assert.equal(game.getResumeLevel(), 1);

  tapButton(game, 'startGame');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.moves, 1);
  assert.deepEqual(game.tubes, after);
  assert.equal(game.history.length, 0, 'v1 无撤销历史，迁移后从当前状态继续');
  assert.deepEqual(ids(game), ['pause', 'undo', 'reset', 'hint']);
});

test('真实渲染器：损坏存档仍能进入首页并开始游戏', () => {
  const storage = createMemoryStorage();
  storage.data[SAVE_KEY] = '{not-json';
  storage.data['waterSortProgress_v1'] = 'also-broken';
  const { game } = createGame({ levels: levels50, storage, useRealRenderer: true });
  assert.equal(game.screen, 'home');
  assert.equal(game.hasProgress, false);
  game.render();
  assert.deepEqual(ids(game), ['startGame', 'openLevelSelect', 'openSettings']);
  tapButton(game, 'startGame');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 0);
  assert.equal(game.moves, 0);
});

test('真实渲染器：320x568 / 375x667 / 414x896 下各页面按钮均在屏幕内', () => {
  const sizes = [
    { windowWidth: 320, windowHeight: 568, statusBarHeight: 20, safeBottom: 0, menuBottom: 60 },
    { windowWidth: 375, windowHeight: 667, statusBarHeight: 44, safeBottom: 0, menuBottom: 80 },
    { windowWidth: 414, windowHeight: 896, statusBarHeight: 44, safeBottom: 34, menuBottom: 80 },
  ];

  for (const size of sizes) {
    const label = size.windowWidth + 'x' + size.windowHeight;
    const storage = createMemoryStorage();
    storage.data[SAVE_KEY] = makeCompletedSave(1, 1);
    const { game, clock } = createGame({
      levels: levels50,
      storage,
      useRealRenderer: true,
      systemInfo: {
        windowWidth: size.windowWidth,
        windowHeight: size.windowHeight,
        screenWidth: size.windowWidth,
        screenHeight: size.windowHeight,
        pixelRatio: 2,
        statusBarHeight: size.statusBarHeight,
        safeArea: { bottom: size.windowHeight - size.safeBottom },
      },
      menuButtonRect: { top: 40, bottom: size.menuBottom, left: 0, right: 0 },
    });

    // 首页
    game.render();
    assert.equal(game.screen, 'home');
    assertButtonsInScreen(game, label + ' home');

    // 关卡选择（第 0 页）
    tapButton(game, 'openLevelSelect');
    assertButtonsInScreen(game, label + ' levelSelect');
    // 第 1 页（第 50 关）
    tapButton(game, 'levelNext');
    assert.equal(game.levelSelectPage, 1);
    assertButtonsInScreen(game, label + ' levelSelect p2');
    tapButton(game, 'backHome');

    // 游戏页
    tapButton(game, 'startGame');
    assert.equal(game.screen, 'game');
    assertButtonsInScreen(game, label + ' game');

    // 暂停页
    tapButton(game, 'pause');
    assert.equal(game.screen, 'pause');
    assertButtonsInScreen(game, label + ' pause');
    tapButton(game, 'resume');

    // 结算页（非最后一关）
    playSolutionAnimated(game, clock, levels50[game.currentLevel]);
    settleWin({ game, clock });
    assert.equal(game.screen, 'win');
    assert.deepEqual(ids(game), ['nextLevel', 'replay', 'home']);
    assertButtonsInScreen(game, label + ' win');

    // 设置页
    tapButton(game, 'home');
    tapButton(game, 'openSettings');
    assert.equal(game.screen, 'settings');
    assertButtonsInScreen(game, label + ' settings');
    tapButton(game, 'clearProgress');
    assert.deepEqual(ids(game), ['confirmClear', 'cancelClear']);
    assertButtonsInScreen(game, label + ' settings confirm');
    tapButton(game, 'cancelClear');
    tapButton(game, 'backHome');

    // 最后一关结算页（使用真实渲染器直接绘制最后一关状态）
    tapButton(game, 'startGame');
    // 此时加载的是已解锁的下一关；直接切换到最后一关并构造结算状态以检查布局
    game.currentLevel = 49;
    game.screen = 'win';
    game.gameWon = true;
    game.moves = levels50[49].par;
    game.lastResult = {
      level: 49,
      moves: levels50[49].par,
      par: levels50[49].par,
      stars: 3,
      bestMoves: levels50[49].par,
      bestStars: 3,
      isNewBest: true,
      firstClear: true,
      isLastLevel: true,
    };
    game.winAnimProgress = 1;
    game.completedLevels = [];
    for (let i = 0; i < 50; i++) game.completedLevels.push(i);
    game.stars = {};
    for (let i = 0; i < 50; i++) game.stars[String(i)] = 3;
    game.render();
    assert.equal(game.screen, 'win');
    assert.deepEqual(ids(game), ['home', 'replay', 'levelSelect']);
    assertButtonsInScreen(game, label + ' win last');
  }
});
