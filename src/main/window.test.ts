import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, BrowserWindow: {}, dialog: {}, ipcMain: {} }))
const { parseCloseGuard } = await import('./window')

describe('parseCloseGuard', () => {
  const ok = { message: 'Leave?', detail: 'The share stops.', leave: 'Leave', cancel: 'Cancel' }

  it('accepts the four texts', () => {
    expect(parseCloseGuard(ok)).toEqual(ok)
  })

  it('clears the guard for null or anything malformed', () => {
    for (const bad of [
      null,
      undefined,
      'x',
      {},
      { ...ok, leave: '' },
      { ...ok, cancel: 3 },
      { ...ok, detail: 'x'.repeat(600) },
    ]) {
      expect(parseCloseGuard(bad)).toBeNull()
    }
  })
})
