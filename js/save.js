// =============================================================
// 本地存档模块：版本管理、迁移、校验、安全读写
// 存档 key：waterSortProgress_v2；兼容迁移 waterSortProgress_v1
// 设计原则：normalizeSave 永不抛异常；任何异常数据都安全降级。
// =============================================================

'use strict';

const { starsForMoves } = require('./rating');

const SAVE_VERSION = 2;
const SAVE_KEY = 'waterSortProgress_v2';
const LEGACY_KEYS = ['waterSortProgress_v1'];
const MAX_HISTORY = 200;
const DEFAULT_SETTINGS = { sound: true, vibration: true };

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cloneTubes(tubes) {
  return (tubes || []).map((tube) => tube.slice());
}

function defaultSettings() {
  return { sound: true, vibration: true };
}

function defaultSave() {
  return {
    saveVersion: SAVE_VERSION,
    currentLevel: 0,
    completedLevels: [],
    stars: {},
    bestMoves: {},
    settings: defaultSettings(),
    inProgress: null,
    updatedAt: 0,
  };
}

function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function isInt(value) {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
}

function isSolvedState(tubes, capacity) {
  if (!Array.isArray(tubes)) return false;
  if (!isInt(capacity) || capacity <= 0) return false;
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    if (!Array.isArray(tube)) return false;
    if (tube.length === 0) continue;
    if (tube.length !== capacity) return false;
    for (let j = 1; j < tube.length; j++) {
      if (tube[j] !== tube[0]) return false;
    }
  }
  return true;
}

function colorCountsOf(tubes) {
  const counts = {};
  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    for (let j = 0; j < tube.length; j++) {
      const c = tube[j];
      counts[c] = (counts[c] || 0) + 1;
    }
  }
  return counts;
}

function sameCounts(a, b) {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (let i = 0; i < ka.length; i++) {
    if (a[ka[i]] !== b[ka[i]]) return false;
  }
  return true;
}

function getOptions(options) {
  const opts = options || {};
  const levels = Array.isArray(opts.levels) ? opts.levels : null;
  let levelCount = 0;
  if (levels) levelCount = levels.length;
  else if (isInt(opts.levelCount) && opts.levelCount > 0) levelCount = opts.levelCount;
  return { levels, levelCount };
}

/**
 * 校验并规范化 inProgress；非法返回 null。
 */
function normalizeInProgress(raw, ctx) {
  if (!isPlainObject(raw)) return null;
  const levels = ctx.levels;
  const levelCount = ctx.levelCount;

  const level = Number(raw.level);
  if (!isInt(level) || level < 0) return null;
  if (levelCount > 0 && level >= levelCount) return null;

  const levelData = levels && levels[level] ? levels[level] : null;
  const capacity = levelData && isInt(levelData.capacity) ? levelData.capacity : Number(raw.capacity);
  if (!isInt(capacity) || capacity < 4 || capacity > 6) return null;
  if (raw.capacity !== undefined && raw.capacity !== null) {
    if (!isInt(Number(raw.capacity)) || Number(raw.capacity) < 4 || Number(raw.capacity) > 6) {
      return null;
    }
  }

  if (!Array.isArray(raw.tubes) || raw.tubes.length === 0) return null;
  if (levelData && Array.isArray(levelData.tubes) && raw.tubes.length !== levelData.tubes.length) {
    return null;
  }

  const tubes = [];
  for (let i = 0; i < raw.tubes.length; i++) {
    const tube = raw.tubes[i];
    if (!Array.isArray(tube)) return null;
    if (tube.length > capacity) return null;
    const copy = [];
    for (let j = 0; j < tube.length; j++) {
      if (typeof tube[j] !== 'string' || tube[j].length === 0) return null;
      copy.push(tube[j]);
    }
    tubes.push(copy);
  }

  if (levelData && Array.isArray(levelData.tubes)) {
    const expected = colorCountsOf(levelData.tubes);
    const actual = colorCountsOf(tubes);
    if (!sameCounts(expected, actual)) return null;
  }

  const moves = Number(raw.moves);
  if (!isInt(moves) || moves < 0) return null;

  if (isSolvedState(tubes, capacity)) return null;

  // history：可选；非法则清空但保留 inProgress
  let history = [];
  if (Array.isArray(raw.history)) {
    let historyOk = true;
    const snapshots = [];
    for (let i = 0; i < raw.history.length; i++) {
      const snap = raw.history[i];
      if (!isPlainObject(snap) || !Array.isArray(snap.tubes)) {
        historyOk = false;
        break;
      }
      if (snap.tubes.length !== tubes.length) {
        historyOk = false;
        break;
      }
      const snapTubes = [];
      for (let t = 0; t < snap.tubes.length; t++) {
        const tube = snap.tubes[t];
        if (!Array.isArray(tube) || tube.length > capacity) {
          historyOk = false;
          break;
        }
        const copy = [];
        for (let j = 0; j < tube.length; j++) {
          if (typeof tube[j] !== 'string' || tube[j].length === 0) {
            historyOk = false;
            break;
          }
          copy.push(tube[j]);
        }
        if (!historyOk) break;
        snapTubes.push(copy);
      }
      if (!historyOk) break;
      if (levelData && Array.isArray(levelData.tubes)) {
        if (!sameCounts(colorCountsOf(levelData.tubes), colorCountsOf(snapTubes))) {
          historyOk = false;
          break;
        }
      }
      const snapMoves = Number(snap.moves);
      if (!isInt(snapMoves) || snapMoves < 0) {
        historyOk = false;
        break;
      }
      snapshots.push({ tubes: snapTubes, moves: snapMoves });
    }
    if (historyOk) {
      history = snapshots.slice(Math.max(0, snapshots.length - MAX_HISTORY));
    }
  }

  return {
    level,
    tubes,
    moves,
    capacity,
    history,
  };
}

/**
 * v1 → v2 迁移（旧存档结构）。
 */
function migrateSave(raw, options) {
  if (!isPlainObject(raw)) return defaultSave();
  const converted = {
    saveVersion: SAVE_VERSION,
    currentLevel: raw.currentLevel,
    completedLevels: raw.completedLevels,
    bestMoves: raw.bestMoves,
    stars: isPlainObject(raw.stars) ? raw.stars : {},
    settings: isPlainObject(raw.settings) ? raw.settings : defaultSettings(),
    inProgress: isPlainObject(raw.inProgress)
      ? Object.assign({}, raw.inProgress, {
        history: Array.isArray(raw.inProgress.history) ? raw.inProgress.history : [],
      })
      : null,
    updatedAt: raw.updatedAt,
  };
  return normalizeSave(converted, options);
}

/**
 * 规范化存档。纯函数、永不抛异常。
 */
function normalizeSave(raw, options) {
  try {
    let input = raw;
    if (typeof input === 'string') {
      if (input.length === 0) return defaultSave();
      try {
        input = JSON.parse(input);
      } catch (e) {
        return defaultSave();
      }
    }
    if (!isPlainObject(input)) return defaultSave();

    if (Number(input.saveVersion) === 1) {
      return migrateSave(input, options);
    }

    const ctx = getOptions(options);
    const levels = ctx.levels;
    const levelCount = ctx.levelCount;
    const hasRange = levelCount > 0;
    const lastIndex = hasRange ? levelCount - 1 : 0;

    let currentLevel = Number(input.currentLevel);
    if (!isInt(currentLevel)) currentLevel = 0;
    currentLevel = hasRange ? clamp(currentLevel, 0, lastIndex) : Math.max(0, currentLevel);

    // completedLevels
    const completedSet = new Set();
    if (Array.isArray(input.completedLevels)) {
      for (let i = 0; i < input.completedLevels.length; i++) {
        const n = Number(input.completedLevels[i]);
        if (!isInt(n) || n < 0) continue;
        if (hasRange && n >= levelCount) continue;
        completedSet.add(n);
      }
    }
    const completedLevels = Array.from(completedSet).sort((a, b) => a - b);

    // bestMoves：仅保留已完成关卡
    const bestMoves = {};
    if (isPlainObject(input.bestMoves)) {
      const keys = Object.keys(input.bestMoves);
      for (let i = 0; i < keys.length; i++) {
        const idx = Number(keys[i]);
        if (!isInt(idx) || idx < 0) continue;
        if (hasRange && idx >= levelCount) continue;
        if (!completedSet.has(idx)) continue;
        const n = Number(input.bestMoves[keys[i]]);
        if (isInt(n) && n > 0) bestMoves[String(idx)] = n;
      }
    }

    // stars：仅保留已完成关卡；缺失时按 bestMoves + par 推导
    const rawStars = {};
    if (isPlainObject(input.stars)) {
      const keys = Object.keys(input.stars);
      for (let i = 0; i < keys.length; i++) {
        const idx = Number(keys[i]);
        if (!isInt(idx) || idx < 0) continue;
        if (hasRange && idx >= levelCount) continue;
        if (!completedSet.has(idx)) continue;
        const s = Number(input.stars[keys[i]]);
        if (isInt(s) && s >= 1 && s <= 3) rawStars[String(idx)] = s;
      }
    }
    const stars = {};
    for (let i = 0; i < completedLevels.length; i++) {
      const idx = completedLevels[i];
      const key = String(idx);
      let s = rawStars[key];
      if (!s) {
        const bm = bestMoves[key];
        const levelData = levels && levels[idx] ? levels[idx] : null;
        if (bm && levelData && isInt(levelData.par) && levelData.par > 0) {
          s = starsForMoves(bm, levelData.par);
        } else {
          s = 1;
        }
      }
      stars[key] = s;
    }

    // settings
    const rawSettings = isPlainObject(input.settings) ? input.settings : {};
    const settings = {
      sound: typeof rawSettings.sound === 'boolean' ? rawSettings.sound : true,
      vibration: typeof rawSettings.vibration === 'boolean' ? rawSettings.vibration : true,
    };

    // inProgress
    let inProgress = normalizeInProgress(input.inProgress, ctx);
    if (inProgress) currentLevel = inProgress.level;

    let updatedAt = Number(input.updatedAt);
    if (!isFinite(updatedAt) || updatedAt < 0) updatedAt = 0;

    return {
      saveVersion: SAVE_VERSION,
      currentLevel,
      completedLevels,
      stars,
      bestMoves,
      settings,
      inProgress,
      updatedAt,
    };
  } catch (e) {
    return defaultSave();
  }
}

class SaveManager {
  constructor(storage, options) {
    this.storage = storage || null;
    this.options = options || {};
    this.levels = Array.isArray(this.options.levels) ? this.options.levels : null;
    this.levelCount = this.levels
      ? this.levels.length
      : (isInt(this.options.levelCount) ? this.options.levelCount : 0);
    this.key = this.options.key || SAVE_KEY;
    this.legacyKeys = Array.isArray(this.options.legacyKeys) ? this.options.legacyKeys : LEGACY_KEYS;
  }

  defaults() {
    return defaultSave();
  }

  _read(key) {
    if (!this.storage || typeof this.storage.getStorageSync !== 'function') {
      return { ok: false, value: undefined };
    }
    try {
      return { ok: true, value: this.storage.getStorageSync(key) };
    } catch (e) {
      return { ok: false, value: undefined, error: e };
    }
  }

  _write(key, value) {
    if (!this.storage || typeof this.storage.setStorageSync !== 'function') return false;
    try {
      this.storage.setStorageSync(key, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  _remove(key) {
    if (!this.storage || typeof this.storage.removeStorageSync !== 'function') return false;
    try {
      this.storage.removeStorageSync(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  _looksLikeSave(obj) {
    if (!isPlainObject(obj)) return false;
    return obj.saveVersion !== undefined ||
      obj.completedLevels !== undefined ||
      obj.bestMoves !== undefined ||
      obj.inProgress !== undefined ||
      obj.currentLevel !== undefined;
  }

  _isUsableRaw(raw) {
    if (raw === null || raw === undefined || raw === '') return false;
    if (typeof raw === 'string') {
      try {
        return this._looksLikeSave(JSON.parse(raw));
      } catch (e) {
        return false;
      }
    }
    return this._looksLikeSave(raw);
  }

  _opts() {
    return { levels: this.levels, levelCount: this.levelCount };
  }

  load() {
    const opts = this._opts();

    const current = this._read(this.key);
    if (current.ok && this._isUsableRaw(current.value)) {
      return normalizeSave(current.value, opts);
    }

    for (let i = 0; i < this.legacyKeys.length; i++) {
      const legacy = this._read(this.legacyKeys[i]);
      if (legacy.ok && this._isUsableRaw(legacy.value)) {
        return normalizeSave(legacy.value, opts);
      }
    }

    return defaultSave();
  }

  save(save) {
    const opts = this._opts();
    let payload;
    try {
      payload = normalizeSave(save, opts);
    } catch (e) {
      payload = defaultSave();
    }
    if (!payload.updatedAt) payload.updatedAt = Date.now();
    payload.saveVersion = SAVE_VERSION;
    return this._write(this.key, payload);
  }

  clear() {
    let ok = true;
    if (!this._remove(this.key)) ok = false;
    for (let i = 0; i < this.legacyKeys.length; i++) {
      if (!this._remove(this.legacyKeys[i])) ok = false;
    }
    return ok;
  }
}

module.exports = {
  SAVE_VERSION,
  SAVE_KEY,
  LEGACY_KEYS,
  MAX_HISTORY,
  defaultSave,
  normalizeSave,
  migrateSave,
  SaveManager,
};
