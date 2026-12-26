# Two-machine test: Mac ↔ Windows 11

A manual end-to-end test over the internet between two real machines (#16; reused for the "movie night" test, #26). Fill in the results table at the end and paste it into the issue.

## Setup

**Builds.** Take both installers from the same GitHub Release (e.g. `v0.1.0-beta.1`): the `.exe` (built by CI) and the `.dmg` (built locally). The [latest release](https://github.com/apximax/watchpair/releases/latest) is public, no GitHub account needed.

**Windows 11**

1. Run `watchpair Setup <version>.exe`. SmartScreen warns about an unsigned app: **More info → Run anyway**.
2. Start watchpair. No permissions are needed; system audio is captured with WASAPI loopback.

**macOS (14.2+)**

1. Open the `.dmg` and drag watchpair to Applications.
2. First start: macOS blocks the self-signed app. **System Settings → Privacy & Security → Open Anyway**.
3. In watchpair, choose what to share once: macOS asks for **Screen Recording** (then restart watchpair from the banner) and, on the first capture, for **System Audio Recording**.

**Networks.** Note what each machine is on (home Wi-Fi, office, mobile hotspot). Different networks are the real test; the same Wi-Fi is the easy case.

## Steps

Do each step, note the result and anything odd. "A" is the machine that creates the session.

| #   | Step                                                                                                          | Expected                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1   | Mac: Create session, send the code. Windows: Join with the code.                                              | Both "Connected" with "direct P2P" in a few seconds. Note the time.                               |
| 2   | Mac: Share screen → pick a window playing a video with sound → Start sharing.                                 | Windows switches to the viewer, picture and sound play; the Mac window comes up "You're sharing". |
| 3   | Watch for a minute.                                                                                           | Smooth picture, sound in sync, no drops.                                                          |
| 4   | Delay: show a stopwatch (e.g. an online clock with milliseconds) on the Mac; photograph both screens at once. | Note the difference.                                                                              |
| 5   | Mac: Change source → Entire screen.                                                                           | Windows shows the whole screen; the Mac watchpair window is not in it.                            |
| 6   | Windows: Stop watching, then Watch in the lobby.                                                              | Back to the lobby with the banner, then the picture again.                                        |
| 7   | Windows: fullscreen (double-click / F11), wait 3 s, move the mouse, Esc.                                      | Controls hide and come back; Esc exits.                                                           |
| 8   | Mac: Stop sharing.                                                                                            | Both back to the lobby.                                                                           |
| 9   | Windows: Share screen → a window with a video → Start sharing.                                                | Same as 2–3, the other way round (Windows system audio on the Mac).                               |
| 10  | Windows: Stop sharing. Then both press Share screen and Start at the same time.                               | One shares, the other watches.                                                                    |
| 11  | Windows: Leave, then Join again with the same code.                                                           | Mac shows "Peer left", then "Connected" again.                                                    |
| 12  | While sharing, turn Wi-Fi off on one side for ~10 s, then on.                                                 | The other side shows "Reconnecting…"; note what happens after (reconnect is #24).                 |
| 13  | A third device/instance joins with the same code.                                                             | It sees "This session is full"; the first two keep going.                                         |
| 14  | Windows: switch to UA and to Cinema Glass, look through the screens.                                          | Texts fit, glass and fonts look right.                                                            |

## What to note

- Works / does not; any error text (a screenshot helps).
- Time to connect; video smoothness and sharpness (by eye — numbers come with the stats, #20); sound quality, sync, echo (voice chat on the same machine is heard by the peer, known: #27).
- CPU load or fan noise on the sharing machine.
- Anything confusing in the UI.

## Results (paste into the issue)

```
Build: v…            Date: …
Mac: model, macOS version, network:
Windows: model, Windows version, network:

| # | Result (ok / issue) | Notes |
|---|---------------------|-------|
| 1 |                     |       |
| 2 |                     |       |
| 3 |                     |       |
| 4 |                     | delay ≈ … ms |
| 5 |                     |       |
| 6 |                     |       |
| 7 |                     |       |
| 8 |                     |       |
| 9 |                     |       |
| 10 |                    |       |
| 11 |                    |       |
| 12 |                    |       |
| 13 |                    |       |
| 14 |                    |       |

Other findings:
```
