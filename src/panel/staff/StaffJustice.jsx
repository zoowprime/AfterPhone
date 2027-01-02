import { useCallback, useEffect, useState } from 'react'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import JudgmentDocument from '../justice/JudgmentDocument'
import { penaltyLine } from '../justice/pieces'
import { staffJustice, staffJusticeCancel } from '../panelApi'
import { formatWhen } from './staffText'
import '../government/GovernmentPanel.css'

/* STAFF → JUSTICE : jugements (annuler : Resp. staff et +), affaires, équipe de la cour, avocats. Lecture : Modérateur. */

export default function StaffJustice({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(null)
  const [reading, setReading] = useState(null)
  const load = useCallback(() => { staffJustice().then(setData).catch((e) => setError(e.message)) }, [])
  useEffect(load, [load])
  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  return (
    <>
      {!data.name && <div className="pn-notice"><p>La cour n’existe pas encore. Pour la créer : fiche du futur juge en chef, Créer une entreprise, secteur Justice. Une seule fois. Les avocats, eux, ouvrent un Cabinet d’avocats.</p></div>}
      <section className="pn-staff-card">
        <header><h3><Icon name="gavel" size={20} /> Jugements</h3></header>
        <p className="pn-muted">Annuler un jugement retire l’amende, libère le condamné et efface la ligne du casier.</p>
        {!data.judgments.length && <p className="pn-muted">Aucun jugement.</p>}
        <ul className="pn-staff-items pn-gov-list">
          {data.judgments.map((j) => (
            <li key={j.id}>
              <span className="pn-player-names"><strong>{j.number} {j.versus}</strong><small>{j.cancelled ? j.cancelledReason : `${j.verdictLabel}. ${penaltyLine(j)}`}. Juge {j.judge}, {formatWhen(j.at)}</small></span>
              <button type="button" className="pn-mini" onClick={() => setReading(j)}>Lire</button>
              {can.company && !j.cancelled && <button type="button" className="pn-mini is-danger" onClick={() => setAsking(j)}>Annuler</button>}
            </li>
          ))}
        </ul>
      </section>
      <section className="pn-staff-card">
        <header><h3><Icon name="book" size={20} /> Affaires ({data.cases.length})</h3></header>
        {!data.cases.length && <p className="pn-muted">Aucune affaire.</p>}
        <ul className="pn-staff-items pn-gov-list">
          {data.cases.map((c) => <li key={c.id}><span className="pn-player-names"><strong>{c.number} {c.versus}</strong><small>{c.title}, {formatWhen(c.createdAt)}</small></span><span className="pn-badge">{c.statusLabel}</span></li>)}
        </ul>
      </section>
      <section className="pn-staff-card">
        <header><h3><Icon name="users" size={20} /> La cour et le barreau</h3></header>
        <ul className="pn-staff-items pn-gov-list">
          {data.team.map((m) => <li key={m.id}><span className="pn-player-names"><strong>{m.name}</strong><small>{m.label}</small></span></li>)}
          {data.lawyers.map((l) => <li key={l.id}><span className="pn-player-names"><strong>Me {l.name}</strong><small>{l.statusLabel}{l.firm ? `, ${l.firm}` : ''}</small></span></li>)}
        </ul>
      </section>
      {reading && <Dialog title={`Jugement ${reading.number}`} icon="gavel" wide onClose={() => setReading(null)}><JudgmentDocument j={reading} /></Dialog>}
      {asking && (
        <ConfirmDialog title={`Annuler le jugement ${asking.number} ?`} tone="danger" motif="required" confirmLabel="Annuler le jugement" onClose={() => setAsking(null)}
          onConfirm={async (motif) => {
            const out = await staffJusticeCancel(asking.id, motif)
            setData(out)
            onToast(out.message)
            setAsking(null)
          }}>
          <p>{asking.versus}. Une amende déjà payée est rendue. Les dommages déjà versés à la victime ne sont pas repris.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
