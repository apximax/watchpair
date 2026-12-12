import type { RuntimeVersions } from './api'

/** Human-readable runtime versions, e.g. "Electron 45.7.0 · Chromium 142.0.1 · Node 24.1.0". */
export function formatVersions(versions: RuntimeVersions): string {
  return [
    `Electron ${versions.electron}`,
    `Chromium ${versions.chrome}`,
    `Node ${versions.node}`,
  ].join(' · ')
}
