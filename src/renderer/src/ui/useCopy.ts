import { useEffect, useRef, useState } from 'react'

/** Copies text to the clipboard; `copied` is true for a moment after a successful copy. */
export function useCopy(ms = 2000): { copied: boolean; copy: (text: string) => void } {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = (text: string): void => {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setCopied(false), ms)
      },
      () => setCopied(false), // e.g. the window lost focus; nothing to show
    )
  }
  return { copied, copy }
}
