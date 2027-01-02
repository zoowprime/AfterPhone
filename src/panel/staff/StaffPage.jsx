import { useCallback, useEffect, useRef, useState } from 'react'
import { Avatar } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import TabGlider from '../common/TabGlider'
import Banner from '../nav/Banner'
import { Icon } from '../icons'
import { staffBans, staffHistory, staffSearch } from '../panelApi'
import StaffGovernment from './StaffGovernment'
import StaffJustice from './StaffJustice'
import StaffHistory from './StaffHistory'
import StaffIllegal from './StaffIllegal'
import StaffFarm from './StaffFarm'
import StaffFastfood from './StaffFastfood'
import StaffMetal from './StaffMetal'
import StaffDealership from './StaffDealership'
import StaffEstate from './StaffEstate'
import BankPage from '../bank/BankPage'
import StaffTrade from './StaffTrade'
import StaffGames from './StaffGames'
import StaffApplications from './StaffApplications'
import StaffNpcs from './StaffNpcs'
import StaffPlayer from './StaffPlayer'
import './StaffPage.css'

/* =========================================
   ONGLET STAFF
   Visible seulement avec un grade (Modérateur, Resp. staff, Admin).
   - Joueurs : recherche + fiche (actions selon le grade)
   - Candidatures : arrivants, dossiers d'entreprise et de groupe (le même écran que dans le Wiki)
   - PNJ : combien sont actifs, leur argent, leurs fiches, leurs entreprises
   - Historique : toutes les actions staff faites depuis le panel
   - Illégal : gérants illégaux, réglages des tablettes, journal
   - Gouvernement : entreprises à créer, lois, licences
   - Justice : jugements, affaires, cour et barreau
   - Banque : tous les outils de la banque, selon le grade (sans métier RP)
   - Animations : tester chaque mini-jeu sans métier ni objets
   - Bannis : bannis du serveur Discord (Resp. staff et Admin)
   ========================================= */

function StaffPage({ staff, onWaiting }) {
  const can = staff.can
  const [tab, setTab] = useState('players')
  const [selected, setSelected] = useState(null)
  const [version, setVersion] = useState(0) // relance la liste après une action

  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const onToast = useCallback((text) => {
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = setTimeout(() => setToast(null), 5000)
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const open = (id) => {
    setSelected(id)
    setTab('players')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const tabs = [
    { id: 'players', label: 'Joueurs', icon: 'user' },
    { id: 'applications', label: 'Candidatures', icon: 'book' },
    { id: 'npcs', label: 'PNJ', icon: 'users' },
    { id: 'history', label: 'Historique', icon: 'history' },
    { id: 'illegal', label: 'Illégal', icon: 'ban' },
    { id: 'farm', label: 'Fermes', icon: 'leaf' },
    { id: 'fastfood', label: 'Fast-foods', icon: 'food' },
    { id: 'metal', label: 'Métallurgies', icon: 'anvil' },
    { id: 'dealership', label: 'Concessionnaires', icon: 'car' },
    { id: 'realestate', label: 'Immobilier', icon: 'home' },
    { id: 'government', label: 'Gouvernement', icon: 'building' },
    { id: 'justice', label: 'Justice', icon: 'gavel' },
    staff.bank && { id: 'bank', label: 'Banque', icon: 'bank' },
    { id: 'trade', label: 'Commerce', icon: 'briefcase' },
    { id: 'games', label: 'Animations', icon: 'gamepad' },
    can.ban && { id: 'bans', label: 'Bannis', icon: 'gavel' },
  ].filter(Boolean)

  return (
    <section className="pn-page pn-staff">
      <Banner id="staff">
        <span className="pn-badge is-staff">{staff.label}</span>
      </Banner>

      <nav className="pn-staff-tabs" aria-label="Sections staff">
        <TabGlider animateBelow />
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`pn-staff-tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            <Icon name={t.icon} size={18} />
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'players' && (
        <div className={`pn-staff-split ${selected ? 'has-selection' : ''}`}>
          <aside className="pn-staff-search">
            <PlayerPicker
              key={version}
              load={staffSearch}
              selectedId={selected}
              onPick={(p) => setSelected(p.id)}
              placeholder="Nom RP, pseudo, numéro ou ID"
              empty="Aucun personnage créé pour le moment."
            />
          </aside>
          <div className="pn-staff-main">
            {selected ? (
              <>
                <button type="button" className="pn-ghost-button pn-staff-back" onClick={() => setSelected(null)}>
                  <Icon name="chevron" size={16} className="pn-flip" /> Retour à la recherche
                </button>
                <StaffPlayer
                  key={selected}
                  playerId={selected}
                  can={can}
                  onToast={onToast}
                  onChanged={() => setVersion((v) => v + 1)}
                />
              </>
            ) : (
              <RecentActions onOpen={open} onAll={() => setTab('history')} />
            )}
          </div>
        </div>
      )}

      {tab === 'history' && <HistoryTab onOpen={open} />}
      {tab === 'applications' && <StaffApplications onWaiting={onWaiting} />}
      {tab === 'npcs' && <StaffNpcs can={can} onToast={onToast} />}
      {tab === 'illegal' && <StaffIllegal can={can} onOpen={open} onToast={onToast} />}
      {tab === 'farm' && <StaffFarm can={can} onToast={onToast} />}
      {tab === 'fastfood' && <StaffFastfood can={can} onToast={onToast} />}
      {tab === 'metal' && <StaffMetal can={can} onToast={onToast} />}
      {tab === 'dealership' && <StaffDealership can={can} onToast={onToast} />}
      {tab === 'realestate' && <StaffEstate can={can} onToast={onToast} />}
      {tab === 'justice' && <StaffJustice can={can} onToast={onToast} />}
      {tab === 'government' && <StaffGovernment can={can} onToast={onToast} />}
      {tab === 'bank' && staff.bank && <BankPage staff access={staff.bank} />}
      {tab === 'trade' && <StaffTrade can={can} onToast={onToast} />}
      {tab === 'games' && <StaffGames />}
      {tab === 'bans' && can.ban && <BansTab onOpen={open} />}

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

// Aucun joueur choisi : les dernières actions de l'équipe, un clic ouvre la fiche
const RECENT = 6
function RecentActions({ onOpen, onAll }) {
  const [actions, setActions] = useState(null)
  useEffect(() => {
    staffHistory()
      .then((data) => setActions(data.actions))
      .catch(() => setActions([]))
  }, [])
  return (
    <section className="pn-staff-card pn-staff-recent">
      <header>
        <h3>
          <Icon name="history" size={20} /> Dernières actions
        </h3>
        {actions?.length > RECENT && (
          <button type="button" className="pn-mini" onClick={onAll}>
            Tout voir
          </button>
        )}
      </header>
      {actions ? <StaffHistory actions={actions.slice(0, RECENT)} onOpen={onOpen} /> : <p className="pn-loading">Chargement…</p>}
    </section>
  )
}

function HistoryTab({ onOpen }) {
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

function BansTab({ onOpen }) {
  const [bans, setBans] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    staffBans()
      .then((data) => setBans(data.bans))
      .catch((e) => setError(e.message))
  }, [])
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!bans) return <p className="pn-loading">Chargement…</p>
  if (!bans.length) return <p className="pn-muted pn-empty-line">Personne n’est banni du serveur.</p>
  return (
    <ul className="pn-player-list pn-staff-bans">
      {bans.map((b) => (
        <li key={b.id}>
          <button type="button" className="pn-player-row" onClick={() => onOpen(b.id)}>
            <Avatar src={b.avatar} name={b.rpName || b.username} />
            <span className="pn-player-names">
              <strong>{b.rpName || `@${b.username}`}</strong>
              <small>
                @{b.username}
                {b.reason && ` · ${b.reason}`}
              </small>
            </span>
            <Icon name="chevron" size={18} />
          </button>
        </li>
      ))}
    </ul>
  )
}

export default StaffPage
