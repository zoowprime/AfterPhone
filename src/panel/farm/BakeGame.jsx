import { useMemo, useRef } from 'react'
import Stage from '../../minigames/engine/Stage'
import { useClock } from '../../minigames/hooks'
import { glass, pill, popTexts, useHudWidth } from '../../minigames/hud'
import { ovenScene } from '../../minigames/scenes/farm'
import { bakeEnd, bakeMinDuration, browning, loafPoints } from './fieldRules'

/* =========================================
   MINI-JEU « FOURNIL » (blé de la ferme → pains)
   Quatre pains cuisent dans le four à bois, chacun à sa vitesse.
   Clique un pain pour le sortir quand sa jauge arrive dans la zone dorée.
   Clics bruts [t, n°] → serveur.
   ========================================= */

export function BakePlay({ p, playing, onDone }) {
  const w = useHudWidth()
  const clock = useClock()
  const gestures = useRef([])
  const outAt = useRef(Array(p.loaves).fill(null))
  const pops = useRef([])
  const pointer = useRef(null)
  const done = useRef(false)
  const build = useMemo(() => ovenScene(p.loaves), [p])

  const down = (pos, scene) => {
    pointer.current = pos
    if (!clock.started || done.current) return
    const t = clock.ms()
    // Le pain (ou sa jauge) le plus proche du clic
    const half = Math.abs(scene.point(1).x - scene.point(0).x) / 2
    const i = outAt.current.findIndex((_, k) => {
      const q = scene.point(k)
      return Math.abs(pos.x - q.x) < half && pos.y > q.y - half * 1.2 && pos.y < scene.gauge(k).y + 30
    })
    if (i < 0 || outAt.current[i] !== null) return
    const b = browning(p, i, t)
    if (b > p.burn) return
    gestures.current.push([t, i])
    outAt.current[i] = t
    const pts = loafPoints(p, i, t)
    const q = scene.point(i)
    pops.current.push({ x: q.x, y: q.y - 60, text: pts >= 0.95 ? 'Parfait' : pts >= 0.6 ? 'Bien doré' : b < 1 ? 'Trop pâle' : 'Trop cuit', color: pts >= 0.6 ? '#ffe08a' : '#ff9a7a', born: performance.now() })
  }

  const frame = (ctx, now, dt, scene, rig) => {
    const t = clock.tick(playing, now)
    const allOut = t >= 0 && outAt.current.every((o, i) => o !== null || browning(p, i, t) > p.burn)
    const lastOut = Math.max(0, ...outAt.current.filter((o) => o !== null))
    const end = Math.max(bakeMinDuration(p) + 700, allOut ? lastOut + 1100 : bakeEnd(p) + 600)
    if ((allOut || t > bakeEnd(p) + 600) && t >= end && !done.current) {
      done.current = true
      onDone(gestures.current)
    }
    const list = outAt.current.map((o, i) => ({ b: Math.max(0, browning(p, i, o ?? Math.max(0, t))), out: o === null ? -1 : (t - o) / 1000 }))
    scene.update({ list, pointer: pointer.current }, dt)
    if (t < 0) return

    const gw = Math.min(100, Math.abs(scene.gauge(1).x - scene.gauge(0).x) - 14)
    list.forEach(({ b, out }, i) => {
      const q = scene.gauge(i)
      const x = q.x - gw / 2
      const at = (v) => x + (Math.min(p.burn, Math.max(0, v)) / p.burn) * gw
      ctx.save()
      ctx.globalAlpha = out < 0 ? 1 : 0.45
      glass(ctx, x - 5, q.y - 10, gw + 10, 20, 10, { tint: '#1c140c', alpha: 0.75 })
      const g = ctx.createLinearGradient(x, 0, x + gw, 0)
      g.addColorStop(0, '#f3e2b8')
      g.addColorStop(1 / p.burn, '#cf8f3e')
      g.addColorStop(1, '#2a1a10')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.roundRect(x, q.y - 4, gw, 8, 4)
      ctx.fill()
      ctx.strokeStyle = '#ffd45a'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.roundRect(at(1 - p.tolerance / 2), q.y - 8, at(1 + p.tolerance / 2) - at(1 - p.tolerance / 2), 16, 4)
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.roundRect(at(b) - 2, q.y - 9, 4, 18, 2)
      ctx.fill()
      ctx.restore()
    })
    popTexts(ctx, pops.current, now, 1000, 22)
    pill(ctx, allOut ? 'Fournée terminée' : 'Sors chaque pain quand il est doré', rig.W / 2, 34, { tint: '#1c140c' })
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
