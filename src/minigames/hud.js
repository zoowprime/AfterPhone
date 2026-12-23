import { useState } from 'react'

/* =========================================
   INTERFACE 2D DES MINI-JEUX (par-dessus la scène 3D)
   Repère : rig.W × rig.H, dessiné par Stage.jsx.
   ========================================= */

export const TEAL = '#3fe0c5'
export const RED = '#ff6b7a'
export const AMBER = '#ffc56b'
export const LIME = '#7ee36b'

export const clamp01 = (v) => Math.max(0, Math.min(1, v))

// Largeur du repère : resserrée sur téléphone pour garder des textes lisibles
export function useHudWidth(wide = 960, narrow = 440) {
  const [w] = useState(() => (window.innerWidth < 640 ? narrow : wide))
  return w
}

export function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

export function glass(ctx, x, y, w, h, r = 14, { tint = '#0b1216', alpha = 0.6, line = 'rgba(255,255,255,0.14)' } = {}) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.4)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  ctx.fillStyle = rgba(tint, alpha)
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = line
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r)
  ctx.stroke()
}

export function label(ctx, str, x, y, { size = 15, color = '#f4fbfa', align = 'center', weight = 600, alpha = 1, glow = null, tracking = 0 } = {}) {
  ctx.save()
  ctx.globalAlpha = Math.max(0, alpha)
  ctx.fillStyle = color
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  if (tracking && 'letterSpacing' in ctx) ctx.letterSpacing = `${tracking}px`
  ctx.shadowColor = glow || 'rgba(0,0,0,0.6)'
  ctx.shadowBlur = glow ? 14 : 5
  ctx.fillText(str, x, y)
  ctx.restore()
}

// Consigne dans une pastille, centrée sur (x, y)
export function pill(ctx, str, x, y, { size = 15, color = '#f4fbfa', tint, alpha, max = 1e9 } = {}) {
  ctx.save()
  ctx.font = `650 ${size}px Inter, system-ui, sans-serif`
  let w = ctx.measureText(str).width + size * 2
  if (w > max) {
    size *= max / w
    w = max
  }
  ctx.restore()
  const h = size * 2.1
  glass(ctx, x - w / 2, y - h / 2, w, h, h / 2, { tint, alpha })
  label(ctx, str, x, y + 0.5, { size, color, weight: 650 })
}

// Anneau de progression (0 à 1)
export function ring(ctx, x, y, r, pct, color = TEAL, width = 4, track = 'rgba(255,255,255,0.16)') {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = width
  ctx.strokeStyle = track
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.stroke()
  if (pct > 0) {
    ctx.shadowColor = color
    ctx.shadowBlur = 10
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + clamp01(pct) * Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

export function bar(ctx, x, y, w, h, pct, color = TEAL) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fill()
  if (pct <= 0) return
  ctx.save()
  ctx.shadowColor = color
  ctx.shadowBlur = 8
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, Math.max(h, w * clamp01(pct)), h, h / 2)
  ctx.fill()
  ctx.restore()
}

// Temps restant, tout en bas de l'image
export function timeBar(ctx, rig, left, color = '#ffe2a8') {
  bar(ctx, 24, rig.H - 18, rig.W - 48, 5, left, color)
}

// Textes qui montent puis s'effacent : list = [{ text, color, x, y, born }]
export function popTexts(ctx, list, now, life = 900, size = 25) {
  while (list.length && now - list[0].born > life) list.shift()
  for (const f of list) {
    const k = clamp01((now - f.born) / life)
    const q = Math.min(1, (now - f.born) / 180) - 1
    const s = 1 + 2.4 * q ** 3 + 1.4 * q * q
    ctx.save()
    ctx.translate(f.x, f.y - (1 - (1 - k) ** 3) * 36)
    ctx.scale(0.6 + 0.4 * s, 0.6 + 0.4 * s)
    label(ctx, f.text, 0, 0, { size, color: f.color, weight: 800, alpha: 1 - k * k, glow: f.color })
    ctx.restore()
  }
}

// Lueur colorée sur les bords (faute)
export function edgeFlash(ctx, rig, color, alpha) {
  if (alpha <= 0) return
  const { W, H } = rig
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.55)
  g.addColorStop(0, rgba(color, 0))
  g.addColorStop(1, rgba(color, alpha))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

// Flèche courbe posée à plat autour du récipient
export function turnArrow(ctx, rig, { radius, height, clockwise, now, color = TEAL }) {
  const at = (a) => rig.project(rig.camera.position.clone().set(Math.cos(a) * radius, height, Math.sin(a) * radius))
  const dir = clockwise ? 1 : -1
  const from = now / 900
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.shadowColor = color
  ctx.shadowBlur = 10
  for (const k of [0, Math.PI]) {
    ctx.globalAlpha = 0.85
    ctx.beginPath()
    for (let i = 0; i <= 20; i++) {
      const q = at(dir * (from + k + (i / 20) * 1.2))
      if (i) ctx.lineTo(q.x, q.y)
      else ctx.moveTo(q.x, q.y)
    }
    ctx.stroke()
    const a = at(dir * (from + k + 1.14))
    const b = at(dir * (from + k + 1.34))
    ctx.translate(b.x, b.y)
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x))
    ctx.beginPath()
    ctx.moveTo(6, 0)
    ctx.lineTo(-8, -8)
    ctx.lineTo(-8, 8)
    ctx.fill()
    ctx.rotate(-Math.atan2(b.y - a.y, b.x - a.x))
    ctx.translate(-b.x, -b.y)
  }
  ctx.restore()
}
