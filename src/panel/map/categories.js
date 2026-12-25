import { shapeOf } from '../iconShapes'

/* =========================================
   CARTE : LES ICÔNES
   - CATEGORIES : même liste que src/citymap/citymap.js côté AfterBot.
       icon = sujet de iconShapes.jsx ; from = zoom à partir duquel les lieux du jeu apparaissent
       (nombre entier) ; order = qui reste affiché quand deux icônes se gênent (petit = prioritaire)
   - GROUPS : les filtres au-dessus de la carte
   - pinSvg : l'épingle d'une catégorie, en texte SVG (carte et marqueurs)
   ========================================= */

export const CATEGORIES = {
  company: { label: 'Entreprise', icon: 'building', from: 3, order: 1 },
  government: { label: 'Gouvernement', icon: 'gavel', from: 0, order: 1 },
  police: { label: 'Police', icon: 'shield', from: 0, order: 2 },
  hospital: { label: 'Hôpital', icon: 'medical', from: 0, order: 2 },
  fire: { label: 'Pompiers', icon: 'flame', from: 4, order: 3 },
  bank: { label: 'Banque', icon: 'bank', from: 0, order: 3 },
  atm: { label: 'Distributeur', icon: 'cash', from: 6, order: 20 },
  clothes: { label: 'Vêtements', icon: 'shirt', from: 4, order: 6 },
  shoes: { label: 'Chaussures', icon: 'shoe', from: 5, order: 9 },
  hair: { label: 'Salon de coiffure', icon: 'scissors', from: 4, order: 5 },
  tattoo: { label: 'Tatoueur', icon: 'tattoo', from: 4, order: 5 },
  gym: { label: 'Salle de sport', icon: 'dumbbell', from: 5, order: 9 },
  jewelry: { label: 'Bijouterie', icon: 'gem', from: 4, order: 6 },
  pawn: { label: 'Prêteur sur gages', icon: 'tag', from: 5, order: 8 },
  electronics: { label: 'Électronique', icon: 'plug', from: 5, order: 10 },
  guns: { label: 'Armurerie', icon: 'target', from: 4, order: 5 },
  grocery: { label: 'Épicerie', icon: 'bag', from: 5, order: 11 },
  liquor: { label: 'Alcool', icon: 'bottle', from: 5, order: 11 },
  gas: { label: 'Station-service', icon: 'fuel', from: 5, order: 10 },
  food: { label: 'Restaurant', icon: 'food', from: 5, order: 12 },
  bar: { label: 'Bar et club', icon: 'cocktail', from: 5, order: 12 },
  hotel: { label: 'Hôtel', icon: 'bed', from: 4, order: 8 },
  cars: { label: 'Concessionnaire', icon: 'car', from: 4, order: 5 },
  garage: { label: 'Garage', icon: 'wrench', from: 4, order: 7 },
  transport: { label: 'Transport', icon: 'train', from: 5, order: 13 },
  leisure: { label: 'Loisirs', icon: 'ticket', from: 4, order: 7 },
  landmark: { label: 'Lieu connu', icon: 'star', from: 2, order: 4 },
  farm: { label: 'Ferme', icon: 'leaf', from: 4, order: 6 },
  metal: { label: 'Métallurgie', icon: 'anvil', from: 4, order: 6 },
  estate: { label: 'Agence immobilière', icon: 'home', from: 4, order: 6 },
  taxi: { label: 'Taxi', icon: 'taxi', from: 4, order: 6 },
}

// Un patron ne peut les choisir que si c'est son secteur (le serveur vérifie aussi)
export const OFFICIAL = ['government', 'police', 'fire', 'hospital', 'bank']

export const GROUPS = [
  { id: 'all', label: 'Tout', icon: 'map' },
  { id: 'companies', label: 'Entreprises', icon: 'building' }, // icônes reliées à une entreprise
  { id: 'services', label: 'Services publics', icon: 'shield', cats: ['government', 'police', 'fire', 'hospital'] },
  { id: 'banks', label: 'Banques', icon: 'bank', cats: ['bank', 'atm'] },
  { id: 'style', label: 'Mode et beauté', icon: 'shirt', cats: ['clothes', 'shoes', 'hair', 'tattoo', 'jewelry', 'gym'] },
  { id: 'eat', label: 'Restos et bars', icon: 'food', cats: ['food', 'bar'] },
  { id: 'shops', label: 'Magasins', icon: 'bag', cats: ['grocery', 'liquor', 'electronics', 'pawn', 'guns'] },
  { id: 'auto', label: 'Auto', icon: 'car', cats: ['cars', 'garage', 'gas'] },
  { id: 'fun', label: 'Sorties', icon: 'ticket', cats: ['landmark', 'leisure', 'hotel'] },
  { id: 'transport', label: 'Transports', icon: 'train', cats: ['transport', 'taxi'] },
]

/* ---------- Épingle ---------- */

// Les dessins d'iconShapes.jsx sont des éléments React simples (g, path, rect, circle, ellipse) :
// on les écrit en texte, avec leurs couleurs, pour en faire aussi des images.
const layerStyle = (detail) => ({
  f: 'fill="#fff"',
  b: 'fill="#fff" opacity=".5"',
  d: `fill="${detail}"`,
  fs: 'stroke="#fff"',
  bs: 'stroke="#fff" opacity=".7"',
  ds: `stroke="${detail}"`,
})

function toSvg(node, layers) {
  if (node == null || typeof node === 'boolean') return ''
  if (Array.isArray(node)) return node.map((child) => toSvg(child, layers)).join('')
  const { children, className, ...props } = node.props
  const inside = toSvg(children, layers)
  if (typeof node.type !== 'string') return inside
  const attributes = Object.entries(props).map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${value}"`)
  if (className) attributes.push(layers[className])
  return `<${node.type} ${attributes.join(' ')}>${inside}</${node.type}>`
}

export const PIN = { width: 44, height: 52 }
const BODY = 'M14.5 2h15A12.5 12.5 0 0 1 42 14.5v15A12.5 12.5 0 0 1 29.5 42h-2.7l-3.3 5.3a1.8 1.8 0 0 1-3 0L17.2 42h-2.7A12.5 12.5 0 0 1 2 29.5v-15A12.5 12.5 0 0 1 14.5 2z'
let pins = 0

export function pinSvg(category) {
  const { tone, shape } = shapeOf((CATEGORIES[category] || CATEGORIES.company).icon)
  const [light, dark, detail] = tone
  // Un dégradé par épingle : deux épingles de la page ne partagent jamais le même identifiant
  const id = `pn-pin-${pins++}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN.width}" height="${PIN.height}" viewBox="0 0 ${PIN.width} ${PIN.height}">
<defs><linearGradient id="${id}" x1="8" y1="2" x2="36" y2="46" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
<path d="${BODY}" transform="translate(0 2.5)" fill="#12041c" opacity=".32"/>
<path d="${BODY}" fill="url(#${id})" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
<g transform="translate(10 10)" fill="none" stroke-linecap="round" stroke-linejoin="round">${toSvg(shape, layerStyle(detail))}</g></svg>`
}
