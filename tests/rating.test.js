'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  twoStarThreshold,
  starsForMoves,
  evaluateRecord,
  DEFAULT_FACTOR,
} = require('../js/rating');

test('twoStarThreshold：ceil(par * 1.5)', () => {
  assert.equal(DEFAULT_FACTOR, 1.5);
  assert.equal(twoStarThreshold(1), 2);
  assert.equal(twoStarThreshold(2), 3);
  assert.equal(twoStarThreshold(3), 5);
  assert.equal(twoStarThreshold(4), 6);
  assert.equal(twoStarThreshold(5), 8);
  assert.equal(twoStarThreshold(7), 11);
  assert.equal(twoStarThreshold(10), 15);
  assert.equal(twoStarThreshold(5, 2), 10);
});

test('twoStarThreshold：非法 par / factor 安全降级', () => {
  assert.equal(twoStarThreshold(0), 0);
  assert.equal(twoStarThreshold(-3), 0);
  assert.equal(twoStarThreshold('abc'), 0);
  assert.equal(twoStarThreshold(undefined), 0);
  assert.equal(twoStarThreshold(5, 0), 8); // 非法 factor 回退 1.5
  assert.equal(twoStarThreshold(5, 'x'), 8);
});

test('starsForMoves：三星/二星/一星边界', () => {
  const par = 10;
  assert.equal(starsForMoves(1, par), 3);
  assert.equal(starsForMoves(9, par), 3);
  assert.equal(starsForMoves(10, par), 3);
  assert.equal(starsForMoves(11, par), 2);
  assert.equal(starsForMoves(14, par), 2);
  assert.equal(starsForMoves(15, par), 2);
  assert.equal(starsForMoves(16, par), 1);
  assert.equal(starsForMoves(100, par), 1);
});

test('starsForMoves：奇数 par 的 ceil 边界', () => {
  // par=3 → 二星阈值 ceil(4.5)=5
  assert.equal(starsForMoves(3, 3), 3);
  assert.equal(starsForMoves(4, 3), 2);
  assert.equal(starsForMoves(5, 3), 2);
  assert.equal(starsForMoves(6, 3), 1);
  // par=5 → 二星阈值 ceil(7.5)=8
  assert.equal(starsForMoves(7, 5), 2);
  assert.equal(starsForMoves(8, 5), 2);
  assert.equal(starsForMoves(9, 5), 1);
});

test('starsForMoves：非法输入不抛异常且至少 1 星', () => {
  assert.equal(starsForMoves(10, 0), 1);
  assert.equal(starsForMoves(10, -1), 1);
  assert.equal(starsForMoves(10, undefined), 1);
  assert.equal(starsForMoves(10, 'abc'), 1);
  assert.equal(starsForMoves(-1, 10), 1);
  assert.equal(starsForMoves('abc', 10), 1);
  assert.equal(starsForMoves(NaN, 10), 1);
});

test('evaluateRecord：首次通关', () => {
  const r = evaluateRecord(null, 12, 10);
  assert.equal(r.stars, 2);
  assert.equal(r.bestMoves, 12);
  assert.equal(r.bestStars, 2);
  assert.equal(r.isNewBest, true);
  assert.equal(r.firstClear, true);
});

test('evaluateRecord：更好成绩更新最佳', () => {
  const r = evaluateRecord({ bestMoves: 12, bestStars: 2 }, 9, 10);
  assert.equal(r.stars, 3);
  assert.equal(r.bestMoves, 9);
  assert.equal(r.bestStars, 3);
  assert.equal(r.isNewBest, true);
  assert.equal(r.firstClear, false);
});

test('evaluateRecord：更差成绩不覆盖历史最佳', () => {
  const r = evaluateRecord({ bestMoves: 9, bestStars: 3 }, 20, 10);
  assert.equal(r.stars, 1);
  assert.equal(r.bestMoves, 9);
  assert.equal(r.bestStars, 3);
  assert.equal(r.isNewBest, false);
  assert.equal(r.firstClear, false);
});

test('evaluateRecord：相同步数不算新纪录', () => {
  const r = evaluateRecord({ bestMoves: 9, bestStars: 3 }, 9, 10);
  assert.equal(r.stars, 3);
  assert.equal(r.bestMoves, 9);
  assert.equal(r.bestStars, 3);
  assert.equal(r.isNewBest, false);
});

test('evaluateRecord：历史最佳星级与本次取较大值', () => {
  const r = evaluateRecord({ bestMoves: 5, bestStars: 2 }, 8, 5);
  assert.equal(r.stars, 2);
  assert.equal(r.bestMoves, 5);
  assert.equal(r.bestStars, 2);
  assert.equal(r.isNewBest, false);
});

test('evaluateRecord：prev 字段非法时安全降级', () => {
  const r1 = evaluateRecord({ bestMoves: 'bad', bestStars: 99 }, 6, 5);
  assert.equal(r1.stars, 2);
  assert.equal(r1.bestMoves, 6);
  assert.equal(r1.bestStars, 2);
  assert.equal(r1.firstClear, true);

  const r2 = evaluateRecord({ bestMoves: 0, bestStars: -1 }, 6, 5);
  assert.equal(r2.firstClear, true);
  assert.equal(r2.bestMoves, 6);
  assert.equal(r2.bestStars, 2);

  const r3 = evaluateRecord(null, 6, 0);
  assert.equal(r3.stars, 1);
  assert.equal(r3.bestMoves, 6);
  assert.equal(r3.bestStars, 1);
});
