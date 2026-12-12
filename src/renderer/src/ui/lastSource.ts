import type { CaptureSource } from '../../../shared/api'

/** The last source a preview started with; #12 uses it for "Share again" in the lobby. */
export interface LastSource {
  id: string
  kind: CaptureSource['kind']
  name: string
}

/** localStorage key; each instance (`--instance`) has its own user data, so its own value. */
export const LAST_SOURCE_KEY = 'watchpair.lastSource'

type LastSourceStorage = Pick<Storage, 'getItem' | 'setItem'>

export function parseLastSource(raw: string | null): LastSource | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { id, kind, name } = value as Record<string, unknown>
    if (typeof id !== 'string' || typeof name !== 'string') return null
    if (kind !== 'screen' && kind !== 'window') return null
    return { id, kind, name }
  } catch {
    return null
  }
}

export function loadLastSource(storage: LastSourceStorage): LastSource | null {
  try {
    return parseLastSource(storage.getItem(LAST_SOURCE_KEY))
  } catch {
    return null
  }
}

export function saveLastSource(storage: LastSourceStorage, source: CaptureSource): void {
  const last: LastSource = { id: source.id, kind: source.kind, name: source.name }
  try {
    storage.setItem(LAST_SOURCE_KEY, JSON.stringify(last))
  } catch {
    // Storage may be unavailable; remembering the source is only a convenience.
  }
}

/**
 * Finds the last source in a fresh list: by id, else by kind and name (window ids change
 * between app runs). Null when it is gone.
 */
export function findLastSource(
  sources: readonly CaptureSource[],
  last: LastSource | null,
): CaptureSource | null {
  if (!last) return null
  return (
    sources.find((s) => s.id === last.id) ??
    sources.find((s) => s.kind === last.kind && s.name === last.name) ??
    null
  )
}
