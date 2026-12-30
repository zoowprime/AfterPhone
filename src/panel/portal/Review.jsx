import { useCallback, useEffect, useState } from 'react'
import { Avatar } from '../common/Dialog'
import { Icon } from '../icons'
import Answers from './Answers'
import { decideApplication, giveRoleBack, staffApplications } from './portalApi'
import './Portal.css'

/* =========================================
   STAFF : LIRE LES CANDIDATURES ET LES DOSSIERS, PUIS RÉPONDRE
   Recruteur : candidatures seulement. Modérateur et plus : tout.
   Le bot donne le rôle et envoie la réponse en message privé.
   ========================================= */

const KIND = { candidature: 'Candidature', entreprise: 'Entreprise', groupe: 'Groupe' }
const when = (time) => new Date(time).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Review({ forms, commentMax = 1000, onWaiting }) {
  const [status, setStatus] = useState('pending')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [kind, setKind] = useState('all')
  const [notice, setNotice] = useState(null)

  const receive = useCallback(
    (next) => {
      setData(next)
      setError('')
      onWaiting?.(next.waiting)
    },
    [onWaiting],
  )
  useEffect(() => {
    let live = true
    const load = () =>
      staffApplications(status)
        .then((next) => live && receive(next))
        .catch((e) => live && setError(e.message))
    load()
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 30000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [status, receive])

  const switchTo = (next) => {
    setStatus(next)
    setData(null)
    setSelected(null)
    setNotice(null)
  }
  const done = (next) => {
    receive(next)
    setNotice({ text: next.message, warning: next.warning })
  }

  const list = (data?.list || []).filter((a) => kind === 'all' || a.kind === kind)
  const open = list.find((a) => a.id === selected)
  const kinds = [...new Set((data?.list || []).map((a) => a.kind))]

  return (
    <div className={`pn-review ${open ? 'has-open' : ''}`}>
      <div className="pn-choices pn-review-filters">
        <button type="button" className={`pn-choice ${status === 'pending' ? 'is-active' : ''}`} onClick={() => switchTo('pending')}>
          À lire{data ? ` (${data.waiting})` : ''}
        </button>
        <button type="button" className={`pn-choice ${status === 'done' ? 'is-active' : ''}`} onClick={() => switchTo('done')}>
          Traitées
        </button>
        {kinds.length > 1 && (
          <select className="pn-input" value={kind} aria-label="Sorte de demande" onChange={(e) => setKind(e.target.value)}>
            <option value="all">Toutes les demandes</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {KIND[k]}
              </option>
            ))}
          </select>
        )}
      </div>
      {notice && (
        <p className={`pn-review-notice ${notice.warning ? 'is-warning' : ''}`} role="status">
          <Icon name={notice.warning ? 'warning' : 'check'} size={18} />
          {notice.text}
        </p>
      )}
      {error && <p className="pn-dialog-error" role="alert">{error}</p>}
      {!data && !error && <p className="pn-loading">Chargement…</p>}
      {data && !list.length && <p className="pn-empty">{status === 'pending' ? 'Tout est lu. Les nouvelles candidatures et les nouveaux dossiers arrivent ici.' : 'Aucune demande traitée pour le moment.'}</p>}

      {list.length > 0 && (
        <div className="pn-review-split">
          <ul className="pn-review-list">
            {list.map((a) => (
              <li key={a.id}>
                <button type="button" className={a.id === selected ? 'is-active' : ''} onClick={() => setSelected(a.id)}>
                  <Avatar name={a.title} size={38} />
                  <span>
                    <strong>{a.title}</strong>
                    <small>
                      {KIND[a.kind]} · @{a.username} · {when(a.decidedAt || a.createdAt)}
                    </small>
                  </span>
                  {a.status !== 'pending' && <i className={`pn-review-state is-${a.status}`}>{a.statusLabel}</i>}
                </button>
              </li>
            ))}
          </ul>
          {open ? (
            <Detail key={`${open.id}-${open.status}`} a={open} form={forms.find((f) => f.id === open.kind)} commentMax={commentMax} onDone={done} onBack={() => setSelected(null)} />
          ) : (
            <p className="pn-empty pn-review-pick">Choisis une demande pour lire les réponses.</p>
          )}
        </div>
      )}
    </div>
  )
}

function Detail({ a, form, commentMax, onDone, onBack }) {
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [changing, setChanging] = useState(a.status === 'pending')

  const run = async (action) => {
    setBusy(true)
    setError('')
    try {
      onDone(await action())
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }
  const answer = (accept) => {
    if (!accept && comment.trim().length < 3) return setError('Explique le refus : le joueur reçoit ton commentaire.')
    return run(() => decideApplication(a.id, accept, comment))
  }

  return (
    <section className="pn-review-detail pn-glass-card">
      <button type="button" className="pn-ghost-button pn-review-back" onClick={onBack}>
        <Icon name="chevron" size={16} className="pn-flip" /> Retour à la liste
      </button>
      <header>
        <h2>{a.title}</h2>
        <p>
          {KIND[a.kind]} de {a.displayName} (@{a.username}), envoyée le {when(a.createdAt)}
        </p>
      </header>

      {a.status !== 'pending' && (
        <div className={`pn-review-past is-${a.status}`}>
          <p>
            <strong>{a.statusLabel}</strong> par {a.decidedBy}, le {when(a.decidedAt)}
            {a.interviewedAt && `. Entré en entretien le ${when(a.interviewedAt)}`}
          </p>
          {a.comment && <blockquote>{a.comment}</blockquote>}
          {a.kind === 'entreprise' && a.status === 'accepted' && <p>Création : onglet Staff, puis Gouvernement, « Entreprises à créer » si un gouvernement est en place.</p>}
          <div className="pn-status-actions">
            {a.interviewedAt && a.status === 'accepted' && (
              <button type="button" className="pn-ghost-button" disabled={busy} onClick={() => run(() => giveRoleBack(a.id))}>
                Redonner le rôle candidature validée
              </button>
            )}
            {!changing && (
              <button type="button" className="pn-ghost-button" onClick={() => setChanging(true)}>
                Changer la réponse
              </button>
            )}
          </div>
        </div>
      )}

      <Answers form={form} answers={a.answers} />

      {changing && (
        <div className="pn-review-answer">
          <label htmlFor="pn-review-comment">Commentaire pour le joueur</label>
          <textarea id="pn-review-comment" className="pn-input" rows={3} maxLength={commentMax} value={comment} placeholder="Envoyé avec la réponse, en message privé. Obligatoire pour un refus." onChange={(e) => setComment(e.target.value)} />
          <div className="pn-status-actions">
            {a.status !== 'refused' && (
              <button type="button" className="pn-ghost-button is-refuse" disabled={busy} onClick={() => answer(false)}>
                <Icon name="close" size={17} /> Refuser
              </button>
            )}
            {a.status !== 'accepted' && (
              <button type="button" className="pn-button is-accept" disabled={busy} onClick={() => answer(true)}>
                <Icon name="check" size={17} /> Accepter
              </button>
            )}
          </div>
        </div>
      )}
      {error && <p className="pn-dialog-error" role="alert">{error}</p>}
    </section>
  )
}
