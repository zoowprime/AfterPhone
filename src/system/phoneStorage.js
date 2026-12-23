/* =========================================
   MÉMOIRE DU TÉLÉPHONE (contacts, fonds d'écran, apps installées, code…)
   -----------------------------------------
   S'utilise comme localStorage. Chaque changement part aussi sur le serveur :
   un nouvel AfterPhone, ou un autre appareil, retrouve tout.
   - Mon téléphone : copie dans ce navigateur + serveur.
   - Téléphone d'un autre joueur : seulement en mémoire + serveur. Rien n'est
     écrit dans ce navigateur, pour ne jamais mélanger avec le mien.
   ========================================= */

import { isOtherPhone } from './handset'

const PREFIX = 'afterphone.'
// Propre à ce navigateur : jamais envoyé
const LOCAL_ONLY = new Set(['afterphone.owner'])
const SEND_DELAY = 800
const RETRY_DELAY = 10000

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
  getItem: (key) => local.get(key),
  setItem(key, value) {
    const text = String(value)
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
export function linkStorage(state, sender) {
  for (const [key, value] of Object.entries(state)) {
    if (!key.startsWith(PREFIX) || LOCAL_ONLY.has(key)) continue
    try {
      if (local.get(key) !== value) local.set(key, value)
    } catch {
      console.warn('After Phone : stockage local plein')
    }
  }
  send = sender
  for (const key of local.keys()) {
    if (!LOCAL_ONLY.has(key) && !(key in state)) dirty.add(key)
  }
  if (dirty.size) schedule()
  // Les écrans déjà ouverts et les copies en mémoire se relisent
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
}

export const isLinked = () => send !== null

// Autre joueur, téléphone perdu… : la prochaine ouverture relira le serveur
export function unlinkStorage() {
  clearTimeout(timer)
  send = null
  dirty.clear()
}

// Téléphone d'un autre joueur : prêt à l'emploi, même s'il ne l'avait jamais configuré
export function skipSetup() {
  if (isOtherPhone) memory.set('afterphone.system.setup', 'true')
}
