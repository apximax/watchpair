import { useCallback, useEffect, useState } from 'react'
import {
  screenPermissionAdvice,
  type ScreenPermission,
  type ScreenPermissionState,
} from '../../../shared/permissions'
import './PermissionBanner.css'
import { useT } from '../i18n'

interface PermissionBannerProps {
  /** Called with every status read (on mount and whenever the window regains focus). */
  onStatus?: (status: ScreenPermission) => void
}

/** Explains a missing macOS Screen Recording permission and helps to grant it. */
export function PermissionBanner({ onStatus }: PermissionBannerProps): React.JSX.Element | null {
  const { t } = useT()
  const [state, setState] = useState<ScreenPermissionState | null>(null)
  const [settingsOpened, setSettingsOpened] = useState(false)

  const check = useCallback(async () => {
    const next = await window.watchpair.permissions.getScreen()
    setState(next)
    onStatus?.(next.status)
  }, [onStatus])

  useEffect(() => {
    // Read the status now and again whenever the user comes back (e.g. from System Settings).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check()
    const onFocus = (): void => void check()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [check])

  if (!state) return null
  const advice = screenPermissionAdvice(state, { settingsOpened })
  if (!advice) return null

  const openSettings = async (): Promise<void> => {
    await window.watchpair.permissions.openScreenSettings()
    setSettingsOpened(true)
  }

  return (
    <section className="permission-banner note note--error" role="alert">
      <h2>{t(advice.title)}</h2>
      {advice.text.map((key) => (
        <p key={key}>{t(key)}</p>
      ))}
      {advice.actions.length > 0 && (
        <div className="permission-banner__actions">
          {advice.actions.includes('open-settings') && (
            <button type="button" className="btn" onClick={() => void openSettings()}>
              {t('permission.openSettings')}
            </button>
          )}
          {advice.actions.includes('relaunch') && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void window.watchpair.permissions.relaunch()}
            >
              {t('permission.relaunch')}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
