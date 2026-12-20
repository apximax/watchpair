import './NewYearDecor.css'

/**
 * Where the decorations are shown:
 * - `lobby`: everything, with the fir tree in the corner;
 * - `full`: snow, drifts, baubles and a twinkling garland (start, Choose & check, …);
 * - `still`: only the garland, not twinkling (while we share);
 * - `none`: nothing (the viewer: the garland would hang over the movie).
 */
export type DecorScene = 'lobby' | 'full' | 'still' | 'none'

/**
 * New Year Night decorations (#68), pure CSS. Rendered always; NewYearDecor.css shows them only
 * under `[data-theme='new-year']` and stops all motion for `prefers-reduced-motion`.
 */
export function NewYearDecor({ scene }: { scene: DecorScene }): React.JSX.Element | null {
  if (scene === 'none') return null
  return (
    <div className="ny-decor" aria-hidden="true" data-scene={scene}>
      {scene !== 'still' && (
        <>
          <div className="ny-snow" />
          <div className="ny-drift" />
          <div className="ny-baubles" />
        </>
      )}
      {scene === 'lobby' && <div className="ny-tree" />}
      <div className={`ny-garland${scene === 'still' ? ' ny-garland--still' : ''}`} />
    </div>
  )
}
