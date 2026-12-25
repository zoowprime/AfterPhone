import { useCallback, useEffect, useRef, useState } from 'react'
import Buckme from './apps/Buckme/Buckme'
import Phone from './apps/Phone/Phone'
import Messages from './apps/Messages/Messages'
import Settings from './apps/Settings/Settings'
import Snapmatic from './apps/Snapmatic/Snapmatic'
import AfterStore from './apps/AfterStore/AfterStore'
import InstalledApp from './apps/AfterStore/InstalledApp'
import { appById } from './apps/AfterStore/storeCatalog'
import { getInstalledApps, isInstalled, onStoreChange, uninstallApp } from './apps/AfterStore/storeService'
import afterStoreIcon from './apps/afterstore.png'
import { getWallpaperChoice, onSettingsChange } from './apps/Settings/settingsService'
import { wallpaperById } from './apps/Settings/wallpapers'
import buckmeAppIcon from './apps/buckme.png'
import telephoneIcon from './apps/telephone.png'
import messageIcon from './apps/message.png'
import galerieIcon from './apps/galerie.png'
import mailIcon from './apps/mail.png'
import reglagesIcon from './apps/reglages.png'
import snapmaticIcon from './apps/snapmatic.png'
import StatusBar from './system/StatusBar'
import LockScreen from './system/LockScreen'
import NotificationIcon from './system/NotificationIcon'
import ControlCenter from './system/ControlCenter'
import FaceId from './system/FaceId'
import Onboarding from './system/Onboarding'
import LoginScreen from './system/LoginScreen'
import { checkSession, getProfile, onAuthChange } from './system/api'
import { onLive, startLive, stopLive } from './system/live'
import { getAccount, loadBuckme, onBuckmeChange, startBuckmeSync, stopBuckmeSync } from './apps/Buckme/buckmeService'
import { loadPro } from './apps/BuckmePro/buckmeProService'
import CallOverlay from './apps/Phone/CallOverlay'
import { hasPendingSpot, onShareSpot, openChatWith } from './apps/Messages/messagesService'
import {
  checkPasscode,
  clearNotifications,
  dismissNotification,
  finishSetup,
  getClockStyle,
  getNotifications,
  getTheme,
  hasPasscode,
  isSetupDone,
  isSilent,
  notify,
  onSystemChange,
  setSilent,
  setTheme,
} from './system/systemService'
import './App.css'
import { phoneStorage } from './system/phoneStorage'

// Apps de base (non supprimables) : nom + icône, pour l'accueil et les notifications
const BASE_APPS = {
  phone: { name: 'Téléphone', icon: telephoneIcon },
  messages: { name: 'Messages', icon: messageIcon },
  buckme: { name: 'Buckme', icon: buckmeAppIcon },
  photos: { name: 'Photos', icon: galerieIcon, disabled: true },
  sante: { name: 'Santé', icon: appById('sante').icon },
  mail: { name: 'Mail', icon: mailIcon, disabled: true },
  snapmatic: { name: 'Snapmatic', icon: snapmaticIcon },
  settings: { name: 'Réglages', icon: reglagesIcon },
  afterstore: { name: 'After Store', icon: afterStoreIcon },
}
const HOME_ORDER = ['phone', 'messages', 'buckme', 'photos', 'sante', 'mail', 'snapmatic', 'settings', 'afterstore']
const DOCK = ['phone', 'messages', 'buckme', 'settings']

// Apps qui demandent Face ID avant de s'ouvrir
const PROTECTED_APPS = new Set(['buckme', 'buckmepro', 'darkchat'])

const appInfo = (id) => BASE_APPS[id] || appById(id) || null

// Icônes des petites bulles de l'île (mode silencieux / volume)
const ISLAND_ICONS = {
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0',
  bellOff: 'M6 16V11a6 6 0 0 1 9.5-4.9M18 10.5V16l1.5 2h-15M10 20.5a2.2 2.2 0 0 0 4 0M3.5 3.5l17 17',
}

function App() {
  /* ---------- Connexion Discord (serveur AfterBot) ---------- */
  // 'loading' | 'offline' | 'out' | 'in'
  const [auth, setAuth] = useState('loading')
  const check = useCallback(() => {
    checkSession().then(setAuth).catch(() => setAuth('offline'))
  }, [])
  const connect = useCallback(() => {
    setAuth('loading')
    check()
  }, [check])
  useEffect(() => {
    check()
    return onAuthChange((profile) => setAuth(profile ? 'in' : 'out'))
  }, [check])
  // Sur mobile, la connexion Discord passe souvent par l'app Discord puis
  // revient sur une page déjà ouverte (restaurée sans rechargement) : tant
  // qu'on n'est pas connecté, on revérifie au retour sur la page et toutes
  // les 3 secondes, pour entrer dès que le cookie de session est là.
  useEffect(() => {
    if (auth !== 'out' && auth !== 'offline') return undefined
    const recheck = () => {
      if (document.visibilityState === 'visible') check()
    }
    const timer = setInterval(recheck, 3000)
    window.addEventListener('pageshow', recheck)
    window.addEventListener('focus', recheck)
    document.addEventListener('visibilitychange', recheck)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pageshow', recheck)
      window.removeEventListener('focus', recheck)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [auth, check])
  // Une fois connecté : liaison en direct avec le serveur (messages, appels,
  // AirDrop, Snapmatic) et Buckme à jour tout seul (virements reçus)
  useEffect(() => {
    if (auth !== 'in') return undefined
    startBuckmeSync()
    startLive()
    const offBank = onLive('bank', () => {
      loadBuckme().catch(() => {})
      loadPro().catch(() => {})
    })
    // Buck Me Imperial : messages du banquier, contrats, cartes, demandes
    const offImperial = onLive('imperialNotice', (data) => {
      if (!isInstalled('buckmeimperial') || !data?.title) return
      notify({ app: 'buckmeimperial', title: data.title, body: data.body || '' })
    })
    // Vitrine : commande prête ou refusée, commande reçue par mon entreprise
    const offVitrine = onLive('vitrine', (data) => {
      if (!isInstalled('vitrine') || !data?.title) return
      notify({ app: 'vitrine', title: data.title, body: data.body || '' })
    })
    // Rydeme : mon chauffeur arrive, course à payer ; nouvelle course pour les chauffeurs
    const offTaxi = onLive('taxi', (data) => {
      if (!isInstalled('rydeme') || !data?.title) return
      notify({ app: 'rydeme', title: data.title, body: data.body || '' })
    })
    return () => {
      offTaxi()
      offVitrine()
      offBank()
      offImperial()
      stopLive()
      stopBuckmeSync()
    }
  }, [auth])

  /* ---------- Système : thème, premier lancement, verrouillage ---------- */
  const [theme, setThemeState] = useState(getTheme)
  const [setupDone, setSetupDone] = useState(isSetupDone)
  const [locked, setLocked] = useState(isSetupDone)
  const [unlocking, setUnlocking] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [notifications, setNotifications] = useState(getNotifications)
  const [clockStyle, setClockStyleState] = useState(getClockStyle)
  const [silent, setSilentState] = useState(isSilent)
  // App à ouvrir juste après le déverrouillage (notification touchée)
  const pendingApp = useRef(null)

  useEffect(
    () =>
      onSystemChange(() => {
        setThemeState(getTheme())
        setNotifications(getNotifications())
        setClockStyleState(getClockStyle())
        setSilentState(isSilent())
      }),
    [],
  )

  const [activeApp, setActiveApp] = useState(null)
  // 'opening' | 'open' | 'closing' : phase de l'animation façon iOS
  const [appPhase, setAppPhase] = useState(null)
  // Position de l'icône touchée : l'app s'agrandit depuis elle et s'y réduit
  const [appOrigin, setAppOrigin] = useState(null)
  const screenRef = useRef(null)
  // Une app sombre (ex. écran d'appel) peut demander une barre d'état blanche
  const [appStatusLight, setAppStatusLight] = useState(false)
  const handleStatusBarLight = useCallback((light) => setAppStatusLight(light), [])
  // Écran d'appel affiché (par-dessus tout) : barre d'état en blanc
  const [inCall, setInCall] = useState(false)
  const darkChrome = activeApp && appPhase !== 'closing' && !appStatusLight && !locked && !inCall

  // Fonds d'écran choisis dans Réglages (verrouillé / accueil)
  const [wallpapers, setWallpapers] = useState(getWallpaperChoice)
  useEffect(() => onSettingsChange(() => setWallpapers(getWallpaperChoice())), [])
  // En mode sombre, le fond est un peu assombri (comme sur iOS)
  const wallpaperCss = (id) => {
    const url = `url("${wallpaperById(id).url}")`
    return theme === 'dark' ? `linear-gradient(rgba(0,0,0,.3), rgba(0,0,0,.3)), ${url}` : url
  }

  // Apps installées depuis l'After Store (affichées après les apps de base)
  /* ---------- Buckme : absent tant qu'un banquier n'a pas ouvert le compte ----------
     La première fois que le joueur voit son écran d'accueil après l'ouverture,
     l'icône apparaît avec une animation (une seule fois, retenu dans ce navigateur). */
  const [buckmeOpen, setBuckmeOpen] = useState(() => getAccount().unlocked)
  useEffect(() => onBuckmeChange((account) => setBuckmeOpen(Boolean(account?.unlocked))), [])
  const [buckmeReveal, setBuckmeReveal] = useState(false)
  const isHiddenApp = (id) => id === 'buckme' && !buckmeOpen

  const [installedApps, setInstalledApps] = useState(getInstalledApps)
  useEffect(() => onStoreChange(() => setInstalledApps(getInstalledApps())), [])
  const storeApp = activeApp ? appById(activeApp) : null

  /* ---------- Face ID ---------- */
  const [faceId, setFaceId] = useState(null) // { label }
  const faceIdRun = useRef(null) // ce qu'on fait une fois reconnu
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

  /* ---------- Ouverture / fermeture des apps ---------- */
  const launch = useCallback((appName, origin) => {
    setAppOrigin(origin)
    setActiveApp(appName)
    setAppPhase('opening')
    clearNotifications(appName)
  }, [])

  const requestOpen = useCallback(
    (appName, origin = null) => {
      if (PROTECTED_APPS.has(appName)) withFaceId('Face ID', () => launch(appName, origin))
      else launch(appName, origin)
    },
    [launch, withFaceId],
  )

  // Bouton « Ouvrir » dans l'After Store : on passe directement à l'app
  const openFromStore = useCallback((appName) => requestOpen(appName, null), [requestOpen])

  // Installer depuis l'After Store : Face ID d'abord
  const authorizeInstall = useCallback((run) => withFaceId('Installer', run), [withFaceId])

  const originFrom = (event) => {
    const screen = screenRef.current?.getBoundingClientRect()
    const icon = (
      event.currentTarget.querySelector('img') || event.currentTarget
    ).getBoundingClientRect()
    if (!screen) return null
    return {
      x: icon.left + icon.width / 2 - screen.left,
      y: icon.top + icon.height / 2 - screen.top,
      scale: icon.width / screen.width,
    }
  }

  const goHome = () => {
    if (!activeApp || appPhase === 'closing') return
    setAppPhase('closing')
  }

  const handleAppAnimationEnd = (event) => {
    if (event.target !== event.currentTarget) return
    if (appPhase === 'opening') setAppPhase('open')
    if (appPhase === 'closing') {
      setActiveApp(null)
      setAppPhase(null)
    }
  }

  const appWindowStyle = appOrigin
    ? {
        '--app-origin-x': `${appOrigin.x}px`,
        '--app-origin-y': `${appOrigin.y}px`,
        '--app-scale': appOrigin.scale,
      }
    : undefined

  /* ---------- Verrouillage ---------- */
  const finishUnlock = useCallback(() => {
    setShowCode(false)
    setUnlocking(true)
    setTimeout(() => {
      setLocked(false)
      setUnlocking(false)
      const target = pendingApp.current
      pendingApp.current = null
      if (target) requestOpen(target, null)
    }, 420)
  }, [requestOpen])

  const requestUnlock = () => {
    if (unlocking) return
    if (hasPasscode()) setShowCode(true)
    else finishUnlock()
  }

  const lockPhone = () => {
    setLocked(true)
    setShowCode(false)
    setActiveApp(null)
    setAppPhase(null)
    setAppStatusLight(false)
    setControl(null)
    setEditMode(false)
    setFaceId(null)
    faceIdRun.current = null
    pendingApp.current = null
  }

  const openNotification = (item) => {
    dismissNotification(item.id)
    pendingApp.current = appInfo(item.app) && !appInfo(item.app).disabled ? item.app : null
    requestUnlock()
  }

  /* ---------- Point GPS à envoyer, choisi sur la carte du panel ----------
     Messages s'ouvre (après le code du téléphone s'il est verrouillé) et demande à qui. */
  const openShare = () => {
    if (!setupDone || !hasPendingSpot()) return
    if (locked) {
      pendingApp.current = 'messages'
      requestUnlock()
    } else if (activeApp !== 'messages' || appPhase === 'closing') requestOpen('messages', null)
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(openShare, []) // téléphone ouvert pour ça : le point attend déjà
  useEffect(() => onShareSpot(openShare))

  /* ---------- Bannière quand une notification arrive téléphone déverrouillé ---------- */
  const [banner, setBanner] = useState(null)
  const lastNotif = useRef(notifications[0]?.id)
  useEffect(() => {
    const newest = notifications[0]
    if (!newest || newest.id === lastNotif.current) return undefined
    lastNotif.current = newest.id
    if (locked) return undefined
    // Déjà dans l'app concernée : pas besoin de la garder
    if (newest.app === activeApp) {
      dismissNotification(newest.id)
      return undefined
    }
    setBanner(newest)
    return undefined
  }, [notifications, locked, activeApp])
  useEffect(() => {
    if (!banner) return undefined
    const t = setTimeout(() => setBanner(null), 3800)
    return () => clearTimeout(t)
  }, [banner])

  /* ---------- Centre de contrôle ---------- */
  const [control, setControl] = useState(null) // null | 'open' | 'closing'
  const [brightness, setBrightness] = useState(1)
  const [volume, setVolume] = useState(0.6)
  const openControl = () => setControl((c) => (c === 'open' ? 'closing' : 'open'))
  const closeControl = () => setControl((c) => (c ? 'closing' : c))
  useEffect(() => {
    if (control !== 'closing') return undefined
    const t = setTimeout(() => setControl(null), 260)
    return () => clearTimeout(t)
  }, [control])

  /* ---------- Boutons sur le côté : volume et silencieux ---------- */
  const [island, setIsland] = useState(null)
  const [volumeHud, setVolumeHud] = useState(null)
  const islandTimer = useRef(null)
  const hudTimer = useRef(null)

  const toggleSilent = () => {
    const next = !silent
    setSilent(next)
    clearTimeout(islandTimer.current)
    setIsland({
      key: Date.now(),
      icon: next ? ISLAND_ICONS.bellOff : ISLAND_ICONS.bell,
      text: next ? 'Silencieux' : 'Sonnerie',
      alert: next,
    })
    islandTimer.current = setTimeout(() => setIsland(null), 1600)
  }

  const changeVolume = (step) => {
    const next = Math.min(1, Math.max(0, Math.round((volume + step) * 16) / 16))
    setVolume(next)
    clearTimeout(hudTimer.current)
    setVolumeHud(next)
    hudTimer.current = setTimeout(() => setVolumeHud(null), 1300)
  }

  /* ---------- Écran d'accueil : appui long = supprimer des apps ---------- */
  const [editMode, setEditMode] = useState(false)
  const [removeAsk, setRemoveAsk] = useState(null) // id de l'app à supprimer
  const holdTimer = useRef(null)
  const longPressed = useRef(false)

  const iconPressProps = (id) => ({
    onPointerDown: () => {
      longPressed.current = false
      clearTimeout(holdTimer.current)
      holdTimer.current = setTimeout(() => {
        longPressed.current = true
        setEditMode(true)
      }, 550)
    },
    onPointerUp: () => clearTimeout(holdTimer.current),
    onPointerLeave: () => clearTimeout(holdTimer.current),
    onContextMenu: (event) => event.preventDefault(),
    onClick: (event) => {
      if (longPressed.current || editMode) {
        longPressed.current = false
        return
      }
      requestOpen(id, originFrom(event))
    },
  })

  const confirmRemove = () => {
    uninstallApp(removeAsk)
    clearNotifications(removeAsk)
    setRemoveAsk(null)
  }

  /* ---------- Barre du bas ---------- */
  const handleHomeBar = () => {
    if (control) return closeControl()
    if (locked) return showCode ? undefined : requestUnlock()
    if (editMode) return setEditMode(false)
    goHome()
  }

  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')

  const homeBehind = (activeApp && appPhase !== 'closing') || locked

  // Accueil visible + compte Buckme ouvert + animation jamais jouée => on la joue
  const homeVisible = setupDone && !homeBehind && !unlocking
  useEffect(() => {
    if (!buckmeOpen || !homeVisible) return undefined
    const key = `afterphone.buckme.revealed.${getProfile()?.discordId || 'anon'}`
    try {
      if (phoneStorage.getItem(key)) return undefined
    } catch {
      return undefined
    }
    // Retenue seulement une fois l'animation vue en entier (sinon elle rejouera)
    const start = setTimeout(() => setBuckmeReveal(true), 350)
    const end = setTimeout(() => {
      setBuckmeReveal(false)
      try {
        phoneStorage.setItem(key, '1')
      } catch {
        // stockage indisponible : l'animation pourra rejouer
      }
    }, 2600)
    return () => {
      clearTimeout(start)
      clearTimeout(end)
      setBuckmeReveal(false)
    }
  }, [buckmeOpen, homeVisible])

  const renderIcon = (id, removable) => {
    const app = appInfo(id)
    if (!app) return null
    return (
      <div
        key={id}
        className={`app-slot ${editMode ? 'is-jiggling' : ''} ${removable ? 'app-icon-new' : ''} ${
          id === 'buckme' && buckmeReveal ? 'app-icon-reveal' : ''
        }`}
      >
        <button
          type="button"
          className={`app-icon app-launcher ${app.disabled ? 'is-disabled' : ''}`}
          aria-label={`Ouvrir ${app.name}`}
          {...(app.disabled
            ? {
                onPointerDown: iconPressProps(id).onPointerDown,
                onPointerUp: iconPressProps(id).onPointerUp,
                onPointerLeave: iconPressProps(id).onPointerLeave,
                onContextMenu: (e) => e.preventDefault(),
              }
            : iconPressProps(id))}
        >
          <img className="app-icon-image" src={app.icon} alt="" draggable="false" />
          <span>{app.shortName || app.name}</span>
        </button>
        {editMode && removable && (
          <button
            type="button"
            className="app-remove-badge"
            onClick={() => setRemoveAsk(id)}
            aria-label={`Supprimer ${app.name}`}
          >
            <span />
          </button>
        )}
      </div>
    )
  }

  return (
    <main className="phone-page">
      <div className="phone" data-theme={theme}>
        <div className="phone-frame">
          <div
            className="phone-screen"
            ref={screenRef}
            style={{ backgroundImage: wallpaperCss(wallpapers.home) }}
          >
            <StatusBar
              dark={darkChrome || (!setupDone && theme === 'light')}
              hideTime={locked && !showCode && !unlocking}
              onOpenControl={openControl}
              controlOpen={control === 'open'}
              island={island}
            />

            {/* Écran d'accueil (toujours présent, sous l'écran verrouillé) */}
            <div
              className={`home-screen ${homeBehind ? 'home-screen-behind' : ''} ${
                locked && !unlocking ? 'home-screen-locked' : ''
              } ${editMode ? 'is-editing' : ''}`}
              aria-hidden={homeBehind ? true : undefined}
              onClick={(event) => {
                if (editMode && event.target === event.currentTarget) setEditMode(false)
              }}
            >
              {editMode && (
                <button type="button" className="home-done" onClick={() => setEditMode(false)}>
                  OK
                </button>
              )}

              <div
                className="app-grid"
                onClick={(event) => {
                  if (editMode && event.target === event.currentTarget) setEditMode(false)
                }}
              >
                {HOME_ORDER.filter((id) => !isHiddenApp(id)).map((id) => renderIcon(id, false))}
                {/* Apps installées depuis l'After Store : supprimables */}
                {installedApps.map((id) => renderIcon(id, true))}
              </div>

              <div className="dock">
                {DOCK.filter((id) => !isHiddenApp(id)).map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`dock-icon dock-image-icon ${editMode ? 'is-jiggling' : ''} ${
                      id === 'buckme' && buckmeReveal ? 'app-icon-reveal' : ''
                    }`}
                    aria-label={`Ouvrir ${appInfo(id).name}`}
                    {...iconPressProps(id)}
                  >
                    <img src={appInfo(id).icon} alt="" draggable="false" />
                  </button>
                ))}
              </div>
            </div>

            {activeApp && !locked && (
              <div
                key={activeApp}
                className={`app-window app-window-${appPhase}`}
                style={appWindowStyle}
                onAnimationEnd={handleAppAnimationEnd}
              >
                {activeApp === 'buckme' && <Buckme onBack={goHome} />}
                {activeApp === 'phone' && (
                  <Phone
                    onMessage={(number) => {
                      openChatWith(number)
                      launch('messages', null)
                    }}
                  />
                )}
                {activeApp === 'messages' && <Messages />}
                {activeApp === 'settings' && <Settings />}
                {activeApp === 'snapmatic' && (
                  <Snapmatic onStatusBarLight={handleStatusBarLight} />
                )}
                {activeApp === 'afterstore' && (
                  <AfterStore onOpenApp={openFromStore} onAuthorizeInstall={authorizeInstall} />
                )}
                {storeApp && (
                  <InstalledApp
                    app={storeApp}
                    onStatusBarLight={handleStatusBarLight}
                    onBack={goHome}
                  />
                )}
              </div>
            )}

            {setupDone && locked && (
              <LockScreen
                wallpaper={wallpaperCss(wallpapers.lock)}
                leaving={unlocking}
                showCode={showCode}
                notifications={notifications}
                appInfo={appInfo}
                clockStyle={clockStyle}
                onDismiss={dismissNotification}
                onClearAll={() => clearNotifications()}
                onOpenNotification={openNotification}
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

            {!setupDone && (
              <Onboarding
                theme={theme}
                onTheme={setTheme}
                onFinish={() => {
                  finishSetup()
                  setSetupDone(true)
                }}
              />
            )}

            {banner && !locked && (
              <button
                type="button"
                key={banner.id}
                className="notif-banner"
                onClick={() => {
                  setBanner(null)
                  dismissNotification(banner.id)
                  if (appInfo(banner.app) && !appInfo(banner.app).disabled) {
                    requestOpen(banner.app, null)
                  }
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
                <div className="sys-alert" onClick={(e) => e.stopPropagation()}>
                  <strong>Supprimer « {appInfo(removeAsk)?.name} » ?</strong>
                  <p>L’app disparaîtra de l’écran d’accueil. Vous pourrez la réinstaller depuis l’After Store.</p>
                  <button type="button" className="is-danger" onClick={confirmRemove}>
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
                onClose={closeControl}
                theme={theme}
                onToggleTheme={toggleTheme}
                silent={silent}
                onToggleSilent={toggleSilent}
                brightness={brightness}
                onBrightness={setBrightness}
                volume={volume}
                onVolume={setVolume}
              />
            )}

            {faceId && <FaceId key={faceId.label} label={faceId.label} onDone={faceIdDone} />}

            {volumeHud !== null && (
              <div className="volume-hud" aria-hidden="true">
                <span style={{ height: `${volumeHud * 100}%` }} />
              </div>
            )}

            <div className={`screen-bottom ${darkChrome ? 'screen-bottom-dark' : ''}`}>
              {/* Comme sur iOS : toucher la barre du bas ramène à l'accueil
                  (ou déverrouille, sur l'écran verrouillé) */}
              <button
                type="button"
                className="home-indicator-button"
                onClick={handleHomeBar}
                aria-label={locked ? 'Déverrouiller' : "Revenir à l'écran d'accueil"}
              >
                <span className="home-indicator"></span>
              </button>
            </div>

            {/* Luminosité réglée dans le Centre de contrôle */}
            <div className="brightness-veil" style={{ opacity: (1 - brightness) * 0.7 }} />
          </div>
        </div>

        {/* Boutons décoratifs à gauche : silencieux, volume + et − */}
        <button
          type="button"
          className={`side-mute-switch ${silent ? 'is-silent' : ''}`}
          aria-label="Mode silencieux"
          aria-pressed={silent}
          onClick={toggleSilent}
        ></button>
        <button
          type="button"
          className="side-volume-button side-volume-up"
          aria-label="Monter le volume"
          onClick={() => changeVolume(1 / 16)}
        ></button>
        <button
          type="button"
          className="side-volume-button side-volume-down"
          aria-label="Baisser le volume"
          onClick={() => changeVolume(-1 / 16)}
        ></button>

        <button
          className="side-lock-button"
          aria-label="Verrouiller ou déverrouiller le téléphone"
          onClick={() => {
            if (!setupDone) return
            if (locked) requestUnlock()
            else lockPhone()
          }}
        ></button>
      </div>
    </main>
  )
}

export default App
