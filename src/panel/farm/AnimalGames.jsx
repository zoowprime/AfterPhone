import { useEffect, useMemo, useRef } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock, useSpace } from '../../minigames/hooks'
import { LIME, RED, clamp01, glass, label, pill, popTexts, ring, timeBar, useHudWidth } from '../../minigames/hud'
import { cutScene, milkScene, shearScene } from '../../minigames/scenes/animals'
import { cutMinDuration, cutPos, cutRun, milkHits, milkMinDuration, shearEnd } from './animalRules'

/* =========================================
   FERME — mini-jeux de l'élevage en 3D : traite, tonte, découpe
   (le ramassage des œufs est dans PickGame.jsx). Les gestes bruts partent au
   serveur, qui rejoue les mêmes règles (animalRules.js) pour le score.
   ========================================= */

const TINT = '#1c140c'

/* ---------- Traite : le bon trayon, au rythme des gouttes ---------- */

const AHEAD = 1700 // ms visibles sur la piste

export function MilkPlay({ p, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const gestures = useRef([])
  const results = useRef({}) // n° du battement → points (affichage)
  const pulls = useRef([])
  const pops = useRef([])
  const done = useRef(false)
  const build = useMemo(() => milkScene(), [])

  const press = (side) => {
    if (!clock.started || done.current) return
    gestures.current.push([clock.ms(), side])
    // Aperçu local : même calcul que le serveur
    let gained = 0
    milkHits(p, gestures.current).points.forEach((pt, i) => {
      if (pt > 0 && results.current[i] === undefined) {
        results.current[i] = pt
        gained = pt
      }
    })
    pulls.current.push([side, gained > 0 ? 1 : 0])
    pops.current.push({ side, text: gained >= 0.95 ? 'Parfait' : gained > 0 ? 'Bien' : 'Raté', color: gained > 0 ? '#fff2b8' : RED, born: performance.now() })
  }
  const pressRef = useRef(press)
  pressRef.current = press
  useEffect(() => {
    const onKey = (e) => {
      const side = ['ArrowLeft', 'a', 'q'].includes(e.key) ? 0 : ['ArrowRight', 'd'].includes(e.key) ? 1 : -1
      if (side < 0 || e.repeat) return
      e.preventDefault()
      pressRef.current(side)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const last = p.list[p.list.length - 1].t
    if (t > Math.max(last + 900, milkMinDuration(p) + 600) && !done.current) {
      done.current = true
      onDone(gestures.current)
    }
    // Gouttes manquées
    p.list.forEach((b, i) => {
      if (results.current[i] === undefined && t > b.t + p.tolerance) results.current[i] = 0
    })
    pulls.current.splice(0).forEach(([side, ok]) => scene.pull(side, ok))
    scene.update({ level: Object.values(results.current).reduce((s, x) => s + x, 0) / p.list.length }, dt)
    if (t < 0) return

    // Piste : une ligne par main, les gouttes glissent vers le cercle
    const x0 = 20
    const x1 = rig.W - 20
    const hit = x0 + 66
    glass(ctx, x0, 60, x1 - x0, 92, 20, { tint: TINT })
    for (const side of [0, 1]) {
      const y = 84 + side * 44
      ctx.fillStyle = 'rgba(255,255,255,0.1)'
      ctx.fillRect(hit, y - 1, x1 - hit - 14, 2)
      label(ctx, side ? '→' : '←', x0 + 24, y, { size: 20, weight: 800 })
      const recent = pops.current.some((f) => f.side === side && now - f.born < 160)
      ring(ctx, hit, y, recent ? 18 : 15, 1, recent ? LIME : '#ffe2a8', 3)
    }
    p.list.forEach((b, i) => {
      const left = b.t - t
      if (results.current[i] !== undefined || left > AHEAD) return
      const x = hit + (left / AHEAD) * (x1 - hit - 20)
      const y = 84 + b.side * 44
      const g = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 11)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(1, '#d8dde6')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(x - 17, y)
      ctx.quadraticCurveTo(x - 6, y - 10, x + 1, y - 10)
      ctx.arc(x + 1, y, 10, -Math.PI / 2, Math.PI / 2)
      ctx.quadraticCurveTo(x - 6, y + 10, x - 17, y)
      ctx.fill()
    })
    pops.current.forEach((f) => Object.assign(f, scene.side(f.side)))
    popTexts(ctx, pops.current, now, 800, 22)
    pill(ctx, 'Gauche ou droite, au rythme des gouttes', rig.W / 2, 32, { tint: TINT, size: 14, max: rig.W - 32 })
    timeBar(ctx, rig, 1 - t / last)
  }

  return <Stage build={build} frame={frame} w={w} onDown={(pos, scene, rig) => press(pos.x < rig.W / 2 ? 0 : 1)} cursor="pointer" />
}

/* ---------- Tonte : appuyer dans la laine, relâcher à la sortie ---------- */

export function ShearPlay({ p, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const gestures = useRef([])
  const holding = useRef(null)
  const done = useRef(false)
  const build = useMemo(() => shearScene(p), [p])

  const down = () => {
    if (clock.started && !done.current && holding.current === null) holding.current = clock.ms()
  }
  const up = () => {
    if (holding.current === null) return
    gestures.current.push([holding.current, clock.ms()])
    holding.current = null
  }
  useSpace(down, up)

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const end = shearEnd(p)
    if (t > end + 600 && !done.current) {
      up()
      done.current = true
      onDone(gestures.current)
    }
    const active = t < 0 ? 0 : p.list.findIndex((s) => t >= s.start - p.gap && t <= s.start + s.dur)
    const s = p.list[Math.max(0, active)]
    const f = active < 0 ? 0 : clamp01((t - s.start) / s.dur)
    const on = holding.current !== null
    scene.update({ band: active, f, on, shearing: on && t >= s.start && f >= s.a - 0.04 && f <= s.b + 0.04, idle: t < 0 || active < 0 }, dt)
    if (t < 0) return

    if (active >= 0) {
      for (const [at, text, color] of [[s.a, 'Appuie', '#a9ffb4'], [s.b, 'Relâche', '#ffe39a']]) {
        const q = scene.mark(active, at, 0.62)
        pill(ctx, text, q.x, q.y, { size: 11.5, color, tint: TINT, alpha: 0.72 })
      }
    }
    const inWool = active >= 0 && t >= s.start && f >= s.a && f <= s.b
    pill(ctx, active < 0 ? 'Tonte terminée' : `Bande ${active + 1} / ${p.list.length} · ${inWool ? (on ? 'continue' : 'appuie !') : on ? 'relâche !' : 'attends la laine'}`, rig.W / 2, 34, { tint: TINT, color: active >= 0 && inWool !== on ? '#ffd79a' : '#f4fbfa' })
    timeBar(ctx, rig, 1 - t / end)
  }

  return <Stage build={build} frame={frame} w={w} onDown={down} cursor="pointer" />
}

/* ---------- Découpe : couper quand la lame passe sur la marque dorée ---------- */

export function CutPlay({ p, species, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const presses = useRef([])
  const pops = useRef([])
  const done = useRef(false)
  const build = useMemo(() => cutScene(p, species), [p, species])

  const cut = () => {
    if (!clock.started || done.current) return
    const before = cutRun(p, presses.current).filter((c) => c.t !== null).length
    presses.current.push(clock.ms())
    const cuts = cutRun(p, presses.current).map((c, i) => ({ ...c, i })).filter((c) => c.t !== null)
    if (cuts.length === before) return
    const last = cuts[cuts.length - 1]
    pops.current.push({ i: last.i, text: last.pts >= 0.95 ? 'Net !' : last.pts >= 0.5 ? 'Bien' : 'De travers', color: last.pts >= 0.5 ? '#fff2b8' : RED, born: performance.now() })
  }
  useSpace(cut)

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const run = cutRun(p, presses.current)
    // Trait en cours : le premier non coupé dont le départ est passé
    const active = t < 0 ? -1 : run.findIndex((c) => c.t === null && t >= c.start && t <= c.start + p.timeout)
    const finished = run.every((c) => c.t !== null || t > c.start + p.timeout)
    const lastT = Math.max(0, ...run.map((c) => c.t || 0))
    if (finished && t > Math.max(lastT + 900, cutMinDuration(p) + 700) && !done.current) {
      done.current = true
      onDone(presses.current)
    }
    const pos = active < 0 ? 0.5 : cutPos(p, active, t - run[active].start)
    scene.update({ active, pos, cuts: run.map((c) => c.t !== null), idle: t < 0 }, dt)
    if (t < 0) return

    pops.current.forEach((f) => Object.assign(f, scene.point(f.i)))
    popTexts(ctx, pops.current, now, 900, 22)
    pill(ctx, finished ? 'Découpe terminée' : `Coupe ${Math.min(run.filter((c) => c.t !== null).length + 1, run.length)} / ${run.length}`, rig.W / 2, 34, { tint: TINT })
    // Même mesure en grand : lame blanche, marque dorée
    if (active >= 0) {
      const bw = Math.min(320, rig.W - 60)
      const x = (rig.W - bw) / 2
      const y = rig.H - 40
      const target = p.list[active].target
      glass(ctx, x - 14, y - 16, bw + 28, 32, 16, { tint: TINT })
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      ctx.beginPath()
      ctx.roundRect(x, y - 3, bw, 6, 3)
      ctx.fill()
      ctx.fillStyle = 'rgba(255, 197, 61, 0.35)'
      ctx.fillRect(x + (target - p.tolerance / 2) * bw, y - 6, p.tolerance * bw, 12)
      ctx.fillStyle = '#ffc53d'
      ctx.fillRect(x + (target - p.perfect) * bw, y - 8, p.perfect * 2 * bw, 16)
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.roundRect(x + clamp01(pos) * bw - 2, y - 12, 4, 24, 2)
      ctx.fill()
    }
  }

  return <Stage build={build} frame={frame} w={w} onDown={cut} cursor="pointer" />
}
