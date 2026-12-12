import { ThemeSwitch } from './ThemeSwitch'
import './AppHeader.css'

interface AppHeaderProps {
  /** `--instance` id, shown so two local instances are easy to tell apart. */
  instance: string | null
  /** Small muted line on the right, e.g. platform and versions. */
  meta?: string
}

/** The top bar inside the window: brand, instance, theme switch. */
export function AppHeader({ instance, meta }: AppHeaderProps): React.JSX.Element {
  return (
    <header className="app-header">
      <span className="app-header__brand">watchpair</span>
      {instance && <span className="app-header__instance mono">{instance}</span>}
      <span className="app-header__spacer" />
      {meta && <span className="app-header__meta muted">{meta}</span>}
      <ThemeSwitch />
    </header>
  )
}
