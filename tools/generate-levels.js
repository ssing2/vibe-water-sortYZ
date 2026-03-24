/**
 * 水排序关卡生成器 v9 - 20关可变容量版（极速版）
 *
 * 关键优化：
 *   - 用限深DFS验证有解（比BFS快得多，内存友好）
 *   - 颜色数控制在合理范围（2~5色）
 *   - 容量从4递增到6，配合空杯数控制难度
 *   - 对已验证有解的关卡用BFS仅对小规模求最短步数
 */

const fs = require('fs');
const path = require('path');

// ==================== 基础工具 ====================

const ALL_COLORS = [
  '#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43', '#A855F7',
  '#22D3EE', '#F472B6', '#FACC15',
];

function createRNG(seed) {
  let s = seed;
  return function () {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function stateKey(state) { return state.map(t => t.join(',')).join('|'); }

function isWin(state, cap) {
  return state.every(t => t.length === 0 || (t.length === cap && t.every(c => c === t[0])));
}

function canPour(from, to, cap) {
  if (from.length === 0) return false;
  if (to.length === 0) return true;
  if (to.length >= cap) return false;
  return from[from.length - 1] === to[to.length - 1];
}

function doPour(state, fi, ti, cap) {
  const ns = state.map(t => [...t]);
  const f = ns[fi], to = ns[ti];
  const c = f[f.length - 1];
  while (f.length > 0 && f[f.length - 1] === c && to.length < cap) to.push(f.pop());
  return ns;
}

// ==================== 限深DFS快速验证有解 ====================

function dfsSolvable(tubes, cap, maxDepth, maxNodes) {
  const visited = new Set();
  let nodeCount = 0;

  function dfs(state, depth) {
    if (isWin(state, cap)) return true;
    if (depth >= maxDepth || nodeCount >= maxNodes) return false;

    for (let i = 0; i < state.length; i++) {
      if (state[i].length === 0) continue;
      if (state[i].length === cap && state[i].every(c => c === state[i][0])) continue;
      for (let j = 0; j < state.length; j++) {
        if (i === j) continue;
        if (!canPour(state[i], state[j], cap)) continue;
        // 不要倒到空杯子（如果源杯纯色）
        if (state[j].length === 0 && state[i].every(c => c === state[i][0])) continue;
        const ns = doPour(state, i, j, cap);
        const key = stateKey(ns);
        if (!visited.has(key)) {
          visited.add(key);
          nodeCount++;
          if (dfs(ns, depth + 1)) return true;
        }
      }
    }
    return false;
  }

  visited.add(stateKey(tubes));
  return dfs(tubes, 0);
}

// ==================== BFS 求最短步数（仅小规模使用） ====================

function bfsSolve(tubes, cap, maxNodes) {
  const visited = new Set();
  const queue = [[tubes.map(t => [...t]), 0]];
  visited.add(stateKey(tubes));

  while (queue.length > 0 && visited.size < maxNodes) {
    const [state, depth] = queue.shift();
    if (isWin(state, cap)) return depth;

    for (let i = 0; i < state.length; i++) {
      if (state[i].length === 0) continue;
      if (state[i].length === cap && state[i].every(c => c === state[i][0])) continue;
      for (let j = 0; j < state.length; j++) {
        if (i === j) continue;
        if (!canPour(state[i], state[j], cap)) continue;
        if (state[j].length === 0 && state[i].every(c => c === state[i][0])) continue;
        const ns = doPour(state, i, j, cap);
        const key = stateKey(ns);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push([ns, depth + 1]);
        }
      }
    }
  }
  return -1;
}

// ==================== 随机生成 ====================

function genRandomShuffle(numColors, emptyTubes, capacity, rng) {
  const colors = ALL_COLORS.slice(0, numColors);
  const allCells = [];
  for (const c of colors) {
    for (let i = 0; i < capacity; i++) allCells.push(c);
  }
  const shuffled = shuffle(allCells, rng);
  const tubes = [];
  for (let i = 0; i < numColors; i++) {
    tubes.push(shuffled.slice(i * capacity, (i + 1) * capacity));
  }
  for (let i = 0; i < emptyTubes; i++) tubes.push([]);
  return tubes;
}

function chaoScore(tubes) {
  let score = 0;
  for (const t of tubes) {
    if (t.length <= 1) continue;
    for (let i = 1; i < t.length; i++) {
      if (t[i] !== t[i - 1]) score++;
    }
  }
  return score;
}

function isInteresting(tubes, cap) {
  if (isWin(tubes, cap)) return false;
  let mixed = 0;
  for (const t of tubes) { if (t.length > 0 && !t.every(c => c === t[0])) mixed++; }
  return mixed >= 2;
}

// ==================== 20 关配置 ====================
// 难度递增通过三个维度：颜色数↑ 容量↑ 空杯数↓
// 颜色控制在2~5，保证BFS/DFS可解

const CONFIGS = [
  // === 容量4 入门期（第1-6关） ===
  { level: 1,  colors: 2, emptyTubes: 2, capacity: 4, minSteps: 0,  label: '热身' },
  { level: 2,  colors: 2, emptyTubes: 1, capacity: 4, minSteps: 3,  label: '入门' },
  { level: 3,  colors: 3, emptyTubes: 2, capacity: 4, minSteps: 4,  label: '入门' },
  { level: 4,  colors: 3, emptyTubes: 1, capacity: 4, minSteps: 5,  label: '进阶' },
  { level: 5,  colors: 4, emptyTubes: 2, capacity: 4, minSteps: 6,  label: '进阶' },
  { level: 6,  colors: 4, emptyTubes: 1, capacity: 4, minSteps: 7,  label: '挑战' },

  // === 容量5 中期（第7-12关）——每杯5滴水 ===
  { level: 7,  colors: 2, emptyTubes: 2, capacity: 5, minSteps: 3,  label: '容量5热身' },
  { level: 8,  colors: 3, emptyTubes: 2, capacity: 5, minSteps: 5,  label: '容量5入门' },
  { level: 9,  colors: 3, emptyTubes: 1, capacity: 5, minSteps: 6,  label: '容量5进阶' },
  { level: 10, colors: 4, emptyTubes: 2, capacity: 5, minSteps: 6,  label: '容量5进阶' },
  { level: 11, colors: 4, emptyTubes: 1, capacity: 5, minSteps: 7,  label: '容量5挑战' },
  { level: 12, colors: 5, emptyTubes: 2, capacity: 5, minSteps: 6,  label: '容量5挑战' },

  // === 容量6 后期（第13-17关）——每杯6滴水 ===
  { level: 13, colors: 2, emptyTubes: 2, capacity: 6, minSteps: 3,  label: '容量6热身' },
  { level: 14, colors: 3, emptyTubes: 2, capacity: 6, minSteps: 5,  label: '容量6入门' },
  { level: 15, colors: 3, emptyTubes: 1, capacity: 6, minSteps: 6,  label: '容量6进阶' },
  { level: 16, colors: 4, emptyTubes: 2, capacity: 6, minSteps: 6,  label: '容量6进阶' },
  { level: 17, colors: 4, emptyTubes: 1, capacity: 6, minSteps: 7,  label: '容量6挑战' },

  // === 终极（第18-20关）——混合高难 ===
  { level: 18, colors: 5, emptyTubes: 2, capacity: 6, minSteps: 6,  label: '终极' },
  { level: 19, colors: 5, emptyTubes: 1, capacity: 5, minSteps: 7,  label: '终极' },
  { level: 20, colors: 5, emptyTubes: 1, capacity: 6, minSteps: 6,  label: '终极' },
];

// ==================== 主流程 ====================

console.log('===== 水排序关卡生成器 v9 (20关可变容量极速版) =====\n');
const results = [];
const BASE = 20260324;
const startTime = Date.now();

for (const cfg of CONFIGS) {
  const { level, colors, emptyTubes, capacity, minSteps, label } = cfg;

  // 根据复杂度决定策略
  const totalCells = colors * capacity;
  const isSmall = totalCells <= 20;  // 小规模用BFS求最短步数

  // DFS参数
  const dfsMaxDepth = 50;
  const dfsMaxNodes = 200000;
  // BFS参数（仅小规模用）
  const bfsMaxN = isSmall ? 80000 : 40000;

  let bestTubes = null;
  let bestSteps = -1;
  let bestChaos = -1;

  const maxAttempts = 200;
  const levelStart = Date.now();

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // 单关超过8秒就停
    if (Date.now() - levelStart > 8000) break;

    const rng = createRNG(BASE + level * 9973 + attempt * 37 + capacity * 1009);
    const tubes = genRandomShuffle(colors, emptyTubes, capacity, rng);
    if (!isInteresting(tubes, capacity)) continue;

    // 先用限深DFS快速验证有解
    const solvable = dfsSolvable(tubes, capacity, dfsMaxDepth, dfsMaxNodes);
    if (!solvable) continue;

    // 小规模用BFS求最短步数
    let steps;
    if (isSmall) {
      steps = bfsSolve(tubes, capacity, bfsMaxN);
      if (steps < 0) steps = 999;  // DFS说有解但BFS未找到（空间不够），视为很难
    } else {
      // 大规模直接用混乱度作为难度指标
      steps = chaoScore(tubes) + colors;
    }

    if (level === 1) {
      // 第1关：最简单
      if (bestTubes === null || steps < bestSteps) {
        bestTubes = tubes;
        bestSteps = steps;
      }
    } else {
      if (steps >= minSteps) {
        const chaos = chaoScore(tubes);
        if (steps > bestSteps || (steps === bestSteps && chaos > bestChaos)) {
          bestTubes = tubes;
          bestSteps = steps;
          bestChaos = chaos;
        }
      }
    }
  }

  // 降级：取任何有解的
  if (!bestTubes) {
    for (let attempt = 1; attempt <= 100; attempt++) {
      if (Date.now() - levelStart > 12000) break;
      const rng = createRNG(BASE + level * 7919 + attempt * 53 + capacity * 2003);
      const tubes = genRandomShuffle(colors, emptyTubes, capacity, rng);
      if (!isInteresting(tubes, capacity)) continue;
      const solvable = dfsSolvable(tubes, capacity, dfsMaxDepth, dfsMaxNodes);
      if (solvable) {
        bestTubes = tubes;
        bestSteps = chaoScore(tubes);
        break;
      }
    }
  }

  if (bestTubes) {
    results.push({ level, colors, emptyTubes, capacity, tubes: bestTubes, steps: bestSteps });
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`第${level}关 [${label}] (${colors}色${colors + emptyTubes}杯 容量${capacity}) ✅ 难度指标${bestSteps} (${elapsed}s)`);
  } else {
    console.log(`第${level}关 [${label}] ❌ 失败`);
  }
}

// ==================== 验证 ====================

console.log('\n===== 最终验证 =====');
let allOk = true;
for (const lv of results) {
  const cc = {};
  lv.tubes.flat().forEach(c => { cc[c] = (cc[c] || 0) + 1; });
  if (Object.values(cc).some(n => n !== lv.capacity)) {
    console.log(`❌ 第${lv.level}关颜色异常（应每色${lv.capacity}个）`);
    allOk = false;
  }
}
if (allOk) console.log('✅ 全部颜色数量正确');

console.log(`共 ${results.length} 关, 总耗时 ${((Date.now() - startTime) / 1000).toFixed(1)}s`);

if (results.length < 20) {
  console.log(`\n⚠️ 只生成了 ${results.length} 关！`);
  process.exit(1);
}

// ==================== 输出文件 ====================

function formatLevel(lv) {
  const tubesStr = lv.tubes.map(t => {
    if (t.length === 0) return '[]';
    return "['" + t.join("', '") + "']";
  }).join(', ');
  return `  {\n    level: ${lv.level}, colors: ${lv.colors}, emptyTubes: ${lv.emptyTubes}, capacity: ${lv.capacity},\n    tubes: [${tubesStr}]\n  }`;
}

function getSectionComment(level) {
  if (level === 1)  return '\n  // ==================== 容量4 入门（第1-6关）====================';
  if (level === 7)  return '\n  // ==================== 容量5 中期（第7-12关）====================';
  if (level === 13) return '\n  // ==================== 容量6 后期（第13-17关）====================';
  if (level === 18) return '\n  // ==================== 终极混合（第18-20关）====================';
  return null;
}

let output = `// =============================================================
// 关卡数据模块：20 关可变容量关卡（DFS+BFS 验证有解）
// capacity 字段控制每杯最大水滴数（4/5/6）
// 难度递增：颜色数↑ 容量↑ 空杯数↓
// =============================================================

const LEVELS = [`;

for (const lv of results) {
  const comment = getSectionComment(lv.level);
  if (comment) output += comment;
  output += '\n' + formatLevel(lv) + ',';
}

output += `\n];

module.exports = LEVELS;
`;

const outputPath = path.join(__dirname, '..', 'js', 'levels.js');
fs.writeFileSync(outputPath, output, 'utf-8');
console.log(`\n✅ 已写入 ${outputPath}`);