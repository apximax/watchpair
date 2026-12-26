# watchpair

Desktop app for watching together: two peers join a session by code and one streams their screen to the other over a P2P connection.

## Download

Get the [latest release](https://github.com/apximax/watchpair/releases/latest) and pick the file for your system under **Assets**:

- **Windows 10/11 (x64):** `watchpair-<version>-setup.exe`. The app is unsigned, so SmartScreen warns about it: **More info → Run anyway**.
- **macOS 14.2+ (Apple Silicon):** `watchpair-<version>-arm64.dmg`. The app is not notarized, so macOS blocks the first start: **System Settings → Privacy & Security → Open Anyway**. Then allow Screen Recording and System Audio Recording when asked.

## Development

Requires Node 22.12+ and npm. `npm install`, then `npm run dev`. All commands and conventions are in [CLAUDE.md](CLAUDE.md).
