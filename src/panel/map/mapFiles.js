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
const MAP_VERSION = 2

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

let files
export function loadMapFiles() {
  files ??= Promise.all([readJson('places.json'), loadTiles()])
    .then(([data]) => {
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
