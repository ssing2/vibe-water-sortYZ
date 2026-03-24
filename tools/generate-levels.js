/**
 * 水排序关卡生成器 v6 - 50关版
 *
 * 只生成50关(到6色为止)，全部使用BFS严格验证
 */

const fs = require('fs');
const path = require('path');

const ALL_COLORS = [
  '#FF4C4C', '#4C84FF', '#4CDB8C', '#FF9F43', '#A855F7',
  '#22D3EE', '#F472B6', '#FACC15', '#A0845C', '#1E3A5F',
  '#9F1239', '#6EE7B7',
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
function isWin(state) { return state.every(t => t.length === 0 || (t.length === 4 && t.every(c => c === t[0]))); }
function canPour(from, to) {
  if (from.length === 0) return false;
  if (to.length === 0) return true;
  if (to.length >= 4) return false;
  return from[from.length - 1] === to[to.length - 1];
}
function doPour(state, fi, ti) {
  const ns = state.map(t => [...t]);
  const f = ns[fi], to = ns[ti];
  const c = f[f.length - 1];
  while (f.length > 0 && f[f.length - 1] === c && to.length < 4) to.push(f.pop());
  return ns;
}

function bfsSolvable(tubes, maxNodes) {
  const visited = new Set();
  const queue = [tubes.map(t => [...t])];
  visited.add(stateKey(tubes));
  while (queue.length > 0 && visited.size < maxNodes) {
    const state = queue.shift();
    if (isWin(state)) return true;
    for (let i = 0; i < state.length; i++) {
      if (state[i].length === 0) continue;
      if (state[i].length === 4 && state[i].every(c => c === state[i][0])) continue;
      for (let j = 0; j < state.length; j++) {
        if (i === j) continue;
        if (!canPour(state[i], state[j])) continue;
        if (state[j].length === 0 && state[i].every(c => c === state[i][0])) continue;
        const ns = doPour(state, i, j);
        const key = stateKey(ns);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push(ns);
        }
      }
    }
  }
  return false;
}

function genRandomShuffle(numColors, emptyTubes, rng) {
  const colors = ALL_COLORS.slice(0, numColors);
  const allCells = [];
  for (const c of colors) for (let i = 0; i < 4; i++) allCells.push(c);
  const shuffled = shuffle(allCells, rng);
  const tubes = [];
  for (let i = 0; i < numColors; i++) tubes.push(shuffled.slice(i * 4, (i + 1) * 4));
  for (let i = 0; i < emptyTubes; i++) tubes.push([]);
  return tubes;
}

function isInteresting(tubes) {
  if (isWin(tubes)) return false;
  let mixed = 0;
  for (const t of tubes) { if (t.length > 0 && !t.every(c => c === t[0])) mixed++; }
  return mixed >= 2;
}

// 50关配置
const CONFIGS = [];
// 启蒙篇 (1-6): 2色3杯
for (let i = 1; i <= 6; i++) CONFIGS.push({ level: i, colors: 2, emptyTubes: 1 });
// 入门篇 (7-12): 3色4杯(1空杯)
for (let i = 7; i <= 12; i++) CONFIGS.push({ level: i, colors: 3, emptyTubes: 1 });
// 入门篇 (13-18): 3色5杯(2空杯)
for (let i = 13; i <= 18; i++) CONFIGS.push({ level: i, colors: 3, emptyTubes: 2 });
// 成长篇 (19-28): 4色6杯
for (let i = 19; i <= 28; i++) CONFIGS.push({ level: i, colors: 4, emptyTubes: 2 });
// 成长篇 (29-38): 5色7杯
for (let i = 29; i <= 38; i++) CONFIGS.push({ level: i, colors: 5, emptyTubes: 2 });
// 挑战篇 (39-50): 6色8杯
for (let i = 39; i <= 50; i++) CONFIGS.push({ level: i, colors: 6, emptyTubes: 2 });

console.log('===== 水排序关卡生成器 v6 (50关) =====\n');
const results = [];
const BASE = 20260324;
const startTime = Date.now();

for (const cfg of CONFIGS) {
  const { level, colors, emptyTubes } = cfg;
  let found = false;

  for (let attempt = 1; attempt <= 500 && !found; attempt++) {
    const rng = createRNG(BASE + level * 997 + attempt * 31);
    const tubes = genRandomShuffle(colors, emptyTubes, rng);
    if (!isInteresting(tubes)) continue;

    const maxN = colors <= 3 ? 50000 : (colors <= 5 ? 150000 : 300000);
    if (bfsSolvable(tubes, maxN)) {
      results.push({ level, colors, emptyTubes, tubes });
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`第${level}关 (${colors}色${colors + emptyTubes}杯) ✅ BFS验证 (尝试${attempt}次, ${elapsed}s)`);
      found = true;
    }
  }

  if (!found) {
    console.log(`第${level}关 (${colors}色) ❌ 失败`);
  }
}

// 验证
console.log('\n===== 最终验证 =====');
let allOk = true;
for (const lv of results) {
  const cc = {};
  lv.tubes.flat().forEach(c => { cc[c] = (cc[c] || 0) + 1; });
  if (Object.values(cc).some(n => n !== 4)) {
    console.log(`❌ 第${lv.level}关颜色异常`);
    allOk = false;
  }
}
if (allOk) console.log('✅ 全部颜色数量正确');
console.log(`共 ${results.length} 关, 总耗时 ${((Date.now() - startTime) / 1000).toFixed(1)}s`);

if (results.length < 50) {
  console.log(`\n⚠️ 只生成了 ${results.length} 关！`);
  process.exit(1);
}

// 输出
function formatLevel(lv) {
  const tubesStr = lv.tubes.map(t => {
    if (t.length === 0) return '[]';
    return "['" + t.join("', '") + "']";
  }).join(', ');
  return `  {\n    level: ${lv.level}, colors: ${lv.colors}, emptyTubes: ${lv.emptyTubes},\n    tubes: [${tubesStr}]\n  }`;
}
function getSectionComment(level) {
  if (level === 1) return '\n  // ==================== 启蒙篇 (1-6) - 2 色 3 杯 ====================';
  if (level === 7) return '\n  // ==================== 入门篇 (7-18) - 3 色 4-5 杯 ====================';
  if (level === 19) return '\n  // ==================== 成长篇 (19-28) - 4 色 6 杯 ====================';
  if (level === 29) return '\n  // ==================== 成长篇 (29-38) - 5 色 7 杯 ====================';
  if (level === 39) return '\n  // ==================== 挑战篇 (39-50) - 6 色 8 杯 ====================';
  return null;
}

let output = `// =============================================================
// 关卡数据模块：50 关经过 BFS 严格验证的可解关卡
// 每种颜色恰好 4 个，全部保证有解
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