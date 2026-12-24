import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/* =========================================
   MOUVEMENTS DU PANEL
   - reducedMotion     : le joueur a demandé moins d'animations (réglage de son appareil)
   - useSlideDirection : sens du glissement entre deux pages (1 vers la droite, -1 vers la gauche)
   - useExitFade       : une fenêtre qui se ferme s'efface au lieu de disparaître d'un coup
   - useSessionFx      : 'start' ou 'stop' pendant l'animation d'entrée et de sortie du jeu
   - useOpening        : true pendant l'ouverture du panel (portes, voir Boot.jsx)
   - useCellMotion     : les objets glissent d'une case à l'autre quand l'inventaire change
   ========================================= */

export const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
export const EASE_SPRING = 'cubic-bezier(0.3, 1.35, 0.45, 1)'

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// index : place de la page dans la navigation
export function useSlideDirection(id, index) {
  const [shown, setShown] = useState({ id, index, direction: 0 })
  if (shown.id !== id) {
    const next = { id, index, direction: index >= shown.index ? 1 : -1 }
    setShown(next)
    return next.direction
  }
  return shown.direction
}

// Le joueur vient d'entrer en jeu (ou d'en sortir) : l'état déjà là au chargement ne compte pas
const SESSION_FX_MS = 1500
export function useSessionFx(ready, inGame) {
  const [seen, setSeen] = useState({ ready, inGame })
  const [fx, setFx] = useState(null)
  if (seen.ready !== ready || seen.inGame !== inGame) {
    setSeen({ ready, inGame })
    setFx(seen.ready && ready ? (inGame ? 'start' : 'stop') : null)
  }
  useEffect(() => {
    if (!fx) return undefined
    const timer = setTimeout(() => setFx(null), SESSION_FX_MS)
    return () => clearTimeout(timer)
  }, [fx])
  return fx
}

// Le panel vient de s'ouvrir (chargement terminé, ou serveur de retour)
const OPENING_MS = 2300
export function useOpening(ready) {
  const [seen, setSeen] = useState(false)
  const [opening, setOpening] = useState(false)
  if (seen !== ready) {
    setSeen(ready)
    setOpening(ready && !reducedMotion())
  }
  useEffect(() => {
    if (!opening) return undefined
    const timer = setTimeout(() => setOpening(false), OPENING_MS)
    return () => clearTimeout(timer)
  }, [opening])
  return opening
}

const EXIT_MS = 180

// À mettre sur le fond d'une fenêtre. React la retire, on la garde affichée le
// temps du fondu (classe « is-leaving »), sans qu'on puisse encore cliquer dessus.
export function useExitFade(ref) {
  useLayoutEffect(() => {
    const node = ref.current
    const parent = node?.parentNode
    if (!parent) return undefined
    return () => {
      queueMicrotask(() => {
        if (node.isConnected || !parent.isConnected || reducedMotion()) return
        node.inert = true
        node.classList.add('is-leaving')
        parent.append(node)
        setTimeout(() => node.remove(), EXIT_MS)
      })
    }
  }, [ref])
}

// Place d'un élément dans son conteneur, sans compter les animations en cours
function layoutPosition(node, container) {
  let x = 0
  let y = 0
  for (let el = node; el && el !== container; el = el.offsetParent) {
    x += el.offsetLeft
    y += el.offsetTop
  }
  return { x, y }
}

// Conteneur (position: relative) dont les objets portent « data-flip="<id>" ».
// Objet déplacé : il glisse vers sa nouvelle case. Nouvel objet : il apparaît en grandissant.
// Renvoie quiet() : les objets qui arrivent au prochain affichage se posent sans animation
// (ils viennent d'être lâchés à la main).
export function useCellMotion(containerRef) {
  const known = useRef(null)
  const quiet = useRef(false)
  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const still = reducedMotion()
    const before = known.current
    const now = new Map()
    let arrivals = 0
    for (const node of container.querySelectorAll('[data-flip]')) {
      const place = layoutPosition(node, container)
      now.set(node.dataset.flip, place)
      if (still || node.closest('[data-flip-quiet]')) continue
      const old = before?.get(node.dataset.flip)
      if (old) {
        const dx = old.x - place.x
        const dy = old.y - place.y
        if (dx || dy) {
          node.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 280, easing: EASE_OUT })
        }
      } else if (!quiet.current) {
        // Première ouverture : les objets arrivent l'un après l'autre
        node.animate([{ opacity: 0, transform: 'scale(0.82)' }, { opacity: 1, transform: 'none' }], {
          duration: 260,
          delay: before ? 0 : arrivals * 22,
          easing: EASE_SPRING,
          fill: 'backwards',
        })
        arrivals += 1
      }
    }
    if (before && [...now.keys()].some((id) => !before.has(id))) quiet.current = false
    known.current = now
  })
  return () => {
    quiet.current = true
  }
}
