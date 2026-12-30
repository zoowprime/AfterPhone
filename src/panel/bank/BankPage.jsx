import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { bankClients, bankOverview, openBankDoor } from '../panelApi'
import BankAudit from './BankAudit'
import BankBankers from './BankBankers'
import BankClient from './BankClient'
import BankLoansTab from './BankLoans'
import BankRitual from './BankRitual'
import BankServicesTab from './BankBusiness'
import BankPilot from './BankPilot'
import BankPlans from './BankPlans'
import BankResidents from './BankResidents'
import BankVault from './BankVault'
import { FILTERS, PLAN_SHORT, PLAN_TONES, formatMoney } from './bankText'
import { JobSpace } from '../jobs/JobFrame'
import '../staff/StaffPage.css'
import './BankPage.css'

/* =========================================
   LA BANQUE
   Une seule banque : l'entreprise du secteur « bank ». Ses écrans (BankSections) s'ouvrent :
   - dans Métiers, sur la fiche de l'entreprise (CompanySpace.jsx) : l'équipe, selon son poste ;
   - dans Staff > Banque (BankPage staff) : l'équipe After Story, selon son grade ;
   - dans Métiers, en page entière (BankPage) : un ancien banquier qui travaille ailleurs.
   - Tableau : les chiffres de la banque, calculés par le bot
   - Clients : une ligne par client + la fiche avec tous ses comptes
   - Habitants : les comptes des PNJ de Leonida
   - Crédits : une ligne par crédit (statut OK / Retard), retards, saisies, liste noire
   - Formules : Buck Me, Premium, Impérial, Pro, Corporate (modifiables par le Directeur)
   - Banquiers : qui a accès et à quel rang (géré par le patron et le staff)
   - Coffre : l'argent de la banque elle-même, qui paie les crédits et encaisse les remboursements
   - Opérations : chaque action faite ici
   ========================================= */

const DESK = 'Au guichet'
const OFFICE = 'Direction'
export const BANK_TABS = [
  { id: 'overview', label: 'Tableau', icon: 'bank', group: DESK },
  { id: 'clients', label: 'Clients', icon: 'user', group: DESK },
  { id: 'residents', label: 'Habitants', icon: 'users', group: DESK },
  { id: 'loans', label: 'Crédits', icon: 'cash', group: DESK },
  { id: 'services', label: 'Services', icon: 'briefcase', group: DESK },
  { id: 'vault', label: 'Coffre', icon: 'lock', group: OFFICE },
  { id: 'pilot', label: 'Pilotage', icon: 'shield', group: OFFICE },
  { id: 'ritual', label: 'Dimanche', icon: 'hourglass', group: OFFICE },
  { id: 'plans', label: 'Formules', icon: 'card', group: OFFICE },
  { id: 'bankers', label: 'Banquiers', icon: 'users', group: OFFICE },
  { id: 'audit', label: 'Opérations', icon: 'history', group: OFFICE },
]

// tab / onTab : l'onglet est tenu par le cadre autour. staff : ouvert depuis l'onglet Staff.
export function BankSections({ tab, onTab, access, staff = false }) {
  // Avant tout chargement : les appels partent par la bonne porte
  useState(() => openBankDoor(staff))
  const [selected, setSelected] = useState(null)

  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const onToast = useCallback((text) => {
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = setTimeout(() => setToast(null), 6000)
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const openClient = (id) => {
    setSelected(id)
    onTab('clients')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="pn-bank">
      {staff && !access.can.operate && (
        <p className="pn-muted pn-staff-hint">Tu consultes toute la banque. Les opérations sur les comptes sont réservées aux Resp. staff et aux Admins.</p>
      )}
      {tab === 'overview' && <Overview onOpen={openClient} onFilter={() => onTab('clients')} onVault={() => onTab('vault')} />}
      {tab === 'clients' && <Clients access={access} selected={selected} onSelect={setSelected} onToast={onToast} />}
      {tab === 'residents' && <BankResidents access={access} onToast={onToast} />}
      {tab === 'loans' && <BankLoansTab access={access} onOpenClient={openClient} onToast={onToast} />}
      {tab === 'services' && <BankServicesTab access={access} onOpenClient={openClient} onToast={onToast} />}
      {tab === 'vault' && <BankVault access={access} staff={staff} onToast={onToast} />}
      {tab === 'pilot' && <BankPilot access={access} onOpenClient={openClient} onToast={onToast} />}
      {tab === 'ritual' && <BankRitual access={access} onOpenClient={openClient} onToast={onToast} />}
      {tab === 'plans' && <BankPlans access={access} onToast={onToast} />}
      {tab === 'bankers' && <BankBankers access={access} staff={staff} onToast={onToast} />}
      {tab === 'audit' && <BankAudit onOpen={openClient} />}

      {toast && (
        <div className="pn-toast" role="status">
          <Icon name="check" size={18} />
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fermer le message">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

function BankPage({ access, actions, staff = false }) {
  const [tab, setTab] = useState('overview')
  return (
    <section className={staff ? '' : 'pn-page pn-staff'}>
      <JobSpace
        sector="bank"
        label="Sections de la banque"
        tabs={BANK_TABS}
        current={tab}
        onTab={setTab}
        banner={{ icon: 'bank', name: access.bankName || 'Banque Winchester', text: 'Comptes, cartes, crédits et services aux entreprises.', badges: <span className="pn-badge">{access.label}</span>, actions }}
      >
        <BankSections tab={tab} onTab={setTab} access={access} staff={staff} />
      </JobSpace>
    </section>
  )
}

/* ---------- Tableau de bord ---------- */
function Overview({ onFilter, onVault }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    bankOverview()
      .then((d) => setData(d.overview))
      .catch((e) => setError(e.message))
  }, [])
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const d = data.deposits
  return (
    <div className="pn-bank-overview">
      {data.pilot?.crisis?.on && (
        <p className="pn-bank-warning">
          <Icon name="warning" size={16} /> Mode crise actif : {data.pilot.crisis.note}. Nouveaux crédits réservés aux Directeurs.
        </p>
      )}
      <div className="pn-bank-total">
        <span>Dépôts de tous les clients</span>
        <strong>{formatMoney(d.total)}</strong>
        <small>
          Courant {formatMoney(d.current)} · Livrets {formatMoney(d.savings)} · Pro {formatMoney(d.pro)} · Impérial{' '}
          {formatMoney(d.imperial)} · Corporate {formatMoney(d.corporate)}
        </small>
      </div>
      {data.vault !== undefined && (
        <button type="button" className="pn-link" onClick={onVault}>
          Coffre de la banque : {formatMoney(data.vault)}
        </button>
      )}
      {/* Les chiffres en 3 groupes : plus facile à lire d'un coup d'œil */}
      <h4 className="pn-bank-group">Clients</h4>
      <div className="pn-bank-stats">
        <Stat label="Clients ouverts" value={data.clients} />
        <Stat label="En attente d’ouverture" value={data.waiting} />
        <Stat label="Banquiers" value={data.bankers} />
        <Stat label="Comptes gelés" value={data.frozen} alert={data.frozen > 0} />
        <Stat label="Sous le dépôt minimum" value={data.below} alert={data.below > 0} />
        {data.pilot && <Stat label="Mouvements suspects" value={data.pilot.alerts} alert={data.pilot.alerts > 0} />}
      </div>
      <h4 className="pn-bank-group">Formules</h4>
      <div className="pn-bank-stats">
        <Stat label="Buck Me" value={data.byPlan.buckme} tone="is-buckme" />
        <Stat label="Premium" value={data.byPlan.premium} tone="is-premium" />
        <Stat label="Impérial" value={data.byPlan.imperial} tone="is-imperial" />
        <Stat label="Comptes Pro" value={data.pro} tone="is-pro" />
        <Stat label="Entreprises Corporate" value={data.corporate} tone="is-corporate" />
      </div>
      {data.loans && (
        <>
          <h4 className="pn-bank-group">Crédits</h4>
          <div className="pn-bank-stats">
            <Stat label="Crédits en cours" value={data.loans.active} />
            <Stat label="Reste à encaisser" value={formatMoney(data.loans.outstanding)} />
            <Stat label="Crédits en retard" value={data.loans.late} alert={data.loans.late > 0} />
            <Stat label="Crédits à valider" value={data.loans.drafts} alert={data.loans.drafts > 0} />
          </div>
        </>
      )}
      <p className="pn-muted pn-bank-hint">
        Les chiffres sont calculés par le bot à chaque ouverture. « Sous le dépôt minimum » : le client a moins que le dépôt demandé
        par sa formule (à toi de voir s’il garde sa formule).{' '}
        <button type="button" className="pn-link" onClick={onFilter}>
          Voir les clients
        </button>
      </p>
    </div>
  )
}

function Stat({ label, value, tone = '', alert = false }) {
  return (
    <div className={`pn-bank-stat ${tone} ${alert ? 'is-alert' : ''} ${value === 0 ? 'is-zero' : ''}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  )
}

/* ---------- Clients : liste + fiche ---------- */
function Clients({ access, selected, onSelect, onToast }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(
      () => {
        bankClients(query.trim(), filter)
          .then((d) => !cancelled && (setList(d.clients), setError('')))
          .catch((e) => !cancelled && setError(e.message))
      },
      query ? 300 : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, filter, version])

  return (
    <div className={`pn-staff-split ${selected ? 'has-selection' : ''}`}>
      <aside className="pn-staff-search">
        <label className="pn-search">
          <Icon name="search" size={18} />
          <input
            className="pn-input"
            type="search"
            value={query}
            placeholder="Nom, numéro 555, n° de compte…"
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Rechercher un client"
          />
        </label>
        <div className="pn-segment-row pn-bank-filters">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={`pn-chip ${filter === f.id ? 'is-active' : ''}`} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        {error && <p className="pn-dialog-error">{error}</p>}
        {!list && !error && <p className="pn-muted">Chargement…</p>}
        {list && list.length === 0 && <p className="pn-muted pn-empty-line">Aucun client.</p>}
        {list && list.length > 0 && (
          <ul className="pn-player-list pn-bank-list">
            {list.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={`pn-player-row ${c.id === selected ? 'is-selected' : ''}`}
                  onClick={() => onSelect(c.id)}
                >
                  <span className="pn-player-names">
                    <strong>{c.name}</strong>
                    <small>
                      {c.opened || c.imperial === 'active' ? formatMoney(c.deposits) : 'Compte pas encore ouvert'} · {c.phone}
                    </small>
                  </span>
                  <span className="pn-bank-row-badges">
                    {(c.opened || c.imperial === 'active') && (
                      <span className={`pn-plan-pill ${PLAN_TONES[c.plan]}`}>{PLAN_SHORT[c.plan]}</span>
                    )}
                    {(c.frozen || c.pro?.frozen) && <span className="pn-plan-pill is-frozen">Gelé</span>}
                    {c.belowMinimum && <span className="pn-plan-pill is-warn">Min.</span>}
                    {c.blacklisted && <span className="pn-plan-pill is-danger">Liste noire</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
      <div className="pn-staff-main">
        {selected ? (
          <>
            <button type="button" className="pn-ghost-button pn-staff-back" onClick={() => onSelect(null)}>
              <Icon name="chevron" size={16} className="pn-flip" /> Retour aux clients
            </button>
            <BankClient
              key={selected}
              clientId={selected}
              access={access}
              onToast={onToast}
              onChanged={() => setVersion((v) => v + 1)}
            />
          </>
        ) : (
          <div className="pn-notice">
            <p>
              Choisis un client pour ouvrir sa fiche : formule, comptes, livret, Pro, Impérial et tout ce que la banque a fait sur
              son dossier.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default BankPage
