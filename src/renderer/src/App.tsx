import { useCallback, useEffect, useRef, useState } from 'react'
import { formatVersions } from '../../shared/appInfo'
import type { ScreenPermission } from '../../shared/permissions'
import {
  createSignalingSession,
  formatSessionCode,
  generateSessionCode,
  type Session,
  type SessionSnapshot,
} from './session'
import { createNostrSignaling } from './signaling'
import { AppHeader, ChooseSource, Lobby, PermissionBanner, StartScreen } from './ui'
import './App.css'

/** Nostr is the default backend; MQTT becomes a setting in #22. */
const signaling = createNostrSignaling()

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
            onLeave={() => void leave().then(() => setScreen({ name: 'start' }))}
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

/** The current session and its latest snapshot. */
function useSession(): {
  session: Session | null
  snapshot: SessionSnapshot | null
  start: (code: string) => void
  leave: () => Promise<void>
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
    void session?.leave()
    setSession(createSignalingSession(code, signaling))
  }
  const leave = async (): Promise<void> => {
    const current = session
    setSession(null)
    setSnapshot(null)
    await current?.leave().catch(() => {})
    // Trystero keeps this page's peer id across rooms, and the other side does not take the
    // same peer id back after it left, so a later join from this page would never connect.
    // A reload gives the page a fresh peer id (theme and last source survive in storage).
    window.location.reload()
  }
  return { session, snapshot, start, leave }
}
