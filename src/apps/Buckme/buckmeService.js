/* =========================================
   BUCKME — COUCHE DE DONNÉES
   -----------------------------------------
   Tout ce que Buckme lit ou écrit passe par ce fichier.
   Le compte, les soldes et l'historique viennent du SERVEUR (AfterBot) :
   c'est lui qui vérifie et exécute chaque virement, impossible de
   tricher depuis le navigateur.

   Les écrans lisent une copie gardée en mémoire (getAccount…), mise à
   jour par loadBuckme() et toutes les 30 secondes (startBuckmeSync).

   Restent dans ce navigateur : les contacts bancaires (bénéficiaires).

   Les montants sont en CENTIMES (nombres entiers) : 12,50 $ => 1250.

   Commandes Discord du banquier :
   - /banque ouvrir-compte : déverrouille Buckme pour un joueur ;
   - /banque epargne-ouvrir : déverrouille son épargne ;
   - /banque crediter / debiter : dépôt ou retrait (salaire, espèces…).
   ========================================= */

import { getMyCard, contactName } from '../Phone/phoneService'
import { notify } from '../../system/systemService'
import { apiFetch, getProfile } from '../../system/api'
import { phoneStorage } from '../../system/phoneStorage'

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
    phoneStorage.setItem(key, JSON.stringify(value))
  } catch {
    console.warn('Buckme : stockage local plein')
  }
}

// Clés propres au joueur connecté (deux joueurs sur un même navigateur
// ne mélangent pas leurs contacts)
const playerKey = (name) => `afterphone.buckme.${getProfile()?.discordId || 'anon'}.${name}`

const newId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/* ---------- Règles du jeu (les mêmes que sur le serveur) ---------- */

// Paliers d'épargne (en dollars)
export const SAVINGS_TIERS = [25000, 100000, 500000, 1000000, 2000000]

// Plafond du compte courant (en dollars) : le solde ne peut jamais le dépasser
export const CURRENT_CEILING = 500000

// Montant maximum d'un virement (en dollars), pour éviter les fautes de frappe
export const MAX_TRANSFER = 10000000

// Avantages affichés sur la page Premium (texte libre, à adapter)
export const PREMIUM_PERKS = [
  {
    icon: '⚡',
    title: 'Virements instantanés',
    text: 'Vos virements partent immédiatement, sans frais.',
  },
  {
    icon: '💳',
    title: 'Carte Buckme Premium',
    text: 'La carte noire Buckme, reconnaissable entre toutes.',
  },
  {
    icon: '🐷',
    title: 'Compte épargne familial',
    text: 'Une épargne protégée avec des paliers de 25 000 $ à 2 000 000 $.',
  },
  {
    icon: '🤝',
    title: 'Banquier dédié',
    text: 'Un banquier Buckme gère l’ouverture de votre épargne.',
  },
]

/* ---------- Formatage ---------- */

// 1250 => « 12,50 $ » ; 500000 => « 5 000 $ »
export function formatMoney(cents, { sign = false } = {}) {
  const value = Math.abs(cents) / 100
  const text = value.toLocaleString('fr-FR', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })
  const prefix = sign ? (cents < 0 ? '− ' : '+ ') : cents < 0 ? '−' : ''
  return `${prefix}${text} $`
}

// « 0123456789 » => « 01 23 45 67 89 »
export function formatAccountNumber(number) {
  const digits = String(number || '').replace(/\D/g, '')
  return digits.match(/.{1,2}/g)?.join(' ') || digits
}

export function cleanAccountNumber(input) {
  return String(input || '').replace(/\D/g, '')
}

export function isValidAccountNumber(input) {
  return /^\d{10}$/.test(cleanAccountNumber(input))
}

// Texte du pavé numérique (« 12.5 ») => centimes (1250)
export function amountTextToCents(text) {
  const value = Number(text || 0)
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 100)
}

// « 1250.5 » affiché « 1 250,5 »
export function formatTypedAmount(text) {
  if (!text) return '0'
  const [whole, decimals] = text.split('.')
  const wholeText = Number(whole || 0).toLocaleString('fr-FR')
  return decimals !== undefined ? `${wholeText},${decimals}` : wholeText
}

/* ---------- Copie locale des données du serveur ---------- */

let state = null // dernière réponse de /api/buckme
const listeners = new Set()

export function onBuckmeChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Prévient d'un virement reçu depuis la dernière fois
function notifyIncoming(next) {
  const key = playerKey('lastSeenIncoming')
  const incoming = next.transactions.filter((tx) => tx.type === 'transfer_in')
  const lastSeen = read(key, null)
  const newest = incoming[0]?.id || 0
  if (lastSeen !== null) {
    incoming
      .filter((tx) => tx.id > lastSeen)
      .reverse()
      .forEach((tx) =>
        notify({
          app: 'buckme',
          title: 'Virement reçu',
          body: `${formatMoney(tx.amount)} de ${tx.label}`,
        }),
      )
  }
  if (lastSeen === null || newest > lastSeen) write(key, newest)
}

function setState(next) {
  state = next
  notifyIncoming(next)
  listeners.forEach((listener) => listener(state))
  return state
}

// Recharge le compte depuis le serveur
export async function loadBuckme() {
  return setState(await apiFetch('/buckme'))
}

// Rechargement régulier (virements reçus pendant que l'app est fermée)
let syncTimer = null
export function startBuckmeSync() {
  stopBuckmeSync()
  loadBuckme().catch(() => {})
  syncTimer = setInterval(() => loadBuckme().catch(() => {}), 30000)
}
export function stopBuckmeSync() {
  clearInterval(syncTimer)
  syncTimer = null
  state = null
}

export const isLoaded = () => state !== null

/* ---------- Compte ---------- */

export function getAccount() {
  if (state) return state
  return {
    accountNumber: getProfile()?.accountNumber || '',
    holder: '',
    unlocked: false,
    savingsUnlocked: false,
    currentBalance: 0,
    savingsBalance: 0,
    transactions: [],
  }
}

// Nom du titulaire (celui donné à /telephone)
export function getHolderName() {
  if (state?.holder) return state.holder
  const card = getMyCard()
  const name = `${card.firstName || ''} ${card.lastName || ''}`.trim()
  return name || 'Titulaire Buckme'
}

/* ---------- Historique ---------- */

// Types : 'transfer_out' (envoyé), 'transfer_in' (reçu),
// 'savings_deposit' (courant => épargne), 'staff_credit' / 'staff_debit' (banquier)
export function getTransactions() {
  return getAccount().transactions
}

/* ---------- Contacts bancaires (bénéficiaires, gardés sur ce navigateur) ---------- */

function readBeneficiaries() {
  const key = playerKey('beneficiaries')
  let list = read(key, null)
  if (list === null) {
    // Reprend les contacts enregistrés avant la connexion au serveur
    list = read('afterphone.buckme.beneficiaries', [])
    write(key, list)
  }
  return list
}

export function getBeneficiaries() {
  return readBeneficiaries().sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export function findBeneficiaryByAccount(accountNumber) {
  const clean = cleanAccountNumber(accountNumber)
  return readBeneficiaries().find((b) => b.accountNumber === clean) || null
}

export function saveBeneficiary({ id, name, accountNumber, phone = '' }) {
  const clean = cleanAccountNumber(accountNumber)
  if (!isValidAccountNumber(clean)) {
    throw new Error('Le numéro de compte doit contenir 10 chiffres.')
  }
  if (clean === getAccount().accountNumber) {
    throw new Error('C’est votre propre numéro de compte.')
  }
  const list = readBeneficiaries()
  const duplicate = list.find((b) => b.accountNumber === clean && b.id !== id)
  if (duplicate) {
    throw new Error(`Ce compte est déjà enregistré (${duplicate.name}).`)
  }
  const beneficiary = {
    id: id || newId(),
    name: name.trim() || formatAccountNumber(clean),
    accountNumber: clean,
    phone,
    createdAt: Date.now(),
  }
  write(
    playerKey('beneficiaries'),
    id ? list.map((b) => (b.id === id ? beneficiary : b)) : [...list, beneficiary],
  )
  return beneficiary
}

export function deleteBeneficiary(id) {
  write(
    playerKey('beneficiaries'),
    readBeneficiaries().filter((b) => b.id !== id),
  )
}

// Contacts de l'app Téléphone, pour pré-remplir un bénéficiaire
export { getContacts as getPhoneContacts } from '../Phone/phoneService'
export { contactName }

// Demande au serveur à qui appartient un numéro de compte.
// Renvoie { name, kind } ou lance une Error (« n'existe pas »…).
export async function lookupAccount(accountNumber) {
  return apiFetch(`/accounts/${cleanAccountNumber(accountNumber)}`)
}

/* ---------- Virements ---------- */

// Vérification rapide avant d'envoyer (le serveur revérifie tout).
// Renvoie un message d'erreur ou null.
export function checkTransfer({ amountCents, toAccount }) {
  const account = getAccount()
  if (!account.unlocked) return 'Votre compte Buckme est verrouillé.'
  if (!amountCents || amountCents <= 0) return 'Saisissez un montant.'
  if (amountCents > MAX_TRANSFER * 100) {
    return `Un virement ne peut pas dépasser ${formatMoney(MAX_TRANSFER * 100)}.`
  }
  if (amountCents > account.currentBalance) return 'Solde insuffisant.'
  if (toAccount !== undefined) {
    if (!isValidAccountNumber(toAccount)) {
      return 'Le numéro de compte doit contenir 10 chiffres.'
    }
    if (cleanAccountNumber(toAccount) === account.accountNumber) {
      return 'Vous ne pouvez pas vous faire un virement à vous-même.'
    }
  }
  return null
}

// Combien le compte courant peut encore recevoir (en centimes)
export function currentRoomLeft() {
  return Math.max(CURRENT_CEILING * 100 - getAccount().currentBalance, 0)
}

// Envoie le virement au serveur, qui débite et crédite en une seule fois.
// Toujours depuis le compte courant : l'épargne n'est JAMAIS transférable.
export async function sendTransfer({ amountCents, toAccount, note = '' }) {
  const error = checkTransfer({ amountCents, toAccount })
  if (error) throw new Error(error)
  const next = setState(
    await apiFetch('/buckme/transfer', {
      method: 'POST',
      body: { toAccount: cleanAccountNumber(toAccount), amountCents, note: note.trim() },
    }),
  )
  return next.transactions.find((tx) => tx.type === 'transfer_out') || null
}

/* ---------- Épargne ---------- */

export function getSavingsTierInfo(savingsCents) {
  const dollars = savingsCents / 100
  const reached = SAVINGS_TIERS.filter((tier) => dollars >= tier)
  const next = SAVINGS_TIERS.find((tier) => dollars < tier) || null
  const previous = reached.length ? reached[reached.length - 1] : 0
  const progress = next
    ? Math.min(((dollars - previous) / (next - previous)) * 100, 100)
    : 100
  return { reached, next, previous, progress }
}

// Seul mouvement possible : compte courant => épargne, si le banquier a
// déverrouillé l'épargne. Aucun retrait ni virement depuis l'épargne.
export async function depositToSavings(amountCents) {
  if (!getAccount().savingsUnlocked) {
    throw new Error('Votre compte épargne est verrouillé.')
  }
  const error = checkTransfer({ amountCents })
  if (error) throw new Error(error)
  return setState(await apiFetch('/buckme/savings', { method: 'POST', body: { amountCents } }))
}
