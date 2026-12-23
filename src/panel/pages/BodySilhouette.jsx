import { useId, useState } from 'react'
import { itemIconUrl } from '../panelApi'
import './BodySilhouette.css'

/* =========================================
   SILHOUETTE DE L'INVENTAIRE : corps en verre (homme ou femme selon
   la carte d'identité) et 4 emplacements portés : sac, gilet, parachute, accessoire.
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
    cap: <path d="M77 30c2-22 44-22 46 0l18 4c2 4-2 6-6 6H77z" />,
    glasses: <path d="M80 40h17v8c0 4-3 6-8 6s-9-2-9-6zm23 0h17v8c0 4-4 6-9 6s-8-2-8-6zm-6 3h6" />,
    gilet: <path d="M66 96h22l12 10 12-10h22l6 16-4 40 2 70H62l2-70-4-40z" />,
    parachute: <path d="M60 92h18l-4 112H62zm80 0h-18l4 112h12zM74 150h52v12H74z" />,
    // Sac de sport tenu à la main droite (poignées + sac)
    sac: <path d="M150 276c0-14 24-14 24 0h-5c0-8-14-8-14 0zm-14 4h52c8 0 10 6 10 12v20c0 6-2 10-10 10h-52c-8 0-10-4-10-10v-20c0-6 2-12 10-12zm6 14h40" />,
  },
  Femme: {
    cap: <path d="M79 31c2-21 40-21 42 0l16 4c2 4-2 6-6 6H79z" />,
    glasses: <path d="M82 41h15v7c0 4-3 6-7 6s-8-2-8-6zm21 0h15v7c0 4-4 6-8 6s-7-2-7-6zm-6 3h6" />,
    gilet: <path d="M70 98h20l10 9 10-9h20l6 14-4 32 0 56H70l0-56-4-32z" />,
    parachute: <path d="M66 94h16l-4 104H68zm68 0h-16l4 104h10zM78 146h44v11H78z" />,
    sac: <path d="M144 268c0-13 22-13 22 0h-5c0-7-12-7-12 0zm-13 4h48c7 0 9 5 9 11v18c0 6-2 9-9 9h-48c-7 0-9-3-9-9v-18c0-6 2-11 9-11zm5 13h38" />,
  },
}
// Forme de l'accessoire porté (casquette par défaut)
const ACCESSORY_SHAPE = { lunettes_soleil: 'glasses' }

const SIDES = { left: ['sac', 'gilet'], right: ['parachute', 'accessoire'] }

// Dessin d'un emplacement vide (trait fin, comme les icônes du panel)
const EMPTY_ICONS = {
  sac: <path d="M5 9h14l-1 10H6zM9 9V7a3 3 0 0 1 6 0v2M5 13h14" />,
  gilet: <path d="M8 4l4 3 4-3 3 2v14H5V6zM12 7v13M8 12h2M14 12h2" />,
  parachute: <path d="M3 11a9 7 0 0 1 18 0c-2-1.5-4-1.5-6 0-2-1.5-4-1.5-6 0-2-1.5-4-1.5-6 0zM3 11l9 9 9-9M9 11l3 9 3-9M10 20h4v2h-4z" />,
  accessoire: <path d="M4 15c0-6 4-9 8-9s7 3 7 8l3 1c1 .5 0 1.5-1 1.5H4zM12 6v4" />,
}

function SlotIcon({ item }) {
  const [broken, setBroken] = useState(false)
  if (!item.icon || broken) return <span className="pn-body-fallback">{item.name.slice(0, 2).toUpperCase()}</span>
  return <img src={itemIconUrl(item.icon)} alt="" onError={() => setBroken(true)} />
}

function SlotButton({ slot, onPick, dragProps, dropProps }) {
  return (
    <button
      type="button"
      className={`pn-body-slot ${slot.item ? 'is-worn' : ''}`}
      {...dropProps(`body:${slot.id}`)}
      {...(slot.item ? dragProps({ from: 'body', item: slot.item, slot }) : {})}
      onClick={() => onPick(slot)}
      aria-label={slot.item ? `${slot.name} : ${slot.item.name}` : `${slot.name} : vide`}
    >
      <span className="pn-body-slot-box">{slot.item ? <SlotIcon item={slot.item} /> : <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {EMPTY_ICONS[slot.id]}
          </svg>}</span>
      <span className="pn-body-slot-text">
        <small>{slot.name}</small>
        <strong>{slot.item ? slot.item.name : 'Vide'}</strong>
      </span>
    </button>
  )
}

// dragProps / dropProps : glisser-déposer (voir useItemDrag.jsx)
const NO_DRAG = () => ({})

function BodySilhouette({ body, onPick, dragProps = NO_DRAG, dropProps = NO_DRAG }) {
  const uid = useId().replace(/:/g, '')
  const shape = BODIES[body.sex] || BODIES.Homme
  const worn = WORN_SHAPES[body.sex] || WORN_SHAPES.Homme
  const bySlot = Object.fromEntries(body.slots.map((s) => [s.id, s]))

  return (
    <section className="pn-body" data-drop-area="body" aria-label={`Équipement porté (silhouette ${body.sex.toLowerCase()})`}>
      <div className="pn-body-side">
        {SIDES.left.map((id) => bySlot[id] && <SlotButton key={id} slot={bySlot[id]} onPick={onPick} dragProps={dragProps} dropProps={dropProps} />)}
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
          {['parachute', 'gilet', 'accessoire', 'sac'].map((id) => {
            const item = bySlot[id]?.item
            if (!item) return null
            const shape = id === 'accessoire' ? worn[ACCESSORY_SHAPE[item.itemId] || 'cap'] : worn[id]
            return (
              <g key={id} className={`is-${id}`}>
                {shape}
              </g>
            )
          })}
        </g>
      </svg>

      <div className="pn-body-side">
        {SIDES.right.map((id) => bySlot[id] && <SlotButton key={id} slot={bySlot[id]} onPick={onPick} dragProps={dragProps} dropProps={dropProps} />)}
      </div>
    </section>
  )
}

export default BodySilhouette
