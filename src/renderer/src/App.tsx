import { formatVersions } from '../../shared/appInfo'

export function App(): React.JSX.Element {
  const { platform, versions } = window.watchpair

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
      <h1>watchpair</h1>
      <p>
        {platform} · {formatVersions(versions)}
      </p>
    </main>
  )
}
