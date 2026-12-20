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
import type { CaptureSource } from '../../shared/api'
import { useT } from './i18n'
import {
  AppHeader,
  ChooseSource,
  Lobby,
  NewYearDecor,
  PermissionBanner,
  SessionFull,
  SharingView,
  StartScreen,
  useConnectionStats,
  Viewer,
} from './ui'
import type { StartMode } from './ui/CaptureCheck'
import { resolveView, type Screen } from './ui/view'
import './App.css'

/** Nostr is the default backend; MQTT becomes a setting in #22. */
const signaling = createNostrSignaling()

export function App(): React.JSX.Element {
  const { platform, versions, instance } = window.watchpair
  const { t, language } = useT()
  const [screen, setScreen] = useState<Screen>({ name: 'start' })
  const { session, snapshot, start, leave } = useSession()
  // Bumped when screen recording becomes granted, to reload the source list without a restart.
  const [pickerKey, setPickerKey] = useState(0)
  const lastStatus = useRef<ScreenPermission | null>(null)
  const view = resolveView(screen, snapshot)
  // Stats while a share flows between us (#20).
  const streaming =
    snapshot?.status === 'connected' &&
    (snapshot.localSharing?.live === true || snapshot.peerSharing !== null)
  const stats = useConnectionStats(session, streaming)

  const onPermission = useCallback((status: ScreenPermission) => {
    const previous = lastStatus.current
    lastStatus.current = status
    if (status === 'granted' && previous !== null && previous !== 'granted') {
      setPickerKey((k) => k + 1)
    }
  }, [])

  // While we share, our window stays out of any capture (also of our own full-screen share).
  const sharing = snapshot?.localSharing !== null && snapshot?.localSharing !== undefined
  useEffect(() => {
    void window.watchpair.window.setSharing(sharing)
  }, [sharing])

  // The peer started sharing: bring the window to the front (never fullscreen).
  const peerSource = snapshot?.peerSharing?.sourceName ?? null
  useEffect(() => {
    if (peerSource !== null) void window.watchpair.window.bringToFront()
  }, [peerSource])

  // Closing the window during a session asks first.
  const inSession = session !== null
  useEffect(() => {
    void window.watchpair.window.setCloseGuard(
      inSession
        ? {
            message: t('closeGuard.message'),
            detail: t('closeGuard.detail'),
            leave: t('closeGuard.leave'),
            cancel: t('closeGuard.cancel'),
          }
        : null,
    )
    // `t` changes with the language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inSession, language])

  const enter = (code: string): void => {
    start(code)
    setScreen({ name: 'lobby' })
  }

  const startMode = (): StartMode => {
    if (snapshot?.localSharing) return 'change'
    if (snapshot?.peerSharing) return 'blocked'
    return snapshot?.status === 'connected' ? 'share' : 'when-joins'
  }

  const onStart = (stream: MediaStream, source: CaptureSource): void => {
    if (!session) return
    if (snapshot?.localSharing) session.replaceSource(stream, source.name)
    else session.startSharing(stream, source.name)
    setScreen({ name: 'lobby' })
  }

  return (
    <>
      <NewYearDecor
        scene={
          view === 'viewer'
            ? 'none'
            : snapshot?.localSharing
              ? 'still'
              : view === 'lobby'
                ? 'lobby'
                : 'full'
        }
      />
      <AppHeader
        instance={instance}
        meta={session ? undefined : `${platform} · ${formatVersions(versions)}`}
        code={snapshot && view !== 'lobby' && view !== 'full' ? snapshot.code : null}
        status={view === 'full' ? 'full' : (snapshot?.status ?? null)}
        stats={stats}
        signaling={session?.signaling}
      />
      <main className={`app__content${view === 'viewer' ? ' app__content--full' : ''}`}>
        {view !== 'viewer' && <PermissionBanner onStatus={onPermission} />}
        {view === 'start' || !snapshot || !session ? (
          <StartScreen
            onCreate={() => enter(generateSessionCode())}
            onJoin={(code) => enter(formatSessionCode(code))}
          />
        ) : view === 'full' ? (
          <SessionFull
            code={snapshot.code}
            onBack={() => void leave().then(() => setScreen({ name: 'start' }))}
          />
        ) : view === 'lobby' ? (
          <Lobby
            session={snapshot}
            onLeave={() => void leave().then(() => setScreen({ name: 'start' }))}
            onShare={() => setScreen({ name: 'choose', autoPickLast: false, change: false })}
            onShareAgain={() => setScreen({ name: 'choose', autoPickLast: true, change: false })}
            onWatch={() => session.setWatching(true)}
          />
        ) : view === 'sharing' && snapshot.localSharing ? (
          <SharingView
            sharing={snapshot.localSharing}
            status={snapshot.status}
            stats={stats}
            onChangeSource={() => setScreen({ name: 'choose', autoPickLast: false, change: true })}
            onStop={() => session.stopSharing()}
          />
        ) : view === 'viewer' && snapshot.peerSharing ? (
          <Viewer
            sharing={snapshot.peerSharing}
            status={snapshot.status}
            stats={stats}
            signaling={session.signaling}
            onStopWatching={() => session.setWatching(false)}
          />
        ) : (
          <ChooseSource
            key={pickerKey}
            autoPickLast={screen.name === 'choose' && screen.autoPickLast}
            mode={startMode()}
            onStart={onStart}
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
