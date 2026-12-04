/* =========================================
   BUCK ME IMPERIAL — COUCHE DE DONNÉES
   -----------------------------------------
   Tout passe par le serveur AfterBot (rien n'est gardé dans le navigateur).

   Qui fait quoi :
   - un banquier Winchester active l'accès sur Discord (/imperial activer) :
     le client reçoit en MP un code à 6 chiffres ;
   - le client tape ce code une fois sur son téléphone pour ouvrir l'app ;
   - le banquier peut suspendre, réactiver ou révoquer l'accès, ou envoyer
     un nouveau code : l'app se referme alors toute seule.
   ========================================= */

import { apiFetch } from '../../system/api'

export const CODE_LENGTH = 6

// Réponse de /api/imperial :
// { status: 'none' | 'active' | 'suspended' | 'revoked', unlocked, client? }
let state = null

export async function loadImperial() {
  state = await apiFetch('/imperial')
  return state
}

export const getImperial = () => state

// Envoie le code au serveur. true = bon code. Lance une Error pour un autre refus.
export async function unlockImperial(code) {
  try {
    state = await apiFetch('/imperial/unlock', { method: 'POST', body: { code: String(code) } })
    return true
  } catch (error) {
    if (error.message === 'Code incorrect.') return false
    throw error
  }
}

// Le client devra retaper son code à la prochaine ouverture
export async function lockImperial() {
  state = await apiFetch('/imperial/lock', { method: 'POST' })
  return state
}
