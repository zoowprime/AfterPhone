import { useMemo, useRef } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock, useSpace } from '../../minigames/hooks'
import { AMBER, LIME, RED, clamp01, edgeFlash, glass, label, pill, popTexts, ring, timeBar, useHudWidth } from '../../minigames/hud'
import { fryScene, grillScene, saltScene, stackScene } from '../../minigames/scenes/kitchen'
import { basketPoints, beatAt, fryOut, goldness, grillClicks, grillOver, pieceState, scoreFry, scoreGrill, scoreShake, scoreStack, shakeEnd, shakePoints, stackState, swing } from './kitchenRules'
import { LAYER_NAMES } from './layers'

/* =========================================
   FAST-FOOD — les gestes de cuisine en 3D
   GrillPhase  plaque : retourner puis sortir chaque pièce
   FryPhase    friteuse : relever chaque panier quand il est doré
   ShakePhase  égoutter et saler en rythme
   StackPhase  assembler le burger selon le ticket
   Chaque étape reçoit { p, item, playing, onDone(gestes, score local) }.
   ========================================= */

const TINT = '#20120d'
const GOLD = '#ffd45a'

const verdict = (pts, early) => (pts >= 0.95 ? ['Parfait', '#ffe08a'] : pts >= 0.6 ? ['Bien cuit', LIME] : pts > 0 ? [early ? 'Un peu tôt' : 'Un peu tard', AMBER] : [early ? 'Trop cru' : 'Trop cuit', '#ff9a7a'])

// Jauge de cuisson : pâle → doré → brûlé, zone à viser encadrée
function cookBar(ctx, x, y, w, v, p, alpha, colors) {
  const at = (n) => x - w / 2 + (Math.min(p.burn, Math.max(0, n)) / p.burn) * w
  ctx.save()
  ctx.globalAlpha = alpha
  glass(ctx, x - w / 2 - 6, y - 12, w + 12, 24, 12, { tint: TINT, alpha: 0.8 })
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  g.addColorStop(0, colors[0])
  g.addColorStop(1 / p.burn, colors[1])
  g.addColorStop(1, '#1d0f08')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y - 5, w, 10, 5)
  ctx.fill()
  const a = at(1 - p.tolerance / 2)
  const b = at(1 + p.tolerance / 2)
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.roundRect(a, y - 9, b - a, 18, 5)
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = 'rgba(0,0,0,0.8)'
  ctx.shadowBlur = 4
  ctx.beginPath()
  ctx.roundRect(at(v) - 2.5, y - 11, 5, 22, 2.5)
  ctx.fill()
  ctx.restore()
}
const inZone = (v, p) => Math.abs(v - 1) <= p.tolerance / 2

// Numéro de l'emplacement sous le pointeur (la pièce ou sa jauge)
function slotAt(pos, scene, n) {
  const half = Math.abs(scene.point(1).x - scene.point(0).x) / 2
  for (let i = 0; i < n; i++) {
    const q = scene.point(i)
    if (Math.abs(pos.x - q.x) < half && pos.y > q.y - half * 1.4 && pos.y < scene.gauge(i).y + 34) return i
  }
  return -1
}

/* ---------- Plaque ---------- */

export function GrillPhase({ p, item, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const gestures = useRef([])
  const pops = useRef([])
  const pointer = useRef(null)
  const over = useRef(0)
  const done = useRef(false)
  const build = useMemo(() => grillScene(item.itemId), [item.itemId])

  const down = (pos, scene) => {
    pointer.current = pos
    if (!clock.started || done.current) return
    const i = slotAt(pos, scene, p.pieces)
    const t = clock.ms()
    if (i < 0 || t < p.list[i].at + 300) return
    const clicks = grillClicks(p, gestures.current)[i]
    const state = pieceState(p, i, clicks, t)
    if (clicks.length >= 2 || state.burnt) return
    // Un double-clic ne doit pas retourner puis sortir la pièce d'un coup
    if (clicks.length === 1 && t - clicks[0] < 700) return
    gestures.current.push([t, i])
    const v = state.done[clicks.length]
    const off = Math.abs(v - 1)
    const pts = off <= p.perfect ? 1 : Math.max(0, 1 - (off - p.perfect) / (p.tolerance - p.perfect))
    const [text, color] = verdict(pts, v < 1)
    const q = scene.point(i)
    pops.current.push({ x: q.x, y: q.y - 50, text, color, born: performance.now() })
    scene.flip(i)
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const clicks = grillClicks(p, gestures.current)
    const list = p.list.map((s, i) => {
      const st = pieceState(p, i, clicks[i], Math.max(0, t))
      const last = clicks[i][clicks[i].length - 1]
      return { ...st, on: t < 0 ? -1 : (t - s.at) / 1000, since: last === undefined ? 0 : (t - last) / 1000 }
    })
    scene.update({ list, pointer: pointer.current }, dt)
    if (t < 0) return
    if (grillOver(p, clicks, t)) {
      over.current ||= t
      if (t > over.current + 1300 && !done.current) {
        done.current = true
        onDone(gestures.current, scoreGrill(p, gestures.current))
      }
    }
    const gw = Math.min(150, Math.abs(scene.gauge(1).x - scene.gauge(0).x) - 22)
    list.forEach((s, i) => {
      if (s.on < 0) return
      const q = scene.gauge(i)
      const v = s.done[Math.min(1, s.side)]
      const active = s.side < 2 && !s.burnt
      cookBar(ctx, q.x, q.y, gw, v, p, active ? 1 : 0.4, ['#d9827a', '#8a4d25'])
      const go = active && inZone(v, p)
      const text = s.burnt ? 'Brûlé' : s.side === 2 ? 'Servi' : go ? (s.side ? 'Sors !' : 'Retourne !') : s.side ? '2e face' : '1re face'
      label(ctx, text, q.x, q.y + 25, { size: go ? 16 : 13, weight: go ? 800 : 650, color: s.burnt ? RED : go ? GOLD : '#f1dfd0', glow: go ? GOLD : null })
    })
    popTexts(ctx, pops.current, now, 1100, 22)
    pill(ctx, over.current ? 'Plaque terminée' : 'Clique dans la zone dorée : retourne, puis sors', rig.W / 2, 34, { tint: TINT, max: rig.W - 32 })
  }
  return (
    <Stage build={build} frame={frame} w={w} onDown={down} onMove={(pos) => { pointer.current = pos }} cursor="pointer" />
  )
}

/* ---------- Friteuse ---------- */

export function FryPhase({ p, item, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const gestures = useRef([])
  const pops = useRef([])
  const pointer = useRef(null)
  const over = useRef(0)
  const done = useRef(false)
  const build = useMemo(() => fryScene(item.itemId), [item.itemId])

  const down = (pos, scene) => {
    pointer.current = pos
    if (!clock.started || done.current) return
    const i = slotAt(pos, scene, p.baskets)
    const t = clock.ms()
    if (i < 0 || t < p.list[i].at + 300 || fryOut(p, gestures.current)[i] !== null) return
    const v = goldness(p, i, t)
    if (v > p.burn) return
    gestures.current.push([t, i])
    const [text, color] = verdict(basketPoints(p, i, t), v < 1)
    const q = scene.point(i)
    pops.current.push({ x: q.x, y: q.y - 60, text, color, born: performance.now() })
    scene.lift()
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const out = fryOut(p, gestures.current)
    const list = p.list.map((s, i) => ({ on: t < 0 ? -1 : (t - s.at) / 1000, v: goldness(p, i, out[i] ?? Math.max(0, t)), out: out[i] === null ? -1 : (t - out[i]) / 1000 }))
    scene.update({ list, pointer: pointer.current }, dt)
    if (t < 0) return
    if (list.every((s) => s.out >= 0 || s.v > p.burn)) {
      over.current ||= t
      if (t > over.current + 1300 && !done.current) {
        done.current = true
        onDone(gestures.current, scoreFry(p, gestures.current))
      }
    }
    const gw = Math.min(180, Math.abs(scene.gauge(1).x - scene.gauge(0).x) - 26)
    list.forEach((s, i) => {
      if (s.on < 0) return
      const q = scene.gauge(i)
      const burnt = s.out < 0 && s.v > p.burn
      const go = s.out < 0 && inZone(s.v, p)
      cookBar(ctx, q.x, q.y, gw, s.v, p, s.out < 0 && !burnt ? 1 : 0.45, ['#f3e6bb', '#e0992c'])
      label(ctx, burnt ? 'Brûlé' : s.out >= 0 ? 'Égoutté' : go ? 'Relève !' : 'Ça frit', q.x, q.y + 26, { size: go ? 16 : 13, weight: go ? 800 : 650, color: burnt ? RED : go ? GOLD : '#f1dfd0', glow: go ? GOLD : null })
    })
    popTexts(ctx, pops.current, now, 1100, 22)
    pill(ctx, over.current ? 'Friture terminée' : 'Relève chaque panier quand il est doré', rig.W / 2, 34, { tint: TINT, max: rig.W - 32 })
  }
  return (
    <Stage build={build} frame={frame} w={w} onDown={down} onMove={(pos) => { pointer.current = pos }} cursor="pointer" />
  )
}

/* ---------- Égoutter et saler ---------- */

export function ShakePhase({ p, item, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const hits = useRef([])
  const marks = useRef(Array(p.beats).fill(null))
  const pops = useRef([])
  const live = useRef(null)
  const flash = useRef(0)
  const done = useRef(false)
  const build = useMemo(() => saltScene(item.itemId), [item.itemId])

  const hit = () => {
    if (!clock.started || done.current || !live.current) return
    const t = clock.ms()
    hits.current.push(t)
    const i = Math.max(0, Math.min(p.beats - 1, Math.round((t - p.lead) / p.interval)))
    const off = t - beatAt(p, i)
    const pts = marks.current[i] === null ? shakePoints(p, Math.abs(off)) : 0
    const q = live.current.target()
    if (pts > 0) marks.current[i] = pts
    else flash.current = 1
    live.current.hit(pts)
    pops.current.push({ x: q.x, y: q.y - 90, text: pts >= 0.95 ? 'Parfait' : pts >= 0.5 ? 'Bien' : pts > 0 ? (off < 0 ? 'Un peu tôt' : 'Un peu tard') : 'À côté', color: pts >= 0.5 ? '#ffe08a' : pts > 0 ? AMBER : RED, born: performance.now() })
  }
  useSpace(hit)

  const frame = (ctx, now, dt, scene, rig) => {
    live.current = scene
    const t = clock.tick(playing, now)
    scene.update({ idle: t < 0 }, dt)
    flash.current = Math.max(0, flash.current - dt * 3)
    if (t < 0) return
    if (t > shakeEnd(p) && !done.current) {
      done.current = true
      onDone(hits.current, scoreShake(p, hits.current))
    }
    const q = scene.target()
    const R = Math.min(62, rig.W * 0.12)
    const next = marks.current.findIndex((m, i) => m === null && t < beatAt(p, i) + p.tolerance)
    ring(ctx, q.x, q.y, R, 0, GOLD, 5, 'rgba(255,255,255,0.75)')
    if (next >= 0) {
      const left = beatAt(p, next) - t
      const k = left / p.interval
      if (k < 1.25) {
        const near = Math.abs(left) <= p.perfect * 1.6
        ctx.save()
        ctx.globalAlpha = clamp01((1.25 - k) * 4)
        ring(ctx, q.x, q.y, Math.max(R * 0.6, R * (1 + k * 1.9)), 1, near ? LIME : GOLD, near ? 8 : 5)
        ctx.restore()
      }
      label(ctx, 'Sale !', q.x, q.y, { size: 19, weight: 800 })
    }
    // Un point par coup
    const gap = 26
    marks.current.forEach((m, i) => {
      const x = rig.W / 2 + (i - (p.beats - 1) / 2) * gap
      const missed = m === null && t > beatAt(p, i) + p.tolerance
      ctx.beginPath()
      ctx.arc(x, rig.H - 34, 8, 0, Math.PI * 2)
      ctx.fillStyle = m === null ? (missed ? RED : 'rgba(0,0,0,0.5)') : m >= 0.5 ? LIME : AMBER
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.stroke()
    })
    edgeFlash(ctx, rig, RED, flash.current * 0.35)
    popTexts(ctx, pops.current, now, 900, 24)
    pill(ctx, 'Appuie quand l’anneau touche le cercle', rig.W / 2, 34, { tint: TINT, max: rig.W - 32 })
  }
  return <Stage build={build} frame={frame} w={w} onDown={hit} cursor="pointer" />
}

/* ---------- Assemblage ---------- */

// Ticket de commande : les couches dans l'ordre, la suivante en avant
function ticket(ctx, rig, p, placed, name) {
  const small = rig.W < 600
  const lh = small ? 17 : 27
  const w = small ? 118 : 178
  const h = p.layers.length * lh + (small ? 38 : 52)
  const x = small ? 10 : 18
  const y = small ? 58 : 16
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 6
  ctx.fillStyle = '#fdf7e8'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + w, y)
  ctx.lineTo(x + w, y + h)
  const teeth = 12
  for (let i = 0; i <= teeth; i++) ctx.lineTo(x + w - (w * i) / teeth, y + h - (i % 2 ? 6 : 0))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#b3261e'
  ctx.font = `800 ${small ? 12 : 15}px Inter, system-ui, sans-serif`
  ctx.fillText(name, x + 12, y + (small ? 17 : 21), w - 24)
  ctx.strokeStyle = 'rgba(80,50,30,0.35)'
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.moveTo(x + 10, y + (small ? 30 : 38))
  ctx.lineTo(x + w - 10, y + (small ? 30 : 38))
  ctx.stroke()
  ctx.setLineDash([])
  p.layers.forEach((id, i) => {
    const ly = y + (small ? 40 : 54) + i * lh
    if (i === placed) {
      ctx.fillStyle = '#ffd45a'
      ctx.beginPath()
      ctx.roundRect(x + 6, ly - lh / 2 + 1, w - 12, lh - 2, 7)
      ctx.fill()
    }
    ctx.fillStyle = i < placed ? 'rgba(60,40,25,0.42)' : '#35220f'
    ctx.font = `${i === placed ? 800 : 600} ${small ? 12 : 15}px Inter, system-ui, sans-serif`
    ctx.fillText(`${i + 1}. ${LAYER_NAMES[id]}`, x + 13, ly + 1, w - 26)
    if (i < placed) {
      ctx.strokeStyle = '#3f8a3a'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(x + w - 25, ly)
      ctx.lineTo(x + w - 20, ly + 5)
      ctx.lineTo(x + w - 12, ly - 5)
      ctx.stroke()
    }
  })
  ctx.restore()
}

export function StackPhase({ p, item, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const gestures = useRef([])
  const pops = useRef([])
  const hover = useRef(-1)
  const live = useRef(null)
  const flash = useRef(0)
  const over = useRef(0)
  const done = useRef(false)
  const build = useMemo(() => stackScene(p), [p])

  const trayAt = (pos, scene) => {
    const half = scene.span() / 2
    let best = -1
    let near = half * 1.25
    scene.trays().forEach((q, i) => {
      const d = Math.hypot(q.x - pos.x, (q.y - pos.y) * 0.8)
      if (d < near) {
        near = d
        best = i
      }
    })
    return best
  }
  const say = (q, text, color) => pops.current.push({ x: q.x, y: q.y - 40, text, color, born: performance.now() })

  const drop = () => {
    const scene = live.current
    if (!clock.started || done.current || over.current || !scene) return
    const t = clock.ms()
    const s = stackState(p, gestures.current)
    if (s.held === null || t - s.held < p.hand || t > p.limit) return
    gestures.current.push([t, -1])
    const { placed } = stackState(p, gestures.current)
    const l = placed[placed.length - 1]
    scene.place(placed.length - 1, l.x)
    say(scene.aim(placed.length - 1), l.points >= 0.95 ? 'Parfait' : l.points >= 0.6 ? 'Bien posé' : l.points > 0 ? 'De travers' : 'À côté', l.points >= 0.6 ? '#ffe08a' : l.points > 0 ? AMBER : RED)
  }
  useSpace(drop)

  const down = (pos, scene) => {
    if (!clock.started || done.current || over.current) return
    const t = clock.ms()
    const s = stackState(p, gestures.current)
    if (s.held !== null) return drop()
    const i = trayAt(pos, scene)
    hover.current = i
    if (i < 0 || t < s.free || t > p.limit) return
    gestures.current.push([t, i])
    if (p.trays[i] === p.layers[s.placed.length]) scene.grab(i)
    else {
      scene.wrong(i)
      flash.current = 1
      say(scene.trays()[i], 'Pas celui-là', RED)
    }
  }

  const frame = (ctx, now, dt, scene, rig) => {
    live.current = scene
    const t = clock.tick(playing, now)
    const s = stackState(p, gestures.current)
    const n = s.placed.length
    const holding = s.held !== null && !over.current
    const x = holding ? swing(p, n, Math.max(0, t - s.held)) : 0
    scene.update({ placed: n, holding, x, hover: playing && !holding ? hover.current : -1 }, dt)
    flash.current = Math.max(0, flash.current - dt * 3)
    if (t < 0) return
    if (n >= p.layers.length || t > p.limit) {
      over.current ||= t
      if (t > over.current + 1700 && !done.current) {
        done.current = true
        onDone(gestures.current, scoreStack(p, gestures.current))
      }
    }
    // Repère de lâcher : de l'ingrédient au burger, vert quand c'est centré
    if (holding && t - s.held > p.hand) {
      const a = scene.heldAt()
      const b = scene.aim(n)
      const good = Math.abs(x) <= p.perfect * 1.7
      ctx.save()
      ctx.strokeStyle = good ? LIME : 'rgba(255,255,255,0.75)'
      ctx.lineWidth = good ? 4 : 2.5
      ctx.setLineDash([7, 7])
      ctx.shadowColor = 'rgba(0,0,0,0.6)'
      ctx.shadowBlur = 5
      ctx.beginPath()
      ctx.moveTo(a.x, a.y + 24)
      ctx.lineTo(a.x, b.y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.ellipse(b.x, b.y, 30, 10, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    const size = rig.W < 600 ? 12 : 14
    // Noms des bacs, cachés pendant la pose pour laisser voir le burger
    if (!holding && !over.current) {
      scene.labels().forEach((q, i) => pill(ctx, LAYER_NAMES[p.trays[i]], q.x, q.y, { size, tint: TINT, alpha: 0.78, color: hover.current === i ? GOLD : '#f7ece0', max: scene.span() - 6 }))
    }
    ticket(ctx, rig, p, n, item.name)
    edgeFlash(ctx, rig, RED, flash.current * 0.35)
    popTexts(ctx, pops.current, now, 1000, 24)
    const next = p.layers[n]
    pill(ctx, over.current ? 'Burger terminé' : holding ? 'Clique pour lâcher au-dessus du burger' : `Prends : ${LAYER_NAMES[next].toLowerCase()}`, rig.W / 2, 34, { tint: TINT, max: rig.W - 32 })
    timeBar(ctx, rig, 1 - t / p.limit)
  }
  return (
    <Stage build={build} frame={frame} w={w} onDown={down} onMove={(pos, scene) => { hover.current = trayAt(pos, scene) }} cursor="pointer" />
  )
}
