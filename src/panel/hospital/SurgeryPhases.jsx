import { useEffect, useMemo, useRef } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock } from '../../minigames/hooks'
import { NO_TAPE } from './theatreFeed'
import { AMBER, RED, TEAL, bar, edgeFlash, glass, label, pill, popTexts, rgba, ring, timeBar, useHudWidth } from '../../minigames/hud'
import { board, incisionScene, interventionScene, sutureScene, world } from '../../minigames/scenes/surgery'
import { clickResult, nearest, scoreIncision, scoreIntervention, scoreSuture } from './surgeryRules'

/* =========================================
   BLOC OPÉRATOIRE — les trois phases en 3D
   Les règles raisonnent sur un plan de 720 × 400 posé sur le patient : board()
   et world() (scenes/surgery.js) passent de l'un à l'autre, quelle que soit la
   forme de l'écran. Les gestes bruts partent au serveur (surgeryRules.js).

   Opération en direct (theatreFeed.js) :
     tape   le chirurgien y note chaque geste, pour les spectateurs
     replay le spectateur n'a pas la main : les gestes reçus sont rejoués ici
   ========================================= */

// Pointeur de l'écran → plan des règles
const onPatient = (pos, scene, rig) => board(rig.ground(pos.x, pos.y, scene.height))

/* ---------- 1. Incision : suivre le tracé au scalpel ---------- */

export function IncisionPhase({ p, playing, onDone, tape = NO_TAPE, replay }) {
  const w = useHudWidth(720)
  const own = useClock()
  const clock = replay?.clock || own
  const samples = useRef([])
  const pointer = useRef(null)
  const down = useRef(false)
  const done = useRef(false)
  const build = useMemo(() => incisionScene(p), [p])

  const [ex, ey] = p.line[p.line.length - 1]
  const finish = (t) => {
    if (done.current) return
    done.current = true
    if (pointer.current) tape.mark(t, pointer.current)
    down.current = false
    onDone({ incision: samples.current }, scoreIncision(p, samples.current))
  }
  // Le scalpel est posé : note le point, et s'arrête au bout du tracé
  const cut = (t) => {
    const at = pointer.current
    if (!at || !down.current || done.current) return
    const last = samples.current[samples.current.length - 1]
    if (!last || t - last[0] >= 30) samples.current.push([Math.round(t), Math.round(at.x), Math.round(at.y)])
    if (Math.hypot(at.x - ex, at.y - ey) < 12 && samples.current.length > 10) finish(t)
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    replay?.play((e) => {
      if (e[1] === 'u') down.current = false
      else {
        pointer.current = { x: e[2], y: e[3] }
        if (e[1] === 'd') down.current = true
        cut(e[0])
      }
    })
    const at = pointer.current
    let off = false
    if (at && t >= 0 && !done.current) {
      off = nearest(p.line, at.x, at.y).d > p.tolerance
      if (!replay) cut(t)
    }
    if (t >= 0) tape.time(t)
    if (t > 20000) finish(t)
    scene.update({ samples: samples.current, t: Math.max(0, t), pointer: at, down: down.current }, dt)
    if (t < 0) return

    // Départ et arrivée du tracé
    if (!done.current) {
      const pulse = (Math.sin(now / 220) + 1) / 2
      const spot = ([x, y], r, alpha) => {
        const q = rig.project(world(x, y, scene.height))
        ctx.strokeStyle = rgba(TEAL, alpha)
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      if (!samples.current.length) spot(p.line[0], 9 + pulse * 10, 1 - pulse * 0.7)
      spot([ex, ey], 11, 0.9)
    }
    const bad = down.current && off
    const msg = done.current ? 'Incision terminée' : down.current ? (off ? 'Tu t’écartes du tracé !' : 'Bien, continue') : samples.current.length ? 'Reprends où tu étais' : 'Pose le scalpel sur le point vert et suis le tracé'
    pill(ctx, msg, rig.W / 2, 32, { color: bad ? '#ffb3bb' : '#f4fbfa', tint: bad ? '#4a0d17' : undefined, max: rig.W - 40 })
    const score = scoreIncision(p, samples.current)
    glass(ctx, 20, rig.H - 62, 168, 42, 14)
    label(ctx, 'PRÉCISION', 36, rig.H - 48, { size: 9.5, color: '#a9c9c4', weight: 700, align: 'left', tracking: 1.3 })
    bar(ctx, 36, rig.H - 36, 98, 6, score / 100, score >= 60 ? TEAL : AMBER)
    label(ctx, String(score), 174, rig.H - 40, { size: 17, weight: 800, align: 'right' })
    edgeFlash(ctx, rig, RED, bad ? 0.22 : 0)
  }

  const move = (pos, scene, rig) => {
    pointer.current = onPatient(pos, scene, rig)
    if (clock.started) tape.move(clock.ms(), pointer.current)
  }
  if (replay) return <Stage build={build} frame={frame} w={w} cursor="default" />
  return (
    <Stage
      build={build}
      frame={frame}
      w={w}
      onMove={move}
      onDown={(pos, scene, rig) => {
        move(pos, scene, rig)
        if (!clock.started || done.current) return
        down.current = true
        tape.down(clock.ms(), pointer.current)
      }}
      onUp={() => {
        if (down.current) tape.up(clock.ms())
        down.current = false
      }}
    />
  )
}

/* ---------- 2. Intervention : une cible à la fois, sans toucher artère ni nerf ---------- */

const DONE_TEXT = { screw: 'Vissé', fragment: 'Retiré', bleed: 'Clampé' }

export function InterventionPhase({ p, kind, playing, onDone, tape = NO_TAPE, replay }) {
  const w = useHudWidth(720)
  const own = useClock()
  const clock = replay?.clock || own
  const clicks = useRef([])
  const hit = useRef(new Set())
  const hitAt = useRef({})
  const pops = useRef([])
  const badAt = useRef(-1e9)
  const pointer = useRef(null)
  const done = useRef(false)
  const build = useMemo(() => interventionScene(p, kind), [p, kind])

  const act = (t, at, pos, scene) => {
    const now = performance.now()
    clicks.current.push([t, Math.round(at.x), Math.round(at.y)])
    const r = clickResult(p, hit.current, t, at.x, at.y)
    const pop = { x: pos.x, y: pos.y - 24, born: now }
    if (r.target != null) {
      hit.current.add(r.target)
      hitAt.current[r.target] = now
      pops.current.push({ ...pop, text: DONE_TEXT[kind] || 'Fait', color: TEAL })
    } else if (r.hazard) {
      badAt.current = now
      pops.current.push({ ...pop, text: 'Lésion !', color: RED })
    } else pops.current.push({ ...pop, text: 'Dans le vide', color: AMBER })
    scene.act(r.target != null ? 'ok' : r.hazard ? 'hazard' : 'miss', at)
  }
  const click = (pos, scene, rig) => {
    const at = onPatient(pos, scene, rig)
    pointer.current = at
    if (!clock.started || done.current) return
    const t = clock.ms()
    tape.down(t, at)
    act(t, at, pos, scene)
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    replay?.play((e) => {
      if (e[1] === 'u') return
      const at = { x: e[2], y: e[3] }
      pointer.current = at
      if (e[1] === 'd') act(e[0], at, rig.project(world(at.x, at.y, scene.height)), scene)
    })
    if (t >= 0) tape.time(t)
    scene.update({ t, now, hit: hit.current, hitAt: hitAt.current, pointer: pointer.current }, dt)
    if (t < 0) return
    // Rayon des règles → rayon à l'écran, à cet endroit
    const place = (g, r) => {
      const c = scene.point(g)
      const a = rig.project(c)
      const b = rig.project(world(g.x + r, g.y, c.y))
      return { x: a.x, y: a.y, r: Math.hypot(b.x - a.x, b.y - a.y) }
    }
    p.targets.forEach((g, i) => {
      if (hit.current.has(i) || t < g.at || t > g.at + g.life) return
      const left = 1 - (t - g.at) / g.life
      const q = place(g, g.r + 5)
      ring(ctx, q.x, q.y, q.r, left, left < 0.3 ? RED : TEAL, 3)
    })
    for (const h of p.hazards) {
      const color = h.kind === 'artery' ? RED : AMBER
      const q = place(h, h.r)
      ctx.save()
      ctx.strokeStyle = rgba(color, 0.55)
      ctx.lineWidth = 1.4
      ctx.setLineDash([4, 5])
      ctx.lineDashOffset = -now / 60
      ctx.beginPath()
      ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
      pill(ctx, h.kind === 'artery' ? 'Artère' : 'Nerf', q.x, q.y + q.r + 12, { size: 9.5, color, alpha: 0.75 })
    }
    popTexts(ctx, pops.current, now, 700, 22)
    edgeFlash(ctx, rig, '#ff1e3c', 0.5 * (1 - (now - badAt.current) / 450))
    glass(ctx, rig.W - 104, 16, 86, 36, 18)
    label(ctx, `${hit.current.size} / ${p.targets.length}`, rig.W - 61, 35, { size: 17, weight: 800 })
    timeBar(ctx, rig, 1 - t / p.duration, TEAL)
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone({ intervention: clicks.current }, scoreIntervention(p, clicks.current))
    }
  }

  const move = (pos, scene, rig) => {
    pointer.current = onPatient(pos, scene, rig)
    if (clock.started) tape.move(clock.ms(), pointer.current)
  }
  if (replay) return <Stage build={build} frame={frame} w={w} cursor="default" />
  return <Stage build={build} frame={frame} w={w} onMove={move} onDown={click} />
}

/* ---------- 3. Suture : la bonne flèche à chaque point ---------- */

const ANGLE = { ArrowRight: 0, ArrowDown: Math.PI / 2, ArrowLeft: Math.PI, ArrowUp: -Math.PI / 2 }

function arrowKey(ctx, x, y, size, key, { alpha = 1, color = '#f4fbfa', tint } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  glass(ctx, x - size / 2, y - size / 2, size, size, size * 0.26, { tint, alpha: 0.72 })
  ctx.translate(x, y)
  ctx.rotate(ANGLE[key])
  ctx.strokeStyle = color
  ctx.lineWidth = size * 0.1
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(-size * 0.22, 0)
  ctx.lineTo(size * 0.22, 0)
  ctx.moveTo(size * 0.02, -size * 0.2)
  ctx.lineTo(size * 0.22, 0)
  ctx.lineTo(size * 0.02, size * 0.2)
  ctx.stroke()
  ctx.restore()
}

// Croix directionnelle tactile, en bas à droite
const PAD = { ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 0], ArrowRight: [1, 0] }
const padAt = (rig, key) => ({ x: rig.W - 92 + PAD[key][0] * 50, y: rig.H - 46 + PAD[key][1] * 50 })

export function SuturePhase({ p, playing, onDone, tape = NO_TAPE, replay }) {
  const w = useHudWidth(720)
  const own = useClock()
  const clock = replay?.clock || own
  const presses = useRef([])
  const state = useRef({ idx: 0, shakeAt: -1e9, stitchedAt: [], slips: 0, over: false })
  const n = p.sequence.length
  const build = useMemo(() => sutureScene(n), [n])
  const touch = useRef(!replay && window.matchMedia?.('(pointer: coarse)').matches)

  const press = (key, at) => {
    const s = state.current
    if (!clock.started || s.over) return
    const t = at ?? clock.ms()
    tape.key(t, key)
    presses.current.push([t, key])
    if (s.idx >= n || t > (s.idx + 1) * p.slot) return
    if (key === p.sequence[s.idx]) {
      s.stitchedAt[s.idx] = performance.now()
      s.idx++
    } else {
      s.shakeAt = performance.now()
      s.slips++
    }
  }
  const pressRef = useRef(press)
  pressRef.current = press
  useEffect(() => {
    if (replay) return undefined
    const onKey = (e) => {
      if (!(e.key in ANGLE) || e.repeat) return
      e.preventDefault()
      pressRef.current(e.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [replay])

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    replay?.play((e) => e[1] === 'k' && press(e[2], e[0]))
    if (t >= 0) tape.time(t)
    const s = state.current
    const lost = !(s.idx >= n) && t > (s.idx + 1) * p.slot
    if ((s.idx >= n || lost) && !s.over) {
      s.over = true
      s.lost = lost
      setTimeout(() => onDone({ suture: presses.current }, scoreSuture(p, presses.current)), 700)
    }
    if (s.slips) {
      s.slips = 0
      scene.mistake()
    }
    scene.update({ idx: s.idx, stitchedAt: s.stitchedAt, now, over: s.over, lost: s.lost }, dt)
    if (t < 0) return

    const shake = Math.max(0, 1 - (now - s.shakeAt) / 300)
    const cx = touch.current ? rig.W * 0.3 : rig.W / 2
    pill(ctx, `Point ${Math.min(s.idx + 1, n)} / ${n}`, rig.W / 2, 32)
    if (!s.over) {
      const y = rig.H - 62
      const x = cx + Math.sin(now / 25) * 10 * shake
      const left = Math.min(1, ((s.idx + 1) * p.slot - t) / p.slot)
      arrowKey(ctx, x, y, 66, p.sequence[s.idx], { tint: shake ? '#5a0f1a' : '#0b3a34', color: shake ? '#ffb3bb' : '#d8fff6' })
      bar(ctx, cx - 40, y + 42, 80, 5, left, left < 0.3 ? RED : TEAL)
      p.sequence.slice(s.idx + 1, s.idx + 4).forEach((k, i) => arrowKey(ctx, cx + 62 + i * 40, y, 32, k, { alpha: 0.7 - i * 0.18 }))
      if (touch.current) for (const key of Object.keys(PAD)) {
        const q = padAt(rig, key)
        arrowKey(ctx, q.x, q.y, 44, key)
      }
    } else pill(ctx, s.lost ? 'Le fil a lâché' : 'Suture terminée', rig.W / 2, rig.H - 52, { size: 18, color: s.lost ? '#ffb3bb' : TEAL, tint: s.lost ? '#4a0d17' : '#0b3a34' })
    edgeFlash(ctx, rig, RED, shake * 0.35)
  }

  const tap = (pos, scene, rig) => {
    for (const key of Object.keys(PAD)) {
      const q = padAt(rig, key)
      if (touch.current && Math.abs(q.x - pos.x) < 25 && Math.abs(q.y - pos.y) < 25) return press(key)
    }
    return undefined
  }
  return <Stage build={build} frame={frame} w={w} onDown={replay ? undefined : tap} cursor="default" />
}
