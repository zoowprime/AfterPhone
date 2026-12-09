import { useEffect, useRef } from 'react'

/* Outils communs aux mini-jeux de l'hôpital (canvas 720 × 400, net sur écran Retina) */

export const W = 720
export const H = 400

/* ---------- Canvas : boucle d'animation et repère 720 × 400 ---------- */

export function useCanvasLoop(draw) {
  const ref = useRef(null)
  const drawRef = useRef(draw)
  drawRef.current = draw
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let raf = 0
    const frame = (now) => {
      const dpr = window.devicePixelRatio || 1
      const cssW = canvas.clientWidth || W
      if (canvas.width !== Math.round(cssW * dpr)) {
        canvas.width = Math.round(cssW * dpr)
        canvas.height = Math.round((cssW * H * dpr) / W)
      }
      const k = canvas.width / W
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.clearRect(0, 0, W, H)
      drawRef.current(ctx, now)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
  return ref
}

// Position du pointeur dans le repère du canvas
export function toCanvas(canvas, e) {
  const r = canvas.getBoundingClientRect()
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
}

export function text(ctx, str, x, y, { size = 16, color = '#e8fffb', align = 'center', weight = 600, alpha = 1 } = {}) {
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(str, x, y)
  ctx.globalAlpha = 1
}

