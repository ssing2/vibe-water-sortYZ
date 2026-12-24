// =============================================================
// 倒水瓶挑战大师 — BFS 求解器 / 关卡校验（纯 CommonJS，零依赖）
//
// 契约见 doc/architecture.md 第 3 节：
//   cloneState / stateKey / isSolved / getPourCount / applyMove /
//   getLegalMoves / solve / validateLevel
//
// 设计要点：
//   1. 倒水规则：一次倒出源杯顶部连续同色全部水滴，或倒到目标杯满为止。
//   2. BFS 按层扩展，首次生成通关状态时即为最短解；父节点 + 移动记录还原 moves。
//   3. 去重键 stateKey 为“各杯序列化后排序再 join('|')”，与杯子顺序无关。
//   4. 安全剪枝（不改变最短步数）：
//        - 已完成杯（满且纯色）不再倒出；
//        - 纯色杯不倒入空杯（规范化后等价于原状态，是自环）；
//        - 多个空杯只生成第一个作为目标（规范化后等价）；
//        - 规范化 stateKey 去重。
//   5. 达到 maxNodes / maxTimeMs / maxDepth 上限时返回 timeout:true，
//      绝不把“没搜完”当成“无解”；只有搜索空间真正穷尽才返回 exhausted:true。
//   6. 搜索内部把颜色映射成小整数，用“每杯一个整数编码”的状态池 + 预计算表，
//      避免为每个节点分配字符串数组，兼顾速度与内存。
// =============================================================

'use strict';

const DEFAULT_MAX_NODES = 500000;
const DEFAULT_MAX_TIME_MS = 5000;

// 移动压缩编码：from * MOVE_PACK_BASE + to，最多支持 64 个杯子
const MOVE_PACK_BASE = 64;

// -------------------------------------------------------------
// 基础纯函数
// -------------------------------------------------------------

/**
 * 深拷贝杯组（只拷贝两层数组，颜色字符串本身不可变）。
 * @param {string[][]} tubes
 * @returns {string[][]}
 */
function cloneState(tubes) {
  const out = new Array(tubes.length);
  for (let i = 0; i < tubes.length; i++) {
    out[i] = Array.isArray(tubes[i]) ? tubes[i].slice() : [];
  }
  return out;
}

/**
 * 规范化状态键：每个杯子序列化后排序，再 join('|')。
 * 与杯子排列顺序无关，是去重与提示缓存的唯一键。
 * @param {string[][]} tubes
 * @returns {string}
 */
function stateKey(tubes) {
  if (!Array.isArray(tubes)) return '';
  const parts = new Array(tubes.length);
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    parts[i] = Array.isArray(tube) ? tube.join(',') : '';
  }
  parts.sort();
  return parts.join('|');
}

/**
 * 是否已通关：每个非空杯都装满且同色。
 * @param {string[][]} tubes
 * @param {number} capacity
 * @returns {boolean}
 */
function isSolved(tubes, capacity) {
  if (!Array.isArray(tubes)) return false;
  if (!Number.isInteger(capacity) || capacity <= 0) return false;
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    if (!Array.isArray(tube)) return false;
    if (tube.length === 0) continue;
    if (tube.length !== capacity) return false;
    const color = tube[0];
    for (let j = 1; j < tube.length; j++) {
      if (tube[j] !== color) return false;
    }
  }
  return true;
}

/**
 * 计算从 from 杯倒入 to 杯的水滴数；0 表示该移动非法。
 * 规则：源杯非空；目标杯未满；目标为空或顶部同色；from !== to。
 * @param {string[][]} tubes
 * @param {number} from
 * @param {number} to
 * @param {number} capacity
 * @returns {number}
 */
function getPourCount(tubes, from, to, capacity) {
  if (!Array.isArray(tubes)) return 0;
  if (!Number.isInteger(capacity) || capacity <= 0) return 0;
  if (!Number.isInteger(from) || !Number.isInteger(to)) return 0;
  if (from === to) return 0;
  if (from < 0 || to < 0 || from >= tubes.length || to >= tubes.length) return 0;
  const src = tubes[from];
  const dst = tubes[to];
  if (!Array.isArray(src) || !Array.isArray(dst)) return 0;
  if (src.length === 0) return 0;
  if (dst.length >= capacity) return 0;
  const color = src[src.length - 1];
  if (dst.length > 0 && dst[dst.length - 1] !== color) return 0;
  let run = 0;
  for (let i = src.length - 1; i >= 0 && src[i] === color; i--) run++;
  const space = capacity - dst.length;
  return Math.min(run, space);
}

/**
 * 执行一次倒水，返回新状态；非法移动返回 null。
 * 纯函数：不修改入参。
 * @param {string[][]} tubes
 * @param {number} from
 * @param {number} to
 * @param {number} capacity
 * @returns {string[][]|null}
 */
function applyMove(tubes, from, to, capacity) {
  const count = getPourCount(tubes, from, to, capacity);
  if (count <= 0) return null;
  const next = cloneState(tubes);
  const src = next[from];
  const dst = next[to];
  for (let k = 0; k < count; k++) {
    dst.push(src.pop());
  }
  return next;
}

/**
 * 列出当前状态所有“规则合法”的移动（不做搜索剪枝）。
 * 顺序：from 升序，to 升序。元素：{ from, to, count, color }。
 * 注意：游戏允许“纯色杯倒入空杯”“已完成杯倒出”，因此这里会包含这些
 * 合法但搜索中无意义（规范化后为自环）的移动；solve() 内部才做安全剪枝。
 * @param {string[][]} tubes
 * @param {number} capacity
 * @returns {Array<{from:number,to:number,count:number,color:string}>}
 */
function getLegalMoves(tubes, capacity) {
  const moves = [];
  if (!Array.isArray(tubes)) return moves;
  for (let from = 0; from < tubes.length; from++) {
    const src = tubes[from];
    if (!Array.isArray(src) || src.length === 0) continue;
    const color = src[src.length - 1];
    for (let to = 0; to < tubes.length; to++) {
      if (to === from) continue;
      const count = getPourCount(tubes, from, to, capacity);
      if (count > 0) moves.push({ from, to, count, color });
    }
  }
  return moves;
}

// -------------------------------------------------------------
// 内部工具
// -------------------------------------------------------------

function normalizeLimit(value, fallback) {
  if (value === undefined || value === null) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.floor(n));
}

function normalizeDepthLimit(value) {
  if (value === undefined || value === null) return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}

/**
 * 搜索用的预计算表：把“杯子整数编码”映射为长度 / 顶部连续同色数 / 是否已完成。
 * 编码：base = 颜色数 + 1，颜色下标 + 1 为数字（1..colors），从杯底到杯顶依次
 * 左移 base 位；空杯编码为 0。所有数字非 0，因此长度可无损还原。
 */
function buildTables(base, capacity) {
  const tableSize = Math.pow(base, capacity); // 合法编码范围 [0, base^capacity)
  const lenOf = new Uint8Array(tableSize);
  const runOf = new Uint8Array(tableSize);
  const goodOf = new Uint8Array(tableSize);
  goodOf[0] = 1; // 空杯视为“已完成”
  for (let code = 1; code < tableSize; code++) {
    let c = code;
    let len = 0;
    let top = c % base;
    let run = 0;
    let stillTop = true;
    let uniform = true;
    let valid = true;
    while (c > 0) {
      const d = c % base;
      if (d === 0) {
        // 含 0 数字的编码不是合法状态（只可能来自越界构造），标记为不可用
        valid = false;
        break;
      }
      if (d !== top) {
        stillTop = false;
        uniform = false;
      }
      if (stillTop) run++;
      len++;
      c = (c - d) / base;
    }
    if (!valid) {
      lenOf[code] = 255;
      runOf[code] = 0;
      goodOf[code] = 0;
      continue;
    }
    lenOf[code] = len;
    runOf[code] = run;
    goodOf[code] = len === capacity && uniform ? 1 : 0;
  }
  return { tableSize, lenOf, runOf, goodOf };
}

function normalizeTubesInput(tubes, capacity) {
  if (!Array.isArray(tubes) || tubes.length === 0) return null;
  if (!Number.isInteger(capacity) || capacity <= 0) return null;
  if (tubes.length > MOVE_PACK_BASE) return null;
  const out = new Array(tubes.length);
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    if (!Array.isArray(tube)) return null;
    if (tube.length > capacity) return null;
    out[i] = tube.slice();
  }
  return out;
}

// -------------------------------------------------------------
// BFS 求解
// -------------------------------------------------------------

/**
 * BFS 求最短解。
 *
 * @param {string[][]} tubes 初始杯组（索引 0 = 杯底，末尾 = 杯顶）
 * @param {number} capacity 每杯容量
 * @param {object} [options]
 * @param {number} [options.maxNodes=500000] 最多探索的唯一状态数（含初始状态）
 * @param {number} [options.maxTimeMs=5000]  时间上限（毫秒）
 * @param {number} [options.maxDepth=0]      深度上限，0 表示不限
 * @returns {{
 *   solvable: boolean, steps: number, moves: Array<{from:number,to:number,count:number,color:string}>,
 *   nodes: number, visited: number, elapsedMs: number, exhausted: boolean, timeout: boolean
 * }}
 *
 * 语义：
 *   - solvable=true：steps 为真实最短步数，moves 为一条最短路径（长度 = steps）。
 *   - solvable=false && exhausted=true：搜索空间已穷尽，确认无解。
 *   - solvable=false && timeout=true：触达 maxNodes / maxTimeMs / maxDepth 上限，
 *     不能断言无解（maxDepth 截断同样视为 timeout）。
 *   - 初始状态已通关时返回 solvable=true, steps=0, moves=[]。
 */
function solve(tubes, capacity, options) {
  const opts = options || {};
  const maxNodes = normalizeLimit(opts.maxNodes, DEFAULT_MAX_NODES);
  const maxTimeMs = normalizeLimit(opts.maxTimeMs, DEFAULT_MAX_TIME_MS);
  const maxDepth = normalizeDepthLimit(opts.maxDepth);
  const startedAt = Date.now();
  const elapsed = () => Date.now() - startedAt;

  const baseResult = {
    solvable: false,
    steps: -1,
    moves: [],
    nodes: 0,
    visited: 0,
    elapsedMs: 0,
    exhausted: false,
    timeout: false,
  };

  const state = normalizeTubesInput(tubes, capacity);
  if (!state) {
    baseResult.elapsedMs = elapsed();
    return baseResult;
  }

  const tubeCount = state.length;

  // 颜色 -> 小整数下标（按首次出现顺序，保证确定性）
  const colorIndex = new Map();
  const colorNames = [];
  for (let i = 0; i < tubeCount; i++) {
    const tube = state[i];
    for (let j = 0; j < tube.length; j++) {
      const color = tube[j];
      if (!colorIndex.has(color)) {
        colorIndex.set(color, colorNames.length);
        colorNames.push(color);
      }
    }
  }
  const colorCount = colorNames.length;
  const base = colorCount + 1;
  // 编码必须能放进 Int32（且排序键用 16 位字符打包时做分支处理）
  if (colorCount > 12 || capacity > 8 || Math.pow(base, capacity) > 0x7fffffff) {
    baseResult.elapsedMs = elapsed();
    return baseResult;
  }

  const { lenOf, runOf, goodOf } = buildTables(base, capacity);
  const powBase = new Array(capacity + 1);
  const repunit = new Array(capacity + 1);
  powBase[0] = 1;
  repunit[0] = 0;
  for (let k = 1; k <= capacity; k++) {
    powBase[k] = powBase[k - 1] * base;
    repunit[k] = repunit[k - 1] * base + 1;
  }
  const twoChars = Math.pow(base, capacity) > 0xffff;

  // 初始状态编码
  const startCodes = new Int32Array(tubeCount);
  for (let i = 0; i < tubeCount; i++) {
    const tube = state[i];
    let code = 0;
    for (let j = 0; j < tube.length; j++) {
      code = code * base + (colorIndex.get(tube[j]) + 1);
    }
    startCodes[i] = code;
  }
  let startBad = 0;
  for (let i = 0; i < tubeCount; i++) {
    if (!goodOf[startCodes[i]]) startBad++;
  }

  // 初始已通关
  if (startBad === 0) {
    return {
      solvable: true,
      steps: 0,
      moves: [],
      nodes: 1,
      visited: 1,
      elapsedMs: elapsed(),
      exhausted: false,
      timeout: false,
    };
  }

  // 状态池（按发现顺序存放，typed array 动态扩容）
  let poolCapacity = 1024;
  let codesPool = new Int32Array(poolCapacity * tubeCount);
  let parentArr = new Int32Array(poolCapacity);
  let moveArr = new Uint16Array(poolCapacity);
  let depthArr = new Uint16Array(poolCapacity);
  let badArr = new Uint8Array(poolCapacity);
  let count = 1;
  let head = 0;
  let expanded = 0;

  codesPool.set(startCodes, 0);
  parentArr[0] = -1;
  moveArr[0] = 0;
  depthArr[0] = 0;
  badArr[0] = startBad;

  function growPool() {
    const nextCap = poolCapacity * 2;
    const nextCodes = new Int32Array(nextCap * tubeCount);
    nextCodes.set(codesPool);
    const nextParent = new Int32Array(nextCap);
    nextParent.set(parentArr);
    const nextMove = new Uint16Array(nextCap);
    nextMove.set(moveArr);
    const nextDepth = new Uint16Array(nextCap);
    nextDepth.set(depthArr);
    const nextBad = new Uint8Array(nextCap);
    nextBad.set(badArr);
    codesPool = nextCodes;
    parentArr = nextParent;
    moveArr = nextMove;
    depthArr = nextDepth;
    badArr = nextBad;
    poolCapacity = nextCap;
  }

  function makeKey(sortedCodes) {
    let key = '';
    if (twoChars) {
      for (let q = 0; q < tubeCount; q++) {
        const code = sortedCodes[q];
        key += String.fromCharCode(code & 0xffff, (code >>> 16) & 0xffff);
      }
    } else {
      for (let q = 0; q < tubeCount; q++) {
        key += String.fromCharCode(sortedCodes[q]);
      }
    }
    return key;
  }

  const visited = new Set();
  const sortedTmp = new Int32Array(tubeCount);
  {
    for (let q = 0; q < tubeCount; q++) sortedTmp[q] = startCodes[q];
    sortedTmp.sort();
    visited.add(makeKey(sortedTmp));
  }

  let goalIndex = -1;
  let timedOut = false;
  let depthLimited = false;

  // 按层 BFS：队列即状态池中的发现顺序
  outer: while (head < count) {
    if (expanded >= maxNodes) {
      timedOut = true;
      break;
    }
    if (Date.now() - startedAt >= maxTimeMs) {
      timedOut = true;
      break;
    }
    const curDepth = depthArr[head];
    if (maxDepth > 0 && curDepth >= maxDepth) {
      // 到达深度上限，不能继续扩展；这属于“未搜完”，不能断言无解
      depthLimited = true;
      head++;
      continue;
    }

    const curOff = head * tubeCount;
    const curBad = badArr[head];
    expanded++;

    for (let from = 0; from < tubeCount; from++) {
      const fromCode = codesPool[curOff + from];
      if (fromCode === 0) continue; // 空杯不能倒出
      if (goodOf[fromCode]) continue; // 已完成杯不再倒出
      const fromLen = lenOf[fromCode];
      const fromRun = runOf[fromCode];
      const topDigit = fromCode % base;
      const pureSource = fromRun === fromLen; // 整杯同色

      for (let to = 0; to < tubeCount; to++) {
        if (to === from) continue;
        const toCode = codesPool[curOff + to];
        const toLen = lenOf[toCode];
        if (toLen >= capacity) continue; // 目标已满
        if (toCode === 0) {
          if (pureSource) continue; // 纯色杯不倒入空杯（自环）
          // 多个空杯只生成第一个
          let firstEmpty = -1;
          for (let e = 0; e < tubeCount; e++) {
            if (codesPool[curOff + e] === 0) {
              firstEmpty = e;
              break;
            }
          }
          if (to !== firstEmpty) continue;
        } else if (toCode % base !== topDigit) {
          continue; // 顶部颜色不同
        }

        const space = capacity - toLen;
        const k = fromRun < space ? fromRun : space;
        if (k <= 0) continue;
        const newFrom = Math.floor(fromCode / powBase[k]);
        const newTo = toCode * powBase[k] + topDigit * repunit[k];
        // 未完成杯数量 = 原数量 - 两杯旧贡献 + 两杯新贡献；
        // 每杯“坏”贡献 = 1 - goodOf[code]（空杯 good=1，不算坏杯）。
        const childBad =
          curBad +
          (goodOf[fromCode] ? 1 : 0) +
          (goodOf[toCode] ? 1 : 0) -
          (goodOf[newFrom] ? 1 : 0) -
          (goodOf[newTo] ? 1 : 0);

        // 规范化键：把子状态各杯编码排序
        for (let q = 0; q < tubeCount; q++) sortedTmp[q] = codesPool[curOff + q];
        sortedTmp[from] = newFrom;
        sortedTmp[to] = newTo;
        sortedTmp.sort();
        const key = makeKey(sortedTmp);
        if (visited.has(key)) continue;
        if (visited.size >= maxNodes) {
          timedOut = true;
          break outer;
        }
        visited.add(key);

        if (count >= poolCapacity) growPool();
        const childOff = count * tubeCount;
        for (let q = 0; q < tubeCount; q++) codesPool[childOff + q] = codesPool[curOff + q];
        codesPool[childOff + from] = newFrom;
        codesPool[childOff + to] = newTo;
        parentArr[count] = head;
        moveArr[count] = from * MOVE_PACK_BASE + to;
        depthArr[count] = curDepth + 1;
        badArr[count] = childBad;
        if (childBad === 0) {
          goalIndex = count;
          count++;
          break outer;
        }
        count++;
      }
    }
    head++;
  }

  if (goalIndex >= 0) {
    // 父节点回溯还原最短路径
    const path = [];
    let idx = goalIndex;
    while (idx > 0) {
      const p = parentArr[idx];
      const packed = moveArr[idx];
      const from = Math.floor(packed / MOVE_PACK_BASE);
      const to = packed % MOVE_PACK_BASE;
      const pOff = p * tubeCount;
      const fromCode = codesPool[pOff + from];
      const toCode = codesPool[pOff + to];
      const topDigit = fromCode % base;
      const run = runOf[fromCode];
      const space = capacity - lenOf[toCode];
      const countMoved = run < space ? run : space;
      path.push({
        from,
        to,
        count: countMoved,
        color: colorNames[topDigit - 1],
      });
      idx = p;
    }
    path.reverse();
    return {
      solvable: true,
      steps: path.length,
      moves: path,
      nodes: expanded,
      visited: visited.size,
      elapsedMs: elapsed(),
      exhausted: false,
      timeout: false,
    };
  }

  const timeout = timedOut || depthLimited;
  return {
    solvable: false,
    steps: -1,
    moves: [],
    nodes: expanded,
    visited: visited.size,
    elapsedMs: elapsed(),
    exhausted: !timeout,
    timeout,
  };
}

// -------------------------------------------------------------
// 关卡校验
// -------------------------------------------------------------

const ALLOWED_CAPACITIES = [4, 5, 6];

function isInt(value) {
  return typeof value === 'number' && Number.isInteger(value);
}

/**
 * 校验单个关卡数据。
 *
 * @param {object} level { id, colors, emptyTubes, capacity, par, tubes, solution }
 * @param {object} [options] 传给 solve 的搜索限制 { maxNodes, maxTimeMs, maxDepth }
 * @returns {{
 *   ok: boolean,
 *   errors: string[],
 *   warnings: string[],
 *   stats: {
 *     solvable: boolean, minSteps: number, par: number|null, parMatches: boolean,
 *     nodes: number, visited: number, elapsedMs: number,
 *     tubeCount: number, colorCounts: Object<string, number>, totalCells: number
 *   }
 * }}
 *
 * 校验内容：结构格式、颜色计数、初始未通关、BFS 有解且 par 等于最短步数、
 * solution 长度等于 par 且逐步合法、执行完毕后已通关。
 */
function validateLevel(level, options) {
  const errors = [];
  const warnings = [];
  const stats = {
    solvable: false,
    minSteps: -1,
    par: null,
    parMatches: false,
    nodes: 0,
    visited: 0,
    elapsedMs: 0,
    tubeCount: 0,
    colorCounts: {},
    totalCells: 0,
  };
  const fail = (msg) => {
    errors.push(msg);
  };

  if (!level || typeof level !== 'object' || Array.isArray(level)) {
    fail('关卡数据必须是对象');
    return { ok: false, errors, warnings, stats };
  }

  // ---- 字段格式 ----
  if (!isInt(level.id) || level.id <= 0) fail(`id 必须是正整数（当前 ${JSON.stringify(level.id)}）`);

  const capacity = level.capacity;
  const capacityValid = isInt(capacity) && capacity > 0;
  if (!capacityValid) {
    fail(`capacity 必须是正整数（当前 ${JSON.stringify(capacity)}）`);
  } else if (ALLOWED_CAPACITIES.indexOf(capacity) === -1) {
    fail(`capacity 必须是 4/5/6 之一（当前 ${capacity}）`);
  }

  const colors = level.colors;
  if (!isInt(colors) || colors < 1) fail(`colors 必须是正整数（当前 ${JSON.stringify(colors)}）`);

  const emptyTubes = level.emptyTubes;
  if (!isInt(emptyTubes) || emptyTubes < 0) {
    fail(`emptyTubes 必须是非负整数（当前 ${JSON.stringify(emptyTubes)}）`);
  } else if (emptyTubes === 0) {
    fail('emptyTubes 必须至少为 1（没有空杯的关卡无法开始）');
  } else if (emptyTubes > 2) {
    warnings.push(`空杯数 ${emptyTubes} 超过 2，偏离难度曲线（1–2 空杯）`);
  }

  const tubes = level.tubes;
  let tubesValid = Array.isArray(tubes);
  if (!tubesValid) {
    fail('tubes 必须是二维数组');
  } else {
    stats.tubeCount = tubes.length;
    if (tubes.length === 0) {
      fail('tubes 不能为空');
      tubesValid = false;
    } else if (tubes.length > 8) {
      fail(`总杯数 ${tubes.length} 超过上限 8（竖屏最多两行）`);
    }
    if (isInt(colors) && isInt(emptyTubes) && tubes.length !== colors + emptyTubes) {
      fail(`tubes.length (${tubes.length}) 应等于 colors + emptyTubes (${colors + emptyTubes})`);
    }
    const colorCounts = {};
    let emptyCount = 0;
    let totalCells = 0;
    for (let i = 0; i < tubes.length && tubesValid; i++) {
      const tube = tubes[i];
      if (!Array.isArray(tube)) {
        fail(`tubes[${i}] 必须是数组`);
        tubesValid = false;
        break;
      }
      if (capacityValid && tube.length > capacity) {
        fail(`tubes[${i}] 长度 ${tube.length} 超过容量 ${capacity}`);
      }
      if (tube.length === 0) {
        emptyCount++;
      } else if (capacityValid && tube.length < capacity) {
        fail(`tubes[${i}] 未装满（${tube.length}/${capacity}），初始杯应为满杯或空杯`);
      }
      for (let j = 0; j < tube.length; j++) {
        const cell = tube[j];
        if (typeof cell !== 'string' || cell.length === 0) {
          fail(`tubes[${i}][${j}] 必须是非空颜色字符串（当前 ${JSON.stringify(cell)}）`);
          tubesValid = false;
          break;
        }
        colorCounts[cell] = (colorCounts[cell] || 0) + 1;
        totalCells++;
      }
    }
    stats.colorCounts = colorCounts;
    stats.totalCells = totalCells;
    if (tubesValid) {
      if (isInt(emptyTubes) && emptyCount !== emptyTubes) {
        fail(`空杯数量 ${emptyCount} 与 emptyTubes (${emptyTubes}) 不一致`);
      }
      const distinctColors = Object.keys(colorCounts);
      if (isInt(colors) && distinctColors.length !== colors) {
        fail(`实际颜色种类 ${distinctColors.length} 与 colors (${colors}) 不一致`);
      }
      if (capacityValid) {
        const badColors = distinctColors.filter((c) => colorCounts[c] !== capacity);
        if (badColors.length > 0) {
          const detail = badColors
            .map((c) => `${c}:${colorCounts[c]}`)
            .join(', ');
          fail(`每种颜色必须恰好出现 capacity (${capacity}) 次，异常颜色：${detail}`);
        }
      }
      if (capacityValid && isInt(colors) && totalCells !== colors * capacity) {
        fail(`总水滴数 ${totalCells} 应等于 colors * capacity (${colors * capacity})`);
      }
      // 初始不能已通关
      if (capacityValid && isSolved(tubes, capacity)) {
        fail('初始状态已通关（关卡至少需要 1 步）');
      }
    }
  }

  // ---- par ----
  const par = level.par;
  if (!isInt(par) || par < 1) {
    fail(`par 必须是正整数（当前 ${JSON.stringify(par)}）`);
  } else {
    stats.par = par;
  }

  // ---- BFS 真实最短步数 ----
  if (tubesValid && capacityValid) {
    const result = solve(tubes, capacity, options);
    stats.solvable = result.solvable;
    stats.minSteps = result.steps;
    stats.nodes = result.nodes;
    stats.visited = result.visited;
    stats.elapsedMs = result.elapsedMs;
    if (result.timeout) {
      fail(
        `BFS 未在限制内完成（timeout=true, nodes=${result.nodes}, visited=${result.visited}, ${result.elapsedMs}ms），无法确认最短步数`
      );
    } else if (!result.solvable) {
      fail(`关卡无解（搜索空间已穷尽，visited=${result.visited}）`);
    } else {
      if (isInt(par) && result.steps !== par) {
        stats.parMatches = false;
        fail(`par=${par} 与 BFS 最短步数 ${result.steps} 不一致`);
      } else if (isInt(par)) {
        stats.parMatches = true;
      }
    }
  }

  // ---- solution ----
  const solution = level.solution;
  if (!Array.isArray(solution)) {
    fail('solution 必须是 [from, to] 数组的数组');
  } else {
    if (isInt(par) && solution.length !== par) {
      fail(`solution 长度 ${solution.length} 与 par (${par}) 不一致`);
    }
    if (tubesValid && capacityValid) {
      let state = cloneState(tubes);
      let allLegal = true;
      for (let s = 0; s < solution.length; s++) {
        const step = solution[s];
        if (!Array.isArray(step) || step.length !== 2 || !isInt(step[0]) || !isInt(step[1])) {
          fail(`solution[${s}] 必须是 [from, to] 两个整数（当前 ${JSON.stringify(step)}）`);
          allLegal = false;
          break;
        }
        const from = step[0];
        const to = step[1];
        if (getPourCount(state, from, to, capacity) <= 0) {
          fail(`solution[${s}] = [${from}, ${to}] 在此时刻非法（源杯为空/目标杯满/顶部颜色不同/下标越界）`);
          allLegal = false;
          break;
        }
        state = applyMove(state, from, to, capacity);
      }
      if (allLegal) {
        if (!isSolved(state, capacity)) {
          fail('solution 全部执行完毕后仍未通关');
        } else if (isInt(par) && solution.length !== par) {
          // 已在长度检查中报错
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats,
  };
}

module.exports = {
  cloneState,
  stateKey,
  isSolved,
  getPourCount,
  applyMove,
  getLegalMoves,
  solve,
  validateLevel,
};
