# Video codecs (#18)

Electron 45.7 (Chromium), measured on macOS 27.2, Apple Silicon. The test: two signed instances share a screen or window, and we read `getStats` on the sender.

## What is offered

- **Sender video codecs, in Chromium's order:**
  - VP8, rtx;
  - H264 `42001f` / `42e01f` / `4d001f` (packetization-mode 1 and 0);
  - AV1, VP9 (profiles 0 and 2);
  - H264 `640034` (High 5.2);
  - **H265**;
  - red, ulpfec.
- **Receiver H.264 / H.265:**
  - H264 `42001f`, `42e01f`, `4d001f`, `f4001f`, `64001f` (High, level 3.1);
  - H265 profiles 1 and 2.
  - `640034` is sender-only. Putting it in `setCodecPreferences` next to receiver codecs makes `setLocalDescription` fail ("Duplicate payload type"), and Trystero then closes the connection. So we use the receiver list.
- **`mediaCapabilities.encodingInfo`** (webrtc, 1440p60, 25 Mbps): H264, H265, AV1 and VP9 are supported, but only H265 is reported as power-efficient. That flag is wrong for H.264: the stats below show VideoToolbox.

## Encoder per codec

Shared source: a QuickTime window playing a 4K wallpaper video (`Golden Gate.mov`), captured at 3022×1700, 30 fps. The #17 encoder settings were on. Measured after 40 s.

| Preferred codec     | Encoder          | Power-efficient | Resolution | fps | Bitrate   |
| ------------------- | ---------------- | --------------- | ---------- | --- | --------- |
| **H.264** (default) | **VideoToolbox** | yes             | 3022×1700  | 30  | 11.6 Mbps |
| H.265               | VideoToolbox     | yes             | 3022×1700  | 30  | 9.8 Mbps  |
| VP8 (old default)   | libvpx           | no              | 3022×1700  | 30  | 7.5 Mbps  |
| AV1 ¹               | libaom           | no              | 3022×1652  | 28  | 22.9 Mbps |
| VP9 ¹               | libvpx           | no              | 3022×1652  | 29  | 23.6 Mbps |

¹ Measured on the synthetic noise page (see below), not on the video.

The negotiated H.264 is High `64001f`. VideoToolbox encodes it at full resolution, so level 3.1 is not enforced.

## Findings

- **`contentHint = 'motion'` turns off hardware H.264 for screen tracks.**
  - With `motion`, the same screen track is encoded by OpenH264 (software) and scaled down early.
  - With no hint, or with `detail` / `text`, it is encoded by VideoToolbox at full resolution. The same was seen in a loopback test inside the page.
  - So #17's `contentHint: motion` was removed. `degradationPreference: maintain-framerate` still keeps the frame rate under load.
- **H.264 Baseline at small sizes** (for example 320×180 at start) is encoded by OpenH264. High is preferred first.
- **Extreme content:** a page of random noise at 3K is the worst case.
  - With VideoToolbox H.264 it produced many "huge" frames (`hugeFramesSent`). Bandwidth estimation then fell to about 5 Mbps and the frame rate to 4–10 fps.
  - libvpx VP8 kept 25 Mbps and 30 fps on the same page.
  - Real video was fine (table above). Check again with a real movie in the movie-night test (#26).
- **HEVC:**
  - It is offered and hardware-encoded on this Mac, with the lowest bitrate for the same picture.
  - It is not the default:
    - Windows needs the HEVC Video Extensions for hardware HEVC;
    - the viewer must be able to decode it;
    - Chromium's WebRTC HEVC support is new.
  - Revisit after the Windows test. Try it with `localStorage['watchpair.codec'] = 'H265'`.
- **AV1:** offered, but software only (libaom) on this machine. Not useful at 1440p60.

## Capture: 1440p60 (#19)

- `getDisplayMedia` asks for `{ width: { max: 2560 }, height: { max: 1440 }, frameRate: { ideal: 60, max: 60 } }` (`media/capture.ts`).
- Chromium scales the source down to fit the box, keeps the aspect ratio and never upscales (`resizeMode: crop-and-scale`).
- Without the constraints it captured 3024×1964 at 30 fps.
- Frames only arrive when the source changes, so a still screen gives far fewer than 60.

Results on macOS, two signed instances, after 30 s:

| Source                          | Captured  | Capture fps | Sent fps | Viewer fps | Encoder      | Bitrate   |
| ------------------------------- | --------- | ----------- | -------- | ---------- | ------------ | --------- |
| Window, 60 fps canvas animation | 2560×1400 | 58          | 58       | 57.3       | VideoToolbox | 7.1 Mbps  |
| Whole screen, Retina 3024×1964  | 2216×1438 | 56          | 57       | 56.7       | VideoToolbox | 9.7 Mbps  |
| QuickTime window, 4K video      | 2556×1438 | 58          | 57       | 57.7       | VideoToolbox | 11.2 Mbps |

- Capture fps is the media-source `framesPerSecond`.
- Viewer fps is from `getVideoPlaybackQuality` over 3 s.

## How it is wired

- `media/codecs.ts` `preferVideoCodecs` orders the codecs:
  - H.264 with packetization-mode 1 first, High → Main → Constrained Baseline → Baseline;
  - then mode 0;
  - then the rest in Chromium's order (rtx / red / ulpfec kept).
- `signaling/peerConnection.ts` is a `RTCPeerConnection` subclass that Trystero creates (`rtcPolyfill`). It calls `setCodecPreferences` in `addTrack` for video, before the offer.
- Dev override: `localStorage['watchpair.codec'] = 'H265' | 'AV1' | 'VP9' | 'VP8'`.

## Windows: still to check

On the Windows 11 machine:

- outbound `encoderImplementation` for H.264, expected to be Media Foundation (hardware) rather than OpenH264;
- the same `contentHint` effect.

Tracked on #18.
