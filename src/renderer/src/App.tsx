import { formatVersions } from '../../shared/appInfo'
import { SourcePicker } from './ui'

export function App(): React.JSX.Element {
  const { platform, versions, instance } = window.watchpair

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
      <h1>watchpair</h1>
      {instance && <p>Instance: {instance}</p>}
      <p>
        {platform} · {formatVersions(versions)}
      </p>
      <SourcePicker />
    </main>
  )
}
