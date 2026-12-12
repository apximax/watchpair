import type { CaptureSource } from '../shared/api'

/** The parts of Electron's NativeImage we use (kept minimal so this module has no Electron import). */
export interface ImageLike {
  isEmpty(): boolean
  toDataURL(): string
}

/** The parts of Electron's DesktopCapturerSource we use. */
export interface RawSource {
  id: string
  name: string
  thumbnail: ImageLike
  appIcon?: ImageLike | null
}

/**
 * Maps desktopCapturer sources to CaptureSources: drops our own windows and windows without
 * a name or thumbnail, keeps screens in system order, sorts windows by name.
 */
export function toCaptureSources(
  raw: readonly RawSource[],
  ownWindowIds: ReadonlySet<string>,
): CaptureSource[] {
  const screens: CaptureSource[] = []
  const windows: CaptureSource[] = []

  for (const source of raw) {
    const kind = source.id.startsWith('screen:') ? 'screen' : 'window'
    if (kind === 'window') {
      if (ownWindowIds.has(source.id)) continue
      if (source.name.trim() === '' || source.thumbnail.isEmpty()) continue
    }
    const appIcon = source.appIcon && !source.appIcon.isEmpty() ? source.appIcon.toDataURL() : null
    const item: CaptureSource = {
      id: source.id,
      name: source.name,
      kind,
      thumbnail: source.thumbnail.toDataURL(),
      appIcon,
    }
    ;(kind === 'screen' ? screens : windows).push(item)
  }

  windows.sort((a, b) => a.name.localeCompare(b.name))
  return [...screens, ...windows]
}

/** What main grants to a getDisplayMedia request (Electron's `Streams`, structurally). */
export interface DisplayMediaGrant {
  video: { id: string; name: string }
  audio?: 'loopback'
}

export interface DisplayMediaRequestInfo {
  /** The request comes from our renderer page. */
  trusted: boolean
  videoRequested: boolean
  audioRequested: boolean
  /** The source chosen in the picker, if any. */
  selected: Pick<CaptureSource, 'id' | 'name'> | null
}

/**
 * Decides how to answer a getDisplayMedia request: the selected source as video plus system
 * audio (loopback) when audio was requested, or null (deny) for untrusted callers, missing
 * selection or audio-only requests.
 */
export function decideDisplayMedia(request: DisplayMediaRequestInfo): DisplayMediaGrant | null {
  if (!request.trusted || !request.videoRequested || !request.selected) return null
  const grant: DisplayMediaGrant = {
    video: { id: request.selected.id, name: request.selected.name },
  }
  if (request.audioRequested) grant.audio = 'loopback'
  return grant
}
