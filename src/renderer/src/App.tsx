import { useCallback, useRef, useState } from 'react'
import type { CaptureSource } from '../../shared/api'
import { formatVersions } from '../../shared/appInfo'
import type { ScreenPermission } from '../../shared/permissions'
import { CapturePanel, PermissionBanner, SourcePicker } from './ui'

export function App(): React.JSX.Element {
  const { platform, versions, instance } = window.watchpair
  const [source, setSource] = useState<CaptureSource | null>(null)
  // Bumped when screen recording becomes granted, to reload the source list without a restart.
  const [pickerKey, setPickerKey] = useState(0)
  const lastStatus = useRef<ScreenPermission | null>(null)

  const onPermission = useCallback((status: ScreenPermission) => {
    const previous = lastStatus.current
    lastStatus.current = status
    if (status === 'granted' && previous !== null && previous !== 'granted') {
      setPickerKey((k) => k + 1)
    }
  }, [])

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
      <h1>watchpair</h1>
      {instance && <p>Instance: {instance}</p>}
      <p>
        {platform} · {formatVersions(versions)}
      </p>
      <PermissionBanner onStatus={onPermission} />
      <SourcePicker key={pickerKey} onSelected={setSource} />
      <CapturePanel source={source} />
    </main>
  )
}
