'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const solver = require('../js/solver');
const { starsForMoves } = require('../js/rating');
const {
  SAVE_VERSION,
  SAVE_KEY,
  LEGACY_KEYS,
  defaultSave,
  normalizeSave,
  migrateSave,
  SaveManager,
} = require('../js/save');
const { createMemoryStorage, makeLevels } = require('./helpers/mock-wx');

const LEVELS = makeLevels(3);

function opts() {
  return { levels: LEVELS, levelCount: LEVELS.length };
}

function makeInProgress(levelIndex, moveCount) {
  const level = LEVELS[levelIndex];
  let tubes = level.tubes.map((t) => t.slice());
  const history = [];
  const moves = moveCount === undefined ? 1 : moveCount;
  for (let i = 0; i < moves; i++) {
    history.push({ tubes: tubes.map((t) => t.slice()), moves: i });
    const legal = solver.getLegalMoves(tubes, level.capacity);
    assert.ok(legal.length > 0, 'fixture should have legal moves');
    tubes = solver.applyMove(tubes, legal[0].from, legal[0].to, level.capacity);
  }
  return {
    level: levelIndex,
    tubes,
    moves,
    capacity: level.capacity,
    history,
  };
}

test('常量与 defaultSave 结构', () => {
  assert.equal(SAVE_VERSION, 2);
  assert.equal(SAVE_KEY, 'waterSortProgress_v2');
  assert.deepEqual(LEGACY_KEYS, ['waterSortProgress_v1']);
  const d = defaultSave();
  assert.deepEqual(d, {
    saveVersion: 2,
    currentLevel: 0,
    completedLevels: [],
    stars: {},
    bestMoves: {},
    settings: { sound: true, vibration: true },
    inProgress: null,
    updatedAt: 0,
  });
  // 每次返回新对象
  d.completedLevels.push(0);
  assert.deepEqual(defaultSave().completedLevels, []);
});

test('normalizeSave：无存档 / 空数据 / 损坏数据安全降级', () => {
  const cases = [null, undefined, '', '   ', '{bad json', 42, true, [], [1, 2], () => {}];
  for (const raw of cases) {
    const s = normalizeSave(raw, opts());
    assert.equal(s.saveVersion, 2);
    assert.equal(s.currentLevel, 0);
    assert.deepEqual(s.completedLevels, []);
    assert.deepEqual(s.stars, {});
    assert.deepEqual(s.bestMoves, {});
    assert.deepEqual(s.settings, { sound: true, vibration: true });
    assert.equal(s.inProgress, null);
  }
});

test('normalizeSave：JSON 字符串可解析', () => {
  const raw = JSON.stringify({
    saveVersion: 2,
    currentLevel: 1,
    completedLevels: [0],
    stars: { '0': 3 },
    bestMoves: { '0': 4 },
    settings: { sound: false, vibration: true },
    inProgress: null,
    updatedAt: 123,
  });
  const s = normalizeSave(raw, opts());
  assert.equal(s.currentLevel, 1);
  assert.deepEqual(s.completedLevels, [0]);
  assert.deepEqual(s.stars, { '0': 3 });
  assert.deepEqual(s.bestMoves, { '0': 4 });
  assert.equal(s.settings.sound, false);
  assert.equal(s.updatedAt, 123);
});

test('normalizeSave：currentLevel 越界 clamp', () => {
  assert.equal(normalizeSave({ currentLevel: 999 }, opts()).currentLevel, 2);
  assert.equal(normalizeSave({ currentLevel: -5 }, opts()).currentLevel, 0);
  assert.equal(normalizeSave({ currentLevel: 'x' }, opts()).currentLevel, 0);
  assert.equal(normalizeSave({ currentLevel: 1.7 }, opts()).currentLevel, 0);
});

test('normalizeSave：completedLevels 过滤越界/重复/非法项', () => {
  const s = normalizeSave({
    completedLevels: [0, 1, 1, 2, 99, -1, 'x', null, 1.5, '2', '0'],
  }, opts());
  assert.deepEqual(s.completedLevels, [0, 1, 2]);
});

test('normalizeSave：stars / bestMoves 只保留已完成关卡并推导缺失星级', () => {
  const par0 = LEVELS[0].par;
  const goodMoves = par0; // 三星
  const s = normalizeSave({
    completedLevels: [0, 1],
    stars: { '0': 3, '1': 9, '2': 2, x: 1, '3': 3, '4': 3 },
    bestMoves: { '0': goodMoves, '1': 0, '2': -1, '3': 5, x: 2, '4': 99 },
  }, opts());
  assert.deepEqual(s.completedLevels, [0, 1]);
  assert.deepEqual(s.bestMoves, { '0': goodMoves });
  // 关卡 1 的 stars=9 非法，bestMoves 也非法 → 默认 1 星
  assert.deepEqual(s.stars, { '0': 3, '1': 1 });
});

test('normalizeSave：已完成关卡缺 stars 时按 bestMoves + par 推导', () => {
  const par = LEVELS[1].par;
  const s = normalizeSave({
    completedLevels: [1],
    bestMoves: { '1': par + 1 },
    stars: {},
  }, opts());
  assert.equal(s.stars['1'], starsForMoves(par + 1, par));
  assert.equal(s.stars['1'], 2);

  const s2 = normalizeSave({
    completedLevels: [1],
    bestMoves: { '1': Math.ceil(par * 1.5) + 1 },
  }, opts());
  assert.equal(s2.stars['1'], 1);

  const s3 = normalizeSave({ completedLevels: [1] }, opts());
  assert.equal(s3.stars['1'], 1);
});

test('normalizeSave：settings 非法值回退默认', () => {
  assert.deepEqual(normalizeSave({ settings: { sound: false, vibration: 'x' } }, opts()).settings, {
    sound: false, vibration: true,
  });
  assert.deepEqual(normalizeSave({ settings: null }, opts()).settings, {
    sound: true, vibration: true,
  });
  assert.deepEqual(normalizeSave({ settings: { sound: 0, vibration: 1 } }, opts()).settings, {
    sound: true, vibration: true,
  });
});

test('v1 → v2 迁移：补 stars / settings / history', () => {
  const par0 = LEVELS[0].par;
  const inProgress = makeInProgress(1, 1);
  const legacy = {
    saveVersion: 1,
    currentLevel: 1,
    completedLevels: [0],
    bestMoves: { '0': par0 },
    inProgress: {
      level: 1,
      tubes: inProgress.tubes,
      moves: inProgress.moves,
      capacity: inProgress.capacity,
    },
    updatedAt: 555,
  };
  const s = normalizeSave(legacy, opts());
  assert.equal(s.saveVersion, 2);
  assert.equal(s.currentLevel, 1);
  assert.deepEqual(s.completedLevels, [0]);
  assert.equal(s.stars['0'], 3);
  assert.deepEqual(s.settings, { sound: true, vibration: true });
  assert.ok(s.inProgress);
  assert.equal(s.inProgress.level, 1);
  assert.equal(s.inProgress.moves, 1);
  assert.deepEqual(s.inProgress.history, []);
  assert.equal(s.updatedAt, 555);

  const m = migrateSave(legacy, opts());
  assert.deepEqual(m, s);
});

test('未知高版本存档：尽力兼容已知字段', () => {
  const s = normalizeSave({
    saveVersion: 99,
    currentLevel: 1,
    completedLevels: [0],
    stars: { '0': 2 },
    bestMoves: { '0': 9 },
    settings: { sound: false, vibration: false },
  }, opts());
  assert.equal(s.saveVersion, 2);
  assert.equal(s.currentLevel, 1);
  assert.deepEqual(s.completedLevels, [0]);
  assert.equal(s.stars['0'], 2);
  assert.equal(s.bestMoves['0'], 9);
  assert.equal(s.settings.sound, false);
});

test('inProgress：合法状态保留并同步 currentLevel', () => {
  const ip = makeInProgress(1, 1);
  const s = normalizeSave({ currentLevel: 0, inProgress: ip }, opts());
  assert.ok(s.inProgress);
  assert.equal(s.currentLevel, 1);
  assert.equal(s.inProgress.level, 1);
  assert.equal(s.inProgress.moves, 1);
  assert.equal(s.inProgress.capacity, LEVELS[1].capacity);
  assert.equal(s.inProgress.history.length, 1);
  assert.deepEqual(s.inProgress.tubes, ip.tubes);
});

test('inProgress：非法结构/越界/杯数/容量/颜色计数/步数/已通关 → 丢弃', () => {
  const base = makeInProgress(1, 1);

  // 非法 level
  assert.equal(normalizeSave({ inProgress: Object.assign({}, base, { level: 99 }) }, opts()).inProgress, null);
  assert.equal(normalizeSave({ inProgress: Object.assign({}, base, { level: -1 }) }, opts()).inProgress, null);

  // 杯数不符
  const fewerTubes = Object.assign({}, base, { tubes: base.tubes.slice(0, 3) });
  assert.equal(normalizeSave({ inProgress: fewerTubes }, opts()).inProgress, null);

  // 容量非法
  assert.equal(normalizeSave({ inProgress: Object.assign({}, base, { capacity: 3 }) }, opts()).inProgress, null);
  assert.equal(normalizeSave({ inProgress: Object.assign({}, base, { capacity: 9 }) }, opts()).inProgress, null);

  // 颜色计数不符（把一滴红色改成蓝色）
  const badTubes = base.tubes.map((t) => t.slice());
  let changed = false;
  for (let i = 0; i < badTubes.length && !changed; i++) {
    for (let j = 0; j < badTubes[i].length; j++) {
      if (badTubes[i][j] === '#FF4C4C') {
        badTubes[i][j] = '#4C84FF';
        changed = true;
        break;
      }
    }
  }
  assert.equal(normalizeSave({ inProgress: Object.assign({}, base, { tubes: badTubes }) }, opts()).inProgress, null);

  // 非法 moves
  assert.equal(normalizeSave({ inProgress: Object.assign({}, base, { moves: -1 }) }, opts()).inProgress, null);
  assert.equal(normalizeSave({ inProgress: Object.assign({}, base, { moves: 'x' }) }, opts()).inProgress, null);

  // 非法单元格
  const badCell = base.tubes.map((t) => t.slice());
  badCell[0][0] = 123;
  assert.equal(normalizeSave({ inProgress: Object.assign({}, base, { tubes: badCell }) }, opts()).inProgress, null);

  // 已通关状态不应恢复
  const level = LEVELS[0];
  const solved = [
    ['#FF4C4C', '#FF4C4C', '#FF4C4C', '#FF4C4C'],
    ['#4C84FF', '#4C84FF', '#4C84FF', '#4C84FF'],
    [], [],
  ];
  assert.equal(normalizeSave({ inProgress: { level: 0, tubes: solved, moves: 4, capacity: level.capacity } }, opts()).inProgress, null);
});

test('inProgress：非法 history 清空但保留 inProgress；超过 200 条截断', () => {
  const base = makeInProgress(1, 1);
  const withBadHistory = Object.assign({}, base, { history: [{ tubes: 'bad' }] });
  const s = normalizeSave({ inProgress: withBadHistory }, opts());
  assert.ok(s.inProgress);
  assert.deepEqual(s.inProgress.history, []);

  const snap = { tubes: LEVELS[1].tubes.map((t) => t.slice()), moves: 0 };
  const many = [];
  for (let i = 0; i < 205; i++) many.push(snap);
  const s2 = normalizeSave({ inProgress: Object.assign({}, base, { history: many }) }, opts());
  assert.ok(s2.inProgress);
  assert.equal(s2.inProgress.history.length, 200);
});

test('SaveManager：无存档 → 默认；save/load 往返；updatedAt 自动补', () => {
  const storage = createMemoryStorage();
  const sm = new SaveManager(storage, opts());
  assert.deepEqual(sm.load(), defaultSave());

  const payload = {
    currentLevel: 1,
    completedLevels: [0],
    stars: { '0': 3 },
    bestMoves: { '0': 4 },
    settings: { sound: false, vibration: true },
    inProgress: makeInProgress(1, 1),
  };
  assert.equal(sm.save(payload), true);
  const loaded = sm.load();
  assert.equal(loaded.saveVersion, 2);
  assert.equal(loaded.currentLevel, 1);
  assert.deepEqual(loaded.completedLevels, [0]);
  assert.ok(loaded.updatedAt > 0);
  assert.ok(loaded.inProgress);
  assert.equal(loaded.inProgress.level, 1);
});

test('SaveManager：save 前 normalize，非法数据不会原样落盘', () => {
  const storage = createMemoryStorage();
  const sm = new SaveManager(storage, opts());
  sm.save({
    currentLevel: 999,
    completedLevels: [0, 99, 'x'],
    stars: { '0': 3, '99': 3 },
    bestMoves: { '0': 5, '99': 5 },
  });
  const raw = storage.data[SAVE_KEY];
  assert.equal(raw.currentLevel, 2);
  assert.deepEqual(raw.completedLevels, [0]);
  assert.deepEqual(raw.stars, { '0': 3 });
  assert.deepEqual(raw.bestMoves, { '0': 5 });
});

test('SaveManager：当前 key 损坏时回退 legacy 并迁移', () => {
  const storage = createMemoryStorage();
  const ip = makeInProgress(1, 1);
  storage.data[SAVE_KEY] = '{broken';
  storage.data['waterSortProgress_v1'] = {
    saveVersion: 1,
    currentLevel: 0,
    completedLevels: [0],
    bestMoves: { '0': LEVELS[0].par },
    inProgress: { level: 1, tubes: ip.tubes, moves: 1, capacity: ip.capacity },
    updatedAt: 321,
  };
  const sm = new SaveManager(storage, opts());
  const loaded = sm.load();
  assert.equal(loaded.saveVersion, 2);
  assert.equal(loaded.currentLevel, 1);
  assert.deepEqual(loaded.completedLevels, [0]);
  assert.equal(loaded.stars['0'], 3);
  assert.ok(loaded.inProgress);
  assert.equal(loaded.inProgress.level, 1);
});

test('SaveManager：当前 key 优先于 legacy', () => {
  const storage = createMemoryStorage();
  storage.data[SAVE_KEY] = {
    saveVersion: 2,
    currentLevel: 2,
    completedLevels: [0, 1],
    stars: { '0': 3, '1': 2 },
    bestMoves: { '0': 3, '1': 7 },
    settings: { sound: true, vibration: false },
    inProgress: null,
    updatedAt: 10,
  };
  storage.data['waterSortProgress_v1'] = {
    saveVersion: 1,
    currentLevel: 0,
    completedLevels: [],
    bestMoves: {},
    inProgress: null,
    updatedAt: 1,
  };
  const sm = new SaveManager(storage, opts());
  const loaded = sm.load();
  assert.equal(loaded.currentLevel, 2);
  assert.deepEqual(loaded.completedLevels, [0, 1]);
  assert.equal(loaded.settings.vibration, false);
});

test('SaveManager：当前 key 为 JSON 字符串也能读取', () => {
  const storage = createMemoryStorage();
  storage.data[SAVE_KEY] = JSON.stringify({
    saveVersion: 2,
    currentLevel: 1,
    completedLevels: [0],
    stars: { '0': 3 },
    bestMoves: { '0': 4 },
    settings: { sound: true, vibration: true },
    inProgress: null,
    updatedAt: 7,
  });
  const sm = new SaveManager(storage, opts());
  const loaded = sm.load();
  assert.equal(loaded.currentLevel, 1);
  assert.deepEqual(loaded.completedLevels, [0]);
});

test('SaveManager：storage 读取抛异常 → 默认存档', () => {
  const storage = createMemoryStorage();
  storage.state.failGet = true;
  const sm = new SaveManager(storage, opts());
  assert.deepEqual(sm.load(), defaultSave());
});

test('SaveManager：storage 写入/删除抛异常 → 返回 false 不抛异常', () => {
  const storage = createMemoryStorage();
  const sm = new SaveManager(storage, opts());
  storage.state.failSet = true;
  assert.equal(sm.save({ currentLevel: 1 }), false);
  storage.state.failRemove = true;
  assert.equal(sm.clear(), false);
});

test('SaveManager：clear 删除当前与 legacy key', () => {
  const storage = createMemoryStorage();
  storage.data[SAVE_KEY] = { saveVersion: 2, currentLevel: 1 };
  storage.data['waterSortProgress_v1'] = { saveVersion: 1 };
  const sm = new SaveManager(storage, opts());
  assert.equal(sm.clear(), true);
  assert.equal(storage.data[SAVE_KEY], undefined);
  assert.equal(storage.data['waterSortProgress_v1'], undefined);
  assert.deepEqual(sm.load(), defaultSave());
});

test('SaveManager：新 key 中存 v1 数据也会迁移', () => {
  const storage = createMemoryStorage();
  storage.data[SAVE_KEY] = {
    saveVersion: 1,
    currentLevel: 1,
    completedLevels: [0],
    bestMoves: { '0': LEVELS[0].par + 100 },
    inProgress: null,
    updatedAt: 2,
  };
  const sm = new SaveManager(storage, opts());
  const loaded = sm.load();
  assert.equal(loaded.saveVersion, 2);
  assert.equal(loaded.stars['0'], 1);
  assert.equal(loaded.currentLevel, 1);
});

test('存档场景：中途退出 → 重新打开恢复瓶子与步数', () => {
  const storage = createMemoryStorage();
  const sm = new SaveManager(storage, opts());
  const ip = makeInProgress(1, 2);
  sm.save({ currentLevel: 1, inProgress: ip });
  // 模拟重新打开：新 manager 读取
  const sm2 = new SaveManager(storage, opts());
  const loaded = sm2.load();
  assert.ok(loaded.inProgress);
  assert.equal(loaded.inProgress.level, 1);
  assert.equal(loaded.inProgress.moves, 2);
  assert.deepEqual(loaded.inProgress.tubes, ip.tubes);
  assert.equal(loaded.inProgress.history.length, 2);
});

test('存档场景：完成关卡后退出 → 记录保留，inProgress 为空', () => {
  const storage = createMemoryStorage();
  const sm = new SaveManager(storage, opts());
  const par = LEVELS[0].par;
  sm.save({
    currentLevel: 0,
    completedLevels: [0],
    stars: { '0': 3 },
    bestMoves: { '0': par },
    inProgress: null,
  });
  const loaded = new SaveManager(storage, opts()).load();
  assert.deepEqual(loaded.completedLevels, [0]);
  assert.equal(loaded.stars['0'], 3);
  assert.equal(loaded.bestMoves['0'], par);
  assert.equal(loaded.inProgress, null);
});

test('存档场景：进入下一关后退出 → 恢复下一关初始状态', () => {
  const storage = createMemoryStorage();
  const sm = new SaveManager(storage, opts());
  const level = LEVELS[1];
  const ip = { level: 1, tubes: level.tubes.map((t) => t.slice()), moves: 0, capacity: level.capacity, history: [] };
  sm.save({ currentLevel: 1, completedLevels: [0], stars: { '0': 3 }, bestMoves: { '0': 4 }, inProgress: ip });
  const loaded = new SaveManager(storage, opts()).load();
  assert.equal(loaded.currentLevel, 1);
  assert.ok(loaded.inProgress);
  assert.deepEqual(loaded.inProgress.tubes, level.tubes);
  assert.equal(loaded.inProgress.moves, 0);
});

test('存档场景：重开关卡 / 撤销后退出 → 保存的是操作后的真实状态', () => {
  const storage = createMemoryStorage();
  const sm = new SaveManager(storage, opts());
  const level = LEVELS[1];
  const initial = { level: 1, tubes: level.tubes.map((t) => t.slice()), moves: 0, capacity: level.capacity, history: [] };
  sm.save({ currentLevel: 1, inProgress: initial });
  let loaded = new SaveManager(storage, opts()).load();
  assert.equal(loaded.inProgress.moves, 0);
  assert.deepEqual(loaded.inProgress.tubes, level.tubes);

  // 撤销后：回到初始状态、history 为空
  sm.save({ currentLevel: 1, inProgress: Object.assign({}, initial, { history: [] }) });
  loaded = new SaveManager(storage, opts()).load();
  assert.equal(loaded.inProgress.moves, 0);
  assert.deepEqual(loaded.inProgress.history, []);
});
