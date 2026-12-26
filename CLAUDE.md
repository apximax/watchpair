# watchpair

A desktop app (Electron) for watching together. Two peers join a session by a code, and one streams a screen or window, plus system audio, to the other over WebRTC P2P. There is no server of our own.

- What we build and in what order: [PLAN.md](PLAN.md). Work is tracked as GitHub issues and milestones (M0–M5, Post-MVP).
- Modules, stack and key decisions: [ARCHITECTURE.md](ARCHITECTURE.md). Read it before changing module boundaries.

## Commands

| Command                           | What it does                                              |
| --------------------------------- | --------------------------------------------------------- |
| `npm install`                     | Install dependencies (npm only, no pnpm or yarn)          |
| `npm run dev`                     | Run the app with hot reload (electron-vite)               |
| `npm run dev:a` / `dev:b`         | Two instances side by side, one per terminal (see below)  |
| `npm run build`                   | Type-check, then build to `out/`                          |
| `npm start`                       | Run the built app from `out/`                             |
| `npm run dist:mac`                | Build the macOS `.dmg` (arm64) into `dist/`, macOS only   |
| `npm run cert:mac`                | One-time: create the local macOS signing certificate      |
| `npm run dist:win`                | Build the Windows `.exe` into `dist/` (CI does this)      |
| `npm run lint`                    | ESLint                                                    |
| `npm run format` / `format:check` | Prettier write / check                                    |
| `npm run typecheck`               | `tsc` for node (main, preload, shared) and web (renderer) |
| `npm test`                        | Vitest, `src/**/*.test.ts`                                |

Before a PR, run all of: lint, format:check, typecheck, test, build.

CI (`.github/workflows/ci.yml`) runs the same checks on every PR and on pushes to main. Merge a PR only when it is green.

### Two instances on one machine

Run `npm run dev:a` in one terminal and `npm run dev:b` in another. These scripts pass `--instance=<id>` to Electron (`src/shared/instance.ts`). Each instance then has:

- its own user data in `<appData>/watchpair-<id>`;
- the window title `watchpair [<id>]`;
- `window.watchpair.instance` set to its id.

The second dev server takes the next free port by itself. A source edit restarts both apps.

- Use these for local P2P testing between two peers.
- Extra Electron flags go after the script, e.g. `npm run dev:b -- --remote-debugging-port=9223`.
- A packaged build accepts the same flag: `watchpair --instance=b`.
- A future `app.requestSingleInstanceLock()` must not block a second instance that has a different id.

## Layout

```
src/main/            Electron main process: windows, capture sources, permissions
src/preload/         Typed contextBridge API → window.watchpair (sandboxed)
src/shared/          Types and pure helpers shared by main, preload and renderer
src/renderer/src/
  i18n/              Localization: t(), locales/en.json + uk.json
  signaling/         Signaling interface + nostr / mqtt / manual
  session/           Session code, 2-peer limit, roles, connection state, reconnect
  media/             Capture, audio checks, encoder settings, stats
  ui/                React screens and components
    theme/           Design tokens (tokens.css), base styles (base.css), theme logic
```

## Conventions

- TypeScript strict. Keep pure logic in plain functions with Vitest tests next to them (`foo.ts` + `foo.test.ts`).
- Security:
  - Every `BrowserWindow` uses `contextIsolation: true`, `nodeIntegration: false` and `sandbox: true`.
  - The renderer reaches the main process only through the typed preload API (`src/shared/api.ts`). Never expose `ipcRenderer` itself.
  - IPC channel names live in `src/shared/ipc.ts`. Every `ipcMain.handle` checks the sender with `isTrustedRendererUrl` (`src/main/trust.ts`) before doing anything.
  - Keep the CSP in `src/renderer/index.html` strict. Widen `connect-src` only for what signaling actually needs.
- Nothing outside `signaling/` imports Trystero or any signaling backend.
- Git:
  - One issue per branch and PR: `feat/<N>-slug` or `fix/<N>-slug`.
  - Conventional Commits.
  - PR bodies say `Closes #N`.
- Code, comments, commits, PRs and issues are in English.

## Design

- **Screen map** (screens, states, transitions, issue per screen): https://apximax.github.io/watchpair-design/screens.html
- **Themes and tokens**: https://apximax.github.io/watchpair-design/theme.html. Three themes: Night Aurora (default), Cinema Glass and the seasonal New Year Night (#68), picked with the dots in the window header (and later in Settings). New Year Night adds CSS-only decorations (`ui/NewYearDecor.tsx`): snow, garland, baubles, drifts, a tree in the lobby, a Santa hat, snow caps on cards. Only a still garland while we share, nothing on the viewer, no motion with `prefers-reduced-motion`.
- The design site's source is the repo `apximax/watchpair-design`, checked out at `~/my-projects/watchpair-design`. Read the files there rather than fetching the site.
- Before UI work, check the screen map for that screen. For a complex screen (lobby, viewer, "You're sharing"), first mock it in the theme on the design site and agree it with the user; simple screens go straight to code.
- Styles use only the tokens from `ui/theme/tokens.css` (colours, radii, fonts) and the base classes from `ui/theme/base.css` (`.card`, `.btn`, `.btn--primary|--ghost|--danger`, `.input`, `.tabs`, `.pill`, `.note`, `.note--error`). No colour literals outside `tokens.css`: `ui/theme/colors.test.ts` fails on them.
- System fonts only (SF Pro / Segoe UI); no font files.
- When a token changes, change it in both `ui/theme/tokens.css` and the design site's `assets/tokens.css`.
- If the implementation diverges from the screen map, update the design site in the same task.

## Localization

- Every user-facing string lives in `src/renderer/src/i18n/locales/en.json` (source) and `uk.json`, under the same flat key (`screen.thing`, e.g. `lobby.copy`). Never write UI text inline: not in JSX, not in `aria-label` / `title` / `placeholder` / `alt`, not in ternaries.
- Components use `const { t } = useT()` and `t('key', { param })`. Placeholders are `{name}`; counts use plural objects (`one` / `few` / `many` / `other` for Ukrainian, `one` / `other` for English) with the `count` param.
- Add a string to **both** files in the same change, with a real Ukrainian translation.
- Logic outside `ui/` returns codes or keys, not text (e.g. `invalidCodeHint` → `'length'`, `screenPermissionAdvice` → locale keys); the UI translates them.
- Tests enforce it: `i18n/locales.test.ts` (same keys, same placeholders, plural forms), `i18n/noInlineStrings.test.ts` (no inline JSX text or text attributes in `ui/`).
- Proper names that are not UI text (e.g. "Nostr", Electron error messages) may be passed in as params.
- The language switch is in the header (EN / UA); the choice is stored per instance; the default follows the system language (Ukrainian, else English). To add a language: a new `locales/<code>.json`, add the code to `LANGUAGES` in `i18n/i18n.ts`, and `language.short.<code>` / `language.name.<code>` keys.

## Builds

- **Windows `.exe`: CI only.** Use the "Build Windows" workflow (`.github/workflows/build-windows.yml`). It runs:
  - manually: Actions → Build Windows → Run workflow, or `gh workflow run build-windows.yml --ref main`;
  - on `v*` tags;
  - on PRs that change `electron-builder.yml` or the workflow.

  The installer is a workflow artifact `watchpair-win-<version>-<sha7>`, downloadable with `gh run download`. A `prune` job keeps only the **2 latest** artifacts.

- **macOS `.dmg`: locally only**, with `npm run dist:mac` → `dist/watchpair-<version>-arm64.dmg`. It is never built in CI, because macOS minutes cost ~6× Windows.
- **Releases** (GitHub Releases in this public repo):
  - Versions: test builds are betas of the next version (`0.1.0-beta.1`, `-beta.2`, …); the MVP (M5) is `0.1.0`.
  - Cut one: bump with `npm version <v> --no-git-tag-version` in a PR and merge it; on main run `npm run dist:mac`; then `gh release create v<v> --target main --latest --title "watchpair <v>" --notes-file <notes> dist/watchpair-<v>-arm64.dmg`.
  - Betas are not marked as pre-releases: GitHub skips those for "Latest", and the README links to `releases/latest`.
  - Creating the release creates the tag; the tag runs "Build Windows", which attaches the `.exe` to the same release (and creates the release if the tag was pushed by hand).
  - Notes: what is in it, install steps (SmartScreen "Run anyway"; macOS "Open Anyway" and permissions), known limits. Test with `docs/testing/two-machine.md`.
- **Signing:**
  - Windows builds are unsigned. On first run, SmartScreen needs "More info → Run anyway".
  - macOS builds are signed with the local self-signed identity **"watchpair Local Signing"**. There is no hardened runtime and no notarization. A downloaded `.dmg` needs System Settings → Privacy & Security → "Open Anyway".
  - Why: macOS ties the Screen Recording and System Audio permissions to the app's designated requirement (bundle id + certificate). With a stable certificate the permissions survive rebuilds; ad-hoc signatures would reset them every build.
  - One-time setup per Mac: `npm run cert:mac` (`scripts/macos-create-signing-cert.sh`). It creates the certificate, imports it into the login keychain, and trusts it for code signing only. macOS asks for your password once. The private key lives only in the keychain, never in the repo.
  - `timestamp: none`: no secure timestamp from Apple's server, which took minutes per build and only matters for notarization. A build takes about 1 minute.
  - Without the identity, `dist:mac` stops early and tells you to run `npm run cert:mac`. `forceCodeSigning` prevents an unsigned build.
  - Regenerate: `bash scripts/macos-create-signing-cert.sh --delete`, then `npm run cert:mac`. A new certificate means a new identity, so macOS asks for the permissions again.
- **Info.plist:** `NSAudioCaptureUsageDescription` (required for system audio on macOS 14.2+) and `NSScreenCaptureUsageDescription` are set in `electron-builder.yml`.

## Notes

- Capture: main answers `getDisplayMedia` with the picker's source plus `audio: 'loopback'` (system audio). This works on Windows and on macOS 14.2+, verified on the signed build. Always request audio with `SYSTEM_AUDIO_CONSTRAINTS` (`media/capture.ts`); Chromium's default treats it as a microphone (mono, noise suppression, auto gain).
- macOS permissions (`src/main/permissions.ts`, `PermissionBanner`):
  - Screen Recording status comes from `systemPreferences.getMediaAccessStatus('screen')`.
  - macOS keeps reporting `denied` to a running process even after the user grants it, so the banner offers "Restart watchpair" (`app.relaunch()`).
  - System audio has its **own** permission (TCC `AudioCapture`). macOS asks for it on the first capture, but there is no API to read it.
  - If the user denies it, the audio track turns `ended` without any error. The "Choose & check" screen (`ui/ChooseSource.tsx`, `ui/CaptureCheck.tsx`) detects this from the track and level (`media/audioActivity.ts`) and shows a warning. No sound at all for 5 s gives a soft warning; an `ended` track gives an error.
  - To retest: `tccutil reset AudioCapture com.apximax.watchpair`.
  - To retest the flow: `tccutil reset ScreenCapture com.apximax.watchpair`.
- Testing capture on macOS: grant Screen Recording to the signed build (`npm run dist:mac`, then `open dist/mac-arm64/watchpair.app --args --remote-debugging-port=9227`), not to the terminal. macOS lists only the windows on the current Space (desktop).
- macOS permissions in dev: Screen Recording and System Audio Recording are granted to the terminal or IDE that runs `npm run dev`, not to "watchpair".
- Signaling (`signaling/`, the only place that imports Trystero):
  - Nostr relays are pinned in `signaling/config.ts`; the CSP `connect-src` in `src/renderer/index.html` must list exactly them (`signaling/csp.test.ts` checks it). To swap a dead relay, change both.
  - The session code is the room id and the room password (Trystero encrypts SDP with a key derived from it); `maxUsers: 2`.
  - Trystero keeps the page's peer id across rooms, and the other side won't accept the same peer id after it left. So Leave reloads the window (`App.tsx`); a rejoin without the reload never connects.
  - A peer that vanishes without leaving (killed, network gone) stays "connected" on the other side for up to ~a minute.
  - Sharing protocol (`session/signalingSession.ts`), on the `share` control channel: `{type:'start', source, nonce}` then the stream as media; `{type:'stop'}`. One share at a time; on a simultaneous start the lower nonce wins on both sides and the other gets `notice: 'peer-shared-first'`. A share started before the peer joins is sent on join. The session owns the shared stream and stops it when the share ends (stop, window closed, peer left). Change source = remove the old stream, add the new one.
  - "Stop watching" is local for now (`setWatching`); #46 makes the sender pause.
  - Two dev servers re-optimizing deps at the same time (e.g. right after `npm install`) can break each other: start `dev:a`, wait for its window, then `dev:b`.
- Video codec (`media/codecs.ts`, `signaling/peerConnection.ts`): H.264 first via `setCodecPreferences` in a `RTCPeerConnection` subclass passed to Trystero as `rtcPolyfill`. On macOS it is hardware (VideoToolbox). Never set `contentHint = 'motion'` on the shared track: it switches screen capture to software OpenH264. Dev override: `localStorage['watchpair.codec'] = 'H265' | 'AV1' | 'VP9' | 'VP8'`. Findings: `docs/research/codecs.md`.
- Window (`src/main/window.ts`, `window.watchpair.window`): `setSharing` turns on content protection while we share (our window never appears in the capture); `bringToFront` when the peer starts sharing (no fullscreen); `setCloseGuard` with localized texts makes closing the window during a session ask first. The main window has `backgroundThrottling: false` and `autoplayPolicy: 'no-user-gesture-required'` (the viewer plays with sound at once).
- Testing a real share needs two signed builds (capture permission): `open -n dist/mac-arm64/watchpair.app --args --instance=a --remote-debugging-port=9227`, and the same with `--instance=b` and `9228`.
  - On Windows no signing is needed: `npm run dist:win`, then run `dist/win-unpacked/watchpair.exe` with the same flags.
  - Audio tests with both instances on one machine: mute playback on the receiver (b). Otherwise a whole-screen share on a captures b's playback and loops it, which raises the noise floor by about 25 dB and looks like an excluded app leaking.
- Windows dev machine:
  - Node comes from fnm. Git Bash does not load it, so run `eval "$(fnm env --shell bash)"` first.
  - With `core.autocrlf=true`, files are checked out with CRLF and `format:check` fails on every file. Check with `npx prettier --check --end-of-line auto .` instead; git stores LF.
- ESLint 10 is used without `eslint-plugin-react`, which does not support ESLint 10 yet. Hooks are covered by `eslint-plugin-react-hooks`.
- Electron 45 no longer downloads its binary on install, and electron-vite needs it there. `postinstall` runs `install-electron` to fetch it.
- TypeScript is pinned to 6.0.x because typescript-eslint supports only `<6.1`.
