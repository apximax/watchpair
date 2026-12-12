import { describe, expect, it } from 'vitest'
import type { CaptureSource } from '../../../shared/api'
import {
  findLastSource,
  LAST_SOURCE_KEY,
  loadLastSource,
  parseLastSource,
  saveLastSource,
} from './lastSource'

const source = (
  id: string,
  name: string,
  kind: CaptureSource['kind'] = 'window',
): CaptureSource => ({
  id,
  name,
  kind,
  thumbnail: 'data:',
  appIcon: null,
})

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem'> & { data: Record<string, string> } {
  const data: Record<string, string> = {}
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

describe('last source storage', () => {
  it('round-trips id, kind and name only', () => {
    const storage = memoryStorage()
    saveLastSource(storage, source('window:42:0', 'VLC — movie.mkv'))
    expect(JSON.parse(storage.data[LAST_SOURCE_KEY] ?? '')).toEqual({
      id: 'window:42:0',
      kind: 'window',
      name: 'VLC — movie.mkv',
    })
    expect(loadLastSource(storage)).toEqual({
      id: 'window:42:0',
      kind: 'window',
      name: 'VLC — movie.mkv',
    })
  })

  it('rejects missing or malformed values', () => {
    for (const raw of [
      null,
      '',
      'not json',
      '42',
      '{"id":1}',
      '{"id":"a","name":"b","kind":"tab"}',
    ]) {
      expect(parseLastSource(raw)).toBeNull()
    }
  })
})

describe('findLastSource', () => {
  const list = [source('screen:1:0', 'Entire screen', 'screen'), source('window:7:0', 'IINA')]

  it('finds by id', () => {
    expect(
      findLastSource(list, { id: 'window:7:0', kind: 'window', name: 'old title' })?.name,
    ).toBe('IINA')
  })

  it('falls back to kind and name when the id changed', () => {
    expect(findLastSource(list, { id: 'window:99:0', kind: 'window', name: 'IINA' })?.id).toBe(
      'window:7:0',
    )
  })

  it('returns null when the source is gone or nothing was saved', () => {
    expect(findLastSource(list, { id: 'window:99:0', kind: 'window', name: 'VLC' })).toBeNull()
    expect(findLastSource(list, { id: 'x', kind: 'screen', name: 'IINA' })).toBeNull()
    expect(findLastSource(list, null)).toBeNull()
  })
})
