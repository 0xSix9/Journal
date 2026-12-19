import { localDate, type Trade } from "./model.ts";
export type Settings = {
  startingBalance: number | null;
  dailyRiskLimit: number | null;
};
export const defaultSettings: Settings = {
  startingBalance: null,
  dailyRiskLimit: null,
};
export function performance(
  trades: Trade[],
  startingBalance: number | null = null,
) {
  const closed = trades.filter((t) => t.outcome !== "Open" && t.pnl !== null);
  const profit = closed.reduce((s, t) => s + Math.max(0, t.pnl!), 0);
  const loss = closed.reduce((s, t) => s + Math.min(0, t.pnl!), 0);
  const byDay = new Map<string, number>();
  for (const t of closed) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.pnl!);
  let net = 0,
    peak = startingBalance ?? 0,
    maxDrawdown = 0,
    maxDrawdownPct = 0;
  const curve = [{ date: "", value: startingBalance ?? 0 }];
  for (const [date, pnl] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    net += pnl;
    const value = (startingBalance ?? 0) + net;
    peak = Math.max(peak, value);
    const dd = peak - value;
    maxDrawdown = Math.max(maxDrawdown, dd);
    if (startingBalance !== null && peak > 0)
      maxDrawdownPct = Math.max(maxDrawdownPct, (dd / peak) * 100);
    curve.push({ date, value });
  }
  const validR = closed.filter((t) => t.risk > 0);
  return {
    closed: closed.length,
    profit,
    loss,
    net: profit + loss,
    curve,
    maxDrawdown,
    maxDrawdownPct: startingBalance !== null ? maxDrawdownPct : null,
    profitFactor: loss < 0 ? profit / -loss : null,
    expectancy: closed.length ? (profit + loss) / closed.length : null,
    averageR: validR.length
      ? validR.reduce((s, t) => s + t.pnl! / t.risk, 0) / validR.length
      : null,
    winRate: closed.length
      ? (closed.filter((t) => t.pnl! > 0).length / closed.length) * 100
      : null,
  };
}
export function dailyRisk(trades: Trade[], date: string, excludeId = "") {
  return trades
    .filter((t) => t.date === date && (!excludeId || t.id !== excludeId))
    .reduce((s, t) => s + t.risk, 0);
}
export function positionSize(
  balance: number,
  percent: number,
  entry: number,
  stop: number,
  valuePerUnit: number,
) {
  if (
    ![balance, percent, entry, stop, valuePerUnit].every(
      (v) => Number.isFinite(v) && v > 0,
    ) ||
    entry === stop ||
    percent > 100
  )
    return null;
  const risk = (balance * percent) / 100,
    quantity = risk / (Math.abs(entry - stop) * valuePerUnit);
  return Number.isFinite(quantity) ? { risk, quantity } : null;
}
export function monthDays(anchor: string) {
  const [y, m] = anchor.split("-").map(Number);
  const first = new Date(y, m - 1, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(y, m, 0, 12).getDate();
  return {
    offset,
    days: Array.from({ length: count }, (_, i) =>
      localDate(new Date(y, m - 1, i + 1, 12)),
    ),
  };
}
