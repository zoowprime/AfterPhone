import { Icon } from '../icons'
import { ACTION_ICONS, ACTION_LABELS, formatWhen } from './staffText'

// Icône d'une action : la sienne, sinon celle de sa famille
const FAMILIES = [[/^(bank|buckme|savings|pro_|vault)/, 'bank'], [/^licence|^health/, 'medical'], [/^(farm|metal|fastfood|dealer|trade)/, 'wrench'], [/^estate/, 'key'], [/^(illegal|street|heist|car)_/, 'ban'], [/^(gov|court)/, 'gavel']]
const iconOf = (action) => ACTION_ICONS[action] || FAMILIES.find(([test]) => test.test(action))?.[1] || 'history'

/* Historique des actions staff faites depuis le panel (le plus récent en haut) */
function StaffHistory({ actions, showTarget = true, onOpen }) {
  if (!actions?.length) return <p className="pn-muted pn-empty-line">Aucune action pour le moment.</p>
  return (
    <ul className="pn-staff-history">
      {actions.map((a) => (
        <li key={a.id}>
          <span className="pn-staff-history-icon">
            <Icon name={iconOf(a.action)} size={34} app />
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
