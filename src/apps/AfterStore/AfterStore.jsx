import { useEffect, useRef, useState } from 'react'
import './AfterStore.css'
import { CATALOG, appById } from './storeCatalog'
import PadPage, { PadCard } from './PadPage'
import { useMyPad } from '../../system/tablet'
import { getInstalledApps, installApp, onStoreChange, uninstallApp } from './storeService'

/* =========================================
   AFTER STORE — le magasin d'apps du téléphone
   Onglets : Aujourd'hui / Apps / Jeux
   Toucher une app ouvre sa fiche (glisse depuis la droite).
   ========================================= */

const PAD = 'afterpad' // la fiche de la tablette (un objet, pas une app)
const INSTALL_TIME = 1600 // durée (ms) du faux téléchargement

const TABS = [
  { id: 'today', label: 'Aujourd’hui' },
  { id: 'apps', label: 'Apps' },
  { id: 'games', label: 'Jeux' },
]

const TabIcon = ({ id }) => {
  if (id === 'today') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="3" width="16" height="18" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 8h8M8 12h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }
  if (id === 'apps') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {[4, 13].map((x) => [4, 13].map((y) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="7" height="7" rx="2" fill="currentColor" />
        )))}
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 7h10a5 5 0 015 5v1a4 4 0 01-7 2.6L14 14h-4l-1 1.6A4 4 0 012 13v-1a5 5 0 015-5z" fill="currentColor" />
      <path d="M7 10v4M5 12h4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="16.5" cy="11" r="1.1" fill="#fff" /><circle cx="18" cy="13.2" r="1.1" fill="#fff" />
    </svg>
  )
}

const BackButton = ({ onClick }) => (
  <button type="button" className="as-back" onClick={onClick}>
    <svg viewBox="0 0 12 20" aria-hidden="true">
      <path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    Retour
  </button>
)

/* ---------- Bouton OBTENIR / téléchargement / OUVRIR ---------- */

function GetButton({ app, state, onGet, onOpen, big = false }) {
  const cls = `as-get ${big ? 'as-get-big' : ''}`
  if (state === 'loading') {
    return (
      <span className={`${cls} as-get-loading`} aria-label="Téléchargement…">
        <svg viewBox="0 0 30 30" aria-hidden="true">
          <circle cx="15" cy="15" r="12" className="as-ring-track" />
          <circle cx="15" cy="15" r="12" className="as-ring-fill" style={{ animationDuration: `${INSTALL_TIME}ms` }} />
          <rect x="11.5" y="11.5" width="7" height="7" rx="1.5" className="as-ring-stop" />
        </svg>
      </span>
    )
  }
  if (state === 'installed') {
    return (
      <button type="button" className={cls} onClick={(e) => { e.stopPropagation(); onOpen(app.id) }}>
        Ouvrir
      </button>
    )
  }
  return (
    <button type="button" className={cls} onClick={(e) => { e.stopPropagation(); onGet(app.id) }}>
      Obtenir
    </button>
  )
}

function AppRow({ app, state, onGet, onOpen, onShow }) {
  return (
    <div className="as-row" role="button" tabIndex={0} onClick={() => onShow(app.id)}>
      <img className="as-row-icon" src={app.icon} alt="" />
      <span className="as-row-text">
        <span className="as-row-name">{app.name}</span>
        <span className="as-row-sub">{app.subtitle}</span>
      </span>
      <GetButton app={app} state={state} onGet={onGet} onOpen={onOpen} />
    </div>
  )
}

/* ---------- Fiche d'une app ---------- */

function AppDetail({ app, state, onGet, onOpen, onRemove }) {
  return (
    <div className="as-detail">
      <div className="as-detail-head">
        <img className="as-detail-icon" src={app.icon} alt="" />
        <div className="as-detail-title">
          <h2>{app.name}</h2>
          <p>{app.subtitle}</p>
          <GetButton app={app} state={state} onGet={onGet} onOpen={onOpen} big />
        </div>
      </div>

      <div className="as-detail-stats">
        <div><small>Catégorie</small><strong>{app.genre}</strong></div>
        <div><small>Âge</small><strong>12+</strong></div>
        <div><small>Éditeur</small><strong>After Story</strong></div>
      </div>

      {app.needsCode && (
        <div className="as-notice">
          <span aria-hidden="true">🔑</span>
          Application à accès restreint : un code d’accès vous sera demandé à l’ouverture.
        </div>
      )}

      <h3 className="as-section-title">Description</h3>
      <p className="as-detail-desc">{app.description}</p>

      {app.preinstalled ? (
        <p className="as-footnote">Application intégrée à After Phone.</p>
      ) : (
        state === 'installed' && (
          <button type="button" className="as-remove" onClick={() => onRemove(app.id)}>
            Supprimer l’app
          </button>
        )
      )}
    </div>
  )
}

/* ---------- Écran principal ---------- */

const todayLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

function AfterStore({ onOpenApp, onAuthorizeInstall }) {
  const [tab, setTab] = useState('today')
  const [installed, setInstalled] = useState(getInstalledApps)
  const [loading, setLoading] = useState([]) // ids en cours de téléchargement
  const [detail, setDetail] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [confirm, setConfirm] = useState(null) // id de l'app à supprimer
  const timers = useRef([])
  const pad = useMyPad()

  useEffect(() => onStoreChange(() => setInstalled(getInstalledApps())), [])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const stateOf = (app) => {
    if (loading.includes(app.id)) return 'loading'
    if (app.preinstalled || installed.includes(app.id)) return 'installed'
    return 'get'
  }

  const startDownload = (id) => {
    setLoading((list) => (list.includes(id) ? list : [...list, id]))
    const t = setTimeout(() => {
      installApp(id)
      setLoading((list) => list.filter((x) => x !== id))
    }, INSTALL_TIME)
    timers.current.push(t)
  }

  // Comme sur iOS : Face ID (géré par App.jsx) avant de télécharger
  const handleGet = (id) => {
    if (onAuthorizeInstall) onAuthorizeInstall(() => startDownload(id))
    else startDownload(id)
  }

  const handleOpen = (id) => onOpenApp?.(id)

  const showDetail = (id) => {
    setLeaving(false)
    setDetail(id)
  }

  const removeApp = () => {
    uninstallApp(confirm)
    setConfirm(null)
  }

  const rowProps = { onGet: handleGet, onOpen: handleOpen, onShow: showDetail }
  const listFor = (category) => CATALOG.filter((a) => a.category === category)
  const featured = appById('darkchat')
  const gameFeatured = appById('chauddevant')

  return (
    <div className="as-app">
      <div className="as-scroll" key={tab}>
        {tab === 'today' && (
          <>
            <p className="as-date">{todayLabel}</p>
            <h1 className="as-large-title">Aujourd’hui</h1>

            <div className="as-cards">
            {pad.offer && <PadCard onShow={() => showDetail(PAD)} />}
            <button type="button" className="as-card as-card-dark" onClick={() => showDetail(featured.id)}>
              <span className="as-card-kicker">Accès sur invitation</span>
              <span className="as-card-title">Parlez sans laisser de traces</span>
              <img className="as-card-art" src={featured.icon} alt="" />
              <span className="as-card-foot">
                <img src={featured.icon} alt="" />
                <span>
                  <strong>{featured.name}</strong>
                  <small>{featured.subtitle}</small>
                </span>
              </span>
            </button>

            <button type="button" className="as-card as-card-warm" onClick={() => showDetail(gameFeatured.id)}>
              <span className="as-card-kicker">Le jeu du moment</span>
              <span className="as-card-title">Livrez avant que ça refroidisse</span>
              <img className="as-card-art" src={gameFeatured.icon} alt="" />
              <span className="as-card-foot">
                <img src={gameFeatured.icon} alt="" />
                <span>
                  <strong>{gameFeatured.name}</strong>
                  <small>{gameFeatured.subtitle}</small>
                </span>
              </span>
            </button>
            </div>

            <h3 className="as-section-title">Toutes les nouveautés</h3>
            <div className="as-list">
              {CATALOG.filter((a) => !a.preinstalled).map((app) => (
                <AppRow key={app.id} app={app} state={stateOf(app)} {...rowProps} />
              ))}
            </div>
          </>
        )}

        {tab !== 'today' && (
          <>
            <h1 className="as-large-title">{tab === 'apps' ? 'Apps' : 'Jeux'}</h1>
            <div className="as-list">
              {listFor(tab).map((app) => (
                <AppRow key={app.id} app={app} state={stateOf(app)} {...rowProps} />
              ))}
            </div>
          </>
        )}
      </div>

      <nav className="as-tabbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`as-tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => { setTab(t.id); setDetail(null) }}
          >
            <TabIcon id={t.id} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {detail && (
        <div
          className={`as-page ${leaving ? 'is-leaving' : ''}`}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget && leaving) setDetail(null)
          }}
        >
          <div className="as-nav">
            <BackButton onClick={() => setLeaving(true)} />
          </div>
          <div className="as-page-scroll">
            {detail === PAD ? (
              pad.offer && <PadPage pad={pad} onAuthorize={onAuthorizeInstall} />
            ) : (
              <AppDetail
                app={appById(detail)}
                state={stateOf(appById(detail))}
                onGet={handleGet}
                onOpen={handleOpen}
                onRemove={setConfirm}
              />
            )}
          </div>
        </div>
      )}

      {confirm && (
        <div className="as-backdrop" onClick={() => setConfirm(null)}>
          <div className="as-alert" onClick={(e) => e.stopPropagation()}>
            <strong>Supprimer « {appById(confirm).name} » ?</strong>
            <p>L’app disparaîtra de l’écran d’accueil. Vous pourrez la réinstaller depuis l’After Store.</p>
            <div className="as-alert-buttons">
              <button type="button" onClick={() => setConfirm(null)}>Annuler</button>
              <button type="button" className="is-danger" onClick={removeApp}>Supprimer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AfterStore
