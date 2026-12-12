import { describe, expect, it } from 'vitest'
import { isTrustedRendererUrl } from './trust'

describe('isTrustedRendererUrl', () => {
  const dev = 'http://localhost:5173/'
  const prod =
    'file:///Applications/watchpair.app/Contents/Resources/app.asar/out/renderer/index.html'

  it('accepts the dev server origin', () => {
    expect(isTrustedRendererUrl('http://localhost:5173/', dev)).toBe(true)
    expect(isTrustedRendererUrl('http://localhost:5173/#/viewer', dev)).toBe(true)
  })

  it('rejects other origins in dev', () => {
    expect(isTrustedRendererUrl('http://localhost:5174/', dev)).toBe(false)
    expect(isTrustedRendererUrl('https://example.com/', dev)).toBe(false)
  })

  it('accepts only the packaged page in prod, ignoring query and hash', () => {
    expect(isTrustedRendererUrl(`${prod}?x=1#y`, prod)).toBe(true)
    expect(isTrustedRendererUrl('file:///tmp/evil.html', prod)).toBe(false)
    expect(isTrustedRendererUrl('http://localhost:5173/', prod)).toBe(false)
  })

  it('rejects missing or malformed URLs', () => {
    expect(isTrustedRendererUrl(undefined, dev)).toBe(false)
    expect(isTrustedRendererUrl('not a url', dev)).toBe(false)
  })
})
