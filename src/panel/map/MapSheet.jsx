import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { CATEGORIES } from './categories'
import { placePhoto } from './mapFiles'

/* Fiche d'un lieu : photo du bâtiment, nom, ouvert ou fermé, description.
   point = icône du staff ou d'un patron ; place = lieu du jeu (fichier de la carte) */

const STATES = { open: 'Ouvert', closed: 'Fermé' }

export default function MapSheet({ point, place, gone, staff, goal, onClose, onGoal, onShare, onEdit, onMove, onDelete, onHide }) {
  const [large, setLarge] = useState(false)
  const [broken, setBroken] = useState(false)
  const item = point || place
  const category = CATEGORIES[point ? point.category : place.cat]
  const photo = broken ? null : point ? point.photo : place.photo ? placePhoto(place.id) : null
  const description = point && (point.description || point.activity)

  return (
    <aside className="pn-map-sheet" aria-label={item.name}>
      <button type="button" className="pn-map-close" onClick={onClose} aria-label="Fermer la fiche">
        <Icon name="close" size={17} />
      </button>
      {photo ? (
        <button type="button" className="pn-map-photo" onClick={() => setLarge(true)} aria-label="Agrandir la photo">
          <img key={photo} src={photo} alt={`Bâtiment : ${item.name}`} onError={() => setBroken(true)} />
        </button>
      ) : (
        <div className="pn-map-photo is-empty">
          <Icon name="camera" size={30} />
          {point?.canEdit ? 'Ajoute une photo du bâtiment' : 'Pas encore de photo'}
        </div>
      )}
      <div className="pn-map-info">
        <header>
          <Icon name={category.icon} size={34} />
          <div>
            <h2>{item.name}</h2>
            <p>{[category.label, place?.area].filter(Boolean).join(', ')}</p>
          </div>
        </header>
        {point?.state && <span className={`pn-map-state is-${point.state}`}>{STATES[point.state]}</span>}
        {description && <p className="pn-map-text">{description}</p>}
        <div className="pn-map-buttons">
          <button type="button" className={point?.canEdit ? 'pn-ghost-button' : 'pn-button'} onClick={() => onShare(item)}>
            <Icon name="chat" size={17} /> Envoyer par message
          </button>
          <button type="button" className="pn-ghost-button" onClick={onGoal}>
            <Icon name="target" size={17} /> {goal ? 'Enlever la destination' : 'Destination'}
          </button>
        </div>
        {point?.canEdit && (
          <div className="pn-map-buttons">
            <button type="button" className="pn-button" onClick={onEdit}>
              Modifier
            </button>
            <button type="button" className="pn-ghost-button" onClick={onMove}>
              Déplacer
            </button>
            <button type="button" className="pn-ghost-button is-danger" onClick={onDelete}>
              Retirer
            </button>
          </div>
        )}
        {place && staff && !gone && (
          <div className="pn-map-buttons">
            <button type="button" className="pn-ghost-button" onClick={onHide}>
              Retirer de la carte
            </button>
          </div>
        )}
      </div>
      {large &&
        createPortal(
          <button type="button" className="pn-map-large" onClick={() => setLarge(false)} onKeyDown={(e) => e.key === 'Escape' && setLarge(false)} aria-label="Fermer la photo" autoFocus>
            <img src={photo} alt={`Bâtiment : ${item.name}`} />
          </button>,
          document.querySelector('.pn-root') || document.body,
        )}
    </aside>
  )
}
