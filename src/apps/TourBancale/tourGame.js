/* =========================================
   TOUR BANCALE — MOTEUR DU JEU (canvas)
   -----------------------------------------
   Des pièces de 4 cases descendent du ciel. Le joueur les déplace et les
   tourne ; dès qu'une pièce touche la tour, la physique prend le relais
   (physics.js) : elle peut glisser, pencher, tout faire tomber.
   - 3 vies : une pièce qui tombe de l'île coûte une vie.
   - Score = hauteur maximale atteinte par la tour (en mètres, 1 case = 1 m).
   - Les pièces très bas dans la tour, immobiles depuis longtemps, sont
     « figées » pour garder le jeu fluide.
   Repère : x de 0 à 12 (largeur de l'écran), y vers le bas, sol de l'île à y = 0.
   ========================================= */

import {
  addBody,
  createBody,
  createWorld,
  makeStatic,
  overlapsWorld,
  removeBody,
  setAngle,
  setPosition,
  step,
  worldBox,
} from './physics'
import { thud, tone } from '../games/sfx'

const VIEW_W = 12
const ISLAND_HALF = 2.5
const LIVES = 3
const FIXED_DT = 1 / 60
const MILESTONE = 5

const SHAPES = {
  I: { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: '#5ff3ff', dark: '#138ea8' },
  O: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], color: '#ffd84a', dark: '#b8861a' },
  T: { cells: [[0, 0], [1, 0], [2, 0], [1, 1]], color: '#b26bff', dark: '#5d26b8' },
  L: { cells: [[0, 0], [0, 1], [0, 2], [1, 2]], color: '#ff9f43', dark: '#b85a12' },
  J: { cells: [[1, 0], [1, 1], [1, 2], [0, 2]], color: '#5b86ff', dark: '#2440a8' },
  S: { cells: [[1, 0], [2, 0], [0, 1], [1, 1]], color: '#4dff9a', dark: '#14995a' },
  Z: { cells: [[0, 0], [1, 0], [1, 1], [2, 1]], color: '#ff4fd8', dark: '#a0168a' },
}

const rand = (a, b) => a + Math.random() * (b - a)

function shapeParts(type) {
  const cells = SHAPES[type].cells
  const maxX = Math.max(...cells.map((c) => c[0]))
  const maxY = Math.max(...cells.map((c) => c[1]))
  return cells.map(([cx, cy]) => ({ lx: cx - maxX / 2, ly: cy - maxY / 2, hx: 0.5, hy: 0.5 }))
}

export function createTourGame({ onHeight, onLives, onOver, onMilestone }) {
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random() * VIEW_W, y: rand(-120, 0), r: rand(0.03, 0.08), t: rand(0, 6) }))
  const clouds = Array.from({ length: 14 }, (_, i) => ({ x: rand(-2, VIEW_W + 2), y: -4 - i * 7 - rand(0, 4), w: rand(2.5, 5), speed: rand(0.15, 0.45) }))
  const hills = Array.from({ length: 9 }, (_, i) => ({ x: i * 2.2 - 3, h: rand(2, 5), w: rand(3, 5) }))

  const s = {}

  function reset() {
    Object.assign(s, {
      phase: 'ready',
      world: createWorld({ gravity: 22 }),
      time: 0,
      acc: 0,
      bag: [],
      next: null,
      active: null,
      spawnIn: 0.4,
      lives: LIVES,
      pieces: 0,
      towerTop: 0,
      maxHeight: 0,
      milestone: 0,
      camTop: null,
      viewH: 20,
      scale: 30,
      particles: [],
      popups: [],
      shake: 0,
      hurt: 0,
      fast: false,
      ghostY: null,
    })
    const island = createBody({
      x: VIEW_W / 2,
      y: 0.75,
      parts: [{ lx: 0, ly: 0, hx: ISLAND_HALF, hy: 0.75 }],
      isStatic: true,
      friction: 0.9,
      data: { island: true },
    })
    addBody(s.world, island)
    s.next = takeFromBag()
  }

  function takeFromBag() {
    if (!s.bag.length) {
      s.bag = Object.keys(SHAPES)
      for (let i = s.bag.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[s.bag[i], s.bag[j]] = [s.bag[j], s.bag[i]]
      }
    }
    return s.bag.pop()
  }

  // Juste sous les infos du haut, mais pas trop loin au-dessus de la tour
  const spawnY = () => Math.max(s.camTop + 110 / s.scale + 1.2, s.towerTop - 9)

  function spawn() {
    const type = s.next
    s.next = takeFromBag()
    const body = createBody({
      x: VIEW_W / 2,
      y: spawnY(),
      parts: shapeParts(type),
      friction: 0.8,
      data: { type, still: 0, born: s.time, landed: false },
    })
    s.active = { body, targetX: body.x, drawAngle: 0, pop: 0 }
    if (overlapsWorld(s.world, body)) {
      // Plus de place en haut (rare) : la pièce est lâchée telle quelle
      release()
    }
  }

  function fallSpeed() {
    return Math.min(4.6, 1.9 + s.pieces * 0.05)
  }

  function release() {
    const a = s.active
    if (!a) return
    a.body.vy = Math.min(s.fast ? 6 : fallSpeed(), 6)
    a.body.data.released = s.time
    addBody(s.world, a.body)
    s.active = null
    s.pieces += 1
    s.spawnIn = 0.45
    tone({ freq: 180, to: 120, dur: 0.12, type: 'triangle', vol: 0.12 })
    navigator.vibrate?.(12)
    const box = a.body.aabb
    for (let i = 0; i < 8; i += 1) {
      s.particles.push({
        x: rand(box.minX, box.maxX),
        y: box.maxY,
        vx: rand(-2.5, 2.5),
        vy: rand(-2.5, -0.5),
        life: rand(0.3, 0.6),
        max: 0.6,
        size: rand(0.08, 0.16),
        color: SHAPES[a.body.data.type].color,
      })
    }
  }

  /* ---------- Commandes du joueur ---------- */

  function start() {
    if (s.phase === 'ready') s.phase = 'play'
  }

  function move(dir) {
    if (s.phase !== 'play' || !s.active) return
    const a = s.active
    a.targetX = Math.max(0.5, Math.min(VIEW_W - 0.5, a.targetX + dir))
    tone({ freq: 660, dur: 0.04, type: 'square', vol: 0.025 })
  }

  function dragTo(x) {
    if (s.phase !== 'play' || !s.active) return
    s.active.targetX = Math.max(0.5, Math.min(VIEW_W - 0.5, x))
  }

  function rotate() {
    if (s.phase !== 'play' || !s.active) return
    const a = s.active
    const b = a.body
    const oldAngle = b.angle
    const oldX = b.x
    setAngle(b, oldAngle + Math.PI / 2)
    // Petits décalages si la rotation coince contre la tour
    for (const kick of [0, 0.5, -0.5, 1, -1]) {
      setPosition(b, oldX + kick, b.y)
      if (!overlapsWorld(s.world, b)) {
        a.targetX += kick
        a.pop = 1
        tone({ freq: 760, to: 990, dur: 0.07, type: 'triangle', vol: 0.06 })
        return
      }
    }
    setAngle(b, oldAngle)
    setPosition(b, oldX, b.y)
  }

  function setFast(on) {
    s.fast = Boolean(on)
  }

  /* ---------- Mise à jour ---------- */

  function updateActive(dt) {
    const a = s.active
    const b = a.body
    a.pop = Math.max(0, a.pop - dt * 5)
    // Animation douce de la rotation
    let diff = b.angle - a.drawAngle
    a.drawAngle += diff * Math.min(1, dt * 22)
    diff = b.angle - a.drawAngle
    if (Math.abs(diff) < 0.001) a.drawAngle = b.angle

    // Déplacement horizontal vers la cible, par petits pas (bloqué par la tour)
    const dx = a.targetX - b.x
    if (Math.abs(dx) > 0.001) {
      const want = Math.sign(dx) * Math.min(Math.abs(dx), Math.max(dt * 18, Math.abs(dx) * Math.min(1, dt * 16)))
      const steps = Math.ceil(Math.abs(want) / 0.1)
      for (let i = 0; i < steps; i += 1) {
        const x = b.x + want / steps
        const oldX = b.x
        setPosition(b, x, b.y)
        if (overlapsWorld(s.world, b)) {
          setPosition(b, oldX, b.y)
          a.targetX = oldX
          break
        }
      }
    }

    // Descente
    const fall = (s.fast ? 16 : fallSpeed()) * dt
    const steps = Math.max(1, Math.ceil(fall / 0.08))
    for (let i = 0; i < steps; i += 1) {
      const oldY = b.y
      setPosition(b, b.x, b.y + fall / steps)
      if (overlapsWorld(s.world, b)) {
        setPosition(b, b.x, oldY)
        release()
        return
      }
    }
    // Pièce lâchée à côté de l'île : elle tombe pour de bon
    if (b.aabb.minY > 1.5) release()
  }

  function computeGhost() {
    const b = s.active?.body
    if (!b) {
      s.ghostY = null
      return
    }
    const startY = b.y
    let y = startY
    for (let i = 0; i < 200; i += 1) {
      setPosition(b, b.x, y + 0.2)
      if (overlapsWorld(s.world, b) || b.aabb.minY > 1.5) break
      y += 0.2
    }
    setPosition(b, b.x, startY)
    s.ghostY = y
  }

  function loseLife(body) {
    s.lives -= 1
    s.hurt = 1
    s.shake = 0.5
    onLives?.(s.lives)
    thud({ dur: 0.35, vol: 0.35, cutoff: 420 })
    tone({ freq: 260, to: 110, dur: 0.35, type: 'sawtooth', vol: 0.05 })
    navigator.vibrate?.([40, 40, 40])
    s.popups.push({ text: '−1 ♥', x: Math.max(1.5, Math.min(VIEW_W - 1.5, body.x)), y: s.camTop + s.viewH * 0.55, life: 1.1, color: '#ff5f7a' })
    if (s.lives <= 0) {
      s.phase = 'over'
      s.active = null
      onOver?.(Math.round(s.maxHeight * 10) / 10)
    }
  }

  function updateBodies(dt) {
    let top = 0
    for (const b of [...s.world.bodies]) {
      if (b.data.island) continue
      // Tombée dans le vide
      if (b.y > 16) {
        removeBody(s.world, b)
        if (s.phase === 'play') loseLife(b)
        continue
      }
      if (b.isStatic) {
        top = Math.min(top, b.aabb.minY)
        continue
      }
      const speed = Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.w)
      b.data.still = speed < 0.25 ? b.data.still + dt : 0
      if (b.data.still > 0.5 && b.aabb.maxY < 0.6) top = Math.min(top, b.aabb.minY)
      // Premier contact : petit bruit + poussière
      if (!b.data.landed && s.time - b.data.released > 0.05 && Math.abs(b.vy) < 0.8) {
        b.data.landed = true
        thud({ dur: 0.12, vol: 0.12, cutoff: 900 })
      }
    }
    s.towerTop = top
    // Figer le bas de la tour (immobile depuis longtemps, loin du sommet)
    for (const b of s.world.bodies) {
      if (b.isStatic || b.data.island) continue
      if (b.data.still > 2 && b.aabb.minY > top + 10) makeStatic(b)
    }

    const height = Math.max(0, -top)
    if (height > s.maxHeight + 0.05) {
      s.maxHeight = height
      onHeight?.(Math.round(height * 10) / 10)
      const reached = Math.floor(height / MILESTONE)
      if (reached > s.milestone) {
        s.milestone = reached
        onMilestone?.(reached * MILESTONE)
        tone({ freq: 660, dur: 0.1, type: 'triangle', vol: 0.08 })
        tone({ freq: 880, dur: 0.1, type: 'triangle', vol: 0.08, delay: 0.09 })
        tone({ freq: 1320, dur: 0.2, type: 'triangle', vol: 0.08, delay: 0.18 })
        for (let i = 0; i < 30; i += 1) {
          s.particles.push({
            x: rand(1, VIEW_W - 1),
            y: top + rand(-1, 0.5),
            vx: rand(-3, 3),
            vy: rand(-6, -2),
            life: rand(0.6, 1.2),
            max: 1.2,
            size: rand(0.1, 0.2),
            color: ['#5ff3ff', '#ff4fd8', '#ffd84a', '#ffffff'][i % 4],
          })
        }
      }
    }
  }

  function update(dt, w, h) {
    s.time += dt
    s.scale = w / VIEW_W
    s.viewH = h / s.scale
    const baseTop = -s.viewH * 0.7
    const targetTop = Math.min(baseTop, s.towerTop - s.viewH * 0.58)
    if (s.camTop === null) s.camTop = targetTop
    s.camTop += (targetTop - s.camTop) * Math.min(1, dt * 2.5)

    for (const c of clouds) {
      c.x += c.speed * dt
      if (c.x > VIEW_W + 4) c.x = -c.w - 2
    }

    if (s.phase === 'play') {
      if (s.active) updateActive(dt)
      else {
        s.spawnIn -= dt
        if (s.spawnIn <= 0) spawn()
      }
    }

    s.acc += dt
    let n = 0
    while (s.acc >= FIXED_DT && n < 4) {
      step(s.world, FIXED_DT)
      s.acc -= FIXED_DT
      n += 1
    }
    if (n === 4) s.acc = 0
    updateBodies(dt)
    computeGhost()

    for (const p of s.particles) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 9 * dt
    }
    s.particles = s.particles.filter((p) => p.life > 0)
    for (const p of s.popups) {
      p.life -= dt
      p.y -= 1.2 * dt
    }
    s.popups = s.popups.filter((p) => p.life > 0)
    s.shake = Math.max(0, s.shake - dt * 1.5)
    s.hurt = Math.max(0, s.hurt - dt * 1.8)
  }

  /* ---------- Dessin ---------- */

  function mix(a, b, t) {
    const pa = a.match(/\w\w/g).map((x) => parseInt(x, 16))
    const pb = b.match(/\w\w/g).map((x) => parseInt(x, 16))
    return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`
  }

  function drawBackground(ctx, w, h) {
    // Plus on monte, plus le ciel devient nuit étoilée
    const alt = Math.min(1, Math.max(0, (-s.camTop - s.viewH * 0.7) / 45))
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, mix('2b1166', '05021a', alt))
    g.addColorStop(0.6, mix('6a2a9e', '1a0b45', alt))
    g.addColorStop(1, mix('ff7a9c', '3c1d6e', alt))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    // Étoiles (défilent lentement)
    ctx.fillStyle = '#ffffff'
    for (const st of stars) {
      const y = st.y - s.camTop * 0.2
      const yy = (((y % 40) + 40) % 40) * (s.viewH / 40)
      ctx.globalAlpha = (0.25 + 0.75 * alt) * (0.4 + 0.6 * Math.abs(Math.sin(s.time * 1.5 + st.t)))
      ctx.fillRect(st.x * s.scale, yy * s.scale, st.r * s.scale, st.r * s.scale)
    }
    ctx.globalAlpha = 1
  }

  function toScreen(ctx) {
    ctx.translate(0, -s.camTop * s.scale)
    ctx.scale(s.scale, s.scale)
  }

  function drawWorldDecor(ctx) {
    // Collines lointaines (parallaxe)
    const hillY = (s.camTop * 0.6) + s.viewH * 0.2 + 3
    ctx.fillStyle = 'rgba(40, 14, 84, 0.85)'
    for (const hl of hills) {
      ctx.beginPath()
      ctx.moveTo(hl.x - hl.w, hillY + 6)
      ctx.quadraticCurveTo(hl.x, hillY - hl.h * 1.6, hl.x + hl.w, hillY + 6)
      ctx.fill()
    }
    // Nuages néon
    for (const c of clouds) {
      const y = c.y + s.camTop * 0.15
      ctx.globalAlpha = 0.18
      ctx.fillStyle = '#ffb3ec'
      ctx.beginPath()
      ctx.ellipse(c.x, y, c.w, c.w * 0.28, 0, 0, Math.PI * 2)
      ctx.ellipse(c.x + c.w * 0.4, y - c.w * 0.18, c.w * 0.55, c.w * 0.25, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Repères tous les 5 m
    ctx.font = '700 0.5px -apple-system, Inter, sans-serif'
    ctx.textAlign = 'left'
    const first = Math.ceil((-s.camTop - s.viewH) / MILESTONE)
    const last = Math.floor(-s.camTop / MILESTONE)
    for (let k = Math.max(1, first); k <= last; k += 1) {
      const y = -k * MILESTONE
      const reached = k <= s.milestone
      ctx.strokeStyle = reached ? 'rgba(95, 243, 255, 0.7)' : 'rgba(255, 255, 255, 0.28)'
      ctx.lineWidth = 0.05
      ctx.setLineDash([0.3, 0.25])
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(VIEW_W, y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = reached ? '#5ff3ff' : 'rgba(255, 255, 255, 0.55)'
      ctx.fillText(`${k * MILESTONE} m`, 0.25, y - 0.18)
    }
  }

  function drawIsland(ctx) {
    const cx = VIEW_W / 2
    // Roche flottante
    const rock = ctx.createLinearGradient(0, 0, 0, 5)
    rock.addColorStop(0, '#3c1d6e')
    rock.addColorStop(1, '#12072b')
    ctx.fillStyle = rock
    ctx.beginPath()
    ctx.moveTo(cx - ISLAND_HALF - 0.2, 0.4)
    ctx.lineTo(cx + ISLAND_HALF + 0.2, 0.4)
    ctx.lineTo(cx + 1.6, 2.4)
    ctx.lineTo(cx + 0.7, 3.4)
    ctx.lineTo(cx, 5.2)
    ctx.lineTo(cx - 0.9, 3.6)
    ctx.lineTo(cx - 1.8, 2.2)
    ctx.closePath()
    ctx.fill()
    // Cristaux
    const glow = 0.6 + 0.4 * Math.sin(s.time * 2)
    ctx.fillStyle = `rgba(95, 243, 255, ${glow})`
    for (const [x, y, sz] of [[-1, 1.6, 0.35], [0.6, 2.4, 0.3], [-0.2, 3.6, 0.25], [1.3, 1.3, 0.22]]) {
      ctx.beginPath()
      ctx.moveTo(cx + x, y - sz)
      ctx.lineTo(cx + x + sz * 0.6, y)
      ctx.lineTo(cx + x, y + sz)
      ctx.lineTo(cx + x - sz * 0.6, y)
      ctx.closePath()
      ctx.fill()
    }
    // Plateau
    const top = ctx.createLinearGradient(0, 0, 0, 1.5)
    top.addColorStop(0, '#7b4dff')
    top.addColorStop(1, '#2c1260')
    ctx.fillStyle = top
    ctx.beginPath()
    ctx.roundRect(cx - ISLAND_HALF, 0, ISLAND_HALF * 2, 1.0, 0.2)
    ctx.fill()
    ctx.fillStyle = '#5ff3ff'
    ctx.fillRect(cx - ISLAND_HALF + 0.1, 0, ISLAND_HALF * 2 - 0.2, 0.08)
    ctx.globalAlpha = 0.3
    ctx.fillRect(cx - ISLAND_HALF, -0.12, ISLAND_HALF * 2, 0.32)
    ctx.globalAlpha = 1
  }

  function drawCell(ctx, shape, x, y, frozen) {
    const size = 0.94
    const h = size / 2
    // Halo
    ctx.globalAlpha = frozen ? 0.12 : 0.25
    ctx.fillStyle = shape.color
    ctx.fillRect(x - h - 0.05, y - h - 0.05, size + 0.1, size + 0.1)
    ctx.globalAlpha = 1
    ctx.fillStyle = shape.dark
    ctx.beginPath()
    ctx.roundRect(x - h, y - h, size, size, 0.14)
    ctx.fill()
    ctx.fillStyle = shape.color
    ctx.beginPath()
    ctx.roundRect(x - h, y - h, size, size - 0.12, 0.14)
    ctx.fill()
    // Reflet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
    ctx.beginPath()
    ctx.roundRect(x - h + 0.12, y - h + 0.1, size - 0.24, 0.14, 0.07)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'
    ctx.fillRect(x - 0.1, y - 0.02, 0.2, 0.2)
    if (frozen) {
      ctx.fillStyle = 'rgba(20, 8, 45, 0.25)'
      ctx.fillRect(x - h, y - h, size, size)
    }
  }

  function drawBody(ctx, body, angle, extraScale = 1) {
    const shape = SHAPES[body.data.type]
    ctx.save()
    ctx.translate(body.x, body.y)
    ctx.rotate(angle)
    if (extraScale !== 1) ctx.scale(extraScale, extraScale)
    for (const p of body.parts) drawCell(ctx, shape, p.lx, p.ly, body.isStatic)
    ctx.restore()
  }

  function drawGhost(ctx) {
    const a = s.active
    if (!a || s.ghostY === null) return
    const b = a.body
    const shape = SHAPES[b.data.type]
    // Faisceau de visée
    ctx.fillStyle = shape.color
    ctx.globalAlpha = 0.08
    ctx.fillRect(b.aabb.minX, b.aabb.maxY, b.aabb.maxX - b.aabb.minX, s.ghostY - b.y)
    ctx.globalAlpha = 0.5
    ctx.strokeStyle = shape.color
    ctx.lineWidth = 0.06
    ctx.setLineDash([0.2, 0.15])
    for (const part of b.parts) {
      const box = worldBox({ ...b, y: s.ghostY }, part)
      ctx.save()
      ctx.translate(box.x, box.y)
      ctx.rotate(b.angle)
      ctx.strokeRect(-0.45, -0.45, 0.9, 0.9)
      ctx.restore()
    }
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }

  function drawNext(ctx, w) {
    // Aperçu de la prochaine pièce (en haut à droite)
    const type = s.next
    if (!type || s.phase !== 'play') return
    const shape = SHAPES[type]
    const cells = shape.cells
    const maxX = Math.max(...cells.map((c) => c[0]))
    const maxY = Math.max(...cells.map((c) => c[1]))
    const unit = 11
    const cx = w - 44
    const cy = 128
    ctx.save()
    ctx.fillStyle = 'rgba(20, 8, 45, 0.55)'
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(cx - 30, cy - 30, 60, 60, 14)
    ctx.fill()
    ctx.stroke()
    ctx.translate(cx, cy + 4)
    ctx.scale(unit, unit)
    for (const [x, y] of cells) drawCell(ctx, shape, x - maxX / 2, y - maxY / 2, false)
    ctx.restore()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
    ctx.font = '700 10px -apple-system, Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('SUIVANTE', cx, cy - 18)
  }

  function draw(ctx, w, h) {
    drawBackground(ctx, w, h)
    ctx.save()
    if (s.shake > 0) ctx.translate(rand(-1, 1) * s.shake * 10, rand(-1, 1) * s.shake * 10)
    toScreen(ctx)
    drawWorldDecor(ctx)
    drawIsland(ctx)
    for (const b of s.world.bodies) if (!b.data.island) drawBody(ctx, b, b.angle)
    if (s.active) {
      drawGhost(ctx)
      drawBody(ctx, s.active.body, s.active.drawAngle, 1 + s.active.pop * 0.08)
    }
    for (const p of s.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max)
      ctx.fillStyle = p.color
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
    }
    ctx.globalAlpha = 1
    ctx.font = '900 0.9px -apple-system, Inter, sans-serif'
    ctx.textAlign = 'center'
    for (const p of s.popups) {
      ctx.globalAlpha = Math.min(1, p.life * 2)
      ctx.fillStyle = p.color
      ctx.fillText(p.text, p.x, p.y)
    }
    ctx.globalAlpha = 1
    ctx.restore()

    drawNext(ctx, w)

    if (s.hurt > 0) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7)
      g.addColorStop(0, 'rgba(255, 40, 80, 0)')
      g.addColorStop(1, `rgba(255, 40, 80, ${s.hurt * 0.55})`)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }
  }

  reset()

  return {
    state: s,
    reset,
    start,
    move,
    rotate,
    dragTo,
    setFast,
    // Conversion écran → monde (pour le glisser du doigt)
    screenToWorldX: (px) => px / s.scale,
    activeX: () => s.active?.targetX ?? null,
    frame(dt, ctx, w, h) {
      update(dt, w, h)
      draw(ctx, w, h)
    },
  }
}
