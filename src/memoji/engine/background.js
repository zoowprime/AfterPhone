import { alpha, dark, light, mix, rng } from './math'
import { palmTree, skyline } from './prints'

/* Fond derrière le Memoji (dessiné en 2D) */

export function drawBackground(ctx, c, w, h) {
  const { bg, bg2, bgStyle } = c
  const linear = (stops) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    stops.forEach(([p, col]) => g.addColorStop(p, col))
    return g
  }
  const fill = (s) => {
    ctx.fillStyle = s
    ctx.fillRect(0, 0, w, h)
  }
  ctx.save()
  if (bgStyle === 'gradient') fill(linear([[0, bg], [1, bg2]]))
  else if (bgStyle === 'halo') {
    const g = ctx.createRadialGradient(w / 2, h * 0.5, w * 0.1, w / 2, h * 0.5, w * 0.72)
    g.addColorStop(0, light(bg, 0.35))
    g.addColorStop(0.5, bg)
    g.addColorStop(1, bg2)
    fill(g)
  } else if (bgStyle === 'sunset') {
    fill(linear([[0, '#41207a'], [0.38, '#d9348c'], [0.68, '#ff8a4c'], [1, '#ffd27a']]))
    const g = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.85)
    g.addColorStop(0, '#fff3a8')
    g.addColorStop(1, '#ff5f8f')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(w * 0.5, h * 0.52, w * 0.36, 0, 7)
    ctx.fill()
    ctx.fillStyle = ctx.strokeStyle = 'rgba(48,12,62,.92)'
    palmTree(ctx, w * 0.1, h * 1.02, h * 0.66, 0.1)
    palmTree(ctx, w * 0.93, h * 1.02, h * 0.54, -0.12)
  } else if (bgStyle === 'palms') {
    fill(linear([[0, light(bg, 0.15)], [1, bg]]))
    ctx.fillStyle = ctx.strokeStyle = alpha(bg2, 0.85)
    palmTree(ctx, w * 0.09, h * 1.02, h * 0.74, 0.1)
    palmTree(ctx, w * 0.92, h * 1.02, h * 0.62, -0.12)
    palmTree(ctx, w * 0.74, h * 1.02, h * 0.4, 0.1)
  } else if (bgStyle === 'neon') {
    fill(linear([[0, '#0c0618'], [1, '#22093c']]))
    for (const [col, r, x] of [[bg2, 0.4, 0.42], [bg, 0.34, 0.6]]) {
      ctx.strokeStyle = light(col, 0.4)
      ctx.shadowColor = col
      ctx.shadowBlur = w * 0.09
      ctx.lineWidth = w * 0.016
      for (let i = 0; i < 2; i++) {
        ctx.beginPath()
        ctx.arc(w * x, h * 0.5, w * r, 0, 7)
        ctx.stroke()
      }
    }
  } else if (bgStyle === 'bills') {
    fill(mix(bg, '#2b6b3a', 0.35))
    const r = rng(6)
    for (let i = 0; i < 34; i++) {
      ctx.save()
      ctx.translate(r() * w, r() * h)
      ctx.rotate(r() * 6.3)
      const s = w * 0.2
      ctx.fillStyle = i % 2 ? '#a8cf9a' : '#8fbb80'
      ctx.fillRect(-s / 2, -s * 0.22, s, s * 0.44)
      ctx.strokeStyle = '#3f6b3a'
      ctx.lineWidth = s * 0.02
      ctx.strokeRect(-s * 0.46, -s * 0.18, s * 0.92, s * 0.36)
      ctx.fillStyle = '#3f6b3a'
      ctx.font = `900 ${s * 0.27}px Georgia, serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('$', 0, 0)
      ctx.restore()
    }
  } else if (bgStyle === 'smoke') {
    fill(linear([[0, dark(bg, 0.45)], [1, dark(bg, 0.75)]]))
    const r = rng(8)
    for (let i = 0; i < 26; i++) {
      const x = r() * w
      const y = r() * h
      const q = w * (0.12 + r() * 0.25)
      const g = ctx.createRadialGradient(x, y, 0, x, y, q)
      g.addColorStop(0, alpha(light(bg2, 0.55), 0.17))
      g.addColorStop(1, alpha(bg2, 0))
      fill(g)
    }
  } else if (bgStyle === 'stripes') {
    fill(bg)
    ctx.fillStyle = bg2
    ctx.translate(w / 2, h / 2)
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(w, -w * 0.13)
      ctx.lineTo(w, w * 0.13)
      ctx.fill()
    }
  } else if (bgStyle === 'city') {
    fill(linear([[0, dark(bg, 0.55)], [1, bg]]))
    ctx.fillStyle = dark(bg, 0.72)
    skyline(ctx, 0, h, w, h * 0.72, 15)
    ctx.fillStyle = 'rgba(255,222,120,.75)'
    const r = rng(14)
    for (let i = 0; i < 140; i++) ctx.fillRect(r() * w, h * (0.62 + r() * 0.38), w * 0.007, w * 0.01)
  } else fill(linear([[0, light(bg, 0.06)], [1, dark(bg, 0.03)]]))
  ctx.restore()
}
