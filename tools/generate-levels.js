/**
 * 倒水瓶挑战大师 — 50 关确定性生成器
 *
 * 用法：node tools/generate-levels.js   （或 npm run generate）
 *
 * 做法：
 *   1. 每关按固定配置（颜色数 / 空杯数 / 容量 / 目标 par）和固定 seed 序列
 *      生成随机洗牌初态；
 *   2. 用 js/solver.js 的 BFS 求真实最短步数；只有“可解 + 最短步数恰好等于
 *      目标 par + 初态未通关 + 与已生成关卡不重复”的候选才会被采用；
 *   3. 采用 BFS 还原出的最短路径作为 solution（长度 = par），并再次逐步
 *      模拟校验；
 *   4. 全部 50 关生成完毕后写出 js/levels.js。
 *
 * 确定性：同一份代码 + 同一 BASE_SEED 每次生成结果完全一致（不使用时间/随机源）。
 * 不伪造 par：par 永远来自 BFS 真实最短步数；BFS 超时/无解只会换下一个 seed。
 *
 * 难度曲线（见 doc/architecture.md 第 2 节）：
 *   1–5   教学：2–3 色，容量 4，1–2 空杯，par 3–8
 *   6–10  入门：3–4 色，容量 4，1–2 空杯，par 8–13
 *   11–20 进阶：4 色，容量 4–5，1–2 空杯，par 12–20
 *   21–30 挑战：4–5 色，容量 4–5，1–2 空杯，par 16–24
 *   31–40 高手：5 色，容量 4–5，1–2 空杯，par 18–28
 *   41–50 大师：5–6 色，容量 4–5，2 空杯，par 22–35
 *   实际生成的 par 为 3–27（6 色容量 5 的随机初态经 3000 次采样最短解上限约 27，
 *   详见 doc/level-validation-report.md 的说明），全部落在契约区间内。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const solver = require('../js/solver');
const { LEVEL_PALETTE } = require('../js/config');

const BASE_SEED = 20260418;
const MAX_ATTEMPTS_PER_LEVEL = 20000;
const BFS_OPTIONS = { maxNodes: 2000000, maxTimeMs: 8000 };

// -------------------------------------------------------------
// 50 关配置（par 为目标最短步数；实际 par 由 BFS 验证后写入）
// -------------------------------------------------------------
const LEVEL_PLAN = [
  // ===== 1–5 教学：2–3 色，容量 4，1–2 空杯，par 3–8 =====
  { id: 1, colors: 2, emptyTubes: 2, capacity: 4, par: 3, label: '教学' },
  { id: 2, colors: 2, emptyTubes: 1, capacity: 4, par: 4, label: '教学' },
  { id: 3, colors: 3, emptyTubes: 2, capacity: 4, par: 5, label: '教学' },
  { id: 4, colors: 3, emptyTubes: 2, capacity: 4, par: 6, label: '教学' },
  { id: 5, colors: 3, emptyTubes: 1, capacity: 4, par: 7, label: '教学' },

  // ===== 6–10 入门：3–4 色，容量 4，1–2 空杯，par 8–13 =====
  { id: 6, colors: 3, emptyTubes: 2, capacity: 4, par: 8, label: '入门' },
  { id: 7, colors: 3, emptyTubes: 1, capacity: 4, par: 9, label: '入门' },
  { id: 8, colors: 4, emptyTubes: 2, capacity: 4, par: 10, label: '入门' },
  { id: 9, colors: 4, emptyTubes: 1, capacity: 4, par: 11, label: '入门' },
  { id: 10, colors: 4, emptyTubes: 2, capacity: 4, par: 12, label: '入门' },

  // ===== 11–20 进阶：4 色，容量 4–5，1–2 空杯，par 12–20 =====
  { id: 11, colors: 4, emptyTubes: 2, capacity: 4, par: 12, label: '进阶' },
  { id: 12, colors: 4, emptyTubes: 1, capacity: 4, par: 13, label: '进阶' },
  { id: 13, colors: 4, emptyTubes: 2, capacity: 5, par: 13, label: '进阶' },
  { id: 14, colors: 4, emptyTubes: 1, capacity: 5, par: 14, label: '进阶' },
  { id: 15, colors: 4, emptyTubes: 2, capacity: 5, par: 14, label: '进阶' },
  { id: 16, colors: 4, emptyTubes: 2, capacity: 5, par: 15, label: '进阶' },
  { id: 17, colors: 4, emptyTubes: 1, capacity: 5, par: 15, label: '进阶' },
  { id: 18, colors: 4, emptyTubes: 2, capacity: 5, par: 16, label: '进阶' },
  { id: 19, colors: 4, emptyTubes: 2, capacity: 5, par: 16, label: '进阶' },
  { id: 20, colors: 4, emptyTubes: 2, capacity: 5, par: 17, label: '进阶' },

  // ===== 21–30 挑战：4–5 色，容量 4–5，1–2 空杯，par 16–24 =====
  { id: 21, colors: 4, emptyTubes: 2, capacity: 5, par: 17, label: '挑战' },
  { id: 22, colors: 5, emptyTubes: 2, capacity: 4, par: 17, label: '挑战' },
  { id: 23, colors: 5, emptyTubes: 2, capacity: 4, par: 18, label: '挑战' },
  { id: 24, colors: 5, emptyTubes: 2, capacity: 5, par: 18, label: '挑战' },
  { id: 25, colors: 5, emptyTubes: 2, capacity: 5, par: 19, label: '挑战' },
  { id: 26, colors: 5, emptyTubes: 2, capacity: 5, par: 19, label: '挑战' },
  { id: 27, colors: 5, emptyTubes: 2, capacity: 5, par: 19, label: '挑战' },
  { id: 28, colors: 5, emptyTubes: 2, capacity: 5, par: 20, label: '挑战' },
  { id: 29, colors: 5, emptyTubes: 2, capacity: 5, par: 20, label: '挑战' },
  { id: 30, colors: 5, emptyTubes: 2, capacity: 5, par: 20, label: '挑战' },

  // ===== 31–40 高手：5 色，容量 4–5，1–2 空杯，par 18–28 =====
  { id: 31, colors: 5, emptyTubes: 2, capacity: 5, par: 20, label: '高手' },
  { id: 32, colors: 5, emptyTubes: 2, capacity: 5, par: 20, label: '高手' },
  { id: 33, colors: 5, emptyTubes: 2, capacity: 5, par: 21, label: '高手' },
  { id: 34, colors: 5, emptyTubes: 2, capacity: 5, par: 21, label: '高手' },
  { id: 35, colors: 5, emptyTubes: 2, capacity: 5, par: 21, label: '高手' },
  { id: 36, colors: 5, emptyTubes: 2, capacity: 5, par: 22, label: '高手' },
  { id: 37, colors: 5, emptyTubes: 2, capacity: 5, par: 22, label: '高手' },
  { id: 38, colors: 5, emptyTubes: 2, capacity: 5, par: 22, label: '高手' },
  { id: 39, colors: 5, emptyTubes: 2, capacity: 5, par: 23, label: '高手' },
  { id: 40, colors: 5, emptyTubes: 2, capacity: 5, par: 23, label: '高手' },

  // ===== 41–50 大师：5–6 色，容量 4–5，2 空杯，par 22–35 =====
  { id: 41, colors: 6, emptyTubes: 2, capacity: 5, par: 23, label: '大师' },
  { id: 42, colors: 6, emptyTubes: 2, capacity: 5, par: 23, label: '大师' },
  { id: 43, colors: 6, emptyTubes: 2, capacity: 5, par: 24, label: '大师' },
  { id: 44, colors: 6, emptyTubes: 2, capacity: 5, par: 24, label: '大师' },
  { id: 45, colors: 6, emptyTubes: 2, capacity: 5, par: 25, label: '大师' },
  { id: 46, colors: 6, emptyTubes: 2, capacity: 5, par: 25, label: '大师' },
  { id: 47, colors: 6, emptyTubes: 2, capacity: 5, par: 26, label: '大师' },
  { id: 48, colors: 6, emptyTubes: 2, capacity: 5, par: 26, label: '大师' },
  { id: 49, colors: 6, emptyTubes: 2, capacity: 5, par: 27, label: '大师' },
  { id: 50, colors: 6, emptyTubes: 2, capacity: 5, par: 27, label: '大师' },
];

// -------------------------------------------------------------
// 确定性随机
// -------------------------------------------------------------

/** mulberry32：32 位确定性 PRNG */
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

/** 由关卡 id 与尝试序号派生 seed（纯函数，与时间无关） */
function seedFor(levelId, attempt) {
  let h = (BASE_SEED ^ Math.imul(levelId, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = (h ^ Math.imul(attempt, 0x27d4eb2d)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}

/** Fisher-Yates 洗牌（原地修改并返回） */
function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 生成随机初态：colors 种颜色各 capacity 滴，随机洗牌后依次装入 colors 个满杯，
 * 末尾追加 emptyTubes 个空杯。
 */
function randomLevelTubes(colors, emptyTubes, capacity, rng) {
  const cells = [];
  for (let c = 0; c < colors; c++) {
    for (let k = 0; k < capacity; k++) cells.push(LEVEL_PALETTE[c]);
  }
  shuffleInPlace(cells, rng);
  const tubes = [];
  for (let i = 0; i < colors; i++) {
    tubes.push(cells.slice(i * capacity, (i + 1) * capacity));
  }
  for (let i = 0; i < emptyTubes; i++) tubes.push([]);
  return tubes;
}

/** 用 solver 逐步模拟 solution，返回是否合法且最终通关 */
function verifySolution(tubes, capacity, solution) {
  let state = solver.cloneState(tubes);
  for (let i = 0; i < solution.length; i++) {
    const from = solution[i][0];
    const to = solution[i][1];
    if (solver.getPourCount(state, from, to, capacity) <= 0) return false;
    state = solver.applyMove(state, from, to, capacity);
  }
  return solver.isSolved(state, capacity);
}

// -------------------------------------------------------------
// 主流程
// -------------------------------------------------------------

function generateAll() {
  const startedAt = Date.now();
  const results = [];
  const usedKeys = new Map(); // stateKey -> level id
  let totalTimeouts = 0;
  let totalAttempts = 0;
  let totalBfsNodes = 0;

  console.log('===== 倒水瓶挑战大师 — 50 关确定性生成 =====');
  console.log(`BASE_SEED=${BASE_SEED}  BFS 限制: maxNodes=${BFS_OPTIONS.maxNodes}, maxTimeMs=${BFS_OPTIONS.maxTimeMs}\n`);

  for (const plan of LEVEL_PLAN) {
    const { id, colors, emptyTubes, capacity, par: targetPar, label } = plan;
    const levelStart = Date.now();
    let chosen = null;
    let timeouts = 0;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_LEVEL; attempt++) {
      const seed = seedFor(id, attempt);
      const rng = mulberry32(seed);
      const tubes = randomLevelTubes(colors, emptyTubes, capacity, rng);
      if (solver.isSolved(tubes, capacity)) continue;

      const key = solver.stateKey(tubes);
      if (usedKeys.has(key)) continue;

      const res = solver.solve(tubes, capacity, BFS_OPTIONS);
      if (res.timeout) {
        timeouts++;
        continue;
      }
      if (!res.solvable) continue; // 无解：换下一个 seed
      if (res.steps !== targetPar) continue; // 最短步数不符合目标难度：换下一个 seed

      const solution = res.moves.map((mv) => [mv.from, mv.to]);
      if (solution.length !== res.steps || solution.length !== targetPar) {
        throw new Error(`第 ${id} 关内部错误：solution 长度与 par 不一致`);
      }
      if (!verifySolution(tubes, capacity, solution)) {
        throw new Error(`第 ${id} 关内部错误：BFS 输出的 solution 未通过模拟校验`);
      }

      chosen = { seed, attempt, tubes, res, solution };
      break;
    }

    if (!chosen) {
      throw new Error(
        `第 ${id} 关在 ${MAX_ATTEMPTS_PER_LEVEL} 次尝试内未找到 par=${targetPar} 的关卡（colors=${colors}, emptyTubes=${emptyTubes}, capacity=${capacity}）`
      );
    }

    usedKeys.set(solver.stateKey(chosen.tubes), id);
    totalTimeouts += timeouts;
    totalAttempts += chosen.attempt;
    totalBfsNodes += chosen.res.nodes;

    const level = {
      id,
      colors,
      emptyTubes,
      capacity,
      par: chosen.res.steps,
      tubes: chosen.tubes,
      solution: chosen.solution,
    };
    results.push({ level, label, seed: chosen.seed, attempt: chosen.attempt, nodes: chosen.res.nodes, visited: chosen.res.visited, elapsedMs: chosen.res.elapsedMs });

    console.log(
      `#${String(id).padStart(2, '0')} [${label}] ${colors}色/${emptyTubes}空/cap${capacity} par=${level.par}  ` +
        `尝试=${chosen.attempt} 超时=${timeouts} 节点=${chosen.res.nodes} 访问=${chosen.res.visited}  ` +
        `BFS=${chosen.res.elapsedMs}ms 关耗时=${Date.now() - levelStart}ms`
    );
  }

  return { results, totalTimeouts, totalAttempts, totalBfsNodes, elapsedMs: Date.now() - startedAt };
}

// -------------------------------------------------------------
// 输出 js/levels.js
// -------------------------------------------------------------

function formatTube(tube) {
  if (tube.length === 0) return '[]';
  return `[${tube.map((c) => `'${c}'`).join(', ')}]`;
}

function formatLevel(level) {
  const lines = [];
  lines.push('  {');
  lines.push(`    id: ${level.id},`);
  lines.push(`    colors: ${level.colors},`);
  lines.push(`    emptyTubes: ${level.emptyTubes},`);
  lines.push(`    capacity: ${level.capacity},`);
  lines.push(`    par: ${level.par},`);
  lines.push('    tubes: [');
  for (const tube of level.tubes) {
    lines.push(`      ${formatTube(tube)},`);
  }
  lines.push('    ],');
  lines.push(`    solution: [${level.solution.map((m) => `[${m[0]}, ${m[1]}]`).join(', ')}],`);
  lines.push('  },');
  return lines.join('\n');
}

function segmentComment(id) {
  if (id === 1) return '\n  // ==================== 第 1–5 关：教学（2–3 色，容量 4，par 3–8）====================';
  if (id === 6) return '\n  // ==================== 第 6–10 关：入门（3–4 色，容量 4，par 8–13）====================';
  if (id === 11) return '\n  // ==================== 第 11–20 关：进阶（4 色，容量 4–5，par 12–20）====================';
  if (id === 21) return '\n  // ==================== 第 21–30 关：挑战（4–5 色，容量 4–5，par 16–24）====================';
  if (id === 31) return '\n  // ==================== 第 31–40 关：高手（5 色，容量 4–5，par 18–28）====================';
  if (id === 41) return '\n  // ==================== 第 41–50 关：大师（5–6 色，容量 4–5，2 空杯，par 22–35）====================';
  return '';
}

function buildLevelsSource(results) {
  const header = `// =============================================================
// 关卡数据模块：50 关（由 tools/generate-levels.js 确定性生成）
//
// 数据格式见 doc/architecture.md 第 2 节：
//   { id, colors, emptyTubes, capacity, par, tubes, solution }
//   - tubes 索引 0 = 杯底，末尾 = 杯顶；空杯为 []
//   - par 为 js/solver.js BFS 求得的真实最短步数
//   - solution 为一条长度等于 par 的最短解，元素为 [from, to]
//
// 生成规则：固定 seed（BASE_SEED=20260418）+ 随机洗牌初态 + BFS 真实最短解校验；
// 只有可解、初态未通关、最短步数等于目标 par 且与前面关卡不重复的候选才会采用。
// 请勿手工修改本文件；调整难度请修改 tools/generate-levels.js 后运行
//   npm run generate && npm run validate
// =============================================================

const LEVELS = [`;

  let body = '';
  for (const item of results) {
    const comment = segmentComment(item.level.id);
    if (comment) body += comment;
    body += '\n' + formatLevel(item.level);
  }

  return `${header}${body}\n];\n\nmodule.exports = LEVELS;\n`;
}

// -------------------------------------------------------------
// 入口
// -------------------------------------------------------------

function main() {
  const { results, totalTimeouts, totalAttempts, totalBfsNodes, elapsedMs } = generateAll();

  if (results.length !== 50) {
    throw new Error(`生成关卡数应为 50，实际 ${results.length}`);
  }

  const outPath = path.join(__dirname, '..', 'js', 'levels.js');
  fs.writeFileSync(outPath, buildLevelsSource(results), 'utf8');

  const pars = results.map((r) => r.level.par);
  console.log('\n===== 生成完成 =====');
  console.log(`关卡数: ${results.length}`);
  console.log(`par 范围: ${Math.min(...pars)} – ${Math.max(...pars)}`);
  console.log(`总尝试次数: ${totalAttempts}，BFS 超时重试: ${totalTimeouts}`);
  console.log(`BFS 展开节点合计: ${totalBfsNodes}`);
  console.log(`总耗时: ${(elapsedMs / 1000).toFixed(1)}s`);
  console.log(`已写入: ${outPath}`);
}

if (require.main === module) {
  main();
}

module.exports = {
  BASE_SEED,
  LEVEL_PLAN,
  BFS_OPTIONS,
  mulberry32,
  seedFor,
  randomLevelTubes,
  generateAll,
};
