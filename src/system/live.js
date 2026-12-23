/* =========================================
   TEMPS RÉEL (liaison directe avec le serveur AfterBot)
   -----------------------------------------
   Une requête /api/live reste ouverte : le serveur y répond dès qu'il se
   passe quelque chose pour ce joueur (message, appel, AirDrop, Snapmatic…).
   Les apps s'abonnent avec onLive('messages', (data) => …).
   'reset' est envoyé au démarrage et après une coupure : chaque app
   recharge alors tout depuis le serveur.
   ========================================= */

import { apiFetch } from './api'

const handlers = new Map() // type -> Set(fonction)
let session = 0 // change à chaque start/stop : arrête l'ancienne boucle

export function onLive(type, handler) {
  if (!handlers.has(type)) handlers.set(type, new Set())
  handlers.get(type).add(handler)
  return () => handlers.get(type).delete(handler)
}

function dispatch(type, data) {
  for (const handler of handlers.get(type) || []) {
    try {
      handler(data)
    } catch (err) {
      console.error('After Phone : erreur temps réel', err)
    }
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function startLive() {
  const mine = ++session
  let boot = ''
  let cursor = -1
  ;(async () => {
    while (mine === session) {
      try {
        const r = await apiFetch(`/live?boot=${boot}&after=${cursor}`)
        if (mine !== session) return
        boot = r.boot
        cursor = r.cursor
        if (r.reset) dispatch('reset', {})
        for (const event of r.events) dispatch(event.type, event.data)
      } catch (err) {
        if (mine !== session) return
        // Déconnecté : on arrête ; coupure réseau : on réessaie
        if (/plus connecté/.test(err.message)) return
        // Plus de téléphone sur soi : le panel le referme
        if (err.code === 'phone_lost' || err.code === 'handset_gone') return
        await wait(3000)
      }
    }
  })()
}

export function stopLive() {
  session += 1
}
