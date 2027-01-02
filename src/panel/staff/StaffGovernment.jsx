import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { staffGov, staffGovPermit, staffGovSettings } from '../panelApi'
import NumbersCard from './NumbersCard'
import StaffElection from './StaffElection'
import StaffLaws from './StaffLaws'
import StaffButton from './StaffButton'
import { useStaff } from './staffContext'
import { formatWhen } from './staffText'
import '../government/GovernmentPanel.css'

/* =========================================
   STAFF → GOUVERNEMENT
   Entreprises à créer (licence accordée), élection (StaffElection.jsx), taxe maximum, lois (StaffLaws.jsx), licences, équipe.
   Lecture et lois : Modérateur ; le reste : Resp. staff et +.
   ========================================= */

export default function StaffGovernment({ can, onToast }) {
  const { act } = useStaff()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(null) // { permit }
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
  if (!data.name) {
    return (
      <>
        <div className="pn-notice"><p>Le gouvernement n’existe pas encore. Crée une entreprise avec le secteur Gouvernement, une seule fois.</p><StaffButton onClick={() => act('cocreate', { preset: { name: '', sector: 'government' } })}>Créer le gouvernement</StaffButton></div>
        <StaffLaws data={data} can={can} save={save} />
      </>
    )
  }
  return (
    <>
      <section className="pn-staff-card">
        <header><h3><Icon name="briefcase" size={20} /> Entreprises à créer</h3></header>
        <p className="pn-muted">Le gouvernement a accordé la licence. Il ne reste qu’à créer l’entreprise : la ligne disparaît ensuite.</p>
        {!data.requests.length && <p className="pn-muted">Aucune en attente.</p>}
        <ul className="pn-staff-items pn-gov-list">
          {data.requests.map((r) => (
            <li key={r.id}><span className="pn-player-names"><strong>{r.name}</strong><small>{r.sector}, pour {r.applicant}. Accordée par {r.decidedBy}, {formatWhen(r.decidedAt)}</small></span>
              <StaffButton onClick={() => act('cocreate', { player: r.applicantId, preset: { name: r.name, sector: r.sectorId || '' } })}>Créer</StaffButton>
            </li>
          ))}
        </ul>
      </section>
      <StaffElection e={data.election} can={can} save={save} onToast={onToast} />
      <NumbersCard theme="gov" icon="cash" title="Argent public" text={`Trésor : ${formatMoney(data.accounts.balance)}. Taxe actuelle : ${data.accounts.tax} %. Baisser le maximum baisse tout de suite la taxe ; mets 0 pour l’annuler.`} list={data.settings} can={can.company}
        send={staffGovSettings} onToast={onToast} onSaved={load} />
      <StaffLaws data={data} can={can} save={save} />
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
      {asking?.permit && (
        <ConfirmDialog title={`${asking.permit.valid ? 'Suspendre' : 'Rétablir'} la licence ?`} tone={asking.permit.valid ? 'danger' : ''} motif={asking.permit.valid ? 'required' : 'none'} confirmLabel={asking.permit.valid ? 'Suspendre' : 'Rétablir'} onClose={() => setAsking(null)}
          onConfirm={(motif) => save(() => staffGovPermit(asking.permit.companyId, !asking.permit.valid, motif))}>
          <p>{asking.permit.company}{asking.permit.valid ? ' ne pourra plus faire de facture.' : ' pourra de nouveau faire des factures.'}</p>
        </ConfirmDialog>
      )}
    </>
  )
}
