/* =========================================
   BUCKME — CE QUE LA BANQUE SUIT POUR LE JOUEUR
   Autres comptes (Pro, Impérial), cartes, crédits, factures à payer,
   séquestres et Score Buck. Tout vient d'AfterBot (/api/bank/me).
   ========================================= */

import { apiFetch } from '../../system/api'
import { loadBuckme } from './buckmeService'

let state = null
const listeners = new Set()

export function onBankChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setState(next) {
  state = next
  listeners.forEach((listener) => listener(state))
  return state
}

export const getBank = () => state

export async function loadBank() {
  return setState(await apiFetch('/bank/me'))
}

// Après un paiement : le compte courant change aussi
async function after(promise) {
  const out = await promise
  setState(out)
  loadBuckme().catch(() => {})
  return out
}

export const payInvoice = (id) => after(apiFetch(`/bank/invoices/${Number(id)}/pay`, { method: 'POST', body: {} }))

export const repayLoan = (id, amountCents = null) =>
  after(apiFetch(`/bank/loans/${Number(id)}/repay`, { method: 'POST', body: amountCents ? { amountCents } : {} }))

export const LOAN_HEALTH = {
  ok: { label: 'À jour', tone: 'is-ok' },
  grace: { label: 'Échéance dépassée', tone: 'is-warn' },
  late: { label: 'En retard', tone: 'is-late' },
  paid: { label: 'Remboursé', tone: 'is-done' },
  seized: { label: 'Saisi', tone: 'is-late' },
}

const dayFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
export const dayText = (ms) => (ms ? dayFormat.format(ms) : '—')
