import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bagRun, mixZone, rotation, rotationAt, heatAt } from './compostRules'
import {
  H,
  W,
  drawBackdrop,
  drawParticles,
  label,
  motes,
  pill,
  plank,
  rgba,
  rng,
  roundRect,
  softShadow,
  stepParticles,
  timeBar,
  toCanvas,
  useFarmCanvas,
  vignette,
} from './farmCanvas'
import './Farm.css'

/* =========================================
   MINI-JEU « COMPOSTAGE » (ferme → sacs d'engrais)
     1. Mélanger : maintiens Espace (ou le clic) pour verser le fumier, relâche
        pour les déchets verts. Garde l'équilibre dans la zone verte.
     2. Retourner le tas : décris des cercles autour du tas avec la fourche.
        Le tas chauffe tout seul ; le retourner l'aère et le refroidit.
        Garde le thermomètre entre 55 et 65 °C.
     3. Ensacher : ferme chaque sac (Espace ou clic) quand la balance touche 25 kg.
   Les gestes bruts partent au serveur, qui recalcule le score (compostRules.js).
   ========================================= */

const PHASES = [
  { id: 'mix', title: 'Mélanger', how: 'Maintiens Espace (ou le clic) pour verser du fumier, relâche pour verser des déchets verts. L’aiguille doit rester dans la zone verte, qui bouge doucement.' },
  { id: 'turn', title: 'Retourner le tas', how: 'Fais tourner la fourche autour du tas avec la souris (ou le doigt). Le tas chauffe tout seul : plus tu tournes vite, plus il refroidit. Garde le thermomètre entre 55 et 65 °C.' },
  { id: 'bag', title: 'Ensacher', how: 'Chaque sac se remplit sous la trémie. Appuie sur Espace (ou clique) pour le fermer quand la balance arrive pile sur 25 kg. Trop tard, il déborde.' },
]

const DUNG = ['#4a2f1b', '#5b3a22', '#3b2414', '#6a4528']
const GREEN = ['#6f9a3a', '#88ad48', '#557f2e', '#a3b85a']

/* ---------- Clavier + clic « maintenu » ---------- */

function useHold(onDown, onUp) {
  const downRef = useRef(onDown)
  const upRef = useRef(onUp)
  downRef.current = onDown
  upRef.current = onUp
  useEffect(() => {
    const kd = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) downRef.current()
      }
    }
    const ku = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        upRef.current()
      }
    }
    const pu = () => upRef.current()
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    window.addEventListener('pointerup', pu)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('pointerup', pu)
    }
  }, [])
}

/* =========================================
   PHASE 1 : MÉLANGER
   ========================================= */

function drawWheelbarrow(ctx, tilt, now) {
  ctx.save()
  ctx.translate(250, 378)
  softShadow(ctx, -10, 6, 110, 12, 0.35)
  ctx.rotate(-tilt)
  // Brancards
  ctx.strokeStyle = '#6b4a2c'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-150, -8)
  ctx.lineTo(10, -36)
  ctx.stroke()
  // Benne
  const g = ctx.createLinearGradient(-110, -110, -10, 0)
  g.addColorStop(0, '#5f8f6c')
  g.addColorStop(1, '#2f5640')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(-130, -92)
  ctx.lineTo(40, -102)
  ctx.lineTo(10, -30)
  ctx.lineTo(-96, -26)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-130, -92)
  ctx.lineTo(40, -102)
  ctx.stroke()
  // Fumier dans la benne
  const r = rng(3)
  // Tas de fumier bombé, puis mottes par-dessus
  const mound = ctx.createRadialGradient(-50, -112, 4, -45, -98, 90)
  mound.addColorStop(0, '#6a4528')
  mound.addColorStop(1, '#33200f')
  ctx.fillStyle = mound
  ctx.beginPath()
  ctx.moveTo(-128, -92)
  ctx.quadraticCurveTo(-50, -138, 38, -101)
  ctx.closePath()
  ctx.fill()
  for (let i = 0; i < 46; i++) {
    const u = r()
    const x = -122 + u * 154
    const top = -94 - Math.sin(u * Math.PI) * 20
    ctx.fillStyle = DUNG[i % 4]
    ctx.beginPath()
    ctx.ellipse(x, top + r() * 12, 4 + r() * 5, 3 + r() * 3, r() * 3, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 10; i++) {
    ctx.strokeStyle = '#c9a85a'
    ctx.lineWidth = 1.4
    const x = -110 + r() * 130
    const y = -108 - r() * 10
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 10 + r() * 8, y - 3 + r() * 6)
    ctx.stroke()
  }
  // Roue
  ctx.fillStyle = '#222'
  ctx.beginPath()
  ctx.arc(22, -18, 20, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#8b8f92'
  ctx.beginPath()
  ctx.arc(22, -18, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#555'
  ctx.lineWidth = 2
  for (let k = 0; k < 4; k++) {
    const a = now / 400 + (k * Math.PI) / 2
    ctx.beginPath()
    ctx.moveTo(22, -18)
    ctx.lineTo(22 + Math.cos(a) * 18, -18 + Math.sin(a) * 18)
    ctx.stroke()
  }
  ctx.restore()
}

function drawCrate(ctx, tilt) {
  ctx.save()
  ctx.translate(712, 392)
  softShadow(ctx, 0, 4, 90, 12, 0.35)
  ctx.scale(0.9, 0.9)
  ctx.rotate(tilt)
  // Herbes et feuilles qui dépassent
  const r = rng(8)
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = GREEN[i % 4]
    ctx.beginPath()
    ctx.ellipse(-80 + r() * 160, -112 - r() * 20, 10 + r() * 8, 4 + r() * 3, r() * 3, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 4; i++) plank(ctx, -88, -104 + i * 26, 176, 22, { seed: 30 + i, base: '#b88b58', dark: '#7a5534' })
  ctx.fillStyle = 'rgba(60, 38, 18, 0.5)'
  ctx.fillRect(-88, -104, 8, 100)
  ctx.fillRect(80, -104, 8, 100)
  ctx.restore()
}

// Bac à compost à claire-voie : les couches se voient entre les planches
function drawBin(ctx, layers, level) {
  const x0 = 360
  const x1 = 600
  const top = 300
  const bottom = 470
  softShadow(ctx, 480, bottom + 4, 170, 14, 0.4)
  // Fond du bac
  for (let i = 0; i < 7; i++) plank(ctx, x0 + 10, top + i * 24, x1 - x0 - 20, 22, { seed: 60 + i, base: '#6e5035', dark: '#47321f' })
  // Couches de matière (du bas vers le haut)
  const depth = bottom - top - 8
  const surface = bottom - depth * level
  const n = layers.length || 1
  ctx.save()
  ctx.beginPath()
  ctx.rect(x0 + 6, top, x1 - x0 - 12, bottom - top)
  ctx.clip()
  layers.forEach((c, i) => {
    const y1 = bottom - (depth * level * i) / n
    const y2 = bottom - (depth * level * (i + 1)) / n
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.moveTo(x0, y1 + 1)
    for (let x = x0; x <= x1; x += 20) ctx.lineTo(x, y2 + Math.sin(x / 17 + i) * 2.5)
    ctx.lineTo(x1, y1 + 1)
    ctx.closePath()
    ctx.fill()
  })
  // Relief de la surface
  const sg = ctx.createLinearGradient(0, surface - 8, 0, surface + 14)
  sg.addColorStop(0, 'rgba(255, 230, 190, 0.18)')
  sg.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = sg
  ctx.fillRect(x0, surface - 8, x1 - x0, 22)
  ctx.restore()
  // Planches de face (avec jours) et poteaux
  for (let i = 0; i < 4; i++) plank(ctx, x0 - 6, top + 26 + i * 42, x1 - x0 + 12, 18, { seed: 80 + i, base: '#b58654', dark: '#7a5534' })
  for (const x of [x0 - 14, x1 + 2]) {
    const g = ctx.createLinearGradient(x, 0, x + 14, 0)
    g.addColorStop(0, '#8a6038')
    g.addColorStop(1, '#5a3c22')
    ctx.fillStyle = g
    roundRect(ctx, x, top - 10, 14, bottom - top + 14, 3)
    ctx.fill()
  }
  return surface
}

function drawBalanceGauge(ctx, g, zone, width, inside) {
  const x = 868
  const y0 = 120
  const y1 = 420
  const h = y1 - y0
  const yOf = (v) => y1 - v * h
  // Panneau
  ctx.save()
  ctx.fillStyle = 'rgba(28, 20, 12, 0.55)'
  roundRect(ctx, x - 52, y0 - 56, 104, h + 100, 18)
  ctx.fill()
  label(ctx, 'Équilibre', x, y0 - 34, { size: 14, weight: 700 })
  label(ctx, 'Fumier', x, y0 - 14, { size: 12, color: '#e7c9a0' })
  label(ctx, 'Déchets verts', x, y1 + 22, { size: 12, color: '#cfe6a4' })
  // Tube
  const tube = ctx.createLinearGradient(0, y0, 0, y1)
  tube.addColorStop(0, '#5b3a22')
  tube.addColorStop(1, '#6f9a3a')
  ctx.fillStyle = tube
  ctx.globalAlpha = 0.55
  roundRect(ctx, x - 14, y0, 28, h, 14)
  ctx.fill()
  ctx.globalAlpha = 1
  // Zone verte
  const zy1 = yOf(Math.min(1, zone + width / 2))
  const zy2 = yOf(Math.max(0, zone - width / 2))
  ctx.shadowColor = 'rgba(120, 255, 140, 0.8)'
  ctx.shadowBlur = inside ? 16 : 6
  ctx.fillStyle = 'rgba(110, 230, 120, 0.55)'
  roundRect(ctx, x - 18, zy1, 36, zy2 - zy1, 8)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(200, 255, 200, 0.9)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // Reflet du verre
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(x - 7, y0 + 12)
  ctx.lineTo(x - 7, y1 - 12)
  ctx.stroke()
  // Aiguille
  const my = yOf(g)
  ctx.fillStyle = inside ? '#b8ffb0' : '#ffcf7a'
  ctx.beginPath()
  ctx.moveTo(x - 30, my)
  ctx.lineTo(x - 44, my - 8)
  ctx.lineTo(x - 44, my + 8)
  ctx.closePath()
  ctx.fill()
  ctx.fillRect(x - 22, my - 1.5, 44, 3)
  ctx.restore()
}

function MixPhase({ p, onDone }) {
  const t0 = useRef(performance.now())
  const holds = useRef([])
  const down = useRef(null)
  const sim = useRef({ t: 0, g: 0.5, inside: 0, total: 0 })
  const layers = useRef([])
  const parts = useRef([])
  const tilt = useRef({ barrow: 0, crate: 0 })
  const done = useRef(false)

  const now = () => Math.round(performance.now() - t0.current)
  useHold(
    () => {
      if (!done.current && down.current === null) down.current = now()
    },
    () => {
      if (down.current !== null) {
        holds.current.push([down.current, Math.min(now(), p.duration)])
        down.current = null
      }
    },
  )
  const holdingAt = (t) => holds.current.some(([a, b]) => t >= a && t < b) || (down.current !== null && t >= down.current)

  const ref = useFarmCanvas((ctx, nowMs, dt) => {
    const t = nowMs - t0.current
    const s = sim.current
    // Simulation pas à pas (mêmes règles que le serveur)
    while (s.t < Math.min(t, p.duration)) {
      const h = holdingAt(s.t)
      s.g = Math.max(0, Math.min(1, s.g + (h ? p.up : -p.down) * (p.step / 1000)))
      if (s.t >= p.warmup) {
        s.total++
        if (Math.abs(s.g - mixZone(p, s.t)) <= p.width / 2) s.inside++
      }
      if (s.t % 240 === 0) {
        const r = Math.random()
        layers.current.push(h ? DUNG[Math.floor(r * 4)] : GREEN[Math.floor(r * 4)])
      }
      s.t += p.step
    }
    if (t >= p.duration && !done.current) {
      done.current = true
      if (down.current !== null) {
        holds.current.push([down.current, p.duration])
        down.current = null
      }
      onDone({ mix: holds.current }, Math.min(100, Math.round(((s.inside / (s.total || 1)) / 0.85) * 100)))
    }
    const holding = !done.current && holdingAt(t)

    // Bascule de la brouette et de la caisse
    tilt.current.barrow += ((holding ? 0.32 : 0) - tilt.current.barrow) * Math.min(1, dt * 7)
    tilt.current.crate += ((holding || done.current ? 0 : 0.3) - tilt.current.crate) * Math.min(1, dt * 7)

    drawBackdrop(ctx)
    const level = 0.18 + 0.72 * Math.min(1, t / p.duration)
    const surface = drawBin(ctx, layers.current, level)
    drawWheelbarrow(ctx, tilt.current.barrow, nowMs)
    drawCrate(ctx, tilt.current.crate)

    // Flux de matière
    if (!done.current) {
      const n = Math.round(dt * 70)
      for (let i = 0; i < n; i++) {
        if (holding) {
          parts.current.push({ x: 300 + Math.random() * 14, y: 300 + Math.random() * 10, vx: 150 + Math.random() * 60, vy: -30 - Math.random() * 40, size: 4 + Math.random() * 5, color: DUNG[i % 4], life: 2, max: 2, killY: surface + 4 })
        } else {
          parts.current.push({ x: 646 - Math.random() * 14, y: 300 + Math.random() * 10, vx: -150 - Math.random() * 60, vy: -30 - Math.random() * 40, size: 3 + Math.random() * 4, color: GREEN[i % 4], life: 2, max: 2, killY: surface + 4, rect: true })
        }
      }
    }
    stepParticles(parts.current, dt)
    drawParticles(ctx, parts.current)

    const zone = mixZone(p, Math.min(t, p.duration))
    const inside = Math.abs(s.g - zone) <= p.width / 2
    motes(ctx, nowMs)
    vignette(ctx)
    drawBalanceGauge(ctx, s.g, zone, p.width, inside)
    pill(ctx, holding ? 'Fumier…' : 'Déchets verts…', 480, 40, { bg: holding ? 'rgba(74, 47, 27, 0.8)' : 'rgba(70, 104, 40, 0.8)' })
    timeBar(ctx, t / p.duration)
    if (t > p.warmup) {
      pill(ctx, inside ? 'Bon équilibre' : s.g > zone ? 'Trop de fumier' : 'Trop de déchets verts', 480, 108, { size: 13, h: 26, color: inside ? '#c9ffc0' : '#ffd79a' })
    }
  })

  return <canvas ref={ref} className="pn-farm-canvas" onPointerDown={(e) => { e.preventDefault(); if (!done.current && down.current === null) down.current = now() }} />
}

/* =========================================
   PHASE 2 : RETOURNER LE TAS
   ========================================= */

const HEAP = { x: 470, y: 478, rx: 270, ry: 150 }

// Morceaux de matière du tas (pré-calculés)
const HEAP_BITS = (() => {
  const r = rng(42)
  const bits = []
  for (let i = 0; i < 420; i++) {
    const a = Math.PI + r() * Math.PI
    const d = Math.sqrt(r())
    const kind = r()
    bits.push({
      x: HEAP.x + Math.cos(a) * HEAP.rx * d * 0.96,
      y: HEAP.y + Math.sin(a) * HEAP.ry * d * 0.96,
      kind: kind < 0.5 ? 'clump' : kind < 0.75 ? 'straw' : 'leaf',
      color: kind < 0.5 ? DUNG[i % 4] : kind < 0.75 ? '#cdb06a' : GREEN[i % 4],
      size: 3 + r() * 6,
      rot: r() * Math.PI,
      ph: r() * 6.28,
    })
  }
  return bits
})()

function drawHeap(ctx, temp, churn) {
  softShadow(ctx, HEAP.x, HEAP.y + 8, HEAP.rx + 30, 26, 0.45)
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(HEAP.x, HEAP.y, HEAP.rx, HEAP.ry, 0, Math.PI, 0)
  ctx.closePath()
  const g = ctx.createRadialGradient(HEAP.x - 80, HEAP.y - 120, 20, HEAP.x, HEAP.y, HEAP.rx)
  g.addColorStop(0, '#7a5434')
  g.addColorStop(0.6, '#4d321d')
  g.addColorStop(1, '#2e1c0f')
  ctx.fillStyle = g
  ctx.fill()
  ctx.clip()
  for (const b of HEAP_BITS) {
    const wob = Math.sin(churn * 0.9 + b.ph) * 4
    const x = b.x + wob
    const y = b.y + Math.cos(churn * 0.7 + b.ph) * 2
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(b.rot + churn * 0.05)
    ctx.fillStyle = b.color
    ctx.strokeStyle = b.color
    if (b.kind === 'straw') {
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(-b.size * 1.6, 0)
      ctx.lineTo(b.size * 1.6, 0)
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.ellipse(0, 0, b.size, b.size * (b.kind === 'leaf' ? 0.45 : 0.7), 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  // Lumière rasante
  const light = ctx.createLinearGradient(HEAP.x - HEAP.rx, HEAP.y - HEAP.ry, HEAP.x + HEAP.rx, HEAP.y)
  light.addColorStop(0, 'rgba(255, 210, 150, 0.22)')
  light.addColorStop(1, 'rgba(0, 0, 0, 0.3)')
  ctx.fillStyle = light
  ctx.fillRect(HEAP.x - HEAP.rx, HEAP.y - HEAP.ry, HEAP.rx * 2, HEAP.ry)
  // Chaleur : rougeoie trop chaud, grisaille trop froid
  if (temp > 65) {
    const k = Math.min(1, (temp - 65) / 15)
    const hg = ctx.createRadialGradient(HEAP.x, HEAP.y - 40, 10, HEAP.x, HEAP.y - 40, HEAP.rx)
    hg.addColorStop(0, `rgba(255, 110, 40, ${0.5 * k})`)
    hg.addColorStop(1, 'rgba(255, 110, 40, 0)')
    ctx.fillStyle = hg
    ctx.fillRect(HEAP.x - HEAP.rx, HEAP.y - HEAP.ry, HEAP.rx * 2, HEAP.ry)
  } else if (temp < 55) {
    ctx.fillStyle = `rgba(110, 140, 170, ${Math.min(0.35, ((55 - temp) / 20) * 0.35)})`
    ctx.fillRect(HEAP.x - HEAP.rx, HEAP.y - HEAP.ry, HEAP.rx * 2, HEAP.ry)
  }
  ctx.restore()
}

function drawFork(ctx, px, py) {
  const dx = (px - HEAP.x) * 0.5
  const len = Math.hypot(dx, 260)
  const ux = dx / len
  const uy = -260 / len
  const hx = px + ux * 270
  const hy = py + uy * 270
  ctx.save()
  softShadow(ctx, px + 20, py + 10, 40, 8, 0.3)
  // Manche
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#6a4626'
  ctx.lineWidth = 11
  ctx.beginPath()
  ctx.moveTo(px + ux * 40, py + uy * 40)
  ctx.lineTo(hx, hy)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 220, 170, 0.35)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(px + ux * 40 - uy * 3, py + uy * 40 + ux * 3)
  ctx.lineTo(hx - uy * 3, hy + ux * 3)
  ctx.stroke()
  // Virole
  ctx.strokeStyle = '#9aa1a5'
  ctx.lineWidth = 13
  ctx.beginPath()
  ctx.moveTo(px + ux * 34, py + uy * 34)
  ctx.lineTo(px + ux * 48, py + uy * 48)
  ctx.stroke()
  // Dents (4)
  const nx = -uy
  const ny = ux
  const steel = ctx.createLinearGradient(px - 30, py, px + 30, py)
  steel.addColorStop(0, '#6d7478')
  steel.addColorStop(0.5, '#e4e8ea')
  steel.addColorStop(1, '#5c6367')
  ctx.strokeStyle = steel
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(px + ux * 34 - nx * 22, py + uy * 34 - ny * 22)
  ctx.lineTo(px + ux * 34 + nx * 22, py + uy * 34 + ny * 22)
  ctx.stroke()
  for (let k = -1.5; k <= 1.5; k += 1) {
    const bx = px + ux * 34 + nx * k * 14
    const by = py + uy * 34 + ny * k * 14
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.quadraticCurveTo(bx - ux * 30, by - uy * 30, bx - ux * 52 + nx * k * 2, by - uy * 52 + ny * k * 2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawThermometer(ctx, temp, p) {
  const cx = 800
  const cy = 186
  const R = 66
  const a0 = Math.PI * 0.75
  const span = Math.PI * 1.5
  const angleOf = (v) => a0 + ((v - p.min) / (p.max - p.min)) * span
  // Tige plantée dans le tas
  ctx.strokeStyle = '#b9c0c3'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - 10, cy + R - 4)
  ctx.lineTo(690, 392)
  ctx.stroke()
  softShadow(ctx, cx + 6, cy + R + 18, 60, 10, 0.25)
  // Boîtier
  const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R)
  rim.addColorStop(0, '#f2f4f4')
  rim.addColorStop(1, '#7f878b')
  ctx.fillStyle = rim
  ctx.beginPath()
  ctx.arc(cx, cy, R + 8, 0, Math.PI * 2)
  ctx.fill()
  const face = ctx.createRadialGradient(cx - 20, cy - 24, 6, cx, cy, R)
  face.addColorStop(0, '#fffdf6')
  face.addColorStop(1, '#e8e0cc')
  ctx.fillStyle = face
  ctx.beginPath()
  ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fill()
  // Arcs de couleur
  const arc = (from, to, color) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 9
    ctx.lineCap = 'butt'
    ctx.beginPath()
    ctx.arc(cx, cy, R - 12, angleOf(from), angleOf(to))
    ctx.stroke()
  }
  arc(p.min, p.low, '#7fb2d8')
  arc(p.low, p.high, '#58b65c')
  arc(p.high, p.max, '#df5d3d')
  // Graduations
  ctx.strokeStyle = '#3a3a36'
  for (let v = p.min; v <= p.max; v += 5) {
    const a = angleOf(v)
    const big = v % 10 === 0
    ctx.lineWidth = big ? 2 : 1
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * (R - 20), cy + Math.sin(a) * (R - 20))
    ctx.lineTo(cx + Math.cos(a) * (R - (big ? 30 : 25)), cy + Math.sin(a) * (R - (big ? 30 : 25)))
    ctx.stroke()
    if (big) label(ctx, String(v), cx + Math.cos(a) * (R - 40), cy + Math.sin(a) * (R - 40), { size: 10, color: '#3a3a36', shadow: false, weight: 700 })
  }
  label(ctx, '°C', cx, cy + 28, { size: 11, color: '#3a3a36', shadow: false })
  // Aiguille
  const a = angleOf(temp)
  ctx.strokeStyle = '#c0281c'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10)
  ctx.lineTo(cx + Math.cos(a) * (R - 16), cy + Math.sin(a) * (R - 16))
  ctx.stroke()
  ctx.fillStyle = '#2b2b2b'
  ctx.beginPath()
  ctx.arc(cx, cy, 5, 0, Math.PI * 2)
  ctx.fill()
  // Reflet du verre
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
  ctx.beginPath()
  ctx.ellipse(cx - 22, cy - 30, 26, 12, -0.6, 0, Math.PI * 2)
  ctx.fill()
}

function TurnPhase({ p, onDone }) {
  const t0 = useRef(performance.now())
  const samples = useRef([])
  const rot = useRef([])
  const pointer = useRef({ x: HEAP.x + 160, y: HEAP.y - 90 })
  const sim = useRef({ t: 0, temp: p.start, inside: 0, total: 0 })
  const parts = useRef([])
  const done = useRef(false)

  const onMove = (e) => {
    if (done.current) return
    const pos = toCanvas(e.currentTarget, e)
    pointer.current = pos
    const t = Math.round(performance.now() - t0.current)
    if (t > p.duration) return
    const last = samples.current[samples.current.length - 1]
    if (last && t - last[0] < 16) return
    const angle = Math.round(Math.atan2((pos.y - (HEAP.y - 60)) * 1.8, pos.x - HEAP.x) * 1000) / 1000
    samples.current.push([t, angle])
    rot.current = rotation(samples.current, p.duration)
  }

  const ref = useFarmCanvas((ctx, nowMs, dt) => {
    const t = nowMs - t0.current
    const s = sim.current
    while (s.t < Math.min(t, p.duration)) {
      const speed = (rotationAt(rot.current, s.t) - rotationAt(rot.current, s.t - p.window)) / (p.window / 1000)
      const cooling = p.cool * Math.min(speed / p.target, 1.5)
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
      onDone({ turn: samples.current }, Math.min(100, Math.round(((s.inside / (s.total || 1)) / 0.85) * 100)))
    }
    const nowRot = rotationAt(rot.current, Math.min(t, p.duration))
    const speed = (nowRot - rotationAt(rot.current, Math.min(t, p.duration) - p.window)) / (p.window / 1000)

    drawBackdrop(ctx)
    drawHeap(ctx, s.temp, nowRot)
    // Vapeur : plus le tas est chaud, plus il fume
    const rate = Math.max(0, (s.temp - 42) / 22) * 50 * dt
    for (let i = 0; i < rate + (Math.random() < rate % 1 ? 1 : 0); i++) {
      const a = Math.PI + 0.25 + Math.random() * (Math.PI - 0.5)
      parts.current.push({ x: HEAP.x + Math.cos(a) * HEAP.rx * 0.8, y: HEAP.y + Math.sin(a) * HEAP.ry * 0.85, vx: (Math.random() - 0.5) * 20 + 8, vy: -30 - Math.random() * 30, g: -10, size: 10 + Math.random() * 10, grow: 26, color: 'rgba(255, 255, 255, 0.55)', soft: true, life: 2.4, max: 2.4, alpha: 0.6 })
    }
    // Matière soulevée quand on tourne vite
    if (speed > p.target * 0.6 && !done.current) {
      const n = Math.round(dt * 40 * Math.min(2, speed / p.target))
      for (let i = 0; i < n; i++) {
        parts.current.push({ x: pointer.current.x + (Math.random() - 0.5) * 30, y: Math.min(pointer.current.y, HEAP.y - 20), vx: (Math.random() - 0.5) * 160, vy: -120 - Math.random() * 120, size: 2.5 + Math.random() * 3, color: Math.random() < 0.7 ? DUNG[i % 4] : '#cdb06a', life: 1.2, max: 1.2, floor: HEAP.y - 10 })
      }
    }
    stepParticles(parts.current, dt)
    drawParticles(ctx, parts.current)

    // Guide circulaire
    ctx.save()
    ctx.setLineDash([6, 10])
    ctx.lineDashOffset = -nowMs / 30
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(HEAP.x, HEAP.y - 60, 190, 105, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    drawFork(ctx, pointer.current.x, pointer.current.y)
    drawThermometer(ctx, s.temp, p)
    motes(ctx, nowMs)
    vignette(ctx)
    const hot = s.temp > p.high
    const cold = s.temp < p.low
    pill(ctx, hot ? 'Trop chaud : tourne plus vite !' : cold ? 'Trop froid : ralentis, laisse chauffer' : 'Température idéale', 480, 40, {
      bg: hot ? 'rgba(150, 50, 24, 0.85)' : cold ? 'rgba(40, 70, 110, 0.85)' : 'rgba(46, 104, 50, 0.85)',
    })
    timeBar(ctx, t / p.duration)
    label(ctx, `${s.temp.toFixed(1).replace('.', ',')} °C`, 800, 274, { size: 18, weight: 700 })
  })

  return <canvas ref={ref} className="pn-farm-canvas is-fork" onPointerMove={onMove} onPointerDown={onMove} />
}

/* =========================================
   PHASE 3 : ENSACHER
   ========================================= */

const SACK = { x: 470, floor: 468 }
const PALLET = { x: 150, y: 474 }

function drawHopper(ctx, flowing, now, bottom = 330) {
  ctx.save()
  softShadow(ctx, 470, 220, 70, 10, 0.2)
  // Pieds
  ctx.strokeStyle = '#59605f'
  ctx.lineWidth = 8
  for (const x of [330, 610]) {
    ctx.beginPath()
    ctx.moveTo(x, 120)
    ctx.lineTo(x + (x < 470 ? -20 : 20), 430)
    ctx.stroke()
  }
  // Trémie
  const g = ctx.createLinearGradient(310, 0, 630, 0)
  g.addColorStop(0, '#6f7a7c')
  g.addColorStop(0.35, '#d5dcdc')
  g.addColorStop(0.65, '#9aa5a6')
  g.addColorStop(1, '#5d6668')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(310, 56)
  ctx.lineTo(630, 56)
  ctx.lineTo(500, 176)
  ctx.lineTo(440, 176)
  ctx.closePath()
  ctx.fill()
  // Rivets
  ctx.fillStyle = 'rgba(40, 46, 48, 0.6)'
  for (let i = 0; i < 9; i++) {
    ctx.beginPath()
    ctx.arc(330 + i * 35, 68, 2.4, 0, Math.PI * 2)
    ctx.fill()
  }
  // Compost qui dépasse
  const r = rng(12)
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = DUNG[i % 4]
    ctx.beginPath()
    ctx.ellipse(320 + r() * 300, 56 - r() * 10, 10 + r() * 8, 6, 0, Math.PI, 0)
    ctx.fill()
  }
  // Goulotte
  ctx.fillStyle = '#4e5658'
  ctx.fillRect(452, 176, 36, 26)
  ctx.fillStyle = flowing ? '#3d2a18' : '#2a2f30'
  ctx.fillRect(456, 198, 28, 6)
  if (flowing) {
    // Filet de compost qui tombe
    const sg = ctx.createLinearGradient(470, 204, 470, bottom)
    sg.addColorStop(0, '#5b3a22')
    sg.addColorStop(1, 'rgba(74, 47, 27, 0.6)')
    ctx.fillStyle = sg
    ctx.beginPath()
    ctx.moveTo(458, 204)
    for (let y = 204; y <= bottom; y += 10) ctx.lineTo(458 + Math.sin(y / 9 + now / 60) * 2, y)
    for (let y = bottom; y >= 204; y -= 10) ctx.lineTo(482 + Math.sin(y / 11 + now / 70) * 2, y)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

// Sac de jute : se gonfle en se remplissant ; fermé, il est noué
function drawSack(ctx, x, floor, fill, { closed = false, tone = null, lying = false } = {}) {
  const f = Math.max(0, Math.min(1.35, fill))
  ctx.save()
  ctx.translate(x, floor)
  if (lying) {
    ctx.rotate(-Math.PI / 2)
    ctx.scale(0.62, 0.62)
  }
  softShadow(ctx, 0, 2, 80, 10, 0.35)
  const h = 70 + Math.min(1, f) * 130
  const bulge = 58 + Math.min(1.2, f) * 26
  const topW = closed ? 18 : 52
  const neck = closed ? -h + 6 : -h
  ctx.beginPath()
  ctx.moveTo(-bulge + 6, 0)
  ctx.bezierCurveTo(-bulge - 8, -h * 0.35, -bulge + 2, -h * 0.8, -topW, neck)
  ctx.lineTo(topW, neck)
  ctx.bezierCurveTo(bulge - 2, -h * 0.8, bulge + 8, -h * 0.35, bulge - 6, 0)
  ctx.closePath()
  const g = ctx.createLinearGradient(-bulge, 0, bulge, 0)
  g.addColorStop(0, '#8c6f42')
  g.addColorStop(0.35, '#d2b47d')
  g.addColorStop(0.7, '#c2a26a')
  g.addColorStop(1, '#7c6038')
  ctx.fillStyle = g
  ctx.fill()
  ctx.save()
  ctx.clip()
  // Trame de la toile de jute
  ctx.strokeStyle = 'rgba(80, 58, 30, 0.22)'
  ctx.lineWidth = 1
  for (let y = -h; y < 0; y += 4) {
    ctx.beginPath()
    ctx.moveTo(-bulge - 10, y)
    ctx.lineTo(bulge + 10, y + 2)
    ctx.stroke()
  }
  for (let xx = -bulge; xx < bulge; xx += 4) {
    ctx.beginPath()
    ctx.moveTo(xx, -h)
    ctx.lineTo(xx + 1, 0)
    ctx.stroke()
  }
  // Pli d'ombre
  const shade = ctx.createLinearGradient(0, -h, 0, 0)
  shade.addColorStop(0, 'rgba(0, 0, 0, 0.18)')
  shade.addColorStop(0.3, 'rgba(0, 0, 0, 0)')
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.22)')
  ctx.fillStyle = shade
  ctx.fillRect(-bulge - 10, -h, bulge * 2 + 20, h)
  ctx.restore()
  // Marquage
  if (f > 0.35) {
    ctx.globalAlpha = Math.min(0.75, (f - 0.35) * 2)
    label(ctx, 'ENGRAIS', 0, -h * 0.48, { size: 17, color: '#3b2a14', weight: 800, shadow: false })
    label(ctx, 'COMPOST · 25 KG', 0, -h * 0.48 + 20, { size: 10, color: '#3b2a14', weight: 700, shadow: false })
    ctx.globalAlpha = 1
  }
  if (closed) {
    // Ficelle nouée
    ctx.strokeStyle = '#e9d9a8'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-topW - 4, neck + 8)
    ctx.lineTo(topW + 4, neck + 8)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(-8, neck + 2, 8, 5, -0.5, 0, Math.PI * 2)
    ctx.ellipse(10, neck + 2, 8, 5, 0.5, 0, Math.PI * 2)
    ctx.stroke()
    // Toile froncée au-dessus du nœud
    ctx.fillStyle = '#b39360'
    ctx.beginPath()
    ctx.moveTo(-14, neck + 6)
    ctx.lineTo(-20, neck - 16)
    ctx.lineTo(20, neck - 16)
    ctx.lineTo(14, neck + 6)
    ctx.closePath()
    ctx.fill()
  } else {
    // Ouverture
    ctx.fillStyle = '#2c1b0e'
    ctx.beginPath()
    ctx.ellipse(0, neck, topW, 9, 0, 0, Math.PI * 2)
    ctx.fill()
    if (f > 0.1) {
      ctx.fillStyle = '#5b3a22'
      ctx.beginPath()
      ctx.ellipse(0, neck + 2, topW * 0.8, 6, 0, Math.PI, 0)
      ctx.fill()
    }
  }
  if (tone) {
    ctx.fillStyle = tone
    ctx.beginPath()
    ctx.arc(bulge - 18, -24, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  ctx.restore()
}

function drawScale(ctx, kg, p) {
  const cx = 760
  const cy = 360
  const R = 74
  const max = 35
  const a0 = Math.PI * 0.8
  const span = Math.PI * 1.4
  const angleOf = (v) => a0 + (Math.min(max, Math.max(0, v)) / max) * span
  softShadow(ctx, cx, cy + R + 16, 70, 10, 0.3)
  // Plateau de la balance sous le sac
  const plate = ctx.createLinearGradient(0, SACK.floor, 0, SACK.floor + 22)
  plate.addColorStop(0, '#c9d0d1')
  plate.addColorStop(1, '#6b7476')
  ctx.fillStyle = plate
  roundRect(ctx, SACK.x - 110, SACK.floor, 220, 20, 5)
  ctx.fill()
  ctx.strokeStyle = '#6b7476'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(SACK.x + 110, SACK.floor + 10)
  ctx.lineTo(cx - 40, cy + R - 10)
  ctx.stroke()
  // Cadran
  const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R)
  rim.addColorStop(0, '#d34a3a')
  rim.addColorStop(1, '#7c1f16')
  ctx.fillStyle = rim
  ctx.beginPath()
  ctx.arc(cx, cy, R + 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fbf6ea'
  ctx.beginPath()
  ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fill()
  const target = 25
  const band = (from, to, color) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(cx, cy, R - 12, angleOf(from), angleOf(to))
    ctx.stroke()
  }
  band(target * (1 - p.tolerance), target * (1 + p.tolerance), 'rgba(240, 180, 60, 0.8)')
  band(target * (1 - p.perfect - 0.02), target * (1 + p.perfect + 0.02), '#3aa84a')
  ctx.strokeStyle = '#333'
  for (let v = 0; v <= max; v += 1) {
    const a = angleOf(v)
    const big = v % 5 === 0
    ctx.lineWidth = big ? 2 : 1
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4))
    ctx.lineTo(cx + Math.cos(a) * (R - (big ? 18 : 10)), cy + Math.sin(a) * (R - (big ? 18 : 10)))
    ctx.stroke()
    if (big) label(ctx, String(v), cx + Math.cos(a) * (R - 30), cy + Math.sin(a) * (R - 30), { size: 11, color: '#333', shadow: false, weight: 700 })
  }
  label(ctx, 'kg', cx, cy + 30, { size: 11, color: '#555', shadow: false })
  const a = angleOf(kg)
  ctx.strokeStyle = '#1f1f1f'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10))
  ctx.stroke()
  ctx.fillStyle = '#c0281c'
  ctx.beginPath()
  ctx.arc(cx, cy, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
  ctx.beginPath()
  ctx.ellipse(cx - 24, cy - 30, 28, 12, -0.6, 0, Math.PI * 2)
  ctx.fill()
}

const toneOf = (points) => (points >= 0.95 ? '#ffd45a' : points >= 0.6 ? '#7bd77a' : points > 0 ? '#f0a54a' : '#d9533e')

function BagPhase({ p, onDone }) {
  const t0 = useRef(performance.now())
  const presses = useRef([])
  const parts = useRef([])
  const flash = useRef([])
  const burst = useRef(new Set())
  const done = useRef(false)

  const press = () => {
    if (done.current) return
    const t = Math.round(performance.now() - t0.current)
    const before = bagRun(p, presses.current)
    const current = before.findIndex((s) => t > s.start && t <= s.end)
    presses.current.push(t)
    if (current < 0) return
    const after = bagRun(p, presses.current)[current]
    const kg = (after.fill * 25).toFixed(1).replace('.', ',')
    const text = after.points >= 0.95 ? `Parfait · ${kg} kg` : after.points >= 0.6 ? `Bien · ${kg} kg` : after.points > 0 ? `Juste · ${kg} kg` : `Raté · ${kg} kg`
    flash.current.push({ text, color: toneOf(after.points), born: performance.now() })
  }
  useHold(press, () => {})

  const ref = useFarmCanvas((ctx, nowMs, dt) => {
    const t = nowMs - t0.current
    const sacks = bagRun(p, presses.current)
    const last = sacks[sacks.length - 1]
    if (t > last.end + 900 && !done.current) {
      done.current = true
      onDone({ bag: presses.current }, Math.round((sacks.reduce((s, x) => s + x.points, 0) / p.sacks) * 100))
    }
    const idx = sacks.findIndex((s) => t < s.end)
    const cur = idx >= 0 ? sacks[idx] : null
    const filling = cur && t >= cur.start
    const fill = filling ? (t - cur.start) * (p.rates[idx] / 1000) : 0
    // Sac débordé : une gerbe de compost
    sacks.forEach((s, i) => {
      if (s.points === 0 && t >= s.end && !burst.current.has(i)) {
        burst.current.add(i)
        flash.current.push({ text: 'Débordé !', color: '#ff8a7a', born: nowMs, key: i })
        for (let k = 0; k < 40; k++) parts.current.push({ x: SACK.x + (Math.random() - 0.5) * 60, y: SACK.floor - 200, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 160, size: 3 + Math.random() * 4, color: DUNG[k % 4], life: 1.4, max: 1.4, floor: SACK.floor + 8 })
      }
    })

    drawBackdrop(ctx)
    // Palette et sacs finis
    for (let i = 0; i < 3; i++) plank(ctx, PALLET.x - 110, PALLET.y + i * 9 - 6, 220, 8, { seed: 200 + i, base: '#b8915c', dark: '#7a5a34' })
    const doneSacks = sacks.filter((s) => t >= s.end + p.gap)
    doneSacks.forEach((s, i) => {
      const col = i % 3
      const row = Math.floor(i / 3)
      drawSack(ctx, PALLET.x - 64 + col * 64 + row * 20, PALLET.y - 8 - row * 52, Math.min(1, s.fill), { closed: true, lying: true, tone: toneOf(s.points) })
    })
    drawHopper(ctx, filling, nowMs, SACK.floor - 62 - Math.min(1, fill) * 130)
    // Sac qui glisse vers la palette pendant la pause
    const prevIdx = sacks.findIndex((s) => t >= s.end && t < s.end + p.gap)
    if (prevIdx >= 0) {
      const s = sacks[prevIdx]
      const k = (t - s.end) / p.gap
      const ease = k * k * (3 - 2 * k)
      drawSack(ctx, SACK.x + (PALLET.x - SACK.x) * ease, SACK.floor + 6 * ease, s.fill, { closed: s.points > 0 })
    }
    drawScale(ctx, fill * 25, p)
    if (cur && (filling || prevIdx < 0)) drawSack(ctx, SACK.x, SACK.floor, fill, {})
    // Poussière du compost qui tombe
    if (filling) {
      for (let k = 0; k < Math.round(dt * 50); k++) {
        parts.current.push({ x: SACK.x + (Math.random() - 0.5) * 30, y: SACK.floor - 70 - Math.min(1, fill) * 130, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 40, size: 1.5 + Math.random() * 2, color: '#7a5636', life: 0.5, max: 0.5, alpha: 0.7 })
      }
    }
    stepParticles(parts.current, dt)
    drawParticles(ctx, parts.current)
    motes(ctx, nowMs)
    vignette(ctx)
    pill(ctx, `Sac ${Math.min(p.sacks, (idx < 0 ? p.sacks : idx + 1))} / ${p.sacks}`, 480, 40)
    label(ctx, `${(fill * 25).toFixed(1).replace('.', ',')} kg`, 760, 470, { size: 20, weight: 800 })
    // Messages qui montent
    flash.current = flash.current.filter((f) => nowMs - f.born < 1200)
    for (const f of flash.current) {
      const k = (nowMs - f.born) / 1200
      label(ctx, f.text, SACK.x, 250 - k * 50, { size: 24, weight: 800, color: f.color, alpha: 1 - k })
    }
  })

  return <canvas ref={ref} className="pn-farm-canvas" onPointerDown={(e) => { e.preventDefault(); press() }} />
}

/* =========================================
   FENÊTRE DU JEU
   ========================================= */

export default function CompostGame({ params, lot, onFinish, onAbandon, onClose }) {
  const [step, setStep] = useState(0)
  const [stage, setStage] = useState('intro') // intro | play | between | sending | result
  const [inputs, setInputs] = useState({})
  const [local, setLocal] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const phase = PHASES[step]

  const phaseDone = (data, score) => {
    const all = { ...inputs, ...data }
    setInputs(all)
    setLocal((l) => [...l, score])
    if (step === PHASES.length - 1) {
      setStage('sending')
      onFinish(all)
        .then((r) => {
          setResult(r)
          setStage('result')
        })
        .catch((e) => {
          setError(e.message)
          setStage('result')
        })
    } else {
      setStage('between')
    }
  }

  const Phase = { mix: MixPhase, turn: TurnPhase, bag: BagPhase }[phase.id]

  return createPortal(
    <div className="pn-farm-overlay" role="dialog" aria-modal="true" aria-label="Compostage">
      <div className="pn-farm-window">
        <header className="pn-farm-head">
          <div>
            <small>Ferme · compostage</small>
            <h2>Lot d’engrais</h2>
          </div>
          <ol className="pn-farm-steps">
            {PHASES.map((ph, i) => (
              <li key={ph.id} className={i < step || stage === 'result' ? 'is-done' : i === step ? 'is-current' : ''}>
                <span>{i + 1}</span> {ph.title}
              </li>
            ))}
          </ol>
        </header>

        <div className="pn-farm-stage">
          {stage === 'play' ? (
            <Phase key={phase.id} p={params[phase.id]} onDone={phaseDone} />
          ) : (
            <IdleScene />
          )}

          {stage === 'intro' && (
            <div className="pn-farm-card">
              <small>Étape {step + 1} sur 3</small>
              <h3>{phase.title}</h3>
              <p>{phase.how}</p>
              <div className="pn-farm-card-actions">
                <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                  Commencer
                </button>
                {step === 0 && (
                  <button type="button" className="pn-mini" onClick={onAbandon}>
                    Abandonner le lot
                  </button>
                )}
              </div>
            </div>
          )}

          {stage === 'between' && (
            <div className="pn-farm-card">
              <small>{phase.title} : terminé</small>
              <h3 className="pn-farm-score">{local[step]} / 100</h3>
              <p>{local[step] >= 85 ? 'Du beau travail.' : local[step] >= 60 ? 'Correct.' : 'Ça va réduire le lot.'}</p>
              <button
                type="button"
                className="pn-button"
                autoFocus
                onClick={() => {
                  setStep((s) => s + 1)
                  setStage('intro')
                }}
              >
                Étape suivante : {PHASES[step + 1].title}
              </button>
            </div>
          )}

          {stage === 'sending' && (
            <div className="pn-farm-card">
              <p className="pn-loading">Pesée du lot…</p>
            </div>
          )}

          {stage === 'result' && (
            <div className="pn-farm-card">
              {error ? (
                <>
                  <h3>Problème</h3>
                  <p className="pn-dialog-error">{error}</p>
                </>
              ) : (
                <>
                  <small>Lot pesé et vérifié</small>
                  <h3 className="pn-farm-score">
                    {result.sacks} sac{result.sacks > 1 ? 's' : ''} d’engrais
                  </h3>
                  <div className="pn-farm-bars">
                    {PHASES.map((ph) => (
                      <div key={ph.id}>
                        <span>{ph.title}</span>
                        <i style={{ '--v': `${result.detail[ph.id]}%` }} />
                        <b>{result.detail[ph.id]}</b>
                      </div>
                    ))}
                  </div>
                  <p>
                    Score : <strong>{result.score} / 100</strong>
                    {lot ? ` (de ${lot.min} à ${lot.max} sacs selon le score).` : '.'}{' '}
                    {result.capped ? `Le stock est plein : ${result.lost} sac${result.lost > 1 ? 's' : ''} perdu${result.lost > 1 ? 's' : ''}.` : 'Les sacs sont rangés dans le stockage de la ferme.'}
                  </p>
                </>
              )}
              <button type="button" className="pn-button" onClick={onClose} autoFocus>
                Fermer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

// Décor animé derrière les cartes (entre deux étapes)
function IdleScene() {
  const ref = useFarmCanvas((ctx, now) => {
    drawBackdrop(ctx)
    motes(ctx, now)
    vignette(ctx)
    ctx.fillStyle = rgba('#140c06', 0.35)
    ctx.fillRect(0, 0, W, H)
  })
  return <canvas ref={ref} className="pn-farm-canvas" aria-hidden="true" />
}
