import { useState, type ReactNode, type FormEvent } from "react";
import {
  bounds,
  shift,
  localDate,
  summarize,
  type Trade,
  type Period,
} from "./model";
import {
  performance,
  dailyRisk,
  monthDays,
  positionSize,
  type Settings,
} from "./insights";
import { cash, dollars, precision, numbers, dateLabel, tone } from "./format";
import { Glyph, Mark } from "./ui";
import { TradeMenu } from "./TradeMenu";

export function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panelhead">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Stat({
  label,
  value,
  detail,
  color = "",
}: {
  label: string;
  value: string | number;
  detail: string;
  color?: string;
}) {
  return (
    <div className="stat">
      <div className="statlabel">{label}</div>
      <div className={"statvalue " + color}>{value}</div>
      <div className="sub">{detail}</div>
    </div>
  );
}
function Stats({
  trades,
  settings,
  showBalance = false,
}: {
  trades: Trade[];
  settings: Settings;
  showBalance?: boolean;
}) {
  const p = performance(trades, settings.startingBalance);
  const est = trades.some((t) => t.pnlSource === "Estimated");
  return (
    <div className={"stats " + (showBalance ? "hasbalance" : "")}>
      {showBalance && (
        <Stat
          label="Account balance"
          value={
            settings.startingBalance === null
              ? "—"
              : dollars(settings.startingBalance + p.net)
          }
          detail={
            settings.startingBalance === null
              ? "Set starting balance in Risk tools"
              : "Starting balance + P&L"
          }
        />
      )}
      <Stat
        label="Net P&L"
        value={cash(p.net)}
        color={tone(p.net)}
        detail={est ? "Includes estimates" : "Closed trades"}
      />
      <Stat
        label="Total trades"
        value={trades.length}
        detail={trades.length - p.closed + " open"}
      />
      <Stat
        label="Win rate"
        value={p.winRate === null ? "—" : numbers.format(p.winRate) + "%"}
        detail="Of closed trades"
      />
      <Stat
        label="Max drawdown"
        value={p.closed ? dollars(p.maxDrawdown) : "—"}
        detail="Daily peak to trough"
      />
    </div>
  );
}
export function EquityChart({
  trades,
  settings,
}: {
  trades: Trade[];
  settings: Settings;
}) {
  const p = performance(trades, settings.startingBalance);
  const values = p.curve.map((v) => v.value);
  const min = Math.min(...values),
    max = Math.max(...values),
    range = max - min || 1;
  const x = (i: number) => 45 + (i / Math.max(1, values.length - 1)) * 490;
  const y = (v: number) => 173 - ((v - min) / range) * 145;
  const points = values.map((v, i) => x(i) + "," + y(v)).join(" ");
  return (
    <div className="equity">
      {p.closed === 0 ? (
        <div className="chartempty">
          <Glyph name="chart" size={25} />
          <b>No closed trades yet</b>
          <span>Your equity curve will appear here.</span>
        </div>
      ) : (
        <svg
          viewBox="0 0 570 205"
          preserveAspectRatio="none"
          role="img"
          aria-label="Daily cumulative equity curve"
        >
          {[28, 64, 101, 137, 173].map((v) => (
            <line
              key={v}
              x1="45"
              x2="540"
              y1={v}
              y2={v}
              stroke="#333"
              strokeDasharray="3 4"
            />
          ))}
          <text x="3" y="22" fill="#aaa" fontSize="10">
            {dollars(max)}
          </text>
          <polyline
            points={points}
            fill="none"
            stroke="#e5e5e5"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          {p.curve.slice(1).map((v, i) => (
            <circle
              key={v.date}
              cx={x(i + 1)}
              cy={y(v.value)}
              r="3"
              fill="#eee"
            >
              <title>
                {v.date}: {dollars(v.value)}
              </title>
            </circle>
          ))}
          <text x="45" y="198" fill="#888" fontSize="10">
            {p.curve[1]?.date}
          </text>
          <text x="540" y="198" textAnchor="end" fill="#888" fontSize="10">
            {p.curve.at(-1)?.date}
          </text>
        </svg>
      )}
    </div>
  );
}
export function Ledger({
  trades,
  onEdit,
  onRequestDelete,
  compact = false,
}: {
  trades: Trade[];
  onEdit: (t: Trade) => void;
  onRequestDelete: (t: Trade) => void;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const list = trades
    .filter((t) => t.symbol.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date));
  const shown = compact ? list.slice(0, 6) : list;
  return (
    <Panel
      title={compact ? "Recent trades" : "Trade history"}
      subtitle="Select a trade to edit, or use its menu for actions."
      action={
        !compact && (
          <input
            className="search"
            placeholder="Search symbol"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )
      }
    >
      {!shown.length ? (
        <div className="empty">
          <Glyph name="journal" size={25} />
          <b>No trades found</b>
          <p>Recorded trades will appear here.</p>
        </div>
      ) : (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                {[
                  "Symbol",
                  "Direction",
                  "Date",
                  "Entry",
                  "TP",
                  "SL",
                  "Risk",
                  "Outcome",
                  "P&L",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.id} onClick={() => onEdit(t)}>
                  <td>
                    <button className="symbol" onClick={() => onEdit(t)}>
                      {t.symbol}
                    </button>
                  </td>
                  <td>
                    <span className="pill">{t.direction}</span>
                  </td>
                  <td>{dateLabel(t.date)}</td>
                  <td>{t.entry}</td>
                  <td>{t.target}</td>
                  <td>{t.stop}</td>
                  <td>{dollars(t.risk)}</td>
                  <td>
                    <span className="outcome">
                      <Mark
                        value={
                          t.outcome === "TP" ? 1 : t.outcome === "SL" ? -1 : 0
                        }
                      />
                      {
                        {
                          Open: "Open",
                          TP: "Take profit",
                          SL: "Stop loss",
                          Manual: "Manual",
                        }[t.outcome]
                      }
                    </span>
                  </td>
                  <td className={tone(t.pnl ?? 0)}>
                    {t.pnl === null ? "—" : cash(t.pnl)}
                    {t.pnlSource === "Estimated" && (
                      <small className="estimateTag">Est.</small>
                    )}
                  </td>
                  <td
                    className="actioncell"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <TradeMenu
                      trade={t}
                      onEdit={onEdit}
                      onDelete={onRequestDelete}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
export function RiskStatus({
  trades,
  settings,
  date = localDate(),
}: {
  trades: Trade[];
  settings: Settings;
  date?: string;
}) {
  const used = dailyRisk(trades, date),
    limit = settings.dailyRiskLimit;
  const pct = limit ? (used / limit) * 100 : 0;
  return (
    <div className="riskstatus">
      <div className="planhead">
        <span>{dollars(used)} planned</span>
        <b>{limit ? dollars(limit) + " limit" : "No limit set"}</b>
      </div>
      {limit && (
        <>
          <div className="track">
            <i
              className={"bar " + (pct > 100 ? "loss" : "neutral")}
              style={{ width: Math.min(100, pct) + "%" }}
            />
          </div>
          <p className={pct > 100 ? "loss" : "hint"}>
            {pct > 100
              ? "Daily risk limit exceeded by " + dollars(used - limit)
              : dollars(limit - used) + " remaining"}
          </p>
        </>
      )}
      {!limit && <p className="hint">Set a daily risk limit in Risk tools.</p>}
    </div>
  );
}
export function Dashboard({
  trades,
  settings,
  onEdit,
  onRequestDelete,
  onTrades,
  onRisk,
}: {
  trades: Trade[];
  settings: Settings;
  onEdit: (t: Trade) => void;
  onRequestDelete: (t: Trade) => void;
  onTrades: () => void;
  onRisk: () => void;
}) {
  return (
    <>
      <Stats trades={trades} settings={settings} showBalance />
      <div className="viewgrid">
        <Panel
          title="Equity curve"
          subtitle={
            settings.startingBalance
              ? "Starting balance + recorded P&L"
              : "Cumulative P&L · starting at zero"
          }
        >
          <EquityChart trades={trades} settings={settings} />
        </Panel>
        <Panel
          title="Daily risk guard"
          subtitle="Today's recorded risk"
          action={
            <button className="btn" onClick={onRisk}>
              Configure
            </button>
          }
        >
          <RiskStatus trades={trades} settings={settings} />
        </Panel>
      </div>
      <Ledger
        trades={trades}
        onEdit={onEdit}
        onRequestDelete={onRequestDelete}
        compact
      />
      <button className="btn sectionaction" onClick={onTrades}>
        View all trades →
      </button>
    </>
  );
}
export function Analytics({
  trades,
  settings,
  onEdit,
  onRequestDelete,
}: {
  trades: Trade[];
  settings: Settings;
  onEdit: (t: Trade) => void;
  onRequestDelete: (t: Trade) => void;
}) {
  const [period, setPeriod] = useState<Period>("month"),
    [anchor, setAnchor] = useState(localDate());
  const [start, end] = bounds(period, anchor);
  const filtered = trades.filter((t) => t.date >= start && t.date < end);
  const prior = trades.filter((t) => t.date < start);
  const periodSettings: Settings = {
    ...settings,
    startingBalance:
      settings.startingBalance === null
        ? null
        : settings.startingBalance + performance(prior).net,
  };
  const p = performance(filtered, periodSettings.startingBalance),
    s = summarize(filtered);
  const last = new Date(end + "T12:00:00");
  last.setDate(last.getDate() - 1);
  return (
    <>
      <div className="periodbar">
        <div className="segments">
          {(["week", "month", "year"] as const).map((k) => (
            <button
              key={k}
              className={period === k ? "chosen" : ""}
              onClick={() => setPeriod(k)}
            >
              {k[0].toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
        <div className="range">
          <button
            className="icon"
            aria-label="Previous period"
            onClick={() => setAnchor(shift(period, anchor, -1))}
          >
            ‹
          </button>
          <span>
            {dateLabel(start)} – {dateLabel(localDate(last))}
          </span>
          <button
            className="icon"
            aria-label="Next period"
            onClick={() => setAnchor(shift(period, anchor, 1))}
          >
            ›
          </button>
        </div>
        <button className="btn" onClick={() => setAnchor(localDate())}>
          Today
        </button>
      </div>
      <Stats trades={filtered} settings={periodSettings} />
      <div className="viewgrid">
        <Panel title="Period equity" subtitle="Daily cumulative P&L">
          <EquityChart trades={filtered} settings={periodSettings} />
        </Panel>
        <Panel
          title="Performance metrics"
          subtitle="Closed trades · estimates included"
        >
          <div className="metricrows">
            {[
              [
                "Profit factor",
                p.profitFactor === null
                  ? p.profit > 0
                    ? "∞"
                    : "—"
                  : precision.format(p.profitFactor),
              ],
              ["Expectancy", p.expectancy === null ? "—" : cash(p.expectancy)],
              [
                "Average R",
                p.averageR === null ? "—" : precision.format(p.averageR) + "R",
              ],
              ["Gross profit", cash(p.profit)],
              ["Gross loss", cash(p.loss)],
              ["Take profit / Stop loss", s.tp + " / " + s.sl],
              ...(p.maxDrawdownPct === null
                ? []
                : [["Max drawdown %", numbers.format(p.maxDrawdownPct) + "%"]]),
            ].map(([k, v]) => (
              <div className="metricrow" key={k}>
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Ledger
        trades={filtered}
        onEdit={onEdit}
        onRequestDelete={onRequestDelete}
        compact
      />
    </>
  );
}
export function CalendarView({
  trades,
  onEdit,
  onRequestDelete,
}: {
  trades: Trade[];
  onEdit: (t: Trade) => void;
  onRequestDelete: (t: Trade) => void;
}) {
  const [anchor, setAnchor] = useState(localDate()),
    [selected, setSelected] = useState(localDate());
  const { offset, days } = monthDays(anchor);
  function move(n: number) {
    const d = shift("month", anchor, n);
    setAnchor(d);
    setSelected(d);
  }
  return (
    <>
      <Panel
        title={new Intl.DateTimeFormat("en-US", {
          month: "long",
          year: "numeric",
        }).format(new Date(anchor + "T12:00:00"))}
        subtitle="Daily P&L · trade date"
        action={
          <div className="actions">
            <button className="btn" onClick={() => move(-1)}>
              ‹
            </button>
            <button className="btn" onClick={() => move(1)}>
              ›
            </button>
            <button
              className="btn"
              onClick={() => {
                setAnchor(localDate());
                setSelected(localDate());
              }}
            >
              Today
            </button>
          </div>
        }
      >
        <div className="calendargrid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div className="weekday" key={d}>
              {d}
            </div>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <div className="calblank" key={"blank" + i} />
          ))}
          {days.map((d) => {
            const ts = trades.filter((t) => t.date === d),
              s = summarize(ts);
            return (
              <button
                key={d}
                className={"calday " + (selected === d ? "selected" : "")}
                onClick={() => setSelected(d)}
              >
                <span>{Number(d.slice(-2))}</span>
                {s.closed > 0 && <b className={tone(s.net)}>{cash(s.net)}</b>}
                {ts.length > 0 && <small>{ts.length} trades</small>}
              </button>
            );
          })}
        </div>
      </Panel>
      <div className="sectionaction">
        <Panel
          title={dateLabel(selected)}
          subtitle={
            "Daily P&L · " +
            cash(summarize(trades.filter((t) => t.date === selected)).net)
          }
        >
          <Ledger
            trades={trades.filter((t) => t.date === selected)}
            onEdit={onEdit}
            onRequestDelete={onRequestDelete}
            compact
          />
        </Panel>
      </div>
    </>
  );
}
export function RiskTools({
  trades,
  settings,
  onSave,
  onNew,
}: {
  trades: Trade[];
  settings: Settings;
  onSave: (s: Settings) => Promise<void>;
  onNew: (v: Partial<Trade>) => void;
}) {
  const [balance, setBalance] = useState(
      String(settings.startingBalance ?? ""),
    ),
    [limit, setLimit] = useState(String(settings.dailyRiskLimit ?? ""));
  const [calcBalance, setCalcBalance] = useState(
    String(
      settings.startingBalance === null
        ? ""
        : settings.startingBalance + performance(trades).net,
    ),
  );
  const [pct, setPct] = useState("1"),
    [entry, setEntry] = useState(""),
    [stop, setStop] = useState(""),
    [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const size = positionSize(
    Number(calcBalance),
    Number(pct),
    Number(entry),
    Number(stop),
    Number(value),
  );
  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await onSave({
        startingBalance: balance ? Number(balance) : null,
        dailyRiskLimit: limit ? Number(limit) : null,
      });
      setMessage("Settings saved.");
    } catch (e) {
      setMessage(String(e));
    }
  }
  return (
    <div className="viewgrid riskgrid">
      <Panel
        title="Position size calculator"
        subtitle="Enter instrument specifications to calculate quantity."
      >
        <div className="toolbody fields">
          {[
            ["Account balance (USD)", calcBalance, setCalcBalance],
            ["Risk (%)", pct, setPct],
            ["Entry price", entry, setEntry],
            ["Stop price", stop, setStop],
            ["USD per price unit per quantity", value, setValue],
          ].map(([l, v, set]) => (
            <label key={l as string}>
              {l as string}
              <input
                type="number"
                min="0"
                step="any"
                value={v as string}
                onChange={(e) => (set as (v: string) => void)(e.target.value)}
              />
            </label>
          ))}
          <p className="hint full">
            Quantity = risk budget ÷ (price distance × USD value per price unit
            per quantity). Check your instrument specifications and round to a
            valid lot size.
          </p>
          <div className="estimateLine full">
            <span>Risk budget</span>
            <b>{size ? dollars(size.risk) : "—"}</b>
          </div>
          <div className="estimateLine full">
            <span>Position quantity</span>
            <b>{size ? precision.format(size.quantity) : "—"}</b>
          </div>
          <button
            className="btn primary"
            disabled={!size}
            onClick={() =>
              size &&
              onNew({
                entry: Number(entry),
                stop: Number(stop),
                risk: size.risk,
              })
            }
          >
            Use in new trade
          </button>
        </div>
      </Panel>
      <div>
        <Panel
          title="Risk settings"
          subtitle="Optional local limits and starting balance."
        >
          <form className="toolbody fields" onSubmit={save}>
            <label className="full">
              Starting balance (USD)
              <input
                type="number"
                min="0.01"
                step="any"
                value={balance}
                placeholder="Not set"
                onChange={(e) => setBalance(e.target.value)}
              />
            </label>
            <label className="full">
              Daily risk limit (USD)
              <input
                type="number"
                min="0.01"
                step="any"
                value={limit}
                placeholder="Not set"
                onChange={(e) => setLimit(e.target.value)}
              />
            </label>
            <button className="btn primary">Save settings</button>
            {message && <p className="hint full">{message}</p>}
          </form>
        </Panel>
        <div className="sectionaction">
          <Panel
            title="Today's risk guard"
            subtitle="Sum of planned risk for trades dated today."
          >
            <RiskStatus trades={trades} settings={settings} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
export function TradePreview({
  entry,
  stop,
  target,
  direction,
}: {
  entry: number;
  stop: number;
  target: number;
  direction: "Long" | "Short";
}) {
  const high = Math.max(stop, target),
    low = Math.min(stop, target);
  const y = (price: number) => 14 + ((high - price) / (high - low)) * 92;
  const ey = y(entry),
    ty = y(target),
    sy = y(stop);
  return (
    <div className="tradepreview">
      <svg
        viewBox="0 0 470 122"
        role="img"
        aria-label={direction + " trade price levels"}
      >
        <rect
          x="8"
          y={Math.min(ey, ty)}
          width="285"
          height={Math.abs(ey - ty)}
          fill="#22c55e"
          opacity=".1"
        />
        <rect
          x="8"
          y={Math.min(ey, sy)}
          width="285"
          height={Math.abs(ey - sy)}
          fill="#ef4444"
          opacity=".1"
        />
        {(
          [
            [ty, "TP", target, "#22c55e"],
            [ey, "Entry", entry, "#ddd"],
            [sy, "SL", stop, "#ef4444"],
          ] as const
        ).map(([pos, label, price, color]) => (
          <g key={label}>
            <line
              x1="8"
              x2="300"
              y1={pos}
              y2={pos}
              stroke={color}
              strokeWidth="1.5"
              strokeDasharray={label === "Entry" ? "0" : "4 3"}
            />
            <text x="311" y={pos + 4} fill={color} fontSize="12">
              {label} · {precision.format(price)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
