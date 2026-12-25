import { addProtocol, LngLat, Map as LibreMap, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { CATEGORIES, PIN, pinSvg } from './categories'
import { GROUND, LAST_LEVEL, SIZE, findTile } from './mapFiles'
import './markers.css'

/* =========================================
   CARTE DE LEONIDA : LE MOTEUR (MapLibre)
   Tout ce qui dessine la carte est ici ; les fenêtres et les boutons sont dans MapPage.jsx
   (panel), TripMap.jsx (courses de Rydeme) et apps/Messages/SpotMap.jsx (téléphone). Les fichiers de la carte : mapFiles.js.
   - Les lieux sont dans un carré de 1024 × 1024 (x vers la droite, y vers le bas).
     La vue aérienne du fond est un carré plus grand, dont celui des lieux fait les trois quarts.
     Elle est découpée en images de plus en plus précises : public/map/tiles, fabriqué par
     scripts/carte/fond.py.
   - Un morceau sans détail (pleine mer) n'a pas de fichier : on agrandit celui du dessus.
   - Lieux du jeu : dessinés dans la carte (ils se cachent quand ils se gênent).
     Icônes du staff et des patrons : de vrais boutons, toujours visibles.
   ========================================= */

const SEA = '#00477e' // la haute mer de l'image, telle que la carte l'affiche
const MAX_ZOOM = 7.8 // au-delà, l'image ne serait plus nette
// L'État, sans la mer autour
const LEONIDA = [[245, 240], [600, 745]]
// Une icône du staff ou d'un patron remplace le lieu du jeu situé au même endroit
const SAME_SPOT = 0.6

setWorkerUrl(workerUrl)

const fromGround = (across, down) => [across * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * down))) * 180) / Math.PI]
const toLngLat = (x, y) => fromGround(x / SIZE / GROUND.scale - GROUND.left, y / SIZE / GROUND.scale - GROUND.top)
const toSpot = ({ lng, lat }) => {
  const clamp = (part, start) => Math.round(Math.max(0, Math.min(SIZE, (part + start) * GROUND.scale * SIZE)) * 100) / 100
  return {
    x: clamp((lng + 180) / 360, GROUND.left),
    y: clamp((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2, GROUND.top),
  }
}

async function readTile({ url }, { signal }) {
  const [z, x, y] = url.replace('leonida://', '').split('/').map(Number)
  const { up, address } = findTile(z, x, y)
  const response = await fetch(address, { signal })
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
const DARKNESS = 0.6
// Lisible sur l'herbe comme sur le sable
const TEXT = { 'text-color': '#ffffff', 'text-halo-color': 'rgba(16,6,28,0.88)' }

// La police du panel, en gras : MapLibre lit « Bold » dans le nom, puis dessine lui-même les lettres
const FONT = ['Inter, Bold']

const NAME_LAYERS = [
  { rank: 1, minzoom: 0, maxzoom: 7.4, size: [1.9, 13, 5.4, 24] },
  { rank: 2, minzoom: 3.6, maxzoom: 8, size: [3.6, 12, 6.4, 21] },
  { rank: 3, minzoom: 4.6, maxzoom: 8, size: [4.6, 12, 6.4, 18] },
]

/* ---------- La carte ---------- */

// onSelect({ type: 'point' | 'place', id, spot: { x, y } }) ou null ; onReady() ; onFail(message)
// onMove({ x, y }) : le centre de la carte, quand elle s'arrête (facultatif)
export function createLeonida(container, { names, places }, { night, onSelect, onReady, onFail, onMove }) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Le haut de la carte est sous la recherche et les filtres
  const margins = { top: container.clientWidth > 820 ? 70 : 96, bottom: 24, left: 12, right: 12 }
  let alive = true
  let ready = false
  let placing = false
  let snapping = false // en plaçant un point : toucher une icône vise ce lieu
  let points = []
  let hidden = new Set()
  let filter = null // null = tout ; sinon { companies } ou { cats }
  let selected = null
  const markers = new Map() // icône du serveur -> { marker, element, key }
  let ring = null
  let ends = [] // départ et arrivée d'une course
  let seeTrip = null // cadre toute la course ; refait quand la place de la carte change

  // On ne se perd pas en mer : le centre reste autour de Leonida, et dézoomer s'arrête quand on voit tout
  const [[west, north], [east, south]] = [LEONIDA[0].map((n) => n - 60), LEONIDA[1].map((n) => n + 60)].map((spot) => toLngLat(...spot))
  const wholeState = Math.log2((GROUND.scale * SIZE * Math.min(container.clientHeight, container.clientWidth * 1.4)) / (LEONIDA[1][1] - LEONIDA[0][1]) / 512)
  const keepClose = (center, zoom) => ({
    center: new LngLat(Math.min(east, Math.max(west, center.lng)), Math.min(north, Math.max(south, center.lat))),
    zoom: Math.min(MAX_ZOOM, Math.max(wholeState - 0.6, zoom)),
  })

  const map = new LibreMap({
    container,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    renderWorldCopies: false,
    minZoom: 0,
    maxZoom: MAX_ZOOM,
    transformConstrain: keepClose,
    bounds: [toLngLat(LEONIDA[0][0], LEONIDA[1][1]), toLngLat(LEONIDA[1][0], LEONIDA[0][1])],
    fitBoundsOptions: { padding: margins },
    fadeDuration: reduced ? 0 : 200,
    style: {
      version: 8,
      sources: {
        ground: {
          type: 'raster',
          tiles: ['leonida://{z}/{x}/{y}'],
          // Écran très fin (téléphone, Mac) : une image deux fois plus précise
          tileSize: window.devicePixelRatio > 1.4 ? 256 : 512,
          minzoom: 0,
          maxzoom: LAST_LEVEL,
        },
        places: { type: 'geojson', data: collection([]) },
        trip: { type: 'geojson', data: collection([]) },
        names: { type: 'geojson', data: collection(names.map((n) => feature(n.x, n.y, { name: n.name, rank: n.rank }))) },
      },
      layers: [
        { id: 'sea', type: 'background', paint: { 'background-color': SEA } },
        { id: 'ground', type: 'raster', source: 'ground', paint: { 'raster-saturation': 0.18, 'raster-contrast': 0.05, 'raster-fade-duration': reduced ? 0 : 180 } },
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
          else if (snapping) aimAt(toLngLat(point.x, point.y))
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

  const aimAt = (center) => map.easeTo({ center, duration: reduced ? 0 : 350 })

  // Lieu du jeu choisi : son épingle devient grande, au-dessus des autres
  function drawRing() {
    ring?.remove()
    ring = null
    const place = selected?.type === 'place' && places.find((p) => p.id === selected.id)
    if (place) ring = new Marker({ element: pinElement(place.cat, 'pn-map-marker is-selected is-place'), anchor: 'bottom' }).setLngLat(toLngLat(place.x, place.y)).addTo(map)
  }

  const zoomClass = () => {
    container.classList.toggle('is-far', map.getZoom() < 3.8)
    container.classList.toggle('is-near', map.getZoom() >= 5)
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
        paint: { ...TEXT, 'text-halo-width': 1.8, 'text-opacity': rank === 1 ? ['interpolate', ['linear'], ['zoom'], 6, 1, 7.4, 0.35] : 1 },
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
          'icon-size': ['interpolate', ['linear'], ['zoom'], 1.4, 0.46, 5.4, 0.66, 7.8, 0.86],
          'icon-padding': 1,
          'symbol-sort-key': ['get', 'order'],
          'text-field': ['step', ['zoom'], '', 6.4, ['get', 'name']],
          'text-font': FONT,
          'text-size': 12.5,
          'text-anchor': 'top',
          'text-offset': [0, 0.25],
          'text-max-width': 9,
          'text-optional': true,
        },
        paint: { ...TEXT, 'text-halo-width': 1.6 },
      },
      'names-1',
    )
    const round = { 'line-cap': 'round', 'line-join': 'round' }
    const wide = (...sizes) => ['interpolate', ['linear'], ['zoom'], 1.5, sizes[0], 7.5, sizes[1]]
    map.addLayer({ id: 'trip-edge', type: 'line', source: 'trip', layout: round, paint: { 'line-color': '#ffffff', 'line-width': wide(7, 14) } }, 'places')
    map.addLayer({ id: 'trip', type: 'line', source: 'trip', layout: round, paint: { 'line-color': '#ff2f7d', 'line-width': wide(4, 9) } }, 'places')
    ready = true
    drawPlaces()
    onReady()
  })

  map.on('resize', () => seeTrip?.({ duration: 0 }))
  map.on('zoom', zoomClass)
  zoomClass()
  map.on('click', (event) => {
    if (placing && !(snapping && ready)) return aimAt(event.lngLat)
    if (!ready) return undefined
    // Un doigt est moins précis qu'une souris : on cherche un peu autour
    const { x, y } = event.point
    const [hit] = map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['places'] })
    const place = hit && places.find((p) => p.id === hit.properties.id)
    if (placing) return aimAt(place ? toLngLat(place.x, place.y) : event.lngLat)
    return onSelect(place ? { type: 'place', id: place.id, spot: place } : null)
  })
  if (onMove) map.on('moveend', () => onMove(toSpot(map.getCenter())))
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
    },
    setPlacing(on, { snap = false } = {}) {
      placing = on
      snapping = on && snap
      map.getCanvas().style.cursor = ''
    },
    center: () => toSpot(map.getCenter()),
    // offset : où mettre le lieu à l'écran, par rapport au centre (la fiche cache une partie de la carte)
    flyTo: ({ x, y }, { zoom = 7.3, offset = [0, 0], closer = true } = {}) =>
      map.flyTo({ center: toLngLat(x, y), zoom: closer ? Math.max(zoom, map.getZoom()) : zoom, offset, ...flight }),
    // Point donné par un contact ou reçu dans Messages, avec son nom
    markSpot({ x, y, name }) {
      const element = document.createElement('div')
      element.className = 'pn-map-spot'
      const text = document.createElement('span')
      text.textContent = name
      element.append(text)
      new Marker({ element }).setLngLat(toLngLat(x, y)).addTo(map)
    },
    // Trajet d'une course : départ, arrivée et route. Un bout pas encore choisi est null.
    // padding : la place prise à l'écran par ce qui est posé sur la carte
    setTrip({ from, to, line }, { padding = 50 } = {}) {
      ends.forEach((marker) => marker.remove())
      ends = [[from, 'is-from'], [to, 'is-to']].filter(([spot]) => spot).map(([spot, kind]) => {
        const element = document.createElement('div')
        element.className = `pn-map-end ${kind}`
        const text = document.createElement('span')
        text.textContent = spot.name
        element.append(text)
        return new Marker({ element }).setLngLat(toLngLat(spot.x, spot.y)).addTo(map)
      })
      const path = line?.map(([x, y]) => toLngLat(x, y))
      map.getSource('trip').setData(collection(path ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: path }, properties: {} }] : []))
      const seen = path || [from, to].filter(Boolean).map((spot) => toLngLat(spot.x, spot.y))
      const [across, down] = [0, 1].map((i) => seen.map((p) => p[i]))
      seeTrip = (moves) => seen.length && !placing &&
        map.fitBounds([[Math.min(...across), Math.min(...down)], [Math.max(...across), Math.max(...down)]], { padding, maxZoom: 6.6, ...flight, ...moves })
      seeTrip()
    },
    zoomBy: (step) => map.easeTo({ zoom: map.getZoom() + step, duration: reduced ? 0 : 260 }),
    showAll: () =>
      map.fitBounds([toLngLat(LEONIDA[0][0], LEONIDA[1][1]), toLngLat(LEONIDA[1][0], LEONIDA[0][1])], { padding: margins, ...flight }),
    destroy() {
      alive = false
      map.remove()
    },
  }
}
