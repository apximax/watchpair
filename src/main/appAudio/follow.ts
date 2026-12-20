import { pickExcludedRoot, type WinProcess } from './plan'

export interface Follower {
  stop(): void
}

/**
 * Windows excludes a voice app by the PID of its root process, fixed when the capture starts.
 * Re-lists the processes every `intervalMs` and calls `onChange` when the root to exclude
 * changes: the voice app restarted (new PID), started after the share began, or quit.
 */
export function followExcludedRoot(
  initial: WinProcess | null,
  listProcesses: () => Promise<WinProcess[]>,
  onChange: (root: WinProcess | null) => void,
  intervalMs = 3000,
): Follower {
  let current = initial
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const tick = async (): Promise<void> => {
    try {
      const next = pickExcludedRoot(await listProcesses())
      if (!stopped && next?.ProcessId !== current?.ProcessId) {
        current = next
        onChange(next)
      }
    } catch (error) {
      console.error('[appAudio] listing processes failed', error)
    }
    if (!stopped) timer = setTimeout(() => void tick(), intervalMs)
  }

  timer = setTimeout(() => void tick(), intervalMs)
  return {
    stop: () => {
      stopped = true
      clearTimeout(timer)
    },
  }
}
