import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { followExcludedRoot } from './follow'
import type { WinProcess } from './plan'

const discord = (pid: number): WinProcess => ({
  ProcessId: pid,
  ParentProcessId: 1,
  Name: 'Discord.exe',
})
const other: WinProcess = { ProcessId: 99, ParentProcessId: 1, Name: 'explorer.exe' }

describe('followExcludedRoot', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('reports a restarted voice app (new PID)', async () => {
    const list = vi.fn().mockResolvedValue([other, discord(20)])
    const onChange = vi.fn()
    const follower = followExcludedRoot(discord(10), list, onChange, 1000)
    await vi.advanceTimersByTimeAsync(1000)
    expect(onChange).toHaveBeenCalledWith(discord(20))
    follower.stop()
  })

  it('stays quiet while the root is the same', async () => {
    const onChange = vi.fn()
    const follower = followExcludedRoot(discord(10), async () => [discord(10)], onChange, 1000)
    await vi.advanceTimersByTimeAsync(5000)
    expect(onChange).not.toHaveBeenCalled()
    follower.stop()
  })

  it('reports a voice app that starts or quits during the share', async () => {
    let running: WinProcess[] = [other]
    const onChange = vi.fn()
    const follower = followExcludedRoot(null, async () => running, onChange, 1000)
    await vi.advanceTimersByTimeAsync(1000)
    expect(onChange).not.toHaveBeenCalled()
    running = [other, discord(30)]
    await vi.advanceTimersByTimeAsync(1000)
    expect(onChange).toHaveBeenLastCalledWith(discord(30))
    running = [other]
    await vi.advanceTimersByTimeAsync(1000)
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(onChange).toHaveBeenCalledTimes(2)
    follower.stop()
  })

  it('keeps polling after a failed listing and stops on stop()', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const list = vi
      .fn<() => Promise<WinProcess[]>>()
      .mockRejectedValueOnce(new Error('powershell timed out'))
      .mockResolvedValue([discord(40)])
    const onChange = vi.fn()
    const follower = followExcludedRoot(discord(10), list, onChange, 1000)
    await vi.advanceTimersByTimeAsync(2000)
    expect(onChange).toHaveBeenCalledWith(discord(40))
    follower.stop()
    const calls = list.mock.calls.length
    await vi.advanceTimersByTimeAsync(5000)
    expect(list).toHaveBeenCalledTimes(calls)
  })
})
