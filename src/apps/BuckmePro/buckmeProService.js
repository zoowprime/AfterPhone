/* =========================================
   BUCKME PRO — COUCHE DE DONNÉES
   -----------------------------------------
   Tout ce que Buckme Pro lit ou écrit passe par ce fichier.
   Le compte entreprise, l'équipe et l'historique viennent du SERVEUR
   (AfterBot), qui vérifie chaque virement et chaque code.

   Montants en CENTIMES (nombres entiers) comme dans Buckme : 12,50 $ => 1250.

   Qui fait quoi :
   - le banquier crée le compte entreprise sur Discord
     (/banque pro-creer) : le PATRON reçoit en MP le numéro du compte
     et un code d'accès à 6 chiffres ;
   - le patron tape ce code pour ouvrir l'app ; lui seul peut ajouter des
     membres (par leur numéro 555-XXXX) ou leur retirer l'accès ;
   - les membres ouvrent l'app sans code (ils sont reconnus par Discord) ;
   - patron ET membres peuvent faire des virements depuis le compte
     entreprise vers n'importe quel numéro de compte.

   Restent dans ce navigateur : les bénéficiaires du compte entreprise.
   ========================================= */

import {
  MAX_TRANSFER,
  cleanAccountNumber,
  formatAccountNumber,
  formatMoney,
  isValidAccountNumber,
  loadBuckme,
} from '../Buckme/buckmeService'
import { normalizeNumber } from '../Phone/phoneService'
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
    console.warn('Buckme Pro : stockage local plein')
  }
}

const beneficiariesKey = () =>
  `afterphone.buckmepro.${getProfile()?.discordId || 'anon'}.beneficiaries`

const newId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/* ---------- Règles du jeu ---------- */

// Plafond du compte entreprise (en dollars)
export const COMPANY_CEILING = 1500000

export const ACCESS_CODE_LENGTH = 6

/* ---------- Copie locale des données du serveur ---------- */

// Réponse de /api/pro : { hasCompany, role, unlocked, company, members, transactions }
let state = null

function setState(next) {
  state = next
  return state
}

export async function loadPro() {
  return setState(await apiFetch('/pro'))
}

// Le joueur a-t-il accès à un compte entreprise ? (après loadPro)
export const hasCompany = () => Boolean(state?.hasCompany)

/* ---------- Compte entreprise ---------- */

// null tant que l'app n'est pas ouverte (ou sans compte entreprise)
export function getCompany() {
  return state?.unlocked ? state.company : null
}

/* ---------- Accès (code + rôle) ---------- */

export function isUnlocked() {
  return Boolean(state?.unlocked)
}

// Envoie le code à 6 chiffres au serveur. true = l'app s'ouvre.
// Lance une Error si le serveur refuse pour une autre raison (trop d'essais…).
export async function verifyAccessCode(code) {
  try {
    setState(await apiFetch('/pro/unlock', { method: 'POST', body: { code: String(code) } }))
    return true
  } catch (error) {
    if (error.message === 'Code incorrect.') return false
    throw error
  }
}

// Le patron devra retaper le code la prochaine fois
export async function lockApp() {
  setState(await apiFetch('/pro/lock', { method: 'POST' }))
}

// 'boss' (patron) ou 'member' (membre ajouté par le patron)
export function getMyRole() {
  return state?.role === 'member' ? 'member' : 'boss'
}

export const isBoss = () => getMyRole() === 'boss'

/* ---------- Équipe ---------- */

export function getMembers() {
  return state?.members || []
}

export function isMemberPhone(phone) {
  const clean = normalizeNumber(phone) || phone
  return getMembers().some((m) => m.phone === clean)
}

// Seul le patron peut ajouter quelqu'un, par son numéro 555-XXXX.
// Le serveur retrouve le joueur qui a ce numéro et lui donne l'accès.
export async function addMember({ phone }) {
  if (!isBoss()) throw new Error('Seul le patron peut ajouter des membres.')
  const clean = normalizeNumber(phone)
  if (!clean) throw new Error('Ce contact n’a pas de numéro valide (555-XXXX).')
  if (clean === state?.company?.owner?.phone) throw new Error('Vous êtes déjà le patron.')
  return setState(await apiFetch('/pro/members', { method: 'POST', body: { phone: clean } }))
}

// Seul le patron peut retirer l'accès d'un membre.
export async function removeMember(id) {
  if (!isBoss()) throw new Error('Seul le patron peut retirer un membre.')
  return setState(await apiFetch(`/pro/members/${encodeURIComponent(id)}`, { method: 'DELETE' }))
}

/* ---------- Plafond ---------- */

export function companyRoomLeft() {
  const company = getCompany()
  return company ? Math.max(COMPANY_CEILING * 100 - company.balance, 0) : 0
}

/* ---------- Historique ---------- */

// Types : 'transfer_out' (envoyé), 'transfer_in' (reçu),
// 'staff_credit' / 'staff_debit' (banquier)
export function getTransactions() {
  return state?.transactions || []
}

/* ---------- Bénéficiaires du compte entreprise ---------- */

export function getBeneficiaries() {
  return read(beneficiariesKey(), []).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export function findBeneficiaryByAccount(accountNumber) {
  const clean = cleanAccountNumber(accountNumber)
  return read(beneficiariesKey(), []).find((b) => b.accountNumber === clean) || null
}

export function saveBeneficiary({ name, accountNumber }) {
  const clean = cleanAccountNumber(accountNumber)
  if (!isValidAccountNumber(clean)) throw new Error('Le numéro de compte doit contenir 10 chiffres.')
  const list = read(beneficiariesKey(), [])
  const existing = list.find((b) => b.accountNumber === clean)
  if (existing) return existing
  const beneficiary = {
    id: newId(),
    name: name.trim() || formatAccountNumber(clean),
    accountNumber: clean,
    createdAt: Date.now(),
  }
  write(beneficiariesKey(), [...list, beneficiary])
  return beneficiary
}

/* ---------- Virements depuis le compte entreprise ---------- */

// Vérification rapide avant d'envoyer (le serveur revérifie tout).
export function checkTransfer({ amountCents, toAccount }) {
  const company = getCompany()
  if (!company) return 'Aucun compte entreprise.'
  if (!amountCents || amountCents <= 0) return 'Saisissez un montant.'
  if (amountCents > MAX_TRANSFER * 100) {
    return `Un virement ne peut pas dépasser ${formatMoney(MAX_TRANSFER * 100)}.`
  }
  if (amountCents > company.balance) return 'Solde de l’entreprise insuffisant.'
  if (toAccount !== undefined) {
    const clean = cleanAccountNumber(toAccount)
    if (!isValidAccountNumber(clean)) return 'Le numéro de compte doit contenir 10 chiffres.'
    if (clean === company.accountNumber) {
      return 'C’est le numéro du compte entreprise lui-même.'
    }
  }
  return null
}

// Le serveur débite le compte entreprise et crédite le destinataire en
// une seule fois, avec le nom de la personne qui a fait le virement.
export async function sendTransfer({ amountCents, toAccount, note = '' }) {
  const error = checkTransfer({ amountCents, toAccount })
  if (error) throw new Error(error)
  const next = setState(
    await apiFetch('/pro/transfer', {
      method: 'POST',
      body: { toAccount: cleanAccountNumber(toAccount), amountCents, note: note.trim() },
    }),
  )
  // Si l'argent part vers mon propre compte Buckme, il se met à jour
  loadBuckme().catch(() => {})
  return next.transactions.find((tx) => tx.type === 'transfer_out') || null
}
