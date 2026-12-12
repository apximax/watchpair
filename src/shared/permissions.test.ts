import { describe, expect, it } from 'vitest'
import { screenPermissionAdvice, type ScreenPermission } from './permissions'

const advice = (status: ScreenPermission, packaged = true, settingsOpened = false) =>
  screenPermissionAdvice({ status, packaged }, { settingsOpened })

describe('screenPermissionAdvice', () => {
  it.each<ScreenPermission>(['granted', 'not-applicable', 'not-determined'])(
    'needs nothing when %s',
    (status) => {
      expect(advice(status)).toBeNull()
    },
  )

  it.each<ScreenPermission>(['denied', 'unknown'])('asks to open settings when %s', (status) => {
    const result = advice(status)
    expect(result?.title).toBe('Allow screen recording')
    expect(result?.actions).toEqual(['open-settings'])
  })

  it('offers a relaunch after the settings were opened', () => {
    const result = advice('denied', true, true)
    expect(result?.actions).toEqual(['open-settings', 'relaunch'])
    expect(result?.text.at(-1)).toMatch(/restarts/)
  })

  it('has no actions when restricted by policy', () => {
    expect(advice('restricted')).toMatchObject({
      title: 'Screen recording is blocked',
      actions: [],
    })
  })

  it('adds the dev-mode note only when not packaged', () => {
    expect(advice('denied', false)?.text.some((t) => t.startsWith('Dev mode'))).toBe(true)
    expect(advice('denied', true)?.text.some((t) => t.startsWith('Dev mode'))).toBe(false)
  })
})
