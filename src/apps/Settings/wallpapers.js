/* =========================================
   FONDS D'ÉCRAN
   -----------------------------------------
   1) Fonds intégrés (dessinés en code, ci-dessous).
   2) Tous les fichiers posés dans src/assets/wallpapers/
      (png, jpg, jpeg, webp, gif, svg) apparaissent AUTOMATIQUEMENT
      dans Réglages > Fond d'écran. Le nom affiché vient du nom du
      fichier : « nuit-sur-la-ville.png » => « Nuit sur la ville ».
      Taille conseillée : 1104 × 2466 px (voir le README du dossier).
   ========================================= */

import { getCustomWallpaper } from './settingsService'

const svgUrl =(svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

// Format de l'écran du téléphone (368 × 822), en ×3
const W = 1104
const H = 2466

const gradient = (stops) => `
  <linearGradient id="g" x1="0" y1="0" x2="0.55" y2="1">
    ${stops.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join('')}
  </linearGradient>`

// Fond par défaut : le dégradé After Story avec le logo au centre
const afterStory = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
  <defs>
    ${gradient([[0, '#242448'], [0.42, '#603779'], [0.75, '#bb387e'], [1, '#e78388']])}
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff" stop-opacity=".28"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <circle cx="${W / 2}" cy="1700" r="520" fill="url(#glow)"/>
  <circle cx="${W / 2}" cy="1700" r="300" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="6"/>
  <circle cx="${W / 2}" cy="1700" r="360" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="3"/>
  <text x="${W / 2}" y="1680" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif"
    font-style="italic" font-weight="700" font-size="150" fill="#fff" fill-opacity=".9">After</text>
  <text x="${W / 2}" y="1810" text-anchor="middle" font-family="-apple-system, 'Segoe UI', Inter, sans-serif"
    font-weight="600" font-size="62" letter-spacing="28" fill="#fff" fill-opacity=".75">STORY</text>
</svg>`)

const plain = (stops) =>
  svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
  <defs>${gradient(stops)}</defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
</svg>`)

const BUILT_IN = [
  { id: 'after-story', name: 'After Story', url: afterStory },
  { id: 'crepuscule', name: 'Crépuscule', url: plain([[0, '#242448'], [0.42, '#603779'], [0.75, '#bb387e'], [1, '#e78388']]) },
  { id: 'ocean', name: 'Océan', url: plain([[0, '#0b1d3a'], [0.5, '#145a8a'], [1, '#3fc1c9']]) },
  { id: 'foret', name: 'Forêt', url: plain([[0, '#0f2418'], [0.55, '#2e6b3f'], [1, '#a7c957']]) },
  { id: 'nuit', name: 'Nuit', url: plain([[0, '#050508'], [1, '#2a2a3a']]) },
]

// Fichiers du dossier src/assets/wallpapers/ (lus au moment du build)
const files = import.meta.glob('../../assets/wallpapers/*.{png,jpg,jpeg,webp,gif,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
})

const prettyName = (path) => {
  const base = path.split('/').pop().replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()
  return base.charAt(0).toUpperCase() + base.slice(1)
}

const FROM_FOLDER = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, url]) => ({ id: `file:${path.split('/').pop()}`, name: prettyName(path), url }))

// Tes dessins d'abord, puis les fonds intégrés
export const WALLPAPERS = [...FROM_FOLDER, ...BUILT_IN]

// Photo choisie par le joueur (Réglages > Fond d'écran > Ma photo)
export const CUSTOM_ID = 'custom'

export function customWallpaper() {
  const url = getCustomWallpaper()
  return url ? { id: CUSTOM_ID, name: 'Ma photo', url } : null
}

export function wallpaperById(id) {
  if (id === CUSTOM_ID) return customWallpaper() || BUILT_IN[0]
  return WALLPAPERS.find((w) => w.id === id) || BUILT_IN[0]
}
