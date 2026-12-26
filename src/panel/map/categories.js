import { shapeOf } from '../iconShapes'

/* =========================================
   CARTE : LES ICÔNES
   - CATEGORIES : même liste que src/citymap/citymap.js côté AfterBot.
       icon = sujet de iconShapes.jsx ; from = zoom à partir duquel les lieux du jeu apparaissent
       (nombre entier) ; order = qui reste affiché quand deux icônes se gênent (petit = prioritaire)
   - GROUPS : les catégories du rail, à gauche de la carte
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

// color : fond de l'épingle et du bouton. links : aussi les icônes reliées à une entreprise, quel que soit leur type.
export const GROUPS = [
  { id: 'companies', label: 'Entreprises', icon: 'building', color: '#c3b0ff', links: true, cats: ['company', 'farm', 'metal', 'estate'] },
  { id: 'services', label: 'Services publics', icon: 'shield', color: '#9dbaff', cats: ['government', 'police', 'fire', 'hospital'] },
  { id: 'banks', label: 'Banques', icon: 'bank', color: '#7cf0ac', cats: ['bank', 'atm'] },
  { id: 'style', label: 'Mode et beauté', icon: 'shirt', color: '#ff9fc4', cats: ['clothes', 'shoes', 'hair', 'tattoo', 'jewelry', 'gym'] },
  { id: 'eat', label: 'Restos et bars', icon: 'food', color: '#ffd8c0', cats: ['food', 'bar'] },
  { id: 'shops', label: 'Magasins', icon: 'bag', color: '#f4c543', cats: ['grocery', 'liquor', 'electronics', 'pawn', 'guns'] },
  { id: 'auto', label: 'Auto', icon: 'car', color: '#2fe3ce', cats: ['cars', 'garage', 'gas'] },
  { id: 'fun', label: 'Sorties', icon: 'ticket', color: '#e2a4ff', cats: ['landmark', 'leisure', 'hotel'] },
  { id: 'transport', label: 'Transports', icon: 'train', color: '#86dcff', cats: ['transport', 'taxi'] },
]
export const EVERY_CATEGORY = GROUPS.flatMap((group) => group.cats)
const COLORS = Object.fromEntries(GROUPS.flatMap((group) => group.cats.map((cat) => [cat, group.color])))
export const colorOf = (category) => COLORS[category] || GROUPS[0].color

/* ---------- Épingle ---------- */

// Les dessins d'iconShapes.jsx sont des éléments React simples (g, path, rect, circle, ellipse) :
// on les écrit en texte, à l'encre sombre, pour en faire aussi des images.
const INK = '#1c1830'
const layerStyle = (detail) => ({
  f: `fill="${INK}"`,
  b: `fill="${INK}" opacity=".5"`,
  d: `fill="${detail}"`,
  fs: `stroke="${INK}"`,
  bs: `stroke="${INK}" opacity=".7"`,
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

const drawing = (icon, detail) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${toSvg(shapeOf(icon).shape, layerStyle(detail))}</g>`

// Le dessin seul, pour les boutons du rail et la fiche au viseur
export const glyphSvg = (icon, detail = '#fff') => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${drawing(icon, detail)}</svg>`

export const PIN = { width: 44, height: 52 }
const BODY = 'M12.5 2h19A10.5 10.5 0 0 1 42 12.5v19A10.5 10.5 0 0 1 31.5 42h-4.4l-3.6 5.5a1.8 1.8 0 0 1-3 0L16.9 42h-4.4A10.5 10.5 0 0 1 2 31.5v-19A10.5 10.5 0 0 1 12.5 2z'

export function pinSvg(category) {
  const color = colorOf(category)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN.width}" height="${PIN.height}" viewBox="0 0 ${PIN.width} ${PIN.height}">
<path d="${BODY}" transform="translate(0 2.5)" fill="#0b0722" opacity=".35"/>
<path d="${BODY}" fill="${color}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
<g transform="translate(9.4 9.4) scale(1.05)">${drawing((CATEGORIES[category] || CATEGORIES.company).icon, color)}</g></svg>`
}
