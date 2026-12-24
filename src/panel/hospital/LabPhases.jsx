import { useMemo, useRef } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock, useSpace } from '../../minigames/hooks'
import { AMBER, LIME, RED, TEAL, bar, clamp01, edgeFlash, glass, label, pill, popTexts, ring, timeBar, turnArrow, useHudWidth } from '../../minigames/hud'
import { doseScene, grindScene, stirScene } from '../../minigames/scenes/lab'
import { doseZone, holdingAt, scoreDose, scoreGrind, scoreMix, unwrap, windowScore } from './labRules'

/* =========================================
   PRODUCTION DE MÉDICAMENTS — les trois phases en 3D
   Chaque phase reçoit { p, colors, name, playing, onDone(gestes, score local) }.
   Le décor est visible dès l'explication ; la partie démarre avec playing.
   Les gestes bruts partent au serveur, qui recalcule le score (labRules.js).
   ========================================= */

/* ---------- 1. Broyage : frapper quand l'anneau touche le mortier ---------- */

const RIM = 1.3 // rayon de l'anneau cible, au bord du mortier

export function GrindPhase({ p, colors, name, playing, onDone }) {
  const w = useHudWidth(720)
  const clock = useClock()
  const presses = useRef([])
  const results = useRef(Array(p.beats).fill(null)) // perfect | good | ok | miss
  const fx = useRef({ hitAt: -1e9, badAt: -1e9, labels: [], hits: [] })
  const done = useRef(false)
  const build = useMemo(() => grindScene(colors, { name }), [colors, name])

  const press = () => {
    if (!clock.started || done.current) return
    const t = clock.ms()
    const now = performance.now()
    presses.current.push(t)
    fx.current.hitAt = now
    // Coup le plus proche encore libre
    let best = -1
    let bestDt = Infinity
    for (let i = 0; i < p.beats; i++) {
      if (results.current[i]) continue
      const dt = Math.abs(t - (p.lead + i * p.interval))
      if (dt < bestDt) {
        best = i
        bestDt = dt
      }
    }
    if (best >= 0 && bestDt <= p.tolerance) {
      const r = bestDt < 100 ? 'perfect' : bestDt < 210 ? 'good' : 'ok'
      results.current[best] = r
      const [text, color] = { perfect: ['Parfait', TEAL], good: ['Bien', LIME], ok: ['Juste', AMBER] }[r]
      fx.current.labels.push({ text, color, born: now })
      fx.current.hits.push(r === 'perfect' ? 1 : 0.6)
    } else {
      fx.current.labels.push({ text: 'Hors rythme', color: RED, born: now })
      fx.current.badAt = now
      fx.current.hits.push(0.2)
    }
  }
  useSpace(press)

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    if (t >= 0) {
      for (let i = 0; i < p.beats; i++) {
        if (!results.current[i] && t > p.lead + i * p.interval + p.tolerance) {
          results.current[i] = 'miss'
          fx.current.badAt = now
          fx.current.labels.push({ text: 'Raté', color: RED, born: now })
        }
      }
      if (t > p.lead + (p.beats - 1) * p.interval + p.tolerance + 500 && !done.current) {
        done.current = true
        onDone({ grind: presses.current }, scoreGrind(p, presses.current))
      }
    }
    fx.current.hits.splice(0).forEach((power) => scene.hit(power))
    const rings = []
    if (t >= 0 && !done.current) {
      rings.push({ r: RIM, color: TEAL, alpha: 0.7 })
      for (let i = 0; i < p.beats; i++) {
        const left = p.lead + i * p.interval - t
        if (results.current[i] || left > 1500 || left < -p.tolerance) continue
        const close = Math.abs(left) < p.tolerance
        rings.push({ r: RIM + (Math.max(0, left) / 1500) * 1.9, color: close ? TEAL : '#ffffff', alpha: Math.min(1, (1500 - left) / 500) * (close ? 1 : 0.6) })
      }
    }
    const good = results.current.filter((r) => r && r !== 'miss').length
    scene.update({ progress: good / p.beats, hitAge: now - fx.current.hitAt, idle: t < 0 || done.current, rings }, dt)

    if (t < 0) return
    const cx = rig.W / 2
    const pw = p.beats * 26 + 24
    glass(ctx, cx - pw / 2, 16, pw, 34, 17)
    results.current.forEach((r, i) => {
      const x = cx + (i - (p.beats - 1) / 2) * 26
      ctx.beginPath()
      ctx.arc(x, 33, 6.5, 0, Math.PI * 2)
      if (r) {
        ctx.fillStyle = r === 'miss' ? RED : r === 'ok' ? AMBER : TEAL
        ctx.fill()
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'
        ctx.lineWidth = 1.5
        ctx.stroke()
      }
    })
    fx.current.labels.forEach((l) => Object.assign(l, { x: cx, y: rig.H * 0.32 }))
    popTexts(ctx, fx.current.labels, now, 800, 28)
    edgeFlash(ctx, rig, RED, 0.25 * (1 - (now - fx.current.badAt) / 600))
    if (t < p.lead - 600) pill(ctx, 'Prépare-toi…', cx, 76)
  }

  return <Stage build={build} frame={frame} w={w} onDown={press} cursor="pointer" />
}

/* ---------- 2. Dosage : garder le niveau dans la zone ---------- */

export function DosePhase({ p, colors, name, playing, onDone }) {
  const w = useHudWidth(720)
  const clock = useClock()
  const holds = useRef([])
  const down = useRef(null)
  const sim = useRef({ t: 0, g: 0, inside: 0, total: 0 })
  const done = useRef(false)
  const build = useMemo(() => doseScene(colors, { name }), [colors, name])

  const start = () => {
    if (clock.started && !done.current && down.current === null) down.current = clock.ms()
  }
  const stop = () => {
    if (down.current === null) return
    holds.current.push([down.current, clock.ms()])
    down.current = null
  }
  useSpace(start, stop)

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const s = sim.current
    const all = down.current === null ? holds.current : [...holds.current, [down.current, Infinity]]
    // Simulation à pas fixe (identique au serveur)
    while (s.t < Math.min(t, p.duration)) {
      s.g = clamp01(s.g + (holdingAt(all, s.t) ? p.up : -p.down) * (p.step / 1000))
      if (s.t >= 1000) {
        s.total++
        if (Math.abs(s.g - doseZone(p, s.t)) <= p.width / 2) s.inside++
      }
      s.t += p.step
    }
    if (t >= p.duration && !done.current) {
      stop()
      done.current = true
      const list = holds.current.map(([a, b]) => [a, Math.min(b, p.duration)])
      onDone({ dose: list }, scoreDose(p, list))
    }
    const holding = down.current !== null
    const zone = doseZone(p, Math.max(0, Math.min(t, p.duration)))
    const inside = Math.abs(s.g - zone) <= p.width / 2
    scene.update({ g: s.g, zone, width: p.width, holding, inside, idle: t < 0 }, dt)

    if (t < 0) return
    const x = rig.W - 164
    glass(ctx, x, 18, 146, 82, 16)
    label(ctx, 'DANS LA ZONE', x + 73, 38, { size: 10.5, color: '#a9c9c4', weight: 700, tracking: 1.2 })
    label(ctx, `${s.total ? Math.round((s.inside / s.total) * 100) : 0} %`, x + 73, 70, { size: 34, weight: 800, color: inside ? TEAL : '#f4fbfa' })
    if (!done.current) pill(ctx, t < 1000 ? 'Remplis jusqu’à la zone' : holding ? 'Tu verses…' : inside ? 'Dans la zone' : s.g < zone ? 'Verse encore' : 'Laisse descendre', rig.W / 2, rig.H - 48, { color: inside ? TEAL : '#f4fbfa' })
    timeBar(ctx, rig, 1 - t / p.duration, TEAL)
  }

  return <Stage build={build} frame={frame} w={w} onDown={start} cursor="pointer" />
}

/* ---------- 3. Mélange : tourner dans le bon sens, au bon rythme ---------- */

export function MixPhase({ p, colors, name, playing, onDone }) {
  const w = useHudWidth(720)
  const clock = useClock()
  const samples = useRef([])
  const pointer = useRef(null)
  const view = useRef({ ratio: 0, progress: 0 })
  const done = useRef(false)
  const build = useMemo(() => stirScene(colors, { name }), [colors, name])

  const move = (pos, scene, rig) => {
    const q = rig.ground(pos.x, pos.y, scene.height)
    pointer.current = { x: q.x, z: q.z }
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const v = view.current
    if (t >= 0) {
      // Échantillon toutes les 40 ms
      if (pointer.current && !done.current && t <= p.duration) {
        const last = samples.current[samples.current.length - 1]
        if (!last || t - last[0] >= 40) samples.current.push([Math.round(t), Math.atan2(pointer.current.z, pointer.current.x)])
      }
      if (t >= p.duration && !done.current) {
        done.current = true
        onDone({ mix: samples.current }, scoreMix(p, samples.current))
      }
      // Vitesse sur les 400 dernières ms et part du mélange déjà réussie
      const u = unwrap(p, samples.current.filter(([st]) => st >= t - 400))
      const target = (2 * Math.PI) / (p.turn / 1000)
      const speed = u.length >= 2 ? (u[u.length - 1][1] - u[0][1]) / ((u[u.length - 1][0] - u[0][0]) / 1000 || 1) : 0
      v.ratio += (speed / target - v.ratio) * (1 - Math.exp(-9 * dt))
      const full = unwrap(p, samples.current)
      let good = 0
      for (let s = 0; s + p.window <= Math.min(t, p.duration); s += p.window) good += windowScore(p, full, s)
      v.progress = good / Math.floor(p.duration / p.window)
    }
    const dir = p.clockwise ? 1 : -1
    const ok = v.ratio >= 0.65 && v.ratio <= 1.4
    const color = ok ? TEAL : v.ratio < -0.2 ? RED : AMBER
    scene.update({ pointer: pointer.current, speed: v.ratio * dir, progress: v.progress, guide: t >= 0 && !done.current ? color : null }, dt)

    if (t < 0) return
    if (!done.current) turnArrow(ctx, rig, { radius: 1.95, height: scene.height, clockwise: p.clockwise, now, color })
    pill(ctx, !pointer.current ? 'Pose la souris ou le doigt dans le bécher' : p.clockwise ? '↻  Sens horaire' : '↺  Sens antihoraire', rig.W / 2, 32, { max: rig.W - 40 })
    // Rythme (aiguille dans la zone verte) et homogénéité
    const bw = Math.min(380, rig.W - 32)
    const x = (rig.W - bw) / 2
    const y = rig.H - 92
    glass(ctx, x, y, bw, 62, 18)
    ring(ctx, x + 36, y + 31, 20, v.progress, TEAL, 5)
    label(ctx, `${Math.round(v.progress * 100)}`, x + 36, y + 32, { size: 14, weight: 800 })
    label(ctx, v.ratio < -0.2 ? 'Mauvais sens !' : v.ratio < 0.65 ? 'Plus vite' : v.ratio > 1.4 ? 'Moins vite' : 'Parfait', x + 76, y + 20, { size: 15, color, weight: 800, align: 'left' })
    const gx = x + 76
    const gw = bw - 100
    bar(ctx, gx, y + 38, gw, 8, 0)
    ctx.fillStyle = 'rgba(63, 224, 197, 0.55)'
    ctx.beginPath()
    ctx.roundRect(gx + gw * 0.325, y + 38, gw * 0.375, 8, 4)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(gx + gw * clamp01(v.ratio / 2) - 2, y + 33, 4, 18, 2)
    ctx.fill()
    timeBar(ctx, rig, 1 - t / p.duration, TEAL)
  }

  return <Stage build={build} frame={frame} w={w} onDown={move} onMove={move} />
}
