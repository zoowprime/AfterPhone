import { useEffect, useMemo, useRef, useState } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock, useSpace } from '../../minigames/hooks'
import { AMBER, LIME, RED, bar, clamp01, edgeFlash, glass, label, pill, popTexts, ring, timeBar, useHudWidth } from '../../minigames/hud'
import { CART_WADS, HACK, blastScene, codeScene, drillScene, grabScene, hackScene, pryScene, smashScene, threatScene } from '../../minigames/scenes/heist'

/* =========================================
   BRAQUAGE — les gestes en 3D
   Chaque geste reçoit { game, playing, alarmAt, codes, check, onDone(score) }.
     game     { kind, method, tool } : ce qu'on ouvre et avec quoi
     alarmAt  heure de l'alarme (horloge du navigateur) : la pièce passe au rouge
     check    code du coffre : async (code) → { ok, left } (le bot vérifie)
   Le rythme reste calme : rien ne demande de réflexe sous la demi-seconde.
   ========================================= */

const TINT = '#170a24'
const PINK = '#ff6ec7'
const TEAL = '#4fe3e8'
const say = (ctx, rig, text, color) => pill(ctx, text, rig.W / 2, rig.H - 48, { tint: TINT, color, max: rig.W - 32 })
const pop = (list, at, text, good) => list.push({ x: at.x, y: at.y, text, color: good ? '#ffd9f2' : '#ff9a9a', born: performance.now() })
const alarmed = (alarmAt) => Boolean(alarmAt) && Date.now() >= alarmAt

// Fin du geste : laisse voir l'ouverture, puis rend le score une seule fois
function useEnd(onDone) {
  const at = useRef(null)
  const sent = useRef(false)
  return {
    get over() {
      return at.current !== null
    },
    stop(now) {
      at.current ??= now
    },
    tick(now, wait, score) {
      if (at.current === null || sent.current || now < at.current + wait) return
      sent.current = true
      onDone(Math.round(score))
    },
  }
}

/* ---------- Menacer le caissier ---------- */

const THREAT = { duration: 12000, first: 2000, every: 2900, reach: 1900, tries: 3 }

export function ThreatPhase({ playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const caught = useRef([]) // instant de la réaction, par tentative
  const pops = useRef([])
  const pointer = useRef(null)
  const view = useRef(null)
  const build = useMemo(() => threatScene(), [])
  const startOf = (i) => THREAT.first + i * THREAT.every
  const reachAt = (t) => {
    for (let i = 0; i < THREAT.tries; i++) {
      const from = startOf(i)
      if (t < from || t > from + THREAT.reach + 600) continue
      const until = caught.current[i] ?? from + THREAT.reach
      const top = clamp01((Math.min(t, until) - from) / THREAT.reach)
      return { i, value: t <= until ? top : top * (1 - clamp01((t - until) / 500)), open: t <= until }
    }
    return { i: -1, value: 0, open: false }
  }
  const shout = () => {
    if (!clock.started || end.over || !view.current) return
    const r = reachAt(clock.ms())
    if (!r.open || caught.current[r.i] !== undefined || r.value < 0.08) return
    caught.current[r.i] = clock.ms()
    view.current.scare()
    pop(pops.current, view.current.hands(), 'Bas les pattes !', true)
  }
  useSpace(shout)

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    const t = clock.tick(playing, now)
    if (t >= THREAT.duration) end.stop(now)
    const r = reachAt(t)
    const seen = caught.current.filter((x) => x !== undefined).length
    scene.update({ reach: end.over ? 0 : r.value, done: end.over, idle: t < 0, alarm: alarmed(alarmAt), pointer: pointer.current }, dt)
    end.tick(now, 1100, 40 + (seen / THREAT.tries) * 60)
    if (t < 0) return
    if (r.open && !end.over) {
      const h = scene.hands()
      ring(ctx, h.x, h.y, 44, 1 - r.value, RED, 6, 'rgba(0,0,0,0.4)')
    }
    popTexts(ctx, pops.current, now, 900, 22)
    if (end.over) say(ctx, rig, 'La caisse est vide', LIME)
    else if (r.open) say(ctx, rig, 'Il vise le bouton : appuie !', '#ffb3b3')
    else say(ctx, rig, 'Le caissier remplit le sac. Surveille sa main.')
    timeBar(ctx, rig, 1 - t / THREAT.duration, PINK)
  }
  return <Stage build={build} frame={frame} w={w} onDown={shout} onMove={(p) => { pointer.current = p }} cursor="crosshair" />
}

/* ---------- Forcer le tiroir ---------- */

const PRY = { tries: 3, period: 2600, zone: 0.24 }

export function PryPhase({ game, playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const points = useRef([])
  const pops = useRef([])
  const view = useRef(null)
  const [zones] = useState(() => Array.from({ length: PRY.tries }, () => 0.2 + Math.random() * 0.6))
  const build = useMemo(() => pryScene(game.tool), [game.tool])
  // Va-et-vient régulier de 0 à 1
  const cursorAt = (t) => 0.5 - 0.5 * Math.cos((t / PRY.period) * Math.PI * 2)

  const hit = () => {
    if (!clock.started || end.over || !view.current) return
    const err = Math.abs(cursorAt(clock.ms()) - zones[points.current.length])
    const pts = err <= PRY.zone / 5 ? 1 : err <= PRY.zone / 2 ? 0.75 : 0
    points.current.push(pts)
    view.current.hit(pts > 0)
    const at = view.current.lock()
    pop(pops.current, { x: at.x, y: at.y - 60 }, pts === 1 ? 'Parfait' : pts ? 'Ça bouge' : 'Ça glisse', pts > 0)
    if (points.current.length >= PRY.tries) end.stop(performance.now())
  }
  useSpace(hit)

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    const t = clock.tick(playing, now)
    const score = (points.current.reduce((a, b) => a + b, 0) / PRY.tries) * 100
    const c = cursorAt(Math.max(0, t))
    scene.update({ wobble: t < 0 || end.over ? 0 : c - 0.5, over: end.over, failed: score < 30, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 1700, score)
    if (t < 0) return
    popTexts(ctx, pops.current, now, 900, 23)
    if (end.over) return say(ctx, rig, score < 30 ? 'Le tiroir résiste' : 'Tiroir ouvert', score < 30 ? '#ffb3b3' : LIME)
    const bw = Math.min(520, rig.W - 48)
    const x = (rig.W - bw) / 2
    const y = 26
    const z = zones[points.current.length]
    glass(ctx, x - 14, y, bw + 28, 46, 23, { tint: TINT, alpha: 0.78 })
    bar(ctx, x, y + 17, bw, 12, 0)
    ctx.fillStyle = 'rgba(126,227,107,0.45)'
    ctx.beginPath()
    ctx.roundRect(x + clamp01(z - PRY.zone / 2) * bw, y + 13, (clamp01(z + PRY.zone / 2) - clamp01(z - PRY.zone / 2)) * bw, 20, 8)
    ctx.fill()
    ctx.fillStyle = LIME
    ctx.fillRect(x + z * bw - 2, y + 11, 4, 24)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(x + c * bw - 4, y + 7, 8, 32, 4)
    ctx.fill()
    return say(ctx, rig, `Force ${points.current.length + 1} sur ${PRY.tries} : appuie dans la zone verte`)
  }
  return <Stage build={build} frame={frame} w={w} onDown={hit} cursor="pointer" />
}

/* ---------- Taper le code ---------- */

export function CodePhase({ playing, alarmAt, codes, check, onDone }) {
  const w = useHudWidth()
  const end = useEnd(onDone)
  const typed = useRef('')
  const busy = useRef(false)
  const hover = useRef(null)
  const message = useRef(null) // { text, until }
  const view = useRef(null)
  const build = useMemo(() => codeScene(), [])

  const press = async (key) => {
    const scene = view.current
    if (!key || !scene || !playing || busy.current || end.over) return
    scene.press(key)
    typed.current = key === 'C' ? '' : (typed.current + key).slice(0, 4)
    scene.show(typed.current.padEnd(4, '-'))
    if (typed.current.length < 4) return
    busy.current = true
    try {
      const out = await check(typed.current)
      if (out.ok) {
        scene.show('OPEN', '#46f5b0')
        end.stop(performance.now())
        return
      }
      scene.show('ERR', '#ff4450')
      message.current = { text: out.left > 0 ? `Mauvais code. Encore ${out.left} essai${out.left > 1 ? 's' : ''}.` : 'Clavier bloqué.', until: performance.now() + 2600 }
      await new Promise((r) => setTimeout(r, 900))
      typed.current = ''
      view.current?.show('----')
    } finally {
      busy.current = false
    }
  }
  const keyboard = useRef(press)
  useEffect(() => {
    keyboard.current = press
  })
  useEffect(() => {
    const kd = (e) => {
      const key = /^[0-9]$/.test(e.key) ? e.key : ['Backspace', 'c', 'C'].includes(e.key) ? 'C' : null
      if (!key || e.repeat || e.target.closest?.('input, textarea')) return
      e.preventDefault()
      keyboard.current(key)
    }
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  }, [])

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    scene.update({ hover: hover.current, open: end.over, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 2100, 100)
    if (!playing || end.over) return
    // Le post-it trouvé
    if (codes?.length) {
      const h = 34 + codes.length * 34
      ctx.save()
      ctx.translate(20, 20)
      ctx.rotate(-0.035)
      ctx.shadowColor = 'rgba(0,0,0,0.45)'
      ctx.shadowBlur = 16
      ctx.shadowOffsetY = 8
      ctx.fillStyle = '#ffe66b'
      ctx.fillRect(0, 0, 178, h)
      ctx.shadowColor = 'transparent'
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      ctx.fillRect(0, 0, 178, 14)
      ctx.fillStyle = '#3b3210'
      ctx.textBaseline = 'middle'
      codes.forEach((c, i) => {
        ctx.font = '600 13px Inter, system-ui, sans-serif'
        ctx.fillText(c.name, 12, 38 + i * 34, 84)
        ctx.font = '800 25px "Bradley Hand", "Comic Sans MS", cursive'
        ctx.fillText(c.code, 102, 38 + i * 34)
      })
      ctx.restore()
    }
    const m = message.current && now < message.current.until ? message.current.text : null
    say(ctx, rig, m || (codes?.length ? 'Tape le code du post-it' : 'Sans le code, trouve d’abord le post-it'), m ? '#ffb3b3' : undefined)
  }
  return (
    <Stage
      build={build}
      frame={frame}
      w={w}
      onDown={(p, scene) => press(scene.keyAt(p.x, p.y))}
      onMove={(p, scene) => {
        hover.current = scene.keyAt(p.x, p.y)
      }}
      cursor="pointer"
    />
  )
}

/* ---------- Percer ---------- */

const DRILL = { rise: 0.3, cool: 0.42, low: 0.35, high: 0.85, best: 1 / 9500, slow: 1 / 22000, limit: 42000, jam: 1700 }

export function DrillPhase({ game, playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const down = useRef(false)
  const sim = useRef({ t: 0, heat: 0, progress: 0, jammed: 0, jams: 0 })
  const flash = useRef(0)
  const build = useMemo(() => drillScene(game.kind), [game.kind])
  const start = () => {
    down.current = playing && !end.over
  }
  const stop = () => {
    down.current = false
  }
  useSpace(start, stop)

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const s = sim.current
    const step = Math.min(200, Math.max(0, t - s.t))
    if (t >= 0) s.t = t
    const jam = t < s.jammed
    const drilling = down.current && !jam && !end.over && t >= 0
    s.heat = clamp01(s.heat + ((drilling ? DRILL.rise : -DRILL.cool) * step) / 1000)
    if (drilling) s.progress = Math.min(1, s.progress + step * (s.heat >= DRILL.low && s.heat <= DRILL.high ? DRILL.best : DRILL.slow))
    if (drilling && s.heat >= 1) {
      s.jams++
      s.jammed = t + DRILL.jam
      flash.current = 1
    }
    const failed = s.progress < 1
    if (t >= 0 && (s.progress >= 1 || t >= DRILL.limit)) end.stop(now)
    scene.update({ drilling, heat: s.heat, progress: s.progress, over: end.over, failed, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, failed ? 900 : 2200, failed ? s.progress * 25 : Math.max(40, 100 - s.jams * 20))
    flash.current = Math.max(0, flash.current - dt * 1.4)
    if (t < 0) return
    if (end.over) {
      say(ctx, rig, failed ? 'Le blindage a tenu' : 'Percé !', failed ? '#ffb3b3' : LIME)
      return
    }
    edgeFlash(ctx, rig, RED, flash.current * 0.35)
    // Chaleur du foret
    const h = Math.min(260, rig.H * 0.46)
    const x = rig.W - 46
    const y = (rig.H - h) / 2 - 6
    glass(ctx, x - 30, y - 34, 60, h + 52, 18, { tint: TINT, alpha: 0.76 })
    label(ctx, 'Chaleur', x, y - 17, { size: 12, weight: 700 })
    const g = ctx.createLinearGradient(0, y + h, 0, y)
    g.addColorStop(0, '#3aa8ff')
    g.addColorStop(0.5, '#ffc25a')
    g.addColorStop(1, '#ff2a36')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x - 9, y, 18, h, 9)
    ctx.fill()
    const good = s.heat >= DRILL.low && s.heat <= DRILL.high
    ctx.strokeStyle = LIME
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(x - 15, y + (1 - DRILL.high) * h, 30, (DRILL.high - DRILL.low) * h, 8)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(x - 19, y + (1 - s.heat) * h - 3, 38, 6, 3)
    ctx.fill()
    // Profondeur
    const bw = Math.min(420, rig.W - 48)
    glass(ctx, (rig.W - bw) / 2 - 14, 18, bw + 28, 44, 18, { tint: TINT, alpha: 0.76 })
    label(ctx, 'Blindage', (rig.W - bw) / 2, 31, { size: 12, align: 'left', weight: 700 })
    label(ctx, `${Math.round(s.progress * 100)} %`, (rig.W + bw) / 2, 31, { size: 12, align: 'right', weight: 800, color: PINK })
    bar(ctx, (rig.W - bw) / 2, 43, bw, 8, s.progress, PINK)
    say(ctx, rig, jam ? 'Surchauffe : laisse refroidir' : !down.current ? 'Maintiens pour percer' : s.heat > DRILL.high ? 'Ça chauffe : relâche un peu' : good ? 'Bon rythme' : 'Continue d’appuyer', jam || s.heat > DRILL.high ? '#ffb3b3' : good ? LIME : undefined)
    timeBar(ctx, rig, 1 - t / DRILL.limit, PINK)
  }
  return <Stage build={build} frame={frame} w={w} onDown={start} onUp={stop} cursor="pointer" />
}

/* ---------- Faire sauter ---------- */

const FUSE_MS = 3000

export function BlastPhase({ game, playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const placed = useRef([]) // instant de pose de chaque charge
  const armedAt = useRef(null)
  const pops = useRef([])
  const view = useRef(null)
  const count = game.kind === 'door' ? 2 : 1
  const build = useMemo(() => blastScene(game.kind, game.tool), [game.kind, game.tool])
  const ready = () => placed.current.length === count && clock.ms() > placed.current[count - 1] + 900

  const act = (p) => {
    const scene = view.current
    if (!clock.started || !scene || end.over || armedAt.current !== null) return
    if (placed.current.length < count) {
      const spots = scene.spots()
      const i = placed.current.length
      if (i && clock.ms() < placed.current[i - 1] + 700) return
      if (p && Math.hypot(p.x - spots[i].x, p.y - spots[i].y) > 90) return
      placed.current.push(clock.ms())
      scene.place(i)
      pop(pops.current, { x: spots[i].x, y: spots[i].y - 60 }, 'Posée', true)
    } else if (ready()) armedAt.current = clock.ms()
  }
  useSpace(() => act(null))

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    const t = clock.tick(playing, now)
    const left = armedAt.current === null ? FUSE_MS : armedAt.current + FUSE_MS - t
    if (armedAt.current !== null && left <= 0) end.stop(now)
    scene.update({ count: Math.ceil(left / 1000), armed: armedAt.current !== null, fired: end.over, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 2600, 100)
    if (t < 0) return
    popTexts(ctx, pops.current, now, 900, 23)
    if (end.over) return
    if (placed.current.length < count) {
      const s = scene.spots()[placed.current.length]
      ring(ctx, s.x, s.y, 40 + Math.sin(now / 260) * 4, 1, PINK, 4)
      say(ctx, rig, count > 1 ? `Pose la charge ${placed.current.length + 1} sur ${count}` : 'Pose la charge sur le repère')
    } else if (armedAt.current === null) say(ctx, rig, ready() ? 'Appuie pour déclencher et te mettre à couvert' : 'Fixation…')
    else {
      label(ctx, String(Math.max(1, Math.ceil(left / 1000))), rig.W / 2, 74, { size: 72, weight: 900, color: '#ff8b8b', glow: '#ff2a36' })
      say(ctx, rig, 'À couvert !', '#ffb3b3')
    }
  }
  return <Stage build={build} frame={frame} w={w} onDown={act} cursor="pointer" />
}

/* ---------- Pirater ---------- */

const HACKING = { limit: 40000, miss: 15, wait: 350 }
const HEX = '0123456789ABCDEF'
const hex = () => HEX[Math.floor(Math.random() * 16)] + HEX[Math.floor(Math.random() * 16)]
function makeGrid() {
  const all = new Set()
  while (all.size < HACK.cols * HACK.rows) all.add(hex())
  const cells = [...all]
  const target = []
  while (target.length < 5) {
    const c = cells[Math.floor(Math.random() * cells.length)]
    if (!target.includes(c)) target.push(c)
  }
  return { cells, target }
}

export function HackPhase({ playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const [grid] = useState(makeGrid)
  const found = useRef(0)
  const misses = useRef(0)
  const wrong = useRef({ cell: -1, at: -9999 })
  const hover = useRef(-1)
  const flash = useRef(0)
  const build = useMemo(() => hackScene(), [])
  const cw = HACK.w / HACK.cols
  const ch = (HACK.h - HACK.top) / HACK.rows
  const cellAt = (p, scene) => {
    const s = scene.screenAt(p.x, p.y)
    if (!s || s.y < HACK.top) return -1
    return Math.min(HACK.rows - 1, Math.floor((s.y - HACK.top) / ch)) * HACK.cols + Math.min(HACK.cols - 1, Math.floor(s.x / cw))
  }

  const down = (p, scene) => {
    if (!clock.started || end.over) return
    const i = cellAt(p, scene)
    const t = clock.ms()
    if (i < 0 || t < wrong.current.at + HACKING.wait) return
    const value = grid.cells[i]
    if (value === grid.target[found.current]) {
      found.current++
      if (found.current === grid.target.length) end.stop(performance.now())
    } else if (!grid.target.slice(0, found.current).includes(value)) {
      misses.current++
      wrong.current = { cell: i, at: t }
      flash.current = 1
    }
  }

  const paint = (c, t) => {
    const done = grid.target.slice(0, found.current)
    c.fillStyle = '#06120f'
    c.fillRect(0, 0, HACK.w, HACK.h)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '700 22px monospace'
    c.fillStyle = '#2f8f73'
    c.fillText(end.over ? 'ACCES AUTORISE' : 'SEQUENCE A ENTRER', HACK.w / 2, 22)
    grid.target.forEach((v, i) => {
      const x = HACK.w / 2 + (i - 2) * 112
      const on = i === found.current && !end.over
      c.fillStyle = i < found.current ? '#1f7a5c' : on ? '#ff6ec7' : '#0f2c24'
      c.beginPath()
      c.roundRect(x - 48, 40, 96, 60, 10)
      c.fill()
      c.fillStyle = i < found.current ? '#b9ffe4' : on ? '#2a0820' : '#46f5b0'
      c.font = '800 42px monospace'
      c.fillText(v, x, 72)
    })
    grid.cells.forEach((v, i) => {
      const x = (i % HACK.cols) * cw
      const y = HACK.top + Math.floor(i / HACK.cols) * ch
      const ok = done.includes(v)
      const bad = i === wrong.current.cell && t < wrong.current.at + 600
      c.fillStyle = ok ? '#1f7a5c' : bad ? '#8f1d2a' : i === hover.current ? '#174a3b' : '#0b2019'
      c.beginPath()
      c.roundRect(x + 5, y + 5, cw - 10, ch - 10, 10)
      c.fill()
      c.fillStyle = ok ? '#b9ffe4' : bad ? '#ffd0d0' : '#46f5b0'
      c.font = '700 46px monospace'
      c.fillText(v, x + cw / 2, y + ch / 2 + 2)
    })
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    if (t >= HACKING.limit) end.stop(now)
    const ok = found.current === grid.target.length
    if (t < 0) {
      scene.ctx.fillStyle = '#06120f'
      scene.ctx.fillRect(0, 0, HACK.w, HACK.h)
    } else paint(scene.ctx, t)
    scene.paint()
    scene.update({ open: end.over && ok, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, ok ? 2900 : 900, ok ? Math.max(45, 100 - misses.current * HACKING.miss) : found.current * 6)
    flash.current = Math.max(0, flash.current - dt * 2)
    if (t < 0) return
    edgeFlash(ctx, rig, RED, flash.current * 0.3)
    if (end.over) {
      say(ctx, rig, ok ? 'Verrou ouvert' : 'Le boîtier a grillé', ok ? LIME : '#ffb3b3')
      return
    }
    say(ctx, rig, 'Touche les blocs dans l’ordre de la séquence', TEAL)
    timeBar(ctx, rig, 1 - t / HACKING.limit, t > HACKING.limit * 0.75 ? RED : PINK)
  }
  return (
    <Stage
      build={build}
      frame={frame}
      w={w}
      onDown={down}
      onMove={(p, scene) => {
        hover.current = cellAt(p, scene)
      }}
      cursor="pointer"
    />
  )
}

/* ---------- Briser la vitrine ---------- */

const SMASHING = { hits: 3, grab: 9000 }

export function SmashPhase({ game, playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const hits = useRef([]) // précision de chaque coup
  const taken = useRef(new Set())
  const last = useRef(-9999)
  const pops = useRef([])
  const view = useRef(null)
  const [points] = useState(() => Array.from({ length: SMASHING.hits }, (_, i) => ({ x: (i - 1) * 0.62 + (Math.random() - 0.5) * 0.3, y: (Math.random() - 0.5) * 1.2 })))
  const build = useMemo(() => smashScene(game.tool), [game.tool])
  const broken = () => hits.current.length >= SMASHING.hits

  const act = (p) => {
    const scene = view.current
    if (!clock.started || !scene || end.over) return
    const t = clock.ms()
    if (!broken()) {
      if (t < last.current + 450) return
      const i = hits.current.length
      const q = scene.spot(points[i])
      const d = p ? Math.hypot(p.x - q.x, p.y - q.y) : 0
      if (d > 110) return
      last.current = t
      hits.current.push(d < 34 ? 1 : 0.7)
      scene.hit(points[i], i === SMASHING.hits - 1)
      pop(pops.current, { x: q.x, y: q.y - 46 }, d < 34 ? 'En plein dessus' : 'Fissurée', true)
      return
    }
    if (t < last.current + 500) return
    // Bijou le plus proche ; la barre d'espace prend le suivant
    const list = Array.from({ length: scene.jewels }, (_, i) => i).filter((i) => !taken.current.has(i))
    const near = list.map((i) => ({ i, q: scene.jewel(i) })).map((o) => ({ ...o, d: p ? Math.hypot(o.q.x - p.x, o.q.y - p.y) : 0 })).sort((a, b) => a.d - b.d)[0]
    if (!near || near.d > 80) return
    taken.current.add(near.i)
    scene.take(near.i)
    if (taken.current.size === scene.jewels) end.stop(performance.now())
  }
  useSpace(() => act(null))

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    const t = clock.tick(playing, now)
    const sinceBreak = broken() ? t - last.current : 0
    if (sinceBreak > SMASHING.grab) end.stop(now)
    scene.update({ done: end.over, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 900, (hits.current.reduce((a, b) => a + b, 0) / SMASHING.hits) * 40 + (taken.current.size / scene.jewels) * 60)
    if (t < 0) return
    popTexts(ctx, pops.current, now, 900, 22)
    if (end.over) {
      say(ctx, rig, 'Vitrine vidée', LIME)
      return
    }
    if (!broken()) {
      const q = scene.spot(points[hits.current.length])
      ring(ctx, q.x, q.y, 30 + Math.sin(now / 240) * 4, 1, PINK, 4)
      ring(ctx, q.x, q.y, 9, 1, '#ffffff', 3)
      say(ctx, rig, `Frappe le point faible (${hits.current.length + 1} sur ${SMASHING.hits})`)
      return
    }
    for (let i = 0; i < scene.jewels; i++) {
      if (taken.current.has(i)) continue
      const q = scene.jewel(i)
      ring(ctx, q.x, q.y, 34, 1, 'rgba(255,255,255,0.75)', 2.5, 'rgba(0,0,0,0)')
    }
    say(ctx, rig, `Rafle les bijoux : ${taken.current.size} sur ${scene.jewels}`)
    timeBar(ctx, rig, 1 - sinceBreak / SMASHING.grab, PINK)
  }
  return <Stage build={build} frame={frame} w={w} onDown={act} cursor="pointer" />
}

/* ---------- Vider le chariot ---------- */

const GRAB_MS = 14000

export function GrabPhase({ playing, alarmAt, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const end = useEnd(onDone)
  const taken = useRef(new Set())
  const view = useRef(null)
  const build = useMemo(() => grabScene(), [])

  const act = (p) => {
    const scene = view.current
    if (!clock.started || !scene || end.over) return
    // Les liasses du dessus d'abord
    const near = Array.from({ length: CART_WADS }, (_, k) => CART_WADS - 1 - k)
      .filter((i) => !taken.current.has(i) && (i >= 8 || taken.current.has(i + 8)))
      .map((i) => ({ i, q: scene.at(i) }))
      .map((o) => ({ ...o, d: p ? Math.hypot(o.q.x - p.x, o.q.y - p.y) : 0 }))
      .sort((a, b) => a.d - b.d)[0]
    if (!near || near.d > 70) return
    taken.current.add(near.i)
    scene.take(near.i)
    if (taken.current.size === CART_WADS) end.stop(performance.now())
  }
  useSpace(() => act(null))

  const frame = (ctx, now, dt, scene, rig) => {
    view.current = scene
    const t = clock.tick(playing, now)
    if (t >= GRAB_MS) end.stop(now)
    scene.update({ over: end.over, alarm: alarmed(alarmAt) }, dt)
    end.tick(now, 900, (taken.current.size / CART_WADS) * 100)
    if (t < 0) return
    glass(ctx, rig.W / 2 - 74, 18, 148, 42, 21, { tint: TINT, alpha: 0.76 })
    label(ctx, `${taken.current.size} / ${CART_WADS} liasses`, rig.W / 2, 39.5, { size: 16, weight: 800, color: taken.current.size === CART_WADS ? LIME : AMBER })
    say(ctx, rig, end.over ? 'Sac fermé' : 'Touche les liasses pour les jeter dans le sac', end.over ? LIME : undefined)
    if (!end.over) timeBar(ctx, rig, 1 - t / GRAB_MS, PINK)
  }
  return <Stage build={build} frame={frame} w={w} onDown={act} cursor="grab" />
}
