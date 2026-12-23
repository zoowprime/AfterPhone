import { useEffect, useMemo, useRef, useState } from 'react'
import { hospitalSurgeryOp, theatreWatch } from '../panelApi'

/* =========================================
   OPÉRATION EN DIRECT
   - useTheatreTape (chirurgien) : note les gestes et les envoie par petits
     paquets, seulement s'il y a des spectateurs.
   - useTheatreReplay (spectateur) : reçoit ces gestes et les rejoue avec un peu
     de retard (DELAY), pour que le mouvement reste fluide malgré le réseau.
   Un geste : [t, 'm' | 'd', x, y] · [t, 'u'] · [t, 'k', touche]
   Côté serveur : AfterBot src/actions/theatre.js.
   ========================================= */

const SEND_MS = 300
const IDLE_MS = 2500 // rien de neuf : on demande quand même qui regarde
const MOVE_MS = 40
const DELAY = 900

const nothing = () => {}
export const NO_TAPE = { move: nothing, mark: nothing, down: nothing, up: nothing, key: nothing, time: nothing }

/* ---------- Chirurgien ---------- */

// live : { companyId, surgeryId, guests } ou null (pas de spectateur, mode test)
export function useTheatreTape(live, step, stage) {
  const [guests, setGuests] = useState(live?.guests || [])
  const box = useRef({ events: [], t: 0, moved: -1e9, step: 0 })
  const tape = useMemo(() => {
    const push = (...e) => box.current.events.push(e)
    const xy = (at) => [Math.round(at.x), Math.round(at.y)]
    return {
      move(t, at) {
        if (t - box.current.moved < MOVE_MS) return
        box.current.moved = t
        push(t, 'm', ...xy(at))
      },
      // Point qui compte (bout du tracé) : jamais sauté
      mark: (t, at) => push(Math.round(t), 'm', ...xy(at)),
      down: (t, at) => push(t, 'd', ...xy(at)),
      up: (t) => push(t, 'u'),
      key: (t, k) => push(t, 'k', k),
      time: (t) => {
        box.current.t = Math.round(t)
      },
    }
  }, [])

  // Changement d'étape : la file d'envoi garde l'ordre (fin d'une phase, puis début de la suivante)
  const queue = useRef([])
  const on = Boolean(live)
  useEffect(() => {
    if (!on) return
    const b = box.current
    if (b.step !== step) box.current = { events: [], t: 0, moved: -1e9, step }
    const over = stage === 'between' || stage === 'sending'
    queue.current.push({ step, stage, t: box.current.t, events: box.current.events.splice(0), done: over })
  }, [on, step, stage])

  const companyId = live?.companyId
  const surgeryId = live?.surgeryId
  useEffect(() => {
    if (!on) return undefined
    let busy = false
    let stopped = false
    let lastSent = 0
    const tick = async () => {
      if (busy || stopped) return
      const b = box.current
      const quiet = !queue.current.length && !b.events.length && !b.live
      if (quiet && performance.now() - lastSent < IDLE_MS) return
      const body = queue.current.shift() || { step: b.step, stage: undefined, t: b.t, events: b.events.splice(0) }
      busy = true
      lastSent = performance.now()
      try {
        const out = await hospitalSurgeryOp(companyId, surgeryId, 'live', body)
        if (!stopped) setGuests(out.guests)
      } catch (e) {
        // Coupure : le paquet repart au prochain passage. Refus du serveur : l'opération est finie, on arrête.
        if (!e.status || e.status >= 500) queue.current.unshift(body)
        else stopped = true
      } finally {
        busy = false
      }
    }
    const timer = setInterval(tick, SEND_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [on, companyId, surgeryId])

  // En jeu : le temps avance même sans geste (le spectateur doit voir le chrono)
  useEffect(() => {
    box.current.live = on && stage === 'play'
  }, [on, stage, step])

  return { tape: on ? tape : NO_TAPE, guests }
}

/* ---------- Spectateur ---------- */

// Horloge et gestes d'une phase, même forme que useClock (minigames/hooks.js)
let made = 0
function makeReplay() {
  const r = { events: [], t: 0, at: 0, over: false, cursor: 0, pos: -1, last: 0 }
  return {
    id: ++made,
    receive(events, t, over) {
      r.events.push(...events)
      if (t > r.t || !r.at) {
        r.t = Math.max(r.t, t)
        r.at = performance.now()
      }
      r.over ||= over
    },
    clock: {
      tick(playing, now) {
        if (!playing) return -1
        const target = r.t + (now - r.at) - DELAY
        if (r.pos < 0) r.pos = Math.max(0, Math.min(target, r.t)) // arrivé en cours de route : on rattrape
        else {
          const dt = Math.max(0, now - r.last)
          const gap = target - r.pos
          r.pos = gap > 3000 ? target : r.pos + dt * (1 + Math.max(-0.6, Math.min(1.5, gap / 800)))
        }
        r.last = now
        // Jamais plus loin que ce qu'on a reçu, sauf quand la phase est finie
        if (!r.over) r.pos = Math.min(r.pos, r.t)
        return r.pos
      },
      get started() {
        return r.pos >= 0
      },
      ms: () => Math.round(Math.max(0, r.pos)),
    },
    play(fn) {
      while (r.cursor < r.events.length && r.events[r.cursor][0] <= r.pos) fn(r.events[r.cursor++])
    },
    get count() {
      return r.events.length
    },
  }
}

export function useTheatreReplay(surgeryId) {
  const [view, setView] = useState(null) // dernier état reçu, sans les gestes
  const [error, setError] = useState('')
  const replays = useRef([])
  const [, bump] = useState(0)

  useEffect(() => {
    const stop = new AbortController()
    replays.current = []
    let after = ''
    let step = -1
    const run = async () => {
      let failures = 0
      while (!stop.signal.aborted) {
        try {
          const from = replays.current[step]?.count || 0
          const d = await theatreWatch(surgeryId, { after, step, from }, stop.signal)
          failures = 0
          after = d.version
          if (d.previous) replays.current[step]?.receive(d.previous.events, d.previous.t, true)
          // Nouvelle phase, ou phase recommencée (le chirurgien a rechargé sa page)
          const restarted = d.step === step && from > 0 && d.from === 0
          if (d.step !== step || restarted) {
            replays.current[d.step] = makeReplay()
            step = d.step
            bump((n) => n + 1)
          }
          replays.current[step].receive(d.events, d.t, d.done)
          setView({ ...d, events: undefined, previous: undefined })
          setError('')
          if (d.ended) return
        } catch (e) {
          if (stop.signal.aborted) return
          if (e.status === 400 || e.status === 423 || ++failures > 5) {
            setError(e.message)
            return
          }
          await new Promise((r) => setTimeout(r, 1000 * failures))
        }
      }
    }
    run()
    return () => stop.abort()
  }, [surgeryId])

  return { view, error, replayOf: (step) => replays.current[step] || null }
}
