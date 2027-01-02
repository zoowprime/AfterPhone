import { useCallback, useEffect, useState } from 'react'
import { rpLive } from '../panelApi'

/* =========================================
   EN DIRECT DANS LE PANEL (joueur en jeu)
   Un seul appel qui attend les nouveautés : messages /me et /do, invitations
   à regarder une opération, fouille en cours, alertes du VDPD (AfterBot panelActionRoutes.js).
   - now()        heure du serveur (l'horloge du joueur peut être décalée)
   - unseen       messages des autres pas encore vus (pastille sur Actions)
   - seenId       dernier message vu dans le chat
   - setWatching  le chat est affiché : ses messages comptent comme vus
   ========================================= */

// dispatch : cercles de la carte du VDPD (null si le joueur n'est pas agent) ; custody : { jail, cuffed } ; traced : mon téléphone est localisé
// news : annonces du gouvernement et nouvelles lois des 6 dernières heures
// requests : habitants (PNJ) qui ont besoin de mon entreprise
// received : objets donnés par d'autres joueurs, tant que je n'ai pas appuyé sur la croix
// emergencies : urgences de l'hôpital (null si je n'y travaille pas) ; coma : je suis dans le coma ; awake : je viens d'en sortir
const EMPTY = { messages: [], invites: [], frisk: null, alerts: [], dispatch: null, custody: null, traced: null, emergencies: null, coma: null, awake: null, news: [], requests: [], received: [], me: '', lifeMs: 45000 }

export function usePanelLive(enabled) {
  const [data, setData] = useState(EMPTY)
  const [offset, setOffset] = useState(0)
  const [watching, setWatching] = useState(false)
  const [seenId, setSeenId] = useState(0)

  useEffect(() => {
    if (!enabled) return undefined
    const stop = new AbortController()
    const run = async () => {
      let after = ''
      let failures = 0
      while (!stop.signal.aborted) {
        try {
          const d = await rpLive(after, stop.signal)
          after = d.cursor
          failures = 0
          setOffset(d.now - Date.now())
          setData({ ...EMPTY, ...d })
        } catch {
          if (stop.signal.aborted) return
          failures += 1
          await new Promise((r) => setTimeout(r, Math.min(15000, 1000 * 2 ** failures)))
        }
      }
    }
    run()
    return () => {
      stop.abort()
      setData(EMPTY)
    }
  }, [enabled])

  const now = useCallback(() => Date.now() + offset, [offset])

  // Ce qui expire disparaît à l'heure, même sans nouvelle du serveur
  const [, expire] = useState(0)
  const { frisk, messages, alerts, traced, emergencies, coma, awake, requests } = data
  useEffect(() => {
    const at = now()
    const next = Math.min(...[frisk, traced, coma, awake, ...messages, ...alerts, ...requests, ...(emergencies?.list || [])].filter((x) => x && x.expiresAt > at).map((x) => x.expiresAt))
    if (!Number.isFinite(next)) return undefined
    const t = setTimeout(() => expire((n) => n + 1), next - at + 30)
    return () => clearTimeout(t)
  })

  const alive = messages.filter((m) => m.expiresAt > now())
  const last = messages.length ? messages[messages.length - 1].id : 0
  useEffect(() => {
    if (watching && last) setSeenId(last)
  }, [watching, last])

  return {
    ...data,
    messages: alive,
    alerts: alerts.filter((a) => a.expiresAt > now()),
    requests: requests.filter((r) => r.expiresAt > now()),
    frisk: frisk && frisk.expiresAt > now() ? frisk : null,
    traced: traced && traced.expiresAt > now() ? traced : null,
    emergencies: emergencies && { ...emergencies, list: emergencies.list.filter((e) => e.expiresAt > now()) },
    coma: coma && coma.expiresAt > now() ? coma : null,
    awake: awake && awake.expiresAt > now() ? awake : null,
    now,
    seenId,
    watching,
    setWatching,
    unseen: watching ? 0 : alive.filter((m) => m.authorId !== data.me && m.id > seenId).length,
  }
}

// Secondes restantes avant une date du serveur (se met à jour toute seule)
export function useSecondsLeft(expiresAt, now) {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(t)
  }, [])
  return Math.max(0, Math.ceil((expiresAt - now()) / 1000))
}

export const clockText = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`)
