import { Marker } from 'maplibre-gl'
import { inside } from './mapFiles'

/* =========================================
   CARTE : LES TERRITOIRES EN COULEUR
   - createTerritories : les calques (couleur, bord, nom) et l'outil de dessin du staff.
     Les boutons et les champs sont dans Territories.jsx.
   - Un contour (ring) est une liste de points [x, y] de la carte, sans répéter le premier.
   - Dessiner, selon draft.step :
       'pick'  : toucher un quartier prend son contour (leonida.js surligne celui qui est visé)
       'trace' : chaque toucher pose un point ; toucher le premier ferme la zone
       'edit'  : les points se glissent ; un petit point entre deux en ajoute un
     Un point glissé tout près d'un point d'une autre zone s'y colle : deux zones voisines se touchent sans trou.
   ========================================= */

const STICK = 11 // pixels
const TAP = 4 // un double-clic ne pose pas deux points au même endroit

/* ---------- Géométrie ---------- */

const toSegment = (x, y, [ax, ay], [bx, by]) => {
  const [dx, dy] = [bx - ax, by - ay]
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}
const sides = (ring) => ring.map((point, i) => [point, ring[(i + 1) % ring.length]])

export const boxOf = (ring) => {
  const [xs, ys] = [0, 1].map((i) => ring.map((p) => p[i]))
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]]
}

// Où écrire le nom : le point le plus loin des bords, toujours dans la zone même si elle est courbée
function heart(ring) {
  const [[left, top], [right, bottom]] = boxOf(ring)
  const edges = sides(ring)
  let best = { x: (left + right) / 2, y: (top + bottom) / 2, far: -1 }
  for (let i = 1; i < 24; i++) {
    for (let j = 1; j < 24; j++) {
      const [x, y] = [left + ((right - left) * i) / 24, top + ((bottom - top) * j) / 24]
      if (!inside({ x, y }, ring)) continue
      const far = Math.min(...edges.map(([a, b]) => toSegment(x, y, a, b)))
      if (far > best.far) best = { x, y, far }
    }
  }
  return best
}

const turn = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))

// Vrai si le contour se croise lui-même (un « 8 »)
export function crosses(ring) {
  const edges = sides(ring)
  return edges.some(([a, b], i) =>
    edges.some(([c, d], j) => j > i + 1 && !(i === 0 && j === edges.length - 1) && turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0),
  )
}

/* ---------- Calques ---------- */

const line = (width) => ({ 'line-color': ['get', 'color'], 'line-width': width })
const ROUND = { 'line-join': 'round', 'line-cap': 'round' }

export function createTerritories(map, { toLngLat, toSpot, font }) {
  let zones = []
  let visible = true
  let draft = null // { id?, step, ring, color, chosen }
  let on = {} // onRing(ring, point choisi), onChoose(i), onClose()
  let live = [] // le contour pendant qu'on glisse un point
  let handles = []

  const shape = (ring, type = 'Polygon') => {
    const path = (type === 'Polygon' ? [...ring, ring[0]] : ring).map(([x, y]) => toLngLat(x, y))
    return { type, coordinates: type === 'Polygon' ? [path] : path }
  }
  const put = (source, features) => map.getSource(source).setData({ type: 'FeatureCollection', features: features.map(([geometry, properties]) => ({ type: 'Feature', geometry, properties })) })

  for (const id of ['territories', 'territory-names', 'draft']) map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })

  function draw() {
    const shown = visible || draft ? zones.filter((zone) => zone.id !== draft?.id) : []
    put('territories', shown.map(({ ring, color }) => [shape(ring), { color }]))
    put('territory-names', shown.map(({ at, name, group }) => [{ type: 'Point', coordinates: toLngLat(at.x, at.y) }, { name, group }]))
  }

  function drawDraft() {
    if (!draft || live.length < 2) return put('draft', [])
    const color = { color: draft.color }
    return put('draft', draft.step === 'edit' ? [[shape(live), color]] : [[shape(live, 'LineString'), color], ...(live.length > 2 ? [[shape(live), { ...color, soft: true }]] : [])])
  }

  /* ---------- Les points à glisser ---------- */

  const gap = (a, b) => {
    const [p, q] = [a, b].map((point) => map.project(toLngLat(...point)))
    return Math.hypot(p.x - q.x, p.y - q.y)
  }

  function stick(spot) {
    let best = [spot.x, spot.y]
    let near = STICK
    for (const zone of zones) {
      if (zone.id === draft.id) continue
      for (const point of zone.ring) {
        const far = gap(point, [spot.x, spot.y])
        if (far < near) [best, near] = [point, far]
      }
    }
    return [...best]
  }

  const middle = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

  function handle(point, className, label) {
    const element = document.createElement('button')
    element.type = 'button'
    element.className = `pn-map-handle ${className}`
    element.style.setProperty('--zone', draft.color)
    element.setAttribute('aria-label', label)
    element.addEventListener('click', (event) => event.stopPropagation())
    const marker = new Marker({ element, draggable: draft.step === 'edit' }).setLngLat(toLngLat(...point)).addTo(map)
    handles.push(marker)
    return { element, marker }
  }

  function drawHandles() {
    handles.forEach((marker) => marker.remove())
    handles = []
    if (!draft || draft.step === 'pick') return
    const { ring, step, chosen } = draft
    // glisser : le contour suit le doigt, et n'est enregistré dans l'historique qu'au lâcher
    const follow = (marker, index, added) => {
      const move = () => {
        const point = stick(toSpot(marker.getLngLat()))
        live = added ? [...ring.slice(0, index), point, ...ring.slice(index)] : ring.map((p, i) => (i === index ? point : p))
        drawDraft()
      }
      marker.on('drag', move)
      marker.on('dragend', () => {
        move()
        on.onRing(live, index)
      })
    }
    if (step === 'edit') {
      sides(ring).forEach((side, i) => {
        // Trop serré à l'écran : pas de point du milieu, on zoome pour l'avoir
        if (gap(...side) < 44) return
        const { element, marker } = handle(middle(side), 'is-middle', `Ajouter un point après le point ${i + 1}`)
        follow(marker, i + 1, true)
        element.addEventListener('click', () => on.onRing([...ring.slice(0, i + 1), middle(side), ...ring.slice(i + 1)], i + 1))
      })
    }
    ring.forEach((point, i) => {
      const closes = step === 'trace' && i === 0 && ring.length > 2
      const { element, marker } = handle(point, closes ? 'is-first' : i === chosen ? 'is-chosen' : '', closes ? 'Fermer la zone' : `Point ${i + 1}`)
      if (step === 'edit') {
        follow(marker, i, false)
        element.addEventListener('click', () => on.onChoose(i))
      } else if (closes) element.addEventListener('click', () => on.onClose())
      else element.classList.add('is-still')
    })
  }

  // Les points du milieu dépendent du zoom
  map.on('zoomend', () => draft?.step === 'edit' && drawHandles())

  return {
    // Sous les bâtiments, qui sortent ainsi d'un sol coloré
    addGround() {
      const edge = ['interpolate', ['linear'], ['zoom'], 1.5, 1.4, 7.5, 4]
      map.addLayer({ id: 'territory-fill', type: 'fill', source: 'territories', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.36 } })
      map.addLayer({ id: 'territory-edge', type: 'line', source: 'territories', layout: ROUND, paint: line(edge) })
      map.addLayer({ id: 'draft-fill', type: 'fill', source: 'draft', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['case', ['has', 'soft'], 0.22, 0.45] } })
      map.addLayer({ id: 'draft-edge', type: 'line', source: 'draft', filter: ['!', ['has', 'soft']], layout: ROUND, paint: line(3.5) })
    },
    addNames() {
      map.addLayer({
        id: 'territory-names',
        type: 'symbol',
        source: 'territory-names',
        minzoom: 2.6,
        layout: {
          'text-field': ['format', ['get', 'name'], {}, ['case', ['==', ['get', 'group'], ''], '', ['concat', '\n', ['get', 'group']]], { 'font-scale': 0.76 }],
          'text-font': font,
          'text-size': ['interpolate', ['linear'], ['zoom'], 2.6, 12, 7, 19],
          'text-max-width': 11,
          'text-transform': 'uppercase',
        },
        paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(16,6,28,0.9)', 'text-halo-width': 1.5 },
      })
    },
    set(next) {
      // Le cœur est long à chercher : on garde celui des zones inchangées
      const before = new Map(zones.map((zone) => [JSON.stringify(zone.ring), zone.at]))
      zones = next.map((zone) => ({ ...zone, at: before.get(JSON.stringify(zone.ring)) || heart(zone.ring) }))
      draw()
    },
    show(next) {
      visible = next
      draw()
    },
    at: (spot) => (visible ? zones.findLast((zone) => inside(spot, zone.ring)) || null : null),
    setDraft(next, handlers = {}) {
      draft = next
      on = handlers
      live = next?.ring || []
      draw()
      drawDraft()
      drawHandles()
    },
    // Toucher la carte pendant le tracé : le nouveau point, ou null s'il est sur le dernier
    tap(spot) {
      const point = stick(spot)
      const last = draft.ring.at(-1)
      return last && gap(last, point) < TAP ? null : point
    },
  }
}
