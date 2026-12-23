import { useEffect } from 'react'
import { phoneStorage } from '../../system/phoneStorage'

/* =========================================
   BOUCLE DE JEU SUR UN CANVAS (commun aux jeux)
   -----------------------------------------
   - Ajuste la taille du canvas à l'écran (net sur écrans Retina).
   - Appelle frameRef.current(dt, ctx, largeur, hauteur) à chaque image.
   - dt est plafonné : un onglet en pause ne fait pas « sauter » le jeu.
   ========================================= */

export function useGameCanvas(canvasRef, frameRef) {
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let width = 0
    let height = 0
    let dpr = 1
    let raf = 0
    let last = performance.now()

    // clientWidth ignore l'animation d'ouverture de l'app (transform)
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (width > 0 && height > 0) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        frameRef.current?.(dt, ctx, width, height)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [canvasRef, frameRef])
}

/* Meilleur score enregistré sur le téléphone */
export function loadBest(key) {
  const value = Number(phoneStorage.getItem(key))
  return Number.isFinite(value) ? value : 0
}

export function saveBest(key, value) {
  phoneStorage.setItem(key, String(value))
}
