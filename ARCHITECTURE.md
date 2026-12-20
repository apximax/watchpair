# watchpair: architecture

## Overview

```
 Peer A (streamer)                                      Peer B (viewer)
┌──────────────────────────┐                          ┌──────────────────────────┐
│ main: desktopCapturer,   │                          │ main: windows            │
│  display-media handler   │                          │                          │
│  (video + loopback audio)│                          │                          │
├──────────────────────────┤                          ├──────────────────────────┤
│ renderer                 │   signaling (encrypted   │ renderer                 │
│  ui ─ session ─ media    │◄── SDP/ICE, via public ─►│  ui ─ session ─ media    │
│            │             │   Nostr relays / MQTT /  │            │             │
│        signaling         │   manual copy-paste)     │        signaling         │
│            │             │                          │            │             │
│     RTCPeerConnection ◄──┼─── WebRTC P2P media ────►┼─► RTCPeerConnection      │
└──────────────────────────┘   (DTLS-SRTP, STUN)      └──────────────────────────┘
```

There is no server of our own. The public relays carry only encrypted signaling. Media goes directly between the peers; it is encrypted by WebRTC.

## Stack

- **Electron** (latest stable). Of the options, only Electron offers system-audio loopback on both Windows and macOS 14.2+, plus full Chromium WebRTC controls (bitrate, codecs, `contentHint`) and hardware H.264.
- **TypeScript**, **React** for the UI.
- **electron-vite** for dev and builds, **electron-builder** for packaging, **npm**.
- **Vitest** for unit tests, ESLint and Prettier.
- **Trystero**: WebRTC with serverless signaling (Nostr, MQTT) and room-password encryption.

Rejected:

- Tauri: macOS WKWebView cannot capture system audio, so the media pipeline would have to be rewritten in Rust.
- A native pipeline like Discord's: months of media engineering. Kept as the fallback if quality is not enough.

## Modules

| Module      | Process  | Responsibility                                                                                                                                                                                                                                                                                                                                                             |
| ----------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`      | main     | App lifecycle and windows. Lists capture sources (`desktopCapturer.getSources`). Display-media request handler: `{ video: source, audio: 'loopback' }`. macOS permission checks (Screen Recording, System Audio Recording).                                                                                                                                                |
| `signaling` | renderer | A `Signaling` interface (join a room, exchange offer/answer/ICE, peer join and leave events) with three implementations: `nostr` (default), `mqtt` and `manual` (copy-paste blobs). Nothing outside this module knows which one is used.                                                                                                                                   |
| `session`   | renderer | Session code (generate and validate). Peer limit of 2. Streamer and viewer roles, and switching between them. Connection state machine: idle → connecting → connected → reconnecting → closed. Auto-reconnect.                                                                                                                                                             |
| `media`     | renderer | Capture through `getDisplayMedia` and a check that the audio track is live. Sender parameters: bitrate, fps, `degradationPreference`, codec preferences. Stats collection (`getStats`).                                                                                                                                                                                    |
| `ui`        | renderer | React screens: start (create or enter a code, manual mode), session lobby, source picker with preview, streamer and viewer views (fullscreen, volume), status indicator. Themes via design tokens (`ui/theme`, `data-theme` on `<html>`). All text from locale files (`i18n/`, English and Ukrainian). Screen map: https://apximax.github.io/watchpair-design/screens.html |

Main and renderer talk through a typed preload bridge (`contextBridge`). The renderer runs with `contextIsolation: true` and `nodeIntegration: false`.

## Key decisions

- **The session code is the room password.**
  - 12 characters from an unambiguous alphabet, shown as `XXXX-XXXX-XXXX`.
  - Signaling passes through public relays and is encrypted with a key derived from the code (Trystero: AES-GCM with a PBKDF2 key). The code therefore has to be long enough that it can't be guessed.
- **At most 2 peers per session; one streamer at a time.**
- **Quality first.**
  - Target 1440p60 at up to about 25 Mbps.
  - `degradationPreference: maintain-framerate`: under load, lose resolution, not frames. No `contentHint`: `motion` turns off hardware H.264 for screen tracks in Chromium (#18).
  - Hardware H.264 by default.
- **NAT traversal:** public STUN (`stun.l.google.com:19302`, `stun.cloudflare.com:3478`). No TURN in the MVP.
- **macOS:**
  - `NSAudioCaptureUsageDescription` must be in `Info.plist`. Without it, or without the permission, the audio track is silently empty; `media` detects that.
  - Builds are signed with a stable self-signed certificate, "watchpair Local Signing", kept in the local login keychain (`npm run cert:mac`). Ad-hoc signatures change on every build, which resets the Screen Recording and System Audio permissions.
  - In dev, the permissions apply to the terminal or IDE.
- **Windows:** WASAPI loopback captures the whole system mix, including voice chat apps. Per-application capture is post-MVP.
- **Distribution:** the Windows `.exe` comes from CI (only the 2 latest artifacts are kept), and the macOS `.dmg` is built locally. Both are sent to the other person by hand. Auto-update is post-MVP (through a public releases-only repo, because this repo is private).

## Dev setup

- Two instances on one machine, with separate user-data dirs, connect to each other. This covers most work up to M2.
- Cross-machine tests: Mac (Apple Silicon) ↔ Windows 11 machine.
