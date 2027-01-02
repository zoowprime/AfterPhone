import { addProtocol, LngLat, Map as LibreMap, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { CATEGORIES, PIN, pinSvg } from './categories'
import { GROUND, PLAN_LEVEL, SIZE, planTile, zoneAt } from './mapFiles'
import { boxOf, createTerritories } from './mapDraw'
import { LIGHT, ZONE_OPACITY, groundLayers, isNight, loadFonts, nameLayers, repaint, seaColor, solidLayers, zoneLayers } from './mapStyle'
import './markers.css'

/* =========================================
   CARTE DE LEONIDA : LE MOTEUR (MapLibre)
   Tout ce qui dessine la carte est ici ; les fenêtres et les boutons sont dans MapPage.jsx
   (panel), TripMap.jsx (courses de Rydeme) et apps/Messages/SpotMap.jsx (téléphone). Les fichiers de la carte : mapFiles.js.
   - Les lieux sont dans un carré de 1024 × 1024 (x vers la droite, y vers le bas).
     Le plan est un carré plus grand, dont celui des lieux fait les trois quarts.
     Ce sont des formes (public/map/plan, fabriqué par scripts/carte/plan.py), nettes à tous les zooms.
     Une tuile absente = la pleine mer. Couleurs et calques : mapStyle.js.
   - Jour ou nuit selon l'heure réelle, partout (panel et téléphone).
   - Lieux du jeu : dessinés dans la carte (ils se cachent quand ils se gênent).
     Icônes du staff et des patrons : de vrais boutons, toujours visibles.
   ========================================= */

const MAX_ZOOM = 7.8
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
  const address = planTile(...url.replace('leonida://', '').split('/').map(Number))
  if (!address) return { data: new ArrayBuffer(0) }
  const response = await fetch(address, { signal })
  if (!response.ok) throw new Error('Morceau de carte absent')
  return { data: await response.arrayBuffer() }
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

// La police du panel, en gras : MapLibre lit « Bold » dans le nom, puis dessine lui-même les lettres
const FONT = ['Inter, Bold']

/* ---------- Vue inclinée et viseur ---------- */

const TILT = 46
// Vue de dessus de loin, puis la carte se couche en approchant, comme dans le jeu
const tiltFor = (zoom) => TILT * Math.max(0, Math.min(1, (zoom - 4.3) / 2)) ** 0.8
const MAX_TILT = 62
const AIM = 22 // pixels autour du viseur où une icône est visée
const MAGNET = 34 // à l'arrêt, le viseur glisse sur l'icône toute proche
const zoneLevel = (zoom) => (zoom < 2.9 ? 'county' : zoom < 3.8 ? 'town' : 'district')

/* ---------- La carte ---------- */

// onSelect({ type: 'point' | 'place', id, spot: { x, y } }) ou null ; onReady() ; onFail(message)
// onMove({ x, y }) : le centre de la carte, quand elle s'arrête (facultatif)
// explore : la carte du panel. Elle tourne et s'incline, avec un viseur au centre :
//   onAim({ type: 'point' | 'place' | 'mark', item } ou null), onZone(zone ou null), onCenter({ x, y }) à chaque mouvement, onFlat(vue de dessus ?), onZoom(palier),
//   onTerritory(zone en couleur sous le viseur, ou null)
// onNight(true ou false) : au début puis quand le jour se lève ou que la nuit tombe
export function createLeonida(
  container,
  { names, places, zones },
  { explore = false, onSelect, onReady, onFail, onMove, onAim = () => {}, onZone = () => {}, onCenter = () => {}, onFlat = () => {}, onZoom = () => {}, onTerritory = () => {}, onNight = () => {} },
) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const margins = { top: container.clientWidth > 820 ? 30 : 60, bottom: 24, left: 12, right: 12 }
  let alive = true
  let ready = false
  let placing = false
  let snapping = false // en plaçant un point : toucher une icône vise ce lieu
  let points = []
  let hidden = new Set()
  let filter = null // null = tout ; sinon { cats: [catégories], companies: oui ou non, calm: les petits lieux attendent qu'on zoome }
  let selected = null
  const markers = new Map() // icône du serveur -> { marker, element, key }
  let ring = null
  let night = isNight()
  let auto = explore // l'inclinaison suit le zoom, tant que le joueur ne la change pas lui-même
  let steered = false // le joueur vient de déplacer la carte : le viseur peut s'aimanter
  let steering = false // clavier ou manette en cours : chaque image finit un petit mouvement, l'aimant attend le vrai arrêt
  let aimed = null
  let zone = null
  let marks = [] // repères et destination du joueur
  let alerts = [] // cercles du VDPD : { id, element, marker }
  let ends = [] // départ et arrivée d'une course
  let colored = null // territoires en couleur (mapDraw.js), une fois la carte prête
  let territory = null // celui sous le viseur
  let drawing = null // le staff dessine une zone : { step, onPick, onPoint, onChoose… }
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
    dragRotate: explore,
    pitchWithRotate: explore,
    touchPitch: explore,
    maxPitch: MAX_TILT,
    transformCameraUpdate: explore ? ({ zoom }) => (auto ? { pitch: tiltFor(zoom) } : {}) : null,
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
        plan: { type: 'vector', tiles: ['leonida://{z}/{x}/{y}'], minzoom: 0, maxzoom: PLAN_LEVEL },
        zone: { type: 'geojson', data: collection([]) },
        places: { type: 'geojson', data: collection([]) },
        trip: { type: 'geojson', data: collection([]) },
        names: { type: 'geojson', data: collection(names.map((n) => feature(n.x, n.y, { name: n.name, kind: n.kind }))) },
      },
      light: LIGHT,
      layers: groundLayers(night),
    },
  })
  container.style.background = seaColor(night)
  if (explore) map.keyboard.disable() // mapControls.js s'en occupe
  else {
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()
  }

  /* ---------- Lieux du jeu ---------- */

  const showsPlace = (place) => !hidden.has(place.id) && (!filter || filter.cats?.includes(place.cat))
  const showsPoint = (point) => !filter || (filter.companies && Boolean(point.link)) || filter.cats?.includes(point.category) || (selected?.type === 'point' && selected.id === point.id)

  function drawPlaces() {
    if (!ready) return
    const taken = points.filter(showsPoint)
    const shown = places.filter(
      (p) => showsPlace(p) && !(selected?.type === 'place' && selected.id === p.id) && !taken.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < SAME_SPOT),
    )
    map.getSource('places').setData(
      collection(
        shown.map((p) =>
          feature(p.x, p.y, { id: p.id, cat: p.cat, name: p.name, order: CATEGORIES[p.cat].order, from: filter && !filter.calm ? 0 : CATEGORIES[p.cat].from }),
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

  /* ---------- Jour et nuit ---------- */

  onNight(night)
  const clock = setInterval(() => {
    if (!ready || isNight() === night) return
    night = !night
    repaint(map, night)
    container.style.background = seaColor(night)
    onNight(night)
  }, 20000)

  /* ---------- Le viseur : ce qui est au centre de la carte ---------- */

  const unitsPerPixel = () => (SIZE * GROUND.scale) / (512 * 2 ** map.getZoom())

  function nearestIcon(pixels) {
    const spot = toSpot(map.getCenter())
    let best = null
    let distance = pixels * unitsPerPixel()
    const look = (type, items) => {
      for (const item of items) {
        const d = Math.hypot(item.x - spot.x, item.y - spot.y)
        if (d < distance) {
          best = { type, item }
          distance = d
        }
      }
    }
    const zoom = map.getZoom()
    look('place', places.filter((p) => showsPlace(p) && (!filter?.calm || zoom >= CATEGORIES[p.cat].from)))
    look('point', points.filter(showsPoint))
    look('mark', marks)
    return best
  }

  function showZone(next) {
    zone = next
    for (const id of Object.keys(ZONE_OPACITY)) {
      map.setPaintProperty(id, 'line-opacity-transition', { duration: 0, delay: 0 })
      map.setPaintProperty(id, 'line-opacity', 0)
    }
    map.getSource('zone').setData(collection(next ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...next.ring, next.ring[0]].map(([x, y]) => toLngLat(x, y))] }, properties: {} }] : []))
    requestAnimationFrame(() => {
      if (!alive || !next) return
      for (const [id, value] of Object.entries(ZONE_OPACITY)) {
        map.setPaintProperty(id, 'line-opacity-transition', { duration: reduced ? 0 : 280, delay: 0 })
        map.setPaintProperty(id, 'line-opacity', value)
      }
    })
    onZone(next)
  }

  function lookAround() {
    if (!explore || !ready) return
    const next = placing || drawing ? null : nearestIcon(AIM)
    if (next?.item.id !== aimed?.item.id || next?.type !== aimed?.type) {
      aimed = next
      onAim(next)
    }
    const spot = toSpot(map.getCenter())
    onCenter(spot)
    const over = drawing ? null : colored.at(spot)
    if (over !== territory) onTerritory((territory = over))
    if (drawing) return // la zone surlignée suit la souris (mousemove)
    const under = zoneAt(spot, zones, zoneLevel(map.getZoom()))
    if (under !== zone) showZone(under)
  }

  if (explore) {
    let step = Math.round(map.getZoom() * 2)
    map.on('move', lookAround)
    map.on('zoom', () => {
      const next = Math.round(map.getZoom() * 2)
      if (next !== step) onZoom(next > step)
      step = next
    })
    map.on('dragstart', () => {
      steered = true
    })
    map.on('pitchstart', (event) => {
      // Clic droit ou deux doigts : le joueur choisit son angle
      if (!event.originalEvent) return
      auto = false
      onFlat(false)
    })
    map.on('moveend', () => {
      if (!steering) magnet()
    })
  }

  function magnet() {
    if (!steered) return
    steered = false
    const close = !placing && !drawing && nearestIcon(MAGNET)
    if (close) map.easeTo({ center: toLngLat(close.item.x, close.item.y), duration: reduced ? 0 : 200 })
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
    await loadFonts()
    if (!alive) return
    colored = createTerritories(map, { toLngLat, toSpot, font: FONT })
    colored.addGround()
    for (const layer of solidLayers(night)) map.addLayer(layer)
    for (const layer of zoneLayers(night)) map.addLayer(layer)
    for (const layer of nameLayers(night)) map.addLayer(layer)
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
        paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(16,6,28,0.88)', 'text-halo-width': 1.6 },
      },
    )
    colored.addNames()
    const round = { 'line-cap': 'round', 'line-join': 'round' }
    const wide = (...sizes) => ['interpolate', ['linear'], ['zoom'], 1.5, sizes[0], 7.5, sizes[1]]
    map.addLayer({ id: 'trip-edge', type: 'line', source: 'trip', layout: round, paint: { 'line-color': '#ffffff', 'line-width': wide(7, 14) } }, 'places')
    map.addLayer({ id: 'trip', type: 'line', source: 'trip', layout: round, paint: { 'line-color': '#ff2f7d', 'line-width': wide(4, 9) } }, 'places')
    ready = true
    drawPlaces()
    onReady()
    lookAround()
  })

  map.on('resize', () => seeTrip?.({ duration: 0 }))
  map.on('zoom', zoomClass)
  zoomClass()
  // La zone qu'on prendrait ici : le quartier, sinon la ville, sinon le comté ; de loin, les plus grandes d'abord
  const LEVELS = ['district', 'town', 'county']
  const zoneHere = (spot) => LEVELS.slice(LEVELS.indexOf(zoneLevel(map.getZoom()))).reduce((found, level) => found || zoneAt(spot, zones, level), null)

  map.on('click', (event) => {
    if (drawing) {
      const spot = toSpot(event.lngLat)
      if (drawing.step === 'pick') {
        const found = zoneHere(spot)
        if (found) drawing.onPick(found)
      } else if (drawing.step === 'trace') {
        const point = colored.tap(spot)
        if (point) drawing.onPoint(point)
      } else drawing.onChoose(null)
      return undefined
    }
    if (placing && !(snapping && ready)) return aimAt(event.lngLat)
    if (!ready) return undefined
    // Un doigt est moins précis qu'une souris : on cherche un peu autour
    const { x, y } = event.point
    const [hit] = map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['places'] })
    const place = hit && places.find((p) => p.id === hit.properties.id)
    if (placing) return aimAt(place ? toLngLat(place.x, place.y) : event.lngLat)
    if (!place && explore) aimAt(event.lngLat) // le viseur va là où on touche
    return onSelect(place ? { type: 'place', id: place.id, spot: place } : null)
  })
  if (onMove) map.on('moveend', () => onMove(toSpot(map.getCenter())))
  map.on('mousemove', (event) => {
    if (drawing?.step === 'pick') {
      const under = zoneHere(toSpot(event.lngLat))
      if (under !== zone) showZone(under)
    }
    if (drawing) return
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
      lookAround()
    },
    setFilter(next) {
      filter = next
      drawPoints()
      drawPlaces()
      lookAround()
    },
    select(next) {
      selected = next
      drawPoints()
      drawRing()
      drawPlaces()
    },
    // Repères et destination du joueur : [{ id, x, y, goal: oui ou non }]
    setMarks(next) {
      marks.forEach(({ marker }) => marker.remove())
      marks = next.map((mark) => {
        const element = document.createElement('div')
        element.className = `pn-map-flag ${mark.goal ? 'is-goal' : ''}`
        return { ...mark, marker: new Marker({ element }).setLngLat(toLngLat(mark.x, mark.y)).addTo(map) }
      })
      lookAround()
    },
    // Alertes du VDPD : un cercle bleu à l'endroit exact, qui clignote tant qu'aucun agent ne l'a validé.
    // Urgences de l'hôpital (medical) : le même cercle, en vert.
    // onPick(id) au clic. Un cercle déjà posé garde son animation d'une relecture à l'autre.
    setAlerts(next, onPick) {
      const kept = new Map(alerts.map((a) => [a.id, a]))
      alerts = next.map((alert) => {
        const old = kept.get(alert.id)
        kept.delete(alert.id)
        const element = old?.element || document.createElement('button')
        const marker = old?.marker || new Marker({ element }).setLngLat(toLngLat(alert.x, alert.y)).addTo(map)
        if (old) marker.setLngLat(toLngLat(alert.x, alert.y))
        element.type = 'button'
        element.classList.add('pn-map-alert')
        element.classList.toggle('is-done', alert.done)
        element.classList.toggle('is-medical', Boolean(alert.medical))
        element.setAttribute('aria-label', `${alert.title}, ${alert.place}${alert.done ? ', validée' : ''}`)
        element.onclick = (event) => {
          event.stopPropagation()
          onPick(alert.id)
        }
        return { id: alert.id, element, marker }
      })
      kept.forEach(({ marker }) => marker.remove())
    },
    // Déplacement au clavier ou à la manette. x, y en pixels ; turn et tilt en degrés
    steer({ x = 0, y = 0, zoom = 0, turn = 0, tilt = 0 }) {
      const { clientWidth, clientHeight } = container
      if (tilt) {
        auto = false
        onFlat(false)
      }
      steered ||= Boolean(x || y)
      steering = true
      map.jumpTo({
        center: x || y ? map.unproject([clientWidth / 2 + x, clientHeight / 2 + y]) : map.getCenter(),
        zoom: map.getZoom() + zoom,
        bearing: map.getBearing() + turn,
        pitch: Math.max(0, Math.min(MAX_TILT, map.getPitch() + tilt)),
      })
    },
    // Touches et sticks relâchés
    rest() {
      steering = false
      magnet()
    },
    // Vue de dessus (2D) ou inclinée (3D)
    setFlat(flat) {
      auto = false
      map.easeTo({ pitch: flat ? 0 : Math.max(24, tiltFor(map.getZoom())), bearing: flat ? 0 : map.getBearing(), duration: reduced ? 0 : 600 })
      map.once('moveend', () => {
        auto = !flat && tiltFor(map.getZoom()) >= 24
      })
    },
    // Territoires en couleur : [{ id, name, color, group, ring }]
    setTerritories(next, shown) {
      colored.set(next)
      colored.show(shown)
      territory = undefined // son nom ou son groupe a pu changer
      lookAround()
    },
    // Le staff dessine : draft = { id?, step, ring, color, chosen } ou null. Voir mapDraw.js
    setDraft(draft, handlers) {
      const before = drawing?.step
      drawing = draft && { ...handlers, step: draft.step }
      colored.setDraft(draft, handlers)
      if (before === drawing?.step) return
      map.doubleClickZoom[drawing ? 'disable' : 'enable']()
      map.getCanvas().style.cursor = drawing && drawing.step !== 'edit' ? 'crosshair' : ''
      if (drawing && zone) showZone(null)
      lookAround()
    },
    // Montre toute une zone. padding : la place prise par ce qui est posé sur la carte
    showRing(ring, padding) {
      const [[left, top], [right, bottom]] = boxOf(ring)
      map.fitBounds([toLngLat(left, bottom), toLngLat(right, top)], { padding, maxZoom: 7, bearing: map.getBearing(), ...flight })
    },
    setPlacing(on, { snap = false } = {}) {
      placing = on
      snapping = on && snap
      lookAround()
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
      map.fitBounds([toLngLat(LEONIDA[0][0], LEONIDA[1][1]), toLngLat(LEONIDA[1][0], LEONIDA[0][1])], { padding: margins, bearing: 0, ...flight }),
    destroy() {
      clearInterval(clock)
      alive = false
      map.remove()
    },
  }
}
