import { useEffect, useState } from 'react'
import { Icon } from '../icons'
import { bankAudit } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { AUDIT_ICONS, AUDIT_LABELS, ROLE_SHORT, formatMoney } from './bankText'

/* =========================================
   JOURNAL DE LA BANQUE
   Chaque action faite dans la catégorie Banque : qui, quand, sur quel
   dossier, combien, avec quel motif. Rien n'y est jamais effacé.
   ========================================= */

export function AuditList({ entries, onOpen }) {
  if (!entries.length) return <p className="pn-muted pn-empty-line">Aucune action pour le moment.</p>
  return (
    <ul className="pn-staff-history">
      {entries.map((a) => (
        <li key={a.id}>
          <span className="pn-staff-history-icon">
            <Icon name={AUDIT_ICONS[a.action] || 'bank'} size={16} />
          </span>
          <span className="pn-staff-history-text">
            <strong>
              {AUDIT_LABELS[a.action] || a.action}
              {a.amount !== 0 && ` · ${a.amount > 0 ? '+' : ''}${formatMoney(a.amount)}`}
            </strong>
            <small>
              {formatWhen(a.at)} · par {a.actor}
              {a.actorRole && ` (${ROLE_SHORT[a.actorRole] || a.actorRole})`}
              {a.targetName && (
                <>
                  {' · '}
                  {onOpen && a.targetId ? (
                    <button type="button" className="pn-link" onClick={() => onOpen(a.targetId)}>
                      {a.targetName}
                    </button>
                  ) : (
                    a.targetName
                  )}
                </>
              )}
              {a.oldValue && a.newValue && !a.amount && ` · ${a.oldValue} → ${a.newValue}`}
              {a.note && ` · ${a.note}`}
            </small>
          </span>
        </li>
      ))}
    </ul>
  )
}

function BankAudit({ onOpen }) {
  const [entries, setEntries] = useState(null)
  const [next, setNext] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const load = (before = 0) => {
    setLoading(true)
    bankAudit('', before)
      .then((d) => {
        setEntries((old) => (before ? [...(old || []), ...d.entries] : d.entries))
        setNext(d.next)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }
  useEffect(() => load(0), [])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!entries) return <p className="pn-loading">Chargement…</p>
  return (
    <div className="pn-staff-card">
      <AuditList entries={entries} onOpen={onOpen} />
      {next && (
        <button type="button" className="pn-ghost-button pn-bank-more" onClick={() => load(next)} disabled={loading}>
          {loading ? 'Chargement…' : 'Voir plus'}
        </button>
      )}
    </div>
  )
}

export default BankAudit
