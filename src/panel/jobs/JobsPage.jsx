import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import BankPage from '../bank/BankPage'
import HealthOffice from '../hospital/HealthOffice'
import HospitalSpace from '../hospital/HospitalSpace'
import FarmSpace from '../farm/FarmSpace'
import WorkLinks from '../actions/WorkLinks'
import { MetalManage } from '../metal/MetalSpace'
import DealershipSpace from '../dealership/DealershipSpace'
import DealershipTablet from '../dealership/Tablet'
import AgencySpace from '../realestate/AgencySpace'
import AgencyTablet from '../realestate/Tablet'
import TradeTablet from '../tablet/TradeTablet'
import { BillingTablet } from '../tablet/BillingApp'
import IllegalSection from '../illegal/IllegalSection'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import TabGlider from '../common/TabGlider'
import { Icon } from '../icons'
import {
  formatCount,
  formatKg,
  itemIconUrl,
  jobsAction,
  jobsApply,
  jobsBankOpen,
  jobsCompany,
  jobsDecide,
  jobsList,
  jobsWithdrawApplication,
  loadPanelInventory,
} from '../panelApi'
import { openMap } from '../panelNav'
import { sectorIcon } from '../staff/sectors'
import { formatWhen } from '../staff/staffText'
import '../staff/StaffPage.css'
import '../bank/BankPage.css'
import './JobsPage.css'

/* =========================================
   MÉTIERS
   Tout ce qui touche au travail est ici, la Banque comprise :
   - Mon métier : mon entreprise (équipe, stock, candidatures, journal) et la banque
     pour les banquiers.
   - Annuaire : toutes les entreprises (ajoutées dès leur création) et la banque.
     Un joueur qui n'y travaille pas voit seulement si elle est ouverte ou fermée,
     et peut envoyer une candidature.
   - Illégal : offres de tablette reçues et la tablette (gérant illégal, factions…).
   ========================================= */

const STATUS = {
  pending: { label: 'En attente', tone: 'is-dim' },
  accepted: { label: 'Acceptée', tone: 'is-good' },
  rejected: { label: 'Refusée', tone: 'is-danger' },
  withdrawn: { label: 'Retirée', tone: 'is-dim' },
  closed: { label: 'Close', tone: 'is-dim' },
}

// Icône d'une entreprise selon son secteur
const companyIcon = (entry) => (entry.kind === 'bank' ? 'bank' : sectorIcon(entry.sector))

// « Aucune ouverte », « 1 ouverte », « 3 ouvertes »
const openLabel = (n) => (n === 0 ? 'Aucune ouverte' : `${n} ouverte${n > 1 ? 's' : ''}`)

function OpenPill({ open }) {
  return <span className={`pn-job-pill ${open ? 'is-open' : 'is-closed'}`}>{open ? 'Ouvert' : 'Fermé'}</span>
}

function useToast() {
  const [toast, setToast] = useState(null)
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])
  return [toast, setToast]
}

// Recherche : à partir de ce nombre d'entreprises
const SEARCH_FROM = 7
const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// companyId : entreprise ouverte directement (openEmergencies)
export default function JobsPage({ bankAccess, companyId = null }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [view, setView] = useState(companyId ? { kind: 'company', id: companyId } : { kind: 'list' })
  const [toast, setToast] = useToast()
  const [dialog, setDialog] = useState(null)
  const [query, setQuery] = useState('')

  const load = useCallback(() => {
    jobsList()
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const back = () => {
    setView({ kind: 'list' })
    load()
    window.scrollTo({ top: 0 })
  }

  if (error) return <section className="pn-page"><div className="pn-notice"><p>{error}</p></div></section>
  if (!data) return <section className="pn-page"><p className="pn-loading">Chargement des métiers…</p></section>

  // Banque : l'espace complet pour les banquiers
  if (view.kind === 'bank' && data.job.bank && bankAccess) {
    return (
      <>
        <BankBar job={data.job} bankOpen={data.bankOpen} onBack={back} onToast={setToast} onChanged={load} />
        <BankPage access={bankAccess} />
        {toast && <Toast text={toast} onClose={() => setToast(null)} />}
      </>
    )
  }
  if (view.kind === 'company') {
    return (
      <section className="pn-page pn-staff pn-jobs">
        <CompanyView companyId={view.id} onBack={back} onToast={setToast} />
        {toast && <Toast text={toast} onClose={() => setToast(null)} />}
      </section>
    )
  }
  if (view.kind === 'health' && data.job.health) {
    return (
      <section className="pn-page pn-staff pn-jobs">
        <BackButton onBack={back} />
        <header className="pn-page-head">
          <h1 className="pn-title pn-title-sm">
            <Icon name="medical" size={28} />
            Santé publique
          </h1>
        </header>
        <HealthOffice onToast={setToast} />
        {toast && <Toast text={toast} onClose={() => setToast(null)} />}
      </section>
    )
  }
  if (view.kind === 'bankPublic') {
    const bankEntry = data.directory.find((d) => d.key === 'bank')
    const mine = data.applications.find((a) => a.target === 'bank' && a.status === 'pending')
    return (
      <section className="pn-page pn-staff pn-jobs">
        <PublicCard entry={bankEntry} myApplication={mine} onBack={back} onApply={() => setDialog({ kind: 'apply', entry: bankEntry })} onWithdraw={(a) => setDialog({ kind: 'withdraw', a })} />
        {dialog && <JobDialogs dialog={dialog} onClose={() => setDialog(null)} onDone={(m) => { setDialog(null); setToast(m); load() }} />}
        {toast && <Toast text={toast} onClose={() => setToast(null)} />}
      </section>
    )
  }

  const mine = data.job.company
  // Ouvertes d'abord : ce sont celles où on peut aller tout de suite
  const words = plain(query.trim())
  const directory = data.directory
    .filter((d) => !words || plain(`${d.name} ${d.activity || ''}`).includes(words))
    .sort((a, b) => Number(b.open) - Number(a.open))
  const openEntry = (entry) => {
    if (entry.key === 'bank') return setView({ kind: data.job.bank && bankAccess ? 'bank' : 'bankPublic' })
    setView({ kind: 'company', id: entry.id })
  }

  return (
    <section className="pn-page pn-staff pn-jobs">
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name="briefcase" size={28} />
          Métiers
        </h1>
      </header>

      {/* ---------- Mon métier ---------- */}
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="idcard" size={20} /> Mon métier
          </h3>
        </header>
        {!mine && !data.job.bank && !data.job.health && <p className="pn-muted">Tu ne travailles nulle part pour l’instant. Postule dans une entreprise ci-dessous.</p>}
        <div className="pn-job-mine">
          {mine && (
            <button type="button" className={`pn-job-card is-mine ${mine.sector === 'hospital' ? 'is-hospital' : ''}`} onClick={() => setView({ kind: 'company', id: mine.id })}>
              <span className="pn-tile-icon"><Icon name={companyIcon(mine)} size={22} /></span>
              <span>
                <strong>{mine.name}</strong>
                <small>{mine.rank || (mine.role === 'boss' ? 'Patron' : 'Employé')}</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          )}
          {data.job.health && (
            <button type="button" className="pn-job-card is-mine is-hospital" onClick={() => setView({ kind: 'health' })}>
              <span className="pn-tile-icon"><Icon name="medical" size={22} /></span>
              <span>
                <strong>Département de la Santé</strong>
                <small>Gouvernement · licences médicales</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          )}
          {data.job.bank && (
            <button type="button" className="pn-job-card is-mine is-bank" onClick={() => setView({ kind: 'bank' })}>
              <span className="pn-tile-icon"><Icon name="bank" size={22} /></span>
              <span>
                <strong>Banque Winchester</strong>
                <small>{data.job.bank.label}</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          )}
        </div>
      </section>

      {/* ---------- CV pour la banque (staff) ---------- */}
      {data.bankApplications.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="bank" size={20} /> Candidatures pour la banque
            </h3>
            <span className="pn-badge">{data.bankApplications.length}</span>
          </header>
          <ApplicationList list={data.bankApplications} onDecide={(a, accept) => setDialog({ kind: 'decide', a, accept })} />
        </section>
      )}

      {/* ---------- Annuaire ---------- */}
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="grid" size={20} /> Entreprises de la ville
          </h3>
          <span className="pn-badge is-dim">{openLabel(data.directory.filter((d) => d.open).length)}</span>
        </header>
        {data.directory.length >= SEARCH_FROM && (
          <label className="pn-search pn-job-search">
            <Icon name="search" size={18} />
            <input className="pn-input" type="search" value={query} placeholder="Chercher une entreprise" onChange={(e) => setQuery(e.target.value)} />
          </label>
        )}
        {directory.length === 0 && <p className="pn-muted pn-empty-line">Aucune entreprise à ce nom.</p>}
        <div className="pn-job-grid">
          {directory.map((d) => (
            <button key={d.key} type="button" className={`pn-job-card ${d.kind === 'bank' ? 'is-bank' : ''} ${d.sector === 'hospital' ? 'is-hospital' : ''}`} onClick={() => openEntry(d)}>
              <span className="pn-tile-icon"><Icon name={companyIcon(d)} size={22} /></span>
              <span>
                <strong>{d.name}</strong>
                <small>{d.activity || 'Entreprise de la ville'}</small>
              </span>
              <OpenPill open={d.open} />
            </button>
          ))}
        </div>
      </section>

      {/* ---------- Illégal : la tablette ---------- */}
      <IllegalSection onToast={setToast} />

      {/* ---------- Mes candidatures ---------- */}
      {data.applications.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="history" size={20} /> Mes candidatures
            </h3>
          </header>
          <ul className="pn-staff-items pn-job-apps">
            {data.applications.map((a) => (
              <li key={a.id}>
                <span className="pn-player-names">
                  <strong>{a.targetName}</strong>
                  <small>
                    Envoyée le {formatWhen(a.createdAt)}
                    {a.answer ? ` · « ${a.answer} »` : ''}
                  </small>
                </span>
                <span className={`pn-badge ${STATUS[a.status]?.tone || ''}`}>{STATUS[a.status]?.label || a.status}</span>
                {a.status === 'pending' && (
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'withdraw', a })}>
                    Retirer
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {dialog && (
        <JobDialogs
          dialog={dialog}
          onClose={() => setDialog(null)}
          onDone={(m) => {
            setDialog(null)
            setToast(m)
            load()
          }}
        />
      )}
      {toast && <Toast text={toast} onClose={() => setToast(null)} />}
    </section>
  )
}

function Toast({ text, onClose }) {
  return (
    <div className="pn-toast" role="status">
      <Icon name="check" size={18} />
      <span>{text}</span>
      <button type="button" onClick={onClose} aria-label="Fermer le message">
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}

function BackButton({ onBack }) {
  return (
    <button type="button" className="pn-mini pn-job-back" onClick={onBack}>
      <span className="pn-job-back-arrow"><Icon name="chevron" size={16} /></span> Métiers
    </button>
  )
}

/* ---------- Barre de la banque (au-dessus de l'espace banque) ---------- */
function BankBar({ job, bankOpen, onBack, onToast, onChanged }) {
  const [open, setOpen] = useState(bankOpen.open)
  const [billing, setBilling] = useState(false)
  const toggle = async () => {
    try {
      const out = await jobsBankOpen(!open)
      setOpen(out.bankOpen.open)
      onToast(out.message)
      onChanged()
    } catch (e) {
      onToast(e.message)
    }
  }
  return (
    <div className="pn-page pn-job-bankbar">
      <BackButton onBack={onBack} />
      <OpenPill open={open} />
      {job.bank.canOpen && (
        <button type="button" className="pn-mini" onClick={toggle}>
          {open ? 'Fermer la banque' : 'Ouvrir la banque'}
        </button>
      )}
      {job.bank.billing && (
        <button type="button" className="pn-mini" onClick={() => setBilling(true)}>
          <Icon name="card" size={16} /> Facturer un client
        </button>
      )}
      {billing && <BillingTablet companyId={job.bank.billing} onClose={() => setBilling(false)} />}
    </div>
  )
}

/* ---------- Fiche publique (pas employé) ---------- */
function PublicCard({ entry, myApplication, onBack, onApply, onWithdraw }) {
  const [tablet, setTablet] = useState(false)
  const Tablet = entry.sector === 'dealership' ? DealershipTablet : entry.sector === 'realestate' ? AgencyTablet : TradeTablet
  return (
    <>
      <BackButton onBack={onBack} />
      <section className="pn-staff-card pn-job-public">
        <header>
          <h3>
            <Icon name={companyIcon(entry)} size={22} /> {entry.name}
          </h3>
          <OpenPill open={entry.open} />
        </header>
        <p>{entry.activity || 'Entreprise de la ville.'}</p>
        <p className="pn-muted">
          {entry.open ? 'Le service est ouvert en ce moment.' : 'Le service est fermé pour le moment.'}
          {entry.openChangedAt ? ` Depuis le ${formatWhen(entry.openChangedAt)}.` : ''}
        </p>
        <div className="pn-staff-buttons">
          {(entry.sector === 'dealership' || entry.catalogue) && entry.open && (
            <button type="button" className="pn-button" onClick={() => setTablet(true)}>
              <Icon name={entry.sector === 'dealership' ? 'car' : entry.sector === 'realestate' ? 'home' : 'bag'} size={18} /> Voir le catalogue
            </button>
          )}
          <button type="button" className="pn-ghost-button" onClick={() => openMap({ companyId: entry.id })}>
            <Icon name="map" size={18} /> Voir sur la carte
          </button>
          {myApplication ? (
            <>
              <span className="pn-badge is-dim">Candidature envoyée le {formatWhen(myApplication.createdAt)}</span>
              <button type="button" className="pn-mini" onClick={() => onWithdraw(myApplication)}>
                Retirer ma candidature
              </button>
            </>
          ) : (
            <button type="button" className="pn-button" onClick={onApply}>
              <Icon name="idcard" size={18} /> Postuler
            </button>
          )}
        </div>
      </section>
      {tablet && <Tablet client companyId={entry.id} onClose={() => setTablet(false)} />}
    </>
  )
}

/* ---------- Fiche d'une entreprise ---------- */
function CompanyView({ companyId, onBack, onToast }) {
  const [c, setC] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [tablet, setTablet] = useState(false)

  const load = useCallback(() => {
    jobsCompany(companyId)
      .then((d) => setC(d.company))
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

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
  const hospital = c.sector === 'hospital'
  const farm = c.sector === 'farm'
  const metal = c.sector === 'metallurgy'
  const dealership = c.sector === 'dealership'
  const estate = c.sector === 'realestate'
  const tabs = [
    ...(hospital ? [{ id: 'hospital', label: 'Hôpital', icon: 'medical' }] : []),
    ...(farm ? [{ id: 'farm', label: 'Ferme', icon: 'leaf' }] : []),
    ...(metal ? [{ id: 'metal', label: 'Atelier', icon: 'anvil' }] : []),
    ...(dealership ? [{ id: 'dealership', label: 'Concession', icon: 'car' }] : []),
    ...(estate ? [{ id: 'realestate', label: `Agence${c.requests ? ` (${c.requests})` : ''}`, icon: 'home' }] : []),
    { id: 'team', label: 'Équipe', icon: 'user' },
    { id: 'stock', label: 'Stock', icon: 'bag' },
    ...(boss ? [{ id: 'cv', label: `Candidatures${c.applications.length ? ` (${c.applications.length})` : ''}`, icon: 'idcard' }] : []),
    { id: 'logs', label: 'Journal', icon: 'history' },
  ]
  // Onglet ouvert : l'espace Hôpital d'abord pour un hôpital
  const current = tabs.some((t) => t.id === tab) ? tab : tabs[0].id

  return (
    <>
      <BackButton onBack={onBack} />
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name={companyIcon(c)} size={28} />
          {c.name}
        </h1>
        <span className="pn-badge is-gold">{c.rank || (boss ? 'Patron' : 'Employé')}</span>
      </header>

      <div className="pn-job-service">
        <OpenPill open={c.open} />
        {/* La pastille dit déjà Ouvert / Fermé : ici, seulement depuis quand */}
        <span className="pn-muted">
          {c.openChangedAt
            ? `Depuis le ${formatWhen(c.openChangedAt)}${c.openChangedBy ? ` (${c.openChangedBy})` : ''}`
            : c.open ? 'Visible ouverte dans l’annuaire.' : 'Visible fermée dans l’annuaire.'}
        </span>
        <button type="button" className="pn-mini" onClick={() => run('open', { open: !c.open })}>
          {c.open ? 'Fermer le service' : 'Ouvrir le service'}
        </button>
        <button type="button" className="pn-mini" onClick={() => openMap({ companyId: c.id })}>
          <Icon name="map" size={16} /> Emplacement sur la carte
        </button>
      </div>
      <p className="pn-muted pn-job-activity">
        {c.activity || (boss ? 'Aucune activité affichée dans l’annuaire.' : '')}
        {boss && (
          <button type="button" className="pn-link" onClick={() => setDialog({ kind: 'activity' })}>
            {c.activity ? ' Modifier' : ' Écrire l’activité'}
          </button>
        )}
      </p>

      {/* Le concessionnaire et l'agence immobilière ont la leur, dans leur onglet */}
      {!dealership && !estate && (
        <section className="pn-staff-card pn-job-tablet">
          <div>
            <h3>
              La tablette de l’entreprise
              {c.requests > 0 && <span className="pn-badge is-gold">{c.requests} {c.sector === 'taxi' ? 'course' : 'commande'}{c.requests > 1 ? 's' : ''} {c.sector === 'taxi' ? 'à prendre' : 'à préparer'}</span>}
            </h3>
            <p className="pn-muted">Factures, stock, fournisseurs, commandes et ventes.</p>
          </div>
          <button type="button" className="pn-button" onClick={() => setTablet(true)}>
            <Icon name="grid" size={18} /> Prendre la tablette
          </button>
        </section>
      )}
      {c.makes && <WorkLinks actions={['workshop']} />}
      {c.sector === 'fastfood' && <WorkLinks actions={['kitchen']} />}
      {tablet && (
        <TradeTablet
          companyId={c.id}
          onClose={() => {
            setTablet(false)
            load()
          }}
        />
      )}

      <nav className="pn-staff-tabs" aria-label="Sections de l’entreprise">
        <TabGlider animateBelow />
        {tabs.map((t) => (
          <button key={t.id} type="button" className={`pn-staff-tab ${current === t.id ? 'is-active' : ''}`} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} size={18} />
            {t.label}
          </button>
        ))}
      </nav>

      {current === 'hospital' && <HospitalSpace companyId={c.id} onToast={onToast} />}
      {current === 'farm' && <FarmSpace companyId={c.id} onToast={onToast} onStockChange={load} />}
      {current === 'metal' && (
        <>
          <WorkLinks actions={['metal']} />
          <MetalManage companyId={c.id} onToast={onToast} onStockChange={load} />
        </>
      )}

      {current === 'dealership' && <DealershipSpace companyId={c.id} onClosed={load} />}
      {current === 'realestate' && <AgencySpace companyId={c.id} requests={c.requests} onClosed={load} />}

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
                  <small>Employé · depuis le {formatWhen(e.hiredAt)}</small>
                </span>
                {boss && (
                  <button type="button" className="pn-mini is-danger" onClick={() => setDialog({ kind: 'fire', e })}>
                    Licencier
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="pn-muted pn-staff-hint">Pour recruter : les joueurs postulent depuis l’onglet Métiers, tu réponds dans « Candidatures ».</p>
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

/* ---------- Liste de CV ---------- */
function ApplicationList({ list, onDecide }) {
  return (
    <ul className="pn-job-cvs">
      {list.map((a) => (
        <li key={a.id}>
          <header>
            <strong>{a.name}</strong>
            <small>Reçue le {formatWhen(a.createdAt)}</small>
          </header>
          <p>{a.motivation}</p>
          {a.experience && (
            <p>
              <span className="pn-input-label">Expérience</span> {a.experience}
            </p>
          )}
          {a.availability && (
            <p>
              <span className="pn-input-label">Disponibilités</span> {a.availability}
            </p>
          )}
          <div className="pn-staff-buttons">
            <button type="button" className="pn-mini" onClick={() => onDecide(a, true)}>
              <Icon name="check" size={16} /> Embaucher
            </button>
            <button type="button" className="pn-mini is-danger" onClick={() => onDecide(a, false)}>
              Refuser
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}

/* ---------- Fenêtres : postuler, retirer, décider ---------- */
function JobDialogs({ dialog, onClose, onDone }) {
  if (dialog.kind === 'apply') return <ApplyDialog entry={dialog.entry} onClose={onClose} onDone={onDone} />
  if (dialog.kind === 'withdraw') {
    return (
      <ConfirmDialog title="Retirer ma candidature" icon="undo" confirmLabel="Retirer" onClose={onClose} onConfirm={async () => onDone((await jobsWithdrawApplication(dialog.a.id)).message)}>
        <p>Ta candidature chez {dialog.a.targetName} sera retirée.</p>
      </ConfirmDialog>
    )
  }
  if (dialog.kind === 'decide') {
    const { a, accept } = dialog
    return (
      <ConfirmDialog
        title={accept ? `Embaucher ${a.name}` : `Refuser ${a.name}`}
        icon={accept ? 'check' : 'ban'}
        tone={accept ? '' : 'danger'}
        confirmLabel={accept ? 'Embaucher' : 'Refuser'}
        motif={accept ? 'optional' : 'required'}
        motifLabel="Réponse au candidat"
        motifPlaceholder={accept ? 'Un mot d’accueil (envoyé en MP)' : 'Pourquoi ? (envoyé en MP au candidat)'}
        onClose={onClose}
        onConfirm={async (answer) => {
          const out = await jobsDecide(a.id, { accept, answer })
          onDone(out.code ? `${out.message} Code : ${out.code}` : out.message)
        }}
      >
        <p>
          {accept
            ? a.target === 'bank'
              ? `${a.name} devient Conseiller à la Banque Winchester et reçoit son code banquier en MP.`
              : `${a.name} rejoint ${a.targetName}. Ses autres candidatures sont closes.`
            : `${a.name} est prévenu(e) en MP.`}
        </p>
      </ConfirmDialog>
    )
  }
  return null
}

function ApplyDialog({ entry, onClose, onDone }) {
  const [motivation, setMotivation] = useState('')
  const [experience, setExperience] = useState('')
  const [availability, setAvailability] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async () => {
    setBusy(true)
    setError('')
    try {
      const out = await jobsApply({ target: entry.key, motivation, experience, availability })
      onDone(out.message)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={`Postuler · ${entry.name}`}
      icon="idcard"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-mini" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={send} disabled={busy || motivation.trim().length < 20}>
            Envoyer ma candidature
          </button>
        </>
      }
    >
      <label className="pn-input-wrap">
        <span className="pn-input-label">Motivation (obligatoire)</span>
        <textarea className="pn-input" rows={5} maxLength={800} value={motivation} autoFocus placeholder="Pourquoi veux-tu travailler ici ?" onChange={(e) => setMotivation(e.target.value)} />
      </label>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Expérience</span>
        <textarea className="pn-input" rows={3} maxLength={500} value={experience} onChange={(e) => setExperience(e.target.value)} />
      </label>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Disponibilités</span>
        <input className="pn-input" maxLength={200} value={availability} placeholder="Ex. le soir et le week-end" onChange={(e) => setAvailability(e.target.value)} />
      </label>
      <p className="pn-muted">Le patron reçoit ta candidature (le staff pour la banque) et te répond en MP.</p>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

function ActivityDialog({ c, onClose, onSave }) {
  const [value, setValue] = useState(c.activity)
  return (
    <ConfirmDialog
      title="Activité affichée dans l’annuaire"
      icon="briefcase"
      confirmLabel="Enregistrer"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={() => onSave(value)}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Une phrase (140 caractères)</span>
          <input className="pn-input" maxLength={140} autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
      }
    >
      <p className="pn-muted">Tous les joueurs la voient dans l’onglet Métiers.</p>
    </ConfirmDialog>
  )
}

function QuantityDialog({ title, max, stackable, onClose, onSave }) {
  const [qty, setQty] = useState('1')
  return (
    <ConfirmDialog
      title={title}
      icon="bag"
      confirmLabel="Valider"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={() => onSave(Number(qty) || 1)}
      extra={
        stackable !== false && max > 1 ? (
          <label className="pn-input-wrap">
            <span className="pn-input-label">Quantité (max {formatCount(max)})</span>
            <input className="pn-input" inputMode="numeric" autoFocus value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ''))} />
          </label>
        ) : null
      }
    >
      <p className="pn-muted">L’objet va dans ton inventaire (selon le poids que tu peux porter).</p>
    </ConfirmDialog>
  )
}

function DepositDialog({ onClose, onSave }) {
  const [items, setItems] = useState(null)
  const [pick, setPick] = useState(null)
  const [qty, setQty] = useState('1')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    loadPanelInventory()
      .then((d) => setItems(d.items.filter((i) => !i.document)))
      .catch((e) => setError(e.message))
  }, [])
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await onSave(pick.id, pick.stackable ? Number(qty) || 1 : 1)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title="Déposer au stock"
      icon="plus"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-mini" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" disabled={!pick || busy} onClick={save}>
            Déposer
          </button>
        </>
      }
    >
      {!items && !error && <p className="pn-loading">Chargement de ton inventaire…</p>}
      {items?.length === 0 && <p className="pn-muted pn-empty-line">Rien à déposer.</p>}
      {items && items.length > 0 && (
        <ul className="pn-staff-items pn-job-pick">
          {items.map((i) => (
            <li key={i.id}>
              <button type="button" className={`pn-job-pick-item ${pick?.id === i.id ? 'is-active' : ''}`} onClick={() => { setPick(i); setQty(String(i.quantity)) }}>
                <span className="pn-staff-thumb">{i.icon ? <img src={itemIconUrl(i.icon)} alt="" loading="lazy" /> : i.name.slice(0, 2).toUpperCase()}</span>
                <span className="pn-player-names">
                  <strong>{i.name}</strong>
                  <small>{i.cash ? formatMoney(i.quantity * 100) : `x${formatCount(i.quantity)}`}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {pick?.stackable && pick.quantity > 1 && (
        <label className="pn-input-wrap">
          <span className="pn-input-label">Quantité (max {formatCount(pick.quantity)})</span>
          <input className="pn-input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ''))} />
        </label>
      )}
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}
