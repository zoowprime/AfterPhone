import { addProtocol, Map as LibreMap, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { CATEGORIES, PIN, pinSvg } from './categories'

/* =========================================
   CARTE DE LEONIDA : LE MOTEUR (MapLibre)
   Tout ce qui dessine la carte est ici ; les fenêtres et les boutons sont dans MapPage.jsx.
   - Le fond est un carré de 1024 × 1024 (x vers la droite, y vers le bas), découpé en images
     de plus en plus précises : public/map/tiles, fabriqué par scripts/carte/preparer.py.
   - Un morceau sans détail (pleine mer) n'a pas de fichier : on agrandit celui du dessus.
   - Lieux du jeu : dessinés dans la carte (ils se cachent quand ils se gênent).
     Icônes du staff et des patrons : de vrais boutons, toujours visibles.
   ========================================= */

const SIZE = 1024
const LAST_LEVEL = 7
const MAX_ZOOM = 7.6 // au-delà, l'image ne serait plus nette
// À changer si les images de public/map changent (elles restent en mémoire dans le navigateur)
const MAP_VERSION = 1
// L'État, sans la mer autour
const LEONIDA = [[245, 240], [600, 745]]
// Une icône du staff ou d'un patron remplace le lieu du jeu situé au même endroit
const SAME_SPOT = 0.6

setWorkerUrl(workerUrl)

const toLngLat = (x, y) => [(x / SIZE) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / SIZE))) * 180) / Math.PI]
const toSpot = ({ lng, lat }) => {
  const clamp = (n) => Math.round(Math.max(0, Math.min(SIZE, n)) * 100) / 100
  return {
    x: clamp(((lng + 180) / 360) * SIZE),
    y: clamp(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * SIZE),
  }
}

export const placePhoto = (id) => `/map/places/${id}.webp?v=${MAP_VERSION}`

/* ---------- Fichiers de la carte (chargés une fois) ---------- */

const readJson = async (name) => {
  const response = await fetch(`/map/${name}?v=${MAP_VERSION}`)
  if (!response.ok) throw new Error('La carte ne se charge pas. Réessaie.')
  return response.json()
}

let tiles // un Set de « x-y » par niveau
let files
export function loadMapFiles() {
  files ??= Promise.all([readJson('places.json'), readJson('tiles.json')])
    .then(([data, levels]) => {
      tiles = levels.map((names) => new Set(names))
      const places = data.places.map((place) => ({
        ...place,
        name: place.cat === 'atm' ? place.name.replace(/^ATM\W*/, 'Distributeur ').replace(/\)|\s*#\d+$/g, '').trim() : place.name,
      }))
      return { names: data.names, places }
    })
    .catch((error) => {
      files = null // on pourra réessayer
      throw error
    })
  return files
}

async function readTile({ url }, { signal }) {
  const [z, x, y] = url.replace('leonida://', '').split('/').map(Number)
  let up = 0
  while (up < z && !tiles[z - up]?.has(`${x >> up}-${y >> up}`)) up++
  const response = await fetch(`/map/tiles/${z - up}/${x >> up}-${y >> up}.webp?v=${MAP_VERSION}`, { signal })
  if (!response.ok) throw new Error('Morceau de carte absent')
  const image = await createImageBitmap(await response.blob())
  if (!up) return { data: image }
  const side = image.width / 2 ** up
  const part = await createImageBitmap(image, (x % 2 ** up) * side, (y % 2 ** up) * side, side, side, {
    resizeWidth: 256,
    resizeHeight: 256,
    resizeQuality: 'high',
  })
  image.close()
  return { data: part }
}
addProtocol('leonida', readTile)

/* ---------- Dessins ---------- */

const SHARP = 3
async function pinImage(category) {
  const image = new Image(PIN.width * SHARP, PIN.height * SHARP)
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pinSvg(category))}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const pen = canvas.getContext('2d')
  pen.drawImage(image, 0, 0, canvas.width, canvas.height)
  return pen.getImageData(0, 0, canvas.width, canvas.height)
}

const collection = (features) => ({ type: 'FeatureCollection', features })
const feature = (x, y, properties) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: toLngLat(x, y) }, properties })

// La nuit : un voile violet entre le fond et les icônes
const DARKNESS = 0.68
const TEXT = {
  day: { 'text-color': '#2b1440', 'text-halo-color': 'rgba(255,255,255,0.92)' },
  night: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(18,6,30,0.9)' },
}

// La police du panel, en gras : MapLibre lit « Bold » dans le nom, puis dessine lui-même les lettres
const FONT = ['Inter, Bold']

const NAME_LAYERS = [
  { rank: 1, minzoom: 0, maxzoom: 7, size: [1.5, 13, 5, 24] },
  { rank: 2, minzoom: 3.2, maxzoom: 8, size: [3.2, 12, 6, 21] },
  { rank: 3, minzoom: 4.2, maxzoom: 8, size: [4.2, 12, 6, 18] },
]

/* ---------- La carte ---------- */

// onSelect({ type: 'point' | 'place', id, spot: { x, y } }) ou null ; onReady() ; onFail(message)
export function createLeonida(container, { names, places }, { night, onSelect, onReady, onFail }) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Le haut de la carte est sous la recherche et les filtres
  const margins = { top: container.clientWidth > 820 ? 70 : 96, bottom: 24, left: 12, right: 12 }
  let alive = true
  let ready = false
  let placing = false
  let points = []
  let hidden = new Set()
  let filter = null // null = tout ; sinon { companies } ou { cats }
  let selected = null
  const markers = new Map() // icône du serveur -> { marker, element, key }
  let ring = null

  const map = new LibreMap({
    container,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    renderWorldCopies: false,
    maxZoom: MAX_ZOOM,
    maxBounds: [toLngLat(0, SIZE), toLngLat(SIZE, 0)],
    bounds: [toLngLat(LEONIDA[0][0], LEONIDA[1][1]), toLngLat(LEONIDA[1][0], LEONIDA[0][1])],
    fitBoundsOptions: { padding: margins },
    fadeDuration: reduced ? 0 : 200,
    style: {
      version: 8,
      sources: {
        ground: { type: 'raster', tiles: ['leonida://{z}/{x}/{y}'], tileSize: 512, minzoom: 0, maxzoom: LAST_LEVEL },
        places: { type: 'geojson', data: collection([]) },
        names: { type: 'geojson', data: collection(names.map((n) => feature(n.x, n.y, { name: n.name, rank: n.rank }))) },
      },
      layers: [
        { id: 'sea', type: 'background', paint: { 'background-color': '#005b91' } },
        { id: 'ground', type: 'raster', source: 'ground', paint: { 'raster-fade-duration': reduced ? 0 : 180 } },
        { id: 'night', type: 'background', paint: { 'background-color': '#150a3a', 'background-opacity': night ? DARKNESS : 0 } },
      ],
    },
  })
  map.touchZoomRotate.disableRotation()
  map.keyboard.disableRotation()

  /* ---------- Lieux du jeu ---------- */

  const showsPlace = (place) => !hidden.has(place.id) && (!filter || filter.cats?.includes(place.cat))
  const showsPoint = (point) => !filter || (filter.companies ? Boolean(point.link) : filter.cats.includes(point.category))

  function drawPlaces() {
    if (!ready) return
    const taken = points.filter(showsPoint)
    const shown = places.filter(
      (p) => showsPlace(p) && !(selected?.type === 'place' && selected.id === p.id) && !taken.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < SAME_SPOT),
    )
    map.getSource('places').setData(
      collection(
        shown.map((p) =>
          feature(p.x, p.y, { id: p.id, cat: p.cat, name: p.name, order: CATEGORIES[p.cat].order, from: filter ? 0 : CATEGORIES[p.cat].from }),
        ),
      ),
    )
  }

  /* ---------- Icônes du staff et des patrons ---------- */

  function pinElement(category, className) {
    const element = document.createElement('div')
    element.className = className
    const pin = document.createElement('span')
    pin.className = 'pn-map-pin'
    pin.innerHTML = pinSvg(category)
    element.append(pin)
    return element
  }

  function drawPoints() {
    const seen = new Set()
    for (const point of points) {
      if (!showsPoint(point)) continue
      seen.add(point.id)
      const key = [point.category, point.name, point.state].join('|')
      let entry = markers.get(point.id)
      if (entry && entry.key !== key) {
        entry.marker.remove()
        entry = null
      }
      if (!entry) {
        const element = pinElement(point.category, 'pn-map-marker')
        element.setAttribute('role', 'button')
        element.tabIndex = 0
        element.setAttribute('aria-label', point.name)
        const name = document.createElement('span')
        name.className = `pn-map-marker-name ${point.state ? `is-${point.state}` : ''}`
        name.textContent = point.name
        element.append(name)
        const open = (event) => {
          event.stopPropagation()
          event.preventDefault()
          if (!placing) onSelect({ type: 'point', id: point.id, spot: point })
        }
        element.addEventListener('click', open)
        element.addEventListener('keydown', (event) => ['Enter', ' '].includes(event.key) && open(event))
        entry = { key, element, marker: new Marker({ element, anchor: 'bottom' }).setLngLat(toLngLat(point.x, point.y)).addTo(map) }
        markers.set(point.id, entry)
      }
      entry.marker.setLngLat(toLngLat(point.x, point.y))
      entry.element.classList.toggle('is-selected', selected?.type === 'point' && selected.id === point.id)
    }
    for (const [id, entry] of markers) {
      if (seen.has(id)) continue
      entry.marker.remove()
      markers.delete(id)
    }
  }

  // Lieu du jeu choisi : son épingle devient grande, au-dessus des autres
  function drawRing() {
    ring?.remove()
    ring = null
    const place = selected?.type === 'place' && places.find((p) => p.id === selected.id)
    if (place) ring = new Marker({ element: pinElement(place.cat, 'pn-map-marker is-selected is-place'), anchor: 'bottom' }).setLngLat(toLngLat(place.x, place.y)).addTo(map)
  }

  const zoomClass = () => {
    container.classList.toggle('is-far', map.getZoom() < 3.4)
    container.classList.toggle('is-near', map.getZoom() >= 4.6)
  }

  map.on('load', async () => {
    try {
      const used = [...new Set(places.map((p) => p.cat))]
      const images = await Promise.all(used.map(pinImage))
      if (!alive) return
      used.forEach((cat, i) => map.addImage(`pin-${cat}`, images[i], { pixelRatio: SHARP }))
    } catch {
      if (alive) onFail('Les icônes de la carte ne se chargent pas. Recharge la page.')
      return
    }
    for (const { rank, minzoom, maxzoom, size } of NAME_LAYERS) {
      map.addLayer({
        id: `names-${rank}`,
        type: 'symbol',
        source: 'names',
        minzoom,
        maxzoom,
        filter: ['==', ['get', 'rank'], rank],
        layout: {
          'text-field': ['get', 'name'],
          'text-font': FONT,
          'text-size': ['interpolate', ['linear'], ['zoom'], ...size],
          'text-letter-spacing': rank === 1 ? 0.06 : 0.03,
          'text-max-width': 8,
          'text-padding': 4,
        },
        paint: { ...TEXT[night ? 'night' : 'day'], 'text-halo-width': 1.8, 'text-opacity': rank === 1 ? ['interpolate', ['linear'], ['zoom'], 5.6, 1, 7, 0.35] : 1 },
      })
    }
    map.addLayer(
      {
        id: 'places',
        type: 'symbol',
        source: 'places',
        filter: ['>=', ['zoom'], ['get', 'from']],
        layout: {
          'icon-image': ['concat', 'pin-', ['get', 'cat']],
          'icon-anchor': 'bottom',
          'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.46, 5, 0.66, 7.5, 0.86],
          'icon-padding': 1,
          'symbol-sort-key': ['get', 'order'],
          'text-field': ['step', ['zoom'], '', 6, ['get', 'name']],
          'text-font': FONT,
          'text-size': 12.5,
          'text-anchor': 'top',
          'text-offset': [0, 0.25],
          'text-max-width': 9,
          'text-optional': true,
        },
        paint: { ...TEXT[night ? 'night' : 'day'], 'text-halo-width': 1.6 },
      },
      'names-1',
    )
    ready = true
    drawPlaces()
    onReady()
  })

  map.on('zoom', zoomClass)
  zoomClass()
  map.on('click', (event) => {
    if (placing) return map.easeTo({ center: event.lngLat, duration: reduced ? 0 : 350 })
    if (!ready) return undefined
    // Un doigt est moins précis qu'une souris : on cherche un peu autour
    const { x, y } = event.point
    const [hit] = map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['places'] })
    const place = hit && places.find((p) => p.id === hit.properties.id)
    return onSelect(place ? { type: 'place', id: place.id, spot: place } : null)
  })
  map.on('mousemove', (event) => {
    if (!ready || placing) return
    map.getCanvas().style.cursor = map.queryRenderedFeatures(event.point, { layers: ['places'] }).length ? 'pointer' : ''
  })

  const flight = { duration: reduced ? 0 : 1100, essential: true }

  return {
    setPoints(next, hiddenIds) {
      points = next
      hidden = new Set(hiddenIds)
      drawPoints()
      drawPlaces()
    },
    setFilter(next) {
      filter = next
      drawPoints()
      drawPlaces()
    },
    select(next) {
      selected = next
      drawPoints()
      drawRing()
      drawPlaces()
    },
    setNight(on) {
      if (!ready) return
      map.setPaintProperty('night', 'background-opacity', on ? DARKNESS : 0)
      for (const layer of ['places', ...NAME_LAYERS.map((l) => `names-${l.rank}`)]) {
        for (const [name, value] of Object.entries(TEXT[on ? 'night' : 'day'])) map.setPaintProperty(layer, name, value)
      }
    },
    setPlacing(on) {
      placing = on
      map.getCanvas().style.cursor = ''
    },
    center: () => toSpot(map.getCenter()),
    // offset : où mettre le lieu à l'écran, par rapport au centre (la fiche cache une partie de la carte)
    flyTo: ({ x, y }, { zoom = 7, offset = [0, 0], closer = true } = {}) =>
      map.flyTo({ center: toLngLat(x, y), zoom: closer ? Math.max(zoom, map.getZoom()) : zoom, offset, ...flight }),
    zoomBy: (step) => map.easeTo({ zoom: map.getZoom() + step, duration: reduced ? 0 : 260 }),
    showAll: () =>
      map.fitBounds([toLngLat(LEONIDA[0][0], LEONIDA[1][1]), toLngLat(LEONIDA[1][0], LEONIDA[0][1])], { padding: margins, ...flight }),
    destroy() {
      alive = false
      map.remove()
    },
  }
}
