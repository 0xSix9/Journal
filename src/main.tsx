import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { localDate, calculatePlan, type Trade } from "./model";
import "./style.css";
import { precision, dollars, cash, tone } from "./format";
import { Glyph } from "./ui";
import { DeleteDialog } from "./TradeMenu";
import { type Settings, defaultSettings, dailyRisk } from "./insights";
import {
  Dashboard,
  Analytics,
  CalendarView,
  RiskTools,
  Ledger,
  TradePreview,
} from "./views";
const now = () => localDate();
const emptyTrade = (risk = 0): Trade => ({
  id: "",
  symbol: "",
  direction: "Long",
  date: now(),
  entry: 0,
  stop: 0,
  target: 0,
  risk,
  pnl: null,
  pnlSource: "Actual",
  outcome: "Open",
});
const outcomes = {
  Open: "Open",
  TP: "Take Profit",
  SL: "Stop Loss",
  Manual: "Manual Exit",
};
function Editor({
  trade,
  onClose,
  onSaved,
  onDelete,
  settings,
  trades,
}: {
  trade: Trade;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  settings: Settings;
  trades: Trade[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [v, setV] = useState<Trade>(structuredClone(trade));
  const [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  const set = (k: keyof Trade, val: unknown) =>
    setV((x) => ({ ...x, [k]: val }));
  const plan = calculatePlan(v.entry, v.stop, v.target, v.risk);
  const canEstimate = v.outcome === "TP" || v.outcome === "SL";
  const estimated = canEstimate && v.pnlSource === "Estimated";
  const estimate =
    plan && plan.profit !== null
      ? v.outcome === "TP"
        ? plan.profit
        : plan.loss
      : null;
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !busy) {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onClose, busy]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (!plan || !v.risk || !Number.isFinite(v.risk)) {
      setErr("Enter valid prices and a positive USD risk.");
      return;
    }
    if (estimated && estimate === null) {
      setErr("Unable to calculate the estimate.");
      return;
    }
    setBusy(true);
    try {
      await invoke("save", {
        trade: {
          ...v,
          direction: plan.direction,
          pnl: v.outcome === "Open" ? null : estimated ? estimate : v.pnl,
          pnlSource: estimated ? "Estimated" : "Actual",
        },
      });
      await onSaved();
      onClose();
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  }
  function outcome(value: Trade["outcome"]) {
    if (value === v.outcome) return;
    setV((x) => ({
      ...x,
      outcome: value,
      pnl: null,
      pnlSource: value === "TP" || value === "SL" ? "Estimated" : "Actual",
    }));
  }
  return (
    <div className="shade">
      <form ref={formRef} className="modal" onSubmit={submit}>
        <div className="modalhead">
          <div>
            <span className="eyebrow">TRADE ENTRY</span>
            <h2>{v.id ? "Edit trade" : "New trade"}</h2>
          </div>
          <button
            type="button"
            className="icon"
            onClick={onClose}
            aria-label="Close"
          >
            <Glyph name="close" />
          </button>
        </div>
        <div className="formbody">
          <div className="fields">
            <label>
              Symbol
              <input
                autoFocus
                placeholder="e.g. XAUUSD"
                maxLength={40}
                required
                value={v.symbol}
                onChange={(e) => set("symbol", e.target.value.toUpperCase())}
              />
            </label>
            <label>
              Trade date
              <input
                type="date"
                required
                value={v.date}
                onChange={(e) => set("date", e.target.value)}
              />
            </label>
            {(
              [
                ["entry", "Entry price"],
                ["target", "Take profit (TP)"],
                ["stop", "Stop loss (SL)"],
                ["risk", "Risk amount (USD)"],
              ] as const
            ).map(([k, l]) => (
              <label key={k}>
                {l}
                <input
                  type="number"
                  min="0.0000000001"
                  step="any"
                  required
                  placeholder={k === "risk" ? "e.g. 25" : "Price"}
                  value={v[k] || ""}
                  onChange={(e) => set(k, Number(e.target.value))}
                />
              </label>
            ))}
          </div>
          <section className="planbox" aria-live="polite">
            <div className="planhead">
              <div>
                <span className="eyebrow">LIVE CALCULATOR</span>
                <h3>Trade plan</h3>
              </div>
              <span className="pill">
                {plan?.direction ?? "Awaiting prices"}
              </span>
            </div>
            {plan ? (
              <>
                <TradePreview
                  entry={v.entry}
                  stop={v.stop}
                  target={v.target}
                  direction={plan.direction}
                />
                <div className="planmetrics">
                  <div>
                    <small>Reward / risk</small>
                    <b>{precision.format(plan.ratio)}R</b>
                  </div>
                  <div>
                    <small>At take profit</small>
                    <b className="gain">
                      {plan.profit === null ? "—" : cash(plan.profit)}
                    </b>
                  </div>
                  <div>
                    <small>At stop loss</small>
                    <b className="loss">
                      {plan.loss === null ? "—" : cash(plan.loss)}
                    </b>
                  </div>
                </div>
                <p className="hint">
                  Price distance · TP {precision.format(plan.rewardPercent)}% ·
                  SL {precision.format(plan.riskPercent)}%
                </p>
              </>
            ) : (
              <p className="hint">
                Enter entry, TP and SL prices to detect direction and calculate
                the reward/risk ratio.
              </p>
            )}
            <p className="hint">
              USD estimates use your risk amount and assume fills at the
              specified prices. Fees and slippage are excluded.
            </p>
          </section>
          {settings.dailyRiskLimit !== null &&
            dailyRisk(trades, v.date, v.id) + v.risk >
              settings.dailyRiskLimit && (
              <div className="riskwarning">
                Daily risk limit would be exceeded by{" "}
                {dollars(
                  dailyRisk(trades, v.date, v.id) +
                    v.risk -
                    settings.dailyRiskLimit,
                )}
                .
              </div>
            )}
          <div className="fields outcomeFields">
            <div className="full">
              <span className="fieldlabel">Trade outcome</span>
              <div className="segments">
                {(
                  [
                    ["Open", "Open"],
                    ["TP", "Take profit"],
                    ["SL", "Stop loss"],
                    ["Manual", "Manual exit"],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    className={v.outcome === k ? "chosen" : ""}
                    onClick={() => outcome(k)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {v.outcome !== "Open" && (
              <div className="full">
                {canEstimate && (
                  <label className="sourceToggle">
                    <input
                      type="checkbox"
                      checked={estimated}
                      onChange={(e) =>
                        setV((x) => ({
                          ...x,
                          pnlSource: e.target.checked ? "Estimated" : "Actual",
                          pnl: e.target.checked ? null : estimate,
                        }))
                      }
                    />
                    Use calculated P&L
                  </label>
                )}
                {estimated ? (
                  <div className="estimateLine">
                    <span>Estimated P&L</span>
                    <b className={tone(estimate ?? 0)}>
                      {estimate === null ? "—" : cash(estimate)}
                    </b>
                  </div>
                ) : (
                  <label>
                    Actual P&L (USD)
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="Profit + / Loss −"
                      value={v.pnl ?? ""}
                      onChange={(e) =>
                        set(
                          "pnl",
                          e.target.value === "" ? null : Number(e.target.value),
                        )
                      }
                    />
                  </label>
                )}
              </div>
            )}
          </div>
          {err && <div className="error">{err}</div>}
          {confirm && (
            <div className="confirm">
              <p>Permanently delete this trade?</p>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  setBusy(true);
                  void onDelete(v.id)
                    .then(onClose)
                    .catch((e) => setErr(String(e)))
                    .finally(() => setBusy(false));
                }}
              >
                Yes, delete
              </button>{" "}
              <button
                type="button"
                className="btn"
                onClick={() => setConfirm(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
        <div className="modalfoot">
          {v.id && (
            <button
              type="button"
              className="btn danger"
              onClick={() => setConfirm(true)}
            >
              <Glyph name="trash" size={16} /> Delete
            </button>
          )}
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            Save trade ⌘↵
          </button>
        </div>
      </form>
    </div>
  );
}
type Page = "Dashboard" | "Trades" | "Analytics" | "Calendar" | "Risk tools";
const pages: [Page, string][] = [
  ["Dashboard", "dashboard"],
  ["Trades", "journal"],
  ["Analytics", "chart"],
  ["Calendar", "calendar"],
  ["Risk tools", "risk"],
];
const subtitles: Record<Page, string> = {
  Dashboard: "Your trading performance at a glance.",
  Trades: "Record and review your trades.",
  Analytics: "Explore results by week, month or year.",
  Calendar: "Review performance by trading date.",
  "Risk tools": "Calculate position size and manage your daily risk limit.",
};
function App() {
  const [trades, setTrades] = useState<Trade[]>([]),
    [settings, setSettings] = useState<Settings>(defaultSettings);
  const [page, setPage] = useState<Page>("Dashboard"),
    [editing, setEditing] = useState<Trade | null>(null);
  const [deleting, setDeleting] = useState<Trade | null>(null);
  const [error, setError] = useState(""),
    [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => {
    const [ts, ss] = await Promise.all([
      invoke<Trade[]>("list"),
      invoke<Settings>("get_settings"),
    ]);
    setTrades(ts);
    setSettings(ss);
    setLoaded(true);
  }, []);
  useEffect(() => {
    void reload().catch((e) => {
      setError(String(e));
      setLoaded(true);
    });
  }, [reload]);
  const newTrade = useCallback(
    (preset: Partial<Trade> = {}) => {
      setEditing({ ...emptyTrade(trades[0]?.risk ?? 0), ...preset });
    },
    [trades],
  );
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        if (!editing && loaded) newTrade();
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [editing, loaded, newTrade]);
  async function remove(id: string) {
    await invoke("delete", { id, confirmed: true });
    await reload();
  }
  async function saveSettings(s: Settings) {
    await invoke("save_settings", { settings: s });
    await reload();
  }
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandmark">
            J<span>.</span>
          </div>
          <div>
            <b>Journal</b>
            <small>TRADING WORKSPACE</small>
          </div>
        </div>
        <div className="navlabel">WORKSPACE</div>
        <nav>
          {pages.map(([p, i]) => (
            <button
              key={p}
              className={page === p ? "active" : ""}
              onClick={() => setPage(p)}
            >
              <Glyph name={i} />
              {p}
            </button>
          ))}
        </nav>
        <div className="sidebottom">
          <Glyph name="lock" size={18} />
          <div>
            Local storage<small>Offline workspace</small>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <div className="crumb">
            Journal <span>/</span> {page}
          </div>
          <span className="version">LOCAL / USD</span>
        </header>
        <div className="content">
          <div className="title">
            <div>
              <div className="eyebrow">
                {page === "Dashboard" ? "WORKSPACE" : page.toUpperCase()}
              </div>
              <h1>{page}</h1>
              <p>{subtitles[page]}</p>
            </div>
            <button
              className="btn primary"
              onClick={() => newTrade()}
              disabled={!loaded}
            >
              <Glyph name="plus" size={18} /> New trade <kbd>⌘ N</kbd>
            </button>
          </div>
          {error && <div className="error">{error}</div>}
          {!loaded ? (
            <div className="empty">Loading…</div>
          ) : (
            <>
              {page === "Dashboard" && (
                <Dashboard
                  trades={trades}
                  settings={settings}
                  onEdit={setEditing}
                  onRequestDelete={setDeleting}
                  onTrades={() => setPage("Trades")}
                  onRisk={() => setPage("Risk tools")}
                />
              )}
              {page === "Trades" && (
                <Ledger
                  trades={trades}
                  onEdit={setEditing}
                  onRequestDelete={setDeleting}
                />
              )}
              {page === "Analytics" && (
                <Analytics
                  trades={trades}
                  settings={settings}
                  onEdit={setEditing}
                  onRequestDelete={setDeleting}
                />
              )}
              {page === "Calendar" && (
                <CalendarView
                  trades={trades}
                  onEdit={setEditing}
                  onRequestDelete={setDeleting}
                />
              )}
              {page === "Risk tools" && (
                <RiskTools
                  trades={trades}
                  settings={settings}
                  onSave={saveSettings}
                  onNew={newTrade}
                />
              )}
            </>
          )}
        </div>
      </main>
      {deleting && (
        <DeleteDialog
          trade={deleting}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            await remove(deleting.id);
            setDeleting(null);
          }}
        />
      )}
      {editing && (
        <Editor
          key={editing.id || "new"}
          trade={editing}
          trades={trades}
          settings={settings}
          onClose={() => setEditing(null)}
          onSaved={reload}
          onDelete={remove}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
