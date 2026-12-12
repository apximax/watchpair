import { useCallback, useEffect, useRef, useState } from 'react'
import type { CaptureSource } from '../../../shared/api'
import {
  describeStream,
  initialAudioActivity,
  monitorAudioLevel,
  nextAudioActivity,
  startCapture,
  stopCapture,
} from '../media'
import { CaptureCheck, type CheckState, type StartMode } from './CaptureCheck'
import { findLastSource, loadLastSource, saveLastSource, type LastSource } from './lastSource'
import { SourceGrid, type ListState, type SourceTab } from './SourceGrid'
import './ChooseSource.css'

/**
 * Screen map S4 "Choose & check": pick a screen or window on the left; picking starts a muted
 * preview with the audio check on the right. The primary action hands the running capture
 * over to the session (`onStart`), which owns and stops it from then on.
 */
interface ChooseSourceProps {
  /** Start the preview of the last used source right away ("Share again" in the lobby). */
  autoPickLast?: boolean
  /** Back to the lobby (or to the running share). */
  onBack?: () => void
  mode: StartMode
  /** Takes over the captured stream (start or switch the share). */
  onStart: (stream: MediaStream, source: CaptureSource) => void
}

export function ChooseSource({
  autoPickLast = false,
  onBack,
  mode,
  onStart,
}: ChooseSourceProps): React.JSX.Element {
  const [sources, setSources] = useState<CaptureSource[]>([])
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [last, setLast] = useState<LastSource | null>(() => loadLastSource(localStorage))
  const [tab, setTab] = useState<SourceTab>(() => loadLastSource(localStorage)?.kind ?? 'screen')
  const [selected, setSelected] = useState<CaptureSource | null>(null)
  const [check, setCheck] = useState<CheckState>({ status: 'idle' })

  const streamRef = useRef<MediaStream | null>(null)
  const stopMonitorRef = useRef<(() => void) | null>(null)
  // Bumped on every pick/cancel; a capture that finishes for an older request is dropped.
  const requestRef = useRef(0)

  const release = (): void => {
    stopMonitorRef.current?.()
    stopMonitorRef.current = null
    if (streamRef.current) stopCapture(streamRef.current)
    streamRef.current = null
  }

  const refresh = useCallback(async () => {
    setList({ status: 'loading' })
    try {
      setSources(await window.watchpair.capture.listSources())
      setList({ status: 'ready' })
    } catch (error) {
      setList({ status: 'error', message: errorMessage(error) })
    }
  }, [])

  useEffect(() => {
    // Initial load of the source list; the state updates happen after the IPC call resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  // Unmount ends the preview.
  useEffect(() => () => release(), [])

  const pick = async (source: CaptureSource): Promise<void> => {
    const request = ++requestRef.current
    release()
    setSelected(source)
    setCheck({ status: 'starting' })
    try {
      await window.watchpair.capture.selectSource(source.id)
      const stream = await startCapture()
      if (request !== requestRef.current) {
        stopCapture(stream)
        return
      }
      streamRef.current = stream
      watch(stream, request)
      saveLastSource(localStorage, source)
      setLast({ id: source.id, kind: source.kind, name: source.name })
    } catch (error) {
      if (request === requestRef.current)
        setCheck({ status: 'error', message: errorMessage(error) })
    }
  }

  /** Shows the stream and keeps its track info and audio state up to date. */
  const watch = (stream: MediaStream, request: number): void => {
    const update = (
      patch: (s: Extract<CheckState, { status: 'live' }>) => Partial<typeof s>,
    ): void =>
      setCheck((s) =>
        s.status === 'live' && request === requestRef.current ? { ...s, ...patch(s) } : s,
      )

    const [audioTrack] = stream.getAudioTracks()
    const reading = (peak: number): { now: number; peak: number; ended: boolean } => ({
      now: performance.now(),
      peak,
      ended: audioTrack?.readyState === 'ended',
    })

    setCheck({
      status: 'live',
      stream,
      info: describeStream(stream),
      audio: audioTrack
        ? nextAudioActivity(initialAudioActivity(performance.now()), reading(0))
        : null,
      peak: 0,
    })

    for (const track of stream.getTracks()) {
      track.addEventListener('ended', () => update(() => ({ info: describeStream(stream) })))
    }
    if (audioTrack) {
      audioTrack.addEventListener('ended', () =>
        update((s) => ({ audio: s.audio && nextAudioActivity(s.audio, reading(0)) })),
      )
      stopMonitorRef.current = monitorAudioLevel(audioTrack, (peak) =>
        update((s) => ({ peak, audio: s.audio && nextAudioActivity(s.audio, reading(peak)) })),
      )
    }
  }

  const cancel = (): void => {
    requestRef.current++
    release()
    setSelected(null)
    setCheck({ status: 'idle' })
  }

  /** Hands the live capture to the session: stop monitoring it here, but do not stop it. */
  const start = (): void => {
    const stream = streamRef.current
    if (!stream || !selected) return
    requestRef.current++
    stopMonitorRef.current?.()
    stopMonitorRef.current = null
    streamRef.current = null
    onStart(stream, selected)
  }

  const retry = (): void => {
    if (selected) void pick(selected)
  }

  // "Share again": once the list is in, start the last source's preview if it still exists.
  const autoPicked = useRef(false)
  useEffect(() => {
    if (!autoPickLast || autoPicked.current || list.status !== 'ready') return
    autoPicked.current = true
    const found = findLastSource(sources, last)
    if (!found) return
    // Starting the capture updates state; this runs once per mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab(found.kind)
    void pick(found)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPickLast, list.status, sources, last])

  const lastFound = findLastSource(sources, last)

  return (
    <div className="choose-source">
      <SourceGrid
        sources={sources}
        list={list}
        tab={tab}
        onTab={setTab}
        onRefresh={() => void refresh()}
        selectedId={selected?.id ?? null}
        lastId={lastFound?.id ?? null}
        onPick={(source) => void pick(source)}
        onBack={onBack}
      />
      <CaptureCheck state={check} mode={mode} onCancel={cancel} onRetry={retry} onStart={start} />
    </div>
  )
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  // ipcRenderer.invoke wraps main-process errors: "Error invoking remote method '…': Error: <msg>"
  return message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}
