import { describe, expect, it } from 'vitest'
import {
  decideDisplayMedia,
  toCaptureSources,
  type ImageLike,
  type RawSource,
} from './captureSources'

const image = (data: string): ImageLike => ({ isEmpty: () => false, toDataURL: () => data })
const empty: ImageLike = { isEmpty: () => true, toDataURL: () => 'data:image/png;base64,' }

const source = (id: string, name: string, extra: Partial<RawSource> = {}): RawSource => ({
  id,
  name,
  thumbnail: image(`thumb:${id}`),
  ...extra,
})

describe('toCaptureSources', () => {
  it('maps fields and marks screens and windows', () => {
    const [screen, window] = toCaptureSources(
      [
        source('screen:1:0', 'Entire Screen'),
        source('window:7:0', 'Browser', { appIcon: image('icon') }),
      ],
      new Set(),
    )
    expect(screen).toEqual({
      id: 'screen:1:0',
      name: 'Entire Screen',
      kind: 'screen',
      thumbnail: 'thumb:screen:1:0',
      appIcon: null,
    })
    expect(window).toMatchObject({ id: 'window:7:0', kind: 'window', appIcon: 'icon' })
  })

  it('puts screens first in system order, then windows by name', () => {
    const ids = toCaptureSources(
      [
        source('window:2:0', 'Zed'),
        source('screen:2:0', 'Screen 2'),
        source('window:3:0', 'alpha'),
        source('screen:1:0', 'Screen 1'),
      ],
      new Set(),
    ).map((s) => s.id)
    expect(ids).toEqual(['screen:2:0', 'screen:1:0', 'window:3:0', 'window:2:0'])
  })

  it('excludes our own windows', () => {
    const ids = toCaptureSources(
      [source('window:1:0', 'watchpair'), source('window:2:0', 'Player')],
      new Set(['window:1:0']),
    ).map((s) => s.id)
    expect(ids).toEqual(['window:2:0'])
  })

  it('drops windows without a name or thumbnail, but keeps screens', () => {
    const ids = toCaptureSources(
      [
        source('window:1:0', '   '),
        source('window:2:0', 'Hidden', { thumbnail: empty }),
        source('screen:1:0', 'Screen', { thumbnail: empty }),
      ],
      new Set(),
    ).map((s) => s.id)
    expect(ids).toEqual(['screen:1:0'])
  })

  it('treats an empty app icon as null', () => {
    const [window] = toCaptureSources([source('window:1:0', 'App', { appIcon: empty })], new Set())
    expect(window?.appIcon).toBeNull()
  })
})

describe('decideDisplayMedia', () => {
  const selected = { id: 'screen:1:0', name: 'Entire screen' }
  const base = { trusted: true, videoRequested: true, audioRequested: true, selected }

  it('grants the selected source with system audio', () => {
    expect(decideDisplayMedia(base)).toEqual({ video: selected, audio: 'loopback' })
  })

  it('grants video only when audio was not requested', () => {
    expect(decideDisplayMedia({ ...base, audioRequested: false })).toEqual({ video: selected })
  })

  it.each([
    ['untrusted caller', { trusted: false }],
    ['no selected source', { selected: null }],
    ['no video requested', { videoRequested: false }],
  ])('denies: %s', (_, override) => {
    expect(decideDisplayMedia({ ...base, ...override })).toBeNull()
  })
})
