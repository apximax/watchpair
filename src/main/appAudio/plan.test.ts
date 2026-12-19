import { describe, expect, it } from 'vitest'
import {
  int16ToFloat32,
  macSupportsProcessTaps,
  pickExcludedRoot,
  planAppAudio,
  windowsSupportsProcessLoopback,
} from './plan'

describe('planAppAudio', () => {
  it('captures the app of a shared window', () => {
    expect(planAppAudio('window:12345:0')).toEqual({ mode: 'window', windowId: 12345 })
  })
  it('excludes voice chats when a screen is shared', () => {
    expect(planAppAudio('screen:1:0')).toEqual({ mode: 'exclude-voice' })
  })
  it('rejects other ids', () => {
    expect(planAppAudio('web-contents-media-stream:1')).toBeNull()
    expect(planAppAudio('window:0:0')).toBeNull()
  })
})

describe('pickExcludedRoot', () => {
  it('picks the root Discord process', () => {
    const root = pickExcludedRoot([
      { ProcessId: 10, ParentProcessId: 5, Name: 'Update.exe' },
      { ProcessId: 11, ParentProcessId: 10, Name: 'Discord.exe' },
      { ProcessId: 12, ParentProcessId: 11, Name: 'Discord.exe' },
      { ProcessId: 20, ParentProcessId: 1, Name: 'Telegram.exe' },
    ])
    expect(root?.ProcessId).toBe(11)
  })
  it('falls back to the next voice app, or null', () => {
    expect(
      pickExcludedRoot([{ ProcessId: 20, ParentProcessId: 1, Name: 'Telegram.exe' }])?.ProcessId,
    ).toBe(20)
    expect(
      pickExcludedRoot([{ ProcessId: 1, ParentProcessId: 0, Name: 'explorer.exe' }]),
    ).toBeNull()
  })
})

describe('OS support', () => {
  it('needs Windows build 20348+', () => {
    expect(windowsSupportsProcessLoopback('10.0.22631')).toBe(true)
    expect(windowsSupportsProcessLoopback('10.0.19045')).toBe(false)
  })
  it('needs macOS 14.2+ (Darwin 23.2)', () => {
    expect(macSupportsProcessTaps('23.2.0')).toBe(true)
    expect(macSupportsProcessTaps('23.1.0')).toBe(false)
    expect(macSupportsProcessTaps('27.2.0')).toBe(true)
  })
})

describe('int16ToFloat32', () => {
  it('scales samples', () => {
    const bytes = new Uint8Array(new Int16Array([0, 16384, -32768]).buffer)
    expect(Array.from(int16ToFloat32(bytes))).toEqual([0, 0.5, -1])
  })
})
