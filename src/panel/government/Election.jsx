import { useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { govElection } from '../panelApi'
import { formatWhen } from '../staff/staffText'

/* =========================================
   ACTIONS → GOUVERNEMENT → ÉLECTIONS
   Candidatures (5 jours), vote secret (48 h), dernier résultat. Règles : AfterBot src/government/elections.js.
   Le bot n'envoie aucun nombre de voix avant la fin du vote.
   ========================================= */

export default function Election({ data, act, onToast }) {
  const e = data.election
  const [asking, setAsking] = useState(null) // { vote } ou { leave: true }
  if (!data.name) return <section className="pn-staff-card"><p className="pn-muted pn-empty-line">Pas encore de gouvernement en ville. Le staff nommera un premier gouverneur.</p></section>
  const confirm = async (fn) => {
    await act(fn).catch((err) => onToast(err.message))
    setAsking(null)
  }
  const voting = e.status === 'voting'
  return (
    <>
      {e.status === 'none' && (
        <section className="pn-staff-card">
          <h3>Pas d’élection en cours</h3>
          <p className="pn-muted">Quand une élection s’ouvre, une annonce s’affiche sur le panel. Tout le monde peut se présenter, puis voter.</p>
        </section>
      )}
      {e.status === 'candidacy' && <Campaign e={e} act={act} onLeave={() => setAsking({ leave: true })} />}
      {voting && (
        <section className="pn-staff-card">
          <h3>Vote pour le gouverneur</h3>
          <p className="pn-muted">Jusqu’au {formatWhen(e.voteEnd)}. Une voix par joueur, et personne ne voit ton choix. {e.voters} {e.voters > 1 ? 'joueurs ont' : 'joueur a'} voté.</p>
          {(e.voted || e.whyNotVote) && <p className="pn-gov-why">{e.voted ? 'Tu as voté. Le résultat s’affiche ici à la fin du vote.' : e.whyNotVote}</p>}
        </section>
      )}
      {e.status !== 'none' && (
        <section className="pn-staff-card">
          <h3>Candidats ({e.candidates.length})</h3>
          {!e.candidates.length && <p className="pn-muted">Personne ne s’est encore présenté.</p>}
          <ul className="pn-gov-candidates">
            {e.candidates.map((c) => (
              <li key={c.id}>
                <header>
                  <span className="pn-staff-thumb">{c.name.slice(0, 1)}</span>
                  <span className="pn-player-names"><strong>{c.name}{c.mine ? ' (toi)' : ''}</strong><small>{c.slogan}</small></span>
                  {voting && !e.voted && !e.whyNotVote && <button type="button" className="pn-button" aria-label={`Voter pour ${c.name}`} onClick={() => setAsking({ vote: c })}>Voter</button>}
                </header>
                <p>{c.program}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {e.last && <Result last={e.last} />}
      {asking?.vote && (
        <ConfirmDialog title={`Voter pour ${asking.vote.name} ?`} icon="check" confirmLabel="Voter" onClose={() => setAsking(null)} onConfirm={() => confirm(() => govElection('vote', { candidateId: asking.vote.id }))}>
          <p>Tu ne pourras pas changer ton vote ensuite.</p>
        </ConfirmDialog>
      )}
      {asking?.leave && (
        <ConfirmDialog title="Retirer ta candidature ?" tone="danger" confirmLabel="Retirer" onClose={() => setAsking(null)} onConfirm={() => confirm(() => govElection('leave'))}>
          <p>Tu peux te présenter de nouveau tant que les candidatures sont ouvertes.</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function Campaign({ e, act, onLeave }) {
  const mine = e.candidates.find((c) => c.mine)
  const [slogan, setSlogan] = useState(mine?.slogan || '')
  const [program, setProgram] = useState(mine?.program || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await act(() => govElection('run', { slogan, program }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="pn-staff-card">
      <h3>{mine ? 'Ta candidature' : 'Te présenter comme gouverneur'}</h3>
      <p className="pn-muted">Candidatures jusqu’au {formatWhen(e.candidacyEnd)}, puis 48 heures de vote. S’il n’y a qu’un candidat, il est élu sans vote.</p>
      {!mine && e.whyNotRun ? <p className="pn-gov-why">{e.whyNotRun}</p> : (
        <form className="pn-gov-form" onSubmit={send}>
          {e.leavesJob && <p className="pn-gov-why">Si tu gagnes, tu quittes ton métier chez {e.leavesJob}.</p>}
          <label className="pn-input-wrap"><span className="pn-input-label">Slogan</span><input className="pn-input" value={slogan} maxLength={e.limits.slogan} placeholder="Une ville plus sûre" onChange={(ev) => setSlogan(ev.target.value)} /></label>
          <label className="pn-input-wrap"><span className="pn-input-label">Programme</span><textarea className="pn-input" rows={5} maxLength={e.limits.program} value={program} placeholder="Ce que tu veux changer : lois, taxe, police, hôpital" onChange={(ev) => setProgram(ev.target.value)} /></label>
          {error && <p className="pn-dialog-error" role="alert">{error}</p>}
          <div className="pn-gov-buttons">
            <button type="submit" className="pn-button" disabled={busy || slogan.trim().length < 3 || program.trim().length < 30}>{mine ? 'Enregistrer' : 'Me présenter'}</button>
            {mine && <button type="button" className="pn-ghost-button" onClick={onLeave}>Retirer ma candidature</button>}
          </div>
        </form>
      )}
    </section>
  )
}

export function Result({ last }) {
  const total = last.candidates.reduce((n, c) => n + c.votes, 0)
  return (
    <section className="pn-staff-card">
      <header><h3><Icon name="star" size={20} /> Dernière élection : {last.winner}</h3></header>
      <p className="pn-muted">Le {formatWhen(last.at)}. {total ? `${last.voters} ${last.voters > 1 ? 'votants' : 'votant'}.` : 'Seule candidature, élue sans vote.'}{last.drawn ? ' Égalité, départagée au sort.' : ''}</p>
      {total > 0 && (
        <ul className="pn-gov-results">
          {last.candidates.map((c) => (
            <li key={c.id} className={c.won ? 'is-won' : ''}>
              <span>{c.name}</span><strong>{c.votes} voix, {Math.round((c.votes / total) * 100)} %</strong>
              <i style={{ width: `${(c.votes / total) * 100}%` }} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
