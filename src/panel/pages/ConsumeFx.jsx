import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { itemIconUrl } from '../panelApi'
import './ConsumeFx.css'

/* =========================================
   CONSOMMER UN OBJET (animation, moins de 2 secondes)
   - Nourriture : l'objet arrive en grand et se fait croquer, avec des miettes
   - Boisson    : il penche et se vide
   - Caisse     : elle tremble puis éclate en lumière
   Autour, l'anneau de faim ou de soif remonte jusqu'à sa nouvelle valeur.
   On peut continuer à cliquer dessous : rien n'est bloqué.
   ========================================= */

const STEPS_MS = [340, 640, 940, 1240] // coups de dents, ou gorgées
const END_MS = 2050

const RING_R = 92
const RING_LEN = 2 * Math.PI * RING_R

// Une bouchée = trois ronds qui se chevauchent (icône de 100 × 100), de la droite vers la gauche
const BITES = [
  [[92, 14, 17], [96, 36, 18], [82, 26, 13]],
  [[92, 62, 19], [74, 48, 17], [90, 88, 18]],
  [[58, 20, 21], [52, 48, 19], [66, 78, 21], [66, 34, 16], [44, 90, 18]],
  [[20, 20, 32], [22, 54, 32], [24, 86, 32], [44, 6, 22], [44, 68, 22]],
]

// Miettes ou gouttes : direction et taille fixes, pour rester légères
const BITS = [
  [-64, 46, 7], [-38, 74, 5], [-12, 60, 8], [16, 82, 5], [40, 58, 7], [68, 70, 5], [82, 30, 6], [-84, 20, 5],
]

function Bits() {
  return BITS.map(([x, y, size]) => <i key={x} className="pn-eat-bit" style={{ '--x': `${x}px`, '--y': `${y}px`, '--s': `${size}px` }} />)
}

function ConsumeFx({ item, from, to, onEnd }) {
  const mask = useId()
  const [step, setStep] = useState(0)
  useEffect(() => {
    const timers = STEPS_MS.map((ms, i) => setTimeout(() => setStep(i + 1), ms))
    timers.push(setTimeout(onEnd, END_MS))
    return () => timers.forEach(clearTimeout)
  }, [onEnd])

  const kind = item.opens ? 'pack' : item.thirst > item.hunger ? 'drink' : 'food'
  const need = kind === 'drink' ? 'thirst' : 'hunger'
  const gains = [
    item.hunger > 0 && { id: 'hunger', text: `+${item.hunger} % faim` },
    item.thirst > 0 && { id: 'thirst', text: `+${item.thirst} % soif` },
  ].filter(Boolean)
  const level = Math.max(0, Math.min(100, (step ? to : from)?.[need] ?? 0))
  const icon = item.icon ? itemIconUrl(item.icon) : null

  return createPortal(
    <div className={`pn-eat is-${kind}`} aria-hidden="true">
      <div className="pn-eat-stage">
        {kind !== 'pack' && to && (
          <svg className="pn-eat-ring" viewBox="0 0 200 200">
            <circle className="pn-eat-track" cx="100" cy="100" r={RING_R} />
            <circle
              className="pn-eat-bar"
              cx="100"
              cy="100"
              r={RING_R}
              strokeDasharray={RING_LEN}
              strokeDashoffset={RING_LEN * (1 - level / 100)}
            />
          </svg>
        )}
        {/* La clé relance la secousse à chaque bouchée */}
        <div className="pn-eat-item">
          <div key={kind === 'food' ? step : 0} className={step ? 'pn-eat-hit' : ''}>
            {!icon ? (
              <span className="pn-item-fallback">{item.name.slice(0, 2).toUpperCase()}</span>
            ) : kind === 'food' ? (
              <svg viewBox="0 0 100 100">
                <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                  <rect width="100" height="100" fill="#fff" />
                  {BITES.slice(0, step)
                    .flat()
                    .map(([x, y, r]) => (
                      <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#000" />
                    ))}
                </mask>
                <image href={icon} width="100" height="100" mask={`url(#${mask})`} />
              </svg>
            ) : kind === 'drink' ? (
              <>
                <img className="pn-eat-glass" src={icon} alt="" />
                <img className="pn-eat-liquid" src={icon} alt="" style={{ clipPath: `inset(${step * 25}% 0 0 0)` }} />
              </>
            ) : (
              <img src={icon} alt="" />
            )}
          </div>
        </div>
        {step > 0 && (kind !== 'pack' || step === STEPS_MS.length) && (
          <span key={step} className="pn-eat-bits">
            <Bits />
          </span>
        )}
        {gains.length > 0 && (
          <span className="pn-eat-gain">
            {gains.map((g) => (
              <strong key={g.id} className={`is-${g.id}`}>
                {g.text}
              </strong>
            ))}
          </span>
        )}
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}

export default ConsumeFx
