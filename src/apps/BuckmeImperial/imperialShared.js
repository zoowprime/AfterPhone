/* =========================================
   BUCK ME IMPERIAL — PETITS OUTILS PARTAGÉS (client et banquier)
   ========================================= */

import { useState } from 'react'
import { dollarsToCents } from './imperialService'

// Liens proposés pour une carte secondaire
export const RELATIONS = ['Conjoint', 'Membre de la famille', 'Assistant personnel', 'Collaborateur autorisé']

// Plafonds tapés par le banquier : vide = inchangé (ou valeur par défaut)
export function readLimits(pay, withdraw) {
  const p = dollarsToCents(pay)
  const w = dollarsToCents(withdraw)
  if (Number.isNaN(p) || Number.isNaN(w)) throw new Error('Montant invalide.')
  return { payLimit: p ?? undefined, withdrawLimit: w ?? undefined }
}

// Lance une action serveur : bouton occupé pendant l'envoi, message d'erreur sinon
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (fn, after) => {
    setBusy(true)
    setError('')
    try {
      await fn()
      after?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}
