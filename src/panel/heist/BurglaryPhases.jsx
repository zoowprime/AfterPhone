import { useMemo, useRef, useState } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock, useSpace } from '../../minigames/hooks'
import { LIME, RED, bar, clamp01, edgeFlash, label, popTexts, ring, timeBar, useHudWidth } from '../../minigames/hud'
import { PINS, WIRES, glassScene, lockScene, rummageScene, wiresScene } from '../../minigames/scenes/burglary'
import { PINK, TEAL, alarmed, pop, say, useEnd } from './phaseKit'

/* =========================================
   CAMBRIOLAGE ET VOL DE VÉHICULE — les gestes en 3D
   Mêmes règles que HeistPhases : { game, playing, alarmAt, onDone(score) }, rythme calme.
   Au-delà du temps donné, le geste est raté mais peut être recommencé.
   ========================================= */

const shuffle = (list) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/* ---------- Crocheter la serrure ---------- */

const LOCKING = { rise: 1 / 1900, zone: 0.2, miss: 13, limit: 45000 }

export function LockPhase({ game, playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const [zones] = useState(() => Array.from({ length: PINS }, () => 0.38 + Math.random() * 0.36))
  const lift = useRef(0)
  const at = useRef(0) // goupille en cours
  const held = useRef(false)
  const misses = useRef(0)
  const flash = useRef(0)
  const pops = useRef([])
  const view = useRef(null)
  const color = game.kind === 'car' ? game.color || 'violet' : null
  const build = useMemo(() => lockScene(zones, color), [zones, color])

  const miss = (text) => {
    held.current = false
    lift.current = 0
    misses.current++
    flash.current = 1
    pop(pops.current, view.current.pin(at.current), text, false)
  }
  const down = () => {
    if (clock.started && !end.over && view.current) held.current = true
  }
  const up = () => {
    if (!held.current || end.over) return
    held.current = false
    const err = lift.current - zones[at.current]
    if (Math.abs(err) > LOCKING.zone / 2) {
      // Un simple effleurement ne compte pas comme une erreur
      if (lift.current < 0.12) lift.current = 0
      else miss(err < 0 ? 'Trop bas' : 'Trop haut')
      return
    }
    view.current.click(at.current)
    pop(pops.current, view.current.pin(at.current), 'Clic', true)
    at.current++
    lift.current = 0
    if (at.current === PINS) end.stop(performance.now())
  }
  useSpace(down, up)

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    const t = clock.tick(playing, now)
    if (t >= LOCKING.limit) end.stop(now)
    if (held.current && !end.over) {
      lift.current += dt * 1000 * LOCKING.rise
      if (lift.current >= 1) miss('Trop haut')
    }
    const ok = at.current === PINS
    scene.update({ lifts: zones.map((z, i) => (i < at.current ? z : i === at.current ? lift.current : 0)), at: at.current, over: end.over, ok, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 1400, ok ? Math.max(45, 100 - misses.current * LOCKING.miss) : at.current * 8)
    flash.current = Math.max(0, flash.current - dt * 2)
    if (t < 0) return
    edgeFlash(ctx, rig, RED, flash.current * 0.25)
    popTexts(ctx, pops.current, now, 900, 23)
    if (end.over) {
      say(ctx, rig, ok ? 'Serrure ouverte' : 'La serrure résiste', ok ? LIME : '#ffb3b3')
      return
    }
    // Jauge : la hauteur de la goupille, avec la zone où la lâcher
    const bw = Math.min(440, rig.W - 60)
    const x = (rig.W - bw) / 2
    const z = zones[at.current]
    bar(ctx, x, 40, bw, 14, 0)
    ctx.fillStyle = 'rgba(126,227,107,0.5)'
    ctx.beginPath()
    ctx.roundRect(x + (z - LOCKING.zone / 2) * bw, 35, LOCKING.zone * bw, 24, 8)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(x + clamp01(lift.current) * bw - 4, 29, 8, 36, 4)
    ctx.fill()
    say(ctx, rig, `Goupille ${at.current + 1} sur ${PINS} : maintiens, puis relâche dans la zone verte`)
    timeBar(ctx, rig, 1 - t / LOCKING.limit, t > LOCKING.limit * 0.75 ? RED : PINK)
  }
  return <Stage build={build} frame={frame} w={w} onDown={down} cursor="pointer" />
}

/* ---------- Fouiller à la lampe ---------- */

const SEARCHING = 24000

export function RummagePhase({ game, playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const taken = useRef(new Set())
  const pops = useRef([])
  const view = useRef(null)
  const kind = game.kind === 'bedroom' ? 'bedroom' : 'living'
  const build = useMemo(() => rummageScene(kind), [kind])

  // Le plus proche du doigt, s'il est éclairé
  const take = (p, scene) => {
    scene.aim(p.x, p.y)
    if (!clock.started || end.over) return
    const near = Array.from({ length: scene.count }, (_, i) => i)
      .filter((i) => !taken.current.has(i) && scene.lit(i))
      .map((i) => ({ i, q: scene.at(i) }))
      .map((o) => ({ ...o, d: Math.hypot(o.q.x - p.x, o.q.y - p.y) }))
      .sort((a, b) => a.d - b.d)[0]
    if (!near || near.d > 62) return
    taken.current.add(near.i)
    scene.take(near.i)
    pop(pops.current, near.q, 'Dans le sac', true)
    if (taken.current.size === scene.count) end.stop(performance.now())
  }

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    const t = clock.tick(playing, now)
    if (t >= SEARCHING) end.stop(now)
    scene.update({ alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 1000, (taken.current.size / scene.count) * 100)
    if (t < 0) return
    popTexts(ctx, pops.current, now, 900, 21)
    if (end.over) {
      say(ctx, rig, 'Rien d’autre à prendre ici', LIME)
      return
    }
    say(ctx, rig, `Éclaire le tiroir et touche ce qui a de la valeur : ${taken.current.size} sur ${scene.count}`)
    timeBar(ctx, rig, 1 - t / SEARCHING, PINK)
  }
  return <Stage build={build} frame={frame} w={w} onDown={take} onMove={(p, scene) => scene.aim(p.x, p.y)} cursor="crosshair" />
}

/* ---------- Casser la vitre ---------- */

const HITS = 3

export function GlassPhase({ game, playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const hits = useRef([])
  const last = useRef(-9999)
  const pops = useRef([])
  const view = useRef(null)
  const [points] = useState(() => shuffle([-0.7, 0, 0.7]).map((x) => ({ x: x + (Math.random() - 0.5) * 0.3, y: (Math.random() - 0.5) * 1.1 })))
  const build = useMemo(() => glassScene(game.tool, game.color), [game.tool, game.color])

  const hit = (p) => {
    const scene = view.current
    if (!clock.started || !scene || end.over || clock.ms() < last.current + 450) return
    const i = hits.current.length
    const q = scene.spot(points[i])
    const d = p ? Math.hypot(p.x - q.x, p.y - q.y) : 0
    if (d > 110) return
    last.current = clock.ms()
    hits.current.push(d < 34 ? 1 : 0.7)
    scene.hit(points[i], i === HITS - 1)
    pop(pops.current, { x: q.x, y: q.y - 46 }, d < 34 ? 'En plein dessus' : 'Fissurée', true)
    if (hits.current.length === HITS) end.stop(performance.now())
  }
  useSpace(() => hit(null))

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    const t = clock.tick(playing, now)
    scene.update({ alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 1700, (hits.current.reduce((a, b) => a + b, 0) / HITS) * 100)
    if (t < 0) return
    popTexts(ctx, pops.current, now, 900, 22)
    if (end.over) {
      say(ctx, rig, 'La vitre est tombée', LIME)
      return
    }
    const q = scene.spot(points[hits.current.length])
    ring(ctx, q.x, q.y, 30 + Math.sin(now / 240) * 4, 1, PINK, 4)
    ring(ctx, q.x, q.y, 9, 1, '#ffffff', 3)
    say(ctx, rig, `Frappe le point faible (${hits.current.length + 1} sur ${HITS})`)
  }
  return <Stage build={build} frame={frame} w={w} onDown={hit} cursor="pointer" />
}

/* ---------- Brancher les fils ---------- */

const WIRING = { miss: 14, limit: 50000, crank: 1 / 2200, stall: 1 / 1500 }

export function WiresPhase({ playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const [order] = useState(() => shuffle(WIRES.map((_, i) => i)))
  const joined = useRef(new Set())
  const held = useRef(-1)
  const from = useRef(null) // point de départ du geste
  const pointer = useRef(null)
  const cranking = useRef(false)
  const crank = useRef(0)
  const misses = useRef(0)
  const flash = useRef(0)
  const pops = useRef([])
  const build = useMemo(() => wiresScene(order), [order])
  const all = () => joined.current.size === WIRES.length
  const closest = (p, spot) => {
    const c = WIRES.map((_, i) => i).filter((i) => !joined.current.has(i)).map((i) => ({ i, q: spot(i) })).map((o) => ({ ...o, d: Math.hypot(o.q.x - p.x, o.q.y - p.y) })).sort((a, b) => a.d - b.d)[0]
    return c && c.d < 74 ? c : null
  }
  const plugIn = (p, scene) => {
    const target = closest(p, scene.to)
    if (!target) return false
    if (target.i === held.current) {
      joined.current.add(target.i)
      scene.connect(target.i)
      pop(pops.current, target.q, 'Contact', true)
    } else {
      misses.current++
      flash.current = 1
      scene.zap(target.i)
      pop(pops.current, target.q, 'Court-circuit', false)
    }
    held.current = -1
    return true
  }
  const down = (p, scene) => {
    if (!clock.started || end.over) return
    pointer.current = p
    if (all()) {
      cranking.current = true
      return
    }
    // Deux façons de faire : glisser le fil, ou toucher le fil puis sa borne
    if (held.current >= 0 && plugIn(p, scene)) return
    held.current = closest(p, scene.from)?.i ?? -1
    from.current = p
  }
  const up = (p, scene) => {
    cranking.current = false
    if (held.current < 0 || !from.current || end.over) return
    const moved = Math.hypot(p.x - from.current.x, p.y - from.current.y) > 24
    from.current = null
    if (moved && !plugIn(p, scene)) held.current = -1
  }
  useSpace(
    () => {
      if (clock.started && !end.over && all()) cranking.current = true
    },
    () => {
      cranking.current = false
    },
  )

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    if (t >= WIRING.limit) end.stop(now)
    if (!end.over && all()) {
      crank.current = clamp01(crank.current + dt * 1000 * (cranking.current ? WIRING.crank : -WIRING.stall))
      if (crank.current >= 1) end.stop(now)
    }
    const ok = crank.current >= 1
    scene.update({ held: held.current, p: pointer.current, crank: crank.current, over: end.over, ok, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 1600, ok ? Math.max(45, 100 - misses.current * WIRING.miss) : joined.current.size * 8)
    flash.current = Math.max(0, flash.current - dt * 2)
    if (t < 0) return
    edgeFlash(ctx, rig, RED, flash.current * 0.3)
    // Lettres : les paires se reconnaissent sans les couleurs
    WIRES.forEach(([color, letter], i) => {
      if (joined.current.has(i)) return
      const a = scene.from(i)
      const b = scene.to(i)
      if (held.current !== i) ring(ctx, a.x, a.y, 20, 1, color, 3, 'rgba(0,0,0,0)')
      else ring(ctx, b.x, b.y, 24 + Math.sin(now / 200) * 3, 1, '#ffffff', 3, 'rgba(0,0,0,0)')
      label(ctx, letter, a.x - 40, a.y - 22, { size: 18, weight: 800, color })
      label(ctx, letter, b.x + 40, b.y - 22, { size: 18, weight: 800, color })
    })
    popTexts(ctx, pops.current, now, 900, 22)
    if (end.over) {
      say(ctx, rig, ok ? 'Le moteur tourne' : 'Le moteur ne prend pas', ok ? LIME : '#ffb3b3')
      return
    }
    if (all()) {
      const bw = Math.min(360, rig.W - 80)
      bar(ctx, (rig.W - bw) / 2, rig.H - 104, bw, 14, crank.current, PINK)
      say(ctx, rig, 'Maintiens pour lancer le démarreur', TEAL)
    } else say(ctx, rig, held.current >= 0 ? 'Amène-le sur la borne de la même couleur' : 'Attrape un fil à gauche et relie-le à sa couleur')
    timeBar(ctx, rig, 1 - t / WIRING.limit, t > WIRING.limit * 0.75 ? RED : PINK)
  }
  return <Stage build={build} frame={frame} w={w} onDown={down} onMove={(p) => { pointer.current = p }} onUp={up} cursor="grab" />
}
