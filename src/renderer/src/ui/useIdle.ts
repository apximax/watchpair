import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * True after `ms` without activity; `poke()` marks activity (e.g. on mouse move).
 * Used to hide the viewer's controls and cursor.
 */
export function useIdle(ms: number): { idle: boolean; poke: () => void } {
  const [idle, setIdle] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const poke = useCallback(() => {
    setIdle(false)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setIdle(true), ms)
  }, [ms])

  useEffect(() => {
    timer.current = window.setTimeout(() => setIdle(true), ms)
    return () => window.clearTimeout(timer.current)
  }, [ms])

  return { idle, poke }
}
