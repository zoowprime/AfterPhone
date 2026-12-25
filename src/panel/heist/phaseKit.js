import { useRef } from 'react'
import { pill } from '../../minigames/hud'

/* Communs aux gestes de braquage, de cambriolage et de vol de véhicule */

export const TINT = '#170a24'
export const PINK = '#ff6ec7'
export const TEAL = '#4fe3e8'
export const say = (ctx, rig, text, color) => pill(ctx, text, rig.W / 2, rig.H - 48, { tint: TINT, color, max: rig.W - 32 })
export const pop = (list, at, text, good) => list.push({ x: at.x, y: at.y, text, color: good ? '#ffd9f2' : '#ff9a9a', born: performance.now() })
export const alarmed = (alarmAt) => Boolean(alarmAt) && Date.now() >= alarmAt

// Fin du geste : laisse voir l'ouverture, puis rend le score une seule fois
export function useEnd(onDone) {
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
