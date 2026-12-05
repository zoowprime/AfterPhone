/* =========================================
   BUCK ME IMPERIAL — ESPACE BANQUIER (données)
   -----------------------------------------
   Réservé aux banquiers nommés sur Discord (/imperial banquier-ajouter),
   avec leur propre code à 6 chiffres. Le serveur revérifie tout, écrit
   chaque action dans le journal d'audit, et refuse qu'un banquier touche
   à son propre dossier.
   ========================================= */

import { apiFetch } from '../../system/api'

// { banker, unlocked, me?, stats?, clients?, requests?, audit? }
let state = null

export async function loadBanker() {
  state = await apiFetch('/imperial/banker')
  return state
}

export const getBanker = () => state

// true = bon code ; lance une Error pour un autre refus
export async function unlockBanker(code) {
  try {
    state = await apiFetch('/imperial/banker/unlock', { method: 'POST', body: { code: String(code) } })
    return true
  } catch (error) {
    if (error.message === 'Code incorrect.') return false
    throw error
  }
}

export async function lockBanker() {
  state = await apiFetch('/imperial/banker/lock', { method: 'POST' })
  return state
}

/* ---------- Dossiers clients ---------- */

// Dossier ouvert : { client, transactions, cards, requests, audit }
const files = new Map()
export const getFile = (clientId) => files.get(clientId) || null

export async function loadFile(clientId) {
  const file = await apiFetch(`/imperial/banker/clients/${encodeURIComponent(clientId)}`)
  files.set(clientId, file)
  return file
}

// Toutes les actions sur un dossier renvoient le dossier à jour
async function fileAction(clientId, path, body) {
  const file = await apiFetch(path, { method: 'POST', body })
  files.set(clientId, file)
  loadBanker().catch(() => {})
  return file
}

const base = (clientId) => `/imperial/banker/clients/${encodeURIComponent(clientId)}`

export const setClientStatus = (clientId, action, note) => fileAction(clientId, `${base(clientId)}/status`, { action, note })
export const newClientCode = (clientId, note) => fileAction(clientId, `${base(clientId)}/code`, { note })
export const moveMoney = (clientId, { credit, amountCents, reason }) =>
  fileAction(clientId, `${base(clientId)}/move`, { credit, amountCents, reason })
export const createCard = (clientId, data) => fileAction(clientId, `${base(clientId)}/cards`, data)
export const setCardLimits = (clientId, cardId, data) => fileAction(clientId, `/imperial/banker/cards/${cardId}/limits`, data)
export const setCardStatus = (clientId, cardId, action, note) =>
  fileAction(clientId, `/imperial/banker/cards/${cardId}/status`, { action, note })

// Nouveau client par son téléphone. Renvoie { clientId, sent, code? }
export async function activateClient(phone, note) {
  const result = await apiFetch('/imperial/banker/clients', { method: 'POST', body: { phone, note } })
  state = result
  return { clientId: result.clientId, sent: result.sent, code: result.code }
}

/* ---------- Demandes ---------- */

export async function handleRequest(requestId, { accept, payLimit, withdrawLimit, note }) {
  state = await apiFetch(`/imperial/banker/requests/${requestId}`, {
    method: 'POST',
    body: { accept, payLimit, withdrawLimit, note },
  })
  return state
}

/* ---------- Journal d'audit ---------- */

// { audit, more } ; before = id de la dernière ligne déjà affichée
export function loadAudit({ clientId = '', before = 0 } = {}) {
  const params = new URLSearchParams()
  if (clientId) params.set('client', clientId)
  if (before) params.set('before', String(before))
  return apiFetch(`/imperial/banker/audit?${params}`)
}

export const STATUS_ACTIONS = {
  active: [
    { action: 'suspend', label: 'Suspendre l’accès' },
    { action: 'revoke', label: 'Révoquer définitivement', danger: true },
  ],
  suspended: [
    { action: 'reactivate', label: 'Réactiver l’accès' },
    { action: 'revoke', label: 'Révoquer définitivement', danger: true },
  ],
  revoked: [],
}

export const CARD_ACTIONS = {
  active: [
    { action: 'suspend', label: 'Suspendre la carte' },
    { action: 'disable', label: 'Désactiver définitivement', danger: true },
  ],
  blocked: [
    { action: 'suspend', label: 'Suspendre la carte' },
    { action: 'disable', label: 'Désactiver définitivement', danger: true },
  ],
  suspended: [
    { action: 'reactivate', label: 'Réactiver la carte' },
    { action: 'disable', label: 'Désactiver définitivement', danger: true },
  ],
}

/* ---------- Contrats (épargne, crédit, placement) ---------- */

// data : { kind, title, conditions, endDate, amountCents, totalDueCents, note }
export const openContract = (clientId, data) => fileAction(clientId, `${base(clientId)}/contracts`, data)
export const contractAction = (clientId, contractId, { type, amountCents, note }) =>
  fileAction(clientId, `/imperial/banker/contracts/${contractId}/op`, { type, amountCents, note })
export const closeContract = (clientId, contractId, note) =>
  fileAction(clientId, `/imperial/banker/contracts/${contractId}/close`, { note })

// Opérations proposées au banquier, par type de contrat
export const BANKER_OPS = {
  savings: [
    { type: 'deposit', label: 'Versement depuis le compte' },
    { type: 'withdraw', label: 'Retrait vers le compte' },
    { type: 'interest', label: 'Intérêts négociés' },
  ],
  loan: [
    { type: 'repay', label: 'Remboursement depuis le compte' },
    { type: 'adjust_up', label: 'Ajuster à la hausse' },
    { type: 'adjust_down', label: 'Ajuster à la baisse' },
  ],
  investment: [
    { type: 'deposit', label: 'Versement depuis le compte' },
    { type: 'value_up', label: 'Revaloriser (hausse)' },
    { type: 'value_down', label: 'Revaloriser (baisse)' },
  ],
}

/* ---------- Messagerie ---------- */

export const loadConversations = () => apiFetch('/imperial/banker/messages')
export const loadThread = (clientId) => apiFetch(`/imperial/banker/messages/${encodeURIComponent(clientId)}`)
export const sendBankerMessage = (clientId, body) =>
  apiFetch(`/imperial/banker/messages/${encodeURIComponent(clientId)}`, { method: 'POST', body: { body } })

/* ---------- Entreprises ---------- */

// Dossier entreprise ouvert : { company, members, transactions, cards, spending, requests, contracts, audit, perms }
const companyFiles = new Map()
export const getCompanyFile = (companyId) => companyFiles.get(companyId) || null

export async function loadCompanyFile(companyId) {
  const file = await apiFetch(`/imperial/banker/companies/${companyId}`)
  companyFiles.set(companyId, file)
  return file
}

async function companyAction(companyId, path, body) {
  const file = await apiFetch(path, { method: 'POST', body })
  companyFiles.set(companyId, file)
  loadBanker().catch(() => {})
  return file
}

const cbase = (companyId) => `/imperial/banker/companies/${companyId}`

// data : { name, registration, legalRep, sector, adminPhone, advisor, note }. Renvoie { companyId, sent, code? }
export async function createCompany(data) {
  const result = await apiFetch('/imperial/banker/companies', { method: 'POST', body: data })
  state = result
  return { companyId: result.companyId, sent: result.sent, code: result.code }
}

export const updateCompanyInfo = (companyId, data) => companyAction(companyId, `${cbase(companyId)}/info`, data)
export const setCompanyStatus = (companyId, action, note) => companyAction(companyId, `${cbase(companyId)}/status`, { action, note })
export const newCompanyCode = (companyId, note) => companyAction(companyId, `${cbase(companyId)}/code`, { note })
export const setCompanyAdmin = (companyId, phone, note) => companyAction(companyId, `${cbase(companyId)}/admin`, { phone, note })
export const moveCompanyMoney = (companyId, { credit, amountCents, reason }) =>
  companyAction(companyId, `${cbase(companyId)}/move`, { credit, amountCents, reason })

export const addCompanyMember = (companyId, data) => companyAction(companyId, `${cbase(companyId)}/members`, data)
export const updateCompanyMember = (companyId, memberId, data) => companyAction(companyId, `${cbase(companyId)}/members/${memberId}`, data)
export const removeCompanyMember = (companyId, memberId, note) =>
  companyAction(companyId, `${cbase(companyId)}/members/${memberId}/remove`, { note })

export const createSovereignCard = (companyId, data) => companyAction(companyId, `${cbase(companyId)}/cards`, data)
export const setSovereignLimits = (companyId, cardId, data) => companyAction(companyId, `/imperial/banker/company-cards/${cardId}/limits`, data)
export const setSovereignStatus = (companyId, cardId, action, note) =>
  companyAction(companyId, `/imperial/banker/company-cards/${cardId}/status`, { action, note })

export async function handleCompanyRequest(requestId, { accept, payLimit, withdrawLimit, note }) {
  state = await apiFetch(`/imperial/banker/company-requests/${requestId}`, {
    method: 'POST',
    body: { accept, payLimit, withdrawLimit, note },
  })
  return state
}

export const openCompanyContract = (companyId, data) => companyAction(companyId, `${cbase(companyId)}/contracts`, data)
export const companyContractAction = (companyId, contractId, { type, amountCents, note }) =>
  companyAction(companyId, `/imperial/banker/company-contracts/${contractId}/op`, { type, amountCents, note })
export const closeCompanyContract = (companyId, contractId, note) =>
  companyAction(companyId, `/imperial/banker/company-contracts/${contractId}/close`, { note })

export const loadCompanyThread = (companyId) => apiFetch(`/imperial/banker/company-messages/${companyId}`)
export const sendCompanyBankerMessage = (companyId, body) =>
  apiFetch(`/imperial/banker/company-messages/${companyId}`, { method: 'POST', body: { body } })

// Cartes SOVEREIGN : actions du banquier selon le statut
export const SOVEREIGN_ACTIONS = {
  active: [
    { action: 'suspend', label: 'Suspendre la carte' },
    { action: 'disable', label: 'Désactiver définitivement', danger: true },
  ],
  blocked: [
    { action: 'suspend', label: 'Suspendre la carte' },
    { action: 'disable', label: 'Désactiver définitivement', danger: true },
  ],
  suspended: [
    { action: 'reactivate', label: 'Réactiver la carte' },
    { action: 'disable', label: 'Désactiver définitivement', danger: true },
  ],
}

// Le banquier fait-il partie de cette entreprise ? (il ne peut alors rien y faire)
export function isMyCompany(file) {
  const me = state?.me?.id
  return file.company.adminId === me || file.members.some((m) => m.id === me)
}
