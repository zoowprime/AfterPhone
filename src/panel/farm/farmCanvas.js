import { useEffect, useRef } from 'react'

/* =========================================
   FERME — outils de dessin des mini-jeux (canvas 960 × 540, net sur écran Retina)
   - useFarmCanvas : boucle d'animation dans un repère fixe 960 × 540.
   - paintBackdrop : la cour de la ferme en fin d'après-midi (ciel, collines,
     grange, silo, clôture, terre battue), peinte UNE fois dans un canvas caché.
   - Petits outils : ombres douces, particules, couleurs, pastilles de texte.
   ========================================= */

export const W = 960
export const H = 540

export function useFarmCanvas(draw) {
  const ref = useRef(null)
  const drawRef = useRef(draw)
  drawRef.current = draw
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let raf = 0
    let last = performance.now()
    const frame = (now) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cssW = canvas.clientWidth || W
      if (canvas.width !== Math.round(cssW * dpr)) {
        canvas.width = Math.round(cssW * dpr)
        canvas.height = Math.round((cssW * H * dpr) / W)
      }
      const k = canvas.width / W
      ctx.setTransform(k, 0, 0, k, 0, 0)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      drawRef.current(ctx, now, dt)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
  return ref
}

export function toCanvas(canvas, e) {
  const r = canvas.getBoundingClientRect()
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
}

/* ---------- Hasard reproductible (textures identiques à chaque image) ---------- */

export function rng(seed = 1) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ---------- Couleurs ---------- */

function hex(c) {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export function mixColor(a, b, t) {
  const A = hex(a)
  const B = hex(b)
  const k = Math.max(0, Math.min(1, t))
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(', ')})`
}
export function rgba(c, alpha) {
  const [r, g, b] = hex(c)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/* ---------- Formes ---------- */

export function softShadow(ctx, x, y, rx, ry, alpha = 0.35) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
  g.addColorStop(0, `rgba(20, 12, 4, ${alpha})`)
  g.addColorStop(1, 'rgba(20, 12, 4, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// Planche de bois avec veinage
export function plank(ctx, x, y, w, h, { base = '#a7774a', dark = '#6e4a2c', seed = 1 } = {}) {
  const g = ctx.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, mixColor(base, '#ffffff', 0.12))
  g.addColorStop(0.5, base)
  g.addColorStop(1, dark)
  ctx.fillStyle = g
  roundRect(ctx, x, y, w, h, Math.min(4, h / 3))
  ctx.fill()
  const r = rng(seed)
  ctx.strokeStyle = rgba(dark, 0.35)
  ctx.lineWidth = 1
  for (let i = 0; i < 4; i++) {
    const yy = y + 3 + r() * (h - 6)
    ctx.beginPath()
    ctx.moveTo(x + 4, yy)
    ctx.bezierCurveTo(x + w * 0.3, yy + (r() - 0.5) * 4, x + w * 0.7, yy + (r() - 0.5) * 4, x + w - 4, yy + (r() - 0.5) * 2)
    ctx.stroke()
  }
  // Clous
  ctx.fillStyle = 'rgba(40, 32, 26, 0.75)'
  for (const xx of [x + 8, x + w - 8]) {
    ctx.beginPath()
    ctx.arc(xx, y + h / 2, 2, 0, Math.PI * 2)
    ctx.fill()
  }
}

/* ---------- Texte (pastilles du jeu) ---------- */

export function label(ctx, str, x, y, { size = 16, color = '#fff8ea', align = 'center', weight = 600, alpha = 1, shadow = true } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  if (shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 1
  }
  ctx.fillStyle = color
  ctx.fillText(str, x, y)
  ctx.restore()
}

export function pill(ctx, str, x, y, { size = 15, bg = 'rgba(28, 20, 12, 0.62)', color = '#fff8ea', padX = 14, h = 30 } = {}) {
  ctx.save()
  ctx.font = `600 ${size}px Inter, system-ui, sans-serif`
  const w = ctx.measureText(str).width + padX * 2
  ctx.fillStyle = bg
  roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.18)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  label(ctx, str, x, y + 0.5, { size, color, shadow: false })
}

// Barre de temps de la phase (haut de l'écran)
export function timeBar(ctx, ratio, { x = 330, y = 74, w = 300 } = {}) {
  ctx.save()
  ctx.fillStyle = 'rgba(28, 20, 12, 0.5)'
  roundRect(ctx, x, y, w, 6, 3)
  ctx.fill()
  const g = ctx.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, '#ffe2a8')
  g.addColorStop(1, '#f6b24e')
  ctx.fillStyle = g
  roundRect(ctx, x, y, Math.max(6, w * Math.max(0, Math.min(1, ratio))), 6, 3)
  ctx.fill()
  ctx.restore()
}

/* ---------- Particules ---------- */

export function makeParticles() {
  return []
}

export function stepParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]
    p.life -= dt
    if (p.life <= 0) {
      list.splice(i, 1)
      continue
    }
    p.vy += (p.g ?? 600) * dt
    p.vx *= 1 - (p.drag ?? 0) * dt
    p.vy *= 1 - (p.drag ?? 0) * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.grow) p.size += p.grow * dt
    if (p.killY !== undefined && p.y > p.killY) {
      list.splice(i, 1)
      continue
    }
    if (p.floor !== undefined && p.y > p.floor) {
      p.y = p.floor
      p.vy *= -0.18
      p.vx *= 0.5
    }
  }
}

export function drawParticles(ctx, list) {
  for (const p of list) {
    const a = Math.max(0, Math.min(1, p.life / (p.max || 1))) * (p.alpha ?? 1)
    ctx.globalAlpha = a
    ctx.fillStyle = p.color
    if (p.soft) {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size)
      g.addColorStop(0, p.color)
      g.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = g
    }
    ctx.beginPath()
    if (p.rect) ctx.rect(p.x - p.size / 2, p.y - p.size / 4, p.size, p.size / 2)
    else ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

/* ---------- Décor : la cour de la ferme ---------- */

const backdropCache = {}

function hillPath(ctx, base, amp, seed, { step = 24 } = {}) {
  const r = rng(seed)
  const phases = [r() * 6, r() * 6, r() * 6]
  ctx.beginPath()
  ctx.moveTo(0, H)
  for (let x = 0; x <= W + step; x += step) {
    const y = base - amp * (0.55 * Math.sin(x / 210 + phases[0]) + 0.3 * Math.sin(x / 97 + phases[1]) + 0.15 * Math.sin(x / 41 + phases[2]))
    ctx.lineTo(x, y)
  }
  ctx.lineTo(W, H)
  ctx.closePath()
}

function paintBarn(ctx, x, y) {
  const w = 170
  const h = 104
  softShadow(ctx, x + w / 2 + 14, y + h + 2, w * 0.7, 12, 0.28)
  // Murs
  const wall = ctx.createLinearGradient(x, 0, x + w, 0)
  wall.addColorStop(0, '#b0412f')
  wall.addColorStop(0.65, '#93352a')
  wall.addColorStop(1, '#6e271f')
  ctx.fillStyle = wall
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = 'rgba(60, 18, 12, 0.35)'
  ctx.lineWidth = 1
  for (let xx = x + 10; xx < x + w; xx += 10) {
    ctx.beginPath()
    ctx.moveTo(xx, y + 2)
    ctx.lineTo(xx, y + h)
    ctx.stroke()
  }
  // Toit en croupe (grange américaine)
  ctx.fillStyle = '#4b2e26'
  ctx.beginPath()
  ctx.moveTo(x - 10, y + 4)
  ctx.lineTo(x + 18, y - 40)
  ctx.lineTo(x + w / 2, y - 64)
  ctx.lineTo(x + w - 18, y - 40)
  ctx.lineTo(x + w + 10, y + 4)
  ctx.closePath()
  ctx.fill()
  const roofLight = ctx.createLinearGradient(x, y - 64, x + w, y)
  roofLight.addColorStop(0, 'rgba(255, 214, 160, 0.28)')
  roofLight.addColorStop(1, 'rgba(0, 0, 0, 0.15)')
  ctx.fillStyle = roofLight
  ctx.fill()
  // Pignon
  ctx.fillStyle = '#a63c2d'
  ctx.beginPath()
  ctx.moveTo(x + 8, y + 2)
  ctx.lineTo(x + 26, y - 34)
  ctx.lineTo(x + w / 2, y - 54)
  ctx.lineTo(x + w - 26, y - 34)
  ctx.lineTo(x + w - 8, y + 2)
  ctx.closePath()
  ctx.fill()
  // Porte avec croix blanche
  const dx = x + w / 2 - 34
  const dy = y + 26
  ctx.fillStyle = '#7c2b21'
  ctx.fillRect(dx, dy, 68, h - 26)
  ctx.strokeStyle = '#efe6d6'
  ctx.lineWidth = 4
  ctx.strokeRect(dx, dy, 68, h - 26)
  ctx.beginPath()
  ctx.moveTo(dx, dy)
  ctx.lineTo(dx + 68, y + h)
  ctx.moveTo(dx + 68, dy)
  ctx.lineTo(dx, y + h)
  ctx.moveTo(dx + 34, dy)
  ctx.lineTo(dx + 34, y + h)
  ctx.stroke()
  // Fenêtre du grenier
  ctx.fillStyle = '#2b1a14'
  ctx.fillRect(x + w / 2 - 14, y - 34, 28, 22)
  ctx.strokeStyle = '#efe6d6'
  ctx.lineWidth = 3
  ctx.strokeRect(x + w / 2 - 14, y - 34, 28, 22)
}

function paintSilo(ctx, x, y) {
  const w = 54
  const h = 150
  const g = ctx.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, '#9aa3a6')
  g.addColorStop(0.35, '#dfe4e2')
  g.addColorStop(1, '#6f787c')
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = 'rgba(60, 66, 70, 0.35)'
  for (let yy = y + 14; yy < y + h; yy += 14) {
    ctx.beginPath()
    ctx.moveTo(x, yy)
    ctx.lineTo(x + w, yy)
    ctx.stroke()
  }
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(x + w / 2, y, w / 2, 24, 0, Math.PI, 0)
  ctx.fill()
}

function paintTree(ctx, x, y, s, r) {
  ctx.fillStyle = '#4a3523'
  ctx.fillRect(x - 3 * s, y - 10 * s, 6 * s, 26 * s)
  for (let i = 0; i < 7; i++) {
    const cx = x + (r() - 0.5) * 34 * s
    const cy = y - 24 * s - r() * 26 * s
    const rad = (14 + r() * 12) * s
    const g = ctx.createRadialGradient(cx - rad * 0.4, cy - rad * 0.4, 1, cx, cy, rad)
    g.addColorStop(0, '#7fa458')
    g.addColorStop(1, '#3d6130')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, Math.PI * 2)
    ctx.fill()
  }
}

export const GROUND = 330

function paintBackdropTo(ctx, variant) {
  const field = variant === 'field'
  // Ciel de fin d'après-midi
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND)
  sky.addColorStop(0, '#6fa6d2')
  sky.addColorStop(0.55, '#bcd8e2')
  sky.addColorStop(1, '#f5d6a2')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, GROUND + 10)
  const sun = ctx.createRadialGradient(760, 120, 10, 760, 120, 340)
  sun.addColorStop(0, 'rgba(255, 244, 214, 0.95)')
  sun.addColorStop(0.12, 'rgba(255, 228, 170, 0.6)')
  sun.addColorStop(1, 'rgba(255, 210, 150, 0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, W, GROUND + 10)
  // Nuages doux
  const r = rng(11)
  for (let c = 0; c < 5; c++) {
    const cx = 60 + r() * 840
    const cy = 40 + r() * 90
    for (let i = 0; i < 9; i++) {
      const g = ctx.createRadialGradient(cx + (i - 4) * 16, cy + (r() - 0.5) * 10, 2, cx + (i - 4) * 16, cy, 26 + r() * 14)
      g.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
      g.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - 120, cy - 60, 240, 120)
    }
  }
  // Collines lointaines (brume)
  hillPath(ctx, 250, 26, 3)
  let g = ctx.createLinearGradient(0, 200, 0, GROUND)
  g.addColorStop(0, '#a9c39a')
  g.addColorStop(1, '#8fb07c')
  ctx.fillStyle = g
  ctx.fill()
  hillPath(ctx, 286, 22, 8)
  g = ctx.createLinearGradient(0, 240, 0, GROUND)
  g.addColorStop(0, '#7fa565')
  g.addColorStop(1, '#5f8a4b')
  ctx.fillStyle = g
  ctx.fill()
  // Rangée d'arbres
  const tr = rng(21)
  for (let i = 0; i < 9; i++) paintTree(ctx, 330 + i * 70 + tr() * 30, 292 + tr() * 8, 0.55 + tr() * 0.25, tr)
  // Grange et silo
  paintSilo(ctx, 228, 176)
  paintBarn(ctx, 40, 222)
  // Champ et terre battue
  g = ctx.createLinearGradient(0, GROUND - 4, 0, H)
  g.addColorStop(0, '#7f9a4c')
  g.addColorStop(0.08, field ? '#6e5132' : '#8d7349')
  g.addColorStop(0.5, field ? '#5d4229' : '#7a5d3b')
  g.addColorStop(1, field ? '#3a2716' : '#4f3a24')
  ctx.fillStyle = g
  ctx.fillRect(0, GROUND - 4, W, H - GROUND + 4)
  // Grain de la terre
  const dr = rng(5)
  for (let i = 0; i < 1400; i++) {
    const y = GROUND + Math.pow(dr(), 0.8) * (H - GROUND)
    const size = 0.6 + ((y - GROUND) / (H - GROUND)) * 2.2 * dr()
    ctx.fillStyle = dr() < 0.5 ? 'rgba(255, 228, 180, 0.13)' : 'rgba(40, 26, 12, 0.22)'
    ctx.beginPath()
    ctx.ellipse(dr() * W, y, size * 1.6, size, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // Touffes d'herbe au bord du champ
  ctx.strokeStyle = '#6f8f3c'
  ctx.lineWidth = 1.4
  for (let i = 0; i < 160; i++) {
    const x = dr() * W
    const y = GROUND + dr() * 10
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + (dr() - 0.5) * 6, y - 6, x + (dr() - 0.5) * 10, y - 8 - dr() * 6)
    ctx.stroke()
  }
  // Champ labouré : sillons en perspective
  if (field) {
    for (let k = -16; k <= 16; k++) {
      const x0 = 480 + k * 34
      const x1 = 480 + k * 170
      const ridge = ctx.createLinearGradient(0, GROUND, 0, H)
      ridge.addColorStop(0, 'rgba(255, 220, 170, 0.06)')
      ridge.addColorStop(1, 'rgba(255, 220, 170, 0.16)')
      ctx.strokeStyle = ridge
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x0 + 6, GROUND)
      ctx.lineTo(x1 + 30, H)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(25, 14, 6, 0.35)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x0, GROUND)
      ctx.lineTo(x1, H)
      ctx.stroke()
    }
  }
  // Clôture
  if (!field) for (let x = -10; x < W + 40; x += 64) {
    softShadow(ctx, x + 8, GROUND + 22, 10, 3, 0.25)
    plank(ctx, x, GROUND - 34, 9, 56, { seed: x + 50, base: '#9a7650', dark: '#5f452c' })
  }
  if (!field) {
    plank(ctx, -10, GROUND - 26, W + 30, 8, { seed: 2, base: '#a07c55', dark: '#644a30' })
    plank(ctx, -10, GROUND - 8, W + 30, 8, { seed: 3, base: '#a07c55', dark: '#644a30' })
  }
  // Lumière chaude + vignette
  const warm = ctx.createLinearGradient(W, 0, 0, H)
  warm.addColorStop(0, 'rgba(255, 196, 120, 0.12)')
  warm.addColorStop(1, 'rgba(255, 196, 120, 0)')
  ctx.fillStyle = warm
  ctx.fillRect(0, 0, W, H)
}

// variant : 'yard' (cour, clôture) ou 'field' (champ labouré)
export function drawBackdrop(ctx, variant = 'yard') {
  if (!backdropCache[variant]) {
    const cache = document.createElement('canvas')
    cache.width = W * 2
    cache.height = H * 2
    const c = cache.getContext('2d')
    c.scale(2, 2)
    paintBackdropTo(c, variant)
    backdropCache[variant] = cache
  }
  ctx.drawImage(backdropCache[variant], 0, 0, W, H)
}

export function vignette(ctx) {
  const v = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.72)
  v.addColorStop(0, 'rgba(0, 0, 0, 0)')
  v.addColorStop(1, 'rgba(18, 10, 4, 0.5)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, W, H)
}

// Poussières dorées qui flottent dans la lumière
export function motes(ctx, now) {
  const r = rng(99)
  for (let i = 0; i < 26; i++) {
    const x = (r() * W + now * 0.008 * (0.5 + r())) % W
    const y = 60 + r() * 360 + Math.sin(now / 1400 + i) * 8
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(now / 700 + i * 2)
    ctx.fillStyle = '#fff1c8'
    ctx.beginPath()
    ctx.arc(x, y, 1 + r() * 1.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}
