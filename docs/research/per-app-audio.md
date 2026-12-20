# Per-application audio (#27): research and spike

**Problem.** System loopback sends everything that plays on the sharer's machine, including the peer's voice from Discord or Telegram. The peer hears themselves with a delay.

**Agreed behaviour:**

- **Window share:** only the audio of the window's app.
- **Screen share:** all audio except voice chat apps.
- A "whole system sound" fallback stays.

Spike branch: `spike/27-per-app-audio`.

## What the platform gives us

|                                  | Electron 45 / Chromium                                 | macOS 14.2+                                                                                                                                                                                         | Windows                                                                                                                                                                                              |
| -------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Whole system mix                 | `audio: 'loopback'` in `setDisplayMediaRequestHandler` | yes (that path)                                                                                                                                                                                     | yes (that path)                                                                                                                                                                                      |
| Only our own page removed        | `restrictOwnAudio` (Chrome 140)                        | yes                                                                                                                                                                                                 | yes                                                                                                                                                                                                  |
| One app only / all but some apps | **no**                                                 | CoreAudio process taps: include **or** exclude a **list** of process objects; the list can be changed live (`kAudioTapPropertyDescription`). macOS 26 adds `bundleIDs` and `processRestoreEnabled`. | Process loopback (`ActivateAudioInterfaceAsync` + `AUDIOCLIENT_PROCESS_LOOPBACK_PARAMS`): include **one** process tree or exclude **one** process tree per stream. Build 20348+, so Windows 11 only. |

So per-app audio needs native code, and its PCM has to become a WebRTC audio track ourselves.

## Libraries looked at

- **[AudioTee](https://github.com/makeusabrew/audiotee)** (MIT, macOS):
  - A Swift CLI that writes PCM to stdout and supports include and exclude.
  - **Not usable as is.** Its PID list is fixed at start, and it exits if a PID has no audio object yet.
  - It has no stereo in its npm release (0.0.7).
  - It taps by PID, but apps play audio from helper processes: `com.google.Chrome.helper`, Slack/Discord helpers, Safari's WebKit GPU process.
  - **Used as a reference** for our own helper.
- **[loopback-capture](https://github.com/WerdoxDev/loopback-capture)** 5.0.0 (MIT, Windows x64 + Linux):
  - A Rust N-API addon, shipped with prebuilt binaries.
  - `start(pid)`: a process tree.
  - `startSystemAudio(cb, excludePid)`: everything but one process tree.
  - Output: s16le stereo 48 kHz. Silent buffers are skipped.
  - **Used** as is: an optional dependency, loaded at runtime, unpacked from the asar.

## The spike implementation

- **macOS:** `native/macos/watchpair-audio.swift`, about 350 lines, built by `scripts/build-mac-audio.sh` and shipped in `Contents/Resources`, signed with our identity.
  - `capture --window <CGWindowID>`:
    - finds the owner PID of the window;
    - taps every CoreAudio process whose _responsible_ app is that PID, or which descends from it.
    - The responsible app is found with `responsibility_get_pid_responsible_for_pid`, as Activity Monitor does. It maps Chrome helpers to Chrome and WebKit's GPU process to Safari.
  - `capture --exclude <bundle ids>`: a global tap without processes whose bundle id, or whose responsible app's bundle id, matches the list. Prefix matching (`id` or `id.*`) catches helper bundles.
  - The helper listens to `kAudioHardwarePropertyProcessObjectList` and updates the tap when processes come and go.
  - Output: Float32 stereo interleaved on stdout. JSON lines on stderr: `format`, `processes`, `error`.
  - The helper exits when stdin closes.
  - `list` prints the audio processes, for debugging.
- **Windows:** `src/main/appAudio/windows.ts`.
  - Window → PID via PowerShell `GetWindowThreadProcessId`. The source id `window:<HWND>:0` carries the HWND.
  - Voice apps via `Get-CimInstance Win32_Process`.
  - The root process of the first running voice app (`pickExcludedRoot`) is excluded.
- **Voice apps:** `VOICE_APPS` in `src/main/appAudio/plan.ts`. Discord, Telegram, Zoom, Teams, Slack, WhatsApp, Signal, Viber, Skype, FaceTime. FaceTime plays through `com.apple.avconferenced`.
- **To the track:**
  1. Main sends Float32 chunks over IPC (`app-audio:data`, about 94 per second).
  2. The renderer posts them to an AudioWorklet (`pcmPlayer.worklet.ts`) with a jitter buffer: 40 ms target, 150 ms cap, silence on underrun.
  3. The worklet feeds a `MediaStreamAudioDestinationNode`, and that track replaces loopback in `startCapture()`.
  - It falls back to loopback when unsupported or on any error.

## Results

### macOS 27.2 (Apple Silicon), signed build

Test setup: QuickTime plays a 440 Hz tone in a window, and `afplay` (Terminal) plays 1000 Hz. Power at each frequency is measured from the captured PCM.

| Test                                                                                         | 440 Hz (QuickTime)     | 1000 Hz (other app)                                        |
| -------------------------------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------- |
| Window share (QuickTime)                                                                     | 0.091                  | 0.00004, ~2000× lower: **removed**                         |
| Screen share, all but voice apps                                                             | 0.122                  | 0.122, both kept as expected                               |
| Screen share, Terminal added to the exclude list, 12 s across 2 `afplay` restarts (new PIDs) | 0.11–0.12 every second | ≤ 0.0002 every second: **removed, new processes followed** |
| End to end: instance a shares the QuickTime window, instance b receives over WebRTC          | −40 dB                 | −139 dB (noise floor)                                      |

- **Permission.** The helper is a child of watchpair and uses watchpair's System Audio Recording permission. There was no extra prompt and the audio was not silent. From a terminal without that permission, the tap silently returns zeros, as Chromium's loopback does.
- **Continuity.** 10 s on the receiver: no dropouts besides QuickTime's own gap when it loops the file.
- **Added latency.**
  - About 11 ms per helper chunk, plus IPC, plus the 40 ms jitter target: about 50–60 ms more than loopback. Not measured end to end yet.
  - The video path has its own capture delay. The A/V offset has to be checked on a real movie.
- The format chip shows stereo · 48 kHz, and the level meter works unchanged.

### Windows 11

Windows 11 (x64), local `npm run dist:win` build. Two instances on one machine (`--instance=a/b`, driven over CDP), connected direct P2P. An Edge window plays 440 Hz, a windowless process 1000 Hz, and a stand-in voice app (`powershell.exe` copied as `discord.exe` or `telegram.exe`) 700 Hz. Levels are measured on the receiver (b) from the WebRTC track.

| Test                                                                     | 440 Hz (Edge) | 700 Hz (voice app) | 1000 Hz (other) |
| ------------------------------------------------------------------------ | ------------- | ------------------ | --------------- |
| Window share (Edge)                                                      | −18.7 dB      | −85.8 dB: removed  | −94.7 dB        |
| Screen share, `discord.exe` the only voice app                           | −27.0 dB      | −75.7…−79.6 dB     | −17.5 dB        |
| Screen share, real Discord also running                                  | −24.3 dB      | −25.0 dB: leaks    | −27.7 dB        |
| Screen share, `telegram.exe` started, then restarted mid-share (b muted) | −19.3 dB      | −78.7…−85.2 dB     | −22.4 dB        |
| Screen share, no voice app (b muted, noise floor)                        | −19.5 dB      | −75.2 dB           | −22.5 dB        |

- **Window share:** only the shared window's process tree. The "App audio" line names the right PID.
- **Screen share:** the voice app is removed down to the noise floor. With two voice processes, only the first one found (in `VOICE_APPS` order) is excluded, and the other leaks, as expected. Discord comes before Telegram, so if both are open while you talk in Telegram, the peer hears themselves.
- **Voice app restarted or started mid-share:** followed. The process list is polled every 3 s, and the capture restarts with the new PID. The voice app leaks for about 2–3 s after a restart.
- **Continuity:** 30 s on the receiver with no dropouts. The swap on restart costs one buffer underrun.
- **Test artifact:** with both instances on one machine and b playing the stream out loud, a whole-screen share on a captures b's playback again and loops it. The noise floor then rises from about −90 to −63 dB, and the excluded tone seems to leak at −50 dB. Mute b, as in the rows marked "b muted". Two real machines don't have this loop.
- **Fixed in the spike after the first Windows run (all platforms):** there is one native capture per track. Before, there was a single global capture, so "Change source" left the peer in silence, and a preview of another source during a share replaced, then on Cancel silenced, the peer's audio. Verified on Windows; on macOS still to check.

Not tested yet: a real Discord call (the peer's voice) and A/V sync on a real movie.

## Limits and risks

- **Windows:**
  - Process loopback is not available on Windows 10. We fall back to loopback, so the echo stays there.
  - Only **one** voice app can be excluded on a screen share.
  - The exclusion is bound to a PID. We poll processes every 3 s (PowerShell, about 1–2 s per call) and restart the capture when the voice app changes, so a restarted voice app leaks for a few seconds and the polling costs some CPU while sharing a screen.
  - Teams is reported not to be capturable by process loopback (microsoft/Windows-classic-samples#414). Excluding it may also fail.
- **macOS:**
  - The aggregate device has no output sub-device. If the default output changes during a share (e.g. AirPods connect), the tap should follow, because `deviceUID` is nil. Not yet tested.
  - `responsibility_get_pid_responsible_for_pid` is private API. Fine for us, since we are not on the App Store; without it we fall back to the process tree.
- A window share includes the window's whole app. Two Chrome windows, one playing music, both go out.
- Sound from an app in a share whose window is on another Space is still captured, because it is per app, not per window.
- PCM goes over IPC through the main process. CPU use looked negligible; a long movie still needs checking.

## Recommendation for the feature

1. **macOS:** keep our own helper. It is small, has no dependency, and follows processes live. Move it to a proper build step and add tests for the selection logic (a Swift test target or a JSON-in/JSON-out mode).
2. **Windows:** keep `loopback-capture`.
   - Replace the PowerShell lookups, which take about 1–2 s each, with a small addon or with `ffi`, or ask the library for a window→pid helper.
   - Pin the version.
3. **UI** (mock on the design site first). On Choose & check, show what is captured:
   - "Sound: Chrome only" or "Sound: everything except Discord";
   - a "Whole system sound" switch;
   - a warning on Windows 10, and when a second voice app is running on Windows.
   - Strings go in en and uk.
4. Keep the loopback fallback. Report the reason to the user only when they asked for app audio and it failed.
5. Measure the A/V offset on a real movie. If audio lags, lower the jitter target, or delay video with `playoutDelayHint` on the receiver.
