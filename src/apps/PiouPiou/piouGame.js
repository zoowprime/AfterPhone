/* =========================================
   PIOU PIOU — MOTEUR DU JEU (canvas)
   -----------------------------------------
   Monde logique de 640 unités de haut ; la largeur suit l'écran.
   Phases : 'ready' (l'oiseau flotte) → 'play' → 'dead' (chute) → 'over'.
   Le composant React affiche menus et score, ce fichier fait tout le reste :
   physique, pylônes néon, décor synthwave, particules, dessin.
   ========================================= */

import { thud, tone } from '../games/sfx'

const H = 640
const GROUND = 556 // haut de la route
const GRAVITY = 1650
const FLAP = -470
const MAX_FALL = 760
const RADIUS = 15
const PYLON_W = 64
const CAP_H = 22
const SPACING = 236

const rand = (a, b) => a + Math.random() * (b - a)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// Décor généré une fois (étoiles, immeubles)
function makeSkyline(count, minH, maxH, minW, maxW) {
  const out = []
  let x = 0
  for (let i = 0; i < count; i += 1) {
    const w = rand(minW, maxW)
    const h = rand(minH, maxH)
    const windows = []
    for (let k = 0; k < Math.floor(h / 26); k += 1) {
      if (Math.random() < 0.5) windows.push({ dx: rand(5, w - 9), dy: 12 + k * 24 + rand(-3, 3), pink: Math.random() < 0.35 })
    }
    out.push({ x, w, h, windows, antenna: Math.random() < 0.25 })
    x += w + rand(2, 10)
  }
  return { buildings: out, length: x }
}

export function createPiouGame({ onScore, onOver }) {
  const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: rand(0, 360), r: rand(0.6, 1.8), t: rand(0, 6) }))
  const far = makeSkyline(26, 70, 190, 30, 70)
  const near = makeSkyline(20, 40, 120, 40, 90)

  const s = {
    phase: 'ready',
    W: 360,
    time: 0,
    scroll: 0,
    speed: 150,
    score: 0,
    bird: { y: 280, vy: 0, rot: 0, wing: 0, flapT: 0 },
    pylons: [],
    particles: [],
    popups: [],
    shake: 0,
    flash: 0,
    deadT: 0,
  }

  const birdX = () => Math.min(s.W * 0.32, 150)

  function reset() {
    s.phase = 'ready'
    s.time = 0
    s.score = 0
    s.speed = 150
    s.bird = { y: 280, vy: 0, rot: 0, wing: 0, flapT: 0 }
    s.pylons = []
    s.particles = []
    s.popups = []
    s.shake = 0
    s.flash = 0
    s.deadT = 0
  }

  function spawnPylon(x) {
    const gap = Math.max(138, 186 - s.score * 1.3)
    const prev = s.pylons[s.pylons.length - 1]
    const min = 90 + gap / 2
    const max = GROUND - 70 - gap / 2
    let gapY = rand(min, max)
    if (prev) gapY = clamp(gapY, prev.gapY - 170, prev.gapY + 170)
    s.pylons.push({ x, gapY, gap, passed: false, pink: s.pylons.length % 2 === 1, pulse: 0 })
  }

  function burst(x, y, n, colors, power = 160) {
    for (let i = 0; i < n; i += 1) {
      const a = rand(0, Math.PI * 2)
      const v = rand(power * 0.3, power)
      s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.35, 0.8), max: 0.8, size: rand(1.5, 3.5), color: colors[i % colors.length] })
    }
  }

  function flap() {
    if (s.phase === 'dead' || s.phase === 'over') return
    if (s.phase === 'ready') {
      s.phase = 'play'
      spawnPylon(s.W + 60)
    }
    s.bird.vy = FLAP
    s.bird.flapT = 0.22
    tone({ freq: 520, to: 880, dur: 0.09, type: 'triangle', vol: 0.08 })
    for (let i = 0; i < 4; i += 1) {
      s.particles.push({ x: birdX() - 10, y: s.bird.y + 6, vx: rand(-140, -60), vy: rand(20, 90), life: 0.45, max: 0.45, size: rand(1.5, 3), color: i % 2 ? '#5ff3ff' : '#ff7ae0' })
    }
  }

  function die() {
    s.phase = 'dead'
    s.shake = 14
    s.flash = 1
    s.bird.vy = Math.min(s.bird.vy, -180)
    thud({ dur: 0.3, vol: 0.35, cutoff: 500 })
    tone({ freq: 300, to: 90, dur: 0.4, type: 'sawtooth', vol: 0.06, delay: 0.05 })
    burst(birdX(), s.bird.y, 18, ['#ff7ae0', '#b26bff', '#ffffff', '#5ff3ff'], 220)
    navigator.vibrate?.(60)
  }

  function hitsPylon(p) {
    const bx = birdX()
    const by = s.bird.y
    const r = RADIUS - 2 // un peu de tolérance : le jeu paraît plus juste
    const rects = [
      [p.x, -200, PYLON_W, p.gapY - p.gap / 2 + 200],
      [p.x, p.gapY + p.gap / 2, PYLON_W, GROUND - (p.gapY + p.gap / 2)],
    ]
    return rects.some(([x, y, w, h]) => {
      const cx = clamp(bx, x - 4, x + w + 4)
      const cy = clamp(by, y, y + h)
      return (bx - cx) ** 2 + (by - cy) ** 2 < r * r
    })
  }

  function update(dt) {
    s.time += dt
    const b = s.bird
    const moving = s.phase === 'ready' || s.phase === 'play'
    if (moving) s.scroll += s.speed * dt
    b.flapT = Math.max(0, b.flapT - dt)
    b.wing += dt * (b.flapT > 0 ? 38 : s.phase === 'ready' ? 14 : 9)

    if (s.phase === 'ready') {
      b.y = 280 + Math.sin(s.time * 3.2) * 9
      b.rot = Math.sin(s.time * 3.2 + 1) * 0.08
    } else if (s.phase === 'play') {
      s.speed = 150 + Math.min(s.score, 45) * 1.5
      b.vy = Math.min(MAX_FALL, b.vy + GRAVITY * dt)
      b.y += b.vy * dt
      if (b.y < -30) {
        b.y = -30
        b.vy = 0
      }
      const target = b.vy < 0 ? -0.42 : clamp(b.vy / 520, -0.42, 1.35)
      b.rot += (target - b.rot) * Math.min(1, dt * (b.vy < 0 ? 18 : 6))

      for (const p of s.pylons) {
        p.x -= s.speed * dt
        p.pulse = Math.max(0, p.pulse - dt * 2.5)
        if (!p.passed && p.x + PYLON_W / 2 < birdX()) {
          p.passed = true
          p.pulse = 1
          s.score += 1
          onScore?.(s.score)
          tone({ freq: 880, dur: 0.08, type: 'square', vol: 0.05 })
          tone({ freq: 1320, dur: 0.12, type: 'square', vol: 0.05, delay: 0.07 })
          s.popups.push({ x: birdX() + 10, y: b.y - 28, life: 0.7 })
          burst(p.x + PYLON_W / 2, p.gapY, 10, [p.pink ? '#ff7ae0' : '#5ff3ff', '#ffffff'], 120)
        }
      }
      s.pylons = s.pylons.filter((p) => p.x > -PYLON_W - 20)
      const last = s.pylons[s.pylons.length - 1]
      if (!last || last.x < s.W + 40 - SPACING) spawnPylon((last ? last.x : s.W) + SPACING)

      if (b.y + RADIUS >= GROUND || s.pylons.some(hitsPylon)) die()
    } else {
      // Mort : l'oiseau tombe jusqu'à la route
      b.vy = Math.min(MAX_FALL * 1.2, b.vy + GRAVITY * dt)
      b.y = Math.min(GROUND - RADIUS + 2, b.y + b.vy * dt)
      b.rot += (1.6 - b.rot) * Math.min(1, dt * 8)
      if (b.y >= GROUND - RADIUS + 2) {
        s.deadT += dt
        if (s.phase === 'dead' && s.deadT > 0.45) {
          s.phase = 'over'
          onOver?.(s.score)
        }
      }
    }

    for (const p of s.particles) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 300 * dt
    }
    s.particles = s.particles.filter((p) => p.life > 0)
    for (const p of s.popups) {
      p.life -= dt
      p.y -= 40 * dt
    }
    s.popups = s.popups.filter((p) => p.life > 0)
    s.shake = Math.max(0, s.shake - dt * 40)
    s.flash = Math.max(0, s.flash - dt * 3)
  }

  /* ---------- Dessin ---------- */

  function drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, GROUND)
    g.addColorStop(0, '#07031a')
    g.addColorStop(0.45, '#261055')
    g.addColorStop(0.8, '#7a1f7a')
    g.addColorStop(1, '#e0457f')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, s.W, GROUND)

    for (const st of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(s.time * 1.3 + st.t))
      ctx.globalAlpha = a * (1 - st.y / 420)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(st.x * s.W, st.y, st.r, st.r)
    }
    ctx.globalAlpha = 1

    // Soleil rayé derrière la ville
    const sx = s.W * 0.72
    const sy = GROUND - 120
    const r = 84
    const halo = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 2.1)
    halo.addColorStop(0, 'rgba(255, 90, 170, 0.35)')
    halo.addColorStop(1, 'rgba(255, 90, 170, 0)')
    ctx.fillStyle = halo
    ctx.fillRect(sx - r * 2.2, sy - r * 2.2, r * 4.4, r * 4.4)
    ctx.save()
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.clip()
    const sun = ctx.createLinearGradient(0, sy - r, 0, sy + r)
    sun.addColorStop(0, '#ffe066')
    sun.addColorStop(0.55, '#ff7a59')
    sun.addColorStop(1, '#ff2d95')
    ctx.fillStyle = sun
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2)
    ctx.fillStyle = '#7a1f7a'
    for (let i = 0; i < 7; i += 1) {
      const y = sy + 6 + i * 13
      ctx.fillRect(sx - r, y, r * 2, 2 + i * 1.1)
    }
    ctx.restore()
  }

  function drawSkyline(ctx, layer, parallax, base, color, windowAlpha) {
    const off = (s.scroll * parallax) % layer.length
    ctx.fillStyle = color
    for (let rep = 0; rep < 3; rep += 1) {
      for (const bd of layer.buildings) {
        const x = bd.x - off + rep * layer.length
        if (x > s.W || x + bd.w < 0) continue
        ctx.fillStyle = color
        ctx.fillRect(x, base - bd.h, bd.w, bd.h)
        if (bd.antenna) ctx.fillRect(x + bd.w / 2 - 1, base - bd.h - 16, 2, 16)
        for (const w of bd.windows) {
          ctx.globalAlpha = windowAlpha
          ctx.fillStyle = w.pink ? '#ff7ae0' : '#5ff3ff'
          ctx.fillRect(x + w.dx, base - bd.h + w.dy, 3, 4)
        }
        ctx.globalAlpha = 1
      }
    }
  }

  function drawGround(ctx) {
    const g = ctx.createLinearGradient(0, GROUND, 0, H)
    g.addColorStop(0, '#1b0a36')
    g.addColorStop(1, '#07031a')
    ctx.fillStyle = g
    ctx.fillRect(0, GROUND, s.W, H - GROUND)
    // Grille néon en perspective qui défile
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, GROUND, s.W, H - GROUND)
    ctx.clip()
    ctx.strokeStyle = 'rgba(255, 79, 216, 0.55)'
    ctx.lineWidth = 1.2
    const vx = s.W / 2
    const step = 34
    const off = s.scroll % step
    for (let i = -14; i <= 14; i += 1) {
      const x0 = vx + i * step * 0.6 - off * 0.6
      const x1 = vx + i * step * 3.2 - off * 3.2
      ctx.beginPath()
      ctx.moveTo(x0, GROUND)
      ctx.lineTo(x1, H)
      ctx.stroke()
    }
    for (let k = 0; k < 7; k += 1) {
      const t = ((k + (s.time * 0.8) % 1) / 7) ** 2
      const y = GROUND + t * (H - GROUND)
      ctx.globalAlpha = 0.25 + t * 0.6
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(s.W, y)
      ctx.stroke()
    }
    ctx.restore()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#5ff3ff'
    ctx.fillRect(0, GROUND - 1.5, s.W, 3)
    ctx.globalAlpha = 0.25
    ctx.fillRect(0, GROUND - 6, s.W, 12)
    ctx.globalAlpha = 1
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
  }

  function drawPylon(ctx, p) {
    const neon = p.pink ? '#ff4fd8' : '#3ff6ff'
    const top = p.gapY - p.gap / 2
    const bottom = p.gapY + p.gap / 2
    const parts = [
      { y: -10, h: top + 10, capY: top - CAP_H },
      { y: bottom, h: GROUND - bottom, capY: bottom },
    ]
    for (const part of parts) {
      // Colonne en verre sombre
      const g = ctx.createLinearGradient(p.x, 0, p.x + PYLON_W, 0)
      g.addColorStop(0, '#2a1352')
      g.addColorStop(0.35, '#3c1d6e')
      g.addColorStop(1, '#170a33')
      ctx.fillStyle = g
      ctx.fillRect(p.x + 4, part.y, PYLON_W - 8, part.h)
      // Lignes lumineuses verticales
      ctx.fillStyle = neon
      ctx.globalAlpha = 0.85
      ctx.fillRect(p.x + 4, part.y, 2, part.h)
      ctx.fillRect(p.x + PYLON_W - 6, part.y, 2, part.h)
      ctx.globalAlpha = 0.18
      ctx.fillRect(p.x + 14, part.y, 6, part.h)
      // Petits voyants
      ctx.globalAlpha = 0.6
      for (let y = part.y + 18; y < part.y + part.h - 8; y += 28) {
        ctx.fillRect(p.x + PYLON_W / 2 + 6, y, 10, 2)
      }
      ctx.globalAlpha = 1
      // Tête du pylône (lumineuse)
      const glow = 0.35 + p.pulse * 0.6
      ctx.globalAlpha = glow
      ctx.fillStyle = neon
      roundRect(ctx, p.x - 6, part.capY - 5, PYLON_W + 12, CAP_H + 10, 10)
      ctx.fill()
      ctx.globalAlpha = 1
      const cg = ctx.createLinearGradient(0, part.capY, 0, part.capY + CAP_H)
      cg.addColorStop(0, '#ffffff')
      cg.addColorStop(0.3, neon)
      cg.addColorStop(1, p.pink ? '#9b1d8a' : '#11809a')
      ctx.fillStyle = cg
      roundRect(ctx, p.x - 2, part.capY, PYLON_W + 4, CAP_H, 7)
      ctx.fill()
    }
  }

  function drawBird(ctx) {
    const b = s.bird
    ctx.save()
    ctx.translate(birdX(), b.y)
    ctx.rotate(b.rot)
    // Halo
    const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 34)
    halo.addColorStop(0, 'rgba(178, 107, 255, 0.45)')
    halo.addColorStop(1, 'rgba(178, 107, 255, 0)')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(0, 0, 34, 0, Math.PI * 2)
    ctx.fill()
    // Queue
    ctx.fillStyle = '#7d3cff'
    ctx.beginPath()
    ctx.moveTo(-12, -2)
    ctx.lineTo(-24, -9)
    ctx.lineTo(-21, 2)
    ctx.lineTo(-25, 8)
    ctx.closePath()
    ctx.fill()
    // Corps
    const body = ctx.createRadialGradient(-4, -6, 3, 0, 0, RADIUS + 2)
    body.addColorStop(0, '#d9a6ff')
    body.addColorStop(0.55, '#a35cff')
    body.addColorStop(1, '#6a2bd9')
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.ellipse(0, 0, RADIUS + 2, RADIUS, 0, 0, Math.PI * 2)
    ctx.fill()
    // Ventre
    ctx.fillStyle = '#ffd3f4'
    ctx.beginPath()
    ctx.ellipse(3, 7, 10, 6.5, 0, 0, Math.PI * 2)
    ctx.fill()
    // Houppette
    ctx.strokeStyle = '#ff7ae0'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-2, -14)
    ctx.quadraticCurveTo(-4, -24, 4, -23)
    ctx.moveTo(2, -15)
    ctx.quadraticCurveTo(4, -22, 10, -19)
    ctx.stroke()
    // Bec
    ctx.fillStyle = '#ffb02e'
    ctx.beginPath()
    ctx.moveTo(14, -3)
    ctx.lineTo(25, 1)
    ctx.lineTo(14, 5)
    ctx.closePath()
    ctx.fill()
    // Œil (grand, avec reflet)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(7, -5, 6.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#16072e'
    ctx.beginPath()
    ctx.arc(8.6, -4.6, 3.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#5ff3ff'
    ctx.beginPath()
    ctx.arc(9.6, -6, 1.3, 0, Math.PI * 2)
    ctx.fill()
    // Joue
    ctx.fillStyle = 'rgba(255, 110, 200, 0.6)'
    ctx.beginPath()
    ctx.ellipse(7, 4, 3.2, 2, 0, 0, Math.PI * 2)
    ctx.fill()
    // Aile qui bat
    const flapAngle = Math.sin(b.wing) * 0.9
    ctx.save()
    ctx.translate(-4, 1)
    ctx.rotate(-0.3 + flapAngle)
    const wing = ctx.createLinearGradient(-12, 0, 2, 0)
    wing.addColorStop(0, '#2fd4ff')
    wing.addColorStop(1, '#a8fbff')
    ctx.fillStyle = wing
    ctx.beginPath()
    ctx.ellipse(-6, 0, 10, 5.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.restore()
  }

  function draw(ctx, w, h) {
    const scale = h / H
    s.W = w / scale
    ctx.save()
    if (s.shake > 0) ctx.translate(rand(-s.shake, s.shake) * 0.5, rand(-s.shake, s.shake) * 0.5)
    ctx.scale(scale, scale)
    drawSky(ctx)
    drawSkyline(ctx, far, 0.12, GROUND - 22, '#2a1052', 0.5)
    drawSkyline(ctx, near, 0.3, GROUND, '#130827', 0.8)
    for (const p of s.pylons) drawPylon(ctx, p)
    drawGround(ctx)
    for (const p of s.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max)
      ctx.fillStyle = p.color
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
    }
    ctx.globalAlpha = 1
    drawBird(ctx)
    ctx.font = '800 22px -apple-system, Inter, sans-serif'
    ctx.textAlign = 'center'
    for (const p of s.popups) {
      ctx.globalAlpha = Math.min(1, p.life * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fillText('+1', p.x, p.y)
    }
    ctx.globalAlpha = 1
    ctx.restore()
    if (s.flash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${s.flash * 0.7})`
      ctx.fillRect(0, 0, w, h)
    }
  }

  return {
    state: s,
    reset,
    flap,
    frame(dt, ctx, w, h) {
      update(dt)
      draw(ctx, w, h)
    },
  }
}
