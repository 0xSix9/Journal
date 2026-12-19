# Installation Guide

Journal is a native macOS desktop app built with Tauri. The instructions below cover installing a published DMG, building the app yourself, updating it and protecting your local trading data.

## 1. Install from a DMG

When a packaged release is available:

1. Open the [Journal Releases page](https://github.com/0xSix9/Journal/releases).
2. Download the macOS `.dmg` file attached to the latest release. This project currently targets Apple Silicon Macs (M1–M4).
3. Open the downloaded DMG.
4. Drag **Journal.app** into the **Applications** folder shown in the installer window.
5. Eject the Journal disk image, then open Journal from Applications.

**Release availability:** if the Releases page has no installer attached, there is no prebuilt download yet. Use the source-build instructions below instead.

### macOS security warning

The current packaging configuration uses ad-hoc signing and does not perform Apple Developer ID signing or notarization. Depending on your macOS security settings, Gatekeeper may prevent the app from opening.

Only open an app when you trust its source. For a build you created yourself or otherwise verified, review the notice in **System Settings → Privacy & Security** and use **Open Anyway** only when you have decided to trust that specific build. Do not disable Gatekeeper globally.

## 2. Build and install from source

### Requirements

- A Mac running macOS. The documented native target is Apple Silicon (M1–M4).
- Node.js 22 and npm.
- Rust stable and Cargo.
- Xcode Command Line Tools.
- An internet connection for cloning the repository and downloading dependencies.

### Install the tools

Install Xcode Command Line Tools:

```sh
xcode-select --install
```

Install Node.js 22 from [nodejs.org](https://nodejs.org/). npm is included with Node.js.

Install Rust using [rustup](https://rustup.rs/). The standard installation command is:

```sh
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

After installation, open a new Terminal window. If the Rust commands are not found, load the environment in the current shell:

```sh
source "$HOME/.cargo/env"
```

Check that the tools are available:

```sh
node --version
npm --version
rustc --version
cargo --version
```

### Clone the project and install dependencies

Open Terminal and run:

```sh
git clone https://github.com/0xSix9/Journal.git
cd Journal
npm ci
```

### Run the development app

To launch the desktop app in development mode:

```sh
npm run tauri -- dev
```

Keep the Terminal window open while using the development build. Stop it with **Ctrl + C**.

### Build a macOS installer

From the project root, run:

```sh
npm test
cargo test --manifest-path src-tauri/Cargo.toml
./package-macos.sh
```

The script builds the app and creates a compressed DMG in the `release/` directory. On an Apple Silicon Mac, the filename follows this pattern:

```text
release/Journal_1.3.1_arm64.dmg
```

The app bundle is also generated under:

```text
src-tauri/target/release/bundle/macos/Journal.app
```

The script will stop if a DMG with the same name already exists. Move or remove the old installer before packaging again.

### Install the DMG you built

1. Open the DMG from the `release/` directory.
2. Drag **Journal.app** into **Applications**.
3. Eject the mounted disk image.
4. Open **Journal** from Applications.

The same macOS security warning described above may appear because the current build is ad-hoc signed and not notarized.

## 3. Updating Journal

1. Quit Journal before replacing the app.
2. Back up your database (see the next section).
3. Install the newer version into Applications, replacing the older app when macOS asks.
4. Open Journal and check that your trades and settings are present.

Journal stores its database separately from the app bundle. Replacing the app should not require deleting the database. Keep a backup before major upgrades.

## 4. Back up and restore your data

Journal stores trades and settings in a local SQLite database named:

```text
journal.sqlite3
```

On macOS, the app-data directory for the current identifier is normally:

```text
~/Library/Application Support/com.journal.localtrades/
```

To open this directory in Finder:

1. Quit Journal.
2. In Finder, press **Shift + Command + G**.
3. Paste the directory above and press Enter.
4. Copy `journal.sqlite3` to a separate, safe location.

Quit Journal before copying the database so there are no active writes. To restore a backup, quit Journal and replace the database with your saved copy.

**Important:** local storage is not encryption. Journal does not encrypt the SQLite database. Protect the Mac user account and keep backups somewhere secure.

## 5. Uninstall

1. Quit Journal.
2. Remove **Journal.app** from Applications.
3. Your database is stored separately and is not removed by deleting the app.

To remove your trading history as well, first make sure you no longer need it and have an appropriate backup. Then remove the app-data directory shown in the backup section. Deleting that directory permanently removes the local trades and settings.

## 6. Troubleshooting

### `xcode-select` reports that developer tools are missing

Run:

```sh
xcode-select --install
```

Complete the installation, then retry the build.

### `cargo` or `rustc` is not found

Open a new Terminal window or run:

```sh
source "$HOME/.cargo/env"
```

### Dependency installation fails

Confirm that Node.js and npm are installed, then retry from the project root:

```sh
npm ci
```

### The app does not open because of macOS security

The current package is ad-hoc signed and not notarized. Only proceed with **Open Anyway** in Privacy & Security if you trust the exact app you built or downloaded. Never disable Gatekeeper globally to run an unknown application.

### The installer script says the DMG already exists

The script intentionally avoids overwriting an existing installer. Move or delete the previous DMG in `release/`, then run `./package-macos.sh` again.

## Need help?

[Open a GitHub issue](https://github.com/0xSix9/Journal/issues) and include your macOS version, Journal version, the command you ran and the exact error message. Remove account details and private trading information from screenshots and logs before sharing them.
