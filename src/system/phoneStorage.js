/* =========================================
   MÉMOIRE DU TÉLÉPHONE (contacts, fonds d'écran, apps installées, code…)
   -----------------------------------------
   S'utilise comme localStorage. Chaque changement part aussi sur le serveur :
   un nouvel AfterPhone, ou un autre appareil, retrouve tout.
   - Mon téléphone : copie dans ce navigateur + serveur.
   - Téléphone d'un autre joueur : seulement en mémoire + serveur. Rien n'est
     écrit dans ce navigateur, pour ne jamais mélanger avec le mien.
   AfterPhone et AfterPad ouverts en même temps : quand l'un change une donnée,
   le serveur prévient l'autre (« phoneState »), qui la relit.
   ========================================= */

import { isOtherPhone, toDevicePaths, toSharedPaths } from './handset'

const PREFIX = 'afterphone.'
// Propre à ce navigateur : jamais envoyé
const LOCAL_ONLY = new Set(['afterphone.owner'])
const SEND_DELAY = 800
const RETRY_DELAY = 10000

// Cet écran, pour ne pas relire ce qu'il vient lui-même d'envoyer
export const DEVICE = Math.random().toString(36).slice(2, 12)

const memory = new Map()

const local = isOtherPhone
  ? {
      get: (key) => (memory.has(key) ? memory.get(key) : null),
      set: (key, value) => memory.set(key, value),
      remove: (key) => memory.delete(key),
      keys: () => [...memory.keys()],
    }
  : {
      get: (key) => localStorage.getItem(key),
      set: (key, value) => localStorage.setItem(key, value),
      remove: (key) => localStorage.removeItem(key),
      keys: () => Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)),
    }

/* ---------- Envoi au serveur ---------- */

let send = null // (key, value | null) => Promise ; null = pas encore relié
const dirty = new Set()
let timer = null
let sending = false

function schedule(delay = SEND_DELAY) {
  clearTimeout(timer)
  timer = setTimeout(flush, delay)
}

async function flush() {
  if (sending || !send) return
  sending = true
  const target = send
  let failed = false
  while (dirty.size && send === target) {
    const [key] = dirty
    dirty.delete(key)
    try {
      await target(key, local.get(key))
    } catch (error) {
      // Coupure : on réessaiera. Refus du serveur (trop lourd…) : reste dans ce navigateur
      if (send === target && (!error.status || error.status >= 500)) {
        dirty.add(key)
        failed = true
        break
      }
    }
  }
  sending = false
  if (dirty.size && send) schedule(failed ? RETRY_DELAY : 0)
}

const touched = (key) => {
  if (!key.startsWith(PREFIX) || LOCAL_ONLY.has(key)) return
  if (!send) return
  dirty.add(key)
  schedule()
}

// Page fermée juste après un changement : on envoie tout de suite
window.addEventListener('pagehide', () => {
  clearTimeout(timer)
  flush()
})

/* ---------- Pour les apps ---------- */

export const phoneStorage = {
  getItem(key) {
    const text = local.get(key)
    return text === null ? null : toDevicePaths(text)
  },
  setItem(key, value) {
    const text = toSharedPaths(String(value))
    if (local.get(key) === text) return
    local.set(key, text)
    touched(key)
  },
  removeItem(key) {
    if (local.get(key) === null) return
    local.remove(key)
    touched(key)
  },
}

// Relie la mémoire au serveur. state : ce que le serveur a gardé ; il a raison en
// cas de différence. Ce qu'il ne connaît pas encore lui est envoyé.
// reader(key) : relit une donnée, ou toutes sans key.
export function linkStorage(state, sender, reader) {
  for (const [key, value] of Object.entries(state)) {
    if (!key.startsWith(PREFIX) || LOCAL_ONLY.has(key)) continue
    try {
      if (local.get(key) !== value) local.set(key, value)
    } catch {
      console.warn('After Phone : stockage local plein')
    }
  }
  send = sender
  read = reader
  for (const key of local.keys()) {
    if (!LOCAL_ONLY.has(key) && !(key in state)) dirty.add(key)
  }
  if (dirty.size) schedule()
  // Les écrans déjà ouverts et les copies en mémoire se relisent
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
}

/* ---------- Changement venu de l'autre appareil ---------- */

let read = null // (key | undefined) => Promise({ key: valeur })

async function pull(key) {
  if (!read || (key && LOCAL_ONLY.has(key))) return
  const target = read
  let state
  try {
    state = await target(key)
  } catch {
    return // coupure : tout sera relu à la reconnexion
  }
  if (read !== target) return
  let changed = false
  const apply = (name, value) => {
    // Changée ici aussi, pas encore envoyée : c'est la mienne qui gagne
    if (!name.startsWith(PREFIX) || LOCAL_ONLY.has(name) || dirty.has(name) || local.get(name) === value) return
    try {
      if (value === null) local.remove(name)
      else local.set(name, value)
      changed = true
    } catch {
      console.warn('After Phone : stockage local plein')
    }
  }
  if (key) apply(key, state[key] ?? null)
  else for (const [name, value] of Object.entries(state)) apply(name, value)
  if (changed) window.dispatchEvent(new StorageEvent('storage', { key: key || null }))
}

// Reliés au temps réel dans usePhoneSession.js
export const onRemoteChange = ({ key, from }) => {
  if (key && from !== DEVICE) pull(key)
}
// Temps réel (re)lancé : au démarrage tout est déjà à jour, après une coupure on relit tout
let started = false
export function onRemoteReset() {
  if (started) pull()
  started = true
}

export const isLinked = () => send !== null

// Autre joueur, téléphone perdu… : la prochaine ouverture relira le serveur
export function unlinkStorage() {
  clearTimeout(timer)
  send = null
  read = null
  started = false
  dirty.clear()
}

// Téléphone d'un autre joueur : prêt à l'emploi, même s'il ne l'avait jamais configuré
export function skipSetup() {
  if (isOtherPhone) memory.set('afterphone.system.setup', 'true')
}
