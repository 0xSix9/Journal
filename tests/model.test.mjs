import test from "node:test";
import assert from "node:assert/strict";
import { bounds, shift, summarize } from "../src/model.ts";
test("Gregorian month and year boundaries", () => {
  assert.deepEqual(bounds("month", "2026-03-25"), ["2026-03-01", "2026-04-01"]);
  assert.deepEqual(bounds("year", "2026-03-25"), ["2026-01-01", "2027-01-01"]);
  assert.equal(shift("month", "2026-03-25", -1), "2026-02-01");
  assert.deepEqual(bounds("month", "2028-02-29"), ["2028-02-01", "2028-03-01"]);
});
test("week starts Monday and crosses year boundaries", () => {
  assert.deepEqual(bounds("week", "2026-01-01"), ["2025-12-29", "2026-01-05"]);
  assert.equal(shift("year", "2026-12-31", 1), "2027-01-01");
});
test("open trades excluded from realized results", () => {
  const s = summarize([
    { outcome: "TP", pnl: 50, risk: 10 },
    { outcome: "SL", pnl: -20, risk: 10 },
    { outcome: "Open", pnl: null, risk: 5 },
  ]);
  assert.equal(s.net, 30);
  assert.equal(s.tp, 1);
  assert.equal(s.sl, 1);
  assert.equal(s.open, 1);
  assert.equal(s.risk, 25);
});
import { calculatePlan } from "../src/model.ts";
test("long and short plans calculate risk and reward", () => {
  const long = calculatePlan(100, 95, 115, 50);
  assert.equal(long.direction, "Long");
  assert.equal(long.ratio, 3);
  assert.equal(long.profit, 150);
  assert.equal(long.loss, -50);
  const short = calculatePlan(100, 105, 90, 25);
  assert.equal(short.direction, "Short");
  assert.equal(short.ratio, 2);
  assert.equal(short.profit, 50);
});
test("invalid levels and missing risk do not produce dollar estimates", () => {
  assert.equal(calculatePlan(100, 100, 110, 20), null);
  assert.equal(calculatePlan(100, 90, 95, 20), null);
  assert.equal(calculatePlan(NaN, 90, 110, 20), null);
  assert.equal(calculatePlan(100, 90, 120, 0).profit, null);
});
