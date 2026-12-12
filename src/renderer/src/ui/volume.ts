/** Viewer volume (0..1) and mute, remembered per instance. */
export interface VolumeSetting {
  volume: number
  muted: boolean
}

export const VOLUME_STORAGE_KEY = 'watchpair.volume'
export const DEFAULT_VOLUME: VolumeSetting = { volume: 1, muted: false }

type VolumeStorage = Pick<Storage, 'getItem' | 'setItem'>

export function parseVolume(raw: string | null): VolumeSetting {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null
    if (typeof value !== 'object' || value === null) return DEFAULT_VOLUME
    const { volume, muted } = value as Record<string, unknown>
    if (typeof volume !== 'number' || !Number.isFinite(volume)) return DEFAULT_VOLUME
    return { volume: Math.min(1, Math.max(0, volume)), muted: muted === true }
  } catch {
    return DEFAULT_VOLUME
  }
}

export function loadVolume(storage: VolumeStorage): VolumeSetting {
  try {
    return parseVolume(storage.getItem(VOLUME_STORAGE_KEY))
  } catch {
    return DEFAULT_VOLUME
  }
}

export function saveVolume(storage: VolumeStorage, setting: VolumeSetting): void {
  try {
    storage.setItem(VOLUME_STORAGE_KEY, JSON.stringify(setting))
  } catch {
    // Remembering the volume is only a convenience.
  }
}
