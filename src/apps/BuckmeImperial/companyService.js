/* =========================================
   BUCK ME IMPERIAL — ESPACE ENTREPRISE (données)
   -----------------------------------------
   Une entreprise a son propre compte, séparé de celui de ses dirigeants.
   On y entre avec le code de l'entreprise (donné par le banquier à
   l'administrateur principal). Ce que chacun voit et peut faire dépend
   de ses permissions : le serveur revérifie tout à chaque action.
   ========================================= */

import { apiFetch } from '../../system/api'

// Réponse de /api/imperial/company/:id :
// { company, me, perms, balance?, transactions?, statements, cards, spending?,
//   requests?, members?, contracts?, messages, unreadMessages }
let state = null

export const getCompany = () => state

export async function loadCompany(id) {
  state = await apiFetch(`/imperial/company/${id}`)
  return state
}

// true = bon code ; lance une Error pour un autre refus
export async function unlockCompany(id, code) {
  try {
    state = await apiFetch(`/imperial/company/${id}/unlock`, { method: 'POST', body: { code: String(code) } })
    return true
  } catch (error) {
    if (error.message === 'Code incorrect.') return false
    throw error
  }
}

export async function lockCompany() {
  await apiFetch('/imperial/company/lock', { method: 'POST' })
  state = null
}

export const forgetCompany = () => {
  state = null
}

// Le joueur a-t-il ce droit ? (l'administrateur principal les a tous)
export const can = (perm) => Boolean(state && (state.me.admin || state.me.perms.includes(perm)))

async function act(path, body) {
  state = await apiFetch(`/imperial/company/${state.company.id}${path}`, { method: 'POST', body })
  return state
}

/* ---------- Opérations ---------- */

export const companyTransactions = () => state?.transactions || []

export function companyTransfer({ amountCents, toAccount, note = '' }) {
  return act('/transfer', { toAccount: String(toAccount).replace(/\D/g, ''), amountCents, note: note.trim() })
}

/* ---------- Collaborateurs (administrateur principal) ---------- */

// Rôles proposés (texte libre côté serveur)
export const ROLES = [
  'Directeur général',
  'Directeur financier',
  'Responsable administratif',
  'Responsable des achats',
  'Collaborateur autorisé',
]

export const addMember = (data) => act('/members', data)
export const updateMember = (memberId, data) => act(`/members/${memberId}`, data)
export const removeMember = (memberId) => act(`/members/${memberId}/remove`, {})

/* ---------- Cartes IMPERIAL SOVEREIGN ---------- */

export const setCardStatus = (cardId, action) => act(`/cards/${cardId}/status`, { action })
export const setCardLimits = (cardId, data) => act(`/cards/${cardId}/limits`, data)
// data : { holderId, role, payLimit?, withdrawLimit? }
export const requestCard = (data) => act('/requests', data)

/* ---------- Contrats, messagerie ---------- */

export const contractOp = (contractId, type, amountCents) => act(`/contracts/${contractId}/op`, { type, amountCents })
export const sendCompanyMessage = (body) => act('/messages', { body })

export async function markCompanyRead() {
  if (!state?.unreadMessages) return state
  return act('/messages/read', {})
}
