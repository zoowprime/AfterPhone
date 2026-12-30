/* =========================================
   QUEL APPAREIL EST OUVERT ?
   -----------------------------------------
   Normalement, c'est l'AfterPhone du joueur connecté. Les autres s'ouvrent dans
   leur propre fenêtre (iframe du panel) :
     ?phone=<n° d'appareil>          le téléphone pris à un autre joueur
     ?tablette=<n° de tablette>      un AfterPad ; &moi=1 si c'est le sien
   Le serveur vérifie que le joueur l'a sur lui et répond comme à son propriétaire
   (adresses /api/p/<n°>/… et /api/t/<n°>/…).
   ========================================= */

const params = new URLSearchParams(window.location.search)
const idIn = (name) => (/^\d{1,12}$/.test(params.get(name) || '') ? params.get(name) : null)

const TABLET_ID = idIn('tablette')
const HANDSET_ID = TABLET_ID ? null : idIn('phone')

export const isPad = Boolean(TABLET_ID)
// Appareil d'un autre joueur : rien n'est gardé dans ce navigateur, pas de code à taper
export const isOtherPhone = Boolean(HANDSET_ID) || (isPad && params.get('moi') !== '1')
// Ouvert dans une fenêtre du panel
export const isFramed = Boolean(HANDSET_ID || TABLET_ID)

// Début de toutes les adresses du serveur pour cet appareil
export const API_BASE = TABLET_ID ? `/api/t/${TABLET_ID}` : HANDSET_ID ? `/api/p/${HANDSET_ID}` : '/api'

// Adresses des images (« /api/pictures/… ») : elles passent par celle de cet appareil.
// Dans les données communes à tous les appareils, on garde l'adresse simple.
export const toDevicePaths = (json) => (isFramed ? json.replaceAll('"/api/', `"${API_BASE}/`) : json)
export const toSharedPaths = (json) => (isFramed ? json.replaceAll(`"${API_BASE}/`, '"/api/') : json)

// Pages qui ouvrent ces appareils
export const otherPhoneUrl = (id) => `/?phone=${encodeURIComponent(id)}`
export const padUrl = ({ id, color, own }) => `/?tablette=${encodeURIComponent(id)}&couleur=${encodeURIComponent(color)}${own ? '&moi=1' : ''}`
export const PAD_COLOR = params.get('couleur') || 'minuit'

// L'appareil n'est plus sur le joueur (volé, rendu, bloqué…) : le panel réagit
export const PHONE_GONE = 'pn-phone-gone'
export function reportPhoneGone(message) {
  if (isFramed) window.parent.postMessage({ type: PHONE_GONE, message }, window.location.origin)
  else window.dispatchEvent(new CustomEvent(PHONE_GONE))
}

// AfterPad acheté, verrouillé ou à ouvrir : le panel (la page elle-même, ou celle du dessus) réagit
export const PAD_CHANGED = 'pn-pad-changed'
export const PAD_OPEN = 'pn-pad-open'
export function tellPanel(type) {
  if (isFramed) window.parent.postMessage({ type }, window.location.origin)
  else window.dispatchEvent(new CustomEvent(type))
}

/* ---------- Sonnerie ----------
   Téléphone et AfterPad ouverts dans le même panel : un seul des deux sonne. */
const QUIET = 'pn-device-quiet'
let quiet = false
export const isQuiet = () => quiet
export const setQuiet = (next) => {
  quiet = next
}
export const quietFrame = (frame, next) => frame?.contentWindow?.postMessage({ type: QUIET, quiet: next }, window.location.origin)
if (isFramed) {
  window.addEventListener('message', (event) => {
    if (event.origin === window.location.origin && event.data?.type === QUIET) quiet = Boolean(event.data.quiet)
  })
}
