import { useEffect, useRef, useState } from 'react'
import backgrounds from 'virtual:panel-backgrounds'
import './PanelBackdrop.css'

/* =========================================
   FOND DU PANEL
   - Dégradé violet → noir, toujours là.
   - Par-dessus, très discrètement, les images de public/panel-bg défilent
     comme un écran de chargement : une à la fois, zoom lent avec un léger
     glissement, puis fondu vers la suivante. Ordre mélangé, en boucle.
   - Seulement 2 calques d'image ; la suivante est chargée avant le fondu.
   - En pause quand l'onglet est caché. Mouvements réduits : pas de zoom.
   ========================================= */

const SLIDE_MS = 9500 // durée d'une image avant le fondu
const FADE_MS = 1800 // durée du fondu (doit suivre le CSS)

// Glissement horizontal seulement (en % de l'image), un au hasard par image :
// le haut de l'image (les visages) reste toujours visible
const PANS = [-2, 2, -1.5, 1.5, -1, 1]

function shuffle(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function preload(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => (img.decode ? img.decode().catch(() => {}).then(() => resolve(true)) : resolve(true))
    img.onerror = () => resolve(false)
    img.src = src
  })
}

const panOf = (n) => PANS[n % PANS.length]

function PanelBackdrop() {
  const [order] = useState(() => shuffle(backgrounds))
  // Deux calques : celui de devant est visible, l'autre attend la suivante
  const [layers, setLayers] = useState(() =>
    order.length ? [{ src: order[0], n: 0, pan: panOf(Math.floor(Math.random() * PANS.length)) }, null] : [null, null],
  )
  const [front, setFront] = useState(0)
  const [ready, setReady] = useState(false) // première image chargée
  const [hidden, setHidden] = useState(() => document.visibilityState === 'hidden')
  const step = useRef(0)

  // Première image : affichée seulement une fois chargée (fondu d'entrée)
  useEffect(() => {
    if (!order.length) return undefined
    let alive = true
    preload(order[0]).then((ok) => alive && ok && setReady(true))
    return () => {
      alive = false
    }
  }, [order])

  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // Image suivante : chargée d'abord, puis fondu entre les deux calques
  useEffect(() => {
    if (order.length < 2 || !ready || hidden) return undefined
    let alive = true
    const timer = setTimeout(async () => {
      const n = step.current + 1
      const src = order[n % order.length]
      if (!(await preload(src)) || !alive) return
      step.current = n
      const back = 1 - front
      setLayers((current) => {
        const next = [...current]
        next[back] = { src, n, pan: panOf(n + Math.floor(Math.random() * PANS.length)) }
        return next
      })
      setFront(back)
    }, SLIDE_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [order, ready, hidden, front])

  return (
    <div className={`pn-backdrop ${hidden ? 'is-paused' : ''}`} aria-hidden="true">
      {/* Sous la barre du haut (et au-dessus de celle du bas sur mobile) */}
      <div className="pn-backdrop-stage">
      {layers.map((layer, index) =>
        layer ? (
          <div
            // Nouvelle clé à chaque image : l'animation de zoom repart de zéro
            key={`${index}-${layer.n}`}
            className={`pn-backdrop-slide ${ready && index === front ? 'is-visible' : ''}`}
            style={{
              backgroundImage: `url("${layer.src}")`,
              '--pn-pan-x': `${layer.pan}%`,
              '--pn-slide-ms': `${SLIDE_MS + FADE_MS * 2}ms`,
            }}
          />
        ) : null,
      )}
      </div>
      {order.length > 0 && <div className="pn-backdrop-tint" />}
    </div>
  )
}

export default PanelBackdrop
