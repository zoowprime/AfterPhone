/* =========================================
   CARTE : LES COULEURS (jour et nuit) ET LES CALQUES
   - Comme dans GTA 6, la carte change de couleurs entre le jour et la nuit. Ici, c'est l'heure réelle du joueur.
   - Nuit : couleurs relevées sur la carte du jeu, la nuit. Jour : relevées sur la carte du jeu, le jour.
   - Le dessin (public/map/plan) est fabriqué par scripts/carte/plan.py : il ne contient aucune couleur.
   ========================================= */

const DAY_STARTS = 7
const NIGHT_STARTS = 20
export const isNight = (date = new Date()) => date.getHours() >= NIGHT_STARTS || date.getHours() < DAY_STARTS

const DAY = {
  sea: '#4fa9c9',
  shelf: '#56afcd',
  shallow: '#63b8d3',
  shore: '#78c4da',
  land: '#7bac94',
  green: '#649b7c',
  field: '#8aa971',
  park: '#529a7c',
  sand: '#e8d093',
  urban: '#b2b8c2',
  paved: '#cdc9da',
  lot: '#c6c3d2',
  street: '#dddbea',
  highway: '#f1f5ee',
  building: '#a4b2cd',
  deck: '#e6eae6',
  zone: '#ffffff',
  glow: '#27305c',
  text: '#ffffff',
  halo: 'rgba(34, 46, 72, 0.82)',
  water: '#14506f',
  waterHalo: 'rgba(255, 255, 255, 0.28)',
}

const NIGHT = {
  sea: '#383572',
  shelf: '#403d7b',
  shallow: '#494584',
  shore: '#514c8b',
  land: '#0b4c45',
  green: '#2a5c58',
  field: '#1d3f30',
  park: '#0d5a49',
  sand: '#443b30',
  urban: '#141433',
  paved: '#68667f',
  lot: '#4b4757',
  street: '#6d6b85',
  highway: '#8b899c',
  building: '#46527e',
  deck: '#7a788f',
  zone: '#ffffff',
  glow: '#cdbcff',
  text: '#ffffff',
  halo: 'rgba(13, 10, 34, 0.72)',
  water: '#8cc4ea',
  waterHalo: 'rgba(24, 20, 66, 0.5)',
}

export const seaColor = (night) => (night ? NIGHT : DAY).sea

/* ---------- Calques du sol ---------- */

const byKind = (c, ...kinds) => ['match', ['get', 'kind'], ...kinds.flatMap((kind) => [kind, c[kind]]), c.urban]
const grow = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops]
const plan = (id, layer, extra) => ({ id, source: 'plan', 'source-layer': layer, ...extra })
const of = (kind) => ['==', ['get', 'kind'], kind]
const ROUND = { 'line-cap': 'round', 'line-join': 'round' }

// De près, les bâtiments et les ponts sortent du sol
export const RISE = [5, 5.7]
const rise = (key) => grow(RISE[0], 0, RISE[1], ['get', key])

const LAYERS = [
  { id: 'sea', type: 'background', colors: (c) => ({ 'background-color': c.sea }) },
  plan('water', 'water', { type: 'fill', colors: (c) => ({ 'fill-color': ['match', ['get', 'depth'], 3, c.shelf, 2, c.shallow, c.shore] }) }),
  plan('land', 'land', { type: 'fill', colors: (c) => ({ 'fill-color': c.land }) }),
  plan('cover', 'cover', { type: 'fill', colors: (c) => ({ 'fill-color': byKind(c, 'urban', 'field', 'green', 'park', 'sand', 'paved') }) }),
  // De loin : les routes en lignes
  plan('way-street', 'way', { type: 'line', minzoom: 3, maxzoom: 4, filter: of('street'), layout: ROUND, paint: { 'line-width': 0.8 }, colors: (c) => ({ 'line-color': c.street }) }),
  plan('way-main', 'way', { type: 'line', maxzoom: 4, filter: of('main'), layout: ROUND, paint: { 'line-width': grow(1, 0.5, 4, 1.6), 'line-opacity': 0.9 }, colors: (c) => ({ 'line-color': c.street }) }),
  plan('way-highway', 'way', { type: 'line', maxzoom: 4, filter: of('highway'), layout: ROUND, paint: { 'line-width': grow(1, 0.8, 4, 2) }, colors: (c) => ({ 'line-color': c.highway }) }),
  // De près : leur vraie forme
  plan('building', 'building', { type: 'fill', minzoom: 4, maxzoom: RISE[1], colors: (c) => ({ 'fill-color': c.building }) }),
  plan('lot', 'road', { type: 'fill', minzoom: 4, filter: of('lot'), colors: (c) => ({ 'fill-color': c.lot }) }),
  plan('street', 'road', { type: 'fill', minzoom: 4, filter: of('street'), colors: (c) => ({ 'fill-color': c.street }) }),
  plan('highway', 'road', { type: 'fill', minzoom: 4, filter: of('highway'), colors: (c) => ({ 'fill-color': c.highway }) }),
]

// Au-dessus du contour des zones et du trajet
const SOLID = [
  plan('deck', 'deck', {
    type: 'fill-extrusion',
    minzoom: RISE[0],
    paint: { 'fill-extrusion-height': rise('h'), 'fill-extrusion-base': rise('low'), 'fill-extrusion-vertical-gradient': false },
    colors: (c) => ({ 'fill-extrusion-color': c.deck }),
  }),
  plan('tower', 'building', {
    type: 'fill-extrusion',
    minzoom: RISE[0],
    paint: { 'fill-extrusion-height': rise('h') },
    colors: (c) => ({ 'fill-extrusion-color': c.building }),
  }),
]

/* ---------- Contour de la zone visée ---------- */

const outline = (id, width, blur, color) => ({
  id,
  type: 'line',
  source: 'zone',
  layout: { 'line-join': 'round' },
  paint: { 'line-width': width, 'line-blur': blur, 'line-opacity': 0 },
  colors: (c) => ({ 'line-color': c[color] }),
})
export const ZONE_OPACITY = { 'zone-glow': 0.6, 'zone-line': 0.95 }
const ZONE = [outline('zone-glow', 10, 7, 'glow'), outline('zone-line', 2.8, 0.4, 'zone')]

/* ---------- Noms ---------- */

// Les noms de comté et d'État sont en lettres étroites, les villes et quartiers en lettres rondes : comme dans le jeu
const NARROW = ['AS Carte Etroite, Bold']
const WIDE = ['AS Carte Ronde, Bold']
const name = (id, kinds, zooms, size, extra = {}, water = false) => ({
  id: `names-${id}`,
  type: 'symbol',
  source: 'names',
  minzoom: zooms[0],
  maxzoom: zooms[1],
  filter: ['in', ['get', 'kind'], ['literal', kinds]],
  layout: {
    'text-field': ['get', 'name'],
    'text-font': WIDE,
    'text-size': grow(zooms[0], size[0], zooms[1], size[1]),
    'text-max-width': 9,
    'text-padding': 3,
    ...extra,
  },
  paint: { 'text-halo-width': water ? 0.8 : 1.3, 'text-halo-blur': 0.4 },
  colors: (c) => (water ? { 'text-color': c.water, 'text-halo-color': c.waterHalo } : { 'text-color': c.text, 'text-halo-color': c.halo }),
})

const NAMES = [
  name('landmark', ['landmark'], [5, 8.4], [12, 15]),
  name('stream', ['water_small'], [4, 8], [11, 14], {}, true),
  name('water', ['water'], [3.2, 8], [11.5, 16], {}, true),
  name('ocean', ['ocean'], [1, 8], [13, 22], { 'text-letter-spacing': 0.08 }, true),
  name('area', ['area'], [3.6, 7.6], [12, 17]),
  name('district', ['district'], [3.8, 7.6], [13, 19]),
  name('town', ['town'], [3, 7.2], [13, 21]),
  name('subcounty', ['subcounty'], [2.8, 4.4], [15, 19]),
  name('city', ['city'], [2.5, 6.4], [15, 24]),
  name('county', ['county'], [0, 2.9], [20, 27], { 'text-font': NARROW, 'text-transform': 'uppercase', 'text-letter-spacing': 0.02, 'text-max-width': 20 }),
  name('state', ['state'], [0, 2.7], [24, 40], { 'text-transform': 'uppercase', 'text-letter-spacing': 0.34 }),
]

/* ---------- Le style complet ---------- */

const ready = (layers, colors) => layers.map(({ colors: paint, ...layer }) => ({ ...layer, paint: { ...layer.paint, ...paint(colors) } }))
export const groundLayers = (night) => ready(LAYERS, night ? NIGHT : DAY)
export const solidLayers = (night) => ready(SOLID, night ? NIGHT : DAY)
export const zoneLayers = (night) => ready(ZONE, night ? NIGHT : DAY)
export const nameLayers = (night) => ready(NAMES, night ? NIGHT : DAY)

export const LIGHT = { anchor: 'map', position: [1.3, 215, 38], color: '#ffffff', intensity: 0.32 }

// Le jour se lève ou la nuit tombe pendant que la carte est ouverte : les couleurs glissent
const FADE = { duration: 2500, delay: 0 }
export function repaint(map, night) {
  for (const { id, colors } of [...LAYERS, ...SOLID, ...ZONE, ...NAMES]) {
    if (!map.getLayer(id)) continue
    for (const [property, value] of Object.entries(colors(night ? NIGHT : DAY))) {
      map.setPaintProperty(id, `${property}-transition`, FADE)
      map.setPaintProperty(id, property, value)
    }
  }
}

/* ---------- Polices ---------- */

let fonts
// MapLibre dessine les lettres lui-même : les polices doivent être là avant les noms
export function loadFonts() {
  fonts ??= Promise.allSettled([document.fonts.load('700 24px "AS Carte Etroite"'), document.fonts.load('700 24px "AS Carte Ronde"')])
  return fonts
}
