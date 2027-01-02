import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/* =========================================
   VISITE GUIDÉE, à la première ouverture d'une tablette (puis avec « Aide »)
   Retenue par l'appareil : une fois pour les métiers ('job'), une fois pour l'illégal ('illegal').
   ========================================= */

const KEY = 'pn-tablet-tour-'
export const tourSeen = (id) => {
  try {
    return Boolean(localStorage.getItem(KEY + id))
  } catch {
    return true // navigation privée : ne pas la remontrer à chaque fois
  }
}

const STEPS = [
  ['todo', 'Commence ici', 'La tablette te dit ce qui attend. Le bouton rose fait l’action ou t’y emmène.'],
  ['want', 'Ou dis ce que tu veux', 'Chaque case ouvre directement le bon écran.'],
  ['tabs', 'Tout est toujours là', 'Les mêmes rubriques, à la même place, avec leur nom.'],
  ['help', 'Perdu ?', '« Aide » relance cette visite quand tu veux.'],
]

export default function Tour({ id, screen, page, onEnd }) {
  const [step, setStep] = useState(0)
  const [spot, setSpot] = useState(null)
  const tip = useRef(null)
  const [target, title, text] = STEPS[step]

  const end = () => {
    try {
      localStorage.setItem(KEY + id, '1')
    } catch { /* rien à retenir */ }
    page.current?.scrollTo(0, 0)
    onEnd()
  }
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      end()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  useLayoutEffect(() => {
    let frame = 0
    const place = () => {
      // Au tout premier affichage, la tablette n'est pas encore en place : l'instant d'après, oui
      if (!screen.current || !page.current) {
        frame = requestAnimationFrame(place)
        return undefined
      }
      const box = screen.current.getBoundingClientRect()
      let el = screen.current.querySelector(`[data-tour="${target}"]`)
      if (!el) return setStep((s) => Math.min(s + 1, STEPS.length - 1))
      // Écran étroit : la première chose à faire suffit, sinon la bulle ne tient plus
      if (target === 'todo' && box.width < 700) el = el.querySelector('li') || el
      const inside = page.current.contains(el)
      if (inside) page.current.scrollTop += el.getBoundingClientRect().top - page.current.getBoundingClientRect().top - 14
      const r = el.getBoundingClientRect()
      const q = page.current.getBoundingClientRect()
      const top = Math.max(r.top, inside ? q.top : 0) - box.top
      const bottom = Math.min(r.bottom, inside ? q.bottom : Infinity) - box.top
      const left = r.left - box.left
      const { offsetWidth: w, offsetHeight: h } = tip.current
      const side = left + r.width + 18 + w < box.width
      let y = side ? top : bottom + 18
      if (!side && y + h > box.height - 10) y = top - h - 18
      return setSpot({
        hole: { left: left - 5, top: top - 5, width: r.width + 10, height: bottom - top + 10 },
        tip: { left: side ? left + r.width + 18 : Math.min(Math.max(14, left), box.width - w - 14), top: Math.min(Math.max(10, y), box.height - h - 10) },
      })
    }
    place()
    tip.current?.querySelector('button')?.focus({ preventScroll: true })
    window.addEventListener('resize', place)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', place)
    }
  }, [target, screen, page])

  const last = step === STEPS.length - 1
  return (
    <div className="dt-tour">
      <div className="dt-hole" style={spot?.hole} />
      <div ref={tip} className="dt-tip" style={spot?.tip || { visibility: 'hidden' }} role="dialog" aria-label="Visite guidée">
        <h2>{title}</h2>
        <p>{text}</p>
        <div>
          <button type="button" className="dt-button" onClick={() => (last ? end() : setStep(step + 1))}>{last ? 'J’ai compris' : 'Suivant'}</button>
          {!last && <button type="button" className="dt-button is-soft" onClick={end}>Passer</button>}
        </div>
        <small>{step + 1} sur {STEPS.length}</small>
      </div>
    </div>
  )
}
