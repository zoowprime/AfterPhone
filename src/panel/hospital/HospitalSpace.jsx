import { useCallback, useEffect, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { hospitalOverview, hospitalSetRole } from '../panelApi'
import Emergencies from './Emergencies'
import { useEmergencies } from './emergencyFeed'
import Patients from './Patients'
import Pharmacy from './Pharmacy'
import Finance from './Finance'
import WorkLinks from '../actions/WorkLinks'
import './Hospital.css'

/* =========================================
   ESPACE HÔPITAL (onglet « Hôpital » d'une entreprise du secteur Hôpital)
   - Urgences : joueurs dans le coma, ouvert d'abord s'il y en a.
   - Mon poste : ce que je fais ici, mes licences, ce que je peux faire.
   - Effectif : minimum viable → performant → optimal, ce qui manque.
   - Équipe médicale : le poste et la licence de chacun ; le patron et le
     directeur attribuent les postes.
   Les règles sont vérifiées par le bot (src/hospital/).
   ========================================= */

const LEVEL_TONE = { incomplete: 'is-danger', minimum: 'is-warn', performing: 'is-good', optimal: 'is-good' }
const LEVEL_STEPS = ['minimum', 'performing', 'optimal']

function LicenceChip({ lic, label }) {
  if (!lic || lic.status === 'revoked') return <span className="pn-badge is-dim">{label} : aucune</span>
  const tone = lic.status === 'active' ? 'is-good' : 'is-warn'
  return (
    <span className={`pn-badge ${tone}`} title={`N° ${lic.number}`}>
      {label} : {lic.statusLabel.toLowerCase()}
    </span>
  )
}

export default function HospitalSpace({ companyId, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [picking, setPicking] = useState(null)
  const { list, waiting } = useEmergencies()
  const [view, setView] = useState(list.length ? 'emergencies' : 'patients')

  const load = useCallback(() => {
    hospitalOverview(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement de l’hôpital…</p>

  const roleOf = (id) => data.roles.find((r) => r.id === id)
  const myRole = roleOf(data.me.role)
  const needs = myRole?.id === 'doctor' ? 'doctor' : myRole?.id === 'nurse' ? 'nurse' : null
  const unlicensed = needs && !data.me.licences[needs]?.valid
  const s = data.staffing

  const nav = (
    <nav className="pn-hosp-nav" aria-label="Espace hôpital">
      {[
        ['emergencies', 'Urgences', 'warning'],
        ['patients', 'Patients', 'medical'],
        ['pharmacy', 'Pharmacie', 'bag'],
        data.me.can.manage || data.me.can.desk ? ['finance', 'Gestion', 'cash'] : null,
        ['team', 'Mon poste et l’équipe', 'user'],
      ].filter(Boolean).map(([id, label, icon]) => (
        <button key={id} type="button" className={view === id ? 'is-active' : ''} onClick={() => setView(id)}>
          <Icon name={icon} size={16} /> {label}
          {id === 'emergencies' && waiting > 0 && <span className="pn-hosp-count">{waiting}</span>}
        </button>
      ))}
    </nav>
  )

  if (view === 'emergencies') {
    return (
      <div className="pn-hosp">
        {nav}
        <Emergencies companyId={companyId} onToast={onToast} />
      </div>
    )
  }

  if (view === 'patients') {
    return (
      <div className="pn-hosp">
        {nav}
        <WorkLinks actions={[data.me.can.medical && 'surgery', data.me.can.nursing && 'lab'].filter(Boolean)} />
        {!data.me.role && (
          <p className="pn-staff-warning">
            <Icon name="warning" size={18} />
            <span>Tu n’as pas encore de poste : le patron ou le directeur doit t’en attribuer un pour que tu puisses agir.</span>
          </p>
        )}
        <Patients companyId={companyId} me={{ role: data.me.role, actions: data.me.actions, canBill: Boolean(data.me.can.desk || data.me.can.manage) }} onToast={onToast} />
      </div>
    )
  }

  if (view === 'finance') {
    return (
      <div className="pn-hosp">
        {nav}
        <Finance companyId={companyId} roles={data.roles} onToast={onToast} />
      </div>
    )
  }

  if (view === 'pharmacy') {
    return (
      <div className="pn-hosp">
        {nav}
        <Pharmacy companyId={companyId} me={{ can: data.me.can, role: data.me.role, canSign: data.me.can.desk || data.me.isBoss }} onToast={onToast} />
      </div>
    )
  }

  return (
    <div className="pn-hosp">
      {nav}
      {/* ---------- Mon poste ---------- */}
      <section className="pn-staff-card pn-hosp-me">
        <div className="pn-hosp-me-icon">
          <Icon name="medical" size={30} />
        </div>
        <div className="pn-hosp-me-text">
          <small>Mon poste</small>
          <h3>{myRole ? myRole.label : 'À affecter'}</h3>
          <p className="pn-muted">{myRole ? myRole.summary : 'Le patron ou le directeur doit t’attribuer un poste.'}</p>
          <div className="pn-hosp-chips">
            <LicenceChip lic={data.me.licences.doctor} label="Licence médicale" />
            <LicenceChip lic={data.me.licences.nurse} label="Autorisation IDE" />
            {data.me.can.manage && <span className="pn-badge is-staff">Paie et stocks</span>}
          </div>
          {unlicensed && (
            <p className="pn-staff-warning">
              <Icon name="warning" size={18} />
              <span>
                Sans {needs === 'doctor' ? 'licence d’exercer' : 'autorisation d’exercer'} valide, tu ne peux pas soigner : ce serait un exercice illégal de la
                médecine (amende, saisie du matériel, poursuites). Elle est délivrée par le gouvernement.
              </span>
            </p>
          )}
          {!data.directorOnDuty && data.me.can.manage && !data.me.isBoss && (
            <p className="pn-muted pn-staff-hint">Aucun directeur en poste : en tant que médecin licencié, tu reprends la paie et les stocks.</p>
          )}
        </div>
      </section>

      {/* ---------- Effectif ---------- */}
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="user" size={20} /> Effectif
          </h3>
          <span className={`pn-badge ${LEVEL_TONE[s.level]}`}>{s.label}</span>
        </header>
        <div className="pn-hosp-meter" aria-hidden="true">
          {LEVEL_STEPS.map((step, i) => (
            <span key={step} className={LEVEL_STEPS.indexOf(s.level) >= i ? 'is-on' : ''} />
          ))}
        </div>
        <p className="pn-muted">{s.text}</p>
        <div className="pn-hosp-counts">
          {data.roles.map((r) => (
            <div key={r.id} className={s.counts[r.id] ? 'is-on' : ''}>
              <strong>{s.counts[r.id]}</strong>
              <small>{r.label}</small>
            </div>
          ))}
        </div>
        <p className="pn-muted pn-staff-hint">Médecins et infirmiers ne comptent que s’ils ont une licence valide.</p>
      </section>

      {/* ---------- Équipe médicale ---------- */}
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="medical" size={20} /> Équipe médicale
          </h3>
          <span className="pn-badge is-dim">{data.team.length} membre(s)</span>
        </header>
        <ul className="pn-staff-items pn-hosp-team">
          {data.team.map((p) => {
            const r = roleOf(p.role)
            const canEdit = data.me.can.staff && (!p.isBoss || data.me.isBoss)
            return (
              <li key={p.id}>
                <span className={`pn-staff-thumb pn-hosp-role is-${p.role || 'none'}`}>{String(p.name).slice(0, 2).toUpperCase()}</span>
                <span className="pn-player-names">
                  <strong>
                    {p.name}
                    {p.isBoss && <span className="pn-muted"> · patron</span>}
                  </strong>
                  <small>
                    {r ? r.label : 'Poste à attribuer'}
                    {p.needsLicence && (p.licensed ? ` · ${p.needsLicence} valide` : ` · sans ${p.needsLicence.toLowerCase()} valide`)}
                  </small>
                </span>
                {p.needsLicence && !p.licensed && <span className="pn-badge is-danger">Ne peut pas soigner</span>}
                {canEdit && (
                  <button type="button" className="pn-mini" onClick={() => setPicking(p)}>
                    {r ? 'Changer de poste' : 'Attribuer un poste'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
        <p className="pn-muted pn-staff-hint">
          Recrutement : les joueurs postulent depuis l’onglet Métiers. Les licences sont délivrées, suspendues ou retirées par le gouvernement (Département de la Santé).
        </p>
      </section>

      <p className="pn-muted pn-hosp-soon">
        <Icon name="hourglass" size={16} /> Le bloc opératoire et le laboratoire sont dans l’onglet Actions.
      </p>

      {picking && (
        <RoleDialog
          member={picking}
          roles={data.roles}
          onClose={() => setPicking(null)}
          onSave={async (role) => {
            const out = await hospitalSetRole(companyId, picking.id, role)
            setPicking(null)
            setData(out)
            onToast?.(out.message)
          }}
        />
      )}
    </div>
  )
}

function RoleDialog({ member, roles, onClose, onSave }) {
  const [role, setRole] = useState(member.role || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    if (!role) return setError('Choisis un poste.')
    setBusy(true)
    setError('')
    try {
      await onSave(role)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={`Poste de ${member.name}`}
      icon="medical"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy || role === member.role}>
            {busy ? 'Un instant…' : 'Enregistrer'}
          </button>
        </>
      }
    >
      <div className="pn-sector-pick" role="radiogroup" aria-label="Poste">
        {roles.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={role === r.id}
            className={`pn-sector ${role === r.id ? 'is-active' : ''}`}
            onClick={() => setRole(r.id)}
          >
            <span className="pn-hosp-emoji" aria-hidden="true">{r.emoji}</span>
            <span>
              <strong>{r.label}</strong>
              <small>
                {r.summary}
                {r.licence ? ` Exige : ${r.licence.toLowerCase()}.` : ''}
              </small>
            </span>
          </button>
        ))}
      </div>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}
