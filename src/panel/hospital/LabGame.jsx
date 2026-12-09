import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { MED_COLORS, QUALITY, doseZone, holdingAt, scoreDose, scoreGrind, scoreMix, unwrap, windowScore } from './labRules'

/* =========================================
   MINI-JEU DE PRODUCTION (laboratoire de l'hôpital)
   Trois phases jouées en temps réel dans un canvas :
     1. Broyage : appuie (Espace ou clic) quand l'anneau touche le mortier.
     2. Dosage  : maintiens pour verser, garde le niveau dans la zone verte.
     3. Mélange : tourne le pilon dans le bécher, dans le bon sens, au bon rythme.
   Les gestes bruts sont envoyés au serveur, qui recalcule le score.
   ========================================= */

const W = 720
const H = 400
const PHASES = [
  { id: 'grind', title: 'Broyage', how: 'Appuie sur Espace (ou clique) au moment où l’anneau se referme sur le mortier. Ni trop tôt, ni trop tard.' },
  { id: 'dose', title: 'Dosage', how: 'Maintiens Espace (ou le clic) pour verser. Le niveau doit rester dans la zone verte, qui bouge.' },
  { id: 'mix', title: 'Mélange', how: 'Tourne le pilon dans le bécher avec la souris, dans le sens indiqué, à un rythme régulier.' },
]

/* ---------- Canvas : boucle d'animation et repère 720 × 400 ---------- */

function useCanvasLoop(draw) {
  const ref = useRef(null)
  const drawRef = useRef(draw)
  drawRef.current = draw
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let raf = 0
    const frame = (now) => {
      const dpr = window.devicePixelRatio || 1
      const cssW = canvas.clientWidth || W
      if (canvas.width !== Math.round(cssW * dpr)) {
        canvas.width = Math.round(cssW * dpr)
        canvas.height = Math.round((cssW * H * dpr) / W)
      }
      const k = canvas.width / W
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.clearRect(0, 0, W, H)
      drawRef.current(ctx, now)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
  return ref
}

// Position du pointeur dans le repère du canvas
function toCanvas(canvas, e) {
  const r = canvas.getBoundingClientRect()
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
}

function bench(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#0b1820')
  g.addColorStop(1, '#06222a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // Plan de travail
  ctx.fillStyle = 'rgba(63, 224, 197, 0.05)'
  ctx.fillRect(0, H - 56, W, 56)
  ctx.strokeStyle = 'rgba(63, 224, 197, 0.18)'
  ctx.beginPath()
  ctx.moveTo(0, H - 56)
  ctx.lineTo(W, H - 56)
  ctx.stroke()
}

function text(ctx, str, x, y, { size = 16, color = '#e8fffb', align = 'center', weight = 600, alpha = 1 } = {}) {
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(str, x, y)
  ctx.globalAlpha = 1
}

function mix2(a, b, t) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t)
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`
}

/* =========================================
   PHASE 1 : BROYAGE
   ========================================= */

function GrindPhase({ p, colors, onDone }) {
  const t0 = useRef(0)
  const presses = useRef([])
  const results = useRef(Array(p.beats).fill(null)) // 'perfect' | 'good' | 'ok' | 'miss'
  const fx = useRef({ hitAt: -1e9, particles: [], labels: [] })
  const done = useRef(false)

  const press = (now) => {
    if (!t0.current || done.current) return
    const t = now - t0.current
    presses.current.push(Math.round(t))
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
    let label
    if (best >= 0 && bestDt <= p.tolerance) {
      const r = bestDt < 70 ? 'perfect' : bestDt < 150 ? 'good' : 'ok'
      results.current[best] = r
      label = { perfect: ['Parfait', '#3fe0c5'], good: ['Bien', '#9ef0a8'], ok: ['Juste', '#ffd27a'] }[r]
      for (let i = 0; i < (r === 'perfect' ? 22 : 14); i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4
        const v = 80 + Math.random() * 160
        fx.current.particles.push({ x: 360 + (Math.random() - 0.5) * 40, y: 262, vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: now })
      }
    } else {
      label = ['Hors rythme', '#ff8a96']
    }
    fx.current.labels.push({ text: label[0], color: label[1], born: now })
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        press(performance.now())
      }
    }
    window.addEventListener('keydown', onKey)
    t0.current = performance.now()
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const canvasRef = useCanvasLoop((ctx, now) => {
    bench(ctx)
    const t = now - t0.current
    const end = p.lead + (p.beats - 1) * p.interval + p.tolerance + 500
    // Coups manqués
    for (let i = 0; i < p.beats; i++) {
      if (!results.current[i] && t > p.lead + i * p.interval + p.tolerance) {
        results.current[i] = 'miss'
        fx.current.labels.push({ text: 'Raté', color: '#ff8a96', born: now })
      }
    }
    if (t > end && !done.current) {
      done.current = true
      onDone({ grind: presses.current }, scoreGrind(p, presses.current))
    }
    const hits = results.current.filter((r) => r && r !== 'miss').length
    const fine = hits / p.beats

    // Mortier
    const cx = 360
    ctx.save()
    const stone = ctx.createLinearGradient(cx - 120, 250, cx + 120, 340)
    stone.addColorStop(0, '#5d6b73')
    stone.addColorStop(1, '#2b353b')
    ctx.fillStyle = stone
    ctx.beginPath()
    ctx.moveTo(cx - 118, 262)
    ctx.quadraticCurveTo(cx - 110, 345, cx, 344)
    ctx.quadraticCurveTo(cx + 110, 345, cx + 118, 262)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#2a3238'
    ctx.fillRect(cx - 62, 338, 124, 8)
    // Contenu : gros morceaux → poudre fine
    ctx.fillStyle = mix2('#7b4f2e', colors[0], fine)
    ctx.beginPath()
    ctx.ellipse(cx, 266, 104, 16, 0, 0, Math.PI * 2)
    ctx.fill()
    const chunks = Math.round((1 - fine) * 14)
    for (let i = 0; i < chunks; i++) {
      const a = (i * 2.399) % (Math.PI * 2)
      const r = 20 + ((i * 37) % 70)
      ctx.fillStyle = i % 2 ? '#5a3a22' : '#8d6240'
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * r, 264 + Math.sin(a) * 8, 5 + (i % 3) * 2, 0, Math.PI * 2)
      ctx.fill()
    }
    // Bord du mortier
    ctx.strokeStyle = '#8fa0a8'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(cx, 262, 118, 20, 0, Math.PI, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // Anneaux d'approche
    const target = 74
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(63, 224, 197, 0.55)'
    ctx.setLineDash([6, 6])
    ctx.beginPath()
    ctx.ellipse(cx, 262, target * 1.6, target * 0.42, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    for (let i = 0; i < p.beats; i++) {
      if (results.current[i]) continue
      const b = p.lead + i * p.interval
      const dt = b - t
      if (dt > 1100 || dt < -p.tolerance) continue
      const r = target + Math.max(0, dt / 1100) * 170
      const close = Math.abs(dt) < p.tolerance
      ctx.strokeStyle = close ? 'rgba(63, 224, 197, 0.95)' : 'rgba(255, 255, 255, 0.55)'
      ctx.lineWidth = close ? 5 : 3
      ctx.globalAlpha = Math.min(1, (1100 - dt) / 400)
      ctx.beginPath()
      ctx.ellipse(cx, 262, r * 1.6, r * 0.42, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    // Pilon (descend au moment de l'appui)
    const k = Math.max(0, 1 - (now - fx.current.hitAt) / 160)
    const down = Math.sin(k * Math.PI) * 70
    ctx.save()
    ctx.translate(cx + 30, 120 + down)
    ctx.rotate(-0.32)
    const wood = ctx.createLinearGradient(-14, 0, 14, 0)
    wood.addColorStop(0, '#c9d3d8')
    wood.addColorStop(1, '#6f7c83')
    ctx.fillStyle = wood
    ctx.beginPath()
    ctx.roundRect(-11, -70, 22, 150, 11)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(0, 80, 20, 16, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Poudre qui vole
    fx.current.particles = fx.current.particles.filter((pt) => now - pt.born < 700)
    for (const pt of fx.current.particles) {
      const s = (now - pt.born) / 1000
      ctx.globalAlpha = 1 - s / 0.7
      ctx.fillStyle = colors[0]
      ctx.beginPath()
      ctx.arc(pt.x + pt.vx * s, pt.y + pt.vy * s + 400 * s * s, 2.6, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Coups (pastilles)
    for (let i = 0; i < p.beats; i++) {
      const r = results.current[i]
      ctx.fillStyle = !r ? 'rgba(255,255,255,0.18)' : r === 'miss' ? '#ff5d6c' : r === 'ok' ? '#ffd27a' : '#3fe0c5'
      ctx.beginPath()
      ctx.arc(360 - (p.beats - 1) * 14 + i * 28, 34, 8, 0, Math.PI * 2)
      ctx.fill()
    }
    // Textes de retour
    fx.current.labels = fx.current.labels.filter((l) => now - l.born < 800)
    fx.current.labels.forEach((l) => {
      const s = (now - l.born) / 800
      text(ctx, l.text, cx, 190 - s * 40, { size: 26, color: l.color, weight: 800, alpha: 1 - s })
    })
    if (t < p.lead - 600) text(ctx, 'Prépare-toi…', cx, 80, { size: 18, color: '#a9c7c2' })
  })

  return <canvas ref={canvasRef} className="pn-lab-canvas" onPointerDown={(e) => press(performance.now(), e)} />
}

/* =========================================
   PHASE 2 : DOSAGE
   ========================================= */

function DosePhase({ p, colors, onDone }) {
  const t0 = useRef(0)
  const holds = useRef([])
  const down = useRef(null)
  const sim = useRef({ t: 0, g: 0, inside: 0, total: 0, drops: [] })
  const done = useRef(false)

  const setHold = (on) => {
    if (!t0.current || done.current) return
    const t = Math.round(performance.now() - t0.current)
    if (on && down.current === null) down.current = t
    if (!on && down.current !== null) {
      holds.current.push([down.current, t])
      down.current = null
    }
  }

  useEffect(() => {
    const kd = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) setHold(true)
      }
    }
    const ku = (e) => {
      if (e.code === 'Space') setHold(false)
    }
    const up = () => setHold(false)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    window.addEventListener('pointerup', up)
    t0.current = performance.now()
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('pointerup', up)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const canvasRef = useCanvasLoop((ctx, now) => {
    bench(ctx)
    const t = now - t0.current
    const all = down.current === null ? holds.current : [...holds.current, [down.current, Infinity]]
    // Simulation à pas fixe (identique au serveur)
    const s = sim.current
    while (s.t < Math.min(t, p.duration)) {
      s.g = Math.max(0, Math.min(1, s.g + (holdingAt(all, s.t) ? p.up : -p.down) * (p.step / 1000)))
      if (s.t >= 1000) {
        s.total++
        if (Math.abs(s.g - doseZone(p, s.t)) <= p.width / 2) s.inside++
      }
      s.t += p.step
    }
    if (t >= p.duration && !done.current) {
      done.current = true
      setHold(false)
      const list = holds.current.map(([a, b]) => [a, Math.min(b, p.duration)])
      onDone({ dose: list }, scoreDose(p, list))
    }
    const holding = down.current !== null
    const zone = doseZone(p, Math.min(t, p.duration))
    const inZone = Math.abs(s.g - zone) <= p.width / 2

    // Réservoir et goutte-à-goutte
    const tx = 260
    const top = 70
    const tubeH = 270
    const tubeW = 78
    ctx.fillStyle = 'rgba(200, 240, 255, 0.08)'
    ctx.strokeStyle = 'rgba(200, 240, 255, 0.45)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(tx - 60, 14)
    ctx.lineTo(tx + 60, 14)
    ctx.lineTo(tx + 14, 50)
    ctx.lineTo(tx - 14, 50)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = colors[1]
    ctx.globalAlpha = 0.85
    ctx.beginPath()
    ctx.moveTo(tx - 48, 22)
    ctx.lineTo(tx + 48, 22)
    ctx.lineTo(tx + 12, 46)
    ctx.lineTo(tx - 12, 46)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = 1
    // Robinet
    ctx.fillStyle = holding ? '#3fe0c5' : '#6f7c83'
    ctx.fillRect(tx - 18, 52, 36, 10)
    if (holding && Math.random() < 0.5) s.drops.push({ born: now, x: tx + (Math.random() - 0.5) * 6 })
    s.drops = s.drops.filter((d) => now - d.born < 600)
    const level = top + tubeH - s.g * tubeH
    for (const d of s.drops) {
      const y = 64 + ((now - d.born) / 600) * (level - 64)
      ctx.fillStyle = colors[1]
      ctx.beginPath()
      ctx.ellipse(d.x, y, 3, 5, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Tube gradué
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(tx - tubeW / 2, top, tubeW, tubeH, [6, 6, 22, 22])
    ctx.clip()
    ctx.fillStyle = 'rgba(200, 240, 255, 0.05)'
    ctx.fillRect(tx - tubeW / 2, top, tubeW, tubeH)
    // Zone verte
    const zy = top + tubeH - (zone + p.width / 2) * tubeH
    ctx.fillStyle = inZone ? 'rgba(63, 224, 197, 0.34)' : 'rgba(63, 224, 197, 0.16)'
    ctx.fillRect(tx - tubeW / 2, zy, tubeW, p.width * tubeH)
    // Liquide avec vaguelettes
    const liquid = ctx.createLinearGradient(0, level, 0, top + tubeH)
    liquid.addColorStop(0, colors[0])
    liquid.addColorStop(1, colors[1])
    ctx.fillStyle = liquid
    ctx.beginPath()
    ctx.moveTo(tx - tubeW / 2, top + tubeH)
    for (let x = -tubeW / 2; x <= tubeW / 2; x += 4) {
      ctx.lineTo(tx + x, level + Math.sin(x / 8 + now / 180) * (holding ? 3 : 1.4))
    }
    ctx.lineTo(tx + tubeW / 2, top + tubeH)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = 'rgba(200, 240, 255, 0.6)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(tx - tubeW / 2, top, tubeW, tubeH, [6, 6, 22, 22])
    ctx.stroke()
    // Graduations
    for (let i = 1; i < 10; i++) {
      const y = top + (tubeH * i) / 10
      ctx.strokeStyle = 'rgba(200, 240, 255, 0.35)'
      ctx.beginPath()
      ctx.moveTo(tx + tubeW / 2 - (i % 5 ? 10 : 18), y)
      ctx.lineTo(tx + tubeW / 2, y)
      ctx.stroke()
    }
    // Crochets de la zone
    ctx.strokeStyle = inZone ? '#3fe0c5' : 'rgba(63, 224, 197, 0.6)'
    ctx.lineWidth = 3
    for (const side of [-1, 1]) {
      const x = tx + side * (tubeW / 2 + 10)
      ctx.beginPath()
      ctx.moveTo(x - side * 6, zy)
      ctx.lineTo(x, zy)
      ctx.lineTo(x, zy + p.width * tubeH)
      ctx.lineTo(x - side * 6, zy + p.width * tubeH)
      ctx.stroke()
    }

    // Panneau de droite
    const pct = s.total ? Math.round((s.inside / s.total) * 100) : 0
    text(ctx, 'Dans la zone', 520, 120, { size: 15, color: '#a9c7c2', weight: 500 })
    text(ctx, `${pct} %`, 520, 162, { size: 46, color: inZone ? '#3fe0c5' : '#e8fffb', weight: 800 })
    text(ctx, holding ? 'Tu verses…' : 'Maintiens pour verser', 520, 214, { size: 16, color: holding ? '#3fe0c5' : '#a9c7c2' })
    // Temps restant
    const left = Math.max(0, 1 - t / p.duration)
    ctx.fillStyle = 'rgba(255,255,255,0.1)'
    ctx.fillRect(430, 250, 180, 8)
    ctx.fillStyle = '#3fe0c5'
    ctx.fillRect(430, 250, 180 * left, 8)
    if (t < 1000) text(ctx, 'Remplis jusqu’à la zone', 520, 290, { size: 14, color: '#ffd27a' })
  })

  return (
    <canvas
      ref={canvasRef}
      className="pn-lab-canvas"
      onPointerDown={(e) => {
        e.preventDefault()
        setHold(true)
      }}
    />
  )
}

/* =========================================
   PHASE 3 : MÉLANGE
   ========================================= */

function MixPhase({ p, colors, onDone }) {
  const t0 = useRef(0)
  const samples = useRef([])
  const pointer = useRef(null)
  const view = useRef({ spin: 0, lastT: 0, ratio: 0, progress: 0 })
  const done = useRef(false)
  const cx = 300
  const cy = 200
  const R = 150

  useEffect(() => {
    t0.current = performance.now()
  }, [])

  const canvasRef = useCanvasLoop((ctx, now) => {
    bench(ctx)
    const t = now - t0.current
    // Échantillon toutes les 40 ms
    if (pointer.current && !done.current && t <= p.duration) {
      const last = samples.current[samples.current.length - 1]
      if (!last || t - last[0] >= 40) {
        samples.current.push([Math.round(t), Math.atan2(pointer.current.y - cy, pointer.current.x - cx)])
      }
    }
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone({ mix: samples.current }, scoreMix(p, samples.current))
    }
    // Vitesse actuelle (sur les 400 dernières ms) et progrès du mélange
    const u = unwrap(p, samples.current.filter(([st]) => st >= t - 400))
    const target = (2 * Math.PI) / (p.turn / 1000)
    let speed = 0
    if (u.length >= 2) speed = (u[u.length - 1][1] - u[0][1]) / ((u[u.length - 1][0] - u[0][0]) / 1000 || 1)
    const v = view.current
    v.ratio += (speed / target - v.ratio) * 0.15
    const full = unwrap(p, samples.current)
    let good = 0
    let windows = 0
    for (let start = 0; start + p.window <= Math.min(t, p.duration); start += p.window) {
      windows++
      good += windowScore(p, full, start)
    }
    const totalWindows = Math.floor(p.duration / p.window)
    v.progress = good / totalWindows
    const dir = p.clockwise ? 1 : -1
    v.spin += dir * Math.max(0, v.ratio) * target * ((now - (v.lastT || now)) / 1000)
    v.lastT = now

    // Bécher vu de dessus
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, Math.PI * 2)
    ctx.clip()
    const base = ctx.createRadialGradient(cx, cy, 10, cx, cy, R)
    base.addColorStop(0, mix2(colors[0], colors[1], 0.3 + v.progress * 0.4))
    base.addColorStop(1, mix2(colors[1], colors[0], v.progress * 0.5))
    ctx.fillStyle = base
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
    // Traînées non mélangées (s'effacent avec le progrès)
    ctx.globalAlpha = Math.max(0, 0.75 - v.progress * 0.75)
    for (let arm = 0; arm < 4; arm++) {
      ctx.strokeStyle = arm % 2 ? colors[0] : '#ffffff'
      ctx.lineWidth = 10
      ctx.beginPath()
      for (let s = 0; s <= 1; s += 0.04) {
        const a = v.spin + arm * (Math.PI / 2) + s * 3.2 * dir
        const r = 14 + s * (R - 20)
        const x = cx + Math.cos(a) * r
        const y = cy + Math.sin(a) * r
        if (s === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    // Reflet
    const shine = ctx.createRadialGradient(cx - 60, cy - 70, 4, cx - 60, cy - 70, 90)
    shine.addColorStop(0, 'rgba(255,255,255,0.35)')
    shine.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = shine
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
    ctx.restore()
    ctx.strokeStyle = 'rgba(200, 240, 255, 0.7)'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(cx, cy, R + 3, 0, Math.PI * 2)
    ctx.stroke()

    // Flèche du sens de rotation
    ctx.strokeStyle = 'rgba(63, 224, 197, 0.8)'
    ctx.lineWidth = 3
    ctx.setLineDash([10, 8])
    ctx.lineDashOffset = -dir * now / 30
    const a0 = -Math.PI * 0.85
    const a1 = -Math.PI * 0.15
    ctx.beginPath()
    ctx.arc(cx, cy, R + 22, a0, a1)
    ctx.stroke()
    ctx.setLineDash([])
    const tipA = dir > 0 ? a1 : a0
    const tx = cx + Math.cos(tipA) * (R + 22)
    const ty = cy + Math.sin(tipA) * (R + 22)
    ctx.fillStyle = '#3fe0c5'
    ctx.save()
    ctx.translate(tx, ty)
    ctx.rotate(tipA + (dir > 0 ? Math.PI / 2 : -Math.PI / 2))
    ctx.beginPath()
    ctx.moveTo(0, -9)
    ctx.lineTo(8, 6)
    ctx.lineTo(-8, 6)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Pilon (tige vers le pointeur)
    if (pointer.current) {
      const dx = pointer.current.x - cx
      const dy = pointer.current.y - cy
      const d = Math.min(R - 16, Math.hypot(dx, dy))
      const a = Math.atan2(dy, dx)
      const px = cx + Math.cos(a) * d
      const py = cy + Math.sin(a) * d
      ctx.strokeStyle = 'rgba(230, 240, 245, 0.9)'
      ctx.lineWidth = 12
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(px + 30, py - 70)
      ctx.lineTo(px, py)
      ctx.stroke()
      ctx.lineCap = 'butt'
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(px, py, 7, 0, Math.PI * 2)
      ctx.fill()
    } else {
      text(ctx, 'Pose la souris dans le bécher', cx, cy, { size: 16, color: '#0b1820', weight: 700 })
    }

    // Panneau de droite : rythme et mélange
    text(ctx, p.clockwise ? 'Sens des aiguilles d’une montre' : 'Sens inverse des aiguilles', 580, 60, { size: 14, color: '#a9c7c2', weight: 500 })
    text(ctx, 'Rythme', 580, 110, { size: 14, color: '#a9c7c2', weight: 500 })
    const gx = 490
    const gw = 180
    ctx.fillStyle = 'rgba(255,255,255,0.1)'
    ctx.fillRect(gx, 128, gw, 12)
    ctx.fillStyle = 'rgba(63, 224, 197, 0.35)'
    ctx.fillRect(gx + (0.65 / 2) * gw, 128, ((1.4 - 0.65) / 2) * gw, 12)
    const needle = Math.max(0, Math.min(2, v.ratio)) / 2
    const ok = v.ratio >= 0.65 && v.ratio <= 1.4
    ctx.fillStyle = ok ? '#3fe0c5' : v.ratio < 0 ? '#ff5d6c' : '#ffd27a'
    ctx.fillRect(gx + needle * gw - 3, 120, 6, 28)
    text(ctx, v.ratio < -0.2 ? 'Mauvais sens !' : v.ratio < 0.65 ? 'Plus vite' : v.ratio > 1.4 ? 'Moins vite' : 'Parfait', 580, 170, {
      size: 18,
      color: ok ? '#3fe0c5' : '#ffd27a',
      weight: 700,
    })
    text(ctx, 'Homogénéité', 580, 230, { size: 14, color: '#a9c7c2', weight: 500 })
    text(ctx, `${Math.round(v.progress * 100)} %`, 580, 266, { size: 38, color: '#e8fffb', weight: 800 })
    const left = Math.max(0, 1 - t / p.duration)
    ctx.fillStyle = 'rgba(255,255,255,0.1)'
    ctx.fillRect(gx, 310, gw, 8)
    ctx.fillStyle = '#3fe0c5'
    ctx.fillRect(gx, 310, gw * left, 8)
  })

  const move = (e) => {
    pointer.current = toCanvas(canvasRef.current, e)
  }
  return <canvas ref={canvasRef} className="pn-lab-canvas is-mix" onPointerMove={move} onPointerDown={move} />
}

/* =========================================
   DÉROULEMENT : intro → phase → bilan, ×3, puis envoi au serveur
   ========================================= */

export default function LabGame({ med, params, onFinish, onAbandon, onClose }) {
  const [step, setStep] = useState(0) // index de phase
  const [stage, setStage] = useState('intro') // intro | play | between | sending | result
  const [inputs, setInputs] = useState({})
  const [local, setLocal] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const colors = MED_COLORS[med.id] || ['#e8fffb', '#3fe0c5']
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

  const Phase = { grind: GrindPhase, dose: DosePhase, mix: MixPhase }[phase.id]

  return createPortal(
    <div className="pn-lab-overlay" role="dialog" aria-modal="true" aria-label={`Préparation : ${med.name}`}>
      <div className="pn-lab-window">
        <header className="pn-lab-head">
          <div>
            <small>Laboratoire · préparation</small>
            <h2>{med.name}</h2>
          </div>
          <ol className="pn-lab-steps">
            {PHASES.map((ph, i) => (
              <li key={ph.id} className={i < step || stage === 'result' ? 'is-done' : i === step ? 'is-current' : ''}>
                <span>{i + 1}</span> {ph.title}
              </li>
            ))}
          </ol>
        </header>

        <div className="pn-lab-stage">
          {stage === 'play' && <Phase key={phase.id} p={params[phase.id]} colors={colors} onDone={phaseDone} />}

          {stage === 'intro' && (
            <div className="pn-lab-card">
              <small>Phase {step + 1} sur 3</small>
              <h3>{phase.title}</h3>
              <p>{phase.how}</p>
              <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                Commencer
              </button>
            </div>
          )}

          {stage === 'between' && (
            <div className="pn-lab-card">
              <small>{phase.title} terminé</small>
              <h3 className="pn-lab-score">{local[step]} / 100</h3>
              <p>{local[step] >= 85 ? 'Excellent travail.' : local[step] >= 60 ? 'Correct.' : 'Ça va peser sur la qualité.'}</p>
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
              <p className="pn-loading">Analyse du lot…</p>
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
                  <small>Résultat vérifié par le labo</small>
                  <span className={`pn-lab-quality ${QUALITY[result.quality].tone}`}>{QUALITY[result.quality].label}</span>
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
                    {result.status === 'failed'
                      ? 'La préparation est ratée : les ingrédients sont perdus.'
                      : `Le lot de ${result.doses} doses repose ${Math.round((result.readyIn || 0) / 60000)} min, puis il pourra être rangé en pharmacie.`}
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
            <span className="pn-muted">
              <Icon name="warning" size={14} /> Quitter maintenant fait perdre les ingrédients.
            </span>
            <button type="button" className="pn-ghost-button" onClick={onAbandon}>
              Abandonner
            </button>
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}
