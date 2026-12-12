import { describe, expect, it } from 'vitest'
import { formatVersions } from './appInfo'

describe('formatVersions', () => {
  it('lists Electron, Chromium and Node versions in order', () => {
    expect(formatVersions({ electron: '45.7.0', chrome: '142.0.1', node: '24.1.0' })).toBe(
      'Electron 45.7.0 · Chromium 142.0.1 · Node 24.1.0 BROKEN',
    )
  })
})
