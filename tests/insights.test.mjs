import test from "node:test";
import assert from "node:assert/strict";
import {
  performance,
  dailyRisk,
  positionSize,
  monthDays,
} from "../src/insights.ts";
const t = (date, pnl, risk = 10, outcome = "Manual", id = date) => ({
  id,
  date,
  pnl,
  risk,
  outcome,
  pnlSource: "Actual",
});
test("performance uses daily equity and excludes open positions", () => {
  const p = performance(
    [
      t("2026-01-01", 50),
      t("2026-01-02", -30),
      t("2026-01-02", 10),
      t("2026-01-03", -40),
      t("2026-01-04", null, 20, "Open"),
    ],
    1000,
  );
  assert.equal(p.net, -10);
  assert.equal(p.maxDrawdown, 60);
  assert.equal(p.profitFactor, 60 / 70);
  assert.equal(p.expectancy, -2.5);
  assert.equal(p.averageR, -0.25);
  assert.equal(p.curve.at(-1).value, 990);
  assert.equal(p.maxDrawdownPct, (60 / 1050) * 100);
});
test("risk guard excludes edited record", () => {
  const trades = [
    t("2026-01-01", 20, 10, "TP", "a"),
    t("2026-01-01", null, 15, "Open", "b"),
  ];
  assert.equal(dailyRisk(trades, "2026-01-01"), 25);
  assert.equal(dailyRisk(trades, "2026-01-01", "a"), 15);
});
test("sizing requires explicit instrument value", () => {
  assert.deepEqual(positionSize(10000, 1, 100, 95, 2), {
    risk: 100,
    quantity: 10,
  });
  assert.equal(positionSize(10000, 1, 100, 100, 2), null);
  assert.equal(positionSize(10000, 1, 100, 95, 0), null);
});
test("calendar handles leap years", () => {
  assert.equal(monthDays("2028-02-01").days.length, 29);
  assert.equal(monthDays("2026-02-01").days.length, 28);
});
