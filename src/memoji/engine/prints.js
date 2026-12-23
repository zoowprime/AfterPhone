import { alpha, dark, light, mix, rng } from './math'

/* Imprimés dessinés : logos, bandana, reflets de verres, paille */

export function palmTree(ctx, x, y, h, lean = 0.12) {
  ctx.lineCap = 'round'
  ctx.lineWidth = h * 0.055
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x + h * lean * 0.2, y - h * 0.5, x + h * lean, y - h)
  ctx.stroke()
  const cx = x + h * lean
  const cy = y - h
  for (const a of [-3.3, -2.75, -2.1, -1.35, -0.75, -0.2, 0.25]) {
    const ex = cx + Math.cos(a) * h * 0.46
    const ey = cy + Math.sin(a) * h * 0.26 + h * 0.13
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.quadraticCurveTo(cx + Math.cos(a) * h * 0.26, cy + Math.sin(a) * h * 0.36 - h * 0.06, ex, ey)
    ctx.quadraticCurveTo(cx + Math.cos(a) * h * 0.2, cy + Math.sin(a) * h * 0.18, cx, cy)
    ctx.fill()
  }
}

export function skyline(ctx, x, y, w, h, seed = 4) {
  const r = rng(seed)
  let p = x
  while (p < x + w) {
    const bw = w * (0.05 + r() * 0.08)
    const bh = h * (0.3 + r() * 0.7)
    ctx.fillRect(p, y - bh, bw + 1, bh)
    if (r() < 0.25) ctx.fillRect(p + bw * 0.45, y - bh - h * 0.2, bw * 0.1, h * 0.2)
    p += bw
  }
}

export function drawLogo(ctx, id, color, s) {
  const c = s / 2
  ctx.clearRect(0, 0, s, s)
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineJoin = 'round'
  const word = (t, size, font = '900') => {
    ctx.font = `${font} ${size}px Impact, "Arial Black", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(t, c, c + size * 0.05)
  }
  if (id === 'disc') {
    ctx.beginPath()
    ctx.arc(c, c, c * 0.97, 0, 7)
    ctx.fill()
  } else if (id === 'patch') {
    const g = ctx.createLinearGradient(0, 0, 0, s)
    g.addColorStop(0, '#9a5630')
    g.addColorStop(1, '#6f3a1d')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, s, s)
    ctx.strokeStyle = 'rgba(40,18,8,.75)'
    ctx.lineWidth = 5
    ctx.setLineDash([13, 8])
    ctx.strokeRect(14, 24, s - 28, s - 48)
    ctx.setLineDash([])
  } else if (id === 'as') word('AS', s * 0.62)
  else if (id === 'ls') word('VC', s * 0.62)
  else if (id === 'dollar') word('$', s * 0.86)
  else if (id === 'star') {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const r = i % 2 ? c * 0.4 : c * 0.95
      ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
    }
    ctx.fill()
  } else if (id === 'palm') palmTree(ctx, c - s * 0.07, s * 0.95, s * 0.66)
  else if (id === 'flamingo') {
    ctx.lineWidth = s * 0.055
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(c + s * 0.04, s * 0.62)
    ctx.lineTo(c + s * 0.04, s * 0.95)
    ctx.moveTo(c - s * 0.05, s * 0.62)
    ctx.lineTo(c - s * 0.09, s * 0.78)
    ctx.lineTo(c + s * 0.02, s * 0.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(c + s * 0.02, s * 0.53, s * 0.22, s * 0.13, -0.3, 0, 7)
    ctx.fill()
    ctx.lineWidth = s * 0.075
    ctx.beginPath()
    ctx.moveTo(c - s * 0.13, s * 0.5)
    ctx.bezierCurveTo(c - s * 0.36, s * 0.42, c - s * 0.02, s * 0.28, c - s * 0.12, s * 0.15)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(c - s * 0.14, s * 0.14, s * 0.07, 0, 7)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(c - s * 0.18, s * 0.1)
    ctx.quadraticCurveTo(c - s * 0.36, s * 0.14, c - s * 0.31, s * 0.27)
    ctx.quadraticCurveTo(c - s * 0.26, s * 0.2, c - s * 0.16, s * 0.2)
    ctx.fill()
  } else if (id === 'skull') {
    ctx.beginPath()
    ctx.ellipse(c, s * 0.42, s * 0.36, s * 0.34, 0, 0, 7)
    ctx.fill()
    ctx.fillRect(c - s * 0.2, s * 0.6, s * 0.4, s * 0.28)
    ctx.globalCompositeOperation = 'destination-out'
    for (const d of [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(c + d * s * 0.15, s * 0.45, s * 0.1, s * 0.115, d * 0.2, 0, 7)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.moveTo(c, s * 0.55)
    ctx.lineTo(c - s * 0.05, s * 0.65)
    ctx.lineTo(c + s * 0.05, s * 0.65)
    ctx.fill()
    for (const x of [-0.1, 0, 0.1]) ctx.fillRect(c + x * s - 3, s * 0.74, 6, s * 0.14)
    ctx.globalCompositeOperation = 'source-over'
  } else if (id === 'leaf') {
    for (const [a, l] of [[0, 0.62], [0.55, 0.55], [-0.55, 0.55], [1.1, 0.42], [-1.1, 0.42], [1.75, 0.25], [-1.75, 0.25]]) {
      ctx.save()
      ctx.translate(c, s * 0.68)
      ctx.rotate(a)
      ctx.beginPath()
      const L = l * s
      ctx.moveTo(0, 0)
      for (let i = 1; i <= 8; i++) ctx.lineTo(L * 0.17 * Math.sin((i / 8) * Math.PI) + (i % 2 ? 6 : 0), (-L * i) / 8)
      for (let i = 7; i >= 0; i--) ctx.lineTo(-L * 0.17 * Math.sin((i / 8) * Math.PI) - (i % 2 ? 6 : 0), (-L * i) / 8)
      ctx.fill()
      ctx.restore()
    }
    ctx.fillRect(c - 3, s * 0.66, 6, s * 0.28)
  } else if (id === 'flame') {
    ctx.beginPath()
    ctx.moveTo(c, s * 0.95)
    ctx.bezierCurveTo(s * 0.1, s * 0.92, s * 0.12, s * 0.5, s * 0.34, s * 0.36)
    ctx.bezierCurveTo(s * 0.34, s * 0.5, s * 0.42, s * 0.52, s * 0.44, s * 0.48)
    ctx.bezierCurveTo(s * 0.4, s * 0.28, s * 0.5, s * 0.12, s * 0.6, s * 0.05)
    ctx.bezierCurveTo(s * 0.58, s * 0.3, s * 0.9, s * 0.42, s * 0.84, s * 0.7)
    ctx.bezierCurveTo(s * 0.8, s * 0.88, s * 0.65, s * 0.95, c, s * 0.95)
    ctx.fill()
  }
}

export function paisley(ctx, w, h, base, ink) {
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const r = rng(12)
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  const cell = w / 14
  for (let i = -1; i < 16; i++) for (let j = -1; j < h / cell + 1; j++) {
    const x = (i + (j % 2) * 0.5) * cell
    const y = j * cell
    ctx.save()
    ctx.translate(x, y)
    if ((i + j * 3) % 4 === 0) {
      ctx.rotate(r() * 6)
      const s = cell * 0.4
      ctx.lineWidth = s * 0.13
      ctx.beginPath()
      ctx.moveTo(0, -s)
      ctx.bezierCurveTo(s * 1.2, -s * 0.8, s * 0.9, s, 0, s * 0.9)
      ctx.bezierCurveTo(-s * 0.9, s * 0.8, -s * 0.7, -s * 0.2, 0, -s)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(s * 0.05, s * 0.35, s * 0.2, s * 0.3, 0.3, 0, 7)
      ctx.fill()
    } else {
      for (let k = 0; k < 6; k++) {
        ctx.rotate(Math.PI / 3)
        ctx.beginPath()
        ctx.ellipse(0, cell * 0.13, cell * 0.035, cell * 0.075, 0, 0, 7)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(0, 0, cell * 0.035, 0, 7)
      ctx.fill()
    }
    ctx.restore()
  }
}

export function weaveStraw(ctx, w, h, color) {
  const n = 16
  const s = w / n
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const o = (i + j) % 2
    const g = o ? ctx.createLinearGradient(0, j * s, 0, (j + 1) * s) : ctx.createLinearGradient(i * s, 0, (i + 1) * s, 0)
    g.addColorStop(0, dark(color, 0.35))
    g.addColorStop(0.5, light(color, 0.18))
    g.addColorStop(1, dark(color, 0.35))
    ctx.fillStyle = g
    ctx.fillRect(i * s, j * s, s, s)
  }
}

// Reflet dans un verre de lunettes
export function lensArt(ctx, w, h, art, color, flip) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  if (art === 'sunset') {
    g.addColorStop(0, '#2b1458')
    g.addColorStop(0.45, '#d92f8a')
    g.addColorStop(0.72, '#ff8a3c')
    g.addColorStop(1, '#ffd76a')
  } else {
    g.addColorStop(0, color)
    g.addColorStop(0.55, mix(color, '#8b8f99', 0.22))
    g.addColorStop(1, mix(color, '#d5d8e0', art === 'none' ? 0.3 : 0.45))
  }
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const ink = art === 'sunset' ? 'rgba(28,8,40,.95)' : alpha(dark(color, 0.75), 0.95)
  ctx.fillStyle = ink
  ctx.strokeStyle = ink
  ctx.save()
  if (flip) {
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  if (art === 'sunset') {
    ctx.fillStyle = 'rgba(255,240,170,.95)'
    ctx.beginPath()
    ctx.arc(w * 0.58, h * 0.62, h * 0.17, 0, 7)
    ctx.fill()
    ctx.fillStyle = ink
    palmTree(ctx, w * 0.24, h, h * 0.68, 0.14)
    ctx.fillRect(0, h * 0.86, w, h * 0.14)
  }
  if (art === 'vice') {
    skyline(ctx, 0, h * 0.86, w, h * 0.3, 8)
    ctx.fillRect(0, h * 0.84, w, h * 0.16)
    palmTree(ctx, w * 0.28, h * 0.9, h * 0.6, 0.12)
    palmTree(ctx, w * 0.62, h * 0.9, h * 0.36, -0.1)
  }
  if (art === 'city') {
    skyline(ctx, 0, h, w, h * 0.62, 21)
    ctx.fillStyle = 'rgba(255,225,130,.8)'
    const r = rng(9)
    for (let i = 0; i < 90; i++) ctx.fillRect(r() * w, h * (0.55 + r() * 0.45), 3, 4)
  }
  if (art === 'dollar') {
    ctx.fillStyle = '#37e07a'
    ctx.font = `900 ${h * 0.8}px Impact, "Arial Black", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (flip) ctx.scale(-1, 1)
    ctx.fillText('$', (flip ? -1 : 1) * w * 0.5, h * 0.54)
  }
  ctx.restore()
  // Trait de lumière
  ctx.save()
  ctx.translate(w * 0.72, h * 0.1)
  ctx.rotate(0.5)
  ctx.fillStyle = 'rgba(255,255,255,.13)'
  ctx.fillRect(0, -h * 0.4, w * 0.09, h * 1.6)
  ctx.fillRect(w * 0.12, -h * 0.4, w * 0.03, h * 1.6)
  ctx.restore()
}
