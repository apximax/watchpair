import { useEffect, useState } from 'react'
import { summarizeStats, type ConnectionStats, type StatsSample } from '../media'
import type { Session } from '../session'

const INTERVAL_MS = 1000

/** Polls the session's WebRTC stats once a second while `active`; null otherwise. */
export function useConnectionStats(
  session: Session | null,
  active: boolean,
): ConnectionStats | null {
  const [stats, setStats] = useState<ConnectionStats | null>(null)

  useEffect(() => {
    if (!session || !active) return
    let previous: StatsSample | null = null
    let stopped = false
    const poll = async (): Promise<void> => {
      const report = await session.getStats().catch(() => null)
      if (stopped) return
      const sample = report ? summarizeStats(report, previous) : null
      previous = sample
      setStats(sample?.stats ?? null)
    }
    void poll()
    const timer = setInterval(() => void poll(), INTERVAL_MS)
    return () => {
      stopped = true
      clearInterval(timer)
      setStats(null)
    }
  }, [session, active])

  return session && active ? stats : null
}
