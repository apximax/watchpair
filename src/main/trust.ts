/**
 * True when `url` belongs to our renderer page: same origin as the dev server, or the exact
 * packaged `file://` page (ignoring query and hash).
 */
export function isTrustedRendererUrl(url: string | undefined, rendererUrl: string): boolean {
  if (!url) return false
  let actual: URL
  let expected: URL
  try {
    actual = new URL(url)
    expected = new URL(rendererUrl)
  } catch {
    return false
  }
  if (expected.protocol === 'file:') {
    return actual.protocol === 'file:' && actual.pathname === expected.pathname
  }
  return actual.origin === expected.origin
}
