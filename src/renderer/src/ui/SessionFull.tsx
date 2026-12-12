import { useT } from '../i18n'
import './SessionFull.css'

interface SessionFullProps {
  code: string
  onBack: () => void
}

/** Screen map S10 "Session is full": we were refused because two people are already in. */
export function SessionFull({ code, onBack }: SessionFullProps): React.JSX.Element {
  const { t } = useT()
  return (
    <section className="session-full card" role="alert">
      <div className="session-full__seats" aria-hidden="true">
        <span />
        <span />
      </div>
      <p className="session-full__badge">{t('full.seats', { taken: 2, total: 2 })}</p>
      <h2>{t('full.title')}</h2>
      <p className="muted">{t('full.text')}</p>
      <p className="session-full__code mono">{t('full.code', { code })}</p>
      <button type="button" className="btn btn--primary" onClick={onBack}>
        {t('full.back')}
      </button>
    </section>
  )
}
