export type Trade = {
  id: string;
  symbol: string;
  direction: "Long" | "Short";
  date: string;
  entry: number;
  stop: number;
  target: number;
  risk: number;
  pnl: number | null;
  pnlSource: "Actual" | "Estimated";
  outcome: "Open" | "TP" | "SL" | "Manual";
};
export type Period = "week" | "month" | "year";
export function localDate(d = new Date()) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}
function parseDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}
export function bounds(period: Period, anchor: string): [string, string] {
  const start = parseDate(anchor);
  if (period === "week")
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  if (period === "month") start.setDate(1);
  if (period === "year") start.setMonth(0, 1);
  const end = new Date(start);
  if (period === "week") end.setDate(end.getDate() + 7);
  if (period === "month") end.setMonth(end.getMonth() + 1);
  if (period === "year") end.setFullYear(end.getFullYear() + 1);
  return [localDate(start), localDate(end)];
}
export function shift(period: Period, anchor: string, n: number) {
  let result = anchor;
  for (let i = 0; i < Math.abs(n); i++) {
    const [start, end] = bounds(period, result);
    if (n > 0) result = end;
    else {
      const d = parseDate(start);
      d.setDate(d.getDate() - 1);
      result = bounds(period, localDate(d))[0];
    }
  }
  return result;
}
export function summarize(trades: Trade[]) {
  const closed = trades.filter((t) => t.outcome !== "Open");
  const profit = closed.reduce((s, t) => s + Math.max(0, t.pnl ?? 0), 0);
  const loss = closed.reduce((s, t) => s + Math.min(0, t.pnl ?? 0), 0);
  return {
    count: trades.length,
    closed: closed.length,
    open: trades.length - closed.length,
    tp: closed.filter((t) => t.outcome === "TP").length,
    sl: closed.filter((t) => t.outcome === "SL").length,
    profit,
    loss,
    net: profit + loss,
    risk: trades.reduce((s, t) => s + t.risk, 0),
    wins: closed.filter((t) => (t.pnl ?? 0) > 0).length,
  };
}

export function calculatePlan(
  entry: number,
  stop: number,
  target: number,
  risk: number,
) {
  if (![entry, stop, target].every((v) => Number.isFinite(v) && v > 0))
    return null;
  const direction =
    stop < entry && target > entry
      ? ("Long" as const)
      : stop > entry && target < entry
        ? ("Short" as const)
        : null;
  if (!direction) return null;
  const distance = Math.abs(entry - stop);
  const rewardDistance = Math.abs(target - entry);
  const ratio = rewardDistance / distance;
  const profit = Number.isFinite(risk) && risk > 0 ? risk * ratio : null;
  if (!Number.isFinite(ratio) || (profit !== null && !Number.isFinite(profit)))
    return null;
  return {
    direction,
    ratio,
    riskPercent: (distance / entry) * 100,
    rewardPercent: (rewardDistance / entry) * 100,
    profit,
    loss: profit === null ? null : -risk,
  };
}
