/* =========================================
   QUEL TÉLÉPHONE EST OUVERT ?
   -----------------------------------------
   Normalement, c'est celui du joueur connecté. Un téléphone pris à un autre
   joueur s'ouvre dans sa propre fenêtre (?phone=<n° d'appareil>), à part du
   sien : le serveur vérifie qu'il l'a sur lui et répond alors comme à son
   propriétaire (adresses /api/p/<n° d'appareil>/…).
   ========================================= */

const wanted = new URLSearchParams(window.location.search).get('phone')

export const HANDSET_ID = /^\d{1,12}$/.test(wanted || '') ? wanted : null
export const isOtherPhone = Boolean(HANDSET_ID)

// Début de toutes les adresses du serveur pour ce téléphone
export const API_BASE = HANDSET_ID ? `/api/p/${HANDSET_ID}` : '/api'

// Adresse de la page qui ouvre l'appareil d'un autre joueur
export const otherPhoneUrl = (id) => `/?phone=${encodeURIComponent(id)}`

// Le téléphone n'est plus sur le joueur (volé, rendu, bloqué…) : le panel réagit
export const PHONE_GONE = 'pn-phone-gone'
export function reportPhoneGone(message) {
  if (isOtherPhone) window.parent.postMessage({ type: PHONE_GONE, message }, window.location.origin)
  else window.dispatchEvent(new CustomEvent(PHONE_GONE))
}
