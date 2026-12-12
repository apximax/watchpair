import { useCallback, useEffect, useRef, useState } from 'react'
import { formatVersions } from '../../shared/appInfo'
import type { ScreenPermission } from '../../shared/permissions'
import {
  createLocalSession,
  formatSessionCode,
  generateSessionCode,
  type Session,
  type SessionSnapshot,
} from './session'
import { AppHeader, ChooseSource, Lobby, PermissionBanner, StartScreen } from './ui'
import './App.css'

type Screen = { name: 'start' } | { name: 'lobby' } | { name: 'choose'; autoPickLast: boolean }

export function App(): React.JSX.Element {
  const { platform, versions, instance } = window.watchpair
  const [screen, setScreen] = useState<Screen>({ name: 'start' })
  const { session, snapshot, start, leave } = useSession()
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

  const enter = (code: string): void => {
    start(code)
    setScreen({ name: 'lobby' })
  }

  return (
    <>
      <AppHeader
        instance={instance}
        meta={session ? undefined : `${platform} · ${formatVersions(versions)}`}
        code={snapshot && screen.name !== 'lobby' ? snapshot.code : null}
        status={snapshot?.status ?? null}
      />
      <main className="app__content">
        <PermissionBanner onStatus={onPermission} />
        {screen.name === 'start' || !snapshot ? (
          <StartScreen
            onCreate={() => enter(generateSessionCode())}
            onJoin={(code) => enter(formatSessionCode(code))}
          />
        ) : screen.name === 'lobby' ? (
          <Lobby
            session={snapshot}
            onLeave={() => {
              leave()
              setScreen({ name: 'start' })
            }}
            onShare={() => setScreen({ name: 'choose', autoPickLast: false })}
            onShareAgain={() => setScreen({ name: 'choose', autoPickLast: true })}
            onWatch={() => {}}
          />
        ) : (
          <ChooseSource
            key={pickerKey}
            autoPickLast={screen.autoPickLast}
            onBack={() => setScreen({ name: 'lobby' })}
          />
        )}
      </main>
    </>
  )
}

/** The current session and its latest snapshot. Signaling-backed sessions come with #11. */
function useSession(): {
  session: Session | null
  snapshot: SessionSnapshot | null
  start: (code: string) => void
  leave: () => void
} {
  const [session, setSession] = useState<Session | null>(null)
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null)

  useEffect(() => {
    if (!session) return
    // Subscribe and take the current state; later changes arrive through the listener.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSnapshot(session.snapshot())
    return session.onChange(setSnapshot)
  }, [session])

  const start = (code: string): void => {
    session?.leave()
    setSession(createLocalSession(code))
  }
  const leave = (): void => {
    session?.leave()
    setSession(null)
    setSnapshot(null)
  }
  return { session, snapshot, start, leave }
}
