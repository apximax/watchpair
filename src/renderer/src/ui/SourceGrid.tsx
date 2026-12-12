import type { CaptureSource } from '../../../shared/api'
import './SourceGrid.css'
import { useT } from '../i18n'

export type SourceTab = CaptureSource['kind']

export type ListState =
  { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string }

interface SourceGridProps {
  sources: CaptureSource[]
  list: ListState
  tab: SourceTab
  onTab: (tab: SourceTab) => void
  onRefresh: () => void
  selectedId: string | null
  /** The source used last time, tagged "Last used". */
  lastId: string | null
  onPick: (source: CaptureSource) => void
  /** Shows "Back to lobby" when set. */
  onBack?: () => void
}

/** Left side of "Choose & check": Screens/Windows tabs and the tiles of capturable sources. */
export function SourceGrid({
  sources,
  list,
  tab,
  onTab,
  onRefresh,
  selectedId,
  lastId,
  onPick,
  onBack,
}: SourceGridProps): React.JSX.Element {
  const { t } = useT()
  const shown = sources.filter((s) => s.kind === tab)

  return (
    <section className="source-grid card">
      {onBack && (
        <button type="button" className="btn btn--ghost source-grid__back" onClick={onBack}>
          {t('source.back')}
        </button>
      )}
      <h2 className="source-grid__title">{t('source.title')}</h2>
      <p className="source-grid__sub muted">{t('source.sub')}</p>

      <div className="source-grid__bar">
        <div className="tabs" role="group" aria-label={t('source.tabs')}>
          <button type="button" aria-pressed={tab === 'screen'} onClick={() => onTab('screen')}>
            {t('source.screens')}
          </button>
          <button type="button" aria-pressed={tab === 'window'} onClick={() => onTab('window')}>
            {t('source.windows')}
          </button>
        </div>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={onRefresh}
          disabled={list.status === 'loading'}
        >
          {list.status === 'loading' ? t('source.loading') : t('source.refresh')}
        </button>
      </div>

      {list.status === 'error' && (
        <p className="note note--error">{t('source.listError', { message: list.message })}</p>
      )}
      {list.status === 'ready' && shown.length === 0 && (
        <p className="source-grid__empty muted">
          {tab === 'screen' ? t('source.noScreens') : t('source.noWindows')}
        </p>
      )}

      <div className="source-grid__tiles">
        {shown.map((source) => (
          <button
            key={source.id}
            type="button"
            className={`source-tile${source.id === selectedId ? ' is-selected' : ''}`}
            onClick={() => onPick(source)}
            aria-pressed={source.id === selectedId}
            title={source.name}
          >
            <img className="source-tile__thumb" src={source.thumbnail} alt="" />
            {source.id === lastId && (
              <span className="source-tile__tag">{t('source.lastUsed')}</span>
            )}
            <span className="source-tile__label">
              {source.appIcon && <img className="source-tile__icon" src={source.appIcon} alt="" />}
              <span className="source-tile__name">{source.name}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
