import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { toCanvas, useCanvasLoop } from './canvasKit'
import { bar, clamp01, cylinder, edgeFlash, glass, label, labBackdrop, light, mixHex, popText, rgba, ring, shade, softShadow } from './gfx'
import { MED_COLORS, QUALITY, doseZone, holdingAt, scoreDose, scoreGrind, scoreMix, unwrap, windowScore } from './labRules'

/* =========================================
   MINI-JEU DE PRODUCTION (laboratoire de l'hôpital)
   Trois phases jouées en temps réel dans un canvas :
     1. Broyage : appuie (Espace ou clic) quand l'anneau touche le mortier.
     2. Dosage  : maintiens pour verser, garde le niveau dans la zone verte.
     3. Mélange : tourne la baguette dans le bécher, dans le bon sens, au bon rythme.
   Les gestes bruts sont envoyés au serveur, qui recalcule le score.
   Le dessin (paillasse, verrerie, lumière) vient de gfx.js.
   ========================================= */

const PHASES = [
  { id: 'grind', icon: '◎', title: 'Broyage', how: 'Appuie sur Espace (ou clique) au moment où l’anneau se referme sur le mortier. Ni trop tôt, ni trop tard.' },
  { id: 'dose', icon: '◒', title: 'Dosage', how: 'Maintiens Espace (ou le clic) pour verser. Le niveau doit rester dans la zone verte, qui bouge.' },
  { id: 'mix', icon: '◌', title: 'Mélange', how: 'Tourne la baguette dans le bécher avec la souris, dans le sens indiqué, à un rythme régulier.' },
]

const TEAL = '#3fe0c5'
const AMBER = '#ffc56b'
const RED = '#ff6b7a'

/* =========================================
   PHASE 1 : BROYAGE
   ========================================= */

// Mortier en porcelaine, vu de trois quarts
function drawMortar(ctx, cx, fine, colors, hitAge) {
  const rimY = 262
  softShadow(ctx, cx + 10, 344, 170, 18, 0.6)
  // Pied
  ctx.fillStyle = cylinder(ctx, cx - 66, 0, cx + 66, 0, '#c9c5bf')
  ctx.beginPath()
  ctx.ellipse(cx, 336, 66, 10, 0, 0, Math.PI * 2)
  ctx.fill()
  // Corps
  ctx.fillStyle = cylinder(ctx, cx - 120, 0, cx + 120, 0, '#e4e0da', { hi: 0.7, lo: -0.6 })
  ctx.beginPath()
  ctx.moveTo(cx - 120, rimY)
  ctx.bezierCurveTo(cx - 118, 316, cx - 70, 336, cx, 336)
  ctx.bezierCurveTo(cx + 70, 336, cx + 118, 316, cx + 120, rimY)
  ctx.closePath()
  ctx.fill()
  // Ombre propre sous le rebord
  const lip = ctx.createLinearGradient(0, rimY, 0, rimY + 30)
  lip.addColorStop(0, 'rgba(0,0,0,0.28)')
  lip.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = lip
  ctx.beginPath()
  ctx.moveTo(cx - 120, rimY)
  ctx.bezierCurveTo(cx - 119, rimY + 30, cx + 119, rimY + 30, cx + 120, rimY)
  ctx.ellipse(cx, rimY, 120, 22, 0, 0, Math.PI)
  ctx.fill()
  // Reflet vernissé
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  ctx.beginPath()
  ctx.ellipse(cx - 62, 300, 9, 26, 0.35, 0, Math.PI * 2)
  ctx.fill()
  // Intérieur
  const inner = ctx.createLinearGradient(0, rimY - 20, 0, rimY + 20)
  inner.addColorStop(0, '#6f6b66')
  inner.addColorStop(1, '#d6d1ca')
  ctx.fillStyle = inner
  ctx.beginPath()
  ctx.ellipse(cx, rimY, 112, 18, 0, 0, Math.PI * 2)
  ctx.fill()
  // Contenu : morceaux → poudre fine
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(cx, rimY, 112, 18, 0, 0, Math.PI * 2)
  ctx.clip()
  const powder = ctx.createRadialGradient(cx - 20, rimY, 4, cx, rimY + 4, 104)
  const tone = mixHex('#7b4f2e', colors[0], fine)
  powder.addColorStop(0, shade(colors[0], 0.35 * fine))
  powder.addColorStop(0.7, tone)
  powder.addColorStop(1, shade('#5c3a20', -0.1 + fine * 0.4))
  ctx.fillStyle = powder
  ctx.beginPath()
  ctx.ellipse(cx, rimY + 6, 100, 15, 0, 0, Math.PI * 2)
  ctx.fill()
  const chunks = Math.round((1 - fine) * 16)
  for (let i = 0; i < chunks; i++) {
    const a = (i * 2.399) % (Math.PI * 2)
    const r = 16 + ((i * 37) % 74)
    const x = cx + Math.cos(a) * r
    const y = rimY + 4 + Math.sin(a) * 9
    const s = 4 + (i % 3) * 2.2
    const g = ctx.createRadialGradient(x - s * 0.4, y - s * 0.5, 0.5, x, y, s * 1.2)
    g.addColorStop(0, '#b98a5e')
    g.addColorStop(1, '#4a2c16')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(x - s, y)
    ctx.lineTo(x - s * 0.3, y - s * 0.8)
    ctx.lineTo(x + s * 0.9, y - s * 0.4)
    ctx.lineTo(x + s * 0.6, y + s * 0.5)
    ctx.lineTo(x - s * 0.5, y + s * 0.6)
    ctx.closePath()
    ctx.fill()
  }
  // Grain de la poudre
  ctx.fillStyle = rgba('#ffffff', 0.18 * fine)
  for (let i = 0; i < 40; i++) {
    const a = i * 1.7
    const r = (i * 23) % 96
    ctx.fillRect(cx + Math.cos(a) * r, rimY + 6 + Math.sin(a) * 12, 1.2, 1.2)
  }
  // Onde de choc au coup
  if (hitAge < 300) {
    const k = hitAge / 300
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * (1 - k)})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(cx + 24, rimY + 6, 20 + k * 70, 4 + k * 10, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  // Bord épais vernissé
  ctx.lineWidth = 7
  const rim = ctx.createLinearGradient(cx - 120, 0, cx + 120, 0)
  rim.addColorStop(0, '#a29e98')
  rim.addColorStop(0.35, '#ffffff')
  rim.addColorStop(0.7, '#e8e4de')
  rim.addColorStop(1, '#9a958f')
  ctx.strokeStyle = rim
  ctx.beginPath()
  ctx.ellipse(cx, rimY, 116, 20, 0, 0, Math.PI * 2)
  ctx.stroke()
  // Bec verseur
  ctx.fillStyle = '#f2efea'
  ctx.beginPath()
  ctx.moveTo(cx + 108, rimY - 8)
  ctx.quadraticCurveTo(cx + 132, rimY - 6, cx + 126, rimY + 4)
  ctx.lineTo(cx + 110, rimY + 6)
  ctx.closePath()
  ctx.fill()
}

function drawPestle(ctx, x, y, angle, blur) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  // Traînée de mouvement
  if (blur > 0) {
    ctx.globalAlpha = 0.18 * blur
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(-12, -110, 24, 190, 12)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetX = 10
  ctx.shadowOffsetY = 8
  ctx.fillStyle = cylinder(ctx, -12, 0, 12, 0, '#e9e5df', { hi: 0.75, lo: -0.55 })
  ctx.beginPath()
  ctx.roundRect(-10, -78, 20, 150, 10)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  // Tête arrondie
  const head = ctx.createRadialGradient(-7, 72, 2, 0, 80, 26)
  head.addColorStop(0, '#ffffff')
  head.addColorStop(0.5, '#ddd8d1')
  head.addColorStop(1, '#8f8a84')
  ctx.fillStyle = head
  ctx.beginPath()
  ctx.ellipse(0, 80, 21, 17, 0, 0, Math.PI * 2)
  ctx.fill()
  // Filet de reflet
  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.fillRect(-5, -70, 2.5, 130)
  ctx.restore()
}

function GrindPhase({ p, colors, onDone }) {
  const t0 = useRef(0)
  const presses = useRef([])
  const results = useRef(Array(p.beats).fill(null)) // 'perfect' | 'good' | 'ok' | 'miss'
  const fx = useRef({ hitAt: -1e9, particles: [], puffs: [], labels: [] })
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
    let lbl
    if (best >= 0 && bestDt <= p.tolerance) {
      const r = bestDt < 70 ? 'perfect' : bestDt < 150 ? 'good' : 'ok'
      results.current[best] = r
      lbl = { perfect: ['Parfait', TEAL], good: ['Bien', '#9ef0a8'], ok: ['Juste', AMBER] }[r]
      for (let i = 0; i < (r === 'perfect' ? 34 : 20); i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6
        const v = 70 + Math.random() * 190
        fx.current.particles.push({ x: 384 + (Math.random() - 0.5) * 40, y: 266, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 1 + Math.random() * 2.2, born: now })
      }
      for (let i = 0; i < 4; i++) fx.current.puffs.push({ x: 384 + (Math.random() - 0.5) * 60, y: 258, r: 14 + Math.random() * 12, born: now })
    } else {
      lbl = ['Hors rythme', RED]
    }
    fx.current.labels.push({ text: lbl[0], color: lbl[1], born: now })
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
    labBackdrop(ctx)
    const t = now - t0.current
    const end = p.lead + (p.beats - 1) * p.interval + p.tolerance + 500
    // Coups manqués
    for (let i = 0; i < p.beats; i++) {
      if (!results.current[i] && t > p.lead + i * p.interval + p.tolerance) {
        results.current[i] = 'miss'
        fx.current.labels.push({ text: 'Raté', color: RED, born: now })
      }
    }
    if (t > end && !done.current) {
      done.current = true
      onDone({ grind: presses.current }, scoreGrind(p, presses.current))
    }
    const hits = results.current.filter((r) => r && r !== 'miss').length
    const fine = hits / p.beats
    const cx = 360
    const hitAge = now - fx.current.hitAt

    // Lumière ponctuelle sur le mortier
    light(ctx, cx, 230, 220, '#d8fff6', 0.12)
    drawMortar(ctx, cx, fine, colors, hitAge)

    // Anneaux d'approche (interface lumineuse posée sur le mortier)
    const target = 74
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineWidth = 1.5
    ctx.strokeStyle = rgba(TEAL, 0.55)
    ctx.shadowColor = TEAL
    ctx.shadowBlur = 10
    ctx.beginPath()
    ctx.ellipse(cx, 262, target * 1.6, target * 0.42, 0, 0, Math.PI * 2)
    ctx.stroke()
    for (const side of [-1, 1]) {
      ctx.fillStyle = TEAL
      ctx.beginPath()
      const x = cx + side * target * 1.6
      ctx.moveTo(x, 262 - 6)
      ctx.lineTo(x + side * 6, 262)
      ctx.lineTo(x, 262 + 6)
      ctx.lineTo(x - side * 6, 262)
      ctx.fill()
    }
    for (let i = 0; i < p.beats; i++) {
      if (results.current[i]) continue
      const b = p.lead + i * p.interval
      const dt = b - t
      if (dt > 1100 || dt < -p.tolerance) continue
      const r = target + Math.max(0, dt / 1100) * 170
      const close = Math.abs(dt) < p.tolerance
      const col = close ? TEAL : '#ffffff'
      ctx.globalAlpha = Math.min(1, (1100 - dt) / 400) * (close ? 1 : 0.6)
      ctx.strokeStyle = col
      ctx.shadowColor = col
      ctx.shadowBlur = close ? 18 : 6
      ctx.lineWidth = close ? 3.5 : 2
      ctx.beginPath()
      ctx.ellipse(cx, 262, r * 1.6, r * 0.42, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()

    // Pilon (descend au moment de l'appui)
    const k = Math.max(0, 1 - hitAge / 160)
    const down = Math.sin(k * Math.PI) * 70
    // Ombre du pilon sur la poudre
    softShadow(ctx, cx + 52, 270, 26 - down * 0.15, 7, 0.2 + down / 260)
    drawPestle(ctx, cx + 30, 120 + down, -0.32, k)

    // Poussière : nuages doux puis grains
    fx.current.puffs = fx.current.puffs.filter((pf) => now - pf.born < 900)
    for (const pf of fx.current.puffs) {
      const s = (now - pf.born) / 900
      const r = pf.r * (1 + s * 2.2)
      const g = ctx.createRadialGradient(pf.x, pf.y - s * 30, 0, pf.x, pf.y - s * 30, r)
      g.addColorStop(0, rgba(colors[0], 0.28 * (1 - s)))
      g.addColorStop(1, rgba(colors[0], 0))
      ctx.fillStyle = g
      ctx.fillRect(pf.x - r, pf.y - s * 30 - r, r * 2, r * 2)
    }
    fx.current.particles = fx.current.particles.filter((pt) => now - pt.born < 800)
    for (const pt of fx.current.particles) {
      const s = (now - pt.born) / 1000
      ctx.globalAlpha = Math.max(0, 1 - s / 0.8)
      ctx.fillStyle = colors[0]
      ctx.beginPath()
      ctx.arc(pt.x + pt.vx * s, pt.y + pt.vy * s + 420 * s * s, pt.s, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Barre des coups
    const pw = p.beats * 26 + 30
    glass(ctx, cx - pw / 2, 16, pw, 34, 17)
    for (let i = 0; i < p.beats; i++) {
      const r = results.current[i]
      const x = cx - (p.beats - 1) * 13 + i * 26
      const col = !r ? null : r === 'miss' ? RED : r === 'ok' ? AMBER : TEAL
      if (col) {
        ctx.save()
        ctx.shadowColor = col
        ctx.shadowBlur = 10
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.arc(x, 33, 6.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(x, 33, 6, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    // Textes de retour
    fx.current.labels = fx.current.labels.filter((l) => now - l.born < 800)
    fx.current.labels.forEach((l) => popText(ctx, l.text, cx, 196, now - l.born, 800, l.color))
    const lastMiss = fx.current.labels.find((l) => l.color === RED)
    edgeFlash(ctx, RED, lastMiss ? 0.22 * (1 - (now - lastMiss.born) / 800) : 0)
    if (t < p.lead - 600) {
      glass(ctx, cx - 80, 74, 160, 34, 17)
      label(ctx, 'Prépare-toi…', cx, 91, { size: 14, color: '#cfeee8' })
    }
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
    labBackdrop(ctx)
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

    const tx = 260
    const top = 70
    const tubeH = 270
    const tubeW = 78
    const level = top + tubeH - s.g * tubeH
    light(ctx, tx, 180, 200, '#d8fff6', 0.1)

    // Ampoule à décanter (en haut, coupée par le cadre)
    ctx.save()
    const bulb = new Path2D()
    bulb.moveTo(tx - 7, 46)
    bulb.bezierCurveTo(tx - 74, 20, tx - 70, -30, tx, -40)
    bulb.bezierCurveTo(tx + 70, -30, tx + 74, 20, tx + 7, 46)
    bulb.closePath()
    ctx.fillStyle = 'rgba(200, 240, 255, 0.07)'
    ctx.fill(bulb)
    ctx.clip(bulb)
    const res = ctx.createLinearGradient(tx - 60, 0, tx + 60, 0)
    res.addColorStop(0, shade(colors[1], -0.35))
    res.addColorStop(0.4, colors[1])
    res.addColorStop(1, shade(colors[1], -0.45))
    ctx.fillStyle = res
    ctx.globalAlpha = 0.85
    ctx.fillRect(tx - 80, -10, 160, 70)
    ctx.restore()
    ctx.strokeStyle = 'rgba(220, 245, 255, 0.55)'
    ctx.lineWidth = 1.5
    ctx.stroke(bulb)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.beginPath()
    ctx.ellipse(tx - 34, 8, 5, 16, 0.5, 0, Math.PI * 2)
    ctx.fill()
    // Tige et robinet en PTFE (le levier pivote quand on verse)
    ctx.fillStyle = 'rgba(220, 245, 255, 0.35)'
    ctx.fillRect(tx - 4, 44, 8, 22)
    const ang = holding ? 0 : Math.PI / 2
    ctx.save()
    ctx.translate(tx, 56)
    ctx.fillStyle = cylinder(ctx, 0, -8, 0, 8, '#e8eef0')
    ctx.beginPath()
    ctx.roundRect(-13, -7, 26, 14, 5)
    ctx.fill()
    ctx.rotate(ang)
    ctx.fillStyle = holding ? TEAL : '#4a90c8'
    ctx.shadowColor = holding ? TEAL : 'transparent'
    ctx.shadowBlur = holding ? 10 : 0
    ctx.beginPath()
    ctx.roundRect(-24, -3.5, 48, 7, 3.5)
    ctx.fill()
    ctx.restore()

    // Filet de liquide et gouttes
    if (holding) {
      const wob = Math.sin(now / 40) * 0.8
      const stream = ctx.createLinearGradient(tx - 3, 0, tx + 3, 0)
      stream.addColorStop(0, shade(colors[1], -0.3))
      stream.addColorStop(0.5, shade(colors[0], 0.4))
      stream.addColorStop(1, shade(colors[1], -0.3))
      ctx.fillStyle = stream
      ctx.beginPath()
      ctx.moveTo(tx - 2.5, 66)
      ctx.quadraticCurveTo(tx - 1.5 + wob, (66 + level) / 2, tx - 1.2, level)
      ctx.lineTo(tx + 1.2, level)
      ctx.quadraticCurveTo(tx + 1.5 + wob, (66 + level) / 2, tx + 2.5, 66)
      ctx.fill()
      if (Math.random() < 0.5) s.drops.push({ born: now, x: tx + (Math.random() - 0.5) * 6 })
    }
    s.drops = s.drops.filter((d) => now - d.born < 600)
    for (const d of s.drops) {
      const k = (now - d.born) / 600
      const y = 64 + k * k * (level - 64)
      ctx.fillStyle = colors[1]
      ctx.beginPath()
      ctx.ellipse(d.x, y, 2.2, 3.6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      ctx.fillRect(d.x - 1, y - 2, 1, 1.5)
    }

    // Éprouvette graduée : socle, paroi arrière, liquide, paroi avant
    softShadow(ctx, tx + 8, 350, 70, 9, 0.55)
    ctx.fillStyle = cylinder(ctx, tx - 56, 0, tx + 56, 0, '#9fb8c0')
    ctx.beginPath()
    ctx.moveTo(tx - 56, 352)
    ctx.lineTo(tx - 44, 338)
    ctx.lineTo(tx + 44, 338)
    ctx.lineTo(tx + 56, 352)
    ctx.closePath()
    ctx.fill()
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(tx - tubeW / 2, top, tubeW, tubeH, [4, 4, 16, 16])
    ctx.clip()
    const back = ctx.createLinearGradient(tx - tubeW / 2, 0, tx + tubeW / 2, 0)
    back.addColorStop(0, 'rgba(180, 230, 245, 0.16)')
    back.addColorStop(0.5, 'rgba(180, 230, 245, 0.04)')
    back.addColorStop(1, 'rgba(180, 230, 245, 0.14)')
    ctx.fillStyle = back
    ctx.fillRect(tx - tubeW / 2, top, tubeW, tubeH)
    // Zone visée, projetée dans le verre
    const zy = top + tubeH - (zone + p.width / 2) * tubeH
    const zg = ctx.createLinearGradient(0, zy, 0, zy + p.width * tubeH)
    zg.addColorStop(0, rgba(TEAL, inZone ? 0.42 : 0.22))
    zg.addColorStop(0.5, rgba(TEAL, inZone ? 0.18 : 0.08))
    zg.addColorStop(1, rgba(TEAL, inZone ? 0.42 : 0.22))
    ctx.fillStyle = zg
    ctx.fillRect(tx - tubeW / 2, zy, tubeW, p.width * tubeH)
    // Liquide : dégradé en volume, ménisque et ondulations
    const liquid = ctx.createLinearGradient(tx - tubeW / 2, 0, tx + tubeW / 2, 0)
    liquid.addColorStop(0, shade(colors[1], -0.35))
    liquid.addColorStop(0.3, colors[0])
    liquid.addColorStop(0.55, colors[1])
    liquid.addColorStop(1, shade(colors[1], -0.45))
    ctx.fillStyle = liquid
    ctx.globalAlpha = 0.92
    ctx.beginPath()
    ctx.moveTo(tx - tubeW / 2, top + tubeH)
    ctx.lineTo(tx - tubeW / 2, level - 5)
    for (let x = -tubeW / 2; x <= tubeW / 2; x += 3) {
      const men = ((x / (tubeW / 2)) ** 4) * -5
      ctx.lineTo(tx + x, level + men + Math.sin(x / 7 + now / 160) * (holding ? 2.4 : 0.8))
    }
    ctx.lineTo(tx + tubeW / 2, top + tubeH)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = 1
    // Surface éclairée
    ctx.strokeStyle = rgba('#ffffff', 0.45)
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.ellipse(tx, level, tubeW / 2 - 2, 3.5, 0, Math.PI, Math.PI * 2)
    ctx.stroke()
    // Bulles qui remontent quand on verse
    if (holding) {
      for (let i = 0; i < 6; i++) {
        const ph = ((now / 900 + i * 0.17) % 1)
        const by = level + 10 + (1 - ph) * Math.min(80, top + tubeH - level - 10)
        if (by > level + 3) {
          ctx.fillStyle = 'rgba(255,255,255,0.45)'
          ctx.beginPath()
          ctx.arc(tx - 10 + ((i * 17) % 22), by, 1.4 + (i % 3) * 0.6, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
    ctx.restore()
    // Reflets de la paroi avant
    const glare = ctx.createLinearGradient(tx - tubeW / 2, 0, tx + tubeW / 2, 0)
    glare.addColorStop(0, 'rgba(255,255,255,0.35)')
    glare.addColorStop(0.1, 'rgba(255,255,255,0.05)')
    glare.addColorStop(0.22, 'rgba(255,255,255,0.22)')
    glare.addColorStop(0.3, 'rgba(255,255,255,0)')
    glare.addColorStop(0.88, 'rgba(255,255,255,0)')
    glare.addColorStop(1, 'rgba(255,255,255,0.28)')
    ctx.fillStyle = glare
    ctx.beginPath()
    ctx.roundRect(tx - tubeW / 2, top, tubeW, tubeH, [4, 4, 16, 16])
    ctx.fill()
    ctx.strokeStyle = 'rgba(220, 245, 255, 0.55)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    // Lèvre et bec
    ctx.strokeStyle = 'rgba(230, 250, 255, 0.7)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(tx, top, tubeW / 2 + 2, 4, 0, 0, Math.PI * 2)
    ctx.stroke()
    // Graduations sérigraphiées
    for (let i = 1; i < 20; i++) {
      const y = top + (tubeH * i) / 20
      const major = i % 4 === 0
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
      ctx.lineWidth = major ? 1.4 : 1
      ctx.beginPath()
      ctx.moveTo(tx + tubeW / 2 - (major ? 22 : 11), y)
      ctx.lineTo(tx + tubeW / 2 - 3, y)
      ctx.stroke()
      if (major) label(ctx, String(100 - i * 5), tx + tubeW / 2 - 28, y, { size: 9, color: 'rgba(255,255,255,0.7)', align: 'right', weight: 600 })
    }
    // Crochets lumineux de la zone
    ctx.save()
    ctx.strokeStyle = inZone ? TEAL : rgba(TEAL, 0.6)
    ctx.shadowColor = TEAL
    ctx.shadowBlur = inZone ? 14 : 4
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    for (const side of [-1, 1]) {
      const x = tx + side * (tubeW / 2 + 12)
      ctx.beginPath()
      ctx.moveTo(x - side * 7, zy)
      ctx.lineTo(x, zy)
      ctx.lineTo(x, zy + p.width * tubeH)
      ctx.lineTo(x - side * 7, zy + p.width * tubeH)
      ctx.stroke()
    }
    ctx.restore()

    // Panneau de droite
    const pct = s.total ? Math.round((s.inside / s.total) * 100) : 0
    glass(ctx, 420, 92, 210, 206, 18)
    label(ctx, 'DANS LA ZONE', 525, 122, { size: 11, color: '#8fbab3', weight: 700, tracking: 1.5 })
    label(ctx, `${pct} %`, 525, 166, { size: 48, color: inZone ? TEAL : '#f0fffc', weight: 800, glow: inZone ? TEAL : null })
    ctx.fillStyle = inZone ? rgba(TEAL, 0.16) : 'rgba(255,255,255,0.06)'
    ctx.beginPath()
    ctx.roundRect(450, 204, 150, 28, 14)
    ctx.fill()
    label(ctx, holding ? 'Tu verses…' : 'Maintiens pour verser', 525, 218, { size: 13, color: holding ? TEAL : '#cfe6e2' })
    bar(ctx, 450, 258, 150, 6, Math.max(0, 1 - t / p.duration))
    if (t < 1000) label(ctx, 'Remplis jusqu’à la zone', 525, 280, { size: 12, color: AMBER, weight: 600 })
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

function drawStirrer(ctx, cx, cy, R) {
  // Agitateur magnétique vu de dessus
  softShadow(ctx, cx + 14, cy + 24, R + 58, R + 40, 0.55)
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 20
  ctx.shadowOffsetY = 10
  ctx.fillStyle = cylinder(ctx, cx - R - 40, 0, cx + R + 40, 0, '#59666d')
  ctx.beginPath()
  ctx.roundRect(cx - R - 40, cy - R - 34, (R + 40) * 2, (R + 34) * 2 + 10, 26)
  ctx.fill()
  ctx.restore()
  const plate = ctx.createLinearGradient(0, cy - R - 26, 0, cy + R + 26)
  plate.addColorStop(0, '#f3f6f6')
  plate.addColorStop(1, '#b9c3c6')
  ctx.fillStyle = plate
  ctx.beginPath()
  ctx.roundRect(cx - R - 30, cy - R - 26, (R + 30) * 2, (R + 26) * 2, 20)
  ctx.fill()
}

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
    labBackdrop(ctx)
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
    for (let start = 0; start + p.window <= Math.min(t, p.duration); start += p.window) {
      good += windowScore(p, full, start)
    }
    const totalWindows = Math.floor(p.duration / p.window)
    v.progress = good / totalWindows
    const dir = p.clockwise ? 1 : -1
    v.spin += dir * Math.max(0, v.ratio) * target * ((now - (v.lastT || now)) / 1000)
    v.lastT = now
    const turbo = clamp01(Math.abs(v.ratio))

    drawStirrer(ctx, cx, cy, R)
    // Ombre du bécher sur la plaque
    softShadow(ctx, cx + 10, cy + 14, R + 16, R + 16, 0.4)

    // Liquide vu de dessus
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, Math.PI * 2)
    ctx.clip()
    const base = ctx.createRadialGradient(cx, cy, 10, cx, cy, R)
    base.addColorStop(0, mixHex(colors[0], colors[1], 0.3 + v.progress * 0.4))
    base.addColorStop(1, shade(mixHex(colors[1], colors[0], v.progress * 0.5), -0.25))
    ctx.fillStyle = base
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
    // Traînées non mélangées (spirales douces qui s'effacent avec le progrès)
    const streak = Math.max(0, 0.8 - v.progress * 0.8)
    ctx.lineCap = 'round'
    for (let arm = 0; arm < 6; arm++) {
      const col = arm % 2 ? colors[0] : '#ffffff'
      for (const [w, a] of [[16, 0.12], [8, 0.22], [3, 0.35]]) {
        ctx.strokeStyle = rgba(col, a * streak)
        ctx.lineWidth = w
        ctx.beginPath()
        for (let s2 = 0; s2 <= 1; s2 += 0.03) {
          const a2 = v.spin + arm * (Math.PI / 3) + s2 * (3.2 + turbo * 1.5) * dir
          const r = 12 + s2 * (R - 18)
          const x = cx + Math.cos(a2) * r
          const y = cy + Math.sin(a2) * r
          if (s2 === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
    }
    // Creux du vortex
    const vort = ctx.createRadialGradient(cx, cy, 0, cx, cy, 40 + turbo * 30)
    vort.addColorStop(0, `rgba(0,0,0,${0.12 + turbo * 0.25})`)
    vort.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = vort
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
    // Barreau aimanté qui tourne au fond
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(v.spin * 1.5)
    ctx.globalAlpha = 0.55
    ctx.fillStyle = '#f4f4f4'
    ctx.beginPath()
    ctx.roundRect(-22, -5, 44, 10, 5)
    ctx.fill()
    ctx.restore()
    // Reflets de la lumière sur la surface (caustiques)
    ctx.globalCompositeOperation = 'screen'
    for (let i = 0; i < 3; i++) {
      const a = v.spin * 0.4 + i * 2.1
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(cx, cy, 40 + i * 32, a, a + 0.9)
      ctx.stroke()
    }
    const shine = ctx.createRadialGradient(cx - 62, cy - 72, 4, cx - 62, cy - 72, 100)
    shine.addColorStop(0, 'rgba(255,255,255,0.45)')
    shine.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = shine
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
    ctx.globalCompositeOperation = 'source-over'
    // Ombre intérieure de la paroi
    const wall = ctx.createRadialGradient(cx, cy, R * 0.82, cx, cy, R)
    wall.addColorStop(0, 'rgba(0,0,0,0)')
    wall.addColorStop(1, 'rgba(0,0,0,0.35)')
    ctx.fillStyle = wall
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
    ctx.restore()
    // Rebord en verre épais
    const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R)
    rim.addColorStop(0, 'rgba(255,255,255,0.95)')
    rim.addColorStop(0.35, 'rgba(200,235,245,0.35)')
    rim.addColorStop(0.65, 'rgba(200,235,245,0.25)')
    rim.addColorStop(1, 'rgba(255,255,255,0.7)')
    ctx.strokeStyle = rim
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.arc(cx, cy, R + 3, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(cx, cy, R + 7, 0, Math.PI * 2)
    ctx.stroke()
    // Bec verseur
    ctx.fillStyle = 'rgba(230,248,255,0.7)'
    ctx.beginPath()
    ctx.arc(cx - R * 0.72, cy - R * 0.72, 9, 0, Math.PI * 2)
    ctx.fill()

    // Flèche animée du sens de rotation
    const a0 = -Math.PI * 0.85
    const a1 = -Math.PI * 0.15
    ctx.save()
    ctx.strokeStyle = rgba(TEAL, 0.85)
    ctx.shadowColor = TEAL
    ctx.shadowBlur = 8
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.setLineDash([2, 10])
    ctx.lineDashOffset = (-dir * now) / 30
    ctx.beginPath()
    ctx.arc(cx, cy, R + 24, a0, a1)
    ctx.stroke()
    ctx.setLineDash([])
    const tipA = dir > 0 ? a1 : a0
    ctx.translate(cx + Math.cos(tipA) * (R + 24), cy + Math.sin(tipA) * (R + 24))
    ctx.rotate(tipA + (dir > 0 ? Math.PI / 2 : -Math.PI / 2))
    ctx.fillStyle = TEAL
    ctx.beginPath()
    ctx.moveTo(0, -10)
    ctx.lineTo(8, 6)
    ctx.lineTo(0, 2)
    ctx.lineTo(-8, 6)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Baguette en verre (vers le pointeur)
    if (pointer.current) {
      const dx = pointer.current.x - cx
      const dy = pointer.current.y - cy
      const d = Math.min(R - 16, Math.hypot(dx, dy))
      const a = Math.atan2(dy, dx)
      const px = cx + Math.cos(a) * d
      const py = cy + Math.sin(a) * d
      // Ondes autour de la baguette
      for (let i = 0; i < 2; i++) {
        const k = ((now / 700 + i * 0.5) % 1)
        ctx.strokeStyle = `rgba(255,255,255,${0.35 * (1 - k)})`
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.arc(px, py, 6 + k * 22, 0, Math.PI * 2)
        ctx.stroke()
      }
      // Ombre de la baguette
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'
      ctx.lineWidth = 10
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(px + 52, py - 50)
      ctx.lineTo(px + 6, py + 4)
      ctx.stroke()
      // Tige
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(Math.atan2(-90, 36))
      const rod = ctx.createLinearGradient(0, -6, 0, 6)
      rod.addColorStop(0, 'rgba(255,255,255,0.9)')
      rod.addColorStop(0.35, 'rgba(210,240,250,0.35)')
      rod.addColorStop(0.7, 'rgba(160,210,225,0.45)')
      rod.addColorStop(1, 'rgba(255,255,255,0.8)')
      ctx.fillStyle = rod
      ctx.beginPath()
      ctx.roundRect(0, -5.5, 130, 11, 5.5)
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.beginPath()
      ctx.arc(px, py, 5.5, 0, Math.PI * 2)
      ctx.fill()
    } else {
      glass(ctx, cx - 120, cy - 18, 240, 36, 18)
      label(ctx, 'Pose la souris dans le bécher', cx, cy, { size: 14, color: '#eafffb' })
    }

    // Panneau de droite : rythme et homogénéité
    glass(ctx, 478, 32, 222, 336, 20)
    label(ctx, p.clockwise ? '↻  SENS HORAIRE' : '↺  SENS ANTIHORAIRE', 589, 60, { size: 11, color: '#8fbab3', weight: 700, tracking: 1.2 })
    // Cadran du rythme
    const gx = 589
    const gy = 150
    const gr = 64
    ctx.lineCap = 'round'
    ctx.lineWidth = 9
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'
    ctx.beginPath()
    ctx.arc(gx, gy, gr, Math.PI, 0)
    ctx.stroke()
    const ang = (r) => Math.PI + (Math.max(0, Math.min(2, r)) / 2) * Math.PI
    ctx.save()
    ctx.strokeStyle = rgba(TEAL, 0.55)
    ctx.shadowColor = TEAL
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.arc(gx, gy, gr, ang(0.65), ang(1.4))
    ctx.stroke()
    ctx.restore()
    const ok = v.ratio >= 0.65 && v.ratio <= 1.4
    const nCol = ok ? TEAL : v.ratio < 0 ? RED : AMBER
    const na = ang(v.ratio)
    ctx.save()
    ctx.strokeStyle = nCol
    ctx.shadowColor = nCol
    ctx.shadowBlur = 10
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(gx, gy)
    ctx.lineTo(gx + Math.cos(na) * (gr - 4), gy + Math.sin(na) * (gr - 4))
    ctx.stroke()
    ctx.fillStyle = '#eafffb'
    ctx.beginPath()
    ctx.arc(gx, gy, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    label(ctx, v.ratio < -0.2 ? 'Mauvais sens !' : v.ratio < 0.65 ? 'Plus vite' : v.ratio > 1.4 ? 'Moins vite' : 'Parfait', gx, 178, {
      size: 17,
      color: nCol,
      weight: 800,
    })
    // Homogénéité
    ring(ctx, gx, 262, 40, v.progress, TEAL, 6)
    label(ctx, `${Math.round(v.progress * 100)}%`, gx, 262, { size: 20, color: '#f0fffc', weight: 800 })
    label(ctx, 'HOMOGÉNÉITÉ', gx, 318, { size: 10, color: '#8fbab3', weight: 700, tracking: 1.5 })
    bar(ctx, 510, 342, 158, 5, Math.max(0, 1 - t / p.duration))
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
      <div className="pn-lab-window" style={{ '--lab-a': colors[0], '--lab-b': colors[1] }}>
        <header className="pn-lab-head">
          <div className="pn-lab-title">
            <i className="pn-lab-vial" aria-hidden="true" />
            <div>
              <small>Laboratoire · préparation</small>
              <h2>{med.name}</h2>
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
          {stage === 'play' && <Phase key={phase.id} p={params[phase.id]} colors={colors} onDone={phaseDone} />}

          {stage === 'intro' && (
            <div className="pn-lab-card">
              <span className="pn-lab-glyph" aria-hidden="true">{phase.icon}</span>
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
              <div className="pn-lab-dial" style={{ '--v': local[step] }}>
                <b>{local[step]}</b>
                <span>/ 100</span>
              </div>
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
              <span className="pn-lab-spinner" aria-hidden="true" />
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
