import { formatTime, useNow } from './clock'

/* Barre d'état : heure, réseau (4 barres) et batterie toujours à 100 %.
   La petite barre sous le réseau et la batterie ouvre le Centre de contrôle. */
function StatusBar({ dark, hideTime, onOpenControl, controlOpen, island }) {
  const now = useNow()

  return (
    <div className={`status-bar ${dark ? 'status-bar-dark' : ''}`}>
      <span className={`status-time ${hideTime ? 'is-hidden' : ''}`}>{formatTime(now)}</span>
      {/* L'île s'élargit pour afficher un court message (ex. mode silencieux) */}
      <div className={`dynamic-island ${island ? 'is-wide' : ''}`}>
        {island && (
          <span className="island-message" key={island.key}>
            <span className={`island-badge ${island.alert ? 'is-alert' : ''}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={island.icon} /></svg>
            </span>
            <span>{island.text}</span>
          </span>
        )}
        <span className="island-camera"></span>
      </div>
      <div className="status-right">
        <div className="status-icons" aria-label="Réseau excellent, batterie 100 %">
          <svg className="status-signal" viewBox="0 0 18 12" aria-hidden="true">
            <rect x="0" y="8" width="3" height="4" rx="1" />
            <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
            <rect x="10" y="3" width="3" height="9" rx="1" />
            <rect x="15" y="0" width="3" height="12" rx="1" />
          </svg>
          <span className="status-network">5G</span>
          <span className="status-battery">
            <span className="status-battery-level">100</span>
          </span>
        </div>
        <button
          type="button"
          className={`control-pull ${controlOpen ? 'is-open' : ''}`}
          onClick={onOpenControl}
          aria-label="Ouvrir le Centre de contrôle"
        >
          <span />
        </button>
      </div>
    </div>
  )
}

export default StatusBar
