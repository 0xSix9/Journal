# Journal

**A private, offline-first trading journal for macOS.**

Journal helps traders record executions, review performance and plan position risk in one focused desktop workspace. Trade records and settings are stored locally in SQLite; the app does not require an account or a hosted service.

> macOS · Apple Silicon (M1–M4) · Tauri 2 · React 19 · TypeScript · SQLite

## Features

- **Dashboard** — account balance, net P&L, win rate, daily drawdown and equity curve.
- **Trade ledger** — create, search, edit and delete Long and Short trades.
- **Trade planning** — detect direction from Entry / Stop Loss / Take Profit and preview price levels, reward-to-risk and estimated USD results.
- **Analytics** — weekly, monthly and yearly profit factor, expectancy, average R, drawdown and TP / SL counts.
- **P&L calendar** — review daily results and open the trades recorded for a date.
- **Risk tools** — calculate position size from balance, risk percentage, entry, stop and the instrument's USD value per price unit per quantity.
- **Daily risk guard** — warn when planned risk for a trading date exceeds the configured limit.

## Getting started

### Download

Download the latest macOS installer from [GitHub Releases](https://github.com/0xSix9/Journal/releases). If no release is published yet, use the build-from-source instructions below.

### Build from source

Requirements:

- macOS with Apple Silicon for the native Apple Silicon build
- Node.js and npm
- Rust toolchain (including Cargo)
- Xcode Command Line Tools

Clone and build:

```sh
git clone https://github.com/0xSix9/Journal.git
cd Journal
npm ci
npm test
cargo test --manifest-path src-tauri/Cargo.toml
./package-macos.sh
```

The app bundle is generated under `src-tauri/target/release/bundle/macos/`; the DMG is written to `release/`. The packaging script stops rather than overwriting an existing installer.

The current packaging configuration uses ad-hoc signing. Distribution outside your own Mac may require Apple Developer ID signing and notarization.

## Using Journal

- Press **⌘ N** to create a trade.
- Press **⌘ Enter** to save a trade.
- Press **Escape** to close the trade editor.
- Enter Entry, Take Profit and Stop Loss prices to calculate direction and the reward-to-risk ratio.
- For a closed trade, choose **Use calculated P&L** to estimate the result at TP or SL, or disable it and enter the actual P&L.

## Calculation methodology

- Estimated P&L assumes a fill at the specified TP or SL. Fees, funding, spread and slippage are not included.
- Open trades have no realized P&L.
- Equity and drawdown are calculated from daily realized P&L, grouped by the trade's recorded date.
- Without a starting balance, the equity curve displays cumulative P&L from zero. A configured starting balance enables percentage drawdown.
- Analytics weeks begin on Monday.
- The daily risk guard sums the planned risk of all trades recorded for that date, including closed trades. It displays a warning; it does not prevent saving.
- Position sizing requires the instrument's **USD value per price unit per quantity**. Contract specifications differ between instruments and brokers. Verify this value and round the calculated quantity to a valid lot size before placing an order.

These figures are journal estimates and review metrics, not broker statements or execution guarantees.

## Privacy and local data

Journal uses a local SQLite database in the application's macOS app-data directory. Trade records and settings are not synced to a Journal server, and the app does not require an online account.

**Local storage is not the same as encryption.** The database is not encrypted by Journal. Protect your macOS user account and device, and include the database in your own backup routine. Do not share the database if it contains private trading information.

## Development and tests

```sh
npm ci
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

The TypeScript tests cover trade calculations and analytics helpers. Rust tests cover validation, estimated P&L and database initialization.

## Compatibility and data

Version **1.3.1** retains the existing Journal SQLite database and its recorded trades when upgrading from the previous 1.3 release line. Keep a separate backup before major upgrades or manual database changes.

## Feedback

Found a bug or have an improvement in mind? [Open an issue](https://github.com/0xSix9/Journal/issues) with the macOS version, app version and clear reproduction steps. Please remove account details and other sensitive trading data from screenshots and logs before sharing them.
