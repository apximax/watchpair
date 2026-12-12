import { useCallback, useRef, useState } from 'react'
import type { CaptureSource } from '../../shared/api'
import { formatVersions } from '../../shared/appInfo'
import type { ScreenPermission } from '../../shared/permissions'
import { AppHeader, CapturePanel, PermissionBanner, SourcePicker } from './ui'
import './App.css'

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
    <>
      <AppHeader instance={instance} meta={`${platform} · ${formatVersions(versions)}`} />
      <main className="app__content">
        <PermissionBanner onStatus={onPermission} />
        <SourcePicker key={pickerKey} onSelected={setSource} />
        <CapturePanel source={source} />
      </main>
    </>
  )
}
