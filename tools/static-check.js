#!/usr/bin/env node
/**
 * 倒水瓶挑战大师 — 全项目静态检查
 *
 * 用法：node tools/static-check.js（或 npm run check）
 *
 * 检查内容：
 *   1. 必需文件、入口、小游戏配置
 *   2. 运行时 JS 禁止 DOM/浏览器 API、外部依赖、定时器泄漏
 *   3. 关卡数据结构、调色板、50 关真实 BFS / par / solution 校验
 *   4. 存档 v2 / 三星评价 / 渲染器 / 核心接口
 *   5. 测试文件、文档与验证报告
 *
 * 本工具只做静态与本地 Node 校验，不启动微信开发者工具。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const checks = [];

function check(name, fn) {
  try {
    const detail = fn();
    checks.push({ name, ok: true, detail: detail || '' });
  } catch (e) {
    checks.push({ name, ok: false, detail: e && e.message ? e.message : String(e) });
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function walkJs(dir, out) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return;
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) walkJs(rel, out);
    else if (/\.js$/.test(entry.name)) out.push(rel);
  }
}

/** 去掉 // 与 /* *\/ 注释，保留字符串字面量（用于扫描 require 与禁用 API）。 */
function stripComments(code) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < code.length) {
    const ch = code[i];
    const next = code[i + 1];
    if (quote) {
      out += ch;
      if (ch === '\\') {
        out += next || '';
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

const RUNTIME_FILES = [
  'game.js',
  'js/config.js',
  'js/levels.js',
  'js/solver.js',
  'js/renderer.js',
  'js/game-core.js',
  'js/save.js',
  'js/rating.js',
  'js/feedback.js',
];

const REQUIRED_FILES = [
  'game.js',
  'game.json',
  'package.json',
  'README.md',
  'js/config.js',
  'js/levels.js',
  'js/solver.js',
  'js/renderer.js',
  'js/game-core.js',
  'js/save.js',
  'js/rating.js',
  'js/feedback.js',
  'tools/generate-levels.js',
  'tools/validate-levels.js',
  'tools/static-check.js',
  'tests/core.test.js',
  'tests/flow.test.js',
  'tests/solver.test.js',
  'tests/levels.test.js',
  'tests/save.test.js',
  'tests/rating.test.js',
  'tests/helpers/mock-wx.js',
  'doc/architecture.md',
  'doc/level-validation-report.md',
  'doc/level-validation-report.json',
  'doc/delivery-report.md',
  'doc/wechat-devtools-checklist.md',
];

check('必需文件齐全', () => {
  const missing = REQUIRED_FILES.filter((f) => !exists(f));
  assert(missing.length === 0, '缺少文件: ' + missing.join(', '));
  return REQUIRED_FILES.length + ' 个文件';
});

check('JS 语法检查（运行时 / 工具 / 测试）', () => {
  const files = ['game.js'];
  walkJs('js', files);
  walkJs('tools', files);
  walkJs('tests', files);
  const unique = Array.from(new Set(files)).sort();
  const errors = [];
  for (const rel of unique) {
    try {
      const code = read(rel);
      new vm.Script(code, { filename: rel });
    } catch (e) {
      errors.push(rel + ': ' + e.message);
    }
  }
  assert(errors.length === 0, errors.join(' | '));
  return unique.length + ' 个 JS 文件';
});

check('入口文件启动 game-core', () => {
  const src = read('game.js');
  assert(/require\(['"]\.\/js\/game-core['"]\)/.test(src), 'game.js 未 require ./js/game-core');
  assert(/new\s+WaterSortGame\s*\(/.test(src), 'game.js 未实例化 WaterSortGame');
  return 'game.js → WaterSortGame';
});

check('game.json 为微信小游戏配置（非小程序页面配置）', () => {
  const cfg = JSON.parse(read('game.json'));
  assert(cfg.deviceOrientation === 'portrait', 'deviceOrientation 应为 portrait');
  assert(typeof cfg.debug === 'boolean', 'debug 应为 boolean');
  assert(!('pages' in cfg), 'game.json 不应包含小程序 pages 字段');
  assert(!('window' in cfg), 'game.json 不应包含小程序 window 字段');
  assert(!('entryPagePath' in cfg), 'game.json 不应包含 entryPagePath');
  assert(!('style' in cfg), 'game.json 不应包含 style');
  assert(cfg.networkTimeout && typeof cfg.networkTimeout === 'object', 'networkTimeout 应为对象');
  return 'portrait / showStatusBar=' + String(cfg.showStatusBar) + ' / debug=' + String(cfg.debug);
});

check('运行时无 DOM / 浏览器专属 API / 外部依赖', () => {
  const forbidden = [
    ['document', /\bdocument\b/],
    ['window', /\bwindow\b/],
    ['localStorage', /\blocalStorage\b/],
    ['sessionStorage', /\bsessionStorage\b/],
    ['navigator', /\bnavigator\b/],
    ['XMLHttpRequest', /\bXMLHttpRequest\b/],
    ['fetch(', /\bfetch\s*\(/],
    ['WebSocket', /\bWebSocket\b/],
    ['new Image', /\bnew\s+Image\b/],
  ];
  const problems = [];
  for (const rel of RUNTIME_FILES) {
    const code = stripComments(read(rel));
    for (const [name, re] of forbidden) {
      if (re.test(code)) problems.push(rel + ' 使用了 ' + name);
    }
    const requireRe = /require\(\s*['"]([^'"]+)['"]\s*\)/g;
    let m;
    while ((m = requireRe.exec(code)) !== null) {
      if (!m[1].startsWith('./') && !m[1].startsWith('../')) {
        problems.push(rel + ' 引入外部模块 ' + m[1]);
      }
    }
  }
  assert(problems.length === 0, problems.join('; '));
  return RUNTIME_FILES.length + ' 个运行时文件';
});

check('运行时定时器使用受控（无 setInterval / 循环只通过 RAF）', () => {
  const problems = [];
  for (const rel of RUNTIME_FILES) {
    const code = stripComments(read(rel));
    if (/\bsetInterval\s*\(/.test(code)) problems.push(rel + ' 使用了 setInterval');
    const timeouts = (code.match(/\bsetTimeout\s*\(/g) || []).length;
    if (timeouts > 0) {
      if (rel !== 'js/game-core.js' || timeouts > 1) {
        problems.push(rel + ' 出现 ' + timeouts + ' 处 setTimeout');
      }
    }
  }
  assert(problems.length === 0, problems.join('; '));
  const core = stripComments(read('js/game-core.js'));
  assert(/requestAnimationFrame/.test(core), 'game-core 应优先使用 requestAnimationFrame');
  assert(/cancelAnimationFrame/.test(core), 'game-core 应在 destroy 中取消动画帧');
  return '仅 game-core 1 处 RAF 降级 setTimeout';
});

check('package.json 零依赖与脚本完整', () => {
  const pkg = JSON.parse(read('package.json'));
  const deps = Object.assign({}, pkg.dependencies || {}, pkg.devDependencies || {});
  assert(Object.keys(deps).length === 0, '不应声明 dependencies/devDependencies');
  for (const name of ['test', 'validate', 'generate', 'check']) {
    assert(typeof pkg.scripts[name] === 'string' && pkg.scripts[name].length > 0, '缺少 npm script: ' + name);
  }
  assert(pkg.scripts.test === 'node --test', 'test 脚本应为 node --test（Node 24 兼容）');
  return 'scripts: ' + Object.keys(pkg.scripts).join(', ');
});

check('config：调色板与关键设计 tokens', () => {
  const { DESIGN, COLOR_MAP, LEVEL_PALETTE } = require('../js/config');
  assert(Array.isArray(LEVEL_PALETTE), 'LEVEL_PALETTE 应为数组');
  assert(LEVEL_PALETTE.length === 8, 'LEVEL_PALETTE 应有 8 色');
  const unique = new Set(LEVEL_PALETTE);
  assert(unique.size === 8, 'LEVEL_PALETTE 不应重复');
  for (const c of LEVEL_PALETTE) assert(/^#[0-9A-Fa-f]{6}$/.test(c), '非法调色板颜色: ' + c);
  for (const key of ['winAnimDuration', 'invalidFlashDuration', 'toastDuration', 'twoStarFactor', 'levelSelectPerPage', 'levelSelectCols', 'levelSelectRows']) {
    assert(typeof DESIGN[key] === 'number' && DESIGN[key] > 0, '缺少 DESIGN.' + key);
  }
  assert(DESIGN.levelSelectPerPage === 25, 'levelSelectPerPage 应为 25');
  assert(DESIGN.levelSelectCols === 5 && DESIGN.levelSelectRows === 5, '关卡选择应为 5x5');
  assert(DESIGN.twoStarFactor === 1.5, 'twoStarFactor 应为 1.5');
  assert(COLOR_MAP && typeof COLOR_MAP === 'object', '缺少 COLOR_MAP');
  return '8 色 / 25 关每页 / 二星 1.5x';
});

check('js/levels.js：50 关结构与规则静态校验', () => {
  const levels = require('../js/levels');
  const solver = require('../js/solver');
  const { LEVEL_PALETTE } = require('../js/config');
  const palette = new Set(LEVEL_PALETTE);
  assert(Array.isArray(levels), 'levels 应为数组');
  assert(levels.length === 50, '关卡数应为 50，实际 ' + levels.length);
  const problems = [];
  const expectedKeys = ['id', 'colors', 'emptyTubes', 'capacity', 'par', 'tubes', 'solution'];
  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i];
    const tag = 'L' + (i + 1);
    if (!lv || typeof lv !== 'object') { problems.push(tag + ' 非对象'); continue; }
    const keys = Object.keys(lv).sort();
    if (keys.join(',') !== expectedKeys.slice().sort().join(',')) problems.push(tag + ' 字段不符: ' + keys.join(','));
    if (lv.id !== i + 1) problems.push(tag + ' id 应为 ' + (i + 1));
    if (!Number.isInteger(lv.capacity) || lv.capacity < 4 || lv.capacity > 6) problems.push(tag + ' capacity 非法');
    if (!Number.isInteger(lv.par) || lv.par < 1) problems.push(tag + ' par 非法');
    if (!Array.isArray(lv.tubes) || lv.tubes.length < 2 || lv.tubes.length > 8) problems.push(tag + ' tubes 数非法');
    if (!Array.isArray(lv.solution) || lv.solution.length !== lv.par) problems.push(tag + ' solution 长度应等于 par');
    if (lv.tubes && lv.tubes.length === lv.colors + lv.emptyTubes) { /* ok */ } else problems.push(tag + ' colors/emptyTubes 与杯数不符');
    const actualEmpty = Array.isArray(lv.tubes) ? lv.tubes.filter((t) => t.length === 0).length : -1;
    if (actualEmpty !== lv.emptyTubes) problems.push(tag + ' 空杯数不符');
    const counts = {};
    for (const tube of lv.tubes || []) {
      if (!Array.isArray(tube) || tube.length > lv.capacity) { problems.push(tag + ' 杯内容非法'); continue; }
      for (const c of tube) {
        if (!palette.has(c)) problems.push(tag + ' 颜色不在调色板: ' + c);
        counts[c] = (counts[c] || 0) + 1;
      }
    }
    for (const c of Object.keys(counts)) {
      if (counts[c] !== lv.capacity) problems.push(tag + ' 颜色 ' + c + ' 数量 ' + counts[c] + ' != capacity ' + lv.capacity);
    }
    if (Object.keys(counts).length !== lv.colors) problems.push(tag + ' 实际颜色种类 ' + Object.keys(counts).length + ' != colors ' + lv.colors);
    if (solver.isSolved(lv.tubes, lv.capacity)) problems.push(tag + ' 初始状态已通关');
    // solution 逐步骤合法且最终通关（BFS par 一致性由 validateAll 检查）
    let tubes = solver.cloneState(lv.tubes);
    for (let s = 0; s < (lv.solution || []).length; s++) {
      const mv = lv.solution[s];
      if (!Array.isArray(mv) || mv.length !== 2) { problems.push(tag + ' solution 步格式非法'); break; }
      const applied = solver.applyMove(tubes, mv[0], mv[1], lv.capacity);
      if (!applied) { problems.push(tag + ' solution 第 ' + (s + 1) + ' 步非法'); break; }
      tubes = applied;
    }
    if (!solver.isSolved(tubes, lv.capacity)) problems.push(tag + ' solution 未通关');
  }
  assert(problems.length === 0, problems.slice(0, 8).join('; '));
  return '50 关 / 结构 / 调色板 / 颜色计数 / solution 路径';
});

check('50 关真实 BFS 验证（par 与最短步数一致）', () => {
  const validator = require('./validate-levels');
  const result = validator.validateAll();
  const s = result.summary;
  assert(s.total === 50 && s.passed === 50 && s.failed === 0, '验证未全部通过: ' + s.failed + ' 失败');
  assert(s.allPassed === true, 'allPassed 应为 true');
  assert(s.parMatchesCount === 50, 'par 与 BFS 一致数应为 50');
  assert(s.solutionValidCount === 50, 'solution 合法数应为 50');
  assert(s.timeoutCount === 0, 'BFS 超时数应为 0');
  assert(s.unsolvableCount === 0, '无解数应为 0');
  assert(s.duplicateCount === 0, '重复初态数应为 0');
  assert(s.parMin === 3 && s.parMax === 27, 'par 范围应为 3–27，实际 ' + s.parRange);
  return '50/50 通过，par ' + s.parRange + '，节点 ' + s.totalBfsNodes + '，耗时 ' + s.totalBfsElapsedMs + 'ms';
});

check('存档 v2 常量与安全降级', () => {
  const save = require('../js/save');
  assert(save.SAVE_VERSION === 2, 'SAVE_VERSION 应为 2');
  assert(save.SAVE_KEY === 'waterSortProgress_v2', 'SAVE_KEY 应为 waterSortProgress_v2');
  assert(Array.isArray(save.LEGACY_KEYS) && save.LEGACY_KEYS.includes('waterSortProgress_v1'), '应兼容 v1 key');
  assert(typeof save.normalizeSave === 'function' && typeof save.migrateSave === 'function', '应导出 normalizeSave/migrateSave');
  const a = save.normalizeSave(null, { levelCount: 50 });
  assert(a.saveVersion === 2 && a.currentLevel === 0 && a.inProgress === null, '空存档应降级为默认');
  const b = save.normalizeSave('{bad', { levelCount: 50 });
  assert(b.saveVersion === 2 && b.currentLevel === 0, '损坏 JSON 应降级为默认');
  const c = save.normalizeSave({ saveVersion: 1, currentLevel: 2, completedLevels: [0], bestMoves: { '0': 3 }, inProgress: null }, {
    levels: [{ capacity: 4, par: 3, tubes: [['#FF4C4C', '#FF4C4C', '#FF4C4C', '#4C84FF'], ['#4C84FF', '#4C84FF', '#4C84FF', '#FF4C4C'], [], []] }],
  });
  assert(c.saveVersion === 2 && c.stars['0'] === 3, 'v1 迁移应按 par 推导星级');
  assert(typeof save.SaveManager === 'function', '应导出 SaveManager');
  return 'v1→v2 迁移 / 损坏数据降级';
});

check('三星评价规则', () => {
  const rating = require('../js/rating');
  assert(typeof rating.twoStarThreshold === 'function', '缺少 twoStarThreshold');
  assert(typeof rating.starsForMoves === 'function', '缺少 starsForMoves');
  assert(typeof rating.evaluateRecord === 'function', '缺少 evaluateRecord');
  assert(rating.starsForMoves(10, 10) === 3, 'moves == par 应为 3 星');
  assert(rating.starsForMoves(11, 10) === 2, 'moves == par+1 应为 2 星');
  assert(rating.starsForMoves(15, 10) === 2, 'moves == ceil(par*1.5) 应为 2 星');
  assert(rating.starsForMoves(16, 10) === 1, 'moves > ceil(par*1.5) 应为 1 星');
  const r = rating.evaluateRecord({ bestMoves: 10, bestStars: 3 }, 20, 10);
  assert(r.bestMoves === 10 && r.bestStars === 3 && r.isNewBest === false, '更差成绩不应覆盖最佳');
  assert(rating.starsForMoves(5, 0) === 1, '非法 par 应降级 1 星');
  return '3 星 ≤par / 2 星 ≤ceil(1.5par) / 1 星；更差成绩不覆盖';
});

check('渲染器接口与按钮 id', () => {
  const Renderer = require('../js/renderer');
  const { DESIGN, COLOR_MAP } = require('../js/config');
  assert(typeof Renderer === 'function', 'renderer 应导出构造函数');
  const stubCtx = {
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, arcTo() {}, fill() {}, stroke() {}, fillRect() {}, clearRect() {},
  };
  const r = new Renderer(stubCtx, DESIGN, COLOR_MAP);
  const methods = ['drawBackground', 'drawHome', 'drawLevelSelect', 'drawHeader', 'drawTubes', 'drawBottomBar', 'drawPauseOverlay', 'drawWinOverlay', 'drawSettings', 'drawToast'];
  for (const m of methods) assert(typeof r[m] === 'function', '渲染器缺少方法 ' + m);
  const src = read('js/renderer.js');
  const ids = ['startGame', 'openLevelSelect', 'openSettings', 'backHome', 'level_', 'levelPrev', 'levelNext', 'pause', 'undo', 'reset', 'hint', 'resume', 'pauseReset', 'pauseHome', 'nextLevel', 'replay', 'home', 'levelSelect', 'toggleSound', 'toggleVibration', 'clearProgress', 'confirmClear', 'cancelClear'];
  const missing = ids.filter((id) => src.indexOf("'" + id + "'") === -1 && src.indexOf('"' + id + '"') === -1);
  assert(missing.length === 0, '渲染器源码缺少按钮 id: ' + missing.join(', '));
  return methods.length + ' 个 draw 方法 / ' + ids.length + ' 个按钮 id';
});

check('game-core 关键方法', () => {
  const WaterSortGame = require('../js/game-core');
  assert(typeof WaterSortGame === 'function', 'game-core 应导出构造函数');
  const required = ['loadLevel', 'getResumeLevel', 'getUnlockedCount', 'getTotalStars', 'getAllCompleted', 'tryPour', 'tryPourWithAnimation', 'finishPourAnimation', 'showHint', 'undo', 'resetLevel', 'saveProgress', 'handleHide', 'handleShow', 'handleTouch', 'render', 'update', 'destroy', 'startLoop'];
  for (const m of required) assert(typeof WaterSortGame.prototype[m] === 'function', 'game-core 缺少方法 ' + m);
  // hint 是数据字段，方法名必须为 showHint，避免实例字段遮蔽原型方法
  const src = read('js/game-core.js');
  assert(/this\.hint\s*=\s*null/.test(src), '应初始化 this.hint = null');
  assert(/showHint\s*\(/.test(src), '应定义 showHint()');
  assert(!/^\s{2}hint\s*\(/m.test(src), '不应定义与 this.hint 同名的 hint() 方法');
  return required.length + ' 个方法';
});

check('测试文件覆盖模块', () => {
  const files = ['tests/core.test.js', 'tests/flow.test.js', 'tests/solver.test.js', 'tests/levels.test.js', 'tests/save.test.js', 'tests/rating.test.js', 'tests/helpers/mock-wx.js'];
  for (const f of files) assert(exists(f), '缺少测试文件 ' + f);
  const all = files.map(read).join('\n');
  for (const kw of ['倒水', '撤销', '重玩', '提示', '存档', '三星', '最后一关', 'BFS']) {
    assert(all.indexOf(kw) !== -1, '测试文本未覆盖关键词: ' + kw);
  }
  return files.length + ' 个测试/辅助文件';
});

check('文档、验证报告与 README', () => {
  const readme = read('README.md');
  assert(readme.indexOf('ssing2/vibe-water-sortYZ') !== -1, 'README 应包含正确仓库地址 ssing2/vibe-water-sortYZ');
  assert(readme.indexOf('mabaoguo9527') === -1, 'README 不应保留旧仓库地址');
  assert(readme.indexOf('feature/premium-mint-ui') !== -1, 'README 应说明开发分支');
  assert(/50\s*关|50 个/.test(readme), 'README 应说明 50 关');
  assert(readme.indexOf('npm test') !== -1, 'README 应包含 npm test');
  assert(readme.indexOf('npm run validate') !== -1 || readme.indexOf('npm run check') !== -1, 'README 应包含验证/检查命令');
  const report = JSON.parse(read('doc/level-validation-report.json'));
  const summary = report.summary || report;
  assert(summary.total === 50 && summary.passed === 50, '验证报告 JSON 应记录 50/50 通过');
  const md = read('doc/level-validation-report.md');
  assert(md.indexOf('50') !== -1 && md.indexOf('全部通过') !== -1, '验证报告 Markdown 应记录 50 关全部通过');
  const delivery = read('doc/delivery-report.md');
  for (const kw of ['修改文件', '新增文件', '已知问题', '微信开发者工具', 'Git', 'BFS']) {
    assert(delivery.indexOf(kw) !== -1, '交付报告应包含: ' + kw);
  }
  const checklist = read('doc/wechat-devtools-checklist.md');
  assert(checklist.indexOf('导入') !== -1 && checklist.indexOf('AppID') !== -1, '人工检查清单应包含导入/AppID 说明');
  assert(checklist.indexOf('cli.bat') === -1 && checklist.indexOf('自动') !== -1, '清单应说明不自动操作开发者工具');
  return 'README / 架构 / 验证报告 / 交付报告 / 人工清单';
});

check('文档示例与数据口径一致', () => {
  const arch = read('doc/architecture.md');
  assert(arch.indexOf('showHint()') !== -1, '架构文档应说明 showHint() 方法名');
  assert(arch.indexOf('[[0, 2], [1, 2], [0, 1]]') !== -1, '架构文档示例 solution 应为合法最短解');
  assert(arch.indexOf('[[0, 3], [1, 0], [3, 1]]') === -1, '架构文档不应保留非法示例 solution');
  return 'hint 方法名与示例解已校正';
});

// ============================== 输出 ==============================
const failed = checks.filter((c) => !c.ok);
const width = Math.max.apply(null, checks.map((c) => c.name.length));
console.log('\n===== 倒水瓶挑战大师 · 静态检查 =====');
for (const c of checks) {
  const tag = c.ok ? 'PASS' : 'FAIL';
  console.log('[' + tag + '] ' + c.name.padEnd(width, ' ') + '  ' + c.detail);
}
console.log('\n检查项: ' + checks.length + '，通过: ' + (checks.length - failed.length) + '，失败: ' + failed.length);
if (failed.length > 0) {
  console.error('\n❌ 静态检查未通过');
  process.exitCode = 1;
} else {
  console.log('\n✅ 静态检查全部通过（未启动微信开发者工具，真机/IDE 需人工验证）');
}
