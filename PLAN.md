# watchpair: plan

## Goal

A small cross-platform desktop app for watching things together. Two people open the app and join one session with a shared code. Either of them can then stream their screen (or one window) together with the system audio to the other one, peer-to-peer, at Discord-Nitro-like quality, with no server of our own.

This is a personal tool for a small circle of people, not a public product.

## MVP scope

In:

- Stream a screen or a single window, plus the system audio.
  - Default 1440p at 60 fps, up to about 25 Mbps.
  - Under load, keep the frame rate and drop resolution.
- Sessions by a 12-character code (e.g. `K7QM-9XHP-2RTD`).
  - At most 2 peers per session.
  - Either peer can stream, one at a time. Roles do not switch mid-stream: the streamer stops first.
- Signaling over public infrastructure.
  - Trystero over Nostr relays; MQTT as a setting.
  - Public STUN servers.
  - A manual copy-paste fallback (offer/answer text blobs).
- Viewer view in the main window, with fullscreen and a volume control. The viewer can stop watching, which pauses sending.
- Streamer view with a "stop" button, hidden from capture, plus a tray / menu bar icon while sharing.
- System notifications for session events when the window is not focused.
- Connection status indicator.
- Auto-reconnect for about 30 s.
- Builds (decided 2026-12-12, to stay within the free Actions tier):
  - Windows `.exe`, unsigned, built by GitHub Actions. CI keeps only the 2 latest build artifacts.
  - macOS `.dmg`, arm64, built **locally only** (`npm run dist:mac`) and signed with a stable self-signed certificate.
- Platforms: Windows 10/11 first, macOS 14.2+ required. Linux is a non-goal.

Out (post-MVP): see the last section.

Voice chat stays in Discord or Telegram. UI polish comes after the core works end to end.

## Milestones

Each milestone is a GitHub milestone. Its tasks are GitHub issues, each sized for one `/my-deliver` run.

### M0: Skeleton and CI

- Scaffold Electron + TypeScript + React with electron-vite and npm. Add ESLint, Prettier and Vitest. Add `CLAUDE.md`.
- Dev mode that runs two app instances on one machine, each with its own user-data dir.
- GitHub Actions:
  - Run lint, type-check and tests on every PR and on main.
  - Build the Windows `.exe` with electron-builder (manually, on `v*` tags, and on PRs that change the packaging). Keep only the 2 latest artifacts.
- The macOS `.dmg` is built locally (`npm run dist:mac`), not in CI: macOS runner minutes cost ~6× Windows.
- Local macOS signing with a stable self-signed certificate from the keychain, so Screen Recording and System Audio permissions survive updates.

### M1: Capture

- Source picker: the list of screens and windows with thumbnails (`desktopCapturer`).
- Capture video plus system audio.
  - Windows: WASAPI loopback.
  - macOS 14.2+: CoreAudio tap, with `NSAudioCaptureUsageDescription` in `Info.plist`.
- macOS permissions: check them, explain what is missing, and link to System Settings.
- Detect a silent or ended audio track (macOS fails silently when permission is missing) and warn the user.
- Local preview of the captured stream.

### M2: P2P session (first two-machine test)

- `signaling` interface plus its Nostr implementation (Trystero, room password = session code).
- Session codes: generate them, let the user enter one, and validate the format.
- Session limit of 2 peers; a third peer is rejected.
- Send the captured stream to the peer.
- Viewer view in the main window: fullscreen and volume.
- Connection status indicator.
- First real test: Mac ↔ Windows 11 machine.

### M3: Quality

- Encoder settings:
  - `maxBitrate` up to about 25 Mbps;
  - `maxFramerate` 60;
  - `degradationPreference: maintain-framerate`;
  - no `contentHint` (`motion` turns off hardware H.264 for screen capture, see #18).
- Codec preference: hardware H.264 by default. Check whether HEVC or AV1 is available.
- 1440p60 capture constraints.
- Collect stats (`getStats`): fps, bitrate, RTT, packet loss, `qualityLimitationReason`.
- Show the stats behind the indicator.

### M4: Reliability

- Manual signaling fallback: compressed offer/answer text blobs, with no relays.
- MQTT signaling as a setting.
- Tray / menu bar icon while sharing.
- The viewer can stop watching: the streamer pauses sending until they watch again.
- System notifications for session events.
- Auto-reconnect on drop: for about 30 s, with a "Reconnecting…" state. After that, end the session with a message.

### M5: MVP release

- Final builds: Windows from CI, macOS locally. Write first-run instructions for Windows (SmartScreen: "Run anyway") and macOS (Privacy & Security: "Open Anyway", permissions).
- The "movie night" test: a full movie between two machines. Record the issues found.

## Post-MVP (GitHub issues labelled `post-mvp`)

1. **Per-application audio capture** (first after MVP, after testing the MVP setup). Loopback captures all system audio, including the peer's voice from Discord, so the peer hears an echo of their own voice. This needs a native module: on Windows, application loopback (process loopback); on macOS, a CoreAudio tap per process. Research it first.
2. TURN relay fallback for networks where a direct connection fails (Cloudflare TURN free tier, or Metered).
3. UI and UX polish.
4. Text chat in the session.
5. Auto-update through a separate public releases-only repository.
6. Experimental 4K60 mode.
7. Optional: a paid Apple Developer ID (notarization) and Windows code signing, if the app is shared beyond friends.
8. Switch roles without leaving the session (#23).
9. Small conveniences: a global hotkey to stop or show, a `watchpair://join/<code>` link, peer nicknames.

## Known risks

- **Audio echo with Discord**: in the MVP, talk from another device (see post-MVP item 1).
- **Silent audio failure on macOS** when the permission is missing: detect it (M1).
- **Public Nostr relays** may be unreliable or blocked: MQTT and manual fallbacks (M4).
- **Strict NATs** may block a direct connection: TURN post-MVP.
- **The quality ceiling of browser WebRTC**: 1440p60 is realistic, 4K60 depends on the encoder. If the quality is not enough, the fallback is a native pipeline (custom capture and encoding, like Discord), which is a much bigger effort.
