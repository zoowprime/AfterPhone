import { CATEGORIES } from './categories'
import { zoneAt } from './mapFiles'

/* =========================================
   CARTE : CHERCHER ET NOMMER UN ENDROIT (panel et téléphone)
   files = loadMapFiles() ; data = loadMap() (icônes du staff et des patrons), ou null
   ========================================= */

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Zoom pour montrer un secteur, un quartier, un lieu-dit (selon rank)
export const NAME_ZOOM = [0, 5, 6, 6.2]

const KIND_NOTE = {
  state: 'État',
  county: 'Comté',
  subcounty: 'Secteur',
  city: 'Ville',
  town: 'Ville',
  district: 'Quartier',
  area: 'Lieu-dit',
  landmark: 'Lieu connu',
  ocean: 'Mer',
  water: 'Eau',
  water_small: 'Eau',
}

// Résultats : { type: 'point' | 'name' | 'cat' | 'place', item?, cat?, name, note }
export function searchMap(query, files, data, { categories = true } = {}) {
  const words = plain(query).split(/\s+/).filter(Boolean)
  if (!words.length || !files) return []
  const match = (...texts) => {
    const text = plain(texts.join(' '))
    return words.every((w) => text.includes(w))
  }
  const hidden = new Set(data?.hidden)
  return [
    ...(data?.points || []).filter((p) => match(p.name, CATEGORIES[p.category].label)).map((p) => ({ type: 'point', item: p, cat: p.category, name: p.name, note: CATEGORIES[p.category].label })),
    ...files.names.filter((n) => match(n.name, n.also || '')).map((n) => ({ type: 'name', item: n, name: n.name, note: KIND_NOTE[n.kind] })),
    ...(categories ? Object.entries(CATEGORIES) : []).filter(([id, c]) => match(c.label) && files.places.some((p) => p.cat === id)).map(([id, c]) => ({ type: 'cat', cat: id, name: c.label, note: 'Tout afficher' })),
    ...files.places.filter((p) => !hidden.has(p.id) && match(p.name, p.area, CATEGORIES[p.cat].label)).map((p) => ({ type: 'place', item: p, cat: p.cat, name: p.name, note: [CATEGORIES[p.cat].label, p.area].filter(Boolean).join(', ') })),
  ].slice(0, 14)
}

// 1 = environ 18 mètres dans le jeu
const ON_IT = 1.2
const FAR = 75

const nearest = (spot, list, within) => {
  let best = null
  let distance = within
  for (const item of list) {
    const d = Math.hypot(item.x - spot.x, item.y - spot.y)
    if (d <= distance) {
      best = item
      distance = d
    }
  }
  return best
}

// Nom proposé pour un point : le lieu qui s'y trouve, sinon le quartier
export function spotName(spot, files, data) {
  const hidden = new Set(data?.hidden)
  const place =
    nearest(spot, data?.points || [], ON_IT) ||
    nearest(spot, (files?.places || []).filter((p) => !hidden.has(p.id)), ON_IT) ||
    zoneAt(spot, files?.zones || [], 'district') ||
    nearest(spot, files?.names || [], FAR)
  return place?.name.slice(0, 60) || 'Point GPS'
}
