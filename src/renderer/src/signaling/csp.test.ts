import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'
import { NOSTR_RELAYS } from './config'

describe('CSP', () => {
  const csp = html.match(/Content-Security-Policy"\s+content="([^"]+)"/)?.[1] ?? ''
  const connectSrc =
    csp
      .split(';')
      .map((d) => d.trim())
      .find((d) => d.startsWith('connect-src')) ?? ''

  it('allows exactly the pinned relays besides self', () => {
    const sources = connectSrc.split(/\s+/).slice(1)
    expect(sources.sort()).toEqual(["'self'", ...NOSTR_RELAYS].sort())
  })
})
