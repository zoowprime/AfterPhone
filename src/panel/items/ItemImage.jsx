import { useState } from 'react'
import { itemIconUrl } from '../panelApi'
import './ItemImage.css'

/* =========================================
   IMAGE D'UN PRODUIT DANS UN CATALOGUE
   Armes, chargeur, gilet et parachute : l'image du jeu, public/weapons/<id>.webp.
   Les autres objets, ou une image absente : l'icône de l'inventaire.
   « afterphone:12 » (objet numéroté) : l'icône de son modèle.
   ========================================= */

const PHOTOS = new Set([
  'pistolets', 'revolvers', 'mitraillettes', 'fusils_pompe', 'fusils_assaut', 'fusils_tactiques', 'fusils_precision',
  'mitrailleuses', 'lanceurs', 'explosifs', 'corps_a_corps',
])
const FULL = ['gilet_pare_balles', 'parachute'] // vraies photos, avec leur décor
const ALSO = new Set(['chargeur', ...FULL])

export default function ItemImage({ id, category, alt = '', eager = false }) {
  const [broken, setBroken] = useState([]) // adresses qui n'ont rien donné
  const src = [(PHOTOS.has(category) || ALSO.has(id)) && `/weapons/${id}.webp`, itemIconUrl(String(id).split(':')[0])].find((s) => s && !broken.includes(s))
  const photo = src?.startsWith('/weapons/')
  return (
    <span className={`pn-item-img ${photo ? 'is-photo' : ''} ${photo && FULL.includes(id) ? 'is-full' : ''}`}>
      {src && <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable="false" onError={() => setBroken((b) => [...b, src])} />}
    </span>
  )
}
