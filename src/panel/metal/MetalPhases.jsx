import { useEffect, useMemo, useRef, useState } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock, useSpace } from '../../minigames/hooks'
import { AMBER, LIME, RED, bar, clamp01, edgeFlash, glass, label, pill, popTexts, ring, timeBar, useHudWidth } from '../../minigames/hud'
import { heatScene, mineScene, pourScene, refineScene, strikeScene } from '../../minigames/scenes/metal'
import { itemIconUrl } from '../panelApi'
import { beatAt, caught, heatNext, heatZone, pourFill, pourPoints, scoreHeat, scorePour, scoreStrike, strikeEnd, strikePoints } from './metalRules'

/* =========================================
   MÉTALLURGIE — les étapes en 3D
   LoadPhase   récolte et traitement : chargement + éclats à cliquer
   HeatPhase, PourPhase, StrikePhase : les trois temps de la fonte
   Chaque étape reçoit { p, item, playing, onDone(gestes, score local) }.
   item : { itemId, name } de l'objet produit, dont l'icône est affichée.
   ========================================= */

const TINT = '#1a100a'
const HOT = '#ffb15a'

// Icône de l'objet, prête à être dessinée dans l'interface
function useIcon(itemId) {
  const [img, setImg] = useState(null)
  useEffect(() => {
    const i = new Image()
    i.onload = () => setImg(i)
    i.src = itemIconUrl(itemId)
    return () => {
      i.onload = null
    }
  }, [itemId])
  return img
}
function drawIcon(ctx, img, x, y, size) {
  if (img) ctx.drawImage(img, x - size / 2, y - size / 2, size, size)
}

// Pastille « ce que je fabrique », en haut à gauche
function itemTag(ctx, img, item, x = 16, y = 14) {
  ctx.save()
  ctx.font = '700 14px Inter, system-ui, sans-serif'
  const w = ctx.measureText(item.name).width + 68
  ctx.restore()
  glass(ctx, x, y, w, 46, 14, { tint: TINT, alpha: 0.7 })
  drawIcon(ctx, img, x + 27, y + 23, 38)
  label(ctx, item.name, x + 52, y + 23.5, { size: 14, align: 'left', weight: 700 })
}

/* ---------- Récolte et traitement ---------- */

const LOADS = {
  harvest: { doing: 'Récolte en cours', hint: 'Clique les éclats brillants', good: ['Bel éclat !', 'Bien vu !'], miss: 'Rien ici', count: 'éclats' },
  refine: { doing: 'Traitement en cours', hint: 'Retire les scories du bain', good: ['Retirée !', 'Bien propre !'], miss: 'Rien ici', count: 'scories' },
}

export function LoadPhase({ p, kind, target, item, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const icon = useIcon(item.itemId)
  const gestures = useRef([])
  const got = useRef(new Set())
  const pops = useRef([])
  const pointer = useRef(null)
  const done = useRef(false)
  const text = LOADS[kind]
  const build = useMemo(() => (kind === 'harvest' ? mineScene : refineScene)(target, p.sparks), [p, kind, target])

  const down = (pos, scene) => {
    pointer.current = pos
    if (!clock.started || done.current) return
    const t = clock.ms()
    // L'éclat visible le plus proche du clic
    const near = p.sparks
      .filter((s) => t >= s.at && t <= s.at + s.life && !got.current.has(s.id))
      .map((s) => ({ s, q: scene.spot(s.id) }))
      .map((o) => ({ ...o, d: Math.hypot(o.q.x - pos.x, o.q.y - pos.y) }))
      .sort((a, b) => a.d - b.d)[0]
    if (!near || near.d > 52) {
      pops.current.push({ x: pos.x, y: pos.y, text: text.miss, color: '#d9c8b4', born: performance.now() })
      return
    }
    gestures.current.push([t, near.s.id])
    got.current.add(near.s.id)
    scene.take(near.s.id)
    pops.current.push({ x: near.q.x, y: near.q.y - 34, text: text.good[got.current.size % 2], color: '#ffe08a', born: performance.now() })
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const progress = clamp01(t / p.duration)
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone(gestures.current, Math.round((caught(p, gestures.current).size / p.sparks.length) * 100))
    }
    const alive = p.sparks.map((s) => t >= s.at && t <= s.at + s.life && !got.current.has(s.id) && !done.current)
    scene.update({ t: Math.max(0, t), progress, idle: t < 0 || done.current, alive, pointer: pointer.current }, dt)
    if (t < 0) return

    // Temps restant autour de chaque éclat
    p.sparks.forEach((s, i) => {
      if (!alive[i]) return
      const q = scene.spot(s.id)
      ring(ctx, q.x, q.y, 34, 1 - (t - s.at) / s.life, AMBER, 4, 'rgba(0,0,0,0.35)')
    })
    popTexts(ctx, pops.current, now, 900, 21)
    pill(ctx, text.hint, rig.W / 2, 34, { tint: TINT, max: rig.W - 32 })

    // Chargement avec l'icône de ce qu'on obtient
    const bw = Math.min(520, rig.W - 32)
    const x = (rig.W - bw) / 2
    const y = rig.H - 92
    glass(ctx, x, y, bw, 72, 18, { tint: TINT, alpha: 0.78 })
    ctx.save()
    ctx.translate(x + 41, y + 36)
    ctx.scale(1 + Math.sin(now / 240) * 0.03, 1 + Math.sin(now / 240) * 0.03)
    drawIcon(ctx, icon, 0, 0, 56)
    ctx.restore()
    label(ctx, text.doing, x + 80, y + 21, { size: 14, align: 'left', weight: 700 })
    label(ctx, `${Math.round(progress * 100)} %`, x + bw - 18, y + 21, { size: 14, align: 'right', weight: 800, color: HOT })
    bar(ctx, x + 80, y + 34, bw - 98, 10, progress, HOT)
    label(ctx, `${got.current.size} / ${p.sparks.length} ${text.count}`, x + 80, y + 57, { size: 12, align: 'left', color: '#e2cdb0', weight: 600 })
  }

  return (
    <Stage
      build={build}
      frame={frame}
      w={w}
      onDown={down}
      onMove={(pos) => {
        pointer.current = pos
      }}
      cursor="pointer"
    />
  )
}

/* ---------- Fonte 1 : chauffer ---------- */

export function HeatPhase({ p, item, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const icon = useIcon(item.itemId)
  const holds = useRef([])
  const down = useRef(null)
  const sim = useRef({ t: 0, v: p.start, inside: 0, total: 0 })
  const done = useRef(false)
  const build = useMemo(() => heatScene(), [])

  const start = () => {
    if (clock.started && !done.current && down.current === null) down.current = clock.ms()
  }
  const stop = () => {
    if (down.current === null) return
    const end = Math.min(clock.ms(), p.duration)
    if (end > down.current) holds.current.push([down.current, end])
    down.current = null
  }
  useSpace(start, stop)
  const holdingAt = (t) => holds.current.some(([a, b]) => t >= a && t < b) || (down.current !== null && t >= down.current)

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const s = sim.current
    // Simulation pas à pas (mêmes règles que le serveur)
    while (s.t < Math.min(t, p.duration)) {
      s.v = heatNext(p, s.v, holdingAt(s.t))
      if (s.t >= p.grace) {
        s.total++
        if (Math.abs(s.v - heatZone(p, s.t)) <= p.width / 2) s.inside++
      }
      s.t += p.step
    }
    if (t >= p.duration && !done.current) {
      stop()
      done.current = true
      onDone(holds.current, scoreHeat(p, holds.current))
    }
    const holding = !done.current && t >= 0 && down.current !== null
    scene.update({ value: s.v, holding, idle: t < 0 || done.current, melt: clamp01(t / p.duration) }, dt)
    if (t < 0) return

    const zone = heatZone(p, Math.min(t, p.duration))
    const inside = Math.abs(s.v - zone) <= p.width / 2
    // Thermomètre
    const h = Math.min(270, rig.H * 0.5)
    const x = rig.W - 52
    const y0 = (rig.H - h) / 2 + 6
    const yAt = (v) => y0 + (1 - clamp01(v)) * h
    glass(ctx, x - 36, y0 - 32, 72, h + 64, 18, { tint: TINT, alpha: 0.72 })
    label(ctx, `${Math.round(600 + s.v * 1100)} °C`, x, y0 - 15, { size: 13, weight: 800, color: inside ? LIME : HOT })
    const g = ctx.createLinearGradient(0, y0 + h, 0, y0)
    g.addColorStop(0, '#4a1408')
    g.addColorStop(0.45, '#e2501a')
    g.addColorStop(0.8, '#ffc04a')
    g.addColorStop(1, '#fff6d8')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x - 10, y0, 20, h, 10)
    ctx.fill()
    ctx.save()
    ctx.shadowColor = LIME
    ctx.shadowBlur = inside ? 18 : 4
    ctx.strokeStyle = LIME
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(x - 17, yAt(zone + p.width / 2), 34, yAt(zone - p.width / 2) - yAt(zone + p.width / 2), 8)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(x - 20, yAt(s.v) - 3, 40, 6, 3)
    ctx.fill()

    if (!inside && t > p.grace) edgeFlash(ctx, rig, s.v > zone ? '#ffd27a' : '#5aa8ff', 0.14)
    itemTag(ctx, icon, item)
    const say = inside ? 'Bonne température' : s.v < zone ? 'Trop froid : maintiens pour souffler' : 'Trop chaud : relâche'
    pill(ctx, say, rig.W / 2, rig.H - 50, { tint: TINT, color: inside ? LIME : '#f4fbfa', max: rig.W - 32 })
    timeBar(ctx, rig, 1 - t / p.duration)
  }

  return <Stage build={build} frame={frame} w={w} onDown={start} onUp={stop} cursor="pointer" />
}

/* ---------- Fonte 2 : couler ---------- */

export function PourPhase({ p, item, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const icon = useIcon(item.itemId)
  const holds = useRef([])
  const down = useRef(null)
  const pops = useRef([])
  const over = useRef(null) // heure de fin, pour laisser voir le dernier moule
  const done = useRef(false)
  const view = useRef(null)
  const build = useMemo(() => pourScene(p.moulds, itemIconUrl(item.itemId)), [p, item.itemId])

  const start = () => {
    if (!clock.started || over.current !== null || down.current !== null || holds.current.length >= p.moulds) return
    down.current = clock.ms()
  }
  const stop = (at = clock.ms()) => {
    if (down.current === null) return
    const i = holds.current.length
    // Jamais un appui vide : il décalerait les moules côté serveur
    const g = [down.current, Math.max(down.current + 1, Math.min(at, p.limit))]
    holds.current.push(g)
    down.current = null
    const fill = pourFill(p, i, g[1] - g[0])
    const pts = pourPoints(p, fill)
    const { scene } = view.current
    if (fill >= p.max) scene.spill(i)
    const q = scene.mould(i)
    pops.current.push({ x: q.top.x, y: q.top.y + 14, text: pts >= 0.95 ? 'Parfait' : pts >= 0.6 ? 'Bien' : fill < 1 ? 'Pas assez' : 'Débordé', color: pts >= 0.6 ? '#ffe08a' : '#ff9a7a', born: performance.now() })
  }
  useSpace(start, () => stop())

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = { scene }
    const t = clock.tick(playing, now)
    if (down.current !== null) {
      const full = down.current + (p.max / p.rates[holds.current.length]) * 1000
      if (t >= Math.min(full, p.limit)) stop(Math.min(full, p.limit))
    }
    if (over.current === null && t >= 0 && (holds.current.length >= p.moulds || t >= p.limit)) over.current = t
    if (over.current !== null && t > over.current + 1100 && !done.current) {
      done.current = true
      onDone(holds.current, scorePour(p, holds.current))
    }
    const index = holds.current.length
    const fills = p.rates.map((_, i) => (i < index ? pourFill(p, i, holds.current[i][1] - holds.current[i][0]) : i === index && down.current !== null ? pourFill(p, i, t - down.current) : 0))
    scene.update({ index, holding: down.current !== null, fills, idle: t < 0 || over.current !== null }, dt)
    if (t < 0) return

    // Une jauge sous chaque moule : le trait blanc est le bon niveau
    fills.forEach((f, i) => {
      const q = scene.mould(i)
      const gw = q.half * 1.7
      const x = q.bottom.x - gw / 2
      const y = q.bottom.y + 14
      const at = (v) => x + (Math.min(p.max, v) / p.max) * gw
      ctx.save()
      ctx.globalAlpha = i === index && over.current === null ? 1 : 0.65
      glass(ctx, x - 8, y - 11, gw + 16, 22, 11, { tint: TINT, alpha: 0.82 })
      bar(ctx, x, y - 5, gw, 10, f / p.max, f > 1 + p.perfect ? RED : HOT)
      ctx.fillStyle = 'rgba(126,227,107,0.35)'
      ctx.fillRect(at(1 - p.tolerance / 3), y - 9, at(1 + p.tolerance / 3) - at(1 - p.tolerance / 3), 18)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(at(1) - 1.5, y - 11, 3, 22)
      ctx.restore()
    })
    popTexts(ctx, pops.current, now, 1100, 21)
    itemTag(ctx, icon, item)
    const say = over.current !== null ? 'Coulée terminée' : down.current !== null ? 'Relâche au trait blanc' : `Moule ${index + 1} sur ${p.moulds} : maintiens pour verser`
    pill(ctx, say, rig.W / 2, rig.H - 46, { tint: TINT, max: rig.W - 32 })
    if (over.current === null) timeBar(ctx, rig, 1 - t / p.limit)
  }

  return <Stage build={build} frame={frame} w={w} onDown={start} onUp={() => stop()} cursor="pointer" />
}

/* ---------- Fonte 3 : frapper ---------- */

export function StrikePhase({ p, item, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const icon = useIcon(item.itemId)
  const hits = useRef([])
  const best = useRef(Array(p.beats).fill(null))
  const pops = useRef([])
  const flash = useRef(0)
  const done = useRef(false)
  const view = useRef(null)
  const build = useMemo(() => strikeScene(itemIconUrl(item.itemId)), [item.itemId])

  const hit = () => {
    if (!clock.started || done.current || !view.current) return
    const t = clock.ms()
    if (t > strikeEnd(p) - 450) return
    hits.current.push(t)
    const i = Math.max(0, Math.min(p.beats - 1, Math.round((t - p.lead) / p.interval)))
    const err = t - beatAt(p, i)
    const pts = strikePoints(p, Math.abs(err))
    const { scene } = view.current
    const c = scene.center()
    const wild = pts <= 0 || best.current[i] !== null
    scene.hit(wild ? 0 : pts)
    if (wild) flash.current = 1
    else best.current[i] = pts
    pops.current.push({ x: c.x, y: c.y - 60, text: wild ? 'À côté' : pts >= 0.95 ? 'Parfait' : pts >= 0.55 ? 'Bien' : err < 0 ? 'Trop tôt' : 'Trop tard', color: !wild && pts >= 0.55 ? '#ffe08a' : '#ff9a7a', born: performance.now() })
  }
  useSpace(hit)

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = { scene }
    const t = clock.tick(playing, now)
    const end = strikeEnd(p)
    if (t >= end + 900 && !done.current) {
      done.current = true
      onDone(hits.current, scoreStrike(p, hits.current))
    }
    const next = best.current.findIndex((b, i) => b === null && t < beatAt(p, i) + p.tolerance)
    const left = next < 0 ? 9999 : beatAt(p, next) - t
    const over = t >= end - 450
    scene.update({ cool: clamp01((t - p.lead) / (end - p.lead)), over, soon: clamp01(1 - left / 500) }, dt)
    flash.current = Math.max(0, flash.current - dt * 3)
    if (t < 0) return

    // Un anneau se resserre sur la pièce : frapper quand il touche le cercle fixe
    if (!over && next >= 0) {
      const c = scene.center()
      const R = scene.radius()
      const k = clamp01(1 - left / 1500)
      const good = Math.abs(left) <= p.perfect * 1.6
      ctx.save()
      ctx.translate(c.x, c.y)
      ctx.scale(1, 0.72)
      ctx.translate(-c.x, -c.y)
      ring(ctx, c.x, c.y, R, 0, HOT, 5, good ? LIME : 'rgba(255,255,255,0.6)')
      if (left < 1500) ring(ctx, c.x, c.y, Math.max(4, R * (1 + (left / 1500) * 1.5)), 1, good ? LIME : HOT, 3 + k * 4, 'rgba(0,0,0,0)')
      ctx.restore()
    }
    // Coups réussis
    const x0 = rig.W / 2 - ((p.beats - 1) * 26) / 2
    glass(ctx, x0 - 22, 18, (p.beats - 1) * 26 + 44, 32, 16, { tint: TINT, alpha: 0.72 })
    best.current.forEach((b, i) => {
      const missed = b === null && t > beatAt(p, i) + p.tolerance
      ctx.fillStyle = b === null ? (missed ? RED : 'rgba(255,255,255,0.22)') : b >= 0.95 ? LIME : AMBER
      ctx.beginPath()
      ctx.arc(x0 + i * 26, 34, i === next ? 8 : 6, 0, Math.PI * 2)
      ctx.fill()
    })
    edgeFlash(ctx, rig, RED, flash.current * 0.35)
    popTexts(ctx, pops.current, now, 800, 23)
    itemTag(ctx, icon, item, 16, rig.W < 600 ? 60 : 14)
    pill(ctx, over ? 'Pièce trempée' : 'Frappe quand l’anneau touche le cercle', rig.W / 2, rig.H - 40, { tint: TINT, max: rig.W - 32 })
  }

  return <Stage build={build} frame={frame} w={w} onDown={hit} cursor="pointer" />
}
