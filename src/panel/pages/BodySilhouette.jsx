import { useId, useState } from 'react'
import { Icon } from '../icons'
import { itemIconUrl } from '../panelApi'
import { BODIES, WORN_SHAPES } from './bodyShapes'
import './BodySilhouette.css'

/* =========================================
   SILHOUETTE DE L'INVENTAIRE : corps en verre (homme ou femme selon
   la carte d'identité) et 4 emplacements portés : sac, gilet, parachute, accessoire.
   Avec sa photo, le joueur voit son propre personnage détouré à la place du corps dessiné :
   les objets portés restent visibles dans les emplacements.
   Les règles (équiper, retirer, bonus du sac) sont vérifiées par le bot.
   ========================================= */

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

function BodySilhouette({ body, onPick, onPhoto, dragProps = NO_DRAG, dropProps = NO_DRAG }) {
  const uid = useId().replace(/:/g, '')
  const [broken, setBroken] = useState(null) // photo illisible : on revient à la silhouette
  const shape = BODIES[body.sex] || BODIES.Homme
  const worn = WORN_SHAPES[body.sex] || WORN_SHAPES.Homme
  const bySlot = Object.fromEntries(body.slots.map((s) => [s.id, s]))

  return (
    <section className="pn-body" data-drop-area="body" aria-label={`Équipement porté (silhouette ${body.sex.toLowerCase()})`}>
      <div className="pn-body-side">
        {SIDES.left.map((id) => bySlot[id] && <SlotButton key={id} slot={bySlot[id]} onPick={onPick} dragProps={dragProps} dropProps={dropProps} />)}
      </div>

      <div className="pn-body-center">
        {/* Un bot pas encore à jour n'envoie pas « photo » : pas de bouton */}
        {body.photo !== undefined && (
          <button type="button" className="pn-body-add" onClick={onPhoto} aria-label={body.photo ? 'Changer la photo de mon personnage' : 'Ajouter une photo de mon personnage'} title={body.photo ? 'Changer la photo' : 'Ajouter la photo de ton personnage'}>
            {body.photo ? <Icon name="camera" size={17} /> : <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>}
          </button>
        )}
        {body.photo && broken !== body.photo ? (
          <div className="pn-body-figure is-photo">
            <img className="pn-body-photo" src={body.photo} alt="Ton personnage" draggable="false" onError={() => setBroken(body.photo)} />
          </div>
        ) : (
          <svg className="pn-body-figure" viewBox="22 4 156 432" role="img" aria-hidden="true">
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

            <g filter={`url(#f${uid})`} fill={`url(#g${uid})`}>
              {shape.hair && <path d={shape.hair} />}
              <path d={shape.head} />
              <path d={shape.trunk} />
              <path d={shape.arms} />
            </g>

            {/* Objets portés, dessinés par-dessus le corps */}
            <g className="pn-body-worn">
              {['parachute', 'gilet', 'accessoire', 'sac'].map((id) => {
                const item = bySlot[id]?.item
                if (!item) return null
                const [outline, lines] = id === 'sac' ? worn.bag : id === 'accessoire' ? worn[ACCESSORY_SHAPE[item.itemId] || 'cap'] : worn[id]
                return (
                  <g key={id} className={`is-${id}`}>
                    {id === 'sac' && <path d={worn.strap} />}
                    <path className={id === 'sac' ? 'pn-body-bag' : ''} d={outline} />
                    {lines && <path className="pn-body-lines" d={lines} />}
                  </g>
                )
              })}
            </g>
          </svg>
        )}
      </div>

      <div className="pn-body-side">
        {SIDES.right.map((id) => bySlot[id] && <SlotButton key={id} slot={bySlot[id]} onPick={onPick} dragProps={dragProps} dropProps={dropProps} />)}
      </div>
    </section>
  )
}

export default BodySilhouette
