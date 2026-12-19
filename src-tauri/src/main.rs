#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{Manager, State};
use uuid::Uuid;

struct Database(Mutex<Connection>);
#[derive(Clone, Debug, Serialize, Deserialize)]
struct Trade {
    id: String,
    symbol: String,
    direction: String,
    date: String,
    entry: f64,
    stop: f64,
    target: f64,
    risk: f64,
    pnl: Option<f64>,
    #[serde(rename = "pnlSource", default = "actual_source")]
    pnl_source: String,
    outcome: String,
}
fn actual_source() -> String {
    "Actual".into()
}
fn estimate(t: &Trade) -> Result<f64, String> {
    let pnl = match t.outcome.as_str() {
        "TP" => t.risk * (t.target - t.entry).abs() / (t.entry - t.stop).abs(),
        "SL" => -t.risk,
        _ => return Err("Estimates are available for TP and SL exits.".into()),
    };
    if !pnl.is_finite() {
        return Err("Calculated P&L exceeds the supported range.".into());
    }
    Ok(pnl)
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Settings {
    starting_balance: Option<f64>,
    daily_risk_limit: Option<f64>,
}
#[tauri::command]
fn get_settings(db: State<Database>) -> Result<Settings, String> {
    let c = db.0.lock().map_err(|e| e.to_string())?;
    let read = |key: &str| -> Result<Option<f64>, String> {
        use rusqlite::OptionalExtension;
        c.query_row(
            "SELECT value FROM journal_settings WHERE key=?1",
            [key],
            |r| r.get::<_, f64>(0),
        )
        .optional()
        .map_err(|e| e.to_string())
    };
    Ok(Settings {
        starting_balance: read("starting_balance")?,
        daily_risk_limit: read("daily_risk_limit")?,
    })
}
#[tauri::command]
fn save_settings(db: State<Database>, settings: Settings) -> Result<(), String> {
    if [settings.starting_balance, settings.daily_risk_limit]
        .iter()
        .flatten()
        .any(|v| !v.is_finite() || *v <= 0.)
    {
        return Err("Settings must be positive amounts.".into());
    }
    let mut c = db.0.lock().map_err(|e| e.to_string())?;
    let tx = c.transaction().map_err(|e| e.to_string())?;
    for (key, value) in [
        ("starting_balance", settings.starting_balance),
        ("daily_risk_limit", settings.daily_risk_limit),
    ] {
        if let Some(v) = value {
            tx.execute("INSERT INTO journal_settings(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",params![key,v]).map_err(|e|e.to_string())?;
        } else {
            tx.execute("DELETE FROM journal_settings WHERE key=?1", [key])
                .map_err(|e| e.to_string())?;
        }
    }
    tx.commit().map_err(|e| e.to_string())
}
fn validate(t: &Trade) -> Result<(), String> {
    if t.symbol.trim().is_empty() || t.symbol.len() > 40 {
        return Err("Enter a valid symbol.".into());
    }
    if !matches!(t.direction.as_str(), "Long" | "Short")
        || !matches!(t.outcome.as_str(), "Open" | "TP" | "SL" | "Manual")
    {
        return Err("Invalid direction or outcome.".into());
    }
    let valid_date = (|| -> Option<bool> {
        let d = &t.date;
        if d.len() != 10 || !d.is_ascii() || &d[4..5] != "-" || &d[7..8] != "-" {
            return Some(false);
        }
        let year: u32 = d[0..4].parse().ok()?;
        let month: usize = d[5..7].parse().ok()?;
        let day: u32 = d[8..10].parse().ok()?;
        let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
        let days = [
            31,
            if leap { 29 } else { 28 },
            31,
            30,
            31,
            30,
            31,
            31,
            30,
            31,
            30,
            31,
        ];
        Some(year > 0 && (1..=12).contains(&month) && day > 0 && day <= days[month - 1])
    })()
    .unwrap_or(false);
    if !valid_date {
        return Err("Enter a valid Gregorian date.".into());
    }
    if [t.entry, t.stop, t.target, t.risk]
        .iter()
        .any(|v| !v.is_finite() || *v <= 0.)
    {
        return Err("Prices and risk must be positive.".into());
    }
    if (t.direction == "Long" && !(t.stop < t.entry && t.target > t.entry))
        || (t.direction == "Short" && !(t.stop > t.entry && t.target < t.entry))
    {
        return Err("Stop loss and take profit must match the trade direction.".into());
    }
    if !matches!(t.pnl_source.as_str(), "Actual" | "Estimated")
        || (t.pnl_source == "Estimated" && !matches!(t.outcome.as_str(), "TP" | "SL"))
    {
        return Err("Invalid P&L source.".into());
    }
    if t.outcome == "Open" && t.pnl.is_some()
        || t.outcome != "Open" && !t.pnl.is_some_and(|p| p.is_finite())
    {
        return Err("Enter a USD profit or loss for a closed trade.".into());
    }
    Ok(())
}
fn init(c: &Connection) -> Result<(), String> {
    c.execute_batch("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS trades(id TEXT PRIMARY KEY, symbol TEXT NOT NULL, direction TEXT NOT NULL, date TEXT NOT NULL, entry REAL NOT NULL, stop REAL NOT NULL, target REAL NOT NULL, risk REAL NOT NULL, pnl REAL, outcome TEXT NOT NULL); CREATE INDEX IF NOT EXISTS trade_date ON trades(date);").map_err(|e|e.to_string())?;
    c.execute_batch(
        "BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS journal_settings(key TEXT PRIMARY KEY, value REAL NOT NULL);
      CREATE TABLE IF NOT EXISTS trade_pnl_sources(trade_id TEXT PRIMARY KEY, source TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS clear_pnl_source_on_edit AFTER UPDATE ON trades
      BEGIN DELETE FROM trade_pnl_sources WHERE trade_id=NEW.id; END;
      CREATE TRIGGER IF NOT EXISTS clear_pnl_source_on_delete AFTER DELETE ON trades
      BEGIN DELETE FROM trade_pnl_sources WHERE trade_id=OLD.id; END;
      PRAGMA user_version=2;
      COMMIT;",
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}
#[tauri::command]
fn list(db: State<Database>) -> Result<Vec<Trade>, String> {
    let c = db.0.lock().map_err(|e| e.to_string())?;
    let mut s=c.prepare("SELECT t.id,t.symbol,t.direction,t.date,t.entry,t.stop,t.target,t.risk,t.pnl,t.outcome,COALESCE(s.source,'Actual') FROM trades t LEFT JOIN trade_pnl_sources s ON s.trade_id=t.id ORDER BY t.date DESC,t.id").map_err(|e|e.to_string())?;
    let rows = s
        .query_map([], |r| {
            Ok(Trade {
                id: r.get(0)?,
                symbol: r.get(1)?,
                direction: r.get(2)?,
                date: r.get::<_, String>(3)?.chars().take(10).collect(),
                entry: r.get(4)?,
                stop: r.get(5)?,
                target: r.get(6)?,
                risk: r.get(7)?,
                pnl: r.get(8)?,
                outcome: r.get(9)?,
                pnl_source: r.get(10)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn save(db: State<Database>, mut trade: Trade) -> Result<(), String> {
    if trade.pnl_source == "Estimated" {
        trade.pnl = Some(estimate(&trade)?);
    }
    validate(&trade)?;
    if trade.id.is_empty() {
        trade.id = Uuid::new_v4().to_string()
    }
    trade.symbol = trade.symbol.trim().to_uppercase();
    let mut c = db.0.lock().map_err(|e| e.to_string())?;
    let tx = c.transaction().map_err(|e| e.to_string())?;
    tx.execute("INSERT INTO trades(id,symbol,direction,date,entry,stop,target,risk,pnl,outcome) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10) ON CONFLICT(id) DO UPDATE SET symbol=excluded.symbol,direction=excluded.direction,date=excluded.date,entry=excluded.entry,stop=excluded.stop,target=excluded.target,risk=excluded.risk,pnl=excluded.pnl,outcome=excluded.outcome",params![trade.id,trade.symbol,trade.direction,trade.date,trade.entry,trade.stop,trade.target,trade.risk,trade.pnl,trade.outcome]).map_err(|e|e.to_string())?;
    tx.execute("INSERT INTO trade_pnl_sources(trade_id,source) VALUES(?1,?2) ON CONFLICT(trade_id) DO UPDATE SET source=excluded.source",params![trade.id,trade.pnl_source]).map_err(|e|e.to_string())?;
    tx.commit().map_err(|e| e.to_string())
}
#[tauri::command]
fn delete(db: State<Database>, id: String, confirmed: bool) -> Result<(), String> {
    if !confirmed {
        return Err("Confirmation required.".into());
    }
    db.0.lock()
        .map_err(|e| e.to_string())?
        .execute("DELETE FROM trades WHERE id=?1", [id])
        .map_err(|e| e.to_string())?;
    Ok(())
}
fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let c = Connection::open(dir.join("journal.sqlite3"))?;
            init(&c).map_err(std::io::Error::other)?;
            app.manage(Database(Mutex::new(c)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list,
            save,
            delete,
            get_settings,
            save_settings
        ])
        .run(tauri::generate_context!())
        .expect("Journal failed to start");
}
#[cfg(test)]
mod tests {
    use super::*;
    fn sample() -> Trade {
        Trade {
            id: String::new(),
            symbol: "EURUSD".into(),
            direction: "Long".into(),
            date: "2026-01-01".into(),
            entry: 10.,
            stop: 9.,
            target: 12.,
            risk: 25.,
            pnl: Some(50.),
            pnl_source: "Actual".into(),
            outcome: "TP".into(),
        }
    }
    #[test]
    fn valid_and_invalid() {
        let mut t = sample();
        assert!(validate(&t).is_ok());
        t.direction = "Short".into();
        assert!(validate(&t).is_err());
        t.stop = 11.;
        t.target = 8.;
        assert!(validate(&t).is_ok());
        t.outcome = "Open".into();
        assert!(validate(&t).is_err());
        t.pnl = None;
        assert!(validate(&t).is_ok());
    }
    #[test]
    fn gregorian_dates_only() {
        let mut t = sample();
        t.date = "2028-02-29".into();
        assert!(validate(&t).is_ok());
        t.date = "2026-02-29".into();
        assert!(validate(&t).is_err());
        t.date = "2026-01-01T12:30".into();
        assert!(validate(&t).is_err());
        t.date = "2026-13-01".into();
        assert!(validate(&t).is_err());
    }
    #[test]
    fn estimates_follow_risk_and_direction() {
        let mut t = sample();
        assert_eq!(estimate(&t).unwrap(), 50.);
        t.direction = "Short".into();
        t.stop = 11.;
        t.target = 8.;
        assert_eq!(estimate(&t).unwrap(), 50.);
        t.outcome = "SL".into();
        assert_eq!(estimate(&t).unwrap(), -25.);
        t.outcome = "Manual".into();
        assert!(estimate(&t).is_err());
    }
    #[test]
    fn legacy_writes_remain_compatible() {
        let c = Connection::open_in_memory().unwrap();
        init(&c).unwrap();
        c.execute(
            "INSERT INTO trades VALUES('a','XAUUSD','Long','2026-01-01',100,90,120,10,20,'TP')",
            [],
        )
        .unwrap();
        c.execute("INSERT INTO trade_pnl_sources VALUES('a','Estimated')", [])
            .unwrap();
        c.execute("UPDATE trades SET pnl=18 WHERE id='a'", [])
            .unwrap();
        let count: i64 = c
            .query_row("SELECT count(*) FROM trade_pnl_sources", [], |r| r.get(0))
            .unwrap();
        assert_eq!(count, 0);
    }
    #[test]
    fn database_initializes() {
        let c = Connection::open_in_memory().unwrap();
        init(&c).unwrap();
        init(&c).unwrap();
        let count: i64 = c
            .query_row("SELECT count(*) FROM trades", [], |r| r.get(0))
            .unwrap();
        assert_eq!(count, 0);
    }
}
