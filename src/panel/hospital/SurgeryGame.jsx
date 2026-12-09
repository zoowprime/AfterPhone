import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { useCanvasLoop, toCanvas } from './canvasKit'
import { bar, cavityBackdrop, cylinder, edgeFlash, faded, glass, label, light, popText, rgba, ring, skinBackdrop } from './gfx'
import { clickResult, nearest, scoreIncision, scoreIntervention, scoreSuture } from './surgeryRules'

/* =========================================
   MINI-JEU DE CHIRURGIE (bloc opératoire)
     1. Incision     : maintiens le clic et suis le tracé au scalpel, sans te précipiter.
     2. Intervention : clique les cibles à temps (fragments, saignements, vis),
                       sans toucher l'artère ni le nerf.
     3. Suture       : appuie sur la flèche demandée pour chaque point.
   Les gestes bruts sont envoyés au serveur, qui recalcule le score.
   Le dessin (champ opératoire, instruments, lumière) vient de gfx.js.
   ========================================= */

const PHASES = [
  { id: 'incision', icon: '⟋', title: 'Incision', how: 'Maintiens le clic et suis le tracé violet au scalpel, d’un bout à l’autre. Reste sur la ligne et prends ton temps.' },
  { id: 'intervention', icon: '✚', title: 'Intervention', how: '' },
  { id: 'suture', icon: '∿', title: 'Suture', how: 'Appuie sur la flèche du clavier affichée pour chaque point, avant que le fil ne lâche. Une erreur coûte cher.' },
]
const ARROWS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }
const TEAL = '#3fe0c5'
const RED = '#ff5d6c'
const AMBER = '#ffc56b'

/* ---------- Instruments ---------- */

// Scalpel lame n° 10 : la pointe est en (x, y). Plus il est levé, plus l'ombre s'écarte.
function scalpel(ctx, x, y, pressed) {
  const lift = pressed ? 4 : 14
  const shape = (g) => {
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(15, -10, 12, -34)
    g.lineTo(4, -36)
    g.lineTo(-1, -8)
    g.closePath()
    g.moveTo(1, -36)
    g.roundRect(1, -132, 10, 98, 3)
  }
  // Ombre portée sur la peau
  ctx.save()
  ctx.translate(x + lift, y + lift * 0.8)
  ctx.rotate(-0.75)
  ctx.fillStyle = `rgba(40, 10, 0, ${pressed ? 0.35 : 0.22})`
  if ('filter' in ctx) ctx.filter = `blur(${pressed ? 2 : 5}px)`
  shape(ctx)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.75)
  // Lame
  const blade = ctx.createLinearGradient(-2, 0, 14, 0)
  blade.addColorStop(0, '#7f8b92')
  blade.addColorStop(0.45, '#f4f8fa')
  blade.addColorStop(0.6, '#c6d0d5')
  blade.addColorStop(1, '#6d777d')
  ctx.fillStyle = blade
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(15, -10, 12, -34)
  ctx.lineTo(4, -36)
  ctx.lineTo(-1, -8)
  ctx.closePath()
  ctx.fill()
  // Fil de la lame
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(0.5, -1)
  ctx.quadraticCurveTo(14, -10, 11.5, -33)
  ctx.stroke()
  // Manche plat brossé, partie striée
  ctx.fillStyle = cylinder(ctx, 1, 0, 11, 0, '#aab6bc', { hi: 0.6, lo: -0.5 })
  ctx.beginPath()
  ctx.roundRect(1, -132, 10, 98, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(40, 50, 55, 0.45)'
  ctx.lineWidth = 0.8
  for (let k = -74; k > -118; k -= 4) {
    ctx.beginPath()
    ctx.moveTo(2, k)
    ctx.lineTo(10, k - 2)
    ctx.stroke()
  }
  ctx.fillStyle = pressed ? TEAL : 'rgba(255,255,255,0.0)'
  ctx.fillRect(5, -60, 2, 18)
  ctx.restore()
}

// Pince à disséquer ouverte (ou fermée juste après un clic)
function forceps(ctx, x, y, closed) {
  const spread = closed ? 1 : 6
  const arm = (g, side) => {
    g.beginPath()
    g.moveTo(side * 0.8, 0)
    g.lineTo(side * spread, -40)
    g.lineTo(side * (spread + 4), -118)
    g.lineTo(side * (spread + 9), -118)
    g.lineTo(side * (spread + 4.5), -40)
    g.lineTo(side * 2.6, 0)
    g.closePath()
  }
  ctx.save()
  ctx.translate(x + 12, y + 10)
  ctx.rotate(0.55)
  ctx.fillStyle = 'rgba(30, 0, 0, 0.28)'
  if ('filter' in ctx) ctx.filter = 'blur(4px)'
  arm(ctx, -1)
  ctx.fill()
  arm(ctx, 1)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(0.55)
  for (const side of [-1, 1]) {
    ctx.fillStyle = cylinder(ctx, side * 2, 0, side * 12, 0, '#b9c5cb', { hi: 0.7, lo: -0.5 })
    arm(ctx, side)
    ctx.fill()
    // Stries de préhension
    ctx.strokeStyle = 'rgba(30, 40, 45, 0.35)'
    ctx.lineWidth = 0.7
    for (let k = -64; k > -100; k -= 4) {
      ctx.beginPath()
      ctx.moveTo(side * (spread + 2.4), k)
      ctx.lineTo(side * (spread + 6.6), k)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/* ---------- Phase 1 : incision ---------- */

function IncisionPhase({ p, onDone }) {
  const t0 = useRef(0)
  const samples = useRef([])
  const pointer = useRef(null)
  const down = useRef(false)
  const done = useRef(false)

  useEffect(() => {
    t0.current = performance.now()
  }, [])

  const finish = () => {
    if (done.current) return
    done.current = true
    onDone({ incision: samples.current }, scoreIncision(p, samples.current))
  }

  const canvasRef = useCanvasLoop((ctx, now) => {
    skinBackdrop(ctx)
    const t = now - t0.current
    // Tracé au marqueur chirurgical (encre violette légèrement bavée)
    const path = new Path2D()
    p.line.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(110, 50, 190, 0.14)'
    ctx.lineWidth = 9
    ctx.stroke(path)
    ctx.strokeStyle = 'rgba(96, 40, 176, 0.85)'
    ctx.lineWidth = 3
    ctx.setLineDash([10, 9])
    ctx.stroke(path)
    ctx.restore()
    // Début / fin
    const [sx, sy] = p.line[0]
    const [ex, ey] = p.line[p.line.length - 1]
    const pulse = (Math.sin(now / 220) + 1) / 2
    ctx.save()
    ctx.shadowColor = TEAL
    ctx.shadowBlur = 14
    ctx.fillStyle = TEAL
    ctx.beginPath()
    ctx.arc(sx, sy, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = rgba(TEAL, 0.8 - pulse * 0.6)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(sx, sy, 9 + pulse * 10, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = rgba(TEAL, 0.9)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(ex, ey, 10, 0, Math.PI * 2)
    ctx.moveTo(ex - 16, ey)
    ctx.lineTo(ex - 6, ey)
    ctx.moveTo(ex + 6, ey)
    ctx.lineTo(ex + 16, ey)
    ctx.moveTo(ex, ey - 16)
    ctx.lineTo(ex, ey - 6)
    ctx.moveTo(ex, ey + 6)
    ctx.lineTo(ex, ey + 16)
    ctx.stroke()
    ctx.restore()
    // Entaille : bords rosés, fond sombre, reflet humide
    const cut = new Path2D()
    let prev = null
    for (const s of samples.current) {
      if (prev && s[0] - prev[0] < 120) {
        cut.moveTo(prev[1], prev[2])
        cut.lineTo(s[1], s[2])
      }
      prev = s
    }
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(200, 70, 70, 0.35)'
    ctx.lineWidth = 9
    ctx.stroke(cut)
    ctx.strokeStyle = '#4a0610'
    ctx.lineWidth = 4.5
    ctx.stroke(cut)
    ctx.strokeStyle = '#a3142a'
    ctx.lineWidth = 2.2
    ctx.stroke(cut)
    ctx.translate(-0.8, -1.2)
    ctx.strokeStyle = 'rgba(255, 220, 220, 0.35)'
    ctx.lineWidth = 0.8
    ctx.stroke(cut)
    ctx.restore()
    // Gouttes de sang qui perlent puis coulent
    samples.current.forEach((s, i) => {
      if (i % 9 !== 0) return
      const age = t - s[0]
      const grow = Math.min(1, age / 600)
      const run = Math.min(12, Math.max(0, (age - 600) / 250))
      const x = s[1] + 2
      const y = s[2] + 3
      ctx.fillStyle = '#8a0c1e'
      ctx.beginPath()
      ctx.ellipse(x, y + run / 2, 2.6 * grow, (3 + run / 2) * grow, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = `rgba(255,255,255,${0.55 * grow})`
      ctx.beginPath()
      ctx.arc(x - 0.8, y - 0.6, 0.9, 0, Math.PI * 2)
      ctx.fill()
    })
    // Retour en direct
    let off = null
    if (pointer.current) {
      const n = nearest(p.line, pointer.current.x, pointer.current.y)
      off = n.d > p.tolerance
      if (down.current) {
        const last = samples.current[samples.current.length - 1]
        if (!last || t - last[0] >= 30) samples.current.push([Math.round(t), Math.round(pointer.current.x), Math.round(pointer.current.y)])
        if (Math.hypot(pointer.current.x - ex, pointer.current.y - ey) < 12 && samples.current.length > 10) finish()
      }
      scalpel(ctx, pointer.current.x, pointer.current.y, down.current)
    }
    const score = scoreIncision(p, samples.current)
    const msg = down.current ? (off ? 'Tu t’écartes du tracé !' : 'Bien, continue') : samples.current.length ? 'Reprends où tu étais' : 'Pose le scalpel sur le point vert'
    const bad = down.current && off
    glass(ctx, 360 - 140, 14, 280, 36, 18, { tint: bad ? '#3a0c14' : '#0c1c22' })
    label(ctx, msg, 360, 32, { size: 14, color: bad ? '#ff9aa5' : '#eafffb', weight: 700 })
    glass(ctx, 24, 344, 150, 40, 14)
    label(ctx, 'PRÉCISION', 40, 358, { size: 9, color: '#8fbab3', weight: 700, align: 'left', tracking: 1.4 })
    bar(ctx, 40, 370, 90, 5, score / 100, score >= 60 ? TEAL : AMBER)
    label(ctx, String(score), 158, 366, { size: 16, color: '#f0fffc', weight: 800, align: 'right' })
    edgeFlash(ctx, RED, bad ? 0.18 : 0)
    if (t > 20000) finish()
  })

  const move = (e) => {
    pointer.current = toCanvas(canvasRef.current, e)
  }
  return (
    <canvas
      ref={canvasRef}
      className="pn-lab-canvas is-mix"
      onPointerMove={move}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        move(e)
        down.current = true
      }}
      onPointerUp={() => {
        down.current = false
      }}
    />
  )
}

/* ---------- Phase 2 : intervention ---------- */

function drawArtery(ctx, h, now) {
  const pulse = 1 + Math.sin(now / 140) * 0.09
  const path = new Path2D()
  path.moveTo(h.x - h.r * 2.2, h.y - h.r * 1.1)
  path.bezierCurveTo(h.x - h.r * 0.9, h.y + h.r * 0.9, h.x + h.r * 0.6, h.y - h.r * 0.9, h.x + h.r * 2.2, h.y + h.r * 0.7)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 3
  ctx.strokeStyle = '#6a0c18'
  ctx.lineWidth = 15 * pulse
  ctx.stroke(path)
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = '#c3202f'
  ctx.lineWidth = 11 * pulse
  ctx.stroke(path)
  ctx.strokeStyle = '#e6454f'
  ctx.lineWidth = 5 * pulse
  ctx.stroke(path)
  ctx.translate(-1, -2.5 * pulse)
  ctx.strokeStyle = 'rgba(255, 230, 230, 0.55)'
  ctx.lineWidth = 2
  ctx.stroke(path)
  ctx.restore()
}

function drawNerve(ctx, h) {
  const path = new Path2D()
  path.moveTo(h.x - h.r * 2.2, h.y - 10)
  path.bezierCurveTo(h.x - 10, h.y + 22, h.x + 10, h.y - 22, h.x + h.r * 2.2, h.y + 10)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.shadowColor = 'rgba(0,0,0,0.4)'
  ctx.shadowBlur = 6
  ctx.strokeStyle = '#b9a467'
  ctx.lineWidth = 10
  ctx.stroke(path)
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = '#f2e6b4'
  ctx.lineWidth = 7
  ctx.stroke(path)
  // Fibres
  ctx.strokeStyle = 'rgba(160, 130, 70, 0.6)'
  ctx.lineWidth = 0.8
  for (const o of [-2, 0.5, 2.5]) {
    ctx.save()
    ctx.translate(0, o)
    ctx.stroke(path)
    ctx.restore()
  }
  ctx.translate(0, -2.5)
  ctx.strokeStyle = 'rgba(255,255,240,0.7)'
  ctx.lineWidth = 1.2
  ctx.stroke(path)
  ctx.restore()
}

function dangerTag(ctx, h, now) {
  const col = h.kind === 'artery' ? RED : AMBER
  ctx.save()
  ctx.strokeStyle = rgba(col, 0.45)
  ctx.lineWidth = 1.2
  ctx.setLineDash([4, 5])
  ctx.lineDashOffset = -now / 60
  ctx.beginPath()
  ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  const txt = h.kind === 'artery' ? 'ARTÈRE' : 'NERF'
  const y = h.y + h.r + 13
  ctx.fillStyle = 'rgba(8, 14, 18, 0.72)'
  ctx.beginPath()
  ctx.roundRect(h.x - 26, y - 8, 52, 16, 8)
  ctx.fill()
  label(ctx, txt, h.x, y, { size: 9, color: col, weight: 800, tracking: 1.2 })
}

function drawFragment(ctx, g) {
  // Halo de sang autour de l'éclat
  const halo = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, 24)
  halo.addColorStop(0, 'rgba(60, 0, 8, 0.8)')
  halo.addColorStop(1, 'rgba(60, 0, 8, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(g.x - 24, g.y - 24, 48, 48)
  const m = ctx.createLinearGradient(g.x - 12, g.y - 12, g.x + 12, g.y + 12)
  m.addColorStop(0, '#e2e6e8')
  m.addColorStop(0.4, '#8e979d')
  m.addColorStop(0.6, '#b9a07a')
  m.addColorStop(1, '#4c5358')
  ctx.fillStyle = m
  ctx.beginPath()
  ctx.moveTo(g.x - 12, g.y - 3)
  ctx.lineTo(g.x - 3, g.y - 12)
  ctx.lineTo(g.x + 6, g.y - 9)
  ctx.lineTo(g.x + 12, g.y + 2)
  ctx.lineTo(g.x + 3, g.y + 11)
  ctx.lineTo(g.x - 8, g.y + 8)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.beginPath()
  ctx.ellipse(g.x - 3, g.y - 5, 3, 1.2, -0.6, 0, Math.PI * 2)
  ctx.fill()
}

function drawBone(ctx, g) {
  // Os cortical avec trou de forage guidé
  const b = ctx.createRadialGradient(g.x - 6, g.y - 6, 2, g.x, g.y, 26)
  b.addColorStop(0, '#fbf3dc')
  b.addColorStop(1, '#cdbb8c')
  ctx.fillStyle = b
  ctx.beginPath()
  ctx.ellipse(g.x, g.y, 26, 18, 0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(150, 120, 70, 0.35)'
  for (let i = 0; i < 9; i++) {
    ctx.beginPath()
    ctx.arc(g.x - 16 + ((i * 13) % 30), g.y - 8 + ((i * 7) % 16), 1.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#3b2a18'
  ctx.beginPath()
  ctx.arc(g.x, g.y, 4.5, 0, Math.PI * 2)
  ctx.fill()
}

function drawScrew(ctx, x, y, age) {
  const k = Math.min(1, age / 300)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(k * Math.PI * 1.5)
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 2
  const head = ctx.createRadialGradient(-3, -3, 1, 0, 0, 9)
  head.addColorStop(0, '#f3f5f6')
  head.addColorStop(0.6, '#a4afb5')
  head.addColorStop(1, '#5e686e')
  ctx.fillStyle = head
  ctx.beginPath()
  ctx.arc(0, 0, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = '#39424a'
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    ctx.lineTo(Math.cos(a) * 3.4, Math.sin(a) * 3.4)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawClip(ctx, x, y) {
  // Clip hémostatique posé
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.5)
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 2
  ctx.strokeStyle = '#d7e0e4'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-3, -10)
  ctx.lineTo(-1, 9)
  ctx.quadraticCurveTo(0, 12, 1, 9)
  ctx.lineTo(3, -10)
  ctx.stroke()
  ctx.restore()
}

function drawBleed(ctx, g, now, i) {
  const s = 1 + Math.sin(now / 90 + i) * 0.18
  const pool = ctx.createRadialGradient(g.x, g.y, 2, g.x, g.y, 22 * s)
  pool.addColorStop(0, '#d0102c')
  pool.addColorStop(0.55, 'rgba(150, 8, 30, 0.75)')
  pool.addColorStop(1, 'rgba(100, 0, 20, 0)')
  ctx.fillStyle = pool
  ctx.beginPath()
  ctx.arc(g.x, g.y, 22 * s, 0, Math.PI * 2)
  ctx.fill()
  // Jet pulsé
  const ph = ((now / 420 + i * 0.3) % 1)
  for (let d = 0; d < 4; d++) {
    const a = -1.2 + d * 0.5 + i
    const r = 6 + ph * 22
    ctx.fillStyle = `rgba(190, 10, 35, ${1 - ph})`
    ctx.beginPath()
    ctx.arc(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r - ph * 6, 2.2 * (1 - ph * 0.5), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.beginPath()
  ctx.ellipse(g.x - 3, g.y - 4, 3.5, 1.5, -0.4, 0, Math.PI * 2)
  ctx.fill()
}

function InterventionPhase({ p, kind, onDone }) {
  const t0 = useRef(0)
  const clicks = useRef([])
  const hit = useRef(new Set())
  const hitAt = useRef({})
  const fx = useRef([])
  const pointer = useRef(null)
  const done = useRef(false)

  useEffect(() => {
    t0.current = performance.now()
  }, [])

  const canvasRef = useCanvasLoop((ctx, now) => {
    const t = now - t0.current
    cavityBackdrop(ctx)
    // Zones interdites : artère (pulse) et nerf
    for (const h of p.hazards) {
      if (h.kind === 'artery') faded(ctx, `h${h.x}-${h.y}`, h.x, h.y, h.r * 5, (g) => drawArtery(g, h, now))
      else faded(ctx, `h${h.x}-${h.y}`, h.x, h.y, h.r * 5, (g) => drawNerve(g, h))
    }
    // Gestes déjà faits (vis posées, clips, éclats retirés)
    p.targets.forEach((g, i) => {
      if (!hit.current.has(i)) return
      if (kind === 'screw') {
        drawBone(ctx, g)
        drawScrew(ctx, g.x, g.y, now - hitAt.current[i])
      } else if (kind === 'fragment') {
        ctx.fillStyle = 'rgba(40, 0, 6, 0.55)'
        ctx.beginPath()
        ctx.ellipse(g.x, g.y, 7, 5, 0.3, 0, Math.PI * 2)
        ctx.fill()
      } else drawClip(ctx, g.x, g.y)
    })
    // Cibles visibles
    p.targets.forEach((g, i) => {
      if (hit.current.has(i) || t < g.at || t > g.at + g.life) return
      const left = 1 - (t - g.at) / g.life
      const born = Math.min(1, (t - g.at) / 200)
      ctx.save()
      ctx.globalAlpha = born
      if (kind === 'fragment') drawFragment(ctx, g)
      else if (kind === 'screw') {
        drawBone(ctx, g)
        ctx.strokeStyle = rgba(TEAL, 0.8)
        ctx.lineWidth = 1.2
        ctx.setLineDash([3, 3])
        ctx.beginPath()
        ctx.arc(g.x, g.y, 9, 0, Math.PI * 2)
        ctx.stroke()
      } else drawBleed(ctx, g, now, i)
      ctx.restore()
      // Anneau de temps restant
      ring(ctx, g.x, g.y, g.r + 6, left, left < 0.3 ? RED : TEAL, 2.5, 'rgba(255,255,255,0.08)')
    })
    for (const h of p.hazards) dangerTag(ctx, h, now)
    // Effets (pince, faute)
    fx.current = fx.current.filter((f) => now - f.born < 700)
    for (const f of fx.current) {
      const k = (now - f.born) / 700
      if (f.kind === 'ok') {
        ctx.save()
        ctx.strokeStyle = rgba(TEAL, 1 - k)
        ctx.shadowColor = TEAL
        ctx.shadowBlur = 12
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(f.x, f.y, 14 + k * 28, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      popText(ctx, f.label, f.x, f.y - 30, now - f.born, 700, f.kind === 'ok' ? TEAL : f.kind === 'bad' ? RED : AMBER)
    }
    const lastBad = fx.current.find((f) => f.kind === 'bad')
    edgeFlash(ctx, '#ff1e3c', lastBad ? 0.45 * Math.max(0, 1 - (now - lastBad.born) / 400) : 0)
    // Pince
    if (pointer.current) {
      const last = fx.current[fx.current.length - 1]
      forceps(ctx, pointer.current.x, pointer.current.y, last && now - last.born < 160)
    }
    light(ctx, 360, 160, 260, '#fff8ee', 0.06)
    // Interface
    const got = hit.current.size
    glass(ctx, 600, 14, 104, 40, 20)
    label(ctx, `${got} / ${p.targets.length}`, 652, 34, { size: 18, color: '#f0fffc', weight: 800 })
    glass(ctx, 30, 362, 660, 22, 11)
    bar(ctx, 42, 370, 636, 6, Math.max(0, 1 - t / p.duration))
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone({ intervention: clicks.current }, scoreIntervention(p, clicks.current))
    }
  })

  const click = (e) => {
    if (done.current) return
    const pos = toCanvas(canvasRef.current, e)
    const t = Math.round(performance.now() - t0.current)
    clicks.current.push([t, Math.round(pos.x), Math.round(pos.y)])
    const r = clickResult(p, hit.current, t, pos.x, pos.y)
    const born = performance.now()
    if (r.target != null) {
      hit.current.add(r.target)
      hitAt.current[r.target] = born
      fx.current.push({ kind: 'ok', label: kind === 'screw' ? 'Vissé' : kind === 'fragment' ? 'Retiré' : 'Clampé', x: pos.x, y: pos.y, born })
    } else if (r.hazard) fx.current.push({ kind: 'bad', label: 'Lésion !', x: pos.x, y: pos.y, born })
    else fx.current.push({ kind: 'miss', label: 'Dans le vide', x: pos.x, y: pos.y, born })
  }

  return (
    <canvas
      ref={canvasRef}
      className="pn-lab-canvas is-mix"
      onPointerMove={(e) => {
        pointer.current = toCanvas(canvasRef.current, e)
      }}
      onPointerDown={click}
    />
  )
}

/* ---------- Phase 3 : suture ---------- */

function keycap(ctx, x, y, size, glyph, { alpha = 1, shake = 0, glow = false } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  const r = size * 0.22
  // Socle
  ctx.fillStyle = shake ? '#5a1620' : '#0b171c'
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 6
  ctx.beginPath()
  ctx.roundRect(x - size / 2, y - size / 2 + 6, size, size, r)
  ctx.fill()
  ctx.shadowColor = glow ? TEAL : 'transparent'
  ctx.shadowBlur = glow ? 22 : 0
  ctx.shadowOffsetY = 0
  // Dessus
  const top = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2)
  top.addColorStop(0, shake ? '#ff7f8c' : '#2c4650')
  top.addColorStop(1, shake ? '#c23a4b' : '#16262d')
  ctx.fillStyle = top
  ctx.beginPath()
  ctx.roundRect(x - size / 2, y - size / 2, size, size, r)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = glow ? rgba(TEAL, 0.9) : 'rgba(255,255,255,0.16)'
  ctx.lineWidth = glow ? 2 : 1
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.beginPath()
  ctx.roundRect(x - size / 2 + 4, y - size / 2 + 3, size - 8, size * 0.38, r * 0.7)
  ctx.fill()
  label(ctx, glyph, x, y + 1, { size: size * 0.52, color: '#f0fffc', weight: 800 })
  ctx.restore()
}

function SuturePhase({ p, onDone }) {
  const t0 = useRef(0)
  const presses = useRef([])
  const state = useRef({ idx: 0, mistakes: 0, shakeAt: -1e9, stitchedAt: [] })
  const done = useRef(false)

  useEffect(() => {
    t0.current = performance.now()
    const onKey = (e) => {
      if (!ARROWS[e.key] || e.repeat || done.current) return
      e.preventDefault()
      const now = performance.now()
      const t = Math.round(now - t0.current)
      presses.current.push([t, e.key])
      const s = state.current
      if (s.idx >= p.sequence.length || t > (s.idx + 1) * p.slot) return
      if (e.key === p.sequence[s.idx]) {
        s.stitchedAt[s.idx] = now
        s.idx++
      } else {
        s.mistakes++
        s.shakeAt = now
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [p])

  const canvasRef = useCanvasLoop((ctx, now) => {
    skinBackdrop(ctx)
    const t = now - t0.current
    const s = state.current
    const n = p.sequence.length
    const timedOut = t > (s.idx + 1) * p.slot
    const over = s.idx >= n || timedOut
    if (over && !done.current) {
      done.current = true
      setTimeout(() => onDone({ suture: presses.current }, scoreSuture(p, presses.current)), 500)
    }
    // Plaie (se referme à chaque point)
    const x0 = 196
    const x1 = 524
    const y = 186
    const openAt = (i) => {
      const k = i < s.idx ? Math.min(1, (now - (s.stitchedAt[i] || 0)) / 250) : 0
      return 8 - k * 7
    }
    const wound = new Path2D()
    wound.moveTo(x0 - 6, y)
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n
      const edge = Math.sin((i / n) * Math.PI) ** 0.6
      wound.lineTo(x, y - openAt(Math.min(i, n - 1)) * edge)
    }
    wound.lineTo(x1 + 6, y)
    for (let i = n; i >= 0; i--) {
      const x = x0 + ((x1 - x0) * i) / n
      const edge = Math.sin((i / n) * Math.PI) ** 0.6
      wound.lineTo(x, y + openAt(Math.min(i, n - 1)) * edge)
    }
    wound.closePath()
    ctx.save()
    ctx.strokeStyle = 'rgba(210, 90, 90, 0.4)'
    ctx.lineWidth = 8
    ctx.lineJoin = 'round'
    ctx.stroke(wound)
    const inside = ctx.createLinearGradient(0, y - 8, 0, y + 8)
    inside.addColorStop(0, '#3a0610')
    inside.addColorStop(0.5, '#8c1022')
    inside.addColorStop(1, '#3a0610')
    ctx.fillStyle = inside
    ctx.fill(wound)
    ctx.strokeStyle = 'rgba(255, 210, 210, 0.3)'
    ctx.lineWidth = 0.8
    ctx.stroke(wound)
    ctx.restore()
    // Points de suture (fil bleu monofilament, nœud et brins)
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n
      if (i < s.idx) {
        const k = Math.min(1, (now - (s.stitchedAt[i] || 0)) / 220)
        ctx.save()
        ctx.lineCap = 'round'
        ctx.fillStyle = 'rgba(70, 10, 15, 0.7)'
        ctx.beginPath()
        ctx.arc(x - 2, y - 15, 1.6, 0, Math.PI * 2)
        ctx.arc(x + 2, y + 15, 1.6, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowColor = 'rgba(0,0,0,0.45)'
        ctx.shadowBlur = 3
        ctx.shadowOffsetY = 1.5
        ctx.strokeStyle = '#2348a6'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(x + 2, y + 15)
        ctx.lineTo(x + 2 - 4 * k, y + 15 - 30 * k)
        ctx.stroke()
        ctx.shadowColor = 'transparent'
        ctx.strokeStyle = 'rgba(170, 200, 255, 0.6)'
        ctx.lineWidth = 0.7
        ctx.stroke()
        if (k >= 1) {
          ctx.fillStyle = '#1b3a8a'
          ctx.beginPath()
          ctx.arc(x - 2, y - 16, 3, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = '#2348a6'
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(x - 2, y - 16)
          ctx.quadraticCurveTo(x + 6, y - 24, x + 12, y - 22)
          ctx.moveTo(x - 2, y - 16)
          ctx.quadraticCurveTo(x - 9, y - 26, x - 14, y - 24)
          ctx.stroke()
        }
        ctx.restore()
      } else {
        const cur = i === s.idx && !over
        ctx.fillStyle = cur ? TEAL : 'rgba(96, 40, 176, 0.6)'
        if (cur) {
          ctx.save()
          ctx.shadowColor = TEAL
          ctx.shadowBlur = 10
        }
        ctx.beginPath()
        ctx.arc(x - 2, y - 15, cur ? 3 : 2, 0, Math.PI * 2)
        ctx.arc(x + 2, y + 15, cur ? 3 : 2, 0, Math.PI * 2)
        ctx.fill()
        if (cur) ctx.restore()
      }
    }
    // Aiguille courbe tenue par le porte-aiguille, au point en cours
    if (!over) {
      const x = x0 + ((x1 - x0) * (s.idx + 0.5)) / n
      const bob = Math.sin(now / 260) * 3
      ctx.save()
      ctx.translate(x + 8, y - 4 + bob)
      ctx.strokeStyle = cylinder(ctx, -14, 0, 14, 0, '#c7d1d6')
      ctx.lineWidth = 2.2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(0, 0, 14, Math.PI * 0.15, Math.PI * 0.95)
      ctx.stroke()
      ctx.strokeStyle = '#2348a6'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(Math.cos(Math.PI * 0.15) * 14, Math.sin(Math.PI * 0.15) * 14)
      ctx.bezierCurveTo(40, 30, 60, -10, 90, 10)
      ctx.stroke()
      ctx.rotate(-0.9)
      ctx.fillStyle = cylinder(ctx, 0, -5, 0, 5, '#aeb9bf')
      ctx.shadowColor = 'rgba(0,0,0,0.4)'
      ctx.shadowBlur = 8
      ctx.shadowOffsetY = 5
      ctx.beginPath()
      ctx.moveTo(4, -3)
      ctx.lineTo(120, -6)
      ctx.lineTo(120, 6)
      ctx.lineTo(4, 3)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    // Touche demandée
    if (!over) {
      const shake = Math.max(0, 1 - (now - s.shakeAt) / 300)
      const cx = 360 + Math.sin(now / 25) * 10 * shake
      keycap(ctx, cx, 296, 72, ARROWS[p.sequence[s.idx]], { shake, glow: !shake })
      // Temps pour ce point
      const slotLeft = Math.max(0, ((s.idx + 1) * p.slot - t) / p.slot)
      bar(ctx, 318, 352, 84, 5, Math.min(1, slotLeft), slotLeft < 0.3 ? RED : TEAL)
      // Prochaines touches
      p.sequence.slice(s.idx + 1, s.idx + 4).forEach((k, i) => keycap(ctx, 438 + i * 46, 300, 36, ARROWS[k], { alpha: 0.55 - i * 0.14 }))
      edgeFlash(ctx, RED, shake * 0.3)
    } else {
      const ok = s.idx >= n
      glass(ctx, 360 - 130, 278, 260, 46, 23, { tint: ok ? '#0c2a24' : '#3a0c14' })
      label(ctx, ok ? 'Suture terminée' : 'Le fil a lâché', 360, 301, { size: 18, color: ok ? TEAL : '#ff9aa5', weight: 800, glow: ok ? TEAL : RED })
    }
    glass(ctx, 360 - 70, 14, 140, 34, 17)
    label(ctx, `Point ${Math.min(s.idx + 1, n)} / ${n}`, 360, 31, { size: 14, color: '#f0fffc', weight: 700 })
  })

  return <canvas ref={canvasRef} className="pn-lab-canvas" />
}

/* ---------- Déroulement ---------- */

export default function SurgeryGame({ patient, operation, params, onFinish, onAbandon, onClose }) {
  const [step, setStep] = useState(0)
  const [stage, setStage] = useState('intro')
  const [inputs, setInputs] = useState({})
  const [local, setLocal] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const phase = PHASES[step]
  const how = phase.id === 'intervention' ? `${params.goal} : clique chaque cible avant que son anneau ne se vide. Évite l’artère et le nerf.` : phase.how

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
    } else setStage('between')
  }

  const Phase = { incision: IncisionPhase, intervention: InterventionPhase, suture: SuturePhase }[phase.id]
  const tone = result ? (result.died ? 'is-failed' : result.status === 'success' ? 'is-excellent' : result.status === 'complication' ? 'is-poor' : 'is-failed') : ''

  return createPortal(
    <div className="pn-lab-overlay" role="dialog" aria-modal="true" aria-label={`Bloc opératoire : ${operation.name}`}>
      <div className="pn-lab-window is-surgery">
        <header className="pn-lab-head">
          <div className="pn-lab-title">
            <i className="pn-lab-vial is-or" aria-hidden="true" />
            <div>
              <small>Bloc opératoire · {patient}</small>
              <h2>{operation.name}</h2>
            </div>
          </div>
          <ol className="pn-lab-steps">
            {PHASES.map((ph, i) => (
              <li key={ph.id} className={i < step || stage === 'result' ? 'is-done' : i === step ? 'is-current' : ''}>
                <span>{i < step || stage === 'result' ? '✓' : i + 1}</span> {ph.title}
              </li>
            ))}
          </ol>
        </header>

        <div className={`pn-lab-stage ${stage === 'play' ? 'is-playing' : ''}`}>
          {stage === 'play' && <Phase key={phase.id} p={params[phase.id]} kind={params.target} onDone={phaseDone} />}
          {stage === 'intro' && (
            <div className="pn-lab-card">
              <span className="pn-lab-glyph" aria-hidden="true">{phase.icon}</span>
              <small>Phase {step + 1} sur 3</small>
              <h3>{phase.title}</h3>
              <p>{how}</p>
              <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                Commencer
              </button>
            </div>
          )}
          {stage === 'between' && (
            <div className="pn-lab-card">
              <small>{phase.title} terminée</small>
              <div className="pn-lab-dial" style={{ '--v': local[step] }}>
                <b>{local[step]}</b>
                <span>/ 100</span>
              </div>
              <p>{local[step] >= 85 ? 'Geste sûr.' : local[step] >= 60 ? 'Correct.' : 'Le patient en pâtit.'}</p>
              <button
                type="button"
                className="pn-button"
                autoFocus
                onClick={() => {
                  setStep((s) => s + 1)
                  setStage('intro')
                }}
              >
                Phase suivante : {PHASES[step + 1].title}
              </button>
            </div>
          )}
          {stage === 'sending' && (
            <div className="pn-lab-card">
              <span className="pn-lab-spinner" aria-hidden="true" />
              <p className="pn-loading">Bilan opératoire…</p>
            </div>
          )}
          {stage === 'result' && (
            <div className="pn-lab-card">
              {error ? (
                <>
                  <h3>Problème</h3>
                  <p className="pn-dialog-error">{error}</p>
                </>
              ) : (
                <>
                  <small>Bilan vérifié</small>
                  <span className={`pn-lab-quality ${tone}`}>{result.statusLabel}</span>
                  <div className="pn-lab-bars">
                    {PHASES.map((ph) => (
                      <div key={ph.id}>
                        <span>{ph.title}</span>
                        <i style={{ '--v': `${result.detail[ph.id]}%` }} />
                        <b>{result.detail[ph.id]}</b>
                      </div>
                    ))}
                  </div>
                  <p>
                    Score : <strong>{result.score} / 100</strong>.{' '}
                    {result.died
                      ? 'Le patient n’a pas survécu.'
                      : result.status === 'useless'
                        ? 'Cette opération ne correspondait pas à son mal : rien n’est réglé et son état s’aggrave. Revois le diagnostic.'
                        : result.status === 'failed'
                          ? 'L’opération a échoué : son état s’aggrave.'
                          : result.status === 'complication'
                            ? 'L’opération est faite, mais des complications aggravent son état.'
                            : 'L’opération est réussie.'}
                  </p>
                </>
              )}
              <button type="button" className="pn-button" onClick={onClose} autoFocus>
                Fermer
              </button>
            </div>
          )}
        </div>

        {stage !== 'result' && stage !== 'sending' && (
          <footer className="pn-lab-foot">
            <span>
              <Icon name="warning" size={14} /> Quitter le bloc interrompt l’opération.
            </span>
            <button type="button" className="pn-ghost-button" onClick={onAbandon}>
              Interrompre
            </button>
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}
