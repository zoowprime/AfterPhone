import { useEffect, useRef } from 'react'
import { cutPos, cutRun, cutMinDuration, milkHits, milkMinDuration, shearEnd, shearIn, shearOut } from './animalRules'
import {
  drawBackdrop,
  drawParticles,
  label,
  mixColor,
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
  W,
} from './farmCanvas'

/* =========================================
   FERME — mini-jeux de l'élevage (canvas 960 × 540)
   Ramassage des œufs, traite, tonte, découpe. Les gestes bruts partent au
   serveur, qui rejoue les mêmes règles (animalRules.js) pour le score.
   ========================================= */

export const ANIMAL_HOW = {
  eggs: 'Des œufs apparaissent dans les nids. Clique chaque œuf avant que son anneau ne se vide. Si une poule couve, laisse-la tranquille : la déranger fait perdre des points.',
  milk: 'Les gouttes arrivent sur deux lignes, gauche et droite. Tire sur le bon trayon quand la goutte touche le cercle : clic dans la moitié gauche ou droite de l’image, ou les flèches ← →.',
  shear: 'La tondeuse traverse la toison bande par bande. Appuie (clic maintenu ou barre d’espace) quand elle entre dans la laine, relâche quand elle en sort.',
  butcher: 'Un repère monte et descend sur chaque trait de coupe. Coupe (clic ou espace) quand il passe sur la marque dorée. Cinq coupes, dans l’ordre.',
}

/* ---------- Petits dessins communs ---------- */

function egg(ctx, x, y, s = 1, tint = '#f3e2c4') {
  softShadow(ctx, x, y + 15 * s, 13 * s, 4 * s, 0.35)
  const g = ctx.createRadialGradient(x - 5 * s, y - 7 * s, 2 * s, x, y, 19 * s)
  g.addColorStop(0, '#fffaf0')
  g.addColorStop(0.5, tint)
  g.addColorStop(1, mixColor(tint, '#7a5a3a', 0.45))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(x, y, 12 * s, 16 * s, 0, 0, Math.PI * 2)
  ctx.fill()
}

function straw(ctx, x0, x1, y, seed) {
  const r = rng(seed)
  const g = ctx.createLinearGradient(0, y - 14, 0, y + 10)
  g.addColorStop(0, '#e8c46e')
  g.addColorStop(1, '#a37a35')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, y, (x1 - x0) / 2, 13, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 1.4
  for (let i = 0; i < (x1 - x0) / 2.2; i++) {
    const x = x0 + r() * (x1 - x0)
    const yy = y - 8 + r() * 16
    const a = (r() - 0.5) * 1.4
    ctx.strokeStyle = r() < 0.5 ? 'rgba(255, 236, 170, 0.8)' : 'rgba(140, 100, 40, 0.7)'
    ctx.beginPath()
    ctx.moveTo(x - Math.cos(a) * 9, yy - Math.sin(a) * 4)
    ctx.lineTo(x + Math.cos(a) * 9, yy + Math.sin(a) * 4)
    ctx.stroke()
  }
}

function hen(ctx, x, y, s, now, seed) {
  const russet = seed % 3 !== 0
  const body = russet ? '#b5602a' : '#f1ece2'
  const dark = russet ? '#6e3214' : '#b9b1a2'
  const bob = Math.sin(now / 260 + seed) * 1.5 * s
  ctx.save()
  ctx.translate(x, y + bob)
  ctx.scale(s, s)
  // Queue
  ctx.fillStyle = dark
  for (let k = 0; k < 3; k++) {
    ctx.beginPath()
    ctx.ellipse(22 + k * 3, -18 - k * 6, 6, 14, 0.6 + k * 0.15, 0, Math.PI * 2)
    ctx.fill()
  }
  // Corps
  const g = ctx.createRadialGradient(-6, -14, 4, 0, -4, 34)
  g.addColorStop(0, mixColor(body, '#ffffff', 0.25))
  g.addColorStop(1, dark)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(0, -6, 30, 22, 0, 0, Math.PI * 2)
  ctx.fill()
  // Aile
  ctx.fillStyle = rgba(dark, 0.55)
  ctx.beginPath()
  ctx.ellipse(6, -6, 16, 10, -0.25, 0, Math.PI * 2)
  ctx.fill()
  // Tête
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(-24, -26, 11, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#d8322a'
  ctx.beginPath()
  ctx.arc(-27, -38, 4, 0, Math.PI * 2)
  ctx.arc(-22, -39, 4, 0, Math.PI * 2)
  ctx.arc(-30, -21, 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e8a83a'
  ctx.beginPath()
  ctx.moveTo(-34, -28)
  ctx.lineTo(-42, -25)
  ctx.lineTo(-34, -23)
  ctx.fill()
  ctx.fillStyle = '#1b130c'
  ctx.beginPath()
  ctx.arc(-27, -28, 1.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function flashText(ctx, list, nowMs) {
  for (const f of list) {
    const k = (nowMs - f.born) / 900
    label(ctx, f.text, f.x, f.y - k * 36, { size: 19, weight: 800, color: f.color, alpha: 1 - k })
  }
}

/* =========================================
   ŒUFS
   ========================================= */

const ROWS = [205, 315, 425]
const nestX = (it) => 190 + it.x * 520
const BASKET = { x: 860, y: 440 }

function drawCoop(ctx) {
  softShadow(ctx, 450, 480, 380, 26, 0.45)
  // Parois et toit
  plank(ctx, 120, 120, 660, 360, { base: '#9a6a40', dark: '#5c3a1f', seed: 3 })
  ctx.fillStyle = 'rgba(20, 10, 4, 0.28)'
  ctx.fillRect(120, 120, 660, 360)
  ctx.fillStyle = '#6e2f22'
  ctx.beginPath()
  ctx.moveTo(96, 126)
  ctx.lineTo(450, 60)
  ctx.lineTo(804, 126)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.fillRect(96, 122, 708, 6)
  // Étagères
  ROWS.forEach((y, i) => {
    plank(ctx, 132, y + 8, 636, 16, { base: '#b88454', dark: '#6e4a2c', seed: 10 + i })
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'
    ctx.fillRect(132, y + 24, 636, 8)
    straw(ctx, 140, 760, y, 20 + i)
  })
}

function drawBasket(ctx, count) {
  softShadow(ctx, BASKET.x, BASKET.y + 30, 66, 11, 0.4)
  const g = ctx.createLinearGradient(BASKET.x - 60, 0, BASKET.x + 60, 0)
  g.addColorStop(0, '#8a5a2a')
  g.addColorStop(0.5, '#d29a56')
  g.addColorStop(1, '#7a4c22')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(BASKET.x - 58, BASKET.y - 18)
  ctx.lineTo(BASKET.x + 58, BASKET.y - 18)
  ctx.lineTo(BASKET.x + 44, BASKET.y + 30)
  ctx.lineTo(BASKET.x - 44, BASKET.y + 30)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(70, 40, 14, 0.5)'
  ctx.lineWidth = 1.5
  for (let k = -50; k <= 50; k += 10) {
    ctx.beginPath()
    ctx.moveTo(BASKET.x + k, BASKET.y - 18)
    ctx.lineTo(BASKET.x + k * 0.76, BASKET.y + 30)
    ctx.stroke()
  }
  ctx.strokeStyle = '#8a5a2a'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.ellipse(BASKET.x, BASKET.y - 18, 52, 42, 0, Math.PI, 0)
  ctx.stroke()
  label(ctx, String(count), BASKET.x, BASKET.y + 8, { size: 20, weight: 800 })
}

export function EggsPlay({ p, onDone }) {
  const t0 = useRef(performance.now())
  const gestures = useRef([])
  const got = useRef(new Set())
  const flying = useRef([])
  const flash = useRef([])
  const parts = useRef([])
  const count = useRef(0)
  const done = useRef(false)

  const onDown = (e) => {
    e.preventDefault()
    if (done.current) return
    const t = Math.round(performance.now() - t0.current)
    const pos = toCanvas(e.currentTarget, e)
    let best = null
    let bestD = Infinity
    for (const it of p.list) {
      if (got.current.has(it.id) || t < it.at || t > it.at + it.life) continue
      const d = Math.hypot(pos.x - nestX(it), pos.y - (ROWS[it.lane] - 16))
      if (d < 40 && d < bestD) {
        best = it
        bestD = d
      }
    }
    if (!best) return
    gestures.current.push([t, best.id])
    got.current.add(best.id)
    const now = performance.now()
    const x = nestX(best)
    const y = ROWS[best.lane] - 16
    if (best.ripe) {
      count.current += 1
      flying.current.push({ x, y, born: now })
      flash.current.push({ x, y: y - 30, text: 'Un œuf !', color: '#fff2b8', born: now })
    } else {
      flash.current.push({ x, y: y - 40, text: 'Elle couve !', color: '#ffab9a', born: now })
      for (let k = 0; k < 14; k++) parts.current.push({ x, y: y - 10, vx: (Math.random() - 0.5) * 220, vy: -120 - Math.random() * 120, g: 260, drag: 1.5, size: 3 + Math.random() * 3, color: best.id % 3 ? '#c9773e' : '#f6f1e6', life: 1, max: 1 })
    }
  }

  const ref = useFarmCanvas((ctx, nowMs, dt) => {
    const t = nowMs - t0.current
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone(gestures.current)
    }
    drawBackdrop(ctx, 'yard')
    drawCoop(ctx)
    for (const it of p.list) {
      if (got.current.has(it.id) || t < it.at || t > it.at + it.life) continue
      const x = nestX(it)
      const y = ROWS[it.lane] - 16
      const left = it.at + it.life - t
      const pop = Math.min(1, (t - it.at) / 180)
      ctx.globalAlpha = Math.min(1, left / 250)
      if (it.ripe) egg(ctx, x, y, 0.7 + 0.3 * pop, it.id % 4 === 0 ? '#e7c9a0' : '#f3e2c4')
      else hen(ctx, x, y + 6, 0.85, nowMs, it.id)
      ctx.strokeStyle = 'rgba(255, 248, 220, 0.75)'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + (left / it.life) * Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    flying.current = flying.current.filter((f) => nowMs - f.born < 600)
    for (const f of flying.current) {
      const k = (nowMs - f.born) / 600
      egg(ctx, f.x + (BASKET.x - f.x) * k, f.y + (BASKET.y - 24 - f.y) * k - Math.sin(k * Math.PI) * 110, 1 - 0.3 * k)
    }
    drawBasket(ctx, count.current)
    stepParticles(parts.current, dt)
    drawParticles(ctx, parts.current)
    flash.current = flash.current.filter((f) => nowMs - f.born < 900)
    flashText(ctx, flash.current, nowMs)
    motes(ctx, nowMs)
    vignette(ctx)
    pill(ctx, 'Ramasse les œufs, pas les poules', 480, 34)
    timeBar(ctx, 1 - Math.min(1, t / p.duration), { y: 66 })
  })
  return <canvas ref={ref} className="pn-farm-canvas" onPointerDown={onDown} />
}

/* =========================================
   TRAITE
   ========================================= */

const COW = { x: 520, y: 290 }
const TEATS = [
  { x: 548, y: 402 },
  { x: 584, y: 404 },
]
const PAIL = { x: 566, y: 470 }
const TRACK = { hit: 170, y: [118, 168], ahead: 1700, end: 900 }

function drawCow(ctx, now, pull) {
  const { x, y } = COW
  softShadow(ctx, x, 470, 250, 20, 0.45)
  // Pattes
  ctx.fillStyle = '#e9e3d8'
  for (const lx of [-160, -110, 110, 160]) {
    roundRect(ctx, x + lx - 14, y + 50, 28, 120, 10)
    ctx.fill()
    ctx.fillStyle = '#2a211b'
    roundRect(ctx, x + lx - 15, y + 160, 30, 14, 5)
    ctx.fill()
    ctx.fillStyle = '#e9e3d8'
  }
  // Corps
  const g = ctx.createLinearGradient(0, y - 80, 0, y + 80)
  g.addColorStop(0, '#fbf8f2')
  g.addColorStop(1, '#cfc6b6')
  ctx.fillStyle = g
  roundRect(ctx, x - 200, y - 78, 400, 150, 70)
  ctx.fill()
  // Taches
  ctx.save()
  roundRect(ctx, x - 200, y - 78, 400, 150, 70)
  ctx.clip()
  ctx.fillStyle = '#231b17'
  const spots = [[-120, -40, 60, 42], [30, -60, 70, 36], [130, 10, 50, 46], [-30, 30, 44, 30]]
  for (const [dx, dy, rx, ry] of spots) {
    ctx.beginPath()
    ctx.ellipse(x + dx, y + dy, rx, ry, 0.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  // Queue
  ctx.strokeStyle = '#d9d1c2'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(x + 196, y - 50)
  ctx.quadraticCurveTo(x + 230 + Math.sin(now / 500) * 10, y + 20, x + 214, y + 100)
  ctx.stroke()
  ctx.fillStyle = '#231b17'
  ctx.beginPath()
  ctx.ellipse(x + 214, y + 106, 7, 14, 0, 0, Math.PI * 2)
  ctx.fill()
  // Tête
  const hx = x - 236
  const hy = y - 44 + Math.sin(now / 900) * 3
  ctx.fillStyle = '#efe9df'
  ctx.beginPath()
  ctx.ellipse(hx, hy, 46, 58, -0.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#231b17'
  ctx.beginPath()
  ctx.ellipse(hx + 14, hy - 22, 22, 26, 0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e6a8a0'
  ctx.beginPath()
  ctx.ellipse(hx - 14, hy + 38, 32, 22, -0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#6b3f3a'
  ctx.beginPath()
  ctx.arc(hx - 26, hy + 36, 4, 0, Math.PI * 2)
  ctx.arc(hx - 4, hy + 40, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1b130c'
  ctx.beginPath()
  ctx.arc(hx - 18, hy - 10, 4.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#d9cbb1'
  ctx.beginPath()
  ctx.moveTo(hx + 8, hy - 52)
  ctx.quadraticCurveTo(hx + 30, hy - 78, hx + 40, hy - 70)
  ctx.quadraticCurveTo(hx + 26, hy - 60, hx + 20, hy - 46)
  ctx.fill()
  // Pis et trayons
  const ug = ctx.createRadialGradient(566, 372, 6, 566, 380, 44)
  ug.addColorStop(0, '#f6c2bb')
  ug.addColorStop(1, '#d48c86')
  ctx.fillStyle = ug
  ctx.beginPath()
  ctx.ellipse(566, 378, 46, 26, 0, 0, Math.PI * 2)
  ctx.fill()
  TEATS.forEach((tt, i) => {
    const k = Math.max(0, 1 - (now - pull[i]) / 200)
    ctx.fillStyle = '#e0a29b'
    roundRect(ctx, tt.x - 6, tt.y - 18, 12, 24 + k * 8, 6)
    ctx.fill()
  })
}

function drawPail(ctx, level) {
  const { x, y } = PAIL
  softShadow(ctx, x, y + 34, 50, 9, 0.4)
  const g = ctx.createLinearGradient(x - 46, 0, x + 46, 0)
  g.addColorStop(0, '#7e8a94')
  g.addColorStop(0.45, '#dfe6ea')
  g.addColorStop(1, '#6d7880')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(x - 46, y - 30)
  ctx.lineTo(x + 46, y - 30)
  ctx.lineTo(x + 36, y + 34)
  ctx.lineTo(x - 36, y + 34)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#4a545b'
  ctx.beginPath()
  ctx.ellipse(x, y - 30, 46, 10, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fbf8f0'
  ctx.beginPath()
  ctx.ellipse(x, y - 30, 42 * (0.4 + 0.6 * level), 8 * (0.4 + 0.6 * level), 0, 0, Math.PI * 2)
  ctx.globalAlpha = Math.min(1, level * 3)
  ctx.fill()
  ctx.globalAlpha = 1
}

function drawTrack(ctx, p, t, results) {
  ctx.fillStyle = 'rgba(28, 20, 12, 0.5)'
  roundRect(ctx, 110, 92, 780, 102, 18)
  ctx.fill()
  ;['Gauche', 'Droite'].forEach((name, side) => {
    const y = TRACK.y[side]
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.18)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(TRACK.hit, y)
    ctx.lineTo(880, y)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255, 236, 170, 0.9)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(TRACK.hit, y, 17, 0, Math.PI * 2)
    ctx.stroke()
    label(ctx, side ? '→' : '←', 132, y + 1, { size: 18, weight: 800 })
    void name
  })
  p.list.forEach((b, i) => {
    if (results[i] !== undefined) return
    const dtb = b.t - t
    if (dtb > TRACK.ahead || dtb < -p.tolerance) return
    const x = TRACK.hit + (dtb / TRACK.ahead) * (880 - TRACK.hit)
    const y = TRACK.y[b.side]
    const g = ctx.createRadialGradient(x - 3, y - 5, 1, x, y, 13)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(1, '#d8dde2')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(x, y - 15)
    ctx.quadraticCurveTo(x + 11, y, x, y + 11)
    ctx.quadraticCurveTo(x - 11, y, x, y - 15)
    ctx.fill()
  })
}

export function MilkPlay({ p, onDone }) {
  const t0 = useRef(performance.now())
  const gestures = useRef([])
  const results = useRef({}) // index du battement → points (affichage)
  const pull = useRef([-1e9, -1e9])
  const parts = useRef([])
  const flash = useRef([])
  const level = useRef(0)
  const done = useRef(false)

  const press = (side) => {
    if (done.current) return
    const now = performance.now()
    const t = Math.round(now - t0.current)
    gestures.current.push([t, side])
    pull.current[side] = now
    // Aperçu local : même calcul que le serveur
    const { points } = milkHits(p, gestures.current)
    let gained = 0
    points.forEach((pt, i) => {
      if (pt > 0 && results.current[i] === undefined) {
        results.current[i] = pt
        gained = pt
      }
    })
    level.current = Object.values(results.current).reduce((s, x) => s + x, 0) / p.list.length
    const tt = TEATS[side]
    if (gained > 0) {
      for (let k = 0; k < 9; k++) parts.current.push({ x: tt.x, y: tt.y + 8, vx: (PAIL.x - tt.x) * 1.6 + (Math.random() - 0.5) * 20, vy: 120 + Math.random() * 60, g: 900, size: 2.4, color: '#fbf8f0', life: 0.5, max: 0.5, killY: PAIL.y - 28 })
      flash.current.push({ x: side ? 700 : 420, y: 330, text: gained >= 0.95 ? 'Parfait' : 'Bien', color: '#fff2b8', born: now })
    } else {
      flash.current.push({ x: side ? 700 : 420, y: 330, text: 'Raté', color: '#ffab9a', born: now })
    }
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat) return
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') press(0)
      else if (e.key === 'ArrowRight' || e.key === 'd') press(1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const onDown = (e) => {
    e.preventDefault()
    press(toCanvas(e.currentTarget, e).x < W / 2 ? 0 : 1)
  }

  const ref = useFarmCanvas((ctx, nowMs, dt) => {
    const t = nowMs - t0.current
    const last = p.list[p.list.length - 1].t
    if (t > Math.max(last + TRACK.end, milkMinDuration(p) + 600) && !done.current) {
      done.current = true
      onDone(gestures.current)
    }
    // Les gouttes manquées disparaissent de la piste
    p.list.forEach((b, i) => {
      if (results.current[i] === undefined && t > b.t + p.tolerance) results.current[i] = 0
    })
    drawBackdrop(ctx, 'yard')
    drawCow(ctx, nowMs, pull.current)
    // Tabouret
    plank(ctx, 640, 440, 90, 14, { base: '#a7774a', dark: '#6e4a2c', seed: 8 })
    drawPail(ctx, level.current)
    stepParticles(parts.current, dt)
    drawParticles(ctx, parts.current)
    drawTrack(ctx, p, t, results.current)
    flash.current = flash.current.filter((f) => nowMs - f.born < 900)
    flashText(ctx, flash.current, nowMs)
    motes(ctx, nowMs)
    vignette(ctx)
    pill(ctx, 'Gauche ou droite, au rythme des gouttes', 480, 40)
  })
  return <canvas ref={ref} className="pn-farm-canvas" onPointerDown={onDown} />
}

/* =========================================
   TONTE
   ========================================= */

const PATH = { x0: 200, x1: 760 }
const STRIP = { top: 196, h: 34 }
const stripY = (i) => STRIP.top + i * STRIP.h + STRIP.h / 2
const pathX = (f) => PATH.x0 + f * (PATH.x1 - PATH.x0)

function drawSheepBody(ctx, now) {
  softShadow(ctx, 480, 468, 250, 20, 0.45)
  ctx.fillStyle = '#2a211b'
  for (const lx of [-150, -100, 100, 150]) {
    roundRect(ctx, 480 + lx - 11, 380, 22, 86, 8)
    ctx.fill()
  }
  // Tête
  const hy = 250 + Math.sin(now / 800) * 3
  ctx.fillStyle = '#2f2620'
  ctx.beginPath()
  ctx.ellipse(196, hy, 40, 52, -0.35, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(222, hy - 40, 26, 9, -0.6, 0, Math.PI * 2)
  ctx.ellipse(166, hy - 34, 26, 9, 0.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#f6efe0'
  ctx.beginPath()
  ctx.arc(184, hy - 8, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1b130c'
  ctx.beginPath()
  ctx.arc(183, hy - 8, 2.6, 0, Math.PI * 2)
  ctx.fill()
}

// Toison : un corps arrondi couvert de laine ; ce qui passe sous la tondeuse
// (appui maintenu) laisse voir la peau. Les drapeaux dorés marquent l'entrée
// et la sortie de la laine comptées par le serveur.
const BODY = { x: 482, y: 298, rx: 250, ry: 116 }

function drawFleece(ctx, p, shorn, active) {
  const r = rng(42)
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(BODY.x, BODY.y, BODY.rx, BODY.ry, 0, 0, Math.PI * 2)
  ctx.clip()
  // Peau (rose pâle, ombrée en bas)
  const skin = ctx.createLinearGradient(0, BODY.y - BODY.ry, 0, BODY.y + BODY.ry)
  skin.addColorStop(0, '#f6dccb')
  skin.addColorStop(1, '#c99a86')
  ctx.fillStyle = skin
  ctx.fillRect(BODY.x - BODY.rx, BODY.y - BODY.ry, BODY.rx * 2, BODY.ry * 2)
  for (let i = 0; i < p.list.length; i++) {
    const y = stripY(i)
    const v = (y - BODY.y) / BODY.ry
    const hw = BODY.rx * Math.sqrt(Math.max(0, 1 - v * v)) + 12
    for (let x = BODY.x - hw; x < BODY.x + hw; x += 10) {
      const yy = y + (r() - 0.5) * 14
      const rad = 12 + r() * 7
      if (shorn[i].some(([u, w]) => x >= u - 4 && x <= w + 4)) continue
      const shade = 0.25 + 0.75 * (1 - (yy - (BODY.y - BODY.ry)) / (BODY.ry * 2))
      const g = ctx.createRadialGradient(x - 4, yy - 5, 2, x, yy, rad)
      g.addColorStop(0, '#fffdf6')
      g.addColorStop(1, mixColor('#bfb29c', '#e8dfcf', shade))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, yy, rad, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
  // Contour moelleux
  ctx.strokeStyle = 'rgba(255, 253, 246, 0.5)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.ellipse(BODY.x, BODY.y, BODY.rx, BODY.ry, 0, 0, Math.PI * 2)
  ctx.stroke()
  if (active >= 0) {
    const s = p.list[active]
    const y = stripY(active)
    ctx.strokeStyle = 'rgba(255, 236, 170, 0.9)'
    ctx.setLineDash([6, 6])
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(PATH.x0, y)
    ctx.lineTo(PATH.x1, y)
    ctx.stroke()
    ctx.setLineDash([])
    for (const fx of [pathX(s.a), pathX(s.b)]) {
      ctx.fillStyle = '#ffe08a'
      ctx.strokeStyle = 'rgba(60, 40, 10, 0.6)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(fx, y - 12)
      ctx.lineTo(fx + 8, y - 24)
      ctx.lineTo(fx - 8, y - 24)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }
}

function drawClipper(ctx, x, y, on, now) {
  const buzz = on ? Math.sin(now / 12) * 1.5 : 0
  ctx.save()
  ctx.translate(x, y + buzz)
  softShadow(ctx, 0, 26, 30, 6, 0.35)
  const g = ctx.createLinearGradient(0, -20, 0, 20)
  g.addColorStop(0, '#5b6670')
  g.addColorStop(1, '#262c31')
  ctx.fillStyle = g
  roundRect(ctx, -10, -22, 64, 30, 12)
  ctx.fill()
  ctx.fillStyle = on ? '#9be07a' : '#8a949c'
  ctx.beginPath()
  ctx.arc(40, -7, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#c9d1d7'
  roundRect(ctx, -24, -18, 18, 24, 3)
  ctx.fill()
  ctx.strokeStyle = '#7d878f'
  ctx.lineWidth = 1.5
  for (let k = -16; k <= 4; k += 4) {
    ctx.beginPath()
    ctx.moveTo(-26, k)
    ctx.lineTo(-20, k)
    ctx.stroke()
  }
  ctx.restore()
}

export function ShearPlay({ p, onDone }) {
  const t0 = useRef(performance.now())
  const gestures = useRef([])
  const holding = useRef(null)
  const shorn = useRef(p.list.map(() => []))
  const parts = useRef([])
  const done = useRef(false)

  const down = () => {
    if (done.current || holding.current !== null) return
    holding.current = Math.round(performance.now() - t0.current)
  }
  const up = () => {
    if (holding.current === null) return
    gestures.current.push([holding.current, Math.round(performance.now() - t0.current)])
    holding.current = null
  }

  useEffect(() => {
    const kd = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) down()
      }
    }
    const ku = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        up()
      }
    }
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('pointerup', up)
    }
  })

  const ref = useFarmCanvas((ctx, nowMs, dt) => {
    const t = nowMs - t0.current
    const end = shearEnd(p)
    if (t > end + 600 && !done.current) {
      up()
      done.current = true
      onDone(gestures.current)
    }
    const active = p.list.findIndex((s) => t >= s.start - p.gap && t <= s.start + s.dur)
    drawBackdrop(ctx, 'yard')
    drawSheepBody(ctx, nowMs)
    // Clipper sur la bande en cours
    let cx = PATH.x0
    let cy = stripY(Math.max(0, active))
    if (active >= 0) {
      const s = p.list[active]
      const f = Math.max(0, Math.min(1, (t - s.start) / s.dur))
      cx = pathX(f)
      cy = stripY(active)
      const on = holding.current !== null
      if (on && t >= s.start) {
        // Ce qui passe sous la tondeuse est tondu (dans la laine)
        const list = shorn.current[active]
        const lastSeg = list[list.length - 1]
        if (lastSeg && lastSeg.open) lastSeg[1] = cx
        else list.push(Object.assign([cx, cx], { open: true }))
        if (cx > pathX(s.a) && cx < pathX(s.b) && Math.random() < dt * 30) {
          parts.current.push({ x: cx - 10, y: cy, vx: -40 - Math.random() * 60, vy: -30 - Math.random() * 40, g: 300, drag: 2, size: 5 + Math.random() * 5, color: '#f3ece0', soft: true, life: 1.2, max: 1.2, floor: 455 })
        }
      } else {
        const lastSeg = shorn.current[active][shorn.current[active].length - 1]
        if (lastSeg) lastSeg.open = false
      }
    }
    drawFleece(ctx, p, shorn.current, active)
    stepParticles(parts.current, dt)
    drawParticles(ctx, parts.current)
    if (active >= 0) drawClipper(ctx, cx, cy, holding.current !== null, nowMs)
    motes(ctx, nowMs)
    vignette(ctx)
    pill(ctx, active < 0 ? 'Tonte terminée' : `Bande ${active + 1} / ${p.list.length} : appuie dans la laine, relâche à la sortie`, 480, 40)
    timeBar(ctx, 1 - Math.min(1, t / end), { y: 72 })
    void shearIn
    void shearOut
  })
  return <canvas ref={ref} className="pn-farm-canvas" onPointerDown={(e) => { e.preventDefault(); down() }} />
}

/* =========================================
   DÉCOUPE (pièce de viande sur le billot, sans rien de sanglant)
   ========================================= */

const MEAT = {
  vache: { base: '#b8453c', fat: '#f4e3d0' },
  cochon: { base: '#e39a8e', fat: '#fbeee2' },
  mouton: { base: '#a8483a', fat: '#f2e2cc' },
  poule: { base: '#f0c7a6', fat: '#fff1e2' },
}
const CUT_X = [300, 390, 480, 570, 660]
const LINE = { top: 262, bottom: 408 }

function drawBlock(ctx) {
  softShadow(ctx, 480, 486, 360, 22, 0.5)
  plank(ctx, 130, 400, 700, 70, { base: '#c79a62', dark: '#7a5330', seed: 5 })
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
  ctx.fillRect(130, 452, 700, 18)
  const g = ctx.createLinearGradient(0, 230, 0, 420)
  g.addColorStop(0, '#e2bb84')
  g.addColorStop(1, '#a87a48')
  ctx.fillStyle = g
  roundRect(ctx, 150, 236, 660, 178, 16)
  ctx.fill()
  ctx.strokeStyle = 'rgba(90, 60, 30, 0.25)'
  ctx.lineWidth = 1
  for (let y = 246; y < 410; y += 9) {
    ctx.beginPath()
    ctx.moveTo(160, y)
    ctx.bezierCurveTo(400, y + 4, 560, y - 4, 800, y + 2)
    ctx.stroke()
  }
}

function drawMeat(ctx, species, cuts) {
  const c = MEAT[species] || MEAT.vache
  // Chaque morceau se décale un peu quand il est coupé
  const edges = [240, ...CUT_X, 720]
  for (let k = 0; k < edges.length - 1; k++) {
    const shift = cuts.filter((x) => x !== null).length > 0 ? cuts.slice(0, k).filter((x) => x !== null).length * 6 : 0
    const x0 = edges[k] + shift
    const x1 = edges[k + 1] + shift
    ctx.save()
    ctx.beginPath()
    ctx.rect(x0, 240, x1 - x0 - (cuts[k] !== null && k < CUT_X.length ? 2 : 0), 180)
    ctx.clip()
    ctx.translate(shift, 0)
    const g = ctx.createRadialGradient(470, 300, 20, 480, 330, 260)
    g.addColorStop(0, mixColor(c.base, '#ffffff', 0.12))
    g.addColorStop(1, mixColor(c.base, '#3a1610', 0.3))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(250, 330)
    ctx.bezierCurveTo(250, 262, 340, 252, 480, 256)
    ctx.bezierCurveTo(640, 252, 714, 272, 712, 330)
    ctx.bezierCurveTo(714, 392, 640, 404, 480, 402)
    ctx.bezierCurveTo(330, 404, 250, 392, 250, 330)
    ctx.fill()
    // Gras et persillé
    ctx.strokeStyle = rgba(c.fat, 0.8)
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(258, 300)
    ctx.bezierCurveTo(340, 268, 600, 262, 706, 300)
    ctx.stroke()
    const r = rng(9)
    ctx.lineWidth = 1.6
    ctx.strokeStyle = rgba(c.fat, 0.55)
    for (let i = 0; i < 26; i++) {
      const x = 280 + r() * 410
      const y = 300 + r() * 90
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 10 + r() * 14, y - 6 + r() * 12, x + 24 + r() * 16, y + (r() - 0.5) * 10)
      ctx.stroke()
    }
    ctx.restore()
  }
}

function drawKnife(ctx, x, y, now, slicing) {
  ctx.save()
  ctx.translate(x, y)
  const dy = slicing ? Math.sin(Math.min(1, slicing) * Math.PI) * 30 : 0
  ctx.translate(0, dy)
  const g = ctx.createLinearGradient(-6, -90, 6, -10)
  g.addColorStop(0, '#f3f6f8')
  g.addColorStop(1, '#9aa4ab')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(-3, -6)
  ctx.lineTo(18, -10)
  ctx.lineTo(16, -86)
  ctx.lineTo(-3, -86)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#3a2a1e'
  roundRect(ctx, -6, -140, 24, 56, 6)
  ctx.fill()
  ctx.fillStyle = '#c9b08a'
  ctx.beginPath()
  ctx.arc(6, -124, 2.5, 0, Math.PI * 2)
  ctx.arc(6, -100, 2.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  void now
}

export function CutPlay({ p, species, onDone }) {
  const t0 = useRef(performance.now())
  const presses = useRef([])
  const flash = useRef([])
  const done = useRef(false)

  const cut = () => {
    if (done.current) return
    presses.current.push(Math.round(performance.now() - t0.current))
    const run = cutRun(p, presses.current)
    const last = [...run].reverse().find((c) => c.t !== null)
    if (last) {
      const i = run.indexOf(last)
      flash.current.push({ x: CUT_X[i], y: 230, text: last.pts >= 0.95 ? 'Net !' : last.pts >= 0.5 ? 'Bien' : 'De travers', color: last.pts >= 0.5 ? '#fff2b8' : '#ffab9a', born: performance.now() })
    }
  }

  useEffect(() => {
    const kd = (e) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        cut()
      }
    }
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  })

  const ref = useFarmCanvas((ctx, nowMs) => {
    const t = nowMs - t0.current
    const run = cutRun(p, presses.current)
    // Trait en cours : le premier non coupé dont le départ est passé
    let active = -1
    for (let i = 0; i < run.length; i++) {
      if (run[i].t === null && t >= run[i].start && t <= run[i].start + p.timeout) {
        active = i
        break
      }
    }
    const finished = run.every((c) => c.t !== null || t > c.start + p.timeout)
    const lastT = Math.max(0, ...run.map((c) => c.t || 0))
    if (finished && t > Math.max(lastT + 900, cutMinDuration(p) + 700) && !done.current) {
      done.current = true
      onDone(presses.current)
    }
    drawBackdrop(ctx, 'yard')
    drawBlock(ctx)
    drawMeat(ctx, species, run.map((c) => c.t))
    run.forEach((c, i) => {
      const x = CUT_X[i] + run.slice(0, i).filter((r) => r.t !== null).length * 6
      if (c.t !== null) return
      ctx.strokeStyle = i === active ? 'rgba(255, 248, 220, 0.95)' : 'rgba(255, 248, 220, 0.35)'
      ctx.setLineDash([7, 7])
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, LINE.top)
      ctx.lineTo(x, LINE.bottom)
      ctx.stroke()
      ctx.setLineDash([])
      if (i === active) {
        const ty = LINE.top + p.list[i].target * (LINE.bottom - LINE.top)
        const tol = p.perfect * (LINE.bottom - LINE.top)
        ctx.fillStyle = 'rgba(255, 210, 110, 0.85)'
        roundRect(ctx, x - 16, ty - Math.max(4, tol), 32, Math.max(8, tol * 2), 4)
        ctx.fill()
        const my = LINE.top + cutPos(p, i, t - c.start) * (LINE.bottom - LINE.top)
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.moveTo(x + 22, my)
        ctx.lineTo(x + 36, my - 8)
        ctx.lineTo(x + 36, my + 8)
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(x - 22, my)
        ctx.lineTo(x - 36, my - 8)
        ctx.lineTo(x - 36, my + 8)
        ctx.fill()
        drawKnife(ctx, x - 6, LINE.top - 6, nowMs, 0)
      }
    })
    // Couteau qui descend juste après une coupe
    const recent = run.map((c, i) => ({ ...c, i })).filter((c) => c.t !== null && t - c.t < 350)
    for (const c of recent) drawKnife(ctx, CUT_X[c.i] - 6 + run.slice(0, c.i).filter((r) => r.t !== null).length * 6, LINE.top - 6, nowMs, (t - c.t) / 350)
    flash.current = flash.current.filter((f) => nowMs - f.born < 900)
    flashText(ctx, flash.current, nowMs)
    motes(ctx, nowMs)
    vignette(ctx)
    const n = run.filter((c) => c.t !== null).length
    pill(ctx, finished ? 'Découpe terminée' : `Coupe ${Math.min(n + 1, run.length)} / ${run.length} : quand le repère passe sur la marque`, 480, 40)
  })
  return <canvas ref={ref} className="pn-farm-canvas" onPointerDown={(e) => { e.preventDefault(); cut() }} />
}
