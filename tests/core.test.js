'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const solver = require('../js/solver');
const {
  createGame,
  createMemoryStorage,
  createClock,
  createFeedbackSpy,
  createMockWx,
  createMockRenderer,
  makeLevels,
  tapButton,
  tapLevelButton,
  tapTube,
  playSolutionDirect,
  playSolutionAnimated,
} = require('./helpers/mock-wx');
const { SAVE_KEY } = require('../js/save');

function startFresh(options) {
  const ctx = createGame(options);
  ctx.game.render();
  tapButton(ctx.game, 'startGame');
  return ctx;
}

function completeCurrentLevelAnimated(ctx) {
  const level = ctx.levels[ctx.game.currentLevel];
  playSolutionAnimated(ctx.game, ctx.clock, level);
  return level;
}

function settleWin(ctx) {
  ctx.clock.advance(900);
  ctx.game.update();
  ctx.game.render();
}

test('初始化：首页状态、默认进度、按钮与安全区', () => {
  const { game, mock } = createGame();
  game.render();
  assert.equal(game.screen, 'home');
  assert.equal(game.currentLevel, 0);
  assert.equal(game.hasProgress, false);
  assert.equal(game.completedLevels.length, 0);
  assert.equal(game.moves, 0);
  assert.equal(game.gameWon, false);
  const ids = game.buttons.map((b) => b.id);
  assert.ok(ids.includes('startGame'));
  assert.ok(ids.includes('openLevelSelect'));
  assert.ok(ids.includes('openSettings'));
  // 安全区：statusBar 20 + 8 vs menu bottom 80 + 6 → 86
  assert.equal(game.safeTop, 86);
  assert.equal(game.safeBottom, 0);
  assert.ok(mock.storage.state.getCalls >= 1);
});

test('首页开始挑战：进入第 1 关并保存初始 inProgress', () => {
  const { game, mock, levels } = startFresh();
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 0);
  assert.deepEqual(game.tubes, levels[0].tubes);
  assert.equal(game.moves, 0);
  assert.equal(game.capacity, levels[0].capacity);
  assert.ok(game.inProgress);
  assert.equal(game.inProgress.level, 0);
  const raw = mock.storage.data[SAVE_KEY];
  assert.ok(raw);
  assert.equal(raw.inProgress.level, 0);
  assert.deepEqual(raw.inProgress.tubes, levels[0].tubes);
  assert.equal(raw.updatedAt, 1000000);
});

test('点击选中/取消选中，非法倒水保持选中并给出反馈', () => {
  const { game, clock, feedback } = startFresh();
  game.render();
  tapTube(game, 0);
  assert.equal(game.selectedTube, 0);
  assert.ok(feedback.calls.play.includes('select'));

  // 再次点击同一杯取消
  tapTube(game, 0);
  assert.equal(game.selectedTube, -1);

  // 重新选中 0 号杯，点击 1 号杯（顶部颜色不同，非法）
  tapTube(game, 0);
  tapTube(game, 1);
  assert.equal(game.selectedTube, 0, '非法操作后应保持源杯选中');
  assert.equal(game.moves, 0);
  assert.equal(game.history.length, 0);
  assert.ok(game.invalid);
  assert.equal(game.invalid.tube, 1);
  assert.ok(game.toast);
  assert.equal(game.toast.text, '不能倒在这里');
  assert.ok(feedback.calls.play.includes('error'));

  // 非法提示会随时间消失
  clock.advance(2000);
  game.update();
  assert.equal(game.invalid, null);
  assert.equal(game.toast, null);
});

test('合法倒水：动画期间锁定输入，结束后落水并保存', () => {
  const { game, clock, mock, feedback } = startFresh();
  game.render();
  const before = game.tubes.map((t) => t.slice());

  tapTube(game, 0);
  tapTube(game, 2); // 顶部 B 倒入空杯
  assert.equal(game.animating, true);
  assert.equal(game.pourAnim.active, true);
  assert.equal(game.moves, 1);
  assert.equal(game.history.length, 1);
  assert.equal(game.selectedTube, -1);
  // 动画中源杯已减少，目标杯尚未增加
  assert.equal(game.tubes[0].length, before[0].length - 1);
  assert.equal(game.tubes[2].length, 0);
  // 动画中保存被跳过（不能保存不完整状态）
  assert.equal(game.saveProgress(), false);

  // 动画期间输入被忽略
  const snapshotMoves = game.moves;
  const snapshotTubes = JSON.stringify(game.tubes);
  tapButton(game, 'undo');
  tapTube(game, 0);
  tapButton(game, 'pause');
  assert.equal(game.moves, snapshotMoves);
  assert.equal(JSON.stringify(game.tubes), snapshotTubes);
  assert.equal(game.screen, 'game');

  // 动画结束：目标杯落水、锁定解除、保存
  clock.advance(400);
  game.update();
  assert.equal(game.animating, false);
  assert.equal(game.pourAnim.active, false);
  assert.equal(game.tubes[2].length, 1);
  assert.equal(game.tubes[2][0], '#4C84FF');
  const raw = mock.storage.data[SAVE_KEY];
  assert.ok(raw.inProgress);
  assert.equal(raw.inProgress.moves, 1);
  assert.deepEqual(raw.inProgress.tubes, game.tubes);
  assert.ok(feedback.calls.play.includes('pour'));
});

test('动画结束幂等：重复调用不会重复加水', () => {
  const { game, clock } = startFresh();
  game.tryPourWithAnimation(0, 2);
  clock.advance(400);
  game.update();
  const after = game.tubes.map((t) => t.slice());
  game.finishPourAnimation();
  game.finishPourAnimation();
  assert.deepEqual(game.tubes, after);
  assert.equal(game.animating, false);
});

test('倒水规则：顶部同色、目标满、容量部分倒入', () => {
  const { game } = startFresh();
  // 直接构造规则场景（保持 total 颜色数一致即可）
  game.tubes = [
    ['#FF4C4C', '#FF4C4C'],
    ['#FF4C4C', '#FF4C4C'],
    ['#4C84FF', '#4C84FF', '#4C84FF', '#4C84FF'],
    [],
  ];
  game.moves = 0;
  game.history = [];
  game.capacity = 4;
  // 源杯 2 滴红倒入目标杯 2 滴红 → 倒 2 滴，目标满
  assert.equal(game.tryPour(0, 1), true);
  assert.deepEqual(game.tubes[0], []);
  assert.deepEqual(game.tubes[1], ['#FF4C4C', '#FF4C4C', '#FF4C4C', '#FF4C4C']);
  assert.equal(game.moves, 1);
  // 目标满后再倒非法
  game.tubes[0] = ['#4C84FF'];
  assert.equal(game.tryPour(0, 1), false);

  // 容量部分倒入：源杯 3 滴蓝，目标杯 3 滴蓝（cap 4），只能倒 1 滴
  game.tubes = [
    ['#4C84FF', '#4C84FF', '#4C84FF'],
    ['#4C84FF', '#4C84FF', '#4C84FF'],
    [],
  ];
  game.capacity = 4;
  game.history = [];
  game.moves = 0;
  game.gameWon = false;
  game.screen = 'game';
  assert.equal(game.tryPour(0, 1), true);
  assert.equal(game.tubes[0].length, 2);
  assert.equal(game.tubes[1].length, 4);
});

test('撤销：恢复瓶子与步数；无历史时提示；撤销后重新检查胜利条件', () => {
  const { game, clock, mock } = startFresh();
  game.render();
  tapTube(game, 0);
  tapTube(game, 2);
  clock.advance(400);
  game.update();
  const afterFirst = game.tubes.map((t) => t.slice());
  assert.equal(game.moves, 1);

  tapTube(game, 0);
  tapTube(game, 3);
  clock.advance(400);
  game.update();
  assert.equal(game.moves, 2);
  assert.equal(game.tubes[0].length, 0);
  assert.equal(game.tubes[3].length, 3);

  tapButton(game, 'undo');
  assert.equal(game.moves, 1);
  assert.deepEqual(game.tubes, afterFirst);
  assert.equal(game.history.length, 1);
  assert.equal(game.selectedTube, -1);
  assert.equal(game.hint, null);

  tapButton(game, 'undo');
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, game.LEVELS[0].tubes);
  assert.equal(game.history.length, 0);
  assert.equal(game.gameWon, false);

  tapButton(game, 'undo');
  assert.equal(game.moves, 0);
  assert.ok(game.toast);
  assert.equal(game.toast.text, '没有可撤销的步骤');
  assert.equal(mock.storage.data[SAVE_KEY].inProgress.moves, 0);
});

test('重玩：恢复初始状态与步数，保留历史最佳记录', () => {
  const { game, clock } = startFresh();
  const level = game.LEVELS[0];
  playSolutionDirect(game, level);
  assert.equal(game.screen, 'win');
  assert.equal(game.stars['0'], 3);

  // 从结算页重玩（等待入场动画完成后才响应点击）
  settleWin({ game, clock });
  tapButton(game, 'replay');
  assert.equal(game.screen, 'game');
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, level.tubes);
  assert.equal(game.history.length, 0);
  assert.equal(game.gameWon, false);
  assert.equal(game.lastResult, null);
  assert.equal(game.stars['0'], 3);
  assert.equal(game.bestMoves['0'], level.par);

  // 游戏中走一步后重玩
  tapTube(game, 0);
  tapTube(game, 2);
  clock.advance(400);
  game.update();
  assert.equal(game.moves, 1);
  tapButton(game, 'reset');
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, level.tubes);
  assert.equal(game.history.length, 0);
  assert.equal(game.stars['0'], 3);
});

test('通关：三星、记录、inProgress 清空、存档与结算状态', () => {
  const { game, clock, mock, feedback } = startFresh();
  const level = game.LEVELS[0];
  playSolutionAnimated(game, clock, level);

  assert.equal(game.screen, 'win');
  assert.equal(game.gameWon, true);
  assert.equal(game.moves, level.par);
  assert.equal(game.completedLevels.includes(0), true);
  assert.equal(game.stars['0'], 3);
  assert.equal(game.bestMoves['0'], level.par);
  assert.equal(game.inProgress, null);
  assert.ok(game.lastResult);
  assert.equal(game.lastResult.moves, level.par);
  assert.equal(game.lastResult.par, level.par);
  assert.equal(game.lastResult.stars, 3);
  assert.equal(game.lastResult.isNewBest, true);
  assert.equal(game.lastResult.firstClear, true);
  assert.equal(game.lastResult.isLastLevel, false);
  assert.ok(feedback.calls.play.includes('win'));

  const raw = mock.storage.data[SAVE_KEY];
  assert.deepEqual(raw.completedLevels, [0]);
  assert.equal(raw.stars['0'], 3);
  assert.equal(raw.bestMoves['0'], level.par);
  assert.equal(raw.inProgress, null);
});

test('结算入场动画期间忽略点击，动画完成后按钮才生效', () => {
  const { game, clock } = startFresh();
  const level = game.LEVELS[0];
  playSolutionDirect(game, level);
  assert.equal(game.screen, 'win');
  assert.equal(game.winAnimProgress, 0);
  const tubesAtWin = game.tubes.map((t) => t.slice());

  // 入场动画未完成：点击结算按钮应被忽略
  tapButton(game, 'replay');
  assert.equal(game.screen, 'win');
  assert.equal(game.moves, level.par);
  assert.deepEqual(game.tubes, tubesAtWin);

  // 动画完成后按钮生效
  settleWin({ game, clock });
  assert.equal(game.winAnimProgress, 1);
  tapButton(game, 'replay');
  assert.equal(game.screen, 'game');
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, level.tubes);
});

test('通关：更差成绩不覆盖历史最佳，二星/一星按真实步数', () => {
  const { game, clock } = startFresh();
  const level = game.LEVELS[0];
  const par = level.par;

  // 首次三星
  playSolutionDirect(game, level);
  assert.equal(game.stars['0'], 3);
  assert.equal(game.bestMoves['0'], par);
  assert.equal(game.lastResult.isNewBest, true);

  // 重玩：先浪费 2 步再求最优解
  settleWin({ game, clock });
  tapButton(game, 'replay');
  assert.equal(game.tryPour(0, 2), true); // B -> 空杯
  assert.equal(game.tryPour(2, 3), true); // B -> 另一空杯
  assert.equal(game.tryPour(3, 2), true); // B 倒回，状态回到上一步，白走 2 步
  const res = solver.solve(game.tubes, game.capacity);
  assert.equal(res.solvable, true);
  for (const m of res.moves) {
    assert.equal(game.tryPour(m.from, m.to), true);
  }
  assert.equal(game.screen, 'win');
  assert.ok(game.moves > par);
  assert.equal(game.bestMoves['0'], par, '更差成绩不得覆盖最佳步数');
  assert.equal(game.stars['0'], 3, '更差成绩不得覆盖最佳星级');
  assert.equal(game.lastResult.isNewBest, false);
  assert.equal(game.lastResult.stars, game.moves <= par ? 3 : (game.moves <= Math.ceil(par * 1.5) ? 2 : 1));

  // 再重玩：走一步后直接求最优解，构造二星/一星
  settleWin({ game, clock });
  tapButton(game, 'replay');
  // 走一步（可能仍在最优路径上），再用 BFS 收尾，总步数 = 1 + 剩余最短
  assert.equal(game.tryPour(0, 2), true);
  const res2 = solver.solve(game.tubes, game.capacity);
  for (const m of res2.moves) game.tryPour(m.from, m.to);
  assert.equal(game.screen, 'win');
  assert.equal(game.bestMoves['0'], par);
  assert.equal(game.stars['0'], 3);
  assert.equal(game.lastResult.isNewBest, false);
});

test('提示：不消耗步数、高亮首步、跟随提示时缓存推进、偏离后重新搜索', () => {
  const { game } = startFresh();
  const level = game.LEVELS[0];
  const beforeTubes = JSON.stringify(game.tubes);
  const beforeMoves = game.moves;

  const h = game.showHint();
  assert.ok(h);
  assert.equal(h.from, level.solution[0][0]);
  assert.equal(h.to, level.solution[0][1]);
  assert.deepEqual(game.hint, h);
  assert.equal(game.moves, beforeMoves);
  assert.equal(game.history.length, 0);
  assert.equal(JSON.stringify(game.tubes), beforeTubes);

  // 跟随提示执行一步
  assert.equal(game.tryPour(h.from, h.to), true);
  assert.equal(game.hint, null);
  assert.ok(game.hintCache);
  const h2 = game.showHint();
  assert.ok(h2);
  assert.equal(h2.from, level.solution[1][0]);
  assert.equal(h2.to, level.solution[1][1]);

  // 偏离提示路径：重开本关，清缓存后重新 BFS 找到合法首步
  game.render();
  tapButton(game, 'reset');
  const first = game.showHint();
  assert.ok(first);
  // 选择一个与提示不同的合法移动
  const legal = solver.getLegalMoves(game.tubes, game.capacity);
  const alt = legal.find((m) => !(m.from === first.from && m.to === first.to));
  assert.ok(alt, 'fixture 应存在替代合法移动');
  assert.equal(game.tryPour(alt.from, alt.to), true);
  assert.equal(game.hintCache, null);
  const h3 = game.showHint();
  assert.ok(h3);
  assert.ok(solver.getPourCount(game.tubes, h3.from, h3.to, game.capacity) > 0);
  assert.equal(game.hint, h3);

  // 提示不改变 tubes/moves/history
  const tubesNow = JSON.stringify(game.tubes);
  const movesNow = game.moves;
  const histNow = game.history.length;
  game.showHint();
  assert.equal(JSON.stringify(game.tubes), tubesNow);
  assert.equal(game.moves, movesNow);
  assert.equal(game.history.length, histNow);
});

test('提示：动画中返回 null；撤销/重玩清空提示与缓存', () => {
  const { game, clock } = startFresh();
  const h = game.showHint();
  assert.ok(h);
  assert.equal(game.tryPourWithAnimation(h.from, h.to), true);
  assert.equal(game.showHint(), null);
  clock.advance(400);
  game.update();
  assert.equal(game.hint, null);

  game.showHint();
  assert.ok(game.hintCache);
  game.undo();
  assert.equal(game.hint, null);
  assert.equal(game.hintCache, null);

  game.showHint();
  game.render();
  tapButton(game, 'reset');
  assert.equal(game.hint, null);
  assert.equal(game.hintCache, null);
});

test('关卡选择：未解锁不能进入、解锁后可进入、翻页与返回', () => {
  const levels = makeLevels(50);
  const { game, clock } = createGame({ levels });
  game.render();
  tapButton(game, 'openLevelSelect');
  assert.equal(game.screen, 'levelSelect');
  assert.equal(game.levelSelectPage, 0);
  assert.equal(game.getUnlockedCount(), 1);

  // 第 2 关锁定
  game.render();
  tapLevelButton(game, 1);
  assert.equal(game.screen, 'levelSelect');
  assert.ok(game.toast);
  assert.equal(game.toast.text, '先通过上一关才能解锁');

  // 第 1 关可进入
  game.render();
  tapLevelButton(game, 0);
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 0);

  // 翻页：先暂停返回首页，再从首页进入关卡选择
  game.render();
  tapButton(game, 'pause');
  tapButton(game, 'pauseHome');
  assert.equal(game.screen, 'home');
  game.render();
  tapButton(game, 'openLevelSelect');
  assert.equal(game.screen, 'levelSelect');
  game.render();
  tapButton(game, 'levelNext');
  assert.equal(game.levelSelectPage, 1);
  game.render();
  assert.ok(game.buttons.some((b) => b.id === 'level_25'));
  assert.ok(!game.buttons.some((b) => b.id === 'level_0'));
  tapButton(game, 'levelNext');
  assert.equal(game.levelSelectPage, 1, '最后一页不能再往后');
  tapButton(game, 'levelPrev');
  assert.equal(game.levelSelectPage, 0);
  tapButton(game, 'backHome');
  assert.equal(game.screen, 'home');

  // 通关第 1 关后第 2 关解锁
  game.render();
  tapButton(game, 'startGame');
  completeCurrentLevelAnimated({ game, clock, levels });
  assert.equal(game.completedLevels.includes(0), true);
  assert.equal(game.getUnlockedCount(), 2);
  settleWin({ game, clock });
  tapButton(game, 'home');
  assert.equal(game.screen, 'home');
  assert.equal(game.getResumeLevel(), 1);
  assert.equal(game.hasProgress, true);

  game.render();
  tapButton(game, 'openLevelSelect');
  game.render();
  tapLevelButton(game, 1);
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.moves, 0);
});

test('暂停：保留状态、恢复、重玩与返回首页继续', () => {
  const { game, clock, mock } = startFresh();
  game.render();
  tapTube(game, 0);
  tapTube(game, 2);
  clock.advance(400);
  game.update();
  const tubesAtPause = game.tubes.map((t) => t.slice());
  assert.equal(game.moves, 1);

  tapButton(game, 'pause');
  assert.equal(game.screen, 'pause');
  assert.deepEqual(game.tubes, tubesAtPause);
  assert.equal(game.moves, 1);
  assert.equal(mock.storage.data[SAVE_KEY].inProgress.moves, 1);

  tapButton(game, 'resume');
  assert.equal(game.screen, 'game');
  assert.deepEqual(game.tubes, tubesAtPause);
  assert.equal(game.moves, 1);

  // 暂停 → 返回首页 → 继续挑战恢复
  tapButton(game, 'pause');
  tapButton(game, 'pauseHome');
  assert.equal(game.screen, 'home');
  assert.equal(game.hasProgress, true);
  assert.equal(game.getResumeLevel(), 0);
  assert.equal(game.inProgress.moves, 1);
  game.render();
  tapButton(game, 'startGame');
  assert.equal(game.screen, 'game');
  assert.deepEqual(game.tubes, tubesAtPause);
  assert.equal(game.moves, 1);

  // 暂停 → 重玩本关
  tapButton(game, 'pause');
  tapButton(game, 'pauseReset');
  assert.equal(game.screen, 'game');
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, game.LEVELS[0].tubes);
  assert.equal(game.history.length, 0);
});

test('首页继续：通关后返回首页指向下一关，而不是跳回第一关', () => {
  const { game, clock, levels } = startFresh();
  completeCurrentLevelAnimated({ game, clock, levels });
  assert.equal(game.screen, 'win');
  settleWin({ game, clock });
  tapButton(game, 'home');
  assert.equal(game.screen, 'home');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.getResumeLevel(), 1);
  assert.equal(game.hasProgress, true);

  game.render();
  tapButton(game, 'startGame');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, levels[1].tubes);
});

test('最后一关：完整通关页、没有下一关按钮、绝不跳回第一关', () => {
  const levels = makeLevels(3);
  const { game, clock, mock } = createGame({ levels });
  // 先通关前两关，再进入最后一关（第 3 关）
  for (let i = 0; i < 2; i++) {
    game.loadLevel(i, false);
    playSolutionDirect(game, levels[i]);
    assert.equal(game.screen, 'win');
  }
  game.loadLevel(2, false);
  assert.equal(game.currentLevel, 2);
  const level = levels[2];
  playSolutionAnimated(game, clock, level);
  assert.equal(game.screen, 'win');
  assert.equal(game.lastResult.isLastLevel, true);
  assert.equal(game.gameWon, true);

  game.render();
  const ids = game.buttons.map((b) => b.id);
  assert.ok(ids.includes('home'));
  assert.ok(ids.includes('replay'));
  assert.ok(ids.includes('levelSelect'));
  assert.ok(!ids.includes('nextLevel'), '最后一关不得出现下一关按钮');

  // 即使直接调用内部 nextLevel 处理也不应跳到第 1 关
  game.handleTouch(0, 0); // 空白区域
  assert.equal(game.currentLevel, 2);
  assert.equal(game.screen, 'win');

  // 返回首页：继续指向最后一关（不是第 1 关）
  settleWin({ game, clock });
  tapButton(game, 'home');
  assert.equal(game.screen, 'home');
  assert.equal(game.currentLevel, 2);
  assert.equal(game.getResumeLevel(), 2);
  assert.equal(game.getAllCompleted(), true);

  game.render();
  tapButton(game, 'startGame');
  assert.equal(game.currentLevel, 2);
  assert.equal(game.screen, 'game');
  assert.equal(game.moves, 0);
  assert.deepEqual(game.tubes, levels[2].tubes);

  // 最后一关通关页的关卡选择入口
  game.loadLevel(2, false);
  playSolutionDirect(game, levels[2]);
  settleWin({ game, clock });
  tapButton(game, 'levelSelect');
  assert.equal(game.screen, 'levelSelect');
  assert.equal(game.levelSelectPage, 0);

  // 记录完整保留
  const raw = mock.storage.data[SAVE_KEY];
  assert.deepEqual(raw.completedLevels, [0, 1, 2]);
  assert.equal(raw.stars['2'], 3);
});

test('设置：音效/震动开关、清除进度二次确认、保留 settings', () => {
  const { game, clock, mock, feedback } = createGame();
  game.render();
  tapButton(game, 'openSettings');
  assert.equal(game.screen, 'settings');

  // 关闭音效
  game.render();
  tapButton(game, 'toggleSound');
  assert.equal(game.settings.sound, false);
  assert.equal(mock.storage.data[SAVE_KEY].settings.sound, false);

  // 关闭震动
  game.render();
  tapButton(game, 'toggleVibration');
  assert.equal(game.settings.vibration, false);
  assert.equal(mock.storage.data[SAVE_KEY].settings.vibration, false);

  // 重新开启
  game.render();
  tapButton(game, 'toggleSound');
  assert.equal(game.settings.sound, true);

  // 先制造一些进度
  game.render();
  tapButton(game, 'backHome');
  game.render();
  tapButton(game, 'startGame');
  playSolutionDirect(game, game.LEVELS[0]);
  settleWin({ game, clock });
  tapButton(game, 'home');
  assert.equal(game.hasProgress, true);

  game.render();
  tapButton(game, 'openSettings');
  game.render();
  tapButton(game, 'clearProgress');
  assert.equal(game.confirmClear, true);
  assert.equal(game.completedLevels.length, 1, '第一次点击只弹确认框');

  // 取消
  game.render();
  tapButton(game, 'cancelClear');
  assert.equal(game.confirmClear, false);
  assert.equal(game.completedLevels.length, 1);

  // 确认清除
  game.render();
  tapButton(game, 'clearProgress');
  game.render();
  tapButton(game, 'confirmClear');
  assert.equal(game.screen, 'home');
  assert.equal(game.confirmClear, false);
  assert.equal(game.completedLevels.length, 0);
  assert.deepEqual(game.stars, {});
  assert.deepEqual(game.bestMoves, {});
  assert.equal(game.currentLevel, 0);
  assert.equal(game.inProgress, null);
  assert.equal(game.hasProgress, false);
  assert.equal(game.settings.sound, true);
  assert.equal(game.settings.vibration, false, '清除进度保留设置');
  const raw = mock.storage.data[SAVE_KEY];
  assert.deepEqual(raw.completedLevels, []);
  assert.equal(raw.settings.vibration, false);
  assert.ok(game.toast);
  assert.equal(game.toast.text, '进度已清除');
  assert.ok(feedback.calls.play.includes('click'));
});

test('后台切换：动画中 hide 先完成倒水再保存，并自动暂停', () => {
  const { game, mock } = startFresh();
  game.render();
  tapTube(game, 0);
  tapTube(game, 2);
  assert.equal(game.animating, true);
  assert.equal(game.tubes[2].length, 0);

  mock.hide();
  assert.equal(game.animating, false);
  assert.equal(game.tubes[2].length, 1, 'hide 时应收尾动画，不能保存不完整状态');
  assert.equal(game.screen, 'pause');
  assert.equal(game.moves, 1);
  const raw = mock.storage.data[SAVE_KEY];
  assert.equal(raw.inProgress.moves, 1);
  assert.deepEqual(raw.inProgress.tubes, game.tubes);

  mock.show();
  assert.equal(game.screen, 'pause');
  // 恢复后可继续
  game.render();
  tapButton(game, 'resume');
  assert.equal(game.screen, 'game');
});

test('断点续玩：从存档恢复真实瓶子、步数与撤销历史', () => {
  const levels = makeLevels(3);
  const level = levels[1];
  const initial = level.tubes.map((t) => t.slice());
  const move1 = solver.getLegalMoves(initial, level.capacity)[0];
  const after1 = solver.applyMove(initial, move1.from, move1.to, level.capacity);
  const move2 = solver.getLegalMoves(after1, level.capacity)[0];
  const after2 = solver.applyMove(after1, move2.from, move2.to, level.capacity);

  const storage = createMemoryStorage();
  storage.data[SAVE_KEY] = {
    saveVersion: 2,
    currentLevel: 1,
    completedLevels: [0],
    stars: { '0': 3 },
    bestMoves: { '0': levels[0].par },
    settings: { sound: true, vibration: true },
    inProgress: {
      level: 1,
      tubes: after2,
      moves: 2,
      capacity: level.capacity,
      history: [
        { tubes: initial, moves: 0 },
        { tubes: after1, moves: 1 },
      ],
    },
    updatedAt: 12345,
  };

  const { game } = createGame({ levels, storage });
  assert.equal(game.screen, 'home');
  assert.equal(game.hasProgress, true);
  assert.equal(game.getResumeLevel(), 1);
  assert.equal(game.getUnlockedCount(), 2);

  game.render();
  tapButton(game, 'startGame');
  assert.equal(game.screen, 'game');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.moves, 2);
  assert.deepEqual(game.tubes, after2);
  assert.equal(game.history.length, 2);

  // 撤销恢复到 after1
  game.render();
  tapButton(game, 'undo');
  assert.equal(game.moves, 1);
  assert.deepEqual(game.tubes, after1);
  assert.equal(game.history.length, 1);

  // 存档同步
  assert.equal(storage.data[SAVE_KEY].inProgress.moves, 1);
  assert.deepEqual(storage.data[SAVE_KEY].inProgress.tubes, after1);
});

test('旧版 v1 存档：自动迁移并可继续挑战', () => {
  const levels = makeLevels(3);
  const level = levels[1];
  const initial = level.tubes.map((t) => t.slice());
  const move1 = solver.getLegalMoves(initial, level.capacity)[0];
  const after1 = solver.applyMove(initial, move1.from, move1.to, level.capacity);
  const storage = createMemoryStorage();
  storage.data['waterSortProgress_v1'] = {
    saveVersion: 1,
    currentLevel: 1,
    completedLevels: [0],
    bestMoves: { '0': levels[0].par },
    inProgress: { level: 1, tubes: after1, moves: 1, capacity: level.capacity },
    updatedAt: 100,
  };
  const { game } = createGame({ levels, storage });
  assert.equal(game.hasProgress, true);
  assert.equal(game.getResumeLevel(), 1);
  assert.equal(game.stars['0'], 3, '迁移后按 par 推导星级');
  assert.ok(game.inProgress);
  assert.equal(game.inProgress.level, 1);
  assert.deepEqual(game.inProgress.history, []);

  game.render();
  tapButton(game, 'startGame');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.moves, 1);
  assert.deepEqual(game.tubes, after1);
});

test('存档损坏/Storage 异常：游戏仍可启动和游玩', () => {
  const levels = makeLevels(3);

  // 损坏 JSON
  const storage1 = createMemoryStorage();
  storage1.data[SAVE_KEY] = '{broken json';
  storage1.data['waterSortProgress_v1'] = 'also broken';
  const ctx1 = createGame({ levels, storage: storage1 });
  assert.equal(ctx1.game.screen, 'home');
  assert.equal(ctx1.game.hasProgress, false);
  ctx1.game.render();
  tapButton(ctx1.game, 'startGame');
  assert.equal(ctx1.game.screen, 'game');

  // getStorageSync 抛异常
  const storage2 = createMemoryStorage();
  storage2.state.failGet = true;
  const ctx2 = createGame({ levels, storage: storage2 });
  assert.equal(ctx2.game.screen, 'home');
  assert.equal(ctx2.game.hasProgress, false);
  ctx2.game.render();
  tapButton(ctx2.game, 'startGame');
  assert.equal(ctx2.game.screen, 'game');

  // setStorageSync 抛异常：仍能游玩，只是不落盘
  const storage3 = createMemoryStorage();
  storage3.state.failSet = true;
  const ctx3 = createGame({ levels, storage: storage3 });
  ctx3.game.render();
  tapButton(ctx3.game, 'startGame');
  assert.equal(ctx3.game.screen, 'game');
  assert.equal(ctx3.game.tryPour(0, 2), true);
  assert.equal(ctx3.game.moves, 1);
  assert.equal(ctx3.game.saveProgress(), false);
});

test('安全区适配：刘海/胶囊/底部安全区', () => {
  const { game } = createGame({
    systemInfo: {
      windowWidth: 414,
      windowHeight: 896,
      screenWidth: 414,
      screenHeight: 896,
      pixelRatio: 3,
      statusBarHeight: 44,
      safeArea: { bottom: 862 },
    },
    menuButtonRect: { top: 48, bottom: 80, left: 300, right: 400 },
  });
  assert.equal(game.safeTop, 86);
  assert.equal(game.safeBottom, 34);
});

test('布局：1-8 杯在三种屏幕下均在杯子区域内且不重叠', () => {
  const sizes = [
    { windowWidth: 320, windowHeight: 568, statusBarHeight: 20, safeBottom: 0, menuBottom: 60 },
    { windowWidth: 375, windowHeight: 667, statusBarHeight: 44, safeBottom: 0, menuBottom: 80 },
    { windowWidth: 414, windowHeight: 896, statusBarHeight: 44, safeBottom: 34, menuBottom: 80 },
  ];
  for (const size of sizes) {
    for (let tubeCount = 1; tubeCount <= 8; tubeCount++) {
      const { game } = createGame({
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
      game.tubes = [];
      for (let i = 0; i < tubeCount; i++) game.tubes.push([]);
      game.capacity = 4;
      const layouts = game.getTubeLayout();
      assert.equal(layouts.length, tubeCount);
      const areaTop = game.safeTop + 72 + 10 + 36 + 18;
      const bottomBarY = game.canvasHeight - game.safeBottom - 14 - 58;
      const areaBottom = bottomBarY - 16;
      for (const l of layouts) {
        assert.ok(l.x >= 0 && l.x + l.width <= game.canvasWidth + 0.01, `x overflow size=${size.windowWidth} tubes=${tubeCount}`);
        assert.ok(l.y >= areaTop - 0.01, `top overflow size=${size.windowWidth} tubes=${tubeCount}`);
        assert.ok(l.y + l.height <= areaBottom + 0.01, `bottom overflow size=${size.windowWidth} tubes=${tubeCount}`);
        assert.ok(l.width > 10 && l.height > 20);
      }
      // 同一行不重叠
      const rows = {};
      for (const l of layouts) {
        const key = Math.round(l.y);
        if (!rows[key]) rows[key] = [];
        rows[key].push(l);
      }
      for (const key of Object.keys(rows)) {
        const row = rows[key].sort((a, b) => a.x - b.x);
        for (let i = 1; i < row.length; i++) {
          assert.ok(row[i].x >= row[i - 1].x + row[i - 1].width - 0.01, `row overlap tubes=${tubeCount}`);
        }
      }
      // 中心命中
      for (const l of layouts) {
        assert.equal(game.getTubeAtPosition(l.x + l.width / 2, l.y + l.height / 2), l.index);
      }
      assert.equal(game.getTubeAtPosition(-100, -100), -1);
    }
  }
});

test('事件只绑定一次；destroy 后触摸/循环不再执行', () => {
  const { game, mock } = createGame();
  assert.equal(mock.handlers.touchStart.length, 1);
  assert.equal(mock.handlers.hide.length, 1);
  assert.equal(mock.handlers.show.length, 1);
  // 手动再次 bindEvents 不会重复
  game.bindEvents();
  assert.equal(mock.handlers.touchStart.length, 1);
  game.destroy();
  const before = game.screen;
  mock.tap(30, 30);
  assert.equal(game.screen, before);
});
