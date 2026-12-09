import { useRef } from 'react'
import { drawBackdrop, drawParticles, label, motes, pill, rng, softShadow, stepParticles, timeBar, toCanvas, useFarmCanvas, vignette, W } from './farmCanvas'

/* =========================================
   MINI-JEU « RÉCOLTE » (parcelle mûre → produits dans le stockage)
   Des fruits et légumes apparaissent sur les plants, dans trois rangs.
   Clique ceux qui sont MÛRS avant qu'ils ne disparaissent ; laisse les verts.
   Les clics bruts [t, n°] partent au serveur (fieldRules.js).
   ========================================= */

export const HARVEST_HOW = {
  tomate: 'Cueille les tomates bien rouges. Laisse les vertes sur le plant.',
  salade: 'Coupe les salades bien pommées. Laisse les petites pousses pâles.',
  oignon: 'Arrache les oignons dorés. Laisse les petits blancs en terre.',
  ble: 'Fauche les épis dorés. Laisse les épis encore verts.',
  chanvre: 'Récolte les têtes brunes pleines de graines. Laisse les têtes vertes.',
}

const LANES = [
  { y: 372, s: 0.72 },
  { y: 444, s: 0.86 },
  { y: 522, s: 1 },
]
const BASKET = { x: 870, y: 486 }

/* ---------- Plants (décor) ---------- */

function leaf(ctx, x, y, len, angle, color, width = 0.42) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  const g = ctx.createLinearGradient(0, 0, len, 0)
  g.addColorStop(0, color)
  g.addColorStop(1, '#9fd36a')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(len * 0.5, -len * width, len, 0)
  ctx.quadraticCurveTo(len * 0.5, len * width, 0, 0)
  ctx.fill()
  ctx.strokeStyle = 'rgba(30, 60, 20, 0.35)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(len * 0.9, 0)
  ctx.stroke()
  ctx.restore()
}

function drawPlant(ctx, crop, x, y, s, sway) {
  softShadow(ctx, x, y + 2, 30 * s, 6 * s, 0.3)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.rotate(sway * 0.03)
  if (crop === 'tomate') {
    ctx.strokeStyle = '#8a6a44'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(4, 4)
    ctx.lineTo(4, -86)
    ctx.stroke()
    ctx.strokeStyle = '#4f7a2c'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-8, -30, 10, -50, 0, -80)
    ctx.stroke()
    for (let i = 0; i < 7; i++) leaf(ctx, 0, -12 - i * 10, 20 + (i % 3) * 4, i % 2 ? -0.5 : Math.PI + 0.5, '#4f8a34')
  } else if (crop === 'salade') {
    for (let i = 0; i < 7; i++) leaf(ctx, 0, -4, 24, -Math.PI / 2 + (i - 3) * 0.42, '#5f9a3a', 0.6)
  } else if (crop === 'oignon') {
    ctx.strokeStyle = '#5f9a3a'
    ctx.lineCap = 'round'
    for (let i = 0; i < 5; i++) {
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, -6)
      ctx.quadraticCurveTo((i - 2) * 6, -40, (i - 2) * 12, -66 - (i % 2) * 8)
      ctx.stroke()
    }
  } else if (crop === 'ble') {
    ctx.strokeStyle = '#9db45a'
    ctx.lineWidth = 2
    for (let i = 0; i < 6; i++) {
      ctx.beginPath()
      ctx.moveTo((i - 2.5) * 3, 0)
      ctx.quadraticCurveTo((i - 2.5) * 5, -40, (i - 2.5) * 9, -78)
      ctx.stroke()
    }
  } else {
    // Chanvre : tige et feuilles palmées
    ctx.strokeStyle = '#4f7a2c'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -84)
    ctx.stroke()
    for (const [yy, dir] of [[-26, 1], [-44, -1], [-60, 1]]) {
      for (let k = -3; k <= 3; k++) leaf(ctx, 0, yy, 26 - Math.abs(k) * 4, (dir > 0 ? -0.2 : Math.PI + 0.2) + k * 0.28 * dir, '#3f7a2c', 0.22)
    }
  }
  ctx.restore()
}

/* ---------- Produits (mûrs / pas mûrs) ---------- */

function sphere(ctx, x, y, r, light, dark) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
  g.addColorStop(0, light)
  g.addColorStop(1, dark)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.beginPath()
  ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2)
  ctx.fill()
}

export function drawProduce(ctx, crop, ripe, x, y, s) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  if (crop === 'tomate') {
    const r = ripe ? 17 : 13
    sphere(ctx, 0, 0, r, ripe ? '#ff7a5a' : '#c4e08a', ripe ? '#b81d16' : '#5f9030')
    ctx.fillStyle = '#3f7a2c'
    for (let k = 0; k < 5; k++) {
      ctx.save()
      ctx.translate(0, -r + 2)
      ctx.rotate((k / 5) * Math.PI * 2)
      ctx.beginPath()
      ctx.ellipse(0, -4, 2.5, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  } else if (crop === 'salade') {
    const r = ripe ? 26 : 13
    const tones = ripe ? ['#3f7f2c', '#5fa03c', '#8cc855', '#b9e27a', '#dff3a6'] : ['#a9c36c', '#c7d98c', '#e2ebb4']
    tones.forEach((c, i) => {
      const rr = r * (1 - i / (tones.length + 0.5))
      ctx.fillStyle = c
      ctx.beginPath()
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 8) {
        const wob = rr * (1 + 0.08 * Math.sin(a * 5 + i))
        ctx.lineTo(Math.cos(a) * wob, Math.sin(a) * wob * 0.72 - i * 2)
      }
      ctx.fill()
    })
  } else if (crop === 'oignon') {
    const r = ripe ? 16 : 9
    sphere(ctx, 0, 0, r, ripe ? '#f4c27a' : '#fbfaf2', ripe ? '#a8642a' : '#cfcab4')
    ctx.strokeStyle = ripe ? 'rgba(110, 60, 20, 0.45)' : 'rgba(150, 150, 130, 0.4)'
    ctx.lineWidth = 1
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath()
      ctx.moveTo(k * 3, -r)
      ctx.quadraticCurveTo(k * r * 0.5, 0, k * 3, r)
      ctx.stroke()
    }
    ctx.fillStyle = ripe ? '#b07a3a' : '#e8e4d0'
    ctx.beginPath()
    ctx.moveTo(-3, -r + 1)
    ctx.lineTo(0, -r - 9)
    ctx.lineTo(3, -r + 1)
    ctx.fill()
    // Terre autour du bulbe
    ctx.fillStyle = '#4a3320'
    ctx.beginPath()
    ctx.ellipse(0, r * 0.55, r * 1.5, r * 0.5, 0, 0, Math.PI)
    ctx.fill()
  } else if (crop === 'ble') {
    const len = ripe ? 34 : 26
    ctx.strokeStyle = ripe ? '#c79a3a' : '#7fa84a'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, 16)
    ctx.lineTo(0, -len / 2)
    ctx.stroke()
    for (let k = 0; k < 8; k++) {
      for (const side of [-1, 1]) {
        sphere(ctx, side * 4, len / 2 - 6 - k * (len / 9), 4.2, ripe ? '#ffe39a' : '#c9e39a', ripe ? '#c8952e' : '#6f9a3a')
      }
    }
    // Barbes
    ctx.strokeStyle = ripe ? 'rgba(220, 180, 90, 0.8)' : 'rgba(150, 190, 100, 0.8)'
    ctx.lineWidth = 0.8
    for (let k = 0; k < 8; k++) {
      ctx.beginPath()
      ctx.moveTo(0, -len / 2 + k * 4)
      ctx.lineTo((k % 2 ? 1 : -1) * 10, -len / 2 + k * 4 - 14)
      ctx.stroke()
    }
  } else {
    const r = ripe ? 15 : 11
    const r2 = rng(5)
    for (let k = 0; k < 16; k++) {
      const a = r2() * Math.PI * 2
      const d = r2() * r
      sphere(ctx, Math.cos(a) * d, Math.sin(a) * d * 1.2, ripe ? 5 : 4, ripe ? '#d8b07a' : '#b9e08a', ripe ? '#6e4c26' : '#3f7a2c')
    }
  }
  ctx.restore()
}

const anchor = (it) => {
  const lane = LANES[it.lane]
  return { x: 60 + it.x * (W - 240), y: lane.y - 44 * lane.s, s: lane.s }
}

function drawBasket(ctx, count) {
  softShadow(ctx, BASKET.x, BASKET.y + 30, 70, 12, 0.4)
  const g = ctx.createLinearGradient(BASKET.x - 60, 0, BASKET.x + 60, 0)
  g.addColorStop(0, '#8a5a2a')
  g.addColorStop(0.5, '#d29a56')
  g.addColorStop(1, '#7a4c22')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(BASKET.x - 62, BASKET.y - 20)
  ctx.lineTo(BASKET.x + 62, BASKET.y - 20)
  ctx.lineTo(BASKET.x + 48, BASKET.y + 30)
  ctx.lineTo(BASKET.x - 48, BASKET.y + 30)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(70, 40, 14, 0.5)'
  ctx.lineWidth = 1.5
  for (let k = -55; k <= 55; k += 10) {
    ctx.beginPath()
    ctx.moveTo(BASKET.x + k, BASKET.y - 20)
    ctx.lineTo(BASKET.x + k * 0.78, BASKET.y + 30)
    ctx.stroke()
  }
  for (let yy = BASKET.y - 10; yy < BASKET.y + 30; yy += 10) {
    ctx.beginPath()
    ctx.moveTo(BASKET.x - 60, yy)
    ctx.lineTo(BASKET.x + 60, yy)
    ctx.stroke()
  }
  ctx.strokeStyle = '#8a5a2a'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.ellipse(BASKET.x, BASKET.y - 20, 56, 46, 0, Math.PI, 0)
  ctx.stroke()
  label(ctx, String(count), BASKET.x, BASKET.y + 6, { size: 20, weight: 800 })
}

export function HarvestPlay({ p, crop, onDone }) {
  const t0 = useRef(performance.now())
  const gestures = useRef([])
  const got = useRef(new Map()) // id → { t, ripe }
  const flying = useRef([])
  const flash = useRef([])
  const parts = useRef([])
  const done = useRef(false)

  const onDown = (e) => {
    e.preventDefault()
    if (done.current) return
    const t = Math.round(performance.now() - t0.current)
    const pos = toCanvas(e.currentTarget, e)
    let best = null
    let bestD = Infinity
    for (const it of p.list) {
      if (got.current.has(it.id) || t < it.at || t > it.at + it.life) continue
      const a = anchor(it)
      const d = Math.hypot(pos.x - a.x, pos.y - a.y)
      if (d < 38 * a.s && d < bestD) {
        best = it
        bestD = d
      }
    }
    if (!best) return
    gestures.current.push([t, best.id])
    got.current.set(best.id, { t, ripe: best.ripe })
    const a = anchor(best)
    const now = performance.now()
    flying.current.push({ it: best, from: a, born: now })
    flash.current.push({ x: a.x, y: a.y - 30, text: best.ripe ? 'Mûr !' : 'Pas mûr', color: best.ripe ? '#c9ffb0' : '#ff9a8a', born: now })
    for (let k = 0; k < 10; k++) parts.current.push({ x: a.x, y: a.y, vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 100, size: 2 + Math.random() * 2, color: best.ripe ? '#9fd36a' : '#d0b080', life: 0.6, max: 0.6 })
  }

  const ref = useFarmCanvas((ctx, nowMs, dt) => {
    const t = nowMs - t0.current
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone(gestures.current)
    }
    drawBackdrop(ctx, 'field')
    // Rangs du fond vers l'avant
    LANES.forEach((lane, li) => {
      // Butte du rang
      const g = ctx.createLinearGradient(0, lane.y - 18 * lane.s, 0, lane.y + 14 * lane.s)
      g.addColorStop(0, '#7a5a38')
      g.addColorStop(1, '#3e2a17')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(W / 2 - 60, lane.y, 520, 16 * lane.s, 0, 0, Math.PI * 2)
      ctx.fill()
      // Plants de décor
      for (let x = 70 + (li % 2) * 40; x < W - 170; x += 92 * lane.s) drawPlant(ctx, crop, x, lane.y, lane.s, Math.sin(nowMs / 900 + x))
      // Produits visibles sur ce rang
      for (const it of p.list) {
        if (it.lane !== li || got.current.has(it.id) || t < it.at || t > it.at + it.life) continue
        const a = anchor(it)
        const age = t - it.at
        const left = it.at + it.life - t
        const pop = Math.min(1, age / 160)
        const fade = Math.min(1, left / 250)
        ctx.globalAlpha = fade
        drawPlant(ctx, crop, a.x, lane.y, lane.s * 1.05, 0)
        drawProduce(ctx, crop, it.ripe, a.x, a.y, a.s * (0.6 + 0.4 * pop))
        // Temps restant : anneau autour du fruit
        ctx.strokeStyle = 'rgba(255, 248, 220, 0.7)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(a.x, a.y, 30 * a.s, -Math.PI / 2, -Math.PI / 2 + (left / it.life) * Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 1
      }
    })
    // Fruits cueillis qui volent vers le panier (les verts tombent)
    flying.current = flying.current.filter((f) => nowMs - f.born < 600)
    for (const f of flying.current) {
      const k = (nowMs - f.born) / 600
      if (f.it.ripe) {
        const x = f.from.x + (BASKET.x - f.from.x) * k
        const y = f.from.y + (BASKET.y - 20 - f.from.y) * k - Math.sin(k * Math.PI) * 120
        drawProduce(ctx, crop, true, x, y, f.from.s * (1 - k * 0.3))
      } else {
        drawProduce(ctx, crop, false, f.from.x + Math.sin(k * 30) * 4, f.from.y + k * k * 80, f.from.s)
      }
    }
    const ripeCount = [...got.current.values()].filter((g) => g.ripe).length
    drawBasket(ctx, ripeCount)
    stepParticles(parts.current, dt)
    drawParticles(ctx, parts.current)
    flash.current = flash.current.filter((f) => nowMs - f.born < 900)
    for (const f of flash.current) {
      const k = (nowMs - f.born) / 900
      label(ctx, f.text, f.x, f.y - k * 30, { size: 18, weight: 800, color: f.color, alpha: 1 - k })
    }
    motes(ctx, nowMs)
    vignette(ctx)
    pill(ctx, 'Clique les produits mûrs', 480, 40)
    timeBar(ctx, t / p.duration)
  })

  return <canvas ref={ref} className="pn-farm-canvas" onPointerDown={onDown} />
}
