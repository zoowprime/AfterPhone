import { H, W } from './canvasKit'

/* =========================================
   Rendu « réaliste » des mini-jeux de l'hôpital (canvas 720 × 400)
   Décors peints une fois dans un canvas caché (mis en cache), lumière,
   ombres douces, grain, vignettage et éléments d'interface en verre.
   Purement visuel : aucune règle de jeu ici.
   ========================================= */

export const clamp01 = (v) => Math.max(0, Math.min(1, v))
export const ease = (t) => 1 - (1 - clamp01(t)) ** 3
export const easeBack = (t) => {
  const c = 1.70158
  const x = clamp01(t) - 1
  return 1 + (c + 1) * x ** 3 + c * x ** 2
}

// Pseudo-aléatoire stable (mêmes décors à chaque image)
export function rng(seed = 1) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export function rgba(hex, a) {
  const [r, g, b] = hexRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${a})`
}
// Éclaircir (amt > 0) ou assombrir (amt < 0) une couleur
export function shade(hex, amt) {
  const [r, g, b] = hexRgb(hex)
  const f = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))
  return `rgb(${f(r)}, ${f(g)}, ${f(b)})`
}
export function mixHex(a, b, t) {
  const pa = hexRgb(a)
  const pb = hexRgb(b)
  const c = (i) => Math.round(pa[i] * (1 - t) + pb[i] * t)
  return `rgb(${c(0)}, ${c(1)}, ${c(2)})`
}

/* ---------- Canvas cachés ---------- */

const cache = new Map()
// Peint une seule fois un calque 720 × 400 (en 2×) et le garde
export function layer(key, paint, scale = 2) {
  let c = cache.get(key)
  if (!c) {
    c = document.createElement('canvas')
    c.width = W * scale
    c.height = H * scale
    const g = c.getContext('2d')
    g.scale(scale, scale)
    paint(g)
    cache.set(key, c)
  }
  return c
}
export function drawLayer(ctx, key, paint) {
  ctx.drawImage(layer(key, paint), 0, 0, W, H)
}

let grainTile = null
function grainPattern(ctx) {
  if (!grainTile) {
    grainTile = document.createElement('canvas')
    grainTile.width = grainTile.height = 128
    const g = grainTile.getContext('2d')
    const img = g.createImageData(128, 128)
    const r = rng(7)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.round(r() * 255)
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    g.putImageData(img, 0, 0)
  }
  return ctx.createPattern(grainTile, 'repeat')
}

// Grain de pellicule / texture de surface
export function grain(ctx, alpha = 0.05, x = 0, y = 0, w = W, h = H, mode = 'overlay') {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.globalCompositeOperation = mode
  ctx.fillStyle = grainPattern(ctx)
  ctx.fillRect(x, y, w, h)
  ctx.restore()
}

export function vignette(ctx, strength = 0.6, cx = W / 2, cy = H / 2) {
  const g = ctx.createRadialGradient(cx, cy, H * 0.35, cx, cy, W * 0.72)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, `rgba(0,0,0,${strength})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

// Halo de lumière additif
export function light(ctx, x, y, r, color = '#ffffff', alpha = 0.3, mode = 'screen') {
  ctx.save()
  ctx.globalCompositeOperation = mode
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, rgba(color, alpha))
  g.addColorStop(1, rgba(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.restore()
}

// Ombre portée douce (ellipse floue)
export function softShadow(ctx, x, y, rx, ry, alpha = 0.45) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
  g.addColorStop(0, `rgba(0,0,0,${alpha})`)
  g.addColorStop(0.55, `rgba(0,0,0,${alpha * 0.45})`)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

// Dégradé « cylindre » (reflets d'un tube, d'un manche, d'un vaisseau…)
export function cylinder(ctx, x0, y0, x1, y1, base, { hi = 0.55, lo = -0.55 } = {}) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, shade(base, lo))
  g.addColorStop(0.28, shade(base, hi * 0.35))
  g.addColorStop(0.4, shade(base, hi))
  g.addColorStop(0.55, base)
  g.addColorStop(1, shade(base, lo * 1.1))
  return g
}

// Dessine un élément qui s'estompe sur les bords (vaisseau qui plonge sous les tissus)
const fades = new Map()
export function faded(ctx, key, cx, cy, size, draw) {
  let c = fades.get(key)
  if (!c) {
    c = document.createElement('canvas')
    c.width = c.height = size * 2
    fades.set(key, c)
  }
  const g = c.getContext('2d')
  g.setTransform(2, 0, 0, 2, 0, 0)
  g.clearRect(0, 0, size, size)
  g.save()
  g.translate(size / 2 - cx, size / 2 - cy)
  draw(g)
  g.restore()
  g.globalCompositeOperation = 'destination-in'
  const m = g.createRadialGradient(size / 2, size / 2, size * 0.22, size / 2, size / 2, size / 2)
  m.addColorStop(0, '#000')
  m.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = m
  g.fillRect(0, 0, size, size)
  g.globalCompositeOperation = 'source-over'
  ctx.drawImage(c, cx - size / 2, cy - size / 2, size, size)
}

/* ---------- Interface en verre ---------- */

export function glass(ctx, x, y, w, h, r = 14, { tint = '#0c1c22', alpha = 0.62, line = 'rgba(255,255,255,0.14)' } = {}) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  ctx.fillStyle = rgba(tint, alpha)
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
  ctx.restore()
  const sheen = ctx.createLinearGradient(0, y, 0, y + h)
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)')
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.02)')
  sheen.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = sheen
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
  ctx.strokeStyle = line
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r)
  ctx.stroke()
}

export function label(ctx, str, x, y, { size = 14, color = '#eafffb', align = 'center', weight = 600, alpha = 1, glow = null, font = 'Inter, system-ui, sans-serif', tracking = 0 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.font = `${weight} ${size}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  if (tracking && 'letterSpacing' in ctx) ctx.letterSpacing = `${tracking}px`
  if (glow) {
    ctx.shadowColor = glow
    ctx.shadowBlur = 14
  }
  ctx.fillText(str, x, y)
  ctx.restore()
}

// Anneau de progression (0 → 1) avec lueur
export function ring(ctx, x, y, r, pct, color = '#3fe0c5', width = 4, track = 'rgba(255,255,255,0.12)') {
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

// Barre fine arrondie (temps restant, jauges)
export function bar(ctx, x, y, w, h, pct, color = '#3fe0c5') {
  ctx.fillStyle = 'rgba(255,255,255,0.10)'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fill()
  if (pct <= 0) return
  ctx.save()
  ctx.shadowColor = color
  ctx.shadowBlur = 8
  const g = ctx.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, shade(color, -0.2))
  g.addColorStop(1, shade(color, 0.25))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.roundRect(x, y, Math.max(h, w * clamp01(pct)), h, h / 2)
  ctx.fill()
  ctx.restore()
}

// Texte qui « saute » à l'apparition puis s'efface en montant
export function popText(ctx, str, x, y, age, life, color) {
  const k = clamp01(age / life)
  const s = 0.6 + easeBack(Math.min(1, age / 180)) * 0.4
  ctx.save()
  ctx.translate(x, y - ease(k) * 34)
  ctx.scale(s, s)
  label(ctx, str, 0, 0, { size: 26, color, weight: 800, alpha: 1 - k * k, glow: color })
  ctx.restore()
}

// Lueur colorée sur les bords (faute, réussite)
export function edgeFlash(ctx, color, alpha) {
  if (alpha <= 0) return
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7)
  g.addColorStop(0, rgba(color, 0))
  g.addColorStop(1, rgba(color, alpha))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

/* ---------- Décor : paillasse du laboratoire ---------- */

export const BENCH_Y = 318

function paintLab(g) {
  // Mur carrelé, éclairé d'en haut
  const wall = g.createLinearGradient(0, 0, 0, BENCH_Y)
  wall.addColorStop(0, '#0d1a20')
  wall.addColorStop(1, '#16282f')
  g.fillStyle = wall
  g.fillRect(0, 0, W, BENCH_Y)
  g.strokeStyle = 'rgba(255,255,255,0.035)'
  g.lineWidth = 1
  for (let y = 22; y < BENCH_Y; y += 34) {
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(W, y)
    g.stroke()
    for (let x = ((y / 34) % 2) * 34; x < W; x += 68) {
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x, y + 34)
      g.stroke()
    }
  }
  // Étagère floue avec flacons (profondeur de champ)
  const r = rng(11)
  g.save()
  if ('filter' in g) g.filter = 'blur(5px)'
  g.fillStyle = 'rgba(160, 190, 200, 0.10)'
  g.fillRect(0, 118, W, 6)
  const tints = ['#7fd6c7', '#d9a86c', '#9b6fd6', '#7cc8ee', '#e24f7d', '#e9f7c9']
  for (let x = 14; x < W; x += 30 + r() * 30) {
    const h = 30 + r() * 40
    const w = 14 + r() * 16
    const c = tints[Math.floor(r() * tints.length)]
    g.fillStyle = rgba(c, 0.16 + r() * 0.12)
    g.beginPath()
    g.roundRect(x, 118 - h, w, h, [4, 4, 2, 2])
    g.fill()
    g.fillStyle = 'rgba(255,255,255,0.08)'
    g.fillRect(x + w * 0.2, 118 - h + 4, 3, h - 8)
  }
  g.restore()
  // Bokeh
  for (let i = 0; i < 14; i++) {
    const x = r() * W
    const y = 20 + r() * 140
    const rad = 8 + r() * 22
    const b = g.createRadialGradient(x, y, 0, x, y, rad)
    b.addColorStop(0, 'rgba(160, 255, 235, 0.07)')
    b.addColorStop(0.7, 'rgba(160, 255, 235, 0.04)')
    b.addColorStop(1, 'rgba(160, 255, 235, 0)')
    g.fillStyle = b
    g.beginPath()
    g.arc(x, y, rad, 0, Math.PI * 2)
    g.fill()
  }
  // Plan de travail en inox brossé
  const top = g.createLinearGradient(0, BENCH_Y, 0, H)
  top.addColorStop(0, '#5d6b72')
  top.addColorStop(0.08, '#3a464c')
  top.addColorStop(0.75, '#232c31')
  top.addColorStop(1, '#151b1e')
  g.fillStyle = top
  g.fillRect(0, BENCH_Y, W, H - BENCH_Y)
  for (let i = 0; i < 260; i++) {
    const y = BENCH_Y + 3 + r() * (H - BENCH_Y)
    g.strokeStyle = `rgba(255,255,255,${0.015 + r() * 0.035})`
    g.beginPath()
    const x = r() * W
    g.moveTo(x, y)
    g.lineTo(x + 40 + r() * 200, y)
    g.stroke()
  }
  // Arête avant éclairée
  g.fillStyle = 'rgba(220, 245, 255, 0.35)'
  g.fillRect(0, BENCH_Y, W, 1.5)
  // Reflet diffus du plafonnier sur l'inox
  const refl = g.createRadialGradient(W / 2, BENCH_Y + 20, 0, W / 2, BENCH_Y + 20, 320)
  refl.addColorStop(0, 'rgba(200, 255, 245, 0.10)')
  refl.addColorStop(1, 'rgba(200, 255, 245, 0)')
  g.fillStyle = refl
  g.fillRect(0, BENCH_Y, W, H - BENCH_Y)
  // Lumière zénithale
  light(g, W / 2, -40, 420, '#bff7ee', 0.16)
  grain(g, 0.06)
}

export function labBackdrop(ctx) {
  drawLayer(ctx, 'lab', paintLab)
}

/* ---------- Décor : champ opératoire ---------- */

export const SKIN = { x: 128, y: 66, w: 464, h: 268 }

function skinPath(g, inset = 0) {
  const { x, y, w, h } = SKIN
  g.beginPath()
  g.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, 34 - inset * 0.5)
}

function paintDrape(g) {
  // Drap stérile bleu-vert, tissé
  const base = g.createLinearGradient(0, 0, W, H)
  base.addColorStop(0, '#16566a')
  base.addColorStop(1, '#0d3a4a')
  g.fillStyle = base
  g.fillRect(0, 0, W, H)
  const r = rng(5)
  // Plis du tissu
  for (let i = 0; i < 16; i++) {
    const x = r() * W
    const y = r() * H
    const len = 120 + r() * 260
    const a = (r() - 0.5) * 0.6 + (r() < 0.5 ? 0 : Math.PI / 2)
    g.save()
    g.translate(x, y)
    g.rotate(a)
    const f = g.createLinearGradient(0, -10, 0, 10)
    f.addColorStop(0, 'rgba(0,0,0,0)')
    f.addColorStop(0.45, 'rgba(0,0,0,0.18)')
    f.addColorStop(0.55, 'rgba(160,230,255,0.07)')
    f.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = f
    g.fillRect(-len / 2, -10, len, 20)
    g.restore()
  }
  // Trame
  g.strokeStyle = 'rgba(255,255,255,0.025)'
  g.lineWidth = 1
  for (let y = 0; y < H; y += 3) {
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(W, y)
    g.stroke()
  }
  grain(g, 0.1)
}

function paintSkin(g, { open = false } = {}) {
  paintDrape(g)
  // Ombre du drap sur la peau
  g.save()
  skinPath(g, -2)
  g.fillStyle = 'rgba(0,0,0,0.5)'
  g.shadowColor = 'rgba(0,0,0,0.55)'
  g.shadowBlur = 16
  g.fill()
  g.restore()
  g.save()
  skinPath(g)
  g.clip()
  const s = g.createRadialGradient(360, 190, 30, 360, 200, 300)
  s.addColorStop(0, '#f1c3a1')
  s.addColorStop(0.6, '#dba07c')
  s.addColorStop(1, '#b97a5a')
  g.fillStyle = s
  g.fillRect(SKIN.x, SKIN.y, SKIN.w, SKIN.h)
  // Antiseptique iodé : taches irrégulières
  const r = rng(21)
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = 'rgba(214, 150, 80, 0.16)'
  g.fillRect(SKIN.x, SKIN.y, SKIN.w, SKIN.h)
  for (let i = 0; i < 26; i++) {
    const x = SKIN.x + 30 + r() * (SKIN.w - 60)
    const y = SKIN.y + 24 + r() * (SKIN.h - 48)
    const rad = 40 + r() * 70
    const b = g.createRadialGradient(x, y, 0, x, y, rad)
    b.addColorStop(0, 'rgba(196, 112, 48, 0.1)')
    b.addColorStop(1, 'rgba(196, 112, 48, 0)')
    g.fillStyle = b
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  g.globalCompositeOperation = 'source-over'
  // Pores et micro-relief
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(120, 60, 40, ${0.05 + r() * 0.08})`
    g.beginPath()
    g.arc(SKIN.x + r() * SKIN.w, SKIN.y + r() * SKIN.h, 0.6 + r() * 0.9, 0, Math.PI * 2)
    g.fill()
  }
  grain(g, 0.12, SKIN.x, SKIN.y, SKIN.w, SKIN.h, 'soft-light')
  // Ombre intérieure des bords (le drap recouvre la peau)
  g.strokeStyle = 'rgba(40, 10, 5, 0.35)'
  g.lineWidth = 16
  g.filter = 'blur(8px)'
  skinPath(g, -4)
  g.stroke()
  g.filter = 'none'
  g.restore()
  // Bord du drap (ourlet)
  g.strokeStyle = 'rgba(170, 230, 255, 0.18)'
  g.lineWidth = 1.5
  skinPath(g, -3)
  g.stroke()
  if (!open) {
    light(g, 360, 180, 300, '#fff6e8', 0.22)
    vignette(g, 0.55)
  }
}

export function skinBackdrop(ctx) {
  drawLayer(ctx, 'skin', (g) => paintSkin(g))
}

// Champ ouvert : écarteurs, graisse, muscle humide
export const CAVITY = { x: 360, y: 205, rx: 214, ry: 136 }

function paintCavity(g) {
  paintSkin(g, { open: true })
  const { x, y, rx, ry } = CAVITY
  // Lèvres de la plaie (peau → graisse jaune → muscle)
  g.save()
  g.shadowColor = 'rgba(0,0,0,0.5)'
  g.shadowBlur = 14
  g.fillStyle = '#e8b48f'
  g.beginPath()
  g.ellipse(x, y, rx + 10, ry + 10, 0, 0, Math.PI * 2)
  g.fill()
  g.restore()
  const fat = g.createRadialGradient(x, y, ry * 0.7, x, y, rx + 4)
  fat.addColorStop(0, '#f3d48a')
  fat.addColorStop(1, '#d9a95a')
  g.fillStyle = fat
  g.beginPath()
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  g.fill()
  // Lobules de graisse
  const r = rng(33)
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2
    const k = 0.9 + r() * 0.1
    g.fillStyle = `rgba(255, 236, 170, ${0.25 + r() * 0.3})`
    g.beginPath()
    g.arc(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, 3 + r() * 5, 0, Math.PI * 2)
    g.fill()
  }
  // Muscle et tissus profonds
  g.save()
  g.beginPath()
  g.ellipse(x, y, rx - 18, ry - 16, 0, 0, Math.PI * 2)
  g.clip()
  const deep = g.createRadialGradient(x, y - 10, 10, x, y, rx)
  deep.addColorStop(0, '#a8303a')
  deep.addColorStop(0.55, '#741822')
  deep.addColorStop(1, '#3d0a10')
  g.fillStyle = deep
  g.fillRect(x - rx, y - ry, rx * 2, ry * 2)
  // Fibres musculaires
  for (let i = 0; i < 160; i++) {
    const sx = x - rx + r() * rx * 2
    const sy = y - ry + r() * ry * 2
    g.strokeStyle = `rgba(${r() < 0.5 ? '255, 140, 150' : '60, 5, 12'}, ${0.08 + r() * 0.1})`
    g.lineWidth = 1 + r() * 2
    g.beginPath()
    g.moveTo(sx, sy)
    g.quadraticCurveTo(sx + 30, sy + (r() - 0.5) * 18, sx + 60 + r() * 30, sy + (r() - 0.5) * 12)
    g.stroke()
  }
  // Petits vaisseaux
  for (let i = 0; i < 10; i++) {
    g.strokeStyle = 'rgba(110, 10, 30, 0.55)'
    g.lineWidth = 1.2
    let px = x - rx + r() * rx * 2
    let py = y - ry + r() * ry * 2
    g.beginPath()
    g.moveTo(px, py)
    for (let k = 0; k < 5; k++) {
      px += (r() - 0.3) * 26
      py += (r() - 0.5) * 20
      g.lineTo(px, py)
    }
    g.stroke()
  }
  grain(g, 0.18, x - rx, y - ry, rx * 2, ry * 2, 'soft-light')
  // Profondeur : ombre portée des berges
  const edge = g.createRadialGradient(x, y + 18, ry * 0.4, x, y, rx)
  edge.addColorStop(0, 'rgba(0,0,0,0)')
  edge.addColorStop(0.8, 'rgba(20,0,4,0.25)')
  edge.addColorStop(1, 'rgba(20,0,4,0.7)')
  g.fillStyle = edge
  g.fillRect(x - rx, y - ry, rx * 2, ry * 2)
  // Reflets humides
  for (let i = 0; i < 22; i++) {
    const hx = x - rx * 0.7 + r() * rx * 1.4
    const hy = y - ry * 0.7 + r() * ry * 1.2
    g.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.2})`
    g.beginPath()
    g.ellipse(hx, hy, 3 + r() * 9, 1 + r() * 2.2, -0.3 + r() * 0.6, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
  // Écarteurs en acier : la lame courbe tient la berge, le manche part vers l'extérieur
  const ret = [
    [x - rx + 4, y, 0],
    [x + rx - 4, y, Math.PI],
    [x, y - ry + 4, Math.PI / 2],
    [x, y + ry - 4, -Math.PI / 2],
  ]
  for (const [ex, ey, a] of ret) {
    g.save()
    g.translate(ex, ey)
    g.rotate(a)
    g.shadowColor = 'rgba(0,0,0,0.6)'
    g.shadowBlur = 12
    g.shadowOffsetX = 4
    g.shadowOffsetY = 6
    // Manche
    g.fillStyle = cylinder(g, 0, -7, 0, 7, '#9eabb2', { hi: 0.7, lo: -0.5 })
    g.beginPath()
    g.roundRect(-150, -6, 150, 12, 3)
    g.fill()
    // Lame recourbée
    const blade = g.createLinearGradient(-6, 0, 14, 0)
    blade.addColorStop(0, '#6f7c83')
    blade.addColorStop(0.5, '#eef3f5')
    blade.addColorStop(1, '#8796a0')
    g.fillStyle = blade
    g.beginPath()
    g.moveTo(-6, -30)
    g.quadraticCurveTo(10, -30, 14, -22)
    g.lineTo(14, 22)
    g.quadraticCurveTo(10, 30, -6, 30)
    g.closePath()
    g.fill()
    g.shadowColor = 'transparent'
    g.fillStyle = 'rgba(255,255,255,0.55)'
    g.fillRect(-140, -3.5, 130, 1.2)
    g.fillRect(4, -24, 1.4, 48)
    g.restore()
  }
  light(g, 360, 190, 300, '#fff6e8', 0.2)
  vignette(g, 0.6)
}

export function cavityBackdrop(ctx) {
  drawLayer(ctx, 'cavity', paintCavity)
}

export function surgicalLight(ctx) {
  light(ctx, 360, 180, 300, '#fff6e8', 0.22)
  vignette(ctx, 0.55)
}
