import { useId, useState } from 'react'
import { itemIconUrl } from '../panelApi'
import './BodySilhouette.css'

/* =========================================
   SILHOUETTE DE L'INVENTAIRE : corps en verre (homme ou femme selon
   la carte d'identité) et 4 emplacements portés : tête, visage, torse, dos.
   Les règles (équiper, retirer, bonus du sac) sont vérifiées par le bot.
   ========================================= */

// Formes du corps (viewBox 200 × 440). Les morceaux se recouvrent : le contour
// est calculé sur l'ensemble par le filtre, on ne voit donc qu'une seule silhouette.
const BODIES = {
  Homme: {
    head: <ellipse cx="100" cy="42" rx="21" ry="26" />,
    parts: (
      <>
        <rect x="90" y="60" width="20" height="26" rx="6" />
        <path d="M100 80c22 0 40 4 50 14 6 8 2 36-8 56-4 25-6 50-4 78H62c2-28 0-53-4-78-10-20-14-48-8-56 10-10 28-14 50-14z" />
        <path d="M62 224h76c4 22 2 38-6 50H68c-8-12-10-28-6-50z" />
      </>
    ),
    arms: { d: ['M56 98c-12 42-16 92-18 182', 'M144 98c12 42 16 92 18 182'], width: 23, hands: [[38, 290], [162, 290]] },
    legs: { d: ['M84 262l-4 80-2 78', 'M116 262l4 80 2 78'], width: 30, feet: [[76, 424], [124, 424]] },
  },
  Femme: {
    head: (
      <>
        <path d="M77 44c-4-32 50-32 46 0 2 22 6 36-2 44H79c-8-8-4-22-2-44z" />
        <ellipse cx="100" cy="43" rx="19" ry="24" />
      </>
    ),
    parts: (
      <>
        <rect x="92" y="60" width="16" height="28" rx="6" />
        <path d="M100 84c16 0 30 3 38 11 6 9 2 31-4 47-6 16-10 30-8 44 4 18 12 34 12 54H62c0-20 8-36 12-54 2-14-2-28-8-44-6-16-10-38-4-47 8-8 22-11 38-11z" />
        <path d="M62 238h76c4 20 0 36-8 48H70c-8-12-12-28-8-48z" />
      </>
    ),
    arms: { d: ['M64 100c-14 42-18 92-20 176', 'M136 100c14 42 18 92 20 176'], width: 18, hands: [[44, 282], [156, 282]] },
    legs: { d: ['M86 276l-4 76-2 68', 'M114 276l4 76 2 68'], width: 26, feet: [[80, 424], [120, 424]] },
  },
}

// Ce qui se voit sur le corps quand un emplacement est occupé
const WORN_SHAPES = {
  Homme: {
    tete: <path d="M77 30c2-22 44-22 46 0l18 4c2 4-2 6-6 6H77z" />,
    visage: <path d="M80 40h17v8c0 4-3 6-8 6s-9-2-9-6zm23 0h17v8c0 4-4 6-9 6s-8-2-8-6zm-6 3h6" />,
    torse: <path d="M66 96h22l12 10 12-10h22l6 16-4 40 2 70H62l2-70-4-40z" />,
    dos: <path d="M62 94l20 0-6 120h-14zm76 0h-20l6 120h14z" />,
  },
  Femme: {
    tete: <path d="M79 31c2-21 40-21 42 0l16 4c2 4-2 6-6 6H79z" />,
    visage: <path d="M82 41h15v7c0 4-3 6-7 6s-8-2-8-6zm21 0h15v7c0 4-4 6-8 6s-7-2-7-6zm-6 3h6" />,
    torse: <path d="M70 98h20l10 9 10-9h20l6 14-4 32 0 56H70l0-56-4-32z" />,
    dos: <path d="M68 96h18l-6 112H68zm64 0h-18l6 112h12z" />,
  },
}

const SIDES = { left: ['tete', 'torse'], right: ['visage', 'dos'] }

function SlotIcon({ item }) {
  const [broken, setBroken] = useState(false)
  if (!item.icon || broken) return <span className="pn-body-fallback">{item.name.slice(0, 2).toUpperCase()}</span>
  return <img src={itemIconUrl(item.icon)} alt="" loading="lazy" onError={() => setBroken(true)} />
}

function SlotButton({ slot, onPick }) {
  return (
    <button
      type="button"
      className={`pn-body-slot ${slot.item ? 'is-worn' : ''}`}
      onClick={() => onPick(slot)}
      aria-label={slot.item ? `${slot.name} : ${slot.item.name}` : `${slot.name} : vide`}
    >
      <span className="pn-body-slot-box">{slot.item ? <SlotIcon item={slot.item} /> : <span className="pn-body-empty" />}</span>
      <span className="pn-body-slot-text">
        <small>{slot.name}</small>
        <strong>{slot.item ? slot.item.name : 'Vide'}</strong>
      </span>
    </button>
  )
}

function BodySilhouette({ body, onPick }) {
  const uid = useId().replace(/:/g, '')
  const shape = BODIES[body.sex] || BODIES.Homme
  const worn = WORN_SHAPES[body.sex] || WORN_SHAPES.Homme
  const bySlot = Object.fromEntries(body.slots.map((s) => [s.id, s]))

  return (
    <section className="pn-body" aria-label={`Équipement porté (silhouette ${body.sex.toLowerCase()})`}>
      <div className="pn-body-side">
        {SIDES.left.map((id) => bySlot[id] && <SlotButton key={id} slot={bySlot[id]} onPick={onPick} />)}
      </div>

      <svg className="pn-body-figure" viewBox="0 0 200 440" role="img" aria-hidden="true">
        <defs>
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="440" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#D63FD0" />
            <stop offset="0.5" stopColor="#9B5CF0" />
            <stop offset="1" stopColor="#02DBE7" />
          </linearGradient>
          {/* Contour lumineux de l'ensemble + intérieur presque transparent */}
          <filter id={`f${uid}`} x="-20%" y="-10%" width="140%" height="120%">
            <feMorphology in="SourceGraphic" operator="dilate" radius="1.8" result="grown" />
            <feComposite in="grown" in2="SourceAlpha" operator="out" result="edge" />
            <feGaussianBlur in="edge" stdDeviation="3.5" result="glow" />
            <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.13 0" result="glass" />
            <feMerge>
              <feMergeNode in="glass" />
              <feMergeNode in="glow" />
              <feMergeNode in="edge" />
            </feMerge>
          </filter>
        </defs>

        <g filter={`url(#f${uid})`} fill={`url(#g${uid})`} stroke={`url(#g${uid})`} strokeLinecap="round" strokeLinejoin="round">
          <g stroke="none">
            {shape.head}
            {shape.parts}
            {shape.arms.hands.map(([x, y]) => <circle key={`h${x}`} cx={x} cy={y} r={shape.arms.width / 2 - 1} />)}
            {shape.legs.feet.map(([x, y]) => <ellipse key={`p${x}`} cx={x} cy={y} rx="14" ry="8" />)}
          </g>
          <g fill="none">
            {shape.arms.d.map((d) => <path key={d} d={d} strokeWidth={shape.arms.width} />)}
            {shape.legs.d.map((d) => <path key={d} d={d} strokeWidth={shape.legs.width} />)}
          </g>
        </g>

        {/* Objets portés, dessinés par-dessus le corps */}
        <g className="pn-body-worn">
          {['dos', 'torse', 'tete', 'visage'].map((id) => bySlot[id]?.item && <g key={id} className={`is-${id}`}>{worn[id]}</g>)}
        </g>
      </svg>

      <div className="pn-body-side">
        {SIDES.right.map((id) => bySlot[id] && <SlotButton key={id} slot={bySlot[id]} onPick={onPick} />)}
      </div>
    </section>
  )
}

export default BodySilhouette
