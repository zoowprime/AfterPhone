import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { BANK_TABS, BankSections } from '../bank/BankPage'
import { ConfirmDialog } from '../common/Dialog'
import FarmSpace from '../farm/FarmSpace'
import HealthOffice from '../hospital/HealthOffice'
import HospitalSpace from '../hospital/HospitalSpace'
import { useEmergencies } from '../hospital/emergencyFeed'
import { Icon } from '../icons'
import { MetalManage } from '../metal/MetalSpace'
import { formatCount, formatKg, hospitalOverview, itemIconUrl, jobsAction, jobsCompany, metalOverview } from '../panelApi'
import { openMap } from '../panelNav'
import { formatWhen } from '../staff/staffText'
import { ActivityDialog, ApplicationList, DepositDialog, JobDialogs, QuantityDialog } from './JobDialogs'
import { BackButton, JobBanner, JobSpace, OpenPill, ServiceSwitch } from './JobFrame'
import JobHome from './JobHome'
import { companyIcon, jobColors, jobSector, jobStyle } from './jobStyles'
import { CompanyTablet } from './jobTablets'

/* =========================================
   FICHE D'UNE ENTREPRISE
   - Pas employé : la fiche publique (catalogue, carte, candidature).
   - Équipe : le cadre du métier (JobFrame.jsx), avec deux groupes d'onglets :
       « Le métier »     accueil du métier, puis ses écrans à lui (SECTOR_TABS)
       « L'entreprise »  équipe, stock, candidatures, journal : partout au même endroit
   Écran propre à un métier : une entrée dans SECTOR_TABS et son rendu plus bas.
   ========================================= */

const JOB = 'Le métier'
const COMPANY = 'L’entreprise'

// access : droits du joueur chez lui, lus par useAccess ; urgent : urgences sans soignant
const SECTOR_TABS = {
  hospital: (access, urgent) => [
    { id: 'emergencies', label: 'Urgences', icon: 'warning', badge: urgent },
    { id: 'patients', label: 'Patients', icon: 'medical' },
    { id: 'pharmacy', label: 'Pharmacie', icon: 'drop' },
    ...(access?.me.can.manage || access?.me.can.desk ? [{ id: 'finance', label: 'Gestion', icon: 'cash' }] : []),
    { id: 'post', label: 'Postes', icon: 'idcard' },
  ],
  farm: () => [
    { id: 'products', label: 'Production', icon: 'leaf' },
    { id: 'sales', label: 'Ventes', icon: 'cash' },
  ],
  metallurgy: (access) => [
    { id: 'sales', label: 'Ventes', icon: 'cash' },
    ...(access?.me.isLead ? [{ id: 'lead', label: 'Direction', icon: 'shield' }] : []),
  ],
}
const ACCESS = { hospital: hospitalOverview, metallurgy: metalOverview }

function useAccess(c) {
  const [access, setAccess] = useState(null)
  const id = c?.role ? c.id : null
  const read = ACCESS[c?.sector]
  useEffect(() => {
    if (!id || !read) return undefined
    let gone = false
    read(id).then((d) => !gone && setAccess(d)).catch(() => {}) // l'écran du métier affiche l'erreur
    return () => { gone = true }
  }, [id, read])
  return access
}

export default function CompanySpace({ companyId, health, onBack, onToast }) {
  const [c, setC] = useState(null)
  const [error, setError] = useState('')
  const emergencies = useEmergencies()
  // Une urgence en cours à l'hôpital passe avant tout
  const [tab, setTab] = useState(emergencies.list.length ? 'emergencies' : 'home')
  const [dialog, setDialog] = useState(null)
  const [tablet, setTablet] = useState(null) // { start } : la tablette est en main

  const load = useCallback(() => {
    jobsCompany(companyId)
      .then((d) => setC(d.company))
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])
  const access = useAccess(c)

  if (error) return <><BackButton onBack={onBack} /><div className="pn-notice"><p>{error}</p></div></>
  if (!c) return <p className="pn-loading">Chargement…</p>

  const done = (out) => {
    setDialog(null)
    if (out?.message) onToast(out.message)
    if (out?.company) setC(out.company)
    else load()
  }
  const run = async (action, body) => done(await jobsAction(c.id, action, body))

  if (!c.role) {
    return (
      <>
        <PublicCard
          entry={c}
          myApplication={c.myApplication}
          onBack={onBack}
          onApply={() => setDialog({ kind: 'apply', entry: c })}
          onWithdraw={(a) => setDialog({ kind: 'withdraw', a })}
        />
        {dialog && <JobDialogs dialog={dialog} onClose={() => setDialog(null)} onDone={(m) => { setDialog(null); onToast(m); load() }} />}
      </>
    )
  }

  const boss = c.role === 'boss'
  // La banque : son tableau de bord sert d'accueil, ses écrans gardent leurs groupes
  const tabs = (c.bank ? BANK_TABS : [
    { id: 'home', label: jobStyle(c.sector).home, icon: companyIcon(c) },
    ...(SECTOR_TABS[c.sector]?.(access, emergencies.waiting) || []),
    ...(c.sector === 'government' && health ? [{ id: 'health', label: 'Santé publique', icon: 'medical' }] : []),
  ].map((t) => ({ ...t, group: JOB }))).concat([
    { id: 'team', label: 'Équipe', icon: 'users' },
    { id: 'stock', label: 'Stock', icon: 'bag' },
    ...(boss ? [{ id: 'cv', label: 'Candidatures', icon: 'idcard', badge: c.applications.length }] : []),
    { id: 'logs', label: 'Journal', icon: 'history' },
  ].map((t) => ({ ...t, group: COMPANY })))
  const current = tabs.some((t) => t.id === tab) ? tab : tabs[0].id
  const toggleService = (open) => run('open', { open }).catch((e) => onToast(e.message))

  return (
    <>
      <BackButton onBack={onBack} />
      <JobSpace
        sector={c.sector}
        label="Sections de l’entreprise"
        tabs={tabs}
        current={current}
        onTab={setTab}
        banner={{
          icon: companyIcon(c),
          name: c.name,
          text: (
            <>
              {c.activity || (boss ? 'Aucune activité affichée dans l’annuaire.' : '')}
              {boss && (
                <button type="button" className="pn-link" onClick={() => setDialog({ kind: 'activity' })}>
                  {c.activity ? 'Modifier' : 'Écrire l’activité'}
                </button>
              )}
            </>
          ),
          badges: (
            <>
              <span className="pn-badge">{c.rank || (boss ? 'Patron' : 'Employé')}</span>
              <span className="pn-jobhead-since">
                {c.openChangedAt ? `${c.open ? 'Ouvert' : 'Fermé'} depuis le ${formatWhen(c.openChangedAt)}${c.openChangedBy ? ` (${c.openChangedBy})` : ''}` : 'Fermé dans l’annuaire'}
              </span>
            </>
          ),
          actions: (
            <>
              <ServiceSwitch open={c.open} onToggle={toggleService} />
              <button type="button" className="pn-icon-button" onClick={() => openMap({ companyId: c.id })} aria-label="Emplacement sur la carte" title="Emplacement sur la carte">
                <Icon name="map" size={20} />
              </button>
              <button type="button" className="pn-button" onClick={() => setTablet({})}>
                <Icon name="grid" size={18} /> Tablette
                {c.requests > 0 && <b>{c.requests}</b>}
              </button>
            </>
          ),
        }}
      >
        {c.bank && BANK_TABS.some((t) => t.id === current) && <BankSections tab={current} onTab={setTab} access={c.bank} />}
        {current === 'home' && <JobHome c={c} onTablet={(start) => setTablet({ start })} onTab={setTab} />}
        {['emergencies', 'patients', 'pharmacy', 'finance', 'post'].includes(current) && <HospitalSpace companyId={c.id} view={current} onToast={onToast} />}
        {c.sector === 'farm' && ['products', 'sales'].includes(current) && <FarmSpace companyId={c.id} view={current} onToast={onToast} onStockChange={load} />}
        {c.sector === 'metallurgy' && ['sales', 'lead'].includes(current) && <MetalManage key={current} view={current} companyId={c.id} onToast={onToast} onStockChange={load} />}
        {current === 'health' && <HealthOffice onToast={onToast} />}
        {current === 'team' && (
          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="user" size={20} /> Équipe · {c.employees.length}/{c.maxEmployees} employés
              </h3>
            </header>
            <ul className="pn-staff-items">
              <li>
                <span className="pn-staff-thumb pn-company-boss">
                  <Icon name="briefcase" size={18} />
                </span>
                <span className="pn-player-names">
                  <strong>{c.boss.name}</strong>
                  <small>Patron</small>
                </span>
              </li>
              {c.employees.map((e) => (
                <li key={e.id}>
                  <span className="pn-staff-thumb">{String(e.name).slice(0, 2).toUpperCase()}</span>
                  <span className="pn-player-names">
                    <strong>{e.name}</strong>
                    <small>{e.rank || 'Employé'} · depuis le {formatWhen(e.hiredAt)}</small>
                  </span>
                  {boss && (
                    <button type="button" className="pn-mini is-danger" onClick={() => setDialog({ kind: 'fire', e })}>
                      Licencier
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="pn-muted pn-staff-hint">Pour recruter : les joueurs postulent depuis l’onglet Métiers, tu réponds dans « Candidatures ».{c.bank ? ' Les rangs se changent dans « Banquiers ».' : ''}</p>
            {!boss && (
              <button type="button" className="pn-mini is-danger" onClick={() => setDialog({ kind: 'quit' })}>
                Quitter l’entreprise
              </button>
            )}
          </section>
        )}

        {current === 'stock' && (
          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="bag" size={20} /> Stock · {formatKg(c.stock.weight)} / {formatKg(c.stock.maxWeight)}
              </h3>
              <div className="pn-staff-card-actions">
                <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'deposit' })}>
                  <Icon name="plus" size={16} /> Déposer
                </button>
                {boss && (
                  <button type="button" className="pn-mini" onClick={() => run('withdraw-lock', { open: !c.withdrawOpen })}>
                    {c.withdrawOpen ? 'Bloquer les retraits' : 'Autoriser les retraits'}
                  </button>
                )}
              </div>
            </header>
            <div className="pn-company-gauge" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (c.stock.weight / c.stock.maxWeight) * 100)}%` }} />
            </div>
            {c.stock.slots.length === 0 ? (
              <p className="pn-muted">Stock vide.</p>
            ) : (
              <ul className="pn-staff-items">
                {c.stock.slots.map((s) => (
                  <li key={s.id}>
                    <span className="pn-staff-thumb">{s.icon ? <img src={itemIconUrl(s.icon)} alt="" loading="lazy" /> : s.name.slice(0, 2).toUpperCase()}</span>
                    <span className="pn-player-names">
                      <strong>{s.name}</strong>
                      <small>
                        {s.cash ? formatMoney(s.quantity * 100) : `x${formatCount(s.quantity)}`} · {formatKg(s.weight)}
                      </small>
                    </span>
                    {(boss || c.withdrawOpen) && (
                      <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'take', s })}>
                        Prendre
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!boss && !c.withdrawOpen && <p className="pn-muted pn-staff-hint">Le patron a bloqué les retraits du stock.</p>}
          </section>
        )}

        {current === 'cv' && boss && (
          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="idcard" size={20} /> Candidatures
              </h3>
            </header>
            {c.applications.length === 0 ? (
              <p className="pn-muted pn-empty-line">Aucune candidature en attente.</p>
            ) : (
              <ApplicationList list={c.applications} onDecide={(a, accept) => setDialog({ kind: 'decide', a, accept })} />
            )}
          </section>
        )}

        {current === 'logs' && (
          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="history" size={20} /> Journal
              </h3>
            </header>
            <ul className="pn-company-logs">
              {c.logs.map((l) => (
                <li key={l.id}>
                  <span className="pn-company-log-when">{formatWhen(l.at)}</span>
                  <span>
                    <strong>
                      {l.label}
                      {l.item ? ` · ${l.item}${l.quantity ? ` x${formatCount(l.quantity)}` : ''}` : ''}
                      {l.target && l.action !== 'create' ? ` · ${l.target}` : ''}
                    </strong>
                    <small>
                      {l.actor ? `par ${l.actor}` : ''}
                      {l.note && l.action !== 'create' ? ` · ${l.note}` : ''}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </JobSpace>

      {tablet && (
        <CompanyTablet
          sector={c.sector}
          companyId={c.id}
          start={tablet.start}
          onClose={() => {
            setTablet(null)
            load()
          }}
        />
      )}
      {dialog?.kind === 'fire' && (
        <ConfirmDialog
          title="Licencier"
          icon="minus"
          tone="danger"
          confirmLabel="Licencier"
          motif="required"
          motifPlaceholder="Motif (envoyé en MP à l’employé)"
          onClose={() => setDialog(null)}
          onConfirm={(motif) => run('fire', { employeeId: dialog.e.id, motif })}
        >
          <p>
            Retirer <strong>{dialog.e.name}</strong> de {c.name} ?
          </p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'quit' && (
        <ConfirmDialog title="Quitter l’entreprise" icon="logout" tone="danger" confirmLabel="Quitter" onClose={() => setDialog(null)} onConfirm={async () => { done(await jobsAction(c.id, 'quit')); onBack() }}>
          <p>Tu ne feras plus partie de {c.name}. Le patron est prévenu en MP.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'activity' && <ActivityDialog c={c} onClose={() => setDialog(null)} onSave={(activity) => run('activity', { activity })} />}
      {dialog?.kind === 'take' && <QuantityDialog title={`Prendre · ${dialog.s.name}`} max={dialog.s.quantity} stackable={dialog.s.stackable} onClose={() => setDialog(null)} onSave={(quantity) => run('withdraw', { stockId: dialog.s.id, quantity })} />}
      {dialog?.kind === 'deposit' && <DepositDialog onClose={() => setDialog(null)} onSave={(slotId, quantity) => run('deposit', { slotId, quantity })} />}
      {dialog?.kind === 'decide' && <JobDialogs dialog={dialog} onClose={() => setDialog(null)} onDone={(m) => { setDialog(null); onToast(m); load() }} />}
    </>
  )
}

/* ---------- Fiche publique (pas employé) ---------- */
export function PublicCard({ entry, myApplication, onBack, onApply, onWithdraw }) {
  const [tablet, setTablet] = useState(false)
  const sector = jobSector(entry)
  return (
    <>
      <BackButton onBack={onBack} />
      <JobBanner
        sector={sector}
        icon={companyIcon(entry)}
        name={entry.name}
        text={entry.activity || 'Entreprise de la ville.'}
        badges={
          <>
            <OpenPill open={entry.open} />
            {entry.openChangedAt > 0 && <span className="pn-jobhead-since">depuis le {formatWhen(entry.openChangedAt)}</span>}
          </>
        }
      />
      <div className="pn-jobpublic" style={jobColors(sector)}>
        {(sector === 'dealership' || entry.catalogue) && entry.open && (
          <button type="button" className="pn-button" onClick={() => setTablet(true)}>
            <Icon name={sector === 'dealership' ? 'car' : sector === 'realestate' ? 'home' : 'bag'} size={18} /> Voir le catalogue
          </button>
        )}
        <button type="button" className="pn-ghost-button" onClick={() => openMap({ companyId: entry.id })}>
          <Icon name="map" size={18} /> Voir sur la carte
        </button>
        {myApplication ? (
          <>
            <button type="button" className="pn-ghost-button" onClick={() => onWithdraw(myApplication)}>
              Retirer ma candidature
            </button>
            <span className="pn-muted">Envoyée le {formatWhen(myApplication.createdAt)}</span>
          </>
        ) : (
          <button type="button" className="pn-ghost-button" onClick={onApply}>
            <Icon name="idcard" size={18} /> Postuler
          </button>
        )}
      </div>
      {tablet && <CompanyTablet sector={sector} client companyId={entry.id} onClose={() => setTablet(false)} />}
    </>
  )
}
