import { useCallback, useEffect, useRef, useState } from 'react'
import AppView from '../system/AppView'
import ControlCenter from '../system/ControlCenter'
import FaceId from '../system/FaceId'
import LockScreen from '../system/LockScreen'
import LoginScreen from '../system/LoginScreen'
import NotificationIcon from '../system/NotificationIcon'
import { HomeIcon, useIconPress } from '../system/HomeIcon'
import { DOCK, HOME_ORDER, PROTECTED_APPS, appInfo } from '../system/homeApps'
import { PAD_COLOR, isOtherPhone } from '../system/handset'
import { usePhoneSession } from '../system/usePhoneSession'
import {
  checkPasscode,
  clearNotifications,
  dismissNotification,
  getClockStyle,
  getNotifications,
  getTheme,
  hasPasscode,
  isSilent,
  onSystemChange,
  setSilent,
  setTheme,
} from '../system/systemService'
import { getInstalledApps, onStoreChange, uninstallApp } from '../apps/AfterStore/storeService'
import { getAccount, onBuckmeChange } from '../apps/Buckme/buckmeService'
import CallOverlay from '../apps/Phone/CallOverlay'
import { getWallpaperChoice, onSettingsChange } from '../apps/Settings/settingsService'
import { wallpaperById } from '../apps/Settings/wallpapers'
import PadStatusBar from './PadStatusBar'
import PadWelcome, { isPadReady } from './PadWelcome'
import PadWidgets from './PadWidgets'
import { usePadSize } from './usePadSize'
import '../App.css'
import './Pad.css'
import './PadApps.css'

/* =========================================
   AFTERPAD — la tablette du joueur, façon iPadOS
   -----------------------------------------
   Mêmes apps et mêmes données que l'AfterPhone (AppView, phoneStorage, temps réel).
   Ce qui change : la coquille (ce fichier et Pad.css) et la mise en page large des
   apps (PadApps.css, selon la largeur de leur fenêtre).
   panes : une ou deux apps ouvertes, côte à côte. Chacune : { id, phase, origin, light }.
   ========================================= */

const PAD_DOCK = [...DOCK, 'snapmatic', 'afterstore']
const MIN_SHARE = 0.34 // part la plus petite d'une app côte à côte

function useSystem() {
  const read = () => ({ theme: getTheme(), notifications: getNotifications(), clockStyle: getClockStyle(), silent: isSilent() })
  const [system, setSystem] = useState(read)
  useEffect(() => onSystemChange(() => setSystem(read())), [])
  return system
}

/* ---------- Les trois points en haut d'une app ---------- */

function PaneMenu({ split, open, onToggle, onSplit, onFull, onSwap, onClose }) {
  const choose = (run) => () => {
    onToggle(false)
    run()
  }
  return (
    <div className={`pad-dots ${open ? 'is-open' : ''}`}>
      <button type="button" className="pad-dots-button" onClick={() => onToggle(!open)} aria-label="Multitâche" aria-expanded={open}>
        <i /><i /><i />
      </button>
      {open && (
        <div className="pad-dots-menu">
          {split ? (
            <>
              <button type="button" onClick={choose(onFull)}><span className="pad-glyph is-full" />Plein écran</button>
              <button type="button" onClick={choose(onSwap)}><span className="pad-glyph is-swap" />Inverser</button>
            </>
          ) : (
            <button type="button" onClick={choose(onSplit)}><span className="pad-glyph is-split" />Côte à côte</button>
          )}
          <button type="button" onClick={choose(onClose)}><span className="pad-glyph is-close" />Fermer</button>
        </div>
      )}
    </div>
  )
}

// onLight(id, { light }) : l'app est sombre, la barre d'état passe en blanc
function PaneApp({ id, onLight, ...props }) {
  const setLight = useCallback((light) => onLight(id, { light }), [id, onLight])
  return <AppView id={id} onStatusBarLight={setLight} {...props} />
}

function Pad() {
  const { auth, connect } = usePhoneSession()
  const size = usePadSize()
  const { theme, notifications, clockStyle, silent } = useSystem()
  const screenRef = useRef(null)

  const [welcome, setWelcome] = useState(() => (!isOtherPhone && !isPadReady() ? 'hello' : null))
  const [locked, setLocked] = useState(() => isOtherPhone || isPadReady())
  const [unlocking, setUnlocking] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [inCall, setInCall] = useState(false)
  const pendingApp = useRef(null) // app à ouvrir après le déverrouillage

  const [wallpapers, setWallpapers] = useState(getWallpaperChoice)
  useEffect(() => onSettingsChange(() => setWallpapers(getWallpaperChoice())), [])
  // Accueil en largeur : le logo After Story tomberait derrière les icônes, on garde ses couleurs seules
  const wallpaperCss = (id, home = false) => {
    const url = `url("${wallpaperById(home && id === 'after-story' ? 'crepuscule' : id).url}")`
    return theme === 'dark' ? `linear-gradient(rgba(0,0,0,.3), rgba(0,0,0,.3)), ${url}` : url
  }

  const [buckmeOpen, setBuckmeOpen] = useState(() => getAccount().unlocked)
  useEffect(() => onBuckmeChange((account) => setBuckmeOpen(Boolean(account?.unlocked))), [])
  const [installed, setInstalled] = useState(getInstalledApps)
  useEffect(() => onStoreChange(() => setInstalled(getInstalledApps())), [])
  const isShown = (id) => id !== 'buckme' || buckmeOpen

  /* ---------- Face ID ---------- */
  const [faceId, setFaceId] = useState(null) // { label }
  const faceIdRun = useRef(null)
  const withFaceId = useCallback((label, run) => {
    faceIdRun.current = run
    setFaceId({ label })
  }, [])
  const faceIdDone = useCallback(() => {
    const run = faceIdRun.current
    faceIdRun.current = null
    setFaceId(null)
    run?.()
  }, [])
  const authorizeInstall = useCallback((run) => withFaceId('Installer', run), [withFaceId])

  /* ---------- Apps ouvertes ---------- */
  const [panes, setPanes] = useState([])
  const [share, setShare] = useState(0.5) // place de l'app de gauche
  const [menu, setMenu] = useState(null) // app dont le menu ••• est ouvert
  const [picking, setPicking] = useState(false) // choix de la deuxième app
  const split = panes.length === 2 && size.landscape
  const closing = panes.length > 0 && panes.every((p) => p.phase === 'closing')
  const showing = panes.length > 0 && !closing

  const changePane = useCallback((id, change) => setPanes((list) => list.map((p) => (p.id === id ? { ...p, ...change } : p))), [])

  // from : app d'où vient la demande (elle est remplacée) ; beside : à côté de celle qui est ouverte
  const launch = useCallback((id, { origin = null, from = null, beside = false } = {}) => {
    clearNotifications(id)
    setPicking(false)
    setMenu(null)
    const pane = { id, origin, phase: beside ? 'beside' : 'opening', light: false }
    setPanes((list) => {
      const live = list.filter((p) => p.phase !== 'closing')
      if (live.some((p) => p.id === id)) return live
      if (beside && live.length === 1) return [live[0], pane]
      if (from && live.length === 2) return live.map((p) => (p.id === from ? pane : p))
      return [pane]
    })
  }, [])
  const requestOpen = useCallback(
    (id, options) => {
      if (PROTECTED_APPS.has(id)) withFaceId('Face ID', () => launch(id, options))
      else launch(id, options)
    },
    [launch, withFaceId],
  )

  // Retour à l'accueil (toutes les apps), ou fermeture d'une seule des deux
  const goHome = () => {
    setPicking(false)
    setMenu(null)
    setPanes((list) => list.map((p) => ({ ...p, phase: 'closing' })))
  }
  const closePane = (id) => {
    if (split) setPanes((list) => list.filter((p) => p.id !== id))
    else goHome()
  }
  const paneAnimated = (event, pane) => {
    if (event.target !== event.currentTarget) return
    if (pane.phase === 'closing') setPanes((list) => list.filter((p) => p.phase !== 'closing'))
    else changePane(pane.id, { phase: 'open' })
  }

  // Écran debout : pas la place pour deux apps, on garde la première
  useEffect(() => {
    if (!size.landscape) {
      setPicking(false)
      setPanes((list) => (list.length > 1 ? list.slice(0, 1) : list))
    }
  }, [size.landscape])

  const originFrom = (event) => {
    const screen = screenRef.current.getBoundingClientRect()
    const icon = (event.currentTarget.querySelector('img') || event.currentTarget).getBoundingClientRect()
    return {
      '--app-origin-x': `${(icon.left + icon.width / 2 - screen.left) / size.scale}px`,
      '--app-origin-y': `${(icon.top + icon.height / 2 - screen.top) / size.scale}px`,
      '--app-scale': icon.width / screen.width,
    }
  }

  // Barre entre les deux apps : on la glisse pour changer la place de chacune
  const [resizing, setResizing] = useState(false)
  const dragShare = (event) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const screen = screenRef.current.getBoundingClientRect()
    setShare(Math.min(1 - MIN_SHARE, Math.max(MIN_SHARE, (event.clientX - screen.left) / screen.width)))
  }
  const endShare = () => {
    setResizing(false)
    setShare((s) => [MIN_SHARE, 0.5, 1 - MIN_SHARE].reduce((best, stop) => (Math.abs(stop - s) < Math.abs(best - s) ? stop : best)))
  }

  /* ---------- Verrouillage ---------- */
  const finishUnlock = useCallback(() => {
    setShowCode(false)
    setUnlocking(true)
    setTimeout(() => {
      setLocked(false)
      setUnlocking(false)
      const target = pendingApp.current
      pendingApp.current = null
      if (target) requestOpen(target)
    }, 420)
  }, [requestOpen])
  const requestUnlock = () => {
    if (unlocking) return
    if (hasPasscode()) setShowCode(true)
    else finishUnlock()
  }
  const lock = () => {
    setLocked(true)
    setShowCode(false)
    setPanes([])
    setPicking(false)
    setMenu(null)
    setControl(null)
    setEditMode(false)
    setFaceId(null)
    faceIdRun.current = null
    pendingApp.current = null
  }

  /* ---------- Bannière ---------- */
  const [banner, setBanner] = useState(null)
  const lastNotif = useRef(notifications[0]?.id)
  const openIds = panes.map((p) => p.id).join()
  useEffect(() => {
    const newest = notifications[0]
    if (!newest || newest.id === lastNotif.current) return
    lastNotif.current = newest.id
    if (locked) return
    if (openIds.split(',').includes(newest.app)) dismissNotification(newest.id)
    else setBanner(newest)
  }, [notifications, locked, openIds])
  useEffect(() => {
    if (!banner) return undefined
    const t = setTimeout(() => setBanner(null), 3800)
    return () => clearTimeout(t)
  }, [banner])

  /* ---------- Centre de contrôle ---------- */
  const [control, setControl] = useState(null) // null | 'open' | 'closing'
  const [brightness, setBrightness] = useState(1)
  const [volume, setVolume] = useState(0.6)
  useEffect(() => {
    if (control !== 'closing') return undefined
    const t = setTimeout(() => setControl(null), 260)
    return () => clearTimeout(t)
  }, [control])

  /* ---------- Accueil ---------- */
  const [editMode, setEditMode] = useState(false)
  const [removeAsk, setRemoveAsk] = useState(null)
  const press = useIconPress({
    editMode,
    onEdit: () => setEditMode(true),
    onOpen: (id, event) => requestOpen(id, { origin: originFrom(event) }),
  })
  const stopEdit = (event) => {
    if (editMode && event.target === event.currentTarget) setEditMode(false)
  }

  const handleHomeBar = () => {
    if (control) setControl('closing')
    else if (locked) {
      if (!showCode) requestUnlock()
    } else if (picking) setPicking(false)
    else if (editMode) setEditMode(false)
    else goHome()
  }

  const behind = showing || locked
  // Texte sombre de la barre d'état, de chaque côté, au-dessus d'une app claire
  const overApp = showing && !locked && !inCall && !control
  const darkAt = (pane) => Boolean(overApp && pane && !pane.light)
  const homeApps = HOME_ORDER.filter(isShown)

  return (
    <main className="pad-page">
      <div className="pad-box" style={{ width: (size.w + 32) * size.scale, height: (size.h + 32) * size.scale }}>
        <div
          className={`phone pad is-${PAD_COLOR} ${size.landscape ? 'is-landscape' : 'is-portrait'}`}
          data-theme={theme}
          data-lock={wallpapers.lock}
          style={{ width: size.w + 32, height: size.h + 32, transform: `scale(${size.scale})` }}
        >
          <div className="pad-frame">
            <span className="pad-camera" aria-hidden="true" />
            <div
              className="phone-screen pad-screen"
              ref={screenRef}
              style={{ backgroundImage: wallpaperCss(wallpapers.home, true) }}
            >
              <PadStatusBar
                darkLeft={darkAt(panes[0]) || welcome === 'sync'}
                darkRight={darkAt(panes.at(-1)) || welcome === 'sync'}
                hideTime={locked && !showCode && !unlocking}
                onOpenControl={() => setControl((c) => (c === 'open' ? 'closing' : 'open'))}
              />

              <div
                className={`home-screen pad-home ${behind ? 'home-screen-behind' : ''} ${locked && !unlocking ? 'home-screen-locked' : ''}`}
                aria-hidden={behind ? true : undefined}
                inert={behind}
                onClick={stopEdit}
              >
                {editMode && (
                  <button type="button" className="home-done" onClick={() => setEditMode(false)}>
                    OK
                  </button>
                )}
                <div className="pad-home-scroll" onClick={stopEdit}>
                  <PadWidgets buckme={buckmeOpen} onOpen={(id) => !editMode && requestOpen(id)} />
                  <div className="app-grid" onClick={stopEdit}>
                    {homeApps.map((id) => <HomeIcon key={id} id={id} press={press(id)} editMode={editMode} />)}
                    {installed.map((id) => (
                      <HomeIcon key={id} id={id} press={press(id)} editMode={editMode} onRemove={() => setRemoveAsk(id)} />
                    ))}
                  </div>
                </div>
                <div className="dock pad-dock">
                  {PAD_DOCK.filter(isShown).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`dock-icon dock-image-icon ${editMode ? 'is-jiggling' : ''}`}
                      aria-label={`Ouvrir ${appInfo(id).name}`}
                      {...press(id)}
                    >
                      <img src={appInfo(id).icon} alt="" draggable="false" />
                    </button>
                  ))}
                </div>
              </div>

              {!locked &&
                panes.map((pane, index) => (
                  <div
                    key={pane.id}
                    className={`app-window pad-pane app-window-${pane.phase} ${split ? 'is-split' : ''} ${resizing ? 'is-resizing' : ''}`}
                    style={{
                      ...pane.origin,
                      left: split && index === 1 ? `calc(${share * 100}% + 4px)` : 0,
                      width: split ? `calc(${(index ? 1 - share : share) * 100}% - 4px)` : '100%',
                    }}
                    onAnimationEnd={(event) => paneAnimated(event, pane)}
                  >
                    <PaneApp
                      id={pane.id}
                      onHome={() => closePane(pane.id)}
                      onLaunch={(id) => launch(id, { from: pane.id })}
                      onOpenApp={(id) => requestOpen(id, { from: pane.id })}
                      onAuthorizeInstall={authorizeInstall}
                      onLight={changePane}
                    />
                    {size.landscape && (
                      <PaneMenu
                        split={split}
                        open={menu === pane.id}
                        onToggle={(open) => setMenu(open ? pane.id : null)}
                        onSplit={() => setPicking(true)}
                        onFull={() => setPanes([pane])}
                        onSwap={() => {
                          setShare((s) => 1 - s)
                          setPanes((list) => [...list].reverse())
                        }}
                        onClose={() => closePane(pane.id)}
                      />
                    )}
                  </div>
                ))}

              {split && !locked && (
                <div
                  className="pad-divider"
                  style={{ left: `${share * 100}%` }}
                  role="separator"
                  aria-label="Changer la place des deux apps"
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId)
                    setResizing(true)
                  }}
                  onPointerMove={dragShare}
                  onPointerUp={endShare}
                  onPointerCancel={endShare}
                >
                  <i />
                </div>
              )}

              {picking && !locked && (
                <div className="pad-picker" onClick={() => setPicking(false)}>
                  <div className="pad-picker-card" onClick={(event) => event.stopPropagation()}>
                    <strong>Choisis une deuxième app</strong>
                    <div className="app-grid">
                      {[...homeApps, ...installed]
                        .filter((id) => appInfo(id) && !appInfo(id).disabled && !panes.some((p) => p.id === id))
                        .map((id) => (
                          <HomeIcon key={id} id={id} press={{ onClick: () => requestOpen(id, { beside: true }) }} />
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {locked && (
                <LockScreen
                  wallpaper={wallpaperCss(wallpapers.lock)}
                  leaving={unlocking}
                  showCode={showCode}
                  notifications={notifications}
                  appInfo={appInfo}
                  clockStyle={clockStyle}
                  onDismiss={dismissNotification}
                  onClearAll={() => clearNotifications()}
                  onOpenNotification={(item) => {
                    dismissNotification(item.id)
                    pendingApp.current = appInfo(item.app) && !appInfo(item.app).disabled ? item.app : null
                    requestUnlock()
                  }}
                  checkCode={checkPasscode}
                  onCodeOk={finishUnlock}
                  onCodeCancel={() => {
                    setShowCode(false)
                    pendingApp.current = null
                  }}
                />
              )}

              {auth === 'in' && <CallOverlay onActiveChange={setInCall} />}
              {auth !== 'in' && <LoginScreen status={auth} onRetry={connect} />}
              {welcome && auth === 'in' && <PadWelcome step={welcome} onStep={setWelcome} onDone={() => setWelcome(null)} />}

              {banner && !locked && (
                <button
                  type="button"
                  key={banner.id}
                  className="notif-banner"
                  onClick={() => {
                    setBanner(null)
                    dismissNotification(banner.id)
                    if (appInfo(banner.app) && !appInfo(banner.app).disabled) requestOpen(banner.app)
                  }}
                >
                  <NotificationIcon item={banner} app={appInfo(banner.app)} />
                  <span className="notif-banner-text">
                    <strong>{banner.title}</strong>
                    <span>{banner.body}</span>
                  </span>
                  <small>maintenant</small>
                </button>
              )}

              {removeAsk && (
                <div className="sys-alert-layer" onClick={() => setRemoveAsk(null)}>
                  <div className="sys-alert" onClick={(event) => event.stopPropagation()}>
                    <strong>Supprimer « {appInfo(removeAsk)?.name} » ?</strong>
                    <p>L’app disparaîtra aussi de ton AfterPhone. Tu pourras la réinstaller depuis l’After Store.</p>
                    <button
                      type="button"
                      className="is-danger"
                      onClick={() => {
                        uninstallApp(removeAsk)
                        clearNotifications(removeAsk)
                        setRemoveAsk(null)
                      }}
                    >
                      Supprimer l’app
                    </button>
                    <button type="button" onClick={() => setRemoveAsk(null)}>
                      Annuler
                    </button>
                  </div>
                </div>
              )}

              {control && (
                <ControlCenter
                  closing={control === 'closing'}
                  onClose={() => setControl('closing')}
                  theme={theme}
                  onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  silent={silent}
                  onToggleSilent={() => setSilent(!silent)}
                  brightness={brightness}
                  onBrightness={setBrightness}
                  volume={volume}
                  onVolume={setVolume}
                />
              )}

              {faceId && <FaceId key={faceId.label} label={faceId.label} onDone={faceIdDone} />}

              <div className={`screen-bottom ${overApp && !panes[0].light ? 'screen-bottom-dark' : ''}`}>
                <button type="button" className="home-indicator-button" onClick={handleHomeBar} aria-label={locked ? 'Déverrouiller' : 'Revenir à l’écran d’accueil'}>
                  <span className="home-indicator" />
                </button>
              </div>
              <div className="brightness-veil" style={{ opacity: (1 - brightness) * 0.7 }} />
            </div>
          </div>
          <button
            type="button"
            className="pad-power"
            aria-label="Verrouiller ou déverrouiller l’AfterPad"
            onClick={() => {
              if (welcome) return
              if (locked) requestUnlock()
              else lock()
            }}
          />
        </div>
      </div>
    </main>
  )
}

export default Pad
