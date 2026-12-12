import { describe, expect, it } from 'vitest'
import { DEFAULT_VOLUME, loadVolume, parseVolume, saveVolume, VOLUME_STORAGE_KEY } from './volume'

describe('volume setting', () => {
  it('round-trips and clamps', () => {
    const data: Record<string, string> = {}
    const storage = {
      getItem: (k: string) => data[k] ?? null,
      setItem: (k: string, v: string) => void (data[k] = v),
    }
    saveVolume(storage, { volume: 0.4, muted: true })
    expect(loadVolume(storage)).toEqual({ volume: 0.4, muted: true })
    expect(parseVolume('{"volume":3}')).toEqual({ volume: 1, muted: false })
    expect(parseVolume('{"volume":-1,"muted":true}')).toEqual({ volume: 0, muted: true })
    expect(data[VOLUME_STORAGE_KEY]).toBeDefined()
  })

  it('falls back to full volume for junk', () => {
    for (const raw of [null, '', 'x', '42', '{"volume":"loud"}']) {
      expect(parseVolume(raw)).toEqual(DEFAULT_VOLUME)
    }
  })
})
