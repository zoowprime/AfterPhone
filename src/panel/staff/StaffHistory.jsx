import { Icon } from '../icons'
import { ACTION_ICONS, ACTION_LABELS, formatWhen } from './staffText'

/* Historique des actions staff faites depuis le panel (le plus récent en haut) */
function StaffHistory({ actions, showTarget = true, onOpen }) {
  if (!actions?.length) return <p className="pn-muted pn-empty-line">Aucune action pour le moment.</p>
  return (
    <ul className="pn-staff-history">
      {actions.map((a) => (
        <li key={a.id}>
          <span className="pn-staff-history-icon">
            <Icon name={ACTION_ICONS[a.action] || (a.action.startsWith('bank') || a.action.includes('pro') || a.action.includes('buckme') || a.action.includes('savings') ? 'bank' : 'history')} size={34} app />
          </span>
          <span className="pn-staff-history-text">
            <span>
              <strong>{ACTION_LABELS[a.action] || a.action}</strong>
              {showTarget && a.targetId && (
                <>
                  {' · '}
                  {onOpen ? (
                    <button type="button" className="pn-link" onClick={() => onOpen(a.targetId)}>
                      {a.targetName || a.targetId}
                    </button>
                  ) : (
                    a.targetName || a.targetId
                  )}
                </>
              )}
            </span>
            {a.details && <small>{a.details}</small>}
            <small>
              par {a.staffName || a.staffId} · {formatWhen(a.at)}
            </small>
          </span>
        </li>
      ))}
    </ul>
  )
}

export default StaffHistory
