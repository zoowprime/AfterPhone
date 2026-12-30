import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog } from '../common/Dialog'
import { lawPenalty } from '../government/laws'
import { Icon } from '../icons'
import { staffGov, staffGovPermit, staffGovRepeal, staffGovSettings } from '../panelApi'
import NumbersCard from './NumbersCard'
import StaffElection from './StaffElection'
import { formatWhen } from './staffText'
import '../government/GovernmentPanel.css'

/* =========================================
   STAFF → GOUVERNEMENT
   Entreprises à créer (licence accordée), élection (StaffElection.jsx), taxe maximum, lois en vigueur, licences, équipe.
   Lecture : Modérateur ; annuler une loi ou changer une licence : Resp. staff et +.
   ========================================= */

export default function StaffGovernment({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(null) // { law } ou { permit }
  const load = useCallback(() => {
    staffGov().then(setData).catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])
  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const save = async (fn) => {
    const out = await fn()
    setData(out)
    onToast(out.message)
    setAsking(null)
  }
  if (!data.name) return <div className="pn-notice"><p>Le gouvernement n’existe pas encore. Pour le créer : fiche d’un joueur, Créer une entreprise, secteur Gouvernement. Une seule fois.</p></div>
  return (
    <>
      <section className="pn-staff-card">
        <header><h3><Icon name="briefcase" size={20} /> Entreprises à créer</h3></header>
        <p className="pn-muted">Le gouvernement a accordé la licence. Crée l’entreprise depuis la fiche du joueur : la ligne disparaît ensuite.</p>
        {!data.requests.length && <p className="pn-muted">Aucune en attente.</p>}
        <ul className="pn-staff-items pn-gov-list">
          {data.requests.map((r) => (
            <li key={r.id}><span className="pn-player-names"><strong>{r.name}</strong><small>{r.sector}, pour {r.applicant}. Accordée par {r.decidedBy}, {formatWhen(r.decidedAt)}</small></span></li>
          ))}
        </ul>
      </section>
      <StaffElection e={data.election} can={can} save={save} onToast={onToast} />
      <NumbersCard icon="cash" title="Argent public" text={`Trésor : ${formatMoney(data.accounts.balance)}. Taxe actuelle : ${data.accounts.tax} %. Baisser le maximum baisse tout de suite la taxe ; mets 0 pour l’annuler.`} list={data.settings} can={can.company}
        send={staffGovSettings} onToast={onToast} onSaved={load} />
      <section className="pn-staff-card">
        <header><h3><Icon name="gavel" size={20} /> Lois en vigueur ({data.laws.length})</h3></header>
        {!data.laws.length && <p className="pn-muted">Aucune loi.</p>}
        <ul className="pn-staff-items pn-gov-list">
          {data.laws.map((l) => (
            <li key={l.id}>
              <span className="pn-player-names"><strong>{l.number} {l.title}</strong><small>{l.codeLabel}{lawPenalty(l) ? `. ${lawPenalty(l)}` : ''}. Signée par {l.signedBy}</small></span>
              {can.company && <button type="button" className="pn-mini is-danger" onClick={() => setAsking({ law: l })}>Annuler</button>}
            </li>
          ))}
        </ul>
      </section>
      <section className="pn-staff-card">
        <header><h3><Icon name="idcard" size={20} /> Licences d’entreprise</h3></header>
        {!data.permits.length && <p className="pn-muted">Aucune entreprise.</p>}
        <ul className="pn-staff-items pn-gov-list">
          {data.permits.map((p) => (
            <li key={p.companyId}>
              <span className="pn-player-names"><strong>{p.company}</strong><small>{p.number}, {p.sector}, {p.boss}{p.valid ? '' : `. Suspendue : ${p.reason}`}</small></span>
              {can.company && <button type="button" className={`pn-mini ${p.valid ? 'is-danger' : ''}`} onClick={() => setAsking({ permit: p })}>{p.valid ? 'Suspendre' : 'Rétablir'}</button>}
            </li>
          ))}
        </ul>
      </section>
      <section className="pn-staff-card">
        <header><h3><Icon name="users" size={20} /> {data.name}</h3></header>
        <ul className="pn-staff-items pn-gov-list">
          {data.team.map((m) => <li key={m.id}><span className="pn-player-names"><strong>{m.name}</strong><small>{m.label}</small></span></li>)}
        </ul>
      </section>
      {asking?.law && (
        <ConfirmDialog title={`Annuler ${asking.law.number} ?`} tone="danger" motif="required" confirmLabel="Annuler la loi" onClose={() => setAsking(null)} onConfirm={(motif) => save(() => staffGovRepeal(asking.law.id, motif))}>
          <p>{asking.law.title}. Elle ne s’applique plus tout de suite, et les joueurs la voient dans les anciennes lois avec ton motif.</p>
        </ConfirmDialog>
      )}
      {asking?.permit && (
        <ConfirmDialog title={`${asking.permit.valid ? 'Suspendre' : 'Rétablir'} la licence ?`} tone={asking.permit.valid ? 'danger' : ''} motif={asking.permit.valid ? 'required' : 'none'} confirmLabel={asking.permit.valid ? 'Suspendre' : 'Rétablir'} onClose={() => setAsking(null)}
          onConfirm={(motif) => save(() => staffGovPermit(asking.permit.companyId, !asking.permit.valid, motif))}>
          <p>{asking.permit.company}{asking.permit.valid ? ' ne pourra plus faire de facture.' : ' pourra de nouveau faire des factures.'}</p>
        </ConfirmDialog>
      )}
    </>
  )
}
