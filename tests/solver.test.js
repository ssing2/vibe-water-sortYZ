'use strict';

// =============================================================
// js/solver.js 单元测试（node:test + node:assert/strict，零依赖）
// 覆盖：基础纯函数、倒水规则、BFS 最短性（含无剪枝暴力对照）、
//       无解 / 超时 / 深度限制、validateLevel 各校验分支。
// =============================================================

const test = require('node:test');
const assert = require('node:assert/strict');
const solver = require('../js/solver');

const R = '#FF4C4C';
const B = '#4C84FF';
const G = '#4CDB8C';
const O = '#FF9F43';

// -------------------------------------------------------------
// 测试辅助
// -------------------------------------------------------------

/** 逐步执行 moves（元素可为 [from, to] 或 {from, to}），断言每步合法并返回终态 */
function play(tubes, capacity, moves) {
  let state = solver.cloneState(tubes);
  for (let i = 0; i < moves.length; i++) {
    const mv = moves[i];
    const from = Array.isArray(mv) ? mv[0] : mv.from;
    const to = Array.isArray(mv) ? mv[1] : mv.to;
    const count = solver.getPourCount(state, from, to, capacity);
    assert.ok(count > 0, `第 ${i} 步 [${from}, ${to}] 应当合法`);
    state = solver.applyMove(state, from, to, capacity);
  }
  return state;
}

/** 验证 solve 返回的 moves：每步 count 与当前状态一致、最终通关、长度等于 steps */
function assertMovesValid(tubes, capacity, result) {
  assert.equal(result.solvable, true);
  assert.equal(result.timeout, false);
  assert.equal(result.exhausted, false);
  assert.equal(result.moves.length, result.steps);
  let state = solver.cloneState(tubes);
  for (let i = 0; i < result.moves.length; i++) {
    const mv = result.moves[i];
    assert.equal(typeof mv.from, 'number');
    assert.equal(typeof mv.to, 'number');
    assert.equal(typeof mv.count, 'number');
    assert.equal(typeof mv.color, 'string');
    const count = solver.getPourCount(state, mv.from, mv.to, capacity);
    assert.equal(count, mv.count, `第 ${i} 步 count 应与当前状态一致`);
    assert.equal(mv.color, state[mv.from][state[mv.from].length - 1], `第 ${i} 步 color 应为源杯顶部颜色`);
    state = solver.applyMove(state, mv.from, mv.to, capacity);
  }
  assert.equal(solver.isSolved(state, capacity), true, 'moves 执行完毕后应通关');
}

/** 确定性 PRNG（与 tools/generate-levels.js 相同实现） */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COLORS = [R, B, G, O];

function randomTubes(colors, emptyTubes, capacity, seed) {
  const rng = mulberry32(seed);
  const cells = [];
  for (let c = 0; c < colors; c++) {
    for (let k = 0; k < capacity; k++) cells.push(COLORS[c]);
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = cells[i];
    cells[i] = cells[j];
    cells[j] = tmp;
  }
  const tubes = [];
  for (let i = 0; i < colors; i++) tubes.push(cells.slice(i * capacity, (i + 1) * capacity));
  for (let i = 0; i < emptyTubes; i++) tubes.push([]);
  return tubes;
}

/**
 * 无剪枝暴力 BFS：只用 getLegalMoves + applyMove + 规范化 stateKey 去重。
 * 作为“最短步数”的黄金对照（不应用任何安全剪枝）。
 * 返回最短步数；-1 表示无解；null 表示超出 maxVisited。
 */
function bruteSolve(tubes, capacity, maxVisited) {
  const limit = maxVisited || 300000;
  const start = solver.cloneState(tubes);
  if (solver.isSolved(start, capacity)) return 0;
  const visited = new Set([solver.stateKey(start)]);
  let frontier = [start];
  let depth = 0;
  while (frontier.length > 0) {
    depth++;
    const next = [];
    for (let f = 0; f < frontier.length; f++) {
      const state = frontier[f];
      const moves = solver.getLegalMoves(state, capacity);
      for (let m = 0; m < moves.length; m++) {
        const ns = solver.applyMove(state, moves[m].from, moves[m].to, capacity);
        const key = solver.stateKey(ns);
        if (visited.has(key)) continue;
        if (solver.isSolved(ns, capacity)) return depth;
        if (visited.size >= limit) return null;
        visited.add(key);
        next.push(ns);
      }
    }
    frontier = next;
  }
  return -1;
}

// 契约文档第 2 节示例的初态（手算最短 3 步）
const EXAMPLE_TUBES = [
  [R, R, R, B],
  [R, B, B, B],
  [],
  [],
];
const EXAMPLE_CAP = 4;

// 无解样例（3 色 1 空杯，容量 4；暴力 BFS 与剪枝 BFS 都穷尽确认无解）
const UNSOLVABLE_3C = [
  [R, G, G, B],
  [R, G, B, G],
  [B, R, B, R],
  [],
];
// 无解样例（2 色 1 空杯，容量 4）
const UNSOLVABLE_2C = [
  [B, R, R, B],
  [B, R, R, B],
  [],
];

// =============================================================
// 1. 基础纯函数
// =============================================================

test('cloneState 深拷贝两层数组，修改副本不影响原状态', () => {
  const original = [[R, B], [], [G]];
  const clone = solver.cloneState(original);
  assert.deepEqual(clone, original);
  assert.notEqual(clone, original);
  assert.notEqual(clone[0], original[0]);
  clone[0].push(G);
  clone[1].push(R);
  assert.deepEqual(original, [[R, B], [], [G]]);
});

test('stateKey 与杯子顺序无关（规范化排序），内容不同则键不同', () => {
  const a = [[R, B], [], [B, R]];
  const b = [[B, R], [R, B], []];
  const c = [[R, B], [B, R], []];
  assert.equal(solver.stateKey(a), solver.stateKey(b));
  assert.equal(solver.stateKey(a), solver.stateKey(c));
  assert.notEqual(solver.stateKey([[R, B], []]), solver.stateKey([[R], [B]]));
  assert.notEqual(solver.stateKey([[R, R], []]), solver.stateKey([[R], [R]]));
  // 空杯数量不同 → 键不同
  assert.notEqual(solver.stateKey([[], []]), solver.stateKey([[]]));
});

test('isSolved：满且纯色或空杯才算完成', () => {
  assert.equal(solver.isSolved([[R, R, R, R], [B, B, B, B], [], []], 4), true);
  assert.equal(solver.isSolved([[], []], 4), true);
  assert.equal(solver.isSolved([[R, R, R], []], 4), false, '未满的纯色杯不算完成');
  assert.equal(solver.isSolved([[R, R, R, B], [B, B, B, B], []], 4), false, '满杯混色不算完成');
  assert.equal(solver.isSolved([[R, R, R, R], [B, B, B], []], 4), false);
  assert.equal(solver.isSolved([[R, R, R, R]], 0), false, '非法容量');
  assert.equal(solver.isSolved(null, 4), false);
});

// =============================================================
// 2. 倒水规则：getPourCount / applyMove / getLegalMoves
// =============================================================

test('getPourCount：基本倒水、顶部连续同色、受目标剩余空间限制', () => {
  // 整杯同色 3 滴倒入空杯
  assert.equal(solver.getPourCount([[R, R, R], []], 0, 1, 4), 3);
  // 顶部连续 2 滴倒入空杯
  assert.equal(solver.getPourCount([[B, R, R], []], 0, 1, 4), 2);
  // 顶部 1 滴，倒入同色顶部的目标
  assert.equal(solver.getPourCount([[R, R, B], [B, B, B]], 0, 1, 4), 1);
  // 目标剩余空间不足 → 只倒满目标
  assert.equal(solver.getPourCount([[R, R, R, R], [R, R, R]], 0, 1, 4), 1);
  assert.equal(solver.getPourCount([[B, R, R], [R, R, R]], 0, 1, 4), 1);
  // 顶部连续 3 滴，目标剩余 2 空间
  assert.equal(solver.getPourCount([[B, R, R, R], [R, R]], 0, 1, 4), 2);
  // 纯色杯倒入空杯在规则层是合法的（搜索层才剪枝）
  assert.equal(solver.getPourCount([[R, R], []], 0, 1, 4), 2);
});

test('getPourCount：非法移动返回 0', () => {
  const tubes = [[R, R, B], [G, G, G], []];
  assert.equal(solver.getPourCount(tubes, 0, 0, 4), 0, '不能倒给自己');
  assert.equal(solver.getPourCount(tubes, 0, 1, 4), 0, '顶部颜色不同（B vs G）');
  assert.equal(solver.getPourCount(tubes, 1, 0, 4), 0, '顶部颜色不同（G vs B）');
  assert.equal(solver.getPourCount(tubes, 2, 0, 4), 0, '空杯不能倒出');
  assert.equal(solver.getPourCount(tubes, 0, 99, 4), 0, '目标越界');
  assert.equal(solver.getPourCount(tubes, -1, 2, 4), 0, '源越界');
  assert.equal(solver.getPourCount(tubes, 0, 1, 3), 0, '目标杯已满（T1 长度 3 = 容量 3）');
  assert.equal(solver.getPourCount(tubes, 0, 2, 0), 0, '非法容量');
  assert.equal(solver.getPourCount(tubes, 0.5, 2, 4), 0, '下标必须是整数');
  assert.equal(solver.getPourCount(null, 0, 1, 4), 0);
});

test('applyMove：纯函数，不修改入参；非法移动返回 null', () => {
  const tubes = [[R, R, B], [B, B, B, B], []];
  const snapshot = JSON.stringify(tubes);
  const next = solver.applyMove(tubes, 0, 2, 4);
  assert.deepEqual(next, [[R, R], [B, B, B, B], [B]]);
  assert.equal(JSON.stringify(tubes), snapshot, '入参不得被修改');
  assert.notEqual(next, tubes);
  assert.notEqual(next[0], tubes[0]);
  assert.notEqual(next[2], tubes[2]);

  // 一次倒多滴（目标空间充足）
  const next2 = solver.applyMove([[B, R, R, R], []], 0, 1, 4);
  assert.deepEqual(next2, [[B], [R, R, R]]);

  // 倒到目标满为止
  const next3 = solver.applyMove([[B, R, R, R], [R, R]], 0, 1, 4);
  assert.deepEqual(next3, [[B, R], [R, R, R, R]]);

  // 非法移动
  assert.equal(solver.applyMove(tubes, 0, 1, 4), null, '目标杯 T1 已满');
  assert.equal(solver.applyMove(tubes, 2, 0, 4), null, '空杯不能倒出');
  assert.equal(solver.applyMove(tubes, 0, 0, 4), null, '不能倒给自己');
  assert.equal(solver.applyMove(tubes, 0, 1, 1), null, '容量 1 时目标杯 T1 已满');
});

test('getLegalMoves：返回所有规则合法移动（含纯色杯倒空杯这类搜索剪枝移动）', () => {
  const tubes = [[R, R, B], [B, B, R], []];
  const moves = solver.getLegalMoves(tubes, 4);
  // 0→2（顶部 B 倒入空杯），1→2（顶部 R 倒入空杯）；0→1、1→0 顶部颜色不同；空杯不能倒出
  assert.deepEqual(moves, [
    { from: 0, to: 2, count: 1, color: B },
    { from: 1, to: 2, count: 1, color: R },
  ]);

  // 纯色杯倒空杯在规则层合法，因此 getLegalMoves 会列出（solve 内部才剪枝）
  const pure = [[R, R], []];
  assert.deepEqual(solver.getLegalMoves(pure, 4), [{ from: 0, to: 1, count: 2, color: R }]);
  // 空状态无合法移动
  assert.deepEqual(solver.getLegalMoves([[], []], 4), []);
  assert.deepEqual(solver.getLegalMoves(null, 4), []);
});

// =============================================================
// 3. BFS 最短解
// =============================================================

test('solve：契约示例初态的最短解为 3 步，moves 合法且通关', () => {
  const result = solver.solve(EXAMPLE_TUBES, EXAMPLE_CAP, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.solvable, true);
  assert.equal(result.steps, 3);
  assert.equal(result.moves.length, 3);
  assert.equal(result.exhausted, false);
  assert.equal(result.timeout, false);
  assert.ok(result.nodes > 0);
  assert.ok(result.visited >= result.nodes);
  assert.ok(result.elapsedMs >= 0);
  assertMovesValid(EXAMPLE_TUBES, EXAMPLE_CAP, result);
  // BFS 按 from/to 升序扩展，确定性输出以下最短解：
  // [0,2]（B→空杯）、[1,2]（B,B,B→B 杯）、[0,1]（R,R,R→R 杯）
  assert.deepEqual(
    result.moves.map((m) => [m.from, m.to]),
    [[0, 2], [1, 2], [0, 1]]
  );
  // 另一条同样 3 步的最短解（文档示例思路）也可行
  assert.equal(solver.isSolved(play(EXAMPLE_TUBES, EXAMPLE_CAP, [[1, 2], [0, 2], [1, 0]]), EXAMPLE_CAP), true);
});

test('solve：另一手算最短 3 步的 2 色 1 空杯关卡', () => {
  const tubes = [
    [R, R, B, B],
    [B, B, R, R],
    [],
  ];
  const result = solver.solve(tubes, 4);
  assert.equal(result.solvable, true);
  assert.equal(result.steps, 3);
  assertMovesValid(tubes, 4, result);
  // 2 步不可能完成（两个混色杯各需先移走顶部异色段，再合并），暴力 BFS 同样给出 3
  assert.equal(bruteSolve(tubes, 4), 3);
});

test('solve：初始状态已通关时返回 solvable=true, steps=0, moves=[]', () => {
  const solved = [[R, R, R, R], [B, B, B, B], [], []];
  const result = solver.solve(solved, 4);
  assert.equal(result.solvable, true);
  assert.equal(result.steps, 0);
  assert.deepEqual(result.moves, []);
  assert.equal(result.timeout, false);
  assert.equal(result.exhausted, false);
});

test('solve：结果与杯子排列顺序无关（stateKey 规范化去重）', () => {
  const permuted = [EXAMPLE_TUBES[2], EXAMPLE_TUBES[1], EXAMPLE_TUBES[3], EXAMPLE_TUBES[0]];
  const result = solver.solve(permuted, EXAMPLE_CAP);
  assert.equal(result.solvable, true);
  assert.equal(result.steps, 3);
  assertMovesValid(permuted, EXAMPLE_CAP, result);
});

test('solve：无解关卡返回 solvable=false, steps=-1, exhausted=true, timeout=false', () => {
  for (const tubes of [UNSOLVABLE_3C, UNSOLVABLE_2C]) {
    const result = solver.solve(tubes, 4, { maxNodes: 200000, maxTimeMs: 5000 });
    assert.equal(result.solvable, false);
    assert.equal(result.steps, -1);
    assert.deepEqual(result.moves, []);
    assert.equal(result.exhausted, true);
    assert.equal(result.timeout, false);
    assert.ok(result.visited > 0);
    assert.equal(bruteSolve(tubes, 4), -1, '暴力 BFS 也应确认无解');
  }
});

test('solve：maxNodes 超限返回 timeout=true，而不是假装无解', () => {
  const result = solver.solve(EXAMPLE_TUBES, EXAMPLE_CAP, { maxNodes: 2, maxTimeMs: 5000 });
  assert.equal(result.solvable, false);
  assert.equal(result.steps, -1);
  assert.deepEqual(result.moves, []);
  assert.equal(result.timeout, true);
  assert.equal(result.exhausted, false);
  assert.ok(result.visited <= 2);

  const zero = solver.solve(EXAMPLE_TUBES, EXAMPLE_CAP, { maxNodes: 0, maxTimeMs: 5000 });
  assert.equal(zero.timeout, true);
  assert.equal(zero.exhausted, false);
});

test('solve：maxTimeMs 超限返回 timeout=true', () => {
  const result = solver.solve(EXAMPLE_TUBES, EXAMPLE_CAP, { maxNodes: 500000, maxTimeMs: 0 });
  assert.equal(result.solvable, false);
  assert.equal(result.timeout, true);
  assert.equal(result.exhausted, false);
  assert.equal(result.steps, -1);
});

test('solve：maxDepth 截断视为 timeout；足够深度仍能找到最短解', () => {
  const tooShallow = solver.solve(EXAMPLE_TUBES, EXAMPLE_CAP, { maxDepth: 2, maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(tooShallow.solvable, false);
  assert.equal(tooShallow.timeout, true);
  assert.equal(tooShallow.exhausted, false);

  const exact = solver.solve(EXAMPLE_TUBES, EXAMPLE_CAP, { maxDepth: 3, maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(exact.solvable, true);
  assert.equal(exact.steps, 3);
  assert.equal(exact.timeout, false);
  assertMovesValid(EXAMPLE_TUBES, EXAMPLE_CAP, exact);

  // 无解关卡在无限深度下 exhausted；maxDepth 截断时不能断言无解
  const shallowUnsolvable = solver.solve(UNSOLVABLE_3C, 4, { maxDepth: 2, maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(shallowUnsolvable.solvable, false);
  assert.equal(shallowUnsolvable.timeout, true);
  assert.equal(shallowUnsolvable.exhausted, false);
});

test('solve：安全剪枝不破坏最短性（与无剪枝暴力 BFS 对照小状态）', () => {
  const configs = [
    { colors: 2, emptyTubes: 1, capacity: 3 },
    { colors: 2, emptyTubes: 2, capacity: 4 },
    { colors: 3, emptyTubes: 1, capacity: 3 },
    { colors: 3, emptyTubes: 1, capacity: 4 },
    { colors: 3, emptyTubes: 2, capacity: 4 },
  ];
  let compared = 0;
  let solvableCases = 0;
  for (const cfg of configs) {
    for (let s = 0; s < 25; s++) {
      const seed = 12345 + s * 7919 + cfg.colors * 31 + cfg.emptyTubes * 7 + cfg.capacity * 101;
      const tubes = randomTubes(cfg.colors, cfg.emptyTubes, cfg.capacity, seed);
      if (solver.isSolved(tubes, cfg.capacity)) continue;
      const brute = bruteSolve(tubes, cfg.capacity, 200000);
      if (brute === null) continue; // 暴力搜索超出保护上限则跳过
      const result = solver.solve(tubes, cfg.capacity, { maxNodes: 200000, maxTimeMs: 5000 });
      compared++;
      if (brute === -1) {
        assert.equal(result.solvable, false, `应无解: ${JSON.stringify(tubes)}`);
        assert.equal(result.exhausted, true, `应穷尽: ${JSON.stringify(tubes)}`);
        assert.equal(result.timeout, false);
      } else {
        solvableCases++;
        assert.equal(result.solvable, true, `应有解: ${JSON.stringify(tubes)}`);
        assert.equal(result.steps, brute, `最短步数应与暴力 BFS 一致: ${JSON.stringify(tubes)}`);
        assertMovesValid(tubes, cfg.capacity, result);
      }
    }
  }
  assert.ok(compared >= 80, `对照样本应足够多（实际 ${compared}）`);
  assert.ok(solvableCases >= 40, `应有足够多有解样本（实际 ${solvableCases}）`);
});

test('solve：对可解样例给出的 moves 逐步合法、count 正确、最终通关', () => {
  const cases = [
    { colors: 2, emptyTubes: 2, capacity: 4 },
    { colors: 3, emptyTubes: 2, capacity: 4 },
    { colors: 4, emptyTubes: 2, capacity: 4 },
    { colors: 4, emptyTubes: 2, capacity: 5 },
  ];
  for (const cfg of cases) {
    let found = 0;
    for (let s = 0; s < 40 && found < 3; s++) {
      const tubes = randomTubes(cfg.colors, cfg.emptyTubes, cfg.capacity, 777 + s * 104729 + cfg.colors * 17 + cfg.capacity * 131);
      if (solver.isSolved(tubes, cfg.capacity)) continue;
      const result = solver.solve(tubes, cfg.capacity, { maxNodes: 500000, maxTimeMs: 5000 });
      if (!result.solvable) continue;
      found++;
      assertMovesValid(tubes, cfg.capacity, result);
      // 再求解一次，结果确定
      const again = solver.solve(tubes, cfg.capacity, { maxNodes: 500000, maxTimeMs: 5000 });
      assert.equal(again.steps, result.steps);
      assert.deepEqual(again.moves, result.moves);
    }
    assert.ok(found >= 1, `配置 ${JSON.stringify(cfg)} 应至少找到一个可解样例`);
  }
});

// =============================================================
// 4. validateLevel
// =============================================================

function makeValidLevel() {
  return {
    id: 1,
    colors: 2,
    emptyTubes: 2,
    capacity: 4,
    par: 3,
    tubes: [
      [R, R, R, B],
      [R, B, B, B],
      [],
      [],
    ],
    solution: [
      [1, 2],
      [0, 2],
      [1, 0],
    ],
  };
}

test('validateLevel：合法关卡通过并返回完整 stats', () => {
  const level = makeValidLevel();
  const result = solver.validateLevel(level, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  const stats = result.stats;
  assert.equal(stats.solvable, true);
  assert.equal(stats.minSteps, 3);
  assert.equal(stats.par, 3);
  assert.equal(stats.parMatches, true);
  assert.equal(stats.tubeCount, 4);
  assert.equal(stats.totalCells, 8);
  assert.deepEqual(stats.colorCounts, { [R]: 4, [B]: 4 });
  assert.ok(stats.nodes > 0);
  assert.ok(stats.visited > 0);
  assert.equal(typeof stats.elapsedMs, 'number');
});

test('validateLevel：par 与 BFS 不一致时报错', () => {
  const level = makeValidLevel();
  level.par = 4;
  level.solution = [[1, 2], [0, 2], [1, 0], [0, 1]]; // 长度凑成 4，但最后一步非法
  const result = solver.validateLevel(level, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.ok, false);
  assert.equal(result.stats.parMatches, false);
  assert.ok(result.errors.some((e) => e.indexOf('par=4') !== -1 && e.indexOf('最短步数 3') !== -1), result.errors.join('\n'));
});

test('validateLevel：solution 长度不等于 par 时报错', () => {
  const level = makeValidLevel();
  level.solution = [[1, 2], [0, 2]];
  const result = solver.validateLevel(level, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.indexOf('solution 长度 2 与 par (3) 不一致') !== -1), result.errors.join('\n'));
});

test('validateLevel：solution 含非法移动时报错', () => {
  const level = makeValidLevel();
  level.solution = [[0, 2], [0, 2], [1, 0]]; // 第二步：T0 顶部变红，T2 顶部是蓝 → 非法
  const result = solver.validateLevel(level, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.indexOf('solution[1]') !== -1 && e.indexOf('非法') !== -1), result.errors.join('\n'));
});

test('validateLevel：solution 合法但最终未通关时报错', () => {
  const level = makeValidLevel();
  level.solution = [[0, 2], [1, 3], [0, 1]];
  const result = solver.validateLevel(level, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.indexOf('未通关') !== -1), result.errors.join('\n'));
});

test('validateLevel：初始状态已通关时报错', () => {
  const level = {
    id: 1,
    colors: 2,
    emptyTubes: 2,
    capacity: 4,
    par: 1,
    tubes: [[R, R, R, R], [B, B, B, B], [], []],
    solution: [[0, 2]],
  };
  const result = solver.validateLevel(level, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.indexOf('初始状态已通关') !== -1), result.errors.join('\n'));
});

test('validateLevel：颜色计数错误 / 颜色种类不符时报错', () => {
  const level = makeValidLevel();
  level.tubes = [[R, R, R, R], [R, B, B, B], [], []];
  level.solution = [];
  const result = solver.validateLevel(level, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.indexOf('每种颜色必须恰好出现') !== -1), result.errors.join('\n'));
  assert.ok(result.errors.some((e) => e.indexOf('异常颜色') !== -1), result.errors.join('\n'));

  const wrongColors = makeValidLevel();
  wrongColors.colors = 3;
  wrongColors.emptyTubes = 1;
  wrongColors.tubes = [[R, R, R, B], [R, B, B, B], []];
  wrongColors.solution = [];
  const r2 = solver.validateLevel(wrongColors, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(r2.ok, false);
  assert.ok(r2.errors.some((e) => e.indexOf('实际颜色种类 2 与 colors (3) 不一致') !== -1), r2.errors.join('\n'));
});

test('validateLevel：格式错误（非对象、字段缺失、杯数/容量/空杯非法）', () => {
  assert.equal(solver.validateLevel(null).ok, false);
  assert.equal(solver.validateLevel(undefined).ok, false);
  assert.equal(solver.validateLevel('level').ok, false);
  assert.equal(solver.validateLevel([]).ok, false);

  const noTubes = makeValidLevel();
  delete noTubes.tubes;
  assert.equal(solver.validateLevel(noTubes).ok, false);

  const badCell = makeValidLevel();
  badCell.tubes = [[R, R, R, 123], [R, B, B, B], [], []];
  const rCell = solver.validateLevel(badCell);
  assert.equal(rCell.ok, false);
  assert.ok(rCell.errors.some((e) => e.indexOf('非空颜色字符串') !== -1), rCell.errors.join('\n'));

  const badCapacity = makeValidLevel();
  badCapacity.capacity = 3;
  badCapacity.tubes = [[R, R, B], [R, B, B], [], []];
  badCapacity.solution = [];
  const rCap = solver.validateLevel(badCapacity);
  assert.equal(rCap.ok, false);
  assert.ok(rCap.errors.some((e) => e.indexOf('capacity 必须是 4/5/6') !== -1), rCap.errors.join('\n'));

  const tooManyTubes = makeValidLevel();
  tooManyTubes.colors = 7;
  tooManyTubes.emptyTubes = 2;
  tooManyTubes.tubes = [
    [R, R, R, R],
    [B, B, B, B],
    [G, G, G, G],
    [O, O, O, O],
    ['#A855F7', '#A855F7', '#A855F7', '#A855F7'],
    ['#22D3EE', '#22D3EE', '#22D3EE', '#22D3EE'],
    ['#F472B6', '#F472B6', '#F472B6', '#F472B6'],
    [],
    [],
  ];
  tooManyTubes.solution = [];
  const rTubes = solver.validateLevel(tooManyTubes);
  assert.equal(rTubes.ok, false);
  assert.ok(rTubes.errors.some((e) => e.indexOf('超过上限 8') !== -1), rTubes.errors.join('\n'));

  const badPar = makeValidLevel();
  badPar.par = 0;
  const rPar = solver.validateLevel(badPar);
  assert.equal(rPar.ok, false);
  assert.ok(rPar.errors.some((e) => e.indexOf('par 必须是正整数') !== -1), rPar.errors.join('\n'));

  const badEmpty = makeValidLevel();
  badEmpty.emptyTubes = 0;
  badEmpty.tubes = [[R, R, R, B], [R, B, B, B]];
  badEmpty.solution = [];
  const rEmpty = solver.validateLevel(badEmpty);
  assert.equal(rEmpty.ok, false);
  assert.ok(rEmpty.errors.some((e) => e.indexOf('emptyTubes 必须至少为 1') !== -1), rEmpty.errors.join('\n'));

  const badSolutionShape = makeValidLevel();
  badSolutionShape.solution = [[1, 2], [0], [1, 0]];
  const rSol = solver.validateLevel(badSolutionShape);
  assert.equal(rSol.ok, false);
  assert.ok(rSol.errors.some((e) => e.indexOf('solution[1]') !== -1), rSol.errors.join('\n'));
});

test('validateLevel：BFS 超限时明确报错而不是判无解', () => {
  const level = makeValidLevel();
  const result = solver.validateLevel(level, { maxNodes: 2, maxTimeMs: 5000 });
  assert.equal(result.ok, false);
  assert.equal(result.stats.solvable, false);
  assert.equal(result.stats.parMatches, false);
  assert.ok(result.errors.some((e) => e.indexOf('BFS 未在限制内完成') !== -1), result.errors.join('\n'));
  assert.ok(result.errors.every((e) => e.indexOf('关卡无解') === -1), '超限不得报成无解');
});

test('validateLevel：空杯数超过 2 只给 warning，不判失败', () => {
  const level = makeValidLevel();
  level.emptyTubes = 3;
  level.tubes = [[R, R, R, B], [R, B, B, B], [], [], []];
  const result = solver.validateLevel(level, { maxNodes: 100000, maxTimeMs: 5000 });
  assert.equal(result.ok, true, result.errors.join('\n'));
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 1);
  assert.ok(result.warnings[0].indexOf('空杯数 3') !== -1);
});

test('validateLevel：无解关卡报错（不超时）', () => {
  const level = {
    id: 1,
    colors: 3,
    emptyTubes: 1,
    capacity: 4,
    par: 1,
    tubes: UNSOLVABLE_3C,
    solution: [[0, 3]],
  };
  const result = solver.validateLevel(level, { maxNodes: 200000, maxTimeMs: 5000 });
  assert.equal(result.ok, false);
  assert.equal(result.stats.solvable, false);
  assert.ok(result.errors.some((e) => e.indexOf('关卡无解') !== -1), result.errors.join('\n'));
});
