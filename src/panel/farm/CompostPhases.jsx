import { useMemo, useRef } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock, useSpace } from '../../minigames/hooks'
import { AMBER, LIME, RED, clamp01, glass, label, pill, popTexts, timeBar, turnArrow, useHudWidth } from '../../minigames/hud'
import { DUNG, GREEN, compostBagScene, compostMixScene, compostTurnScene } from '../../minigames/scenes/farm'
import { bagRun, heatAt, mixZone, rotation, rotationAt } from './compostRules'

/* =========================================
   COMPOSTAGE — les trois étapes en 3D
   Chaque étape reçoit { p, playing, onDone(gestes, score local) }.
   ========================================= */

const TINT = '#1c140c'
const share = (s) => Math.min(100, Math.round((s.inside / (s.total || 1) / 0.85) * 100))

/* ---------- 1. Mélanger ---------- */

export function MixPhase({ p, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const holds = useRef([])
  const down = useRef(null)
  const sim = useRef({ t: 0, g: 0.5, inside: 0, total: 0 })
  const layers = useRef([])
  const done = useRef(false)
  const build = useMemo(() => compostMixScene(), [])

  const start = () => {
    if (clock.started && !done.current && down.current === null) down.current = clock.ms()
  }
  const stop = () => {
    if (down.current === null) return
    holds.current.push([down.current, Math.min(clock.ms(), p.duration)])
    down.current = null
  }
  useSpace(start, stop)
  const holdingAt = (t) => holds.current.some(([a, b]) => t >= a && t < b) || (down.current !== null && t >= down.current)

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const s = sim.current
    // Simulation pas à pas (mêmes règles que le serveur)
    while (s.t < Math.min(t, p.duration)) {
      const h = holdingAt(s.t)
      s.g = clamp01(s.g + (h ? p.up : -p.down) * (p.step / 1000))
      if (s.t >= p.warmup) {
        s.total++
        if (Math.abs(s.g - mixZone(p, s.t)) <= p.width / 2) s.inside++
      }
      if (s.t % 240 === 0) layers.current.push((h ? DUNG : GREEN)[Math.floor(Math.random() * 4)])
      s.t += p.step
    }
    if (t >= p.duration && !done.current) {
      stop()
      done.current = true
      onDone({ mix: holds.current }, share(s))
    }
    const holding = !done.current && t >= 0 && down.current !== null
    scene.update({ holding, idle: t < 0 || done.current, level: 0.18 + 0.72 * clamp01(t / p.duration), layers: layers.current.slice(-44) }, dt)
    if (t < 0) return

    const zone = mixZone(p, Math.min(t, p.duration))
    const inside = Math.abs(s.g - zone) <= p.width / 2
    // Jauge d'équilibre : fumier en haut, déchets verts en bas
    const h = Math.min(260, rig.H * 0.52)
    const x = rig.W - 58
    const y0 = (rig.H - h) / 2
    glass(ctx, x - 40, y0 - 34, 80, h + 68, 18, { tint: TINT })
    label(ctx, 'Fumier', x, y0 - 17, { size: 12, color: '#ecd0a8' })
    label(ctx, 'Verts', x, y0 + h + 18, { size: 12, color: '#cfe6a4' })
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h)
    g.addColorStop(0, '#6a4528')
    g.addColorStop(1, '#6f9a3a')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x - 11, y0, 22, h, 11)
    ctx.fill()
    const top = y0 + (1 - Math.min(1, zone + p.width / 2)) * h
    const low = y0 + (1 - Math.max(0, zone - p.width / 2)) * h
    ctx.save()
    ctx.shadowColor = LIME
    ctx.shadowBlur = inside ? 16 : 4
    ctx.strokeStyle = LIME
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(x - 16, top, 32, low - top, 8)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(x - 22, y0 + (1 - s.g) * h - 2.5, 44, 5, 2.5)
    ctx.fill()
    pill(ctx, done.current ? 'Mélange terminé' : holding ? 'Tu verses le fumier' : 'Les déchets verts tombent', rig.W / 2, 34, { tint: TINT })
    if (t > p.warmup && !done.current) pill(ctx, inside ? 'Bon équilibre' : s.g > zone ? 'Trop de fumier' : 'Trop de déchets verts', rig.W / 2, 74, { size: 13, tint: TINT, color: inside ? '#c9ffc0' : '#ffd79a' })
    timeBar(ctx, rig, 1 - t / p.duration)
  }

  return <Stage build={build} frame={frame} w={w} onDown={start} cursor="pointer" />
}

/* ---------- 2. Retourner le tas ---------- */

export function TurnPhase({ p, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const samples = useRef([])
  const rot = useRef([])
  const pointer = useRef({ x: 1.6, z: 0.7 })
  const sim = useRef({ t: 0, temp: p.start, inside: 0, total: 0 })
  const done = useRef(false)
  const build = useMemo(() => compostTurnScene(p), [p])

  const move = (pos, scene, rig) => {
    const q = rig.ground(pos.x, pos.y, scene.height * 0.5)
    pointer.current = { x: q.x, z: q.z }
    if (!clock.started || done.current) return
    const t = clock.ms()
    if (t > p.duration) return
    const last = samples.current[samples.current.length - 1]
    if (last && t - last[0] < 16) return
    samples.current.push([t, Math.round(Math.atan2(q.z, q.x) * 1000) / 1000])
    rot.current = rotation(samples.current, p.duration)
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const s = sim.current
    const speedAt = (at) => (rotationAt(rot.current, at) - rotationAt(rot.current, at - p.window)) / (p.window / 1000)
    while (s.t < Math.min(t, p.duration)) {
      const cooling = p.cool * Math.min(speedAt(s.t) / p.target, 1.5)
      s.temp = Math.max(p.min, Math.min(p.max, s.temp + (heatAt(p, s.t) - cooling) * (p.step / 1000)))
      if (s.t >= p.warmup) {
        s.total++
        if (s.temp >= p.low && s.temp <= p.high) s.inside++
        else if (s.temp >= p.low - 3 && s.temp <= p.high + 3) s.inside += 0.4
      }
      s.t += p.step
    }
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone({ turn: samples.current }, share(s))
    }
    scene.update({ temp: s.temp, pointer: pointer.current, speed: t < 0 ? 0 : speedAt(Math.min(t, p.duration)), idle: t < 0 || done.current }, dt)
    if (t < 0) return

    const hot = s.temp > p.high
    const cold = s.temp < p.low
    const color = hot ? '#ff8a5a' : cold ? '#8fc4ff' : LIME
    if (!done.current && samples.current.length < 40) turnArrow(ctx, rig, { radius: 2.5, height: 0.3, clockwise: true, now, color: '#ffe2a8' })
    pill(ctx, hot ? 'Trop chaud : tourne plus vite !' : cold ? 'Trop froid : ralentis, laisse chauffer' : 'Température idéale', rig.W / 2, 34, { tint: hot ? '#6a2410' : cold ? '#16304c' : '#1d4a22', max: rig.W - 32 })
    // Température : bande verte entre 55 et 65 °C
    const gw = Math.min(340, rig.W - 60)
    const x = (rig.W - gw) / 2
    const y = rig.H - 62
    const at = (v) => x + ((v - p.min) / (p.max - p.min)) * gw
    glass(ctx, x - 16, y - 26, gw + 32, 56, 18, { tint: TINT })
    label(ctx, `${s.temp.toFixed(1).replace('.', ',')} °C`, rig.W / 2, y - 9, { size: 17, weight: 800, color })
    const g = ctx.createLinearGradient(x, 0, x + gw, 0)
    g.addColorStop(0, '#5b93c4')
    g.addColorStop(0.5, '#8a8a5a')
    g.addColorStop(1, '#d9532e')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x, y + 10, gw, 8, 4)
    ctx.fill()
    ctx.fillStyle = LIME
    ctx.fillRect(at(p.low), y + 8, at(p.high) - at(p.low), 12)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(at(s.temp) - 2.5, y + 4, 5, 20, 2.5)
    ctx.fill()
    timeBar(ctx, rig, 1 - t / p.duration)
  }

  return <Stage build={build} frame={frame} w={w} onDown={move} onMove={move} />
}

/* ---------- 3. Ensacher ---------- */

const TONES = [
  [0.95, 'Parfait', '#ffd45a'],
  [0.6, 'Bien', LIME],
  [0.001, 'Juste', AMBER],
  [-1, 'Raté', RED],
]

export function BagPhase({ p, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const presses = useRef([])
  const pops = useRef([])
  const burst = useRef(new Set())
  const done = useRef(false)
  const build = useMemo(() => compostBagScene(p.sacks), [p])

  const press = () => {
    if (!clock.started || done.current) return
    const t = clock.ms()
    const current = bagRun(p, presses.current).findIndex((s) => t > s.start && t <= s.end)
    presses.current.push(t)
    if (current < 0) return
    const { fill, points } = bagRun(p, presses.current)[current]
    const [, word, color] = TONES.find(([min]) => points >= min)
    pops.current.push({ text: `${word} · ${(fill * 25).toFixed(1).replace('.', ',')} kg`, color, born: performance.now() })
  }
  useSpace(press)

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const sacks = bagRun(p, presses.current)
    const idx = sacks.findIndex((s) => t < s.end)
    const cur = t >= 0 && idx >= 0 ? sacks[idx] : null
    const filling = !!cur && t >= cur.start
    const fill = filling ? (t - cur.start) * (p.rates[idx] / 1000) : 0
    // Sac débordé : une gerbe de compost
    sacks.forEach((s, i) => {
      if (t < s.end || s.fill < p.overflow - 0.001 || burst.current.has(i)) return
      burst.current.add(i)
      pops.current.push({ text: 'Débordé !', color: RED, born: now })
      scene.burst()
    })
    const closed = t < 0 ? [] : sacks.filter((s) => t >= s.end)
    const last = closed[closed.length - 1]
    const moving = last && t < last.end + p.gap ? clamp01((t - last.end) / Math.min(p.gap, 800)) : -1
    scene.update({ fill, filling, moving: moving >= 1 ? -1 : moving, sacks: closed }, dt)
    if (t > sacks[sacks.length - 1].end + 900 && !done.current) {
      done.current = true
      onDone({ bag: presses.current }, Math.round((sacks.reduce((s, x) => s + x.points, 0) / p.sacks) * 100))
    }
    if (t < 0) return

    pill(ctx, `Sac ${idx < 0 ? p.sacks : idx + 1} / ${p.sacks}`, rig.W / 2, 34, { tint: TINT })
    // Poids : la zone verte entoure 25 kg
    const bw = Math.min(340, rig.W - 60)
    const x = (rig.W - bw) / 2
    const y = rig.H - 60
    const at = (kg) => x + (Math.min(32, kg) / 32) * bw
    glass(ctx, x - 16, y - 28, bw + 32, 58, 18, { tint: TINT })
    label(ctx, `${(fill * 25).toFixed(1).replace('.', ',')} kg`, rig.W / 2, y - 10, { size: 19, weight: 800 })
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    ctx.beginPath()
    ctx.roundRect(x, y + 9, bw, 9, 4.5)
    ctx.fill()
    ctx.fillStyle = AMBER
    ctx.fillRect(at(25 * (1 - p.tolerance)), y + 9, at(25 * (1 + p.tolerance)) - at(25 * (1 - p.tolerance)), 9)
    ctx.fillStyle = LIME
    ctx.fillRect(at(25 * (1 - p.perfect)), y + 6, Math.max(4, at(25 * (1 + p.perfect)) - at(25 * (1 - p.perfect))), 15)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(at(fill * 25) - 2.5, y + 2, 5, 23, 2.5)
    ctx.fill()
    pops.current.forEach((f) => Object.assign(f, { x: rig.W / 2, y: rig.H * 0.32 }))
    popTexts(ctx, pops.current, now, 1200, 26)
  }

  return <Stage build={build} frame={frame} w={w} onDown={press} cursor="pointer" />
}
