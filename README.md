# Journal

## Download

Download the latest macOS installer from [GitHub Releases](https://github.com/0xSix9/Journal/releases/latest).

Open the `.dmg` file and drag **Journal** into **Applications**. The current build is for Apple Silicon Macs (M1 and later). The app is ad hoc signed and has not been notarized. If macOS blocks the first launch, right-click **Journal** in Applications and choose **Open**. If needed, allow it in **System Settings → Privacy & Security**.

An offline trading journal for macOS, built with Tauri, React, TypeScript and Rust, with local SQLite storage.

## Workspace

- **Dashboard** shows account balance, net P&L, win rate, daily drawdown and an equity curve.
- **Trades** supports search, editing and quick entry. Use the three-dot menu on any trade row to edit or delete it. Deletion requires confirmation. Enter entry, TP and SL to detect direction and preview price levels, reward/risk and estimated USD results.
- **Analytics** shows weekly, monthly and yearly profit factor, expectancy, average R, drawdown and TP/SL counts.
- **Calendar** shows daily P&L and opens the trades for a selected date.
- **Risk tools** provides a position size calculator, optional starting balance and daily risk limit. The calculator requires the instrument's USD value per price unit per quantity. Verify the instrument specification and round quantity to a valid lot size.

Press **Command+N** to open a new trade and **Command+Enter** to save. Escape closes the editor. New trades reuse the latest recorded risk amount, which remains editable.

## Calculation notes

P&L estimates assume execution at the specified TP or SL and exclude fees and slippage. Disable **Use calculated P&L** to enter the actual result. Estimates are labeled **Est.** in the ledger and included in totals. Open trades have no realized P&L.

Equity and drawdown use daily totals by recorded trade date. Without a starting balance, the curve shows cumulative P&L from zero. A configured starting balance enables percentage drawdown. Analytics periods begin Monday. The daily risk guard sums the planned risk of all trades recorded for that date, including closed trades. It warns when the configured limit would be exceeded and does not block saving.

Version 1.3 shares the existing Journal database. Existing trades and P&L remain intact. Settings are stored locally.

## Development

Requires Node.js, Rust with Cargo and macOS developer command line tools.

```sh
npm ci
npm test
cargo test --manifest-path src-tauri/Cargo.toml
./package-macos.sh
```

The app is built under `src-tauri/target/release/bundle/macos/` and the installer under `release/`. The app is ad hoc signed. Developer ID signing and notarization require Apple credentials.

## License

MIT — see [LICENSE](LICENSE).
