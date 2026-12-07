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

/* ---------- Compte Imperial (séparé du compte Buckme) ---------- */

// Montants en CENTIMES, affichés en dollars américains : $1,250,000.00
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatUSD(cents, { sign = false } = {}) {
  const text = usd.format(Math.abs(cents) / 100)
  if (sign) return `${cents < 0 ? '−' : '+'} ${text}`
  return cents < 0 ? `−${text}` : text
}

export const formatAccount = (number) => String(number || '').match(/.{1,2}/g)?.join(' ') || ''

export const getClientInfo = () => state?.client || null
export const getAccount = () => state?.account || null
export const getTransactions = () => state?.transactions || []

// Catégories pour les filtres de l'historique
export const CATEGORIES = [
  { id: 'all', label: 'Tout' },
  { id: 'in', label: 'Reçus' },
  { id: 'out', label: 'Émis' },
  { id: 'card', label: 'Cartes' },
  { id: 'contracts', label: 'Contrats' },
  { id: 'bank', label: 'Dépôts et retraits' },
]

export function categoryOf(tx) {
  // Entre compte entreprise et compte personnel : selon le sens
  if (tx.type === 'company_to_personal' || tx.type === 'personal_to_company') return tx.amount > 0 ? 'in' : 'out'
  if (tx.type === 'transfer_in') return 'in'
  if (tx.type === 'transfer_out') return 'out'
  if (tx.type === 'card_payment' || tx.type === 'card_withdrawal') return 'card'
  if (tx.type === 'contract_in' || tx.type === 'contract_out') return 'contracts'
  return 'bank'
}

// cards : les cartes du compte affiché (par défaut, celles du client connecté)
export function describe(tx, cards = getCards()) {
  switch (tx.type) {
    case 'transfer_in':
      return { title: tx.counterpart?.name || 'Virement reçu', kind: 'Virement reçu' }
    case 'transfer_out':
      return { title: tx.counterpart?.name || 'Virement émis', kind: `Virement émis${tx.by?.name && tx.by.role ? ` · ${tx.by.name}` : ''}` }
    // Séparation des patrimoines : ces virements restent des opérations à part
    case 'company_to_personal':
      return tx.amount < 0
        ? { title: tx.counterpart?.name || 'Compte personnel', kind: `Vers un compte personnel${tx.by?.name ? ` · ${tx.by.name}` : ''}` }
        : { title: tx.counterpart?.name || 'Compte entreprise', kind: 'Depuis votre entreprise' }
    case 'personal_to_company':
      return tx.amount < 0
        ? { title: tx.counterpart?.name || 'Entreprise', kind: 'Apport à votre entreprise' }
        : { title: tx.counterpart?.name || 'Apport personnel', kind: 'Apport personnel d’un dirigeant' }
    case 'card_payment':
      return { title: tx.counterpart?.name || 'Paiement par carte', kind: `Carte •••• ${cardLast4(tx.cardId, cards)}${tx.by?.name ? ` · ${tx.by.name}` : ''}` }
    case 'card_withdrawal':
      return { title: 'Retrait d’espèces', kind: `Carte •••• ${cardLast4(tx.cardId, cards)}${tx.by?.name ? ` · ${tx.by.name}` : ''}` }
    case 'contract_in':
      return { title: tx.label || 'Contrat', kind: `${tx.counterpart?.name || 'Contrat'} → compte` }
    case 'contract_out':
      return { title: tx.label || 'Contrat', kind: `Compte → ${tx.counterpart?.name || 'contrat'}` }
    case 'atm_deposit':
      return { title: 'Dépôt ATM', kind: `Distributeur Winchester · espèces${tx.by?.name ? ` · ${tx.by.name}` : ''}` }
    case 'atm_withdrawal':
      return { title: 'Retrait ATM', kind: `Distributeur Winchester · espèces${tx.by?.name ? ` · ${tx.by.name}` : ''}` }
    case 'bank_fee':
      return { title: tx.label || 'Abonnement', kind: 'Prélèvement Banque Winchester' }
    case 'loan_out':
      return { title: tx.label || 'Crédit', kind: 'Crédit versé par la Banque Winchester' }
    case 'loan_repay':
      return { title: tx.label || 'Remboursement', kind: 'Remboursement de crédit' }
    case 'payroll_out':
      return { title: tx.label || 'Paie', kind: 'Paie groupée des employés' }
    case 'payroll_in':
      return { title: tx.label || 'Salaire', kind: 'Salaire versé' }
    case 'invoice_in':
      return { title: tx.label || 'Facture encaissée', kind: tx.counterpart?.name ? `Payée par ${tx.counterpart.name}` : 'Facture encaissée' }
    case 'invoice_out':
      return { title: tx.label || 'Facture payée', kind: tx.counterpart?.name ? `Payée à ${tx.counterpart.name}` : 'Facture payée' }
    case 'escrow_hold':
      return { title: tx.label || 'Séquestre', kind: 'Fonds bloqués chez la banque' }
    case 'escrow_release':
      return { title: tx.label || 'Séquestre libéré', kind: 'Fonds libérés par la banque' }
    case 'escrow_refund':
      return { title: tx.label || 'Séquestre annulé', kind: 'Remboursement du séquestre' }
    case 'credit_line':
      return { title: tx.label || 'Ligne de trésorerie', kind: 'Tirage sur la ligne de trésorerie' }
    case 'credit_line_repay':
      return { title: tx.label || 'Ligne de trésorerie', kind: 'Remboursement de la ligne' }
    case 'staff_credit':
      return { title: tx.label || 'Dépôt', kind: 'Dépôt Banque Winchester' }
    case 'staff_debit':
      return { title: tx.label || 'Retrait', kind: 'Retrait Banque Winchester' }
    default:
      return { title: tx.label || 'Opération', kind: 'Opération' }
  }
}

// Derniers destinataires (tirés de l'historique réel, sans doublon)
export function recentRecipients(limit = 6, txs = getTransactions()) {
  const seen = new Set()
  const out = []
  for (const tx of txs) {
    const number = tx.counterpart?.accountNumber
    if (tx.amount >= 0 || !['transfer_out', 'company_to_personal', 'personal_to_company'].includes(tx.type) || !number || seen.has(number)) continue
    seen.add(number)
    out.push({ name: tx.counterpart.name, accountNumber: number })
    if (out.length >= limit) break
  }
  return out
}

// Qui possède ce numéro ? { name, kind } ou Error
export async function lookupAccount(number) {
  return apiFetch(`/accounts/${String(number).replace(/\D/g, '')}`)
}

// Vérification rapide (le serveur revérifie tout). Message d'erreur ou null.
export function checkTransfer({ amountCents, toAccount }) {
  const account = getAccount()
  if (!account) return 'Compte indisponible.'
  if (!amountCents || amountCents <= 0) return 'Saisissez un montant.'
  if (amountCents > account.balance) return 'Solde insuffisant.'
  const clean = String(toAccount || '').replace(/\D/g, '')
  if (!/^\d{10}$/.test(clean)) return 'Le numéro de compte doit contenir 10 chiffres.'
  if (clean === account.number) return 'C’est le numéro de votre compte Imperial.'
  return null
}

// Virement gratuit : le serveur débite et crédite en une seule fois
export async function sendTransfer({ amountCents, toAccount, note = '' }) {
  const error = checkTransfer({ amountCents, toAccount })
  if (error) throw new Error(error)
  state = await apiFetch('/imperial/transfer', {
    method: 'POST',
    body: { toAccount: String(toAccount).replace(/\D/g, ''), amountCents, note: note.trim() },
  })
  return state.transactions.find((tx) => tx.type === 'transfer_out') || null
}

/* ---------- Évolution du solde et relevés ---------- */

const DAY = 86400000

// Solde de fin de journée sur les `days` derniers jours (pour le graphique)
// txs : plus récent d'abord ; par défaut le compte Imperial personnel
export function balanceSeries(days = 30, txs = getTransactions(), balance = getAccount()?.balance || 0) {
  const end = new Date()
  end.setHours(23, 59, 59, 999)
  const points = []
  let index = 0
  let current = balance
  for (let d = 0; d < days; d++) {
    const dayEnd = end.getTime() - d * DAY
    // Défait les opérations passées après la fin de ce jour
    while (index < txs.length && txs[index].at > dayEnd) {
      current = txs[index].balanceAfter - txs[index].amount
      index++
    }
    points.unshift({ at: dayEnd, balance: current })
  }
  return points
}

// Entrées et sorties d'une période
export function flows(fromMs, toMs = Infinity, txs = getTransactions()) {
  let incoming = 0
  let outgoing = 0
  for (const tx of txs) {
    if (tx.at < fromMs || tx.at >= toMs) continue
    if (tx.amount > 0) incoming += tx.amount
    else outgoing -= tx.amount
  }
  return { incoming, outgoing }
}

export const monthStart = (date = new Date()) => new Date(date.getFullYear(), date.getMonth(), 1).getTime()

// Relevés : un par mois depuis l'ouverture du compte (le plus récent d'abord)
export function statements(txs = getTransactions(), since = getClientInfo()?.activatedAt) {
  if (!since) return []
  const list = []
  const first = new Date(since)
  let cursor = new Date()
  for (;;) {
    const from = monthStart(cursor)
    const to = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1).getTime()
    const inMonth = txs.filter((tx) => tx.at >= from && tx.at < to)
    const before = txs.find((tx) => tx.at < from)
    const opening = before ? before.balanceAfter : 0
    const closing = inMonth.length ? inMonth[0].balanceAfter : opening
    list.push({ from, to, opening, closing, transactions: inMonth, ...flows(from, to, txs) })
    if (from <= monthStart(first)) break
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1)
  }
  return list
}

/* ---------- Cartes IMPERIAL NOIR ---------- */

export const getCards = () => state?.cards || []
export const getRequests = () => state?.requests || []
const cardLast4 = (id, cards = getCards()) => cards.find((c) => c.id === id)?.last4 || '····'

// Statuts où la carte ne servira plus jamais
export const isFinal = (card) => card.status === 'lost' || card.status === 'disabled'

export const cardTransactions = (cardId) => getTransactions().filter((tx) => tx.cardId === cardId)

// Blocage temporaire (le client peut débloquer lui-même)
export async function blockCard(cardId, blocked) {
  state = await apiFetch(`/imperial/cards/${cardId}/block`, { method: 'POST', body: { blocked } })
  return state
}

// Carte perdue ou compromise : définitif, la banque reçoit une demande de remplacement
export async function reportLost(cardId) {
  state = await apiFetch(`/imperial/cards/${cardId}/lost`, { method: 'POST' })
  return state
}

// kind : new_card | secondary_card | limits | disable_card
export async function sendRequest(kind, data = {}) {
  state = await apiFetch('/imperial/requests', { method: 'POST', body: { kind, ...data } })
  return state
}

export const REQUEST_STATUS = { pending: 'En attente', done: 'Acceptée', refused: 'Refusée' }

// Montant tapé (« 1,500 » / « 1500.50 ») => centimes, ou null si vide
export function dollarsToCents(text) {
  let clean = String(text ?? '').replace(/\s/g, '')
  if (!clean) return null
  clean = clean.includes('.') ? clean.replace(/,/g, '') : clean.replace(',', '.')
  const value = Number(clean)
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : NaN
}

/* ---------- Contrats négociés (épargne, crédit, placement) ---------- */
// Aucun taux n'est affiché : chaque contrat a ses conditions, négociées avec le banquier.

export const getContracts = () => state?.contracts || []
export const activeContracts = () => getContracts().filter((c) => c.status === 'active')

// Totaux pour la synthèse : { savings, loan, investment }
export function contractTotals() {
  const totals = { savings: 0, loan: 0, investment: 0 }
  for (const c of activeContracts()) totals[c.kind] += c.balance
  return totals
}

// type : 'deposit' (épargne, placement) | 'repay' (crédit)
export async function contractOp(contractId, type, amountCents) {
  state = await apiFetch(`/imperial/contracts/${contractId}/op`, { method: 'POST', body: { type, amountCents } })
  return state
}

/* ---------- Messagerie avec la Banque Winchester ---------- */

export const getMessages = () => state?.messages || []
export const unreadMessages = () => state?.unreadMessages || 0

export async function sendMessage(body) {
  state = await apiFetch('/imperial/messages', { method: 'POST', body: { body } })
  return state
}

export async function markMessagesRead() {
  if (!unreadMessages()) return state
  state = await apiFetch('/imperial/messages/read', { method: 'POST' })
  return state
}
