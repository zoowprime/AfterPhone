import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import App from '../App'
import { checkSession, forgetPhoneData, logout, onAuthChange } from '../system/api'
import { PAD_CHANGED, PAD_OPEN, PHONE_GONE, otherPhoneUrl, padUrl, quietFrame, setQuiet } from '../system/handset'
import { formatMoney } from '../apps/Buckme/buckmeService'
import LostPhoneDialog from './phone/LostPhoneDialog'
import CharacterPage from './character/CharacterPage'
import { BootDoors } from './common/Boot'
import { ConfirmDialog } from './common/Dialog'
import { useServerLink } from './common/useServerLink'
import { useOpening, useSessionFx } from './common/motion'
import { Icon } from './icons'
import { confirmSession, loadPanelMe, loadSession, startSession, stopSession } from './panelApi'
import { SessionLock, StillThere } from './session/Session'
import PanelErrorBoundary from './PanelErrorBoundary'
import PanelLogin from './PanelLogin'
import Portal from './portal/Portal'
import { loadPortal } from './portal/portalApi'
import { PAGES, RP_IDS, menusFor } from './panelPages'
import Rail from './nav/Rail'
import { movePage } from './nav/transition'
import HomePage from './pages/HomePage'
import MemojiPage from './pages/MemojiPage'
import InventoryPage from './pages/InventoryPage'
import SoonPage from './pages/SoonPage'
import StaffPage from './staff/StaffPage'
import JobsPage from './jobs/JobsPage'
import ActionsPage from './actions/ActionsPage'
import LiveLayer from './live/LiveLayer'
import ReceivedItems from './live/ReceivedItems'
import { usePanelLive } from './live/usePanelLive'
import { OPEN_ACTION, OPEN_EMERGENCIES, OPEN_MAP, OPEN_WIKI, SHARE_SPOT } from './panelNav'
import { askShareSpot } from '../apps/Messages/messagesService'
import ShownDocuments from './viewer/ShownDocuments'
import Invoices from './viewer/Invoices'
import './Panel.css'
import './Glass.css' // la matière « verre » passe par-dessus les styles des pages
import './Hud.css' // typographie et repères des menus de GTA 6
import './nav/Nav.css' // en dernier : cartes de l'accueil, barre de vignettes et bandeaux
import AfterLogo from './AfterLogo'
import GlassLens from './common/GlassLens'
import PanelBackdrop from './backdrop/PanelBackdrop'
import { usePanelMusic } from './music/usePanelMusic'
import MusicControl from './music/MusicControl'
import { CuffedBanner, JailScreen } from './police/Custody'
import RadioDock from './police/RadioDock'
import { ComaBanner } from './hospital/Coma'
import { EmergencyContext, feedOf } from './hospital/emergencyFeed'
import { PlayerNameContext } from './playerName'

// Le moteur de la carte est lourd : chargé seulement quand on l'ouvre
const MapPage = lazy(() => import('./map/MapPage'))

/* =========================================
   PANEL AFTER STORY — écran principal après la connexion
   - Accès : connexion Discord + rôle whitelist (vérifié par le serveur)
   - Navigation : grandes cartes à l'accueil, puis une barre de vignettes dans les pages
     (en bas sur mobile, en haut sur ordinateur). Voir le dossier nav/.
   - Le téléphone (App) s'ouvre par-dessus avec « Téléphone ». Il est
     verrouillé tant que le personnage n'est pas créé (le numéro est attribué
     automatiquement à la création du personnage). Une fois ouvert, il reste
     chargé quand on le ferme (on retrouve l'app où on l'avait laissée).
   - Pointage « En session » : hors session, le RP (inventaire, téléphone,
     Métiers, Actions) est verrouillé, ici ET côté serveur (rpGate.js du bot).
   ========================================= */

const PHONE_LOCK = {
  character: 'Crée ton personnage pour débloquer ton téléphone.',
  telephone: 'Ton téléphone s’active : recharge la page dans un instant.',
  lost: 'Tu n’as plus ton téléphone sur toi.',
  jail: 'Tu es en cellule : ton téléphone est bloqué jusqu’à ta libération.',
  cuffed: 'Tu es menotté : ton téléphone est bloqué.',
  coma: 'Tu es dans le coma : ton téléphone est bloqué.',
  session: 'Clique sur « Je suis en jeu » dans l’accueil pour débloquer ton téléphone.',
}

// La même chose en trois mots, sous le nom du menu
const PHONE_NOTES = {
  character: 'Crée ton personnage',
  telephone: 'Activation en cours',
  session: 'En jeu seulement',
  lost: 'Perdu : en reprendre un',
  coma: 'Tu es dans le coma',
  cuffed: 'Tu es menotté',
  jail: 'Tu es en cellule',
}

// Onglets RP fermés hors session (le serveur refuse aussi)
const RP_PAGES = { inventory: ['Inventaire', 'bag'], jobs: ['Métiers', 'briefcase'], actions: ['Actions', 'bolt'] }

function Panel() {
  /* ---------- Connexion et profil ---------- */
  // 'loading' | 'offline' | 'out' | 'denied' (pas sur le Discord) | 'portal' (arrivant : candidature et wiki seulement) | 'in'
  const [auth, setAuth] = useState('loading')
  const [me, setMe] = useState(null)
  const [portal, setPortal] = useState(null)
  // ?page=wiki : le règlement s'ouvre directement, même sans connexion
  const [wikiLink] = useState(() => new URLSearchParams(window.location.search).get('page') === 'wiki')
  const [guestWiki, setGuestWiki] = useState(wikiLink)
  const refresh = useCallback(() => {
    loadPanelMe()
      .then((next) => {
        setMe(next)
        setAuth('in')
      })
      .catch((error) => {
        if (error.status === 401) setAuth('out')
        else if (error.code === 'not_whitelisted') {
          loadPortal()
            .then((next) => {
              setPortal(next)
              setAuth('portal')
            })
            .catch((e) => setAuth((current) => (e.code === 'no_access' ? 'denied' : current === 'portal' ? current : 'offline')))
        } else setAuth((current) => (current === 'in' ? current : 'offline'))
      })
  }, [])
  useEffect(() => {
    refresh()
    // Déconnexion depuis le téléphone (ou session expirée) : on revérifie
    return onAuthChange((profile) => {
      if (!profile) refresh()
    })
  }, [refresh])
  // Retour de Discord sur une page déjà ouverte (mobile) : on revérifie
  useEffect(() => {
    if (auth !== 'out' && auth !== 'offline') return undefined
    const recheck = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    const timer = setInterval(recheck, 3000)
    window.addEventListener('focus', recheck)
    document.addEventListener('visibilitychange', recheck)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', recheck)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [auth, refresh])

  // Arrivant : la réponse du staff, puis la whitelist, arrivent sans recharger la page
  useEffect(() => {
    if (auth !== 'portal') return undefined
    const timer = setInterval(() => document.visibilityState === 'visible' && refresh(), 30000)
    return () => clearInterval(timer)
  }, [auth, refresh])

  /* ---------- Petit message en bas (téléphone verrouillé…) ---------- */
  const [toast, setToast] = useState(null) // { text, icon? }
  const toastTimer = useRef(null)
  const showToast = useCallback((next) => {
    clearTimeout(toastTimer.current)
    setToast(next)
    toastTimer.current = setTimeout(() => setToast(null), 5000)
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  /* ---------- Navigation et téléphone ---------- */
  const [page, setPage] = useState(wikiLink ? 'wiki' : 'home')
  const [phoneOpen, setPhoneOpen] = useState(false)
  const [padOpen, setPadOpen] = useState(false)
  const [phoneLoaded, setPhoneLoaded] = useState(false)
  const [phoneStarting, setPhoneStarting] = useState(false)
  /* ---------- Pointage « En session » ---------- */
  const session = me?.session || null
  const inGame = Boolean(session?.active)
  const setSession = useCallback((next) => {
    if (next) setMe((current) => (current ? { ...current, session: next } : current))
  }, [])
  const [sessionBusy, setSessionBusy] = useState(false)
  const sessionAction = async (call) => {
    setSessionBusy(true)
    try {
      setSession((await call()).session)
    } catch (error) {
      showToast({ text: error.message })
    } finally {
      setSessionBusy(false)
    }
  }
  const startGame = () => {
    setToast(null) // « Clique sur Je suis en jeu » : c'est fait
    return sessionAction(startSession)
  }
  const stopGame = () => sessionAction(stopSession)
  const confirmGame = () => sessionAction(confirmSession)
  const syncSession = useCallback(() => {
    loadSession().then(setSession).catch(() => {})
  }, [setSession])
  // En jeu : on revérifie toutes les 30 s (dépointage automatique, faim, soif)
  useEffect(() => {
    if (!inGame) return undefined
    const timer = setInterval(syncSession, 30000)
    return () => clearInterval(timer)
  }, [inGame, syncSession])
  // Le serveur a refusé une action RP (plus en jeu) : on se remet à jour
  useEffect(() => {
    window.addEventListener('pn-session-lost', syncSession)
    return () => window.removeEventListener('pn-session-lost', syncSession)
  }, [syncSession])
  // « Toujours en jeu ? » : à l'heure prévue par le serveur
  const [clock, setClock] = useState(() => Date.now())
  useEffect(() => {
    if (!inGame) return undefined
    const timer = setInterval(() => setClock(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [inGame])
  const asking = inGame && (session.asking || clock >= session.promptAt)

  const sessionFx = useSessionFx(Boolean(me), inGame)

  // En cellule ou menotté par le VDPD
  const jail = session?.custody?.jail || null
  const cuffed = Boolean(session?.custody?.cuffed)
  const phoneLock = !me?.character ? 'character' : jail ? 'jail' : inGame && cuffed ? 'cuffed' : inGame && session.coma ? 'coma' : !inGame ? 'session' : !me?.phone ? 'telephone' : session.phone === 'lost' ? 'lost' : null

  // Chat des actions RP, demandes de fouille, opérations à regarder
  const live = usePanelLive(auth === 'in' && inGame && !jail && Boolean(me?.character))
  // On vient de me prendre un objet (peut-être mon téléphone) : état relu tout de suite
  const stolen = live.frisk?.role === 'target' ? live.frisk.taken.length : 0
  useEffect(() => {
    if (stolen) syncSession()
  }, [stolen, syncSession])
  // Un joueur vient de me donner quelque chose : inventaire, liquide et téléphone relus tout de suite
  const lastReceived = live.received.at(-1)?.id || 0
  const knownReceived = useRef(0)
  useEffect(() => {
    if (lastReceived > knownReceived.current) {
      knownReceived.current = lastReceived
      refresh()
    }
  }, [lastReceived, refresh])
  // On vient de me menotter, de me libérer ou de me mettre en cellule
  const held = live.custody ? `${Boolean(live.custody.jail)}-${live.custody.cuffed}` : ''
  useEffect(() => {
    if (held) syncSession()
  }, [held, syncSession])
  // Je tombe dans le coma, ou j'en sors
  const inComa = Boolean(live.coma)
  const wasInComa = useRef(false)
  useEffect(() => {
    if (inComa !== wasInComa.current) syncSession()
    wasInComa.current = inComa
  }, [inComa, syncSession])
  // Alertes de la carte : cercles bleus du VDPD, cercles verts de l'hôpital
  const { dispatch, emergencies } = live
  const mapAlerts = useMemo(
    () => [
      ...(dispatch || []),
      ...(emergencies?.list || [])
        .filter((e) => !e.takenBy)
        .map((e) => ({ ...e, id: `coma-${e.id}`, emergencyId: e.id, medical: true, title: 'Personne inconsciente', detail: '', count: 1, lastAt: e.at, done: false })),
    ],
    [dispatch, emergencies],
  )
  const feed = feedOf(live)
  const say = useCallback((text) => showToast({ text, icon: 'bolt' }), [showToast])

  // Action ouverte directement (openAction) : { id, params, n }
  const [action, setAction] = useState(null)
  const [mapTarget, setMapTarget] = useState(null) // entreprise à montrer sur la carte (openMap)
  const [jobsTarget, setJobsTarget] = useState(0) // Métiers ouvert sur mon hôpital (openEmergencies)
  const [wikiPage, setWikiPage] = useState(null) // page du wiki demandée (openWiki)
  const [staffHome, setStaffHome] = useState(0) // le menu Staff, recliqué, revient à son accueil
  const openedAt = useRef(0) // dernière page ouverte (voir la coupure du serveur)
  const [reload, setReload] = useState(0)
  // Menu d'où l'on vient : à l'accueil, le cadre se pose sur sa carte
  const [lastMenu, setLastMenu] = useState(null)
  const shown = useRef({ page, device: false }) // ce qui est à l'écran, pour les écouteurs posés une seule fois
  // target : ce que la page doit montrer { action, map, jobs, wiki }
  const goTo = (id, target = {}) => {
    const { page: from, device } = shown.current
    const update = () => {
      openedAt.current = Date.now()
      setAction(target.action || null)
      setMapTarget(target.map || null)
      setJobsTarget(target.jobs || 0)
      setWikiPage(target.wiki || null)
      if (id === 'staff') setStaffHome(Date.now())
      if (from !== id) setLastMenu(from)
      setPage(id)
      setPhoneOpen(false)
      setPadOpen(false)
      window.scrollTo({ top: 0 })
    }
    // Même page, ou téléphone ouvert par-dessus : rien à animer derrière
    if (from === id || device) return update()
    const place = (x) => PAGES.findIndex((p) => p.id === x)
    const beside = ![from, id].includes('home') // de l'accueil, la page monte ; sinon elle arrive du côté de son menu
    return movePage(update, { main: id === 'home' ? from : id, from: !beside ? 0 : place(id) > place(from) ? 60 : -60 })
  }

  useEffect(() => {
    const open = (event) => goTo('actions', { action: { ...event.detail, n: Date.now() } })
    const openOnMap = (event) => goTo('map', { map: { ...event.detail, n: Date.now() } })
    const openMyHospital = () => goTo('jobs', { jobs: Date.now() })
    const openWikiAt = (event) => goTo('wiki', { wiki: event.detail })
    window.addEventListener(OPEN_ACTION, open)
    window.addEventListener(OPEN_WIKI, openWikiAt)
    window.addEventListener(OPEN_EMERGENCIES, openMyHospital)
    window.addEventListener(OPEN_MAP, openOnMap)
    return () => {
      window.removeEventListener(OPEN_ACTION, open)
      window.removeEventListener(OPEN_WIKI, openWikiAt)
      window.removeEventListener(OPEN_EMERGENCIES, openMyHospital)
      window.removeEventListener(OPEN_MAP, openOnMap)
    }
  }, [])

  // Échap : retour à l'accueil, depuis l'écran principal d'un menu seulement (pas depuis une fiche,
  // une fenêtre ou un mini-jeu, qui ont leur propre retour). Écouté en premier, avant qu'ils se ferment.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape' || shown.current.page === 'home' || shown.current.device) return
      if (!document.querySelector('.pn-banner') || event.target.closest?.('input, textarea, select, [contenteditable]')) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"], .pn-music-pop, .is-dragging')) return
      // Quelque chose couvre l'écran ?
      for (let el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2); el; el = el.parentElement) {
        if (getComputedStyle(el).position === 'fixed') return
      }
      goTo('home')
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  // before : juste avant de montrer le téléphone, une fois sa connexion vérifiée
  const openPhone = async (before) => {
    if (!phoneLoaded) {
      // Première ouverture : la connexion du téléphone (même cookie) est vérifiée
      // comme avant (téléphone remis à neuf par le staff, autre compte…)
      setPhoneStarting(true)
      try {
        if ((await checkSession()) !== 'in') return showToast({ text: PHONE_LOCK.telephone })
      } catch {
        return showToast({ text: 'Le téléphone ne répond pas. Réessaie dans un instant.' })
      } finally {
        setPhoneStarting(false)
      }
      setPhoneLoaded(true)
    }
    before?.()
    setPhoneOpen(true)
  }

  const togglePhone = () => {
    if (phoneOpen) return setPhoneOpen(false)
    setPadOpen(false)
    if (phoneLock === 'character') {
      goTo('character')
      return showToast({ text: PHONE_LOCK.character })
    }
    if (phoneLock === 'session') {
      goTo('home')
      return showToast({ text: PHONE_LOCK.session })
    }
    if (phoneLock === 'lost') return setLostOpen(true)
    if (phoneLock) return showToast({ text: PHONE_LOCK[phoneLock] })
    return openPhone()
  }

  /* ---------- AfterPad (la tablette du joueur) ----------
     Dans sa propre fenêtre, gardée chargée comme le téléphone. Il marche même si le
     téléphone est perdu, mais pas en cellule, menotté, dans le coma ou hors session. */
  const tablet = session?.tablet || null
  const padLock = phoneLock && phoneLock !== 'lost' ? phoneLock : null
  const padReady = Boolean(tablet?.held && !tablet.locked && !padLock)
  const [padLoaded, setPadLoaded] = useState(null) // n° de la tablette chargée
  const padFrame = useRef(null)
  const padShown = padReady && padLoaded === tablet.id
  const togglePad = () => {
    if (padOpen) return setPadOpen(false)
    if (padLock === 'character' || padLock === 'session') goTo(padLock === 'session' ? 'home' : 'character')
    if (padLock) return showToast({ text: PHONE_LOCK[padLock].replaceAll('ton téléphone', 'ton AfterPad') })
    if (!tablet) return undefined
    if (tablet.locked) return showToast({ text: 'Ton AfterPad est en mode perdu. Réactive-le dans Réglages, sur ton téléphone.' })
    if (!tablet.held) return showToast({ text: 'Tu n’as plus ton AfterPad sur toi.' })
    setPhoneOpen(false)
    setPadLoaded(tablet.id)
    setPadOpen(true)
  }
  useEffect(() => {
    if (padReady) return
    setPadOpen(false)
    setPadLoaded(null)
  }, [padReady])
  // Un seul des deux sonne : celui qui est ouvert, sinon le téléphone
  const quietPad = !padOpen && phoneLoaded
  const applyQuiet = () => quietFrame(padFrame.current, quietPad)
  useEffect(() => {
    setQuiet(padOpen)
    quietFrame(padFrame.current, quietPad)
  }, [padOpen, quietPad])

  // Point GPS choisi sur la carte : le téléphone s'ouvre sur « Envoyer à »
  // (téléphone verrouillé : on le dit, sans quitter la carte)
  const sharePoint = (event) => {
    if (phoneLock) return showToast({ text: PHONE_LOCK[phoneLock] })
    openPhone(() => askShareSpot(event.detail))
  }
  useEffect(() => {
    window.addEventListener(SHARE_SPOT, sharePoint)
    return () => window.removeEventListener(SHARE_SPOT, sharePoint)
  })

  // Téléphone remis à zéro par le staff (ou personnage supprimé) : le panel reste
  // connecté, le téléphone se referme et sera revérifié à la prochaine ouverture
  useEffect(() => {
    if (!phoneLock) return
    setPhoneOpen(false)
    setPhoneLoaded(false)
    forgetPhoneData()
  }, [phoneLock])

  /* ---------- Téléphone volé ou perdu ---------- */
  const [lostOpen, setLostOpen] = useState(false)
  // Téléphone ou AfterPad d'un autre joueur, ouvert depuis l'inventaire (dans sa propre fenêtre)
  const [otherPhone, setOtherPhone] = useState(null) // { url, pad }
  const otherFrame = useRef(null)
  const [bagVersion, setBagVersion] = useState(0) // l'inventaire se relit quand un appareil est bloqué
  useEffect(() => {
    // Mon téléphone n'est plus sur moi (le serveur l'a dit)
    const onMine = () => syncSession()
    // Celui de l'autre joueur non plus : bloqué, rendu, repris…
    const onOther = (event) => {
      if (event.origin !== window.location.origin || !event.source) return
      if (event.source === padFrame.current?.contentWindow) {
        if (event.data?.type === PAD_CHANGED) syncSession()
        if (event.data?.type !== PHONE_GONE) return
        // Mon AfterPad ne s'ouvre plus : volé, rangé, verrouillé…
        setPadOpen(false)
        setPadLoaded(null)
        syncSession()
        showToast({ text: event.data.message || 'Ton AfterPad ne s’ouvre plus.' })
        return
      }
      if (event.source !== otherFrame.current?.contentWindow || event.data?.type !== PHONE_GONE) return
      setOtherPhone(null)
      setBagVersion((n) => n + 1)
      showToast({ text: event.data.message || 'Cet appareil ne s’ouvre plus.' })
    }
    window.addEventListener(PHONE_GONE, onMine)
    window.addEventListener(PAD_CHANGED, onMine)
    window.addEventListener('message', onOther)
    return () => {
      window.removeEventListener(PAD_CHANGED, onMine)
      window.removeEventListener(PHONE_GONE, onMine)
      window.removeEventListener('message', onOther)
    }
  }, [syncSession])
  useEffect(() => {
    if (!inGame) setOtherPhone(null)
  }, [inGame])
  const openPhoneItem = (phone) => (phone.own ? togglePhone() : setOtherPhone({ url: otherPhoneUrl(phone.id) }))
  const openPadItem = (pad) => (pad.own ? togglePad() : setOtherPhone({ url: padUrl(pad), pad: true }))
  // « Ouvrir » dans l'After Store ou les Réglages du téléphone
  useEffect(() => {
    const open = () => {
      if (!padOpen) togglePad()
    }
    window.addEventListener(PAD_OPEN, open)
    return () => window.removeEventListener(PAD_OPEN, open)
  })
  const deviceOpen = phoneOpen || padOpen || Boolean(otherPhone)
  useLayoutEffect(() => {
    shown.current = { page, device: deviceOpen }
  }, [page, deviceOpen])

  // Pas de défilement du panel derrière le téléphone
  useEffect(() => {
    document.body.classList.toggle('pn-phone-open', deviceOpen)
    return () => document.body.classList.remove('pn-phone-open')
  }, [deviceOpen])

  // Déconnexion : on demande d'abord (le bouton est vite touché sans faire exprès)
  const [leaving, setLeaving] = useState(false)
  const signOut = async () => {
    setLeaving(false)
    setPhoneOpen(false)
    await logout()
    setAuth('out')
  }

  // Ouverture du panel, et coupure du serveur pendant qu'on joue
  const ready = auth === 'in' && Boolean(me)
  const opening = useOpening(ready)
  const linkLost = useServerLink({
    active: ready,
    check: loadSession,
    onBack: (since) => {
      refresh()
      // Page ouverte pendant la coupure : elle n'a pas pu se charger, on la relance.
      // Les autres restent en place, pour ne pas effacer ce qu'on y écrivait.
      if (openedAt.current > since - 10000) setReload((n) => n + 1)
      showToast({ text: 'Le serveur est de retour.', icon: 'check' })
    },
  })

  // Musique de fond (coupée tant que le téléphone est ouvert)
  const music = usePanelMusic({ paused: deviceOpen || auth !== 'in' || !me })

  const onWaiting = useCallback((applications) => setMe((current) => (current ? { ...current, applications } : current)), [])

  if (auth === 'portal' && portal) return <Portal standalone data={portal} onData={setPortal} onSignOut={signOut} />
  if (guestWiki && (auth === 'out' || auth === 'denied')) return <Portal standalone start="rules" onLogin={() => setGuestWiki(false)} />
  if (auth !== 'in' || !me) return <PanelLogin status={auth} onRetry={refresh} onSignOut={signOut} onWiki={() => setGuestWiki(true)} />

  const current = PAGES.find((p) => p.id === page)
  // « Mes papiers » et le Memoji s'ouvrent depuis l'accueil : l'accueil reste allumé dans la barre
  const navPage = ['character', 'memoji'].includes(page) ? 'home' : page
  // En cellule, tout le panel est fermé, sauf l'onglet du staff
  const jailed = Boolean(jail) && page !== 'staff'
  const rpLock = !inGame && RP_PAGES[page]

  // Menus : cartes de l'accueil et barre de vignettes. Menu Staff : seulement avec un grade
  const padNote = padLock ? PHONE_NOTES[padLock] : tablet?.locked ? 'Mode perdu' : tablet?.held ? 'Ta tablette' : 'Pas sur toi'
  const waiting = me.applications || 0
  const details = {
    inventory: { note: `${formatMoney(me.cash * 100)} sur toi` },
    jobs: { note: me.company?.name || 'Sans métier', badge: feed.waiting > 0 && { count: feed.waiting, tone: 'is-medical', title: 'Urgences à prendre en charge' } },
    actions: { note: 'ATM, soins, chat RP', badge: live.unseen > 0 && { count: live.unseen, title: 'Nouvelles actions RP' } },
    map: { note: 'Quartiers, entreprises' },
    wiki: { note: waiting ? `${waiting} ${waiting > 1 ? 'demandes' : 'demande'} à lire` : 'Règlement et lore', badge: waiting > 0 && { count: waiting, title: 'Candidatures et dossiers à lire' } },
    staff: { note: 'Outils de l’équipe' },
    phone: { note: phoneLock ? PHONE_NOTES[phoneLock] : me.phone, lockable: true, locked: Boolean(phoneLock), hint: phoneLock ? PHONE_LOCK[phoneLock] : undefined, busy: phoneStarting, onOpen: togglePhone },
    pad: { note: padNote, lockable: true, locked: !padReady, onOpen: togglePad },
  }
  const refuse = () => showToast({ text: me.character ? 'Clique sur « Je suis en jeu » pour débloquer ce menu.' : 'Crée d’abord ton personnage.' })
  const menus = menusFor({ staff: me.staff, pad: tablet }).map((m) => {
    const rp = RP_IDS.includes(m.id)
    const locked = rp && !inGame
    return {
      ...m,
      lockable: rp,
      locked,
      hint: locked ? 'Verrouillé : clique sur « Je suis en jeu » dans l’accueil.' : undefined,
      onOpen: () => goTo(m.id),
      onRefuse: rp ? refuse : undefined,
      ...details[m.id],
      ...(locked && { note: 'En jeu seulement' }),
    }
  })

  return (
    <div className={`pn-root ${sessionFx ? `is-session-${sessionFx}` : ''} ${opening ? 'is-opening' : ''} ${page === 'home' && !jailed ? 'is-home' : ''}`}>
      <GlassLens />
      <PanelBackdrop />
      {opening && <BootDoors />}

      <header className="pn-topbar">
        <span className="pn-brand">
          <span className="pn-brand-mark" aria-hidden="true">
          <AfterLogo />
        </span>
          <span className="pn-brand-name">
            After <b>Story</b>
          </span>
        </span>

        <Rail menus={menus} active={navPage} onHome={() => goTo('home')} />

        <MusicControl music={music} />

        <button type="button" className="pn-logout" onClick={() => setLeaving(true)} title="Se déconnecter">
          <Icon name="logout" size={18} />
          <span>Déconnexion</span>
        </button>
      </header>

      <main className={`pn-main ${['wiki', 'staff'].includes(page) ? 'is-wide' : ''}`} key={`${page}-${reload}`}>
        {/* Une page qui plante affiche un message (la navigation reste là) */}
        <PanelErrorBoundary onBack={() => goTo('home')}>
          {jailed && <JailScreen jail={jail} onEnd={syncSession} />}
          {cuffed && inGame && !jail && page !== 'map' && <CuffedBanner />}
          {live.coma && !jail && page !== 'map' && <ComaBanner coma={live.coma} now={live.now} />}
          {!jailed && (<PlayerNameContext.Provider value={me?.character?.fullName || ''}><EmergencyContext.Provider value={feed}>
          {page === 'home' && (
            <HomePage
              me={me}
              menus={menus}
              lastMenu={lastMenu}
              onOpen={goTo}
              session={{ state: session, start: startGame, stop: stopGame, busy: sessionBusy }}
            />
          )}
          {rpLock && (
            <SessionLock
              title={rpLock[0]}
              icon={rpLock[1]}
              hasCharacter={Boolean(me.character)}
              onStart={startGame}
              busy={sessionBusy}
            />
          )}
          {page === 'inventory' && !rpLock && (
            <InventoryPage
              key={bagVersion}
              session={session}
              arrival={lastReceived}
              onNeeds={(needs) => setSession({ ...session, needs })}
              onChange={syncSession}
              onOpenPhone={openPhoneItem}
              onOpenPad={openPadItem}
            />
          )}
          {page === 'character' && <CharacterPage me={me} onCreated={setMe} onOpen={goTo} />}
          {page === 'memoji' && (
            <MemojiPage onBack={() => goTo('home')} onChange={(url) => setMe((current) => ({ ...current, memoji: url }))} />
          )}
          {page === 'staff' && me.staff && <StaffPage home={staffHome} waiting={waiting} onWaiting={onWaiting} staff={me.staff} />}
          {page === 'jobs' && !rpLock && <JobsPage key={`${me.company?.id || 'none'}-${jobsTarget}`} companyId={jobsTarget ? me.company?.id : null} />}
          {page === 'actions' && !rpLock && <ActionsPage key={action?.n || 0} live={live} target={action} onCashChange={refresh} onToast={say} />}
          {page === 'map' && (
            <Suspense fallback={<p className="pn-loading">Ouverture de la carte…</p>}>
              <MapPage key={mapTarget?.n || 0} target={mapTarget} alerts={mapAlerts} onToast={showToast} />
            </Suspense>
          )}
          {page === 'wiki' && <Portal key={wikiPage || 'wiki'} start={wikiPage || undefined} onWaiting={onWaiting} />}
          {current && !['home', 'inventory', 'wiki', 'staff', 'jobs', 'actions', 'map'].includes(page) && <SoonPage page={current} />}
          </EmergencyContext.Provider></PlayerNameContext.Provider>)}
        </PanelErrorBoundary>
      </main>

      {/* Papiers montrés par un autre joueur (pas par-dessus le téléphone ouvert) */}
      {!phoneOpen && !padOpen && inGame && !jail && <ShownDocuments />}
      {/* Factures papier reçues (ferme) : s'affichent comme un document montré */}
      {!phoneOpen && !padOpen && inGame && !jail && <Invoices />}

      {/* Demandes en direct : fouille, opération à regarder, mention RP */}
      {inGame && !jail && <LiveLayer live={live} onToast={say} />}
      {/* « Un tel t'a donné … » : reste affiché jusqu'à la croix */}
      {inGame && !jail && <ReceivedItems list={live.received} onToast={say} />}
      {/* Agents du VDPD : radio, codes et droits Miranda toujours à portée de clic */}
      {inGame && !jail && !cuffed && !live.coma && live.dispatch && <RadioDock />}

      {/* « Toujours en jeu ? » (sans réponse : dépointé par le serveur) */}
      {asking && <StillThere session={session} onConfirm={confirmGame} onStop={stopGame} busy={sessionBusy} />}

      {toast && (
        <div className="pn-toast" role="status">
          <Icon name={toast.icon || 'lock'} size={18} />
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fermer le message">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      {linkLost && (
        <div className="pn-link-lost" role="status">
          <i aria-hidden="true" />
          Connexion perdue, on se reconnecte…
        </div>
      )}

      {leaving && (
        <ConfirmDialog
          title="Te déconnecter ?"
          icon="logout"
          confirmLabel="Déconnexion"
          onClose={() => setLeaving(false)}
          onConfirm={signOut}
        >
          <p className="pn-leave">Tu devras te reconnecter avec Discord pour revenir sur le panel.</p>
          {inGame && <p className="pn-muted">Tu es encore en jeu. Si tu as fini de jouer, clique d’abord sur « Je quitte » dans l’accueil.</p>}
        </ConfirmDialog>
      )}

      {lostOpen && phoneLock === 'lost' && (
        <LostPhoneDialog
          onClose={() => setLostOpen(false)}
          onBought={(result) => {
            setLostOpen(false)
            setSession(result.session)
            refresh()
            showToast({ text: result.message, icon: 'check' })
          }}
        />
      )}

      {/* Téléphone ou AfterPad d'un autre joueur : fenêtre à part, rien ne se mélange avec le mien */}
      {otherPhone && (
        <div className="pn-phone-layer pn-other-phone is-open">
          <iframe ref={otherFrame} src={otherPhone.url} title={otherPhone.pad ? 'AfterPad d’un autre joueur' : 'Téléphone d’un autre joueur'} allow="microphone; autoplay" />
          <button type="button" className="pn-phone-close" onClick={() => setOtherPhone(null)} aria-label={otherPhone.pad ? 'Fermer l’AfterPad' : 'Fermer le téléphone'}>
            <Icon name="close" size={20} />
          </button>
        </div>
      )}

      {/* Mon AfterPad. Caché (pas démonté) quand on le ferme. */}
      {padShown && (
        <div className={`pn-phone-layer pn-other-phone ${padOpen ? 'is-open' : ''}`} inert={!padOpen}>
          <iframe ref={padFrame} src={padUrl({ ...tablet, own: true })} title="Mon AfterPad" allow="microphone; autoplay" onLoad={applyQuiet} />
          <button type="button" className="pn-phone-close" onClick={togglePad} aria-label="Fermer l’AfterPad">
            <Icon name="close" size={20} />
          </button>
          {!phoneLock && (
            <button type="button" className="pn-phone-close pn-device-switch" onClick={togglePhone} aria-label="Passer sur mon téléphone" title="Passer sur mon téléphone">
              <Icon name="phone" size={20} />
            </button>
          )}
        </div>
      )}

      {/* Le téléphone. Caché (pas démonté) quand on le ferme. */}
      {phoneLoaded && (
        <div className={`pn-phone-layer ${phoneOpen ? 'is-open' : ''}`} inert={!phoneOpen}>
          <button type="button" className="pn-phone-close" onClick={togglePhone} aria-label="Fermer le téléphone">
            <Icon name="close" size={20} />
          </button>
          {padReady && (
            <button type="button" className="pn-phone-close pn-device-switch" onClick={togglePad} aria-label="Passer sur mon AfterPad" title="Passer sur mon AfterPad">
              <Icon name="pad" size={20} />
            </button>
          )}
          <App />
        </div>
      )}
    </div>
  )
}

export default Panel
