import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Avatar } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import { Icon } from '../icons'
import { setPractice, staffBans, staffHistory, staffHome, staffSearch } from '../panelApi'
import { openMap, openWiki } from '../panelNav'
import BankPage from '../bank/BankPage'
import StaffApplications from './StaffApplications'
import StaffButton from './StaffButton'
import StaffCompany from './StaffCompany'
import StaffDealership from './StaffDealership'
import StaffEstate from './StaffEstate'
import StaffFarm from './StaffFarm'
import StaffFastfood from './StaffFastfood'
import StaffGames from './StaffGames'
import StaffGovernment from './StaffGovernment'
import StaffHeists from './StaffHeists'
import StaffHistory from './StaffHistory'
import StaffHome, { PageLink } from './StaffHome'
import StaffIllegal from './StaffIllegal'
import StaffJustice from './StaffJustice'
import StaffMetal from './StaffMetal'
import StaffNpcs from './StaffNpcs'
import StaffPlayer from './StaffPlayer'
import StaffSearch from './StaffSearch'
import StaffStreet from './StaffStreet'
import StaffTarget, { CompanyPicker } from './StaffTarget'
import StaffTour from './StaffTour'
import StaffTrade from './StaffTrade'
import { StaffContext, useStaff } from './staffContext'
import { LOCKED, SECTIONS, actionOf, allowed, pageOf } from './staffMap'
import { startTraining } from './staffTraining'
import './StaffPage.css'
import './StaffShell.css'

/* =========================================
   MENU STAFF
   Visible seulement avec un grade (Modérateur, Resp. staff, Admin).
   Le plan (rubriques, pages, actions, droits, textes) est dans staffMap.js.
   - Accueil : recherche, ce qui attend l'équipe, cinq rubriques (StaffHome.jsx)
   - Une page : menu à gauche sur ordinateur, titre, explication, « Comment faire ? »
   - Ce qui demande un grade plus haut reste visible avec un cadenas ; le bot revérifie chaque appel
   - Entraînement : des joueurs fictifs, rien n'est envoyé (staffTraining.js)
   ========================================= */

const HOME = { page: 'home', n: 0 }
const TOUR_KEY = 'pn-staff-tour' // « vu » : la visite a déjà été faite sur cet appareil
const REFRESH_MS = 60_000

// Contenu de chaque page
const PAGE_BODY = {
  players: PlayersPage,
  applications: ({ onWaiting }) => <StaffApplications onWaiting={onWaiting} />,
  bans: BansPage,
  history: HistoryPage,
  companies: CompaniesPage,
  farm: StaffFarm,
  fastfood: StaffFastfood,
  metal: StaffMetal,
  dealership: StaffDealership,
  trade: StaffTrade,
  gov: StaffGovernment,
  justice: StaffJustice,
  bank: BankDesk,
  estate: StaffEstate,
  npcs: StaffNpcs,
  live: (props) => (
    <>
      <StaffHeists {...props} />
      <StaffStreet view="sales" {...props} />
    </>
  ),
  groups: (props) => <StaffIllegal view="groups" {...props} />,
  street: (props) => <StaffStreet view="sectors" {...props} />,
  illset: (props) => <StaffIllegal view="settings" {...props} />,
  illlog: (props) => <StaffIllegal view="log" {...props} />,
  training: TrainingPage,
  games: StaffGames,
  tablet: (props) => <StaffIllegal view="tablet" {...props} />,
}
// Pages qui vivent dans un autre menu
const AWAY = { map: () => openMap({}), hall: () => openWiki('hall') }

// home : change quand on clique de nouveau sur le menu Staff ; waiting : candidatures à lire
function StaffPage({ staff, waiting = 0, onWaiting, home = 0 }) {
  const [route, setRoute] = useState(HOME)
  const [counts, setCounts] = useState({})
  const [searching, setSearching] = useState(false)
  const [target, setTarget] = useState(null) // action lancée sans joueur ni entreprise
  const [touring, setTouring] = useState(false)
  const [newcomer, setNewcomer] = useState(() => localStorage.getItem(TOUR_KEY) !== 'vu')
  const [training, setTraining] = useState(false)

  const [seenHome, setSeenHome] = useState(home)
  if (seenHome !== home) {
    setSeenHome(home)
    setRoute({ page: 'home', n: route.n + 1 })
  }

  const [message, setMessage] = useState(null)
  const timer = useRef(null)
  const toast = useCallback((text) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(null), 5000)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  const go = useCallback((id, at = {}) => {
    const page = pageOf(id)
    if (page && !allowed(staff, page)) return toast(LOCKED)
    if (AWAY[id]) return AWAY[id]()
    setRoute((r) => ({ page: id, n: r.n + 1, ...at }))
    return window.scrollTo({ top: 0 })
  }, [staff, toast])

  const act = useCallback((id, at) => {
    const action = actionOf(id)
    if (!allowed(staff, action)) return toast(LOCKED)
    if (!at?.player && !at?.company) return setTarget({ id, preset: at?.preset })
    return go(action.on === 'player' ? 'players' : 'companies', { ...at, start: id })
  }, [staff, toast, go])

  const train = useCallback((on) => {
    setPractice(on ? startTraining() : null)
    setTraining(on)
    setRoute((r) => ({ page: on ? 'players' : 'home', n: r.n + 1 }))
    window.scrollTo({ top: 0 })
    toast(on ? 'Entraînement activé. Ces joueurs sont fictifs.' : 'Retour aux vrais joueurs.')
  }, [toast])
  // On quitte le menu Staff : les vraies données reviennent
  useEffect(() => () => setPractice(null), [])

  // Compteurs « à traiter » : à chaque changement de page, puis toutes les minutes
  useEffect(() => {
    const load = () => staffHome().then(setCounts).catch(() => {})
    load()
    const every = setInterval(load, REFRESH_MS)
    return () => clearInterval(every)
  }, [route.page])

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return
      if (document.querySelector('[role="dialog"]:not(.is-leaving *)')) return
      e.preventDefault()
      setSearching(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const endTour = useCallback(() => {
    localStorage.setItem(TOUR_KEY, 'vu')
    setNewcomer(false)
    setTouring(false)
  }, [])

  const tools = useMemo(() => ({ staff, can: staff.can, route, go, act, toast, training, train }), [staff, route, go, act, toast, training, train])
  const all = { ...counts, applications: waiting }
  const page = pageOf(route.page)

  return (
    <StaffContext.Provider value={tools}>
      <section className={`pn-page pn-staff sx ${training ? 'is-training' : ''}`}>
        {training && (
          <div className="sx-training" role="status">
            <Icon name="shield" size={18} />
            <span>
              <strong>Entraînement.</strong> Joueurs fictifs, rien n’est enregistré.
            </span>
            <button type="button" onClick={() => train(false)}>
              Arrêter
            </button>
          </div>
        )}
        {page ? (
          <div className="sx-layout">
            <nav className="sx-side" aria-label="Pages du staff">
              <button type="button" className="sx-side-find" onClick={() => setSearching(true)}>
                <Icon name="search" size={18} /> Rechercher
              </button>
              <BackButton onClick={() => go('home')}>Accueil du staff</BackButton>
              {SECTIONS.map((s) => (
                <div key={s.id} style={{ '--tone': s.tone }}>
                  <h3>{s.name}</h3>
                  {s.pages.map((p) => (
                    <PageLink key={p.id} page={p} counts={all} current={p.id === page.id} />
                  ))}
                </div>
              ))}
            </nav>
            <div className="sx-page">
              <div className="sx-phone-bar">
                <BackButton onClick={() => go('home')}>Accueil du staff</BackButton>
                <button type="button" className="pn-mini" onClick={() => setSearching(true)}>
                  <Icon name="search" size={16} /> Rechercher
                </button>
              </div>
              <PageView key={route.n} page={page} onWaiting={onWaiting} />
            </div>
          </div>
        ) : (
          <StaffHome counts={all} newcomer={newcomer} onSearch={() => setSearching(true)} onTour={() => setTouring(true)} />
        )}

        {searching && <StaffSearch onClose={() => setSearching(false)} />}
        {target && <StaffTarget actionId={target.id} preset={target.preset} onClose={() => setTarget(null)} />}
        {touring && <StaffTour page={route.page} go={go} onEnd={endTour} />}
        {message && (
          <div className="pn-toast" role="status">
            <span>{message}</span>
            <button type="button" onClick={() => setMessage(null)} aria-label="Fermer le message">
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
      </section>
    </StaffContext.Provider>
  )
}

function BackButton({ onClick, children }) {
  return (
    <button type="button" className="sx-back" onClick={onClick}>
      <Icon name="chevron" size={16} className="pn-flip" /> {children}
    </button>
  )
}

// Une page : ce qu'elle est, comment s'en servir, puis son contenu
function PageView({ page, onWaiting }) {
  const { can, route, go, toast } = useStaff()
  const [how, setHow] = useState(false)
  const Body = PAGE_BODY[page.id]
  const open = useCallback((id) => go('players', { player: id }), [go])
  const sheet = route.player || route.company // une fiche a déjà son propre titre
  return (
    <>
      {!sheet && (
        <header className="sx-head" data-tour="head">
          <Icon name={page.icon} size={54} app />
          <div>
            <h1>{page.name}</h1>
            <p>{page.text}</p>
          </div>
          {page.how && (
            <button type="button" className="pn-mini" aria-expanded={how} onClick={() => setHow(!how)}>
              Comment faire ?
            </button>
          )}
        </header>
      )}
      {!sheet && how && (
        <ol className="sx-how">
          {page.how.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {page.settings && !can.company && (
        <p className="sx-notice">
          <Icon name="lock" size={18} />
          <span>Tu peux tout lire ici. Seul un Resp. staff ou un Admin peut changer les réglages.</span>
        </p>
      )}
      <Body can={can} onToast={toast} onOpen={open} onWaiting={onWaiting} />
    </>
  )
}

function BankDesk() {
  return <BankPage staff access={useStaff().staff.bank} />
}

/* ---------- Joueurs ---------- */

function PlayersPage({ can, onToast, onOpen }) {
  const { route, go } = useStaff()
  if (!route.player) {
    return (
      <div className="pn-staff-card sx-list">
        <PlayerPicker load={staffSearch} onPick={(p) => onOpen(p.id)} placeholder="Nom RP, pseudo, numéro ou ID" empty="Aucun personnage créé pour le moment." />
      </div>
    )
  }
  return (
    <>
      <BackButton onClick={() => go('players')}>Tous les joueurs</BackButton>
      <StaffPlayer playerId={route.player} start={route.start} preset={route.preset} can={can} onToast={onToast} />
    </>
  )
}

function HistoryPage({ onOpen }) {
  const [actions, setActions] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    staffHistory()
      .then((data) => setActions(data.actions))
      .catch((e) => setError(e.message))
  }, [])
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!actions) return <p className="pn-loading">Chargement…</p>
  return (
    <div className="pn-staff-card">
      <StaffHistory actions={actions} onOpen={onOpen} />
    </div>
  )
}

function BansPage({ onOpen }) {
  const { act } = useStaff()
  const [bans, setBans] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    staffBans()
      .then((data) => setBans(data.bans))
      .catch((e) => setError(e.message))
  }, [])
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!bans) return <p className="pn-loading">Chargement…</p>
  return (
    <div className="pn-staff-card">
      {!bans.length && <p className="pn-muted pn-empty-line">Personne n’est banni du serveur.</p>}
      <ul className="sx-rows">
        {bans.map((b) => (
          <li key={b.id}>
            <Avatar src={b.avatar} name={b.rpName || b.username} />
            <span className="pn-player-names">
              <strong>{b.rpName || `@${b.username}`}</strong>
              <small>
                @{b.username}
                {b.reason && `. Motif : ${b.reason}`}
              </small>
            </span>
            <span className="pn-staff-card-actions">
              <button type="button" className="pn-mini" onClick={() => onOpen(b.id)}>
                Fiche
              </button>
              <StaffButton need="ban" onClick={() => act('unban', { player: b.id })}>
                Débannir
              </StaffButton>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- Entreprises ---------- */

function CompaniesPage({ can, onToast }) {
  const { route, go, act } = useStaff()
  if (!route.company) {
    return (
      <div className="pn-staff-card sx-list">
        <div className="sx-list-top">
          <StaffButton onClick={() => act('cocreate')}>
            <Icon name="plus" size={16} /> Créer une entreprise
          </StaffButton>
        </div>
        <CompanyPicker onPick={(c) => go('companies', { company: c.id })} />
      </div>
    )
  }
  return (
    <>
      <BackButton onClick={() => go('companies')}>Toutes les entreprises</BackButton>
      <div className="pn-fiche-panel">
        <StaffCompany companyId={route.company} start={route.start} can={can} onToast={onToast} onClosed={() => go('companies')} />
      </div>
    </>
  )
}

/* ---------- Entraînement ---------- */

const EXERCISES = [
  { text: 'Donner 2 burgers à Tony Essai', action: 'give', player: 'essai-1' },
  { text: 'Libérer Lina Essai de cellule', action: 'free', player: 'essai-2' },
  { text: 'Débannir Marco Essai', action: 'unban', player: 'essai-3' },
]

function TrainingPage() {
  const { training, train, go, act } = useStaff()
  return (
    <div className="pn-fiche-panel">
      <section className="pn-staff-card">
        <h3>{training ? 'L’entraînement est actif' : 'Prêt à essayer ?'}</h3>
        <p className="pn-muted">
          {training
            ? 'Ouvre les fiches et fais ce que tu veux : rien n’est enregistré. Les autres pages montrent les vraies données, mais rien ne peut y être changé.'
            : 'Les vrais joueurs disparaissent de ta liste et trois joueurs fictifs les remplacent, pour toi seul.'}
        </p>
        <div className="pn-staff-buttons sx-gap-top">
          <button type="button" className="pn-button" onClick={() => train(!training)}>
            {training ? 'Arrêter l’entraînement' : 'Commencer l’entraînement'}
          </button>
          {training && (
            <button type="button" className="pn-ghost-button" onClick={() => go('players')}>
              Voir les joueurs fictifs
            </button>
          )}
        </div>
      </section>
      {training && (
        <section className="pn-staff-card">
          <h3>Pour bien commencer</h3>
          <ul className="sx-rows">
            {EXERCISES.map((e) => (
              <li key={e.text}>
                <Icon name={actionOf(e.action).icon} size={34} app />
                <span className="pn-player-names">
                  <strong>{e.text}</strong>
                </span>
                <StaffButton need={actionOf(e.action).need} onClick={() => act(e.action, { player: e.player })}>
                  Essayer
                </StaffButton>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default StaffPage
