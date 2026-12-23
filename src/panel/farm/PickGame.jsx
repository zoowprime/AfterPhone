import { useMemo, useRef } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock } from '../../minigames/hooks'
import { LIME, RED, glass, label, pill, popTexts, ring, timeBar, useHudWidth } from '../../minigames/hud'
import { eggsScene } from '../../minigames/scenes/animals'
import { harvestScene } from '../../minigames/scenes/crops'

/* =========================================
   RÉCOLTE et ŒUFS — même règle : des objets apparaissent un court instant,
   on clique les bons (mûrs, œufs) et on laisse les autres (verts, poules).
   Les clics bruts [t, n°] partent au serveur (fieldRules.js).
   ========================================= */

const TINT = '#1c140c'

function PickPlay({ p, playing, onDone, build, texts }) {
  const w = useHudWidth()
  const clock = useClock()
  const gestures = useRef([])
  const got = useRef(new Map()) // id → bon choix ?
  const pops = useRef([])
  const pointer = useRef(null)
  const done = useRef(false)
  const reach = w < 600 ? 40 : 46

  const visible = (it, t) => !got.current.has(it.id) && t >= it.at && t <= it.at + it.life

  const down = (pos, scene) => {
    pointer.current = pos
    if (!clock.started || done.current) return
    const t = clock.ms()
    let best = null
    let bestD = reach
    for (const it of p.list) {
      if (!visible(it, t)) continue
      const q = scene.point(it.id)
      const d = Math.hypot(pos.x - q.x, pos.y - q.y)
      if (d < bestD) {
        best = it
        bestD = d
      }
    }
    if (!best) return
    gestures.current.push([t, best.id])
    got.current.set(best.id, best.ripe)
    scene.take(best.id, best.ripe)
    const q = scene.point(best.id)
    pops.current.push({ x: q.x, y: q.y - 34, text: best.ripe ? texts.good : texts.bad, color: best.ripe ? '#d6ffb8' : RED, born: performance.now() })
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone(gestures.current)
    }
    scene.update({ t, pointer: pointer.current }, dt)
    if (t < 0) return
    for (const it of p.list) {
      if (!visible(it, t)) continue
      const left = 1 - (t - it.at) / it.life
      const q = scene.point(it.id)
      ring(ctx, q.x, q.y, w < 600 ? 17 : 27, left, left < 0.3 ? RED : '#fff2c8', 2.6, 'rgba(255,255,255,0.12)')
    }
    const b = scene.basket()
    const x = Math.max(40, Math.min(rig.W - 40, b.x))
    const y = Math.min(rig.H - 46, b.y)
    glass(ctx, x - 26, y - 18, 52, 36, 18, { tint: TINT })
    label(ctx, String([...got.current.values()].filter(Boolean).length), x, y + 1, { size: 19, weight: 800, color: LIME })
    pill(ctx, done.current ? 'Terminé' : texts.hint, rig.W / 2, 34, { tint: TINT, max: rig.W - 32 })
    popTexts(ctx, pops.current, now, 900, 20)
    timeBar(ctx, rig, 1 - t / p.duration)
  }

  return (
    <Stage
      build={build}
      frame={frame}
      w={w}
      onDown={down}
      onMove={(pos) => {
        pointer.current = pos
      }}
      cursor="pointer"
    />
  )
}

export function HarvestPlay({ p, crop, playing, onDone }) {
  const build = useMemo(() => harvestScene(p, crop), [p, crop])
  return <PickPlay p={p} playing={playing} onDone={onDone} build={build} texts={{ good: 'Mûr !', bad: 'Pas mûr', hint: 'Clique les produits mûrs' }} />
}

export function EggsPlay({ p, playing, onDone }) {
  const build = useMemo(() => eggsScene(p), [p])
  return <PickPlay p={p} playing={playing} onDone={onDone} build={build} texts={{ good: 'Un œuf !', bad: 'Elle couve !', hint: 'Ramasse les œufs, pas les poules' }} />
}
