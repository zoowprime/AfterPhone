import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/* =========================================
   VISITE GUIDÉE DU CÔTÉ STAFF
   Éclaire une partie de l'écran (data-tour) et l'explique. Le cadre change de page quand il faut.
   ========================================= */

const STEPS = [
  { target: 'find', title: 'Commence toujours ici', text: 'Écris ce que tu veux faire avec tes mots : « donner objet », « prison », « tomates » ou le nom d’un joueur.' },
  { target: 'todo', title: 'Ce qui attend l’équipe', text: 'Les chiffres jaunes montrent ce qu’il reste à traiter. Un clic t’y emmène.' },
  { target: 'sections', title: 'Tout est rangé par besoin', text: 'Cinq rubriques. Un cadenas veut dire que c’est réservé aux Resp. staff et aux Admins.' },
  { target: 'head', page: 'players', title: 'Jamais perdu', text: 'Chaque page explique à quoi elle sert, et « Comment faire ? » te donne les étapes.' },
]

export default function StaffTour({ page, go, onEnd }) {
  const [step, setStep] = useState(0)
  const [hole, setHole] = useState(null)
  const tip = useRef(null)
  const { target, page: wanted = 'home', title, text } = STEPS[step]

  useEffect(() => {
    if (page !== wanted) go(wanted)
  }, [page, wanted, go])

  useLayoutEffect(() => {
    if (page !== wanted) return undefined
    const element = document.querySelector(`[data-tour="${target}"]`)
    if (!element) {
      // Compteurs absents (bot pas à jour) : on passe à la suite
      setStep((s) => Math.min(s + 1, STEPS.length - 1))
      return undefined
    }
    const place = (scroll) => {
      if (scroll) window.scrollTo({ top: Math.max(0, element.getBoundingClientRect().top + window.scrollY - 150) })
      const r = element.getBoundingClientRect()
      const height = Math.min(r.height + 16, window.innerHeight * 0.5)
      setHole({ left: Math.max(4, r.left - 8), top: r.top - 8, width: Math.min(r.width + 16, window.innerWidth - 8), height })
    }
    place(true)
    const again = () => place(false)
    window.addEventListener('resize', again)
    window.addEventListener('scroll', again, { passive: true })
    return () => {
      window.removeEventListener('resize', again)
      window.removeEventListener('scroll', again)
    }
  }, [page, wanted, target])

  const last = step === STEPS.length - 1
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onEnd()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onEnd])
  useEffect(() => {
    tip.current?.querySelector('.pn-button')?.focus({ preventScroll: true })
  }, [step, hole === null]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!hole) return null
  const width = Math.min(360, window.innerWidth - 32)
  return createPortal(
    <div className="sx-tour" role="dialog" aria-modal="true" aria-label={title}>
      <span className="sx-tour-hole" style={hole} />
      <div
        ref={tip}
        className="sx-tour-tip"
        style={{ width, left: Math.min(Math.max(16, hole.left), window.innerWidth - width - 16), top: Math.min(hole.top + hole.height + 12, window.innerHeight - 220) }}
      >
        <h3>{title}</h3>
        <p>{text}</p>
        <div>
          <small>
            {step + 1} sur {STEPS.length}
          </small>
          {!last && (
            <button type="button" className="pn-mini" onClick={onEnd}>
              Passer
            </button>
          )}
          <button
            type="button"
            className="pn-button"
            onClick={() => {
              if (!last) return setStep(step + 1)
              onEnd()
              return go('home')
            }}
          >
            {last ? 'C’est compris' : 'Suivant'}
          </button>
        </div>
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}
