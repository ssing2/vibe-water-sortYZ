'use strict';

// =============================================================
// js/levels.js 数据质量测试（node:test + node:assert/strict，零依赖）
//
// 覆盖：50 关结构/颜色计数/调色板/初始未通关/唯一性/难度曲线/
//       par 与 solution 长度一致、solution 逐步合法且最终通关，
//       并对 par<=16 的关卡 + 高难关抽样重算 BFS 确认真实最短步数。
//       （全量 50 关 BFS 重算由 tools/validate-levels.js 负责。）
// =============================================================

const test = require('node:test');
const assert = require('node:assert/strict');
const LEVELS = require('../js/levels');
const solver = require('../js/solver');
const { LEVEL_PALETTE } = require('../js/config');
const generator = require('../tools/generate-levels');

const PALETTE = new Set(LEVEL_PALETTE);

// 难度分段契约（doc/architecture.md 第 2 节）
const SEGMENTS = [
  { name: '教学', from: 1, to: 5, colors: [2, 3], capacity: [4], emptyTubes: [1, 2], par: [3, 8] },
  { name: '入门', from: 6, to: 10, colors: [3, 4], capacity: [4], emptyTubes: [1, 2], par: [8, 13] },
  { name: '进阶', from: 11, to: 20, colors: [4], capacity: [4, 5], emptyTubes: [1, 2], par: [12, 20] },
  { name: '挑战', from: 21, to: 30, colors: [4, 5], capacity: [4, 5], emptyTubes: [1, 2], par: [16, 24] },
  { name: '高手', from: 31, to: 40, colors: [5], capacity: [4, 5], emptyTubes: [1, 2], par: [18, 28] },
  { name: '大师', from: 41, to: 50, colors: [5, 6], capacity: [4, 5], emptyTubes: [2], par: [22, 35] },
];

// 测试中重算 BFS 的范围：par<=16 的关卡全部重算 + 高难关固定抽样
const RECOMPUTE_ALL_MAX_PAR = 16;
const SAMPLE_HIGH_IDS = [20, 23, 28, 33, 37, 39, 42, 45, 48, 50];

function segmentFor(id) {
  for (const seg of SEGMENTS) {
    if (id >= seg.from && id <= seg.to) return seg;
  }
  return null;
}

// =============================================================
// 1. 结构与格式
// =============================================================

test('levels.js 导出 50 关数组，id 为 1..50 且按升序排列', () => {
  assert.ok(Array.isArray(LEVELS), 'js/levels.js 必须导出数组');
  assert.equal(LEVELS.length, 50);
  LEVELS.forEach((level, index) => {
    assert.ok(level && typeof level === 'object' && !Array.isArray(level), `第 ${index + 1} 项必须是对象`);
    assert.equal(level.id, index + 1, `id 应等于下标 + 1（下标 ${index}）`);
  });
});

test('每关字段完整且类型正确：id/colors/emptyTubes/capacity/par/tubes/solution', () => {
  for (const level of LEVELS) {
    const tag = `第 ${level.id} 关`;
    assert.ok(Number.isInteger(level.id) && level.id >= 1, `${tag}: id 非法`);
    assert.ok(Number.isInteger(level.colors) && level.colors >= 1, `${tag}: colors 非法`);
    assert.ok(Number.isInteger(level.emptyTubes) && level.emptyTubes >= 1, `${tag}: emptyTubes 非法`);
    assert.ok([4, 5, 6].includes(level.capacity), `${tag}: capacity 必须为 4/5/6，实际 ${level.capacity}`);
    assert.ok(Number.isInteger(level.par) && level.par >= 1, `${tag}: par 非法`);
    assert.ok(Array.isArray(level.tubes), `${tag}: tubes 必须是数组`);
    assert.ok(Array.isArray(level.solution), `${tag}: solution 必须是数组`);
    // 不允许多余的未知字段（数据格式严格按契约）
    const keys = Object.keys(level).sort();
    assert.deepEqual(keys, ['capacity', 'colors', 'emptyTubes', 'id', 'par', 'solution', 'tubes'], `${tag}: 字段集合不符`);
  }
});

test('每关杯数、容量、空杯数、颜色计数与调色板符合契约', () => {
  for (const level of LEVELS) {
    const tag = `第 ${level.id} 关`;
    const { colors, emptyTubes, capacity, tubes } = level;

    assert.equal(tubes.length, colors + emptyTubes, `${tag}: tubes.length 应等于 colors + emptyTubes`);
    assert.ok(tubes.length <= 8, `${tag}: 总杯数不得超过 8（实际 ${tubes.length}）`);

    const colorCounts = {};
    let emptyCount = 0;
    let totalCells = 0;

    for (let t = 0; t < tubes.length; t++) {
      const tube = tubes[t];
      assert.ok(Array.isArray(tube), `${tag}: tubes[${t}] 必须是数组`);
      if (tube.length === 0) {
        emptyCount++;
        continue;
      }
      assert.equal(tube.length, capacity, `${tag}: 非空杯 tubes[${t}] 应装满（${tube.length}/${capacity}）`);
      for (const cell of tube) {
        assert.equal(typeof cell, 'string', `${tag}: tubes[${t}] 颜色必须是字符串`);
        assert.ok(PALETTE.has(cell), `${tag}: 颜色 ${cell} 不在 config.LEVEL_PALETTE 中`);
        colorCounts[cell] = (colorCounts[cell] || 0) + 1;
        totalCells++;
      }
    }

    assert.equal(emptyCount, emptyTubes, `${tag}: 空杯数量应为 ${emptyTubes}，实际 ${emptyCount}`);
    assert.equal(Object.keys(colorCounts).length, colors, `${tag}: 颜色种类应为 ${colors}`);
    for (const [color, count] of Object.entries(colorCounts)) {
      assert.equal(count, capacity, `${tag}: 颜色 ${color} 应恰好出现 ${capacity} 次，实际 ${count}`);
    }
    assert.equal(totalCells, colors * capacity, `${tag}: 总水滴数应为 colors * capacity`);
  }
});

test('所有关卡初始状态均未通关（至少需要 1 步）', () => {
  for (const level of LEVELS) {
    assert.equal(solver.isSolved(level.tubes, level.capacity), false, `第 ${level.id} 关初始状态不应已通关`);
    assert.ok(level.par >= 1);
  }
});

test('50 关初始状态互不重复（stateKey 规范化去重）', () => {
  const seen = new Map();
  for (const level of LEVELS) {
    const key = solver.stateKey(level.tubes);
    assert.equal(seen.has(key), false, `第 ${level.id} 关与第 ${seen.get(key)} 关初始状态重复`);
    seen.set(key, level.id);
  }
  assert.equal(seen.size, 50);
});

// =============================================================
// 2. 难度曲线
// =============================================================

test('难度曲线：各分段颜色数/容量/空杯数/par 均落在契约区间内', () => {
  for (const seg of SEGMENTS) {
    const items = LEVELS.filter((lv) => lv.id >= seg.from && lv.id <= seg.to);
    assert.equal(items.length, seg.to - seg.from + 1, `分段「${seg.name}」关卡数不足`);
    for (const level of items) {
      const tag = `第 ${level.id} 关（${seg.name}）`;
      assert.ok(seg.colors.includes(level.colors), `${tag}: 颜色数 ${level.colors} 应 ∈ {${seg.colors.join(', ')}}`);
      assert.ok(seg.capacity.includes(level.capacity), `${tag}: 容量 ${level.capacity} 应 ∈ {${seg.capacity.join(', ')}}`);
      assert.ok(seg.emptyTubes.includes(level.emptyTubes), `${tag}: 空杯数 ${level.emptyTubes} 应 ∈ {${seg.emptyTubes.join(', ')}}`);
      assert.ok(
        level.par >= seg.par[0] && level.par <= seg.par[1],
        `${tag}: par ${level.par} 应 ∈ [${seg.par[0]}, ${seg.par[1]}]`
      );
    }
  }
});

test('难度曲线：par 随关卡单调非递减（段内及跨段均不回落）', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(
      LEVELS[i].par >= LEVELS[i - 1].par,
      `第 ${LEVELS[i].id} 关 par=${LEVELS[i].par} 不应低于第 ${LEVELS[i - 1].id} 关 par=${LEVELS[i - 1].par}`
    );
  }
  // 每个分段内确实覆盖了不止一个 par 值（难度有梯度，而非一段内全相同）
  for (const seg of SEGMENTS) {
    const pars = LEVELS.filter((lv) => lv.id >= seg.from && lv.id <= seg.to).map((lv) => lv.par);
    assert.ok(new Set(pars).size >= 2, `分段「${seg.name}」内 par 应有梯度，实际 ${pars.join(',')}`);
  }
});

test('生成器配置 LEVEL_PLAN 与 js/levels.js 数据一致（防止数据与生成器漂移）', () => {
  const plan = generator.LEVEL_PLAN;
  assert.ok(Array.isArray(plan));
  assert.equal(plan.length, 50);
  plan.forEach((p, i) => {
    const level = LEVELS[i];
    assert.equal(p.id, level.id);
    assert.equal(p.colors, level.colors);
    assert.equal(p.emptyTubes, level.emptyTubes);
    assert.equal(p.capacity, level.capacity);
    assert.equal(p.par, level.par, `第 ${level.id} 关 par 与生成计划不一致（请重新运行 npm run generate）`);
  });
});

// =============================================================
// 3. solution 校验（每关都做）
// =============================================================

test('每关 par 与 solution 长度一致；solution 逐步合法且最终通关', () => {
  for (const level of LEVELS) {
    const tag = `第 ${level.id} 关`;
    const { tubes, capacity, par, solution } = level;
    const tubeCount = tubes.length;

    assert.equal(solution.length, par, `${tag}: solution 长度应等于 par`);

    let state = solver.cloneState(tubes);
    for (let s = 0; s < solution.length; s++) {
      const step = solution[s];
      assert.ok(Array.isArray(step) && step.length === 2, `${tag}: solution[${s}] 必须是 [from, to]`);
      const [from, to] = step;
      assert.ok(Number.isInteger(from) && Number.isInteger(to), `${tag}: solution[${s}] 下标必须是整数`);
      assert.ok(from >= 0 && from < tubeCount, `${tag}: solution[${s}] from=${from} 越界`);
      assert.ok(to >= 0 && to < tubeCount, `${tag}: solution[${s}] to=${to} 越界`);
      assert.notEqual(from, to, `${tag}: solution[${s}] 不能倒给自己`);
      const count = solver.getPourCount(state, from, to, capacity);
      assert.ok(count > 0, `${tag}: solution[${s}] = [${from}, ${to}] 非法`);
      state = solver.applyMove(state, from, to, capacity);
    }
    assert.equal(solver.isSolved(state, capacity), true, `${tag}: solution 执行完毕后应通关`);
  }
});

test('solution 不含“已完成杯倒出 / 纯色杯倒空杯”这类无意义移动（BFS 剪枝一致性）', () => {
  for (const level of LEVELS) {
    const { tubes, capacity, solution } = level;
    let state = solver.cloneState(tubes);
    for (let s = 0; s < solution.length; s++) {
      const [from, to] = solution[s];
      const src = state[from];
      const dst = state[to];
      const pureSrc = src.every((c) => c === src[0]);
      assert.equal(
        dst.length === 0 && pureSrc,
        false,
        `第 ${level.id} 关 solution[${s}] 把纯色杯倒入空杯（BFS 应已剪枝）`
      );
      state = solver.applyMove(state, from, to, capacity);
    }
  }
});

// =============================================================
// 4. BFS 重算抽样：确认 par 是真实最短步数（不是估算/伪造）
// =============================================================

test('BFS 重算：par<=16 的关卡全部重算 + 高难关抽样，确认 par 为真实最短步数', () => {
  const targets = LEVELS.filter((lv) => lv.par <= RECOMPUTE_ALL_MAX_PAR || SAMPLE_HIGH_IDS.includes(lv.id));
  assert.ok(targets.length >= 25, `重算样本应足够多（实际 ${targets.length}）`);

  for (const level of targets) {
    const tag = `第 ${level.id} 关`;
    const result = solver.solve(level.tubes, level.capacity, { maxNodes: 3000000, maxTimeMs: 20000 });
    assert.equal(result.timeout, false, `${tag}: BFS 不应超时`);
    assert.equal(result.solvable, true, `${tag}: 应可解`);
    assert.equal(result.steps, level.par, `${tag}: par=${level.par} 与 BFS 最短步数 ${result.steps} 不一致`);
    assert.equal(result.moves.length, level.par, `${tag}: BFS 最短路径长度应等于 par`);
    // 生成的 solution 也应是合法最短解：长度 = par 已在上一个测试校验
    assert.equal(level.solution.length, result.steps, `${tag}: solution 长度应等于 BFS 最短步数`);
  }
});

test('高难关（41–50）的杯数/颜色/容量符合“6 色容量 5、2 空杯、8 杯 30 滴”的最终方案', () => {
  const high = LEVELS.filter((lv) => lv.id >= 41);
  assert.equal(high.length, 10);
  for (const level of high) {
    assert.equal(level.colors, 6);
    assert.equal(level.capacity, 5);
    assert.equal(level.emptyTubes, 2);
    assert.equal(level.tubes.length, 8);
    assert.equal(level.tubes.reduce((sum, t) => sum + t.length, 0), 30);
    assert.ok(level.par >= 23 && level.par <= 27, `第 ${level.id} 关 par=${level.par} 应在高难区间 23–27`);
  }
});
