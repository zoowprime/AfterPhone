import { useEffect, useState } from 'react'

/* Taille de l'écran de l'AfterPad : couché sur ordinateur, debout sur téléphone.
   Les tailles sont celles d'un vrai iPad ; tout est ensuite réduit d'un bloc (scale). */

const BEZEL = 16
const LANDSCAPE = { w: 1180, h: 820 }

function measure() {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const landscape = vw >= 700 && vw > vh * 0.95
  if (landscape) {
    const frame = { w: LANDSCAPE.w + BEZEL * 2, h: LANDSCAPE.h + BEZEL * 2 }
    return { ...LANDSCAPE, landscape, scale: Math.min(1.15, (vw - 40) / frame.w, (vh - 40) / frame.h) }
  }
  // Debout : assez étroit pour que le texte reste lisible sur un téléphone
  const w = vw < 700 ? 600 : 820
  const room = { w: vw - 16, h: vh - (vw < 700 ? 96 : 40) }
  const scale = Math.min(1.15, room.w / (w + BEZEL * 2))
  const h = Math.round(Math.min(w * 1.44, Math.max(w * 1.1, room.h / scale - BEZEL * 2)))
  return { w, h, landscape, scale: Math.min(scale, room.h / (h + BEZEL * 2)) }
}

export function usePadSize() {
  const [size, setSize] = useState(measure)
  useEffect(() => {
    const update = () => setSize(measure())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return size
}
