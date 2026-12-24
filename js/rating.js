// =============================================================
// 三星评价模块：纯函数，零依赖
// 规则：moves <= par → 3 星；moves <= ceil(par * 1.5) → 2 星；否则 1 星
// =============================================================

'use strict';

const DEFAULT_FACTOR = 1.5;

/**
 * 二星阈值：ceil(par * factor)。
 * par 非法时返回 0（调用方会因此只给 1 星）。
 */
function twoStarThreshold(par, factor) {
  const p = Number(par);
  let f = Number(factor);
  if (!isFinite(f) || f <= 0) f = DEFAULT_FACTOR;
  if (!isFinite(p) || p <= 0) return 0;
  return Math.ceil(p * f);
}

/**
 * 根据步数计算星级：3 / 2 / 1。
 * 任何非法输入都安全降级为 1 星，不抛异常。
 */
function starsForMoves(moves, par, factor) {
  const p = Number(par);
  const m = Number(moves);
  if (!isFinite(p) || p <= 0) return 1;
  if (!isFinite(m) || m < 0) return 1;
  if (m <= p) return 3;
  if (m <= twoStarThreshold(p, factor)) return 2;
  return 1;
}

/**
 * 计算本次成绩与历史最佳。
 * prev: { bestMoves?: number|null, bestStars?: number|null } | null
 * 返回：{ stars, bestMoves, bestStars, isNewBest, firstClear }
 * - 更差成绩不得覆盖历史最佳步数/星级。
 * - bestStars 取历史与本次较大值。
 */
function evaluateRecord(prev, moves, par, factor) {
  const m = Number(moves);
  const moveCount = isFinite(m) && m >= 0 ? Math.floor(m) : 0;
  const stars = starsForMoves(moveCount, par, factor);

  const hasPrevMoves = prev && typeof prev.bestMoves === 'number' &&
    isFinite(prev.bestMoves) && prev.bestMoves > 0;
  const prevBestMoves = hasPrevMoves ? Math.floor(prev.bestMoves) : null;

  let prevBestStars = 0;
  if (prev && typeof prev.bestStars === 'number' && isFinite(prev.bestStars)) {
    const s = Math.floor(prev.bestStars);
    if (s >= 1 && s <= 3) prevBestStars = s;
  }

  const firstClear = prevBestMoves === null;
  const isNewBest = firstClear || moveCount < prevBestMoves;
  const bestMoves = isNewBest ? moveCount : prevBestMoves;
  const bestStars = Math.max(prevBestStars, stars);

  return {
    stars,
    bestMoves,
    bestStars,
    isNewBest,
    firstClear,
  };
}

module.exports = {
  DEFAULT_FACTOR,
  twoStarThreshold,
  starsForMoves,
  evaluateRecord,
};
