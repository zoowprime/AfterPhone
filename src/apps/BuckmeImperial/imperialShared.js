/* =========================================
   BUCK ME IMPERIAL — PETITS OUTILS PARTAGÉS (client et banquier)
   ========================================= */

import { useState } from 'react'

// Liens proposés pour une carte secondaire
export const RELATIONS = ['Conjoint', 'Membre de la famille', 'Assistant personnel', 'Collaborateur autorisé']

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
