/* Point GPS dans une bulle : petite vue du ciel, nom de l'endroit. Toucher = ouvrir la carte. */

import { useEffect, useState } from 'react'
import { GROUND, SIZE, findTile, loadTiles } from '../../panel/map/mapFiles'

const WIDTH = 236
const HEIGHT = 128
const LEVEL = 6
const TILE = 200 // largeur d'un morceau de carte à l'écran

// Les morceaux de la vue aérienne qui couvrent l'aperçu, le point au centre
function piecesAround({ x, y }) {
  const count = 2 ** LEVEL
  const left = (x / SIZE / GROUND.scale - GROUND.left) * count * TILE - WIDTH / 2
  const top = (y / SIZE / GROUND.scale - GROUND.top) * count * TILE - HEIGHT / 2
  const pieces = []
  for (let row = Math.floor(top / TILE); row * TILE < top + HEIGHT; row++) {
    for (let col = Math.floor(left / TILE); col * TILE < left + WIDTH; col++) {
      if (row < 0 || col < 0 || row >= count || col >= count) continue
      const { up, address } = findTile(LEVEL, col, row)
      const part = 2 ** up // image d'un niveau au-dessus : on n'en montre qu'un morceau
      pieces.push({
        key: `${col}-${row}`,
        style: {
          left: Math.round(col * TILE - left),
          top: Math.round(row * TILE - top),
          width: TILE,
          height: TILE,
          backgroundImage: `url("${address}")`,
          backgroundSize: `${part * TILE}px`,
          backgroundPosition: `${-(col % part) * TILE}px ${-(row % part) * TILE}px`,
        },
      })
    }
  }
  return pieces
}

export default function SpotCard({ spot, onOpen }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    loadTiles()
      .then(() => alive && setReady(true))
      .catch(() => {}) // sans aperçu, le point s'ouvre quand même
    return () => {
      alive = false
    }
  }, [])

  return (
    <button type="button" className="ms-spot" onClick={onOpen} aria-label={`Point GPS : ${spot.name}. Ouvrir la carte`}>
      <span className="ms-spot-view" style={{ width: WIDTH, height: HEIGHT }} aria-hidden="true">
        {ready && piecesAround(spot).map((piece) => <i key={piece.key} style={piece.style} />)}
        <SpotPin />
      </span>
      <span className="ms-spot-name">{spot.name}</span>
      <span className="ms-spot-open">Ouvrir la carte</span>
    </button>
  )
}

// La pointe est au centre de l'aperçu
const SpotPin = () => (
  <svg className="ms-spot-pin" viewBox="0 0 34 42" width="34" height="42">
    <path d="M17 41C26 30.5 32 24 32 16.5a15 15 0 1 0-30 0C2 24 8 30.5 17 41Z" fill="#ff3b6b" stroke="#fff" strokeWidth="2.5" />
    <circle cx="17" cy="16.5" r="5.5" fill="#fff" />
  </svg>
)
