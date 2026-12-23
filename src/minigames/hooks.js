import { useEffect, useRef } from 'react'

/* Horloge et commandes communes aux mini-jeux */

/* Horloge d'une partie : démarre à la première image affichée après « Commencer »,
   pour que la fabrication du décor ne mange pas le temps du joueur.
   tick(playing, now) → ms écoulées, ou -1 avant le départ. */
export function useClock() {
  const t0 = useRef(null)
  const clock = useRef(null)
  clock.current ??= {
    tick(playing, now) {
      if (t0.current === null && playing) t0.current = performance.now()
      return t0.current === null ? -1 : Math.max(0, now - t0.current)
    },
    get started() {
      return t0.current !== null
    },
    ms: () => Math.round(performance.now() - t0.current),
  }
  return clock.current
}

/* Barre d'espace : appui et relâchement (le relâchement du doigt compte aussi) */
export function useSpace(onDown, onUp) {
  const calls = useRef({})
  calls.current = { onDown, onUp }
  useEffect(() => {
    const kd = (e) => {
      if (e.code !== 'Space' || e.target.closest?.('button, input, textarea')) return
      e.preventDefault()
      if (!e.repeat) calls.current.onDown()
    }
    const ku = (e) => {
      if (e.code === 'Space') calls.current.onUp?.()
    }
    const pu = () => calls.current.onUp?.()
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    window.addEventListener('pointerup', pu)
    window.addEventListener('pointercancel', pu)
    window.addEventListener('blur', pu)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('pointerup', pu)
      window.removeEventListener('pointercancel', pu)
      window.removeEventListener('blur', pu)
    }
  }, [])
}
