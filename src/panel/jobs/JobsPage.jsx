import { useCallback, useEffect, useState } from 'react'
import BankPage from '../bank/BankPage'
import HealthOffice from '../hospital/HealthOffice'
import IllegalSection from '../illegal/IllegalSection'
import { BillingTablet } from '../tablet/BillingApp'
import { Icon } from '../icons'
import { jobsBankOpen, jobsList } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import CompanySpace, { PublicCard } from './CompanySpace'
import { ApplicationList, JobDialogs } from './JobDialogs'
import { BackButton, OpenPill, ServiceSwitch } from './JobFrame'
import { companyIcon, jobColors, jobSector, jobStyle } from './jobStyles'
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

// « Aucune ouverte », « 1 ouverte », « 3 ouvertes »
const openLabel = (n) => (n === 0 ? 'Aucune ouverte' : `${n} ouverte${n > 1 ? 's' : ''}`)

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
        <div className="pn-page"><BackButton onBack={back} /></div>
        <BankPage access={bankAccess} actions={<BankActions job={data.job} bankOpen={data.bankOpen} onToast={setToast} onChanged={load} />} />
        {toast && <Toast text={toast} onClose={() => setToast(null)} />}
      </>
    )
  }
  if (view.kind === 'company') {
    return (
      <section className="pn-page pn-staff pn-jobs">
        <CompanySpace companyId={view.id} health={data.job.health} onBack={back} onToast={setToast} />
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
            <button type="button" className={`pn-job-card is-mine is-${jobStyle(mine.sector).pattern}`} style={jobColors(mine.sector)} onClick={() => setView({ kind: 'company', id: mine.id })}>
              <span className="pn-tile-icon"><Icon name={companyIcon(mine)} size={22} /></span>
              <span>
                <strong>{mine.name}</strong>
                <small>{mine.rank || (mine.role === 'boss' ? 'Patron' : 'Employé')}</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          )}
          {data.job.health && mine?.sector !== 'government' && (
            <button type="button" className="pn-job-card is-mine is-pulse" style={jobColors('hospital')} onClick={() => setView({ kind: 'health' })}>
              <span className="pn-tile-icon"><Icon name="medical" size={22} /></span>
              <span>
                <strong>Département de la Santé</strong>
                <small>Gouvernement · licences médicales</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          )}
          {data.job.bank && (
            <button type="button" className="pn-job-card is-mine is-columns" style={jobColors('bank')} onClick={() => setView({ kind: 'bank' })}>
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
            <button key={d.key} type="button" className="pn-job-card" style={jobColors(jobSector(d))} onClick={() => openEntry(d)}>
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

/* ---------- Banque : service ouvert ou fermé, factures ---------- */
function BankActions({ job, bankOpen, onToast, onChanged }) {
  const [open, setOpen] = useState(bankOpen.open)
  const [billing, setBilling] = useState(false)
  const toggle = async (next) => {
    try {
      const out = await jobsBankOpen(next)
      setOpen(out.bankOpen.open)
      onToast(out.message)
      onChanged()
    } catch (e) {
      onToast(e.message)
    }
  }
  return (
    <>
      {job.bank.canOpen ? <ServiceSwitch open={open} onToggle={toggle} what="banque" /> : <OpenPill open={open} />}
      {job.bank.billing && (
        <button type="button" className="pn-button" onClick={() => setBilling(true)}>
          <Icon name="card" size={18} /> Facturer un client
        </button>
      )}
      {billing && <BillingTablet companyId={job.bank.billing} onClose={() => setBilling(false)} />}
    </>
  )
}
