import { formatTime, useNow } from '../system/clock'

/* Barre d'état façon iPad : heure et date à gauche, Wi-Fi et batterie à droite.
   darkLeft / darkRight : texte sombre (app claire de ce côté). Toucher la droite ouvre le Centre de contrôle. */
function PadStatusBar({ darkLeft, darkRight, hideTime, onOpenControl }) {
  const now = useNow()
  return (
    <div className="pad-status">
      <span className={`pad-status-left ${darkLeft ? 'is-dark' : ''} ${hideTime ? 'is-hidden' : ''}`}>
        <b>{formatTime(now)}</b>
        {now.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
      </span>
      <button type="button" className={`pad-status-right ${darkRight ? 'is-dark' : ''}`} onClick={onOpenControl} aria-label="Ouvrir le Centre de contrôle">
        <svg viewBox="0 0 18 13" className="pad-wifi" aria-hidden="true">
          <path d="M9 12.3 11.5 9.5a3.6 3.6 0 0 0-5 0L9 12.3zM3.7 6.6l1.5 1.6a5.5 5.5 0 0 1 7.6 0l1.5-1.6a7.7 7.7 0 0 0-10.6 0zM.8 3.7l1.5 1.6a9.7 9.7 0 0 1 13.4 0l1.5-1.6a11.9 11.9 0 0 0-16.4 0z" />
        </svg>
        100 %
        <i className="pad-battery" />
      </button>
    </div>
  )
}

export default PadStatusBar
