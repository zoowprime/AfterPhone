import { useCallback, useEffect, useRef, useState } from 'react'
import TabGlider from '../common/TabGlider'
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
import { FILTERS, PLAN_SHORT, PLAN_TONES, formatMoney } from './bankText'
import '../staff/StaffPage.css'
import '../hospital/Hospital.css'
import './BankPage.css'

/* =========================================
   LA BANQUE
   Une seule banque : l'entreprise du secteur « bank ». Ses outils s'ouvrent à trois endroits :
   - Métiers > la banque > onglet « Banque » (embedded) : son équipe, selon son poste ;
   - Staff > Banque (embedded + staff) : l'équipe After Story, selon son grade ;
   - Métiers, en page entière : un ancien banquier qui travaille ailleurs.
   - Tableau : les chiffres de la banque, calculés par le bot
   - Clients : une ligne par client + la fiche avec tous ses comptes
   - Crédits : une ligne par crédit (statut OK / Retard), retards, saisies, liste noire
   - Formules : Buck Me, Premium, Impérial, Pro, Corporate (modifiables par le Directeur)
   - Banquiers : qui a accès et à quel rang (géré par le patron et le staff)
   - Journal : chaque action faite ici
   ========================================= */

function BankPage({ access, embedded = false, staff = false }) {
  // Avant tout chargement : les appels partent par la bonne porte
  useState(() => openBankDoor(staff))
  const [tab, setTab] = useState('overview')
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
    setTab('clients')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const tabs = [
    { id: 'overview', label: 'Tableau', icon: 'grid' },
    { id: 'clients', label: 'Clients', icon: 'user' },
    { id: 'loans', label: 'Crédits', icon: 'cash' },
    { id: 'services', label: 'Services', icon: 'briefcase' },
    { id: 'pilot', label: 'Pilotage', icon: 'shield' },
    { id: 'ritual', label: 'Dimanche', icon: 'hourglass' },
    { id: 'plans', label: 'Formules', icon: 'card' },
    { id: 'bankers', label: 'Banquiers', icon: 'shield' },
    { id: 'audit', label: 'Journal', icon: 'history' },
  ]

  return (
    <section className={embedded ? 'pn-bank' : 'pn-page pn-staff pn-bank'}>
      {!embedded && (
        <header className="pn-page-head">
          <h1 className="pn-title pn-title-sm">
            <Icon name="bank" size={28} />
            Banque Winchester
          </h1>
          <span className="pn-badge is-gold">{access.label}</span>
        </header>
      )}
      {staff && !access.can.operate && (
        <p className="pn-muted pn-staff-hint">Tu consultes toute la banque. Les opérations sur les comptes sont réservées aux Resp. staff et aux Admins.</p>
      )}

      <nav className={embedded ? 'pn-hosp-nav' : 'pn-staff-tabs'} aria-label="Sections de la banque">
        {!embedded && <TabGlider animateBelow />}
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`${embedded ? '' : 'pn-staff-tab'} ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            <Icon name={t.icon} size={embedded ? 16 : 18} />
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && <Overview onOpen={openClient} onFilter={() => setTab('clients')} />}
      {tab === 'clients' && <Clients access={access} selected={selected} onSelect={setSelected} onToast={onToast} />}
      {tab === 'loans' && <BankLoansTab access={access} onOpenClient={openClient} onToast={onToast} />}
      {tab === 'services' && <BankServicesTab access={access} onOpenClient={openClient} onToast={onToast} />}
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
    </section>
  )
}

/* ---------- Tableau de bord ---------- */
function Overview({ onFilter }) {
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
