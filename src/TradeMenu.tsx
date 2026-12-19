import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { type Trade } from "./model";
import { Glyph } from "./ui";

export function TradeMenu({
  trade,
  onEdit,
  onDelete,
}: {
  trade: Trade;
  onEdit: (t: Trade) => void;
  onDelete: (t: Trade) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const close = (restore = false) => {
    setPosition(null);
    if (restore) trigger.current?.focus();
  };
  useEffect(() => {
    if (!position) return;
    menu.current?.querySelector("button")?.focus();
    const outside = (e: PointerEvent) => {
      if (
        !trigger.current?.contains(e.target as Node) &&
        !menu.current?.contains(e.target as Node)
      )
        close();
    };
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
    };
    const dismiss = () => close();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [position]);
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const buttons = Array.from(menu.current?.querySelectorAll("button") ?? []);
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? buttons.length - 1
          : (i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) %
            buttons.length;
    buttons[next]?.focus();
  }
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <button
        ref={trigger}
        className="rowmenu-trigger"
        type="button"
        aria-label={"Actions for " + trade.symbol + " on " + trade.date}
        aria-haspopup="menu"
        aria-expanded={!!position}
        onClick={() => {
          if (position) {
            close();
            return;
          }
          const r = trigger.current!.getBoundingClientRect();
          setPosition({
            left: Math.max(8, Math.min(r.right - 164, window.innerWidth - 172)),
            top:
              r.bottom + 92 < window.innerHeight
                ? r.bottom + 4
                : Math.max(8, r.top - 92),
          });
        }}
      >
        <Glyph name="more" size={19} />
      </button>
      {position &&
        createPortal(
          <div
            ref={menu}
            className="rowmenu"
            role="menu"
            style={position}
            onKeyDown={keys}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              role="menuitem"
              onClick={() => {
                close(true);
                onEdit(trade);
              }}
            >
              <Glyph name="edit" size={16} /> Edit trade
            </button>
            <button
              role="menuitem"
              className="deleteitem"
              onClick={() => {
                close();
                onDelete(trade);
              }}
            >
              <Glyph name="trash" size={16} /> Delete trade
            </button>
          </div>,
          document.body,
        )}
    </span>
  );
}

export function DeleteDialog({
  trade,
  onCancel,
  onConfirm,
}: {
  trade: Trade;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const f = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [busy, onCancel]);
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  }
  return (
    <div className="shade">
      <div
        className="modal delete-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
      >
        <div className="modalhead">
          <div>
            <span className="eyebrow">TRADE ACTION</span>
            <h2 id="delete-title">Delete trade?</h2>
          </div>
        </div>
        <div className="formbody">
          <p id="delete-description">
            Permanently delete <b>{trade.symbol}</b> from {trade.date}? This
            cannot be undone.
          </p>
          {error && <p className="error">{error}</p>}
        </div>
        <div className="modalfoot">
          <div className="spacer" />
          <button className="btn" autoFocus disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn danger"
            disabled={busy}
            onClick={() => void confirm()}
          >
            <Glyph name="trash" size={16} /> Delete trade
          </button>
        </div>
      </div>
    </div>
  );
}
