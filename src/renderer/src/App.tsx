import { useState } from 'react'
import type { CaptureSource } from '../../shared/api'
import { formatVersions } from '../../shared/appInfo'
import { CapturePanel, SourcePicker } from './ui'

export function App(): React.JSX.Element {
  const { platform, versions, instance } = window.watchpair
  const [source, setSource] = useState<CaptureSource | null>(null)

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
      <h1>watchpair</h1>
      {instance && <p>Instance: {instance}</p>}
      <p>
        {platform} · {formatVersions(versions)}
      </p>
      <SourcePicker onSelected={setSource} />
      <CapturePanel source={source} />
    </main>
  )
}
