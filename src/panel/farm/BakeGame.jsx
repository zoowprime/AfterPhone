import { useRef } from 'react'
import { bakeEnd, bakeMinDuration, browning, loafPoints } from './fieldRules'
import { drawBackdrop, drawParticles, label, mixColor, motes, pill, rng, roundRect, softShadow, stepParticles, toCanvas, useFarmCanvas, vignette } from './farmCanvas'

/* =========================================
   MINI-JEU « FOURNIL » (blé de la ferme → pains)
   Quatre pains cuisent dans le four à bois, chacun à sa vitesse.
   Clique un pain pour le sortir quand il est bien doré (jauge sous le four).
   Trop tôt il est pâle, trop tard il brûle. Clics bruts [t, n°] → serveur.
   ========================================= */

export const BAKE_HOW = 'Quatre pains cuisent dans le four, chacun à sa vitesse. Clique un pain pour le sortir quand sa jauge arrive dans la zone dorée. Trop tard, il brûle.'

const OVEN = { x: 480, y: 392 }
const SLOTS = [342, 432, 528, 618]
const LOAF_Y = 352
const BOARD_Y = 492

function loafColor(b) {
  if (b < 1) return mixColor('#f3e2b8', '#cf8f3e', b)
  return mixColor('#cf8f3e', '#2a1a10', Math.min(1, (b - 1) / 0.5))
}

function drawLoaf(ctx, x, y, s, b, seed) {
  softShadow(ctx, x, y + 14 * s, 46 * s, 8 * s, 0.4)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  const base = loafColor(b)
  ctx.fillStyle = base
  ctx.beginPath()
  ctx.ellipse(0, 0, 44, 22, 0, 0, Math.PI * 2)
  ctx.fill()
  // Volume : lumière en haut, ombre en bas
  const shade = ctx.createLinearGradient(0, -22, 0, 22)
  shade.addColorStop(0, 'rgba(255, 245, 220, 0.35)')
  shade.addColorStop(0.5, 'rgba(255, 245, 220, 0)')
  shade.addColorStop(1, 'rgba(40, 20, 8, 0.35)')
  ctx.fillStyle = shade
  ctx.fill()
  // Grignes (entailles)
  const r = rng(seed)
  ctx.strokeStyle = b < 0.4 ? 'rgba(200, 170, 120, 0.7)' : mixColor('#f6dfa4', '#1a0f08', Math.min(1, b / 1.4))
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath()
    ctx.moveTo(k * 18 - 9, -6 + r() * 3)
    ctx.quadraticCurveTo(k * 18, -12, k * 18 + 9, -2 + r() * 3)
    ctx.stroke()
  }
  // Farine
  if (b < 1.1) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'
    for (let k = 0; k < 14; k++) {
      ctx.beginPath()
      ctx.arc((r() - 0.5) * 70, (r() - 0.5) * 26, 1.4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

function drawOven(ctx, now) {
  // Socle en pierre
  softShadow(ctx, OVEN.x, 474, 300, 22, 0.45)
  const st = ctx.createLinearGradient(0, 380, 0, 470)
  st.addColorStop(0, '#9c958a')
  st.addColorStop(1, '#5e574e')
  ctx.fillStyle = st
  roundRect(ctx, OVEN.x - 290, 380, 580, 92, 10)
  ctx.fill()
  const r = rng(77)
  ctx.save()
  roundRect(ctx, OVEN.x - 290, 380, 580, 92, 10)
  ctx.clip()
  for (let row = 0; row < 3; row++) {
    for (let x = OVEN.x - 290 + (row % 2) * 30; x < OVEN.x + 290; x += 60) {
      ctx.strokeStyle = 'rgba(40, 36, 30, 0.35)'
      ctx.lineWidth = 1.5
      roundRect(ctx, x + 2, 384 + row * 29, 56, 26, 5)
      ctx.stroke()
      ctx.fillStyle = `rgba(255, 255, 255, ${0.03 + r() * 0.05})`
      ctx.fill()
    }
  }
  ctx.restore()
  // Dôme en briques
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(OVEN.x, 384, 270, 250, 0, Math.PI, 0)
  ctx.closePath()
  const dome = ctx.createRadialGradient(OVEN.x - 90, 170, 20, OVEN.x, 384, 290)
  dome.addColorStop(0, '#c9714a')
  dome.addColorStop(0.7, '#934328')
  dome.addColorStop(1, '#5e2a18')
  ctx.fillStyle = dome
  ctx.fill()
  ctx.clip()
  ctx.strokeStyle = 'rgba(60, 24, 12, 0.35)'
  ctx.lineWidth = 2
  for (let ring = 1; ring < 9; ring++) {
    ctx.beginPath()
    ctx.ellipse(OVEN.x, 384, 270 - ring * 2, 250 - ring * 28, 0, Math.PI, 0)
    ctx.stroke()
  }
  for (let ring = 0; ring < 9; ring++) {
    const ry = 250 - ring * 28
    for (let k = 0; k < 14; k++) {
      const a = Math.PI + ((k + (ring % 2) * 0.5) / 14) * Math.PI
      ctx.beginPath()
      ctx.moveTo(OVEN.x + Math.cos(a) * 270, 384 + Math.sin(a) * ry)
      ctx.lineTo(OVEN.x + Math.cos(a) * 270, 384 + Math.sin(a) * (ry - 28))
      ctx.stroke()
    }
  }
  ctx.restore()
  // Bouche du four et feu au fond
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(OVEN.x - 190, 384)
  ctx.lineTo(OVEN.x - 190, 300)
  ctx.ellipse(OVEN.x, 300, 190, 110, 0, Math.PI, 0)
  ctx.lineTo(OVEN.x + 190, 384)
  ctx.closePath()
  const inside = ctx.createRadialGradient(OVEN.x, 330, 10, OVEN.x, 330, 220)
  inside.addColorStop(0, '#5a2a12')
  inside.addColorStop(1, '#1a0b05')
  ctx.fillStyle = inside
  ctx.fill()
  ctx.clip()
  const flick = 0.85 + 0.15 * Math.sin(now / 90) * Math.sin(now / 37)
  const fire = ctx.createRadialGradient(OVEN.x, 300, 5, OVEN.x, 300, 170 * flick)
  fire.addColorStop(0, 'rgba(255, 214, 120, 0.85)')
  fire.addColorStop(0.35, 'rgba(255, 120, 40, 0.5)')
  fire.addColorStop(1, 'rgba(255, 80, 20, 0)')
  ctx.fillStyle = fire
  ctx.fillRect(OVEN.x - 200, 180, 400, 220)
  // Braises et flammes au fond
  for (let k = 0; k < 9; k++) {
    const x = OVEN.x - 130 + k * 32
    const h = 30 + 18 * Math.sin(now / 120 + k * 1.7)
    const fl = ctx.createLinearGradient(0, 300 - h, 0, 300)
    fl.addColorStop(0, 'rgba(255, 230, 140, 0)')
    fl.addColorStop(1, 'rgba(255, 140, 40, 0.75)')
    ctx.fillStyle = fl
    ctx.beginPath()
    ctx.moveTo(x - 12, 302)
    ctx.quadraticCurveTo(x - 6, 300 - h * 0.6, x, 300 - h)
    ctx.quadraticCurveTo(x + 6, 300 - h * 0.6, x + 12, 302)
    ctx.fill()
  }
  // Sole du four
  ctx.fillStyle = '#3a2418'
  ctx.fillRect(OVEN.x - 200, 372, 400, 20)
  ctx.restore()
  // Arche de briques autour de la bouche
  ctx.strokeStyle = '#b25a36'
  ctx.lineWidth = 16
  ctx.beginPath()
  ctx.moveTo(OVEN.x - 198, 384)
  ctx.lineTo(OVEN.x - 198, 300)
  ctx.ellipse(OVEN.x, 300, 198, 118, 0, Math.PI, 0)
  ctx.lineTo(OVEN.x + 198, 384)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(60, 20, 8, 0.45)'
  ctx.lineWidth = 1.5
  for (let k = 0; k <= 14; k++) {
    const a = Math.PI + (k / 14) * Math.PI
    ctx.beginPath()
    ctx.moveTo(OVEN.x + Math.cos(a) * 190, 300 + Math.sin(a) * 110)
    ctx.lineTo(OVEN.x + Math.cos(a) * 206, 300 + Math.sin(a) * 126)
    ctx.stroke()
  }
}

function drawBoard(ctx) {
  softShadow(ctx, OVEN.x, BOARD_Y + 30, 260, 12, 0.45)
  const g = ctx.createLinearGradient(0, BOARD_Y - 10, 0, BOARD_Y + 30)
  g.addColorStop(0, '#d7a46a')
  g.addColorStop(1, '#8a5a30')
  ctx.fillStyle = g
  roundRect(ctx, OVEN.x - 250, BOARD_Y - 6, 500, 34, 10)
  ctx.fill()
  ctx.strokeStyle = 'rgba(90, 50, 20, 0.35)'
  ctx.lineWidth = 1
  for (let k = 0; k < 5; k++) {
    ctx.beginPath()
    ctx.moveTo(OVEN.x - 240, BOARD_Y + k * 6)
    ctx.bezierCurveTo(OVEN.x - 80, BOARD_Y + k * 6 + 3, OVEN.x + 80, BOARD_Y + k * 6 - 3, OVEN.x + 240, BOARD_Y + k * 6)
    ctx.stroke()
  }
}

// Jauge de cuisson d'un pain (sous le four)
function drawGauge(ctx, x, b, p, out) {
  const w = 70
  const y = 410
  ctx.fillStyle = 'rgba(20, 12, 6, 0.6)'
  roundRect(ctx, x - w / 2 - 4, y - 6, w + 8, 16, 8)
  ctx.fill()
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  g.addColorStop(0, '#f3e2b8')
  g.addColorStop(0.7, '#cf8f3e')
  g.addColorStop(1, '#2a1a10')
  ctx.fillStyle = g
  roundRect(ctx, x - w / 2, y - 2, w, 8, 4)
  ctx.fill()
  const at = (v) => x - w / 2 + (Math.min(p.burn, v) / p.burn) * w
  ctx.strokeStyle = '#9cff8a'
  ctx.lineWidth = 2
  ctx.strokeRect(at(1 - p.tolerance / 2), y - 4, at(1 + p.tolerance / 2) - at(1 - p.tolerance / 2), 12)
  ctx.fillStyle = out ? '#ffffff' : '#fff2c8'
  ctx.beginPath()
  ctx.moveTo(at(b), y - 6)
  ctx.lineTo(at(b) - 5, y - 13)
  ctx.lineTo(at(b) + 5, y - 13)
  ctx.closePath()
  ctx.fill()
}

export function BakePlay({ p, onDone }) {
  const t0 = useRef(performance.now())
  const gestures = useRef([])
  const outAt = useRef(Array(p.loaves).fill(null))
  const parts = useRef([])
  const flash = useRef([])
  const done = useRef(false)

  const onDown = (e) => {
    e.preventDefault()
    if (done.current) return
    const t = Math.round(performance.now() - t0.current)
    const pos = toCanvas(e.currentTarget, e)
    const i = SLOTS.findIndex((x) => Math.abs(pos.x - x) < 46 && Math.abs(pos.y - LOAF_Y) < 40)
    if (i < 0 || outAt.current[i] !== null) return
    const b = browning(p, i, t)
    if (b > p.burn) return
    gestures.current.push([t, i])
    outAt.current[i] = t
    const pts = loafPoints(p, i, t)
    flash.current.push({ x: SLOTS[i], text: pts >= 0.95 ? 'Parfait' : pts >= 0.6 ? 'Bien doré' : b < 1 ? 'Trop pâle' : 'Trop cuit', color: pts >= 0.6 ? '#ffe08a' : '#ffb08a', born: performance.now() })
  }

  const ref = useFarmCanvas((ctx, nowMs, dt) => {
    const t = nowMs - t0.current
    const allOut = outAt.current.every((o, i) => o !== null || browning(p, i, t) > p.burn)
    const lastOut = Math.max(0, ...outAt.current.filter((o) => o !== null))
    const end = Math.max(bakeMinDuration(p) + 700, allOut ? lastOut + 900 : bakeEnd(p) + 600)
    if ((allOut || t > bakeEnd(p) + 600) && t >= end && !done.current) {
      done.current = true
      onDone(gestures.current)
    }

    drawBackdrop(ctx, 'yard')
    drawOven(ctx, nowMs)
    drawBoard(ctx)
    SLOTS.forEach((x, i) => {
      const o = outAt.current[i]
      const b = browning(p, i, o ?? t)
      if (o === null) {
        drawLoaf(ctx, x, LOAF_Y, 0.82, b, i + 3)
        // Fumée d'un pain qui brûle, vapeur d'un pain qui cuit
        if (Math.random() < dt * (b > 1.15 ? 18 : 5)) {
          parts.current.push({ x: x + (Math.random() - 0.5) * 40, y: LOAF_Y - 14, vx: (Math.random() - 0.5) * 12, vy: -30, g: -14, size: 8, grow: 18, color: b > 1.15 ? 'rgba(60, 50, 45, 0.6)' : 'rgba(255, 255, 255, 0.45)', soft: true, life: 1.4, max: 1.4, alpha: 0.7 })
        }
      } else {
        const k = Math.min(1, (t - o) / 450)
        const ease = k * k * (3 - 2 * k)
        drawLoaf(ctx, x + (SLOTS[i] - x) * ease, LOAF_Y + (BOARD_Y - LOAF_Y) * ease, 0.82 + 0.25 * ease, b, i + 3)
      }
      drawGauge(ctx, x, b, p, o !== null)
    })
    stepParticles(parts.current, dt)
    drawParticles(ctx, parts.current)
    flash.current = flash.current.filter((f) => nowMs - f.born < 1000)
    for (const f of flash.current) {
      const k = (nowMs - f.born) / 1000
      label(ctx, f.text, f.x, 250 - k * 40, { size: 20, weight: 800, color: f.color, alpha: 1 - k })
    }
    motes(ctx, nowMs)
    vignette(ctx)
    pill(ctx, allOut ? 'Fournée terminée' : 'Sors chaque pain quand il est doré', 480, 40)
  })

  return <canvas ref={ref} className="pn-farm-canvas" onPointerDown={onDown} />
}
