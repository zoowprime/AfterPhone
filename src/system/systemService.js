/* =========================================
   SYSTÈME DU TÉLÉPHONE — COUCHE DE DONNÉES
   -----------------------------------------
   Ce que le téléphone lui-même retient (phoneStorage : navigateur + serveur) :
   premier lancement, thème clair/sombre, code de déverrouillage,
   style de l'horloge de l'écran verrouillé, mode silencieux et
   notifications de toutes les apps.
   ========================================= */

import { phoneStorage } from './phoneStorage'

const KEYS = {
  setup: 'afterphone.system.setup',
  theme: 'afterphone.system.theme',
  passcode: 'afterphone.system.passcode',
  clock: 'afterphone.system.clock',
  silent: 'afterphone.system.silent',
  notifications: 'afterphone.system.notifications',
}

// Prévient App.jsx qu'un réglage système ou une notification a changé
const EVENT = 'afterphone:system'

export const PASSCODE_LENGTH = 4

const read = (key, fallback) => {
  try {
    const raw = phoneStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const write = (key, value) => {
  try {
    if (value === null) phoneStorage.removeItem(key)
    else phoneStorage.setItem(key, JSON.stringify(value))
  } catch {
    console.warn('After Phone : stockage local plein')
  }
  window.dispatchEvent(new Event(EVENT))
}

export function onSystemChange(callback) {
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

/* ---------- Premier lancement ---------- */

export const isSetupDone = () => read(KEYS.setup, false) === true
export const finishSetup = () => write(KEYS.setup, true)

/* ---------- Thème : 'light' | 'dark' ---------- */

export const getTheme = () => (read(KEYS.theme, 'light') === 'dark' ? 'dark' : 'light')
export const setTheme = (theme) => write(KEYS.theme, theme === 'dark' ? 'dark' : 'light')

/* ---------- Code de déverrouillage ---------- */

// ⚠️ Simple jeu : le code est gardé tel quel dans ce navigateur.
export const hasPasscode = () => typeof read(KEYS.passcode, null) === 'string'
export const checkPasscode = (code) => read(KEYS.passcode, null) === code
export const setPasscode = (code) => write(KEYS.passcode, code || null)

/* ---------- Horloge de l'écran verrouillé ---------- */

export const CLOCK_FONTS = [
  { id: 'classic', label: 'Classique' },
  { id: 'bold', label: 'Gras' },
  { id: 'serif', label: 'Élégante' },
  { id: 'rounded', label: 'Arrondie' },
  { id: 'condensed', label: 'Haute' },
  { id: 'mono', label: 'Digitale' },
]

export const CLOCK_COLORS = ['#ffffff', '#ffd9e8', '#ffe28a', '#9be7ff', '#b7f5c4', '#1c1c1e']

export function getClockStyle() {
  return { font: 'classic', color: '#ffffff', ...read(KEYS.clock, {}) }
}

export function setClockStyle(changes) {
  write(KEYS.clock, { ...getClockStyle(), ...changes })
}

/* ---------- Mode silencieux (bouton sur le côté) ---------- */

export const isSilent = () => read(KEYS.silent, false) === true
export const setSilent = (silent) => write(KEYS.silent, Boolean(silent))

/* ---------- Notifications de toutes les apps ---------- */

const SAME_MS = 3000

// { id, app, title, body, at, avatar, from } — app = id de l'app à ouvrir quand on touche
// avatar : adresse de la photo ou du Memoji de la personne ; from : son numéro
export function getNotifications() {
  const list = read(KEYS.notifications, [])
  return Array.isArray(list) ? list : []
}

// Appelé par les apps quand il se passe quelque chose (message reçu, virement…)
export function notify({ app, title, body = '', avatar = null, from = null }) {
  // Téléphone et AfterPad reçoivent la même nouvelle : une seule notification pour les deux
  const list = getNotifications()
  const same = list.find((n) => n.app === app && n.title === title && n.body === body && Date.now() - n.at < SAME_MS)
  if (same) return same
  const item = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    app,
    title,
    body,
    avatar,
    from,
    at: Date.now(),
  }
  write(KEYS.notifications, [item, ...list].slice(0, 30))
  return item
}

export function dismissNotification(id) {
  write(KEYS.notifications, getNotifications().filter((n) => n.id !== id))
}

export function clearNotifications(app) {
  write(KEYS.notifications, app ? getNotifications().filter((n) => n.app !== app) : [])
}
