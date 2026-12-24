import { useState } from 'react'
import './VehicleImage.css'

/* =========================================
   IMAGE D'UN VÉHICULE : public/vehicles/<id>.webp (1200 × 675)
   Pas d'image : la silhouette de sa catégorie. Pour ajouter ou remplacer une image,
   il suffit de déposer le fichier avec l'id du véhicule (AfterBot src/dealership/vehicles.json).
   ========================================= */

const CAR = 'M8 44c-3 0-5-2-5-5v-5c0-4 3-6 7-7l16-3 13-10c3-2 6-3 10-3h21c4 0 8 1 11 4l11 9 16 3c5 1 8 4 8 9v3c0 3-2 5-5 5h-5a11 11 0 0 0-22 0H41a11 11 0 0 0-22 0H8zm22-9a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm65 0a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM42 24h20v-9H50c-2 0-4 1-5 2l-6 5c-1 1 0 2 3 2zm25 0h20c2 0 2-1 1-2l-6-5c-1-1-3-2-5-2H67v9z'
const VAN = 'M8 46c-3 0-5-2-5-5V12c0-3 2-5 5-5h63c5 0 9 2 12 6l12 14 15 4c5 1 8 5 8 10v0c0 3-2 5-5 5h-6a11 11 0 0 0-22 0H42a11 11 0 0 0-22 0H8zm23-9a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm65 0a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM66 27h19l-8-10c-1-2-3-2-5-2h-6v12z'
const BIKE = 'M27 25a16 16 0 1 1 0 32 16 16 0 0 1 0-32zm0 7a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm66-7a16 16 0 1 1 0 32 16 16 0 0 1 0-32zm0 7a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM36 20h22l8 5 12-6-5-9h-9V5h13l14 24-5 3-6-9-10 8-6 15H48c0-11-7-19-17-21l5-5z'
const BOAT = 'M4 34h112c-3 11-10 18-22 18H26C13 52 6 45 4 34zm28-4 9-14c1-2 3-3 5-3h20c3 0 5 1 7 3l12 14H32z'
const PLANE = 'M6 30c0-3 6-6 14-6h22L30 6h9l22 18h34l9-13h8l-4 17c4 1 6 2 6 4 0 3-6 5-14 5H62L42 55h-9l10-18H22c-9 0-16-3-16-7z'
const SHAPES = { van: VAN, camion: VAN, moto: BIKE, bateau: BOAT, aerien: PLANE }

export default function VehicleImage({ id, category, alt = '', eager = false }) {
  const [broken, setBroken] = useState(null)
  if (broken === id) {
    return (
      <span className="pn-vehicle-img is-shape" role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        <svg viewBox="0 0 120 60" aria-hidden="true">
          <path d={SHAPES[category] || CAR} fillRule="evenodd" />
        </svg>
      </span>
    )
  }
  return (
    <span className="pn-vehicle-img">
      <img src={`/vehicles/${id}.webp`} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable="false" onError={() => setBroken(id)} />
    </span>
  )
}
