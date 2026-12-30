import { useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Result } from '../government/Election'
import { Icon } from '../icons'
import { staffGovElection } from '../panelApi'
import { formatWhen } from './staffText'

/* Staff → Gouvernement : ouvrir ou annuler une élection, retirer un candidat, ouverture automatique */

export default function StaffElection({ e, can, save, onToast }) {
  const [asking, setAsking] = useState(null) // 'open' | 'cancel' | candidat
  const go = async (op, body) => {
    await save(() => staffGovElection(op, body))
    setAsking(null)
  }
  const on = e.status !== 'none'
  const text = e.status === 'candidacy' ? `Candidatures jusqu’au ${formatWhen(e.candidacyEnd)}, puis 48 heures de vote.`
    : e.status === 'voting' ? `Vote jusqu’au ${formatWhen(e.voteEnd)}. ${e.voters} ${e.voters > 1 ? 'votants' : 'votant'}. Les voix restent cachées jusqu’à la fin.`
      : e.nextAt ? `Pas d’élection en cours. La prochaine s’ouvre toute seule le ${formatWhen(e.nextAt)}.` : 'Pas d’élection en cours.'
  return (
    <>
      <section className="pn-staff-card">
        <header><h3><Icon name="star" size={20} /> Élection du gouverneur</h3></header>
        <p className="pn-muted">{text}{e.cancelled ? ` Dernière élection : ${e.cancelled}` : ''}</p>
        {e.last && !e.last.handed && <p className="pn-gov-why">{e.last.winner} a gagné, mais n’a pas pu prendre son poste. Change le patron du gouvernement dans Staff, Entreprises.</p>}
        {on && (
          <ul className="pn-gov-candidates">
            {e.candidates.map((c) => (
              <li key={c.id}>
                <header>
                  <span className="pn-player-names"><strong>{c.name}</strong><small>{c.slogan}</small></span>
                  {can.company && <button type="button" className="pn-mini is-danger" aria-label={`Retirer ${c.name}`} onClick={() => setAsking(c)}>Retirer</button>}
                </header>
                <p>{c.program}</p>
              </li>
            ))}
          </ul>
        )}
        {can.company && (
          <div className="pn-gov-buttons">
            {on ? <button type="button" className="pn-button pn-button-danger" onClick={() => setAsking('cancel')}>Annuler l’élection</button>
              : <button type="button" className="pn-button" onClick={() => setAsking('open')}>Ouvrir une élection</button>}
            <button type="button" className="pn-ghost-button" onClick={() => go('auto', { on: !e.auto }).catch((err) => onToast(err.message))}>
              {e.auto ? 'Arrêter les élections automatiques' : 'Une élection toutes les 4 semaines'}
            </button>
          </div>
        )}
      </section>
      {!on && e.last && <Result last={e.last} />}
      {asking === 'open' && (
        <ConfirmDialog title="Ouvrir une élection ?" icon="star" confirmLabel="Ouvrir" onClose={() => setAsking(null)} onConfirm={() => go('open')}>
          <p>Les joueurs se présentent pendant 5 jours, puis votent pendant 48 heures. À la fin, le gagnant devient gouverneur tout seul.{e.auto ? ' Ensuite, une élection revient toutes les 4 semaines.' : ''}</p>
        </ConfirmDialog>
      )}
      {asking === 'cancel' && (
        <ConfirmDialog title="Annuler l’élection ?" tone="danger" motif="required" motifPlaceholder="Pourquoi ? (les joueurs le lisent)" confirmLabel="Annuler l’élection" onClose={() => setAsking(null)} onConfirm={(motif) => go('cancel', { motif })}>
          <p>Les candidatures et les votes sont perdus. Le gouverneur reste en place.</p>
        </ConfirmDialog>
      )}
      {asking?.id && (
        <ConfirmDialog title={`Retirer ${asking.name} ?`} tone="danger" motif="required" motifPlaceholder="Pourquoi ? (le candidat le reçoit)" confirmLabel="Retirer" onClose={() => setAsking(null)} onConfirm={(motif) => go('remove', { candidateId: asking.id, motif })}>
          <p>Cette personne ne pourra plus se présenter à cette élection.{e.status === 'voting' ? ' Les voix déjà données à ce candidat sont perdues.' : ''}</p>
        </ConfirmDialog>
      )}
    </>
  )
}
