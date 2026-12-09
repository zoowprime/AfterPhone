/* =========================================
   LIAISON AVEC LE SERVEUR (AfterBot)
   -----------------------------------------
   Toutes les apps parlent au serveur via apiFetch().
   Le serveur est à la même adresse que le téléphone, sous /api :
   - en local, Vite redirige /api vers AfterBot (vite.config.js) ;
   - en ligne, le site Render redirige /api vers AfterBot.
   La connexion se fait avec Discord (cookie sécurisé, rien à stocker ici).
   ========================================= */

const listeners = new Set()
let profile = null // { discordId, firstName, lastName, phone, accountNumber }

// Appel au serveur. Renvoie le JSON, ou lance une Error avec le message du serveur.
export async function apiFetch(path, { method = 'GET', body } = {}) {
  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Pas de connexion au serveur. Réessayez.')
  }
  const data = await response.json().catch(() => ({}))
  if (response.status === 401) {
    setProfile(null)
    throw new Error('Vous n’êtes plus connecté.')
  }
  if (!response.ok) throw new Error(data.error || 'Erreur du serveur, réessayez.')
  return data
}

function setProfile(next) {
  profile = next
  listeners.forEach((listener) => listener(profile))
}

/* ---------- Compte du joueur ---------- */

// Profil du joueur connecté (null si déconnecté)
export const getProfile = () => profile

// Prévenu quand le joueur se connecte / se déconnecte
export function onAuthChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Au démarrage : 'in' (connecté) ou 'out'. Lance une Error si serveur injoignable.
export async function checkSession() {
  const response = await fetch('/api/me', { credentials: 'same-origin' })
  if (response.status === 401) {
    setProfile(null)
    return 'out'
  }
  if (!response.ok) throw new Error('Serveur indisponible.')
  const data = await response.json()
  if (await wipeIfNewOwner(data.player)) {
    // Téléphone vidé : on redémarre pour refaire la configuration
    window.location.reload()
    return new Promise(() => {})
  }
  // Retour de connexion réussie : on nettoie l'adresse (?login=ok)
  if (window.location.search.includes('login=')) {
    window.history.replaceState(null, '', window.location.pathname)
  }
  forgetOldLocalData()
  setProfile(data.player)
  return 'in'
}

/* ---------- Nouveau joueur / téléphone réinitialisé par le staff ----------
   Le serveur dit si ce joueur a déjà ouvert son téléphone (phoneClaimed).
   - false : nouveau joueur ou /reset-telephone → tout ce que ce navigateur
     a gardé est effacé, et la configuration de bienvenue recommence ;
   - autre compte Discord/Buckme que celui retenu ici → effacé aussi. */
const OWNER_KEY = 'afterphone.owner'
const LOCAL_PREFIX = 'afterphone.'
const LOCAL_DATABASES = []

async function wipeIfNewOwner(player) {
  const owner = `${player.discordId}:${player.accountNumber}`
  let keys
  let stored
  try {
    keys = Object.keys(localStorage).filter((key) => key.startsWith(LOCAL_PREFIX))
    stored = localStorage.getItem(OWNER_KEY)
  } catch {
    return false
  }

  const fresh = player.phoneClaimed === false
  const otherOwner = Boolean(stored) && stored !== owner
  if (!fresh && !otherOwner) {
    if (!stored) localStorage.setItem(OWNER_KEY, owner)
    return false
  }

  keys.forEach((key) => localStorage.removeItem(key))
  await Promise.all(LOCAL_DATABASES.map(deleteDatabase))
  localStorage.setItem(OWNER_KEY, owner)
  // Le serveur note que ce téléphone est remis à neuf (sinon il s'effacerait à chaque ouverture)
  if (fresh) await apiFetch('/me/claim', { method: 'POST' }).catch(() => {})
  // Redémarrage seulement s'il y avait quelque chose à effacer
  return keys.length > 0
}

function deleteDatabase(name) {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.deleteDatabase(name)
      request.onsuccess = request.onerror = request.onblocked = () => resolve()
    } catch {
      resolve()
    }
  })
}

// Anciennes données de test (avant le serveur) : messages, Snapmatic, appels
// et AirDrop étaient gardés dans ce navigateur. Tout est sur le serveur désormais.
function forgetOldLocalData() {
  try {
    ;['afterphone.messages.conversations', 'afterphone.snapmatic.v1', 'afterphone.phone.recents',
      'afterphone.phone.voicemails', 'afterphone.phone.airdropMailbox'].forEach((key) => localStorage.removeItem(key))
  } catch {
    // stockage indisponible : rien à nettoyer
  }
  deleteDatabase('afterphone-snapmatic')
}

// Redirige vers la page « Se connecter avec Discord »
export function loginWithDiscord() {
  window.location.href = '/api/auth/login'
}

export async function logout() {
  await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {})
  setProfile(null)
}

// Raison d'un retour de connexion raté (?login=no_phone), puis on nettoie l'adresse
export function readLoginError() {
  const params = new URLSearchParams(window.location.search)
  const reason = params.get('login')
  if (reason) window.history.replaceState(null, '', window.location.pathname)
  if (reason === 'ok') return ''
  if (reason === 'link_expired') {
    return 'Ce lien a expiré ou a déjà servi. Connectez-vous avec Discord.'
  }
  if (reason === 'no_phone') {
    return 'Ce compte Discord n’a pas encore de téléphone. Créez votre personnage sur le panel After Story : le téléphone est activé tout de suite.'
  }
  if (reason) return 'La connexion avec Discord a échoué. Réessayez.'
  return ''
}
