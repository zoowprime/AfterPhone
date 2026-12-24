import { useState } from 'react'
import { plain } from '../tablet/ui'
import '../vehicles/VehicleImage.css'
import './Realestate.css'

/* =========================================
   IMAGE D'UN BIEN (cadre 16:9)
   1. sa photo : public/properties/<id>.webp ;
   2. sinon la vue de son quartier : public/properties/areas/<quartier>.webp, signalée comme telle ;
   3. sinon un dessin selon son type.
   ========================================= */

const HOUSE = 'M60 8 14 34v3h8v17h24V40h28v14h24V37h8v-3z'
const TOWER = 'M34 56V8h34v48h-9v-9H43v9zm38 0V22h20v34zM41 15v5h6v-5zm14 0v5h6v-5zM41 26v5h6v-5zm14 0v5h6v-5zM41 37v5h6v-5zm14 0v5h6v-5zM79 29v5h6v-5zm0 11v5h6v-5z'
const DEPOT = 'M60 8 12 26v30h14V32h68v24h14V26zM32 38h56v5H32zm0 8h56v10H32z'
const TRAILER = 'M14 14h82c6 0 10 4 10 10v22H88a9 9 0 0 1-18 0H14c-3 0-5-2-5-5V19c0-3 2-5 5-5zm6 8v12h18V22zm26 0v12h18V22zm28 0v18h12V22z'
const SHAPES = { appartement: TOWER, studio: TOWER, bureau: TOWER, garage: DEPOT, entrepot: DEPOT, box: DEPOT, caravane: TRAILER }

const areaFile = (area) => plain(area).replace(/[^a-z0-9]+/g, '_')

export default function PropertyImage({ p, alt = '', eager = false }) {
  const own = `/properties/${p.image}.webp`
  const [failed, setFailed] = useState([])
  const src = [own, `/properties/areas/${areaFile(p.area)}.webp`].find((s) => !failed.includes(s))
  if (!src) {
    return (
      <span className="pn-vehicle-img is-shape" role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        <svg viewBox="0 0 120 60" aria-hidden="true">
          <path d={SHAPES[p.type] || HOUSE} fillRule="evenodd" />
        </svg>
      </span>
    )
  }
  return (
    <span className="pn-vehicle-img re-img">
      <img key={src} src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable="false" onError={() => setFailed((f) => [...f, src])} />
      {src !== own && <em>Vue du quartier</em>}
    </span>
  )
}
