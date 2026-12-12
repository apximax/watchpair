import { useCallback, useEffect, useState } from 'react'
import type { CaptureSource } from '../../../shared/api'
import './SourcePicker.css'

type LoadState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string }

interface SourcePickerProps {
  /** Called after main has accepted the selection. */
  onSelected?: (source: CaptureSource) => void
}

/** Lets the user pick a screen or window to share; the choice is stored in main for capture. */
export function SourcePicker({ onSelected }: SourcePickerProps): React.JSX.Element {
  const [sources, setSources] = useState<CaptureSource[]>([])
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [highlighted, setHighlighted] = useState<string | null>(null)
  const [selected, setSelected] = useState<CaptureSource | null>(null)
  const [selectError, setSelectError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoad({ status: 'loading' })
    try {
      const list = await window.watchpair.capture.listSources()
      setSources(list)
      setHighlighted((id) => (list.some((s) => s.id === id) ? id : null))
      setLoad({ status: 'ready' })
    } catch (error) {
      setLoad({ status: 'error', message: errorMessage(error) })
    }
  }, [])

  useEffect(() => {
    // Initial load of the source list; the state updates happen after the IPC call resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  const confirm = async (): Promise<void> => {
    if (!highlighted) return
    setSelectError(null)
    try {
      const source = await window.watchpair.capture.selectSource(highlighted)
      setSelected(source)
      onSelected?.(source)
    } catch (error) {
      setSelectError(errorMessage(error))
    }
  }

  const screens = sources.filter((s) => s.kind === 'screen')
  const windows = sources.filter((s) => s.kind === 'window')

  return (
    <section className="source-picker card">
      <header className="source-picker__header">
        <h2>Choose what to share</h2>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => void refresh()}
          disabled={load.status === 'loading'}
        >
          {load.status === 'loading' ? 'Loading…' : 'Refresh'}
        </button>
      </header>

      {load.status === 'error' && (
        <p className="source-picker__message source-picker__message--error">
          Could not list screens and windows: {load.message}
        </p>
      )}
      {load.status === 'ready' && sources.length === 0 && (
        <p className="source-picker__message">
          No screens or windows found. On macOS, check the Screen Recording permission (see above).
        </p>
      )}

      <SourceGroup
        title="Screens"
        sources={screens}
        highlighted={highlighted}
        onPick={setHighlighted}
      />
      <SourceGroup
        title="Windows"
        sources={windows}
        highlighted={highlighted}
        onPick={setHighlighted}
      />

      <footer className="source-picker__footer">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => void confirm()}
          disabled={!highlighted}
        >
          Use this source
        </button>
        {selected && (
          <span className="source-picker__selected">
            Selected: <b>{selected.name}</b>
          </span>
        )}
        {selectError && (
          <span className="source-picker__message source-picker__message--error">
            {selectError}
          </span>
        )}
      </footer>
    </section>
  )
}

interface SourceGroupProps {
  title: string
  sources: CaptureSource[]
  highlighted: string | null
  onPick: (id: string) => void
}

function SourceGroup({
  title,
  sources,
  highlighted,
  onPick,
}: SourceGroupProps): React.JSX.Element | null {
  if (sources.length === 0) return null
  return (
    <div className="source-group">
      <h3>{title}</h3>
      <div className="source-group__grid">
        {sources.map((source) => (
          <button
            key={source.id}
            type="button"
            className={`source-card${source.id === highlighted ? ' source-card--active' : ''}`}
            onClick={() => onPick(source.id)}
            aria-pressed={source.id === highlighted}
            title={source.name}
          >
            <img className="source-card__thumb" src={source.thumbnail} alt="" />
            <span className="source-card__label">
              {source.appIcon && <img className="source-card__icon" src={source.appIcon} alt="" />}
              <span className="source-card__name">{source.name}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  // ipcRenderer.invoke wraps main-process errors: "Error invoking remote method '…': Error: <msg>"
  return message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}
