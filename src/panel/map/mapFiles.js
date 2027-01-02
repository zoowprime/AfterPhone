/* =========================================
   CARTE : LES FICHIERS DE public/map (chargés une fois)
   Séparé du moteur (leonida.js), qui est lourd : les bulles de Messages dessinent
   leur petit aperçu avec les mêmes images, sans charger MapLibre.
   ========================================= */

export const SIZE = 1024 // le carré des lieux : x et y de 0 à 1024
export const LAST_LEVEL = 7
// Le carré des lieux dans l'image du fond : sa taille et son coin en haut à gauche
export const GROUND = { scale: 0.75, left: 1 / 12, top: 1 / 8 }
// À changer si les images de public/map changent (elles restent en mémoire dans le navigateur)
const MAP_VERSION = 3

export const placePhoto = (id) => `/map/places/${id}.webp?v=${MAP_VERSION}`

const readJson = async (name) => {
  const response = await fetch(`/map/${name}?v=${MAP_VERSION}`)
  if (!response.ok) throw new Error('La carte ne se charge pas. Réessaie.')
  return response.json()
}

let tiles // un Set de « x-y » par niveau
let tilesLoading
export function loadTiles() {
  tilesLoading ??= readJson('tiles.json')
    .then((levels) => {
      tiles = levels.map((names) => new Set(names))
    })
    .catch((error) => {
      tilesLoading = null // on pourra réessayer
      throw error
    })
  return tilesLoading
}

// Après loadTiles : l'image d'un morceau, ou celle d'un niveau au-dessus (up) quand il n'a pas de détail
export function findTile(z, x, y) {
  let up = 0
  while (up < z && !tiles[z - up]?.has(`${x >> up}-${y >> up}`)) up++
  return { up, address: `/map/tiles/${z - up}/${x >> up}-${y >> up}.webp?v=${MAP_VERSION}` }
}

/* ---------- Le plan dessiné (scripts/carte/plan.py) ---------- */

export const PLAN_LEVEL = 5 // le niveau le plus précis ; au-delà, MapLibre agrandit des formes, toujours nettes
let plan
// L'adresse d'une tuile du plan, ou null en pleine mer
export const planTile = (z, x, y) => (plan[z]?.has(`${x}-${y}`) ? `/map/plan/${z}/${x}-${y}.pbf?v=${MAP_VERSION}` : null)

/* ---------- Lieux, noms et zones ---------- */

// Importance d'un nom, pour la recherche : 1 = ville ou comté, 2 = quartier ou bourg, 3 = lieu-dit, île, eau
const RANKS = { state: 1, county: 1, subcounty: 1, city: 1, town: 2, district: 2 }

let files
// { places, names: [{ name, also?, kind, rank, x, y }], zones: [{ name, level, ring }] }
export function loadMapFiles() {
  files ??= Promise.all([readJson('places.json'), readJson('zones.json'), readJson('plan.json')])
    .then(([data, { names, zones }, levels]) => {
      plan = levels.map((tileNames) => new Set(tileNames))
      const places = data.places.map((place) => ({
        ...place,
        area: zoneAt(place, zones, 'district')?.name || '',
        name: place.cat === 'atm' ? place.name.replace(/^ATM\W*/, 'Distributeur ').replace(/\)|\s*#\d+$/g, '').trim() : place.name,
      }))
      return { places, zones, names: names.map((n) => ({ ...n, rank: RANKS[n.kind] || 3 })) }
    })
    .catch((error) => {
      files = null // on pourra réessayer
      throw error
    })
  return files
}

// Un point est-il dans un contour [[x, y], ...] ?
export const inside = ({ x, y }, ring) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[j]]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

// La zone sous un point. level : 'county' | 'town' | 'district' (de la plus grande à la plus petite)
export const zoneAt = (spot, zones, level) => zones.find((zone) => zone.level === level && inside(spot, zone.ring)) || null
