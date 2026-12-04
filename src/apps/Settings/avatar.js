/* =========================================
   AVATAR — dessin en SVG à partir des choix du joueur
   (design original After Phone, dessiné en formes simples)
   ========================================= */

export const OPTIONS = {
  face: [
    { id: 'round', label: 'Rond' },
    { id: 'oval', label: 'Ovale' },
    { id: 'square', label: 'Carré' },
    { id: 'heart', label: 'Cœur' },
  ],
  skin: ['#ffe0c7', '#f6c9a2', '#e0a878', '#c68652', '#8d5a36', '#5b3a24'],
  hair: [
    { id: 'none', label: 'Aucun' },
    { id: 'short', label: 'Court' },
    { id: 'side', label: 'Mèche' },
    { id: 'long', label: 'Long' },
    { id: 'curly', label: 'Bouclé' },
    { id: 'bun', label: 'Chignon' },
    { id: 'buzz', label: 'Rasé' },
  ],
  hairColor: ['#1d1a1a', '#4a2c1a', '#8a5a2b', '#d9a441', '#e8d6a8', '#b8432f', '#9aa0a6', '#7b5cff', '#ff6fae'],
  eyes: [
    { id: 'dots', label: 'Ronds' },
    { id: 'happy', label: 'Rieurs' },
    { id: 'big', label: 'Grands' },
    { id: 'sleepy', label: 'Endormis' },
    { id: 'wink', label: 'Clin d’œil' },
  ],
  mouth: [
    { id: 'smile', label: 'Sourire' },
    { id: 'grin', label: 'Rire' },
    { id: 'neutral', label: 'Neutre' },
    { id: 'o', label: 'Surpris' },
  ],
  accessory: [
    { id: 'none', label: 'Aucun' },
    { id: 'glasses', label: 'Lunettes' },
    { id: 'sunglasses', label: 'Soleil' },
    { id: 'cap', label: 'Casquette' },
    { id: 'beanie', label: 'Bonnet' },
    { id: 'earrings', label: 'Boucles' },
    { id: 'beard', label: 'Barbe' },
  ],
  background: ['#c7d2fe', '#a5f3fc', '#bbf7d0', '#fde68a', '#fecaca', '#f5d0fe', '#e5e7eb', '#603779', '#1f2937'],
}

export const DEFAULT_AVATAR = {
  face: 'round',
  skin: OPTIONS.skin[1],
  hair: 'short',
  hairColor: OPTIONS.hairColor[1],
  eyes: 'dots',
  mouth: 'smile',
  accessory: 'none',
  background: OPTIONS.background[0],
}

export function randomAvatar() {
  const pick = (list) => list[Math.floor(Math.random() * list.length)]
  const id = (list) => pick(list).id
  return {
    face: id(OPTIONS.face),
    skin: pick(OPTIONS.skin),
    hair: id(OPTIONS.hair),
    hairColor: pick(OPTIONS.hairColor),
    eyes: id(OPTIONS.eyes),
    mouth: id(OPTIONS.mouth),
    accessory: id(OPTIONS.accessory),
    background: pick(OPTIONS.background),
  }
}

/* ---------- Pièces du dessin (viewBox 200 × 200) ---------- */

const FACE = {
  round: '<circle cx="100" cy="108" r="50"/>',
  oval: '<ellipse cx="100" cy="110" rx="44" ry="55"/>',
  square: '<rect x="54" y="60" width="92" height="100" rx="30"/>',
  heart: '<path d="M54 92 Q54 58 100 58 Q146 58 146 92 Q146 140 100 162 Q54 140 54 92Z"/>',
}

// Cheveux derrière la tête (cheveux longs, chignon)
const HAIR_BACK = {
  long: '<path d="M46 104 Q44 46 100 44 Q156 46 154 104 L158 176 Q130 184 100 184 Q70 184 42 176Z"/>',
  bun: '<circle cx="100" cy="42" r="20"/>',
  curly:
    '<g><circle cx="58" cy="92" r="16"/><circle cx="142" cy="92" r="16"/><circle cx="56" cy="118" r="13"/><circle cx="144" cy="118" r="13"/></g>',
}

// Cheveux devant (au-dessus du front)
const HAIR_FRONT = {
  short: '<path d="M50 100 Q48 52 100 52 Q152 52 150 100 Q138 74 100 72 Q62 74 50 100Z"/>',
  side: '<path d="M50 104 Q46 50 102 50 Q154 52 150 96 Q120 66 74 84 Q60 90 50 104Z"/>',
  long: '<path d="M50 102 Q48 52 100 52 Q152 52 150 102 Q140 72 100 70 Q60 72 50 102Z"/>',
  curly:
    '<g><circle cx="66" cy="70" r="17"/><circle cx="86" cy="58" r="18"/><circle cx="110" cy="56" r="18"/><circle cx="132" cy="66" r="17"/><circle cx="146" cy="86" r="13"/><circle cx="54" cy="86" r="13"/></g>',
  bun: '<path d="M52 100 Q50 56 100 56 Q150 56 148 100 Q136 74 100 72 Q64 74 52 100Z"/>',
  buzz: '<path d="M54 96 Q52 58 100 58 Q148 58 146 96 Q136 72 100 70 Q64 72 54 96Z" opacity=".55"/>',
}

const EYES = {
  dots: '<circle cx="82" cy="106" r="5"/><circle cx="118" cy="106" r="5"/>',
  big: '<g><circle cx="82" cy="106" r="9" fill="#fff"/><circle cx="118" cy="106" r="9" fill="#fff"/><circle cx="83" cy="107" r="5"/><circle cx="119" cy="107" r="5"/><circle cx="85" cy="104" r="1.6" fill="#fff"/><circle cx="121" cy="104" r="1.6" fill="#fff"/></g>',
  happy:
    '<path d="M74 108 Q82 98 90 108 M110 108 Q118 98 126 108" fill="none" stroke="#2a1d1a" stroke-width="4" stroke-linecap="round"/>',
  sleepy:
    '<path d="M74 104 Q82 112 90 104 M110 104 Q118 112 126 104" fill="none" stroke="#2a1d1a" stroke-width="4" stroke-linecap="round"/>',
  wink: '<circle cx="82" cy="106" r="5"/><path d="M110 107 Q118 99 126 107" fill="none" stroke="#2a1d1a" stroke-width="4" stroke-linecap="round"/>',
}

const MOUTH = {
  smile: '<path d="M86 130 Q100 142 114 130" fill="none" stroke="#7a2e2e" stroke-width="4" stroke-linecap="round"/>',
  grin: '<path d="M84 128 Q100 150 116 128 Z" fill="#7a2e2e"/><path d="M88 130 L112 130" stroke="#fff" stroke-width="3"/>',
  neutral: '<path d="M88 133 L112 133" stroke="#7a2e2e" stroke-width="4" stroke-linecap="round"/>',
  o: '<ellipse cx="100" cy="134" rx="6" ry="8" fill="#7a2e2e"/>',
}

const ACCESSORY = {
  glasses:
    '<g fill="none" stroke="#222" stroke-width="3.5"><circle cx="82" cy="106" r="13"/><circle cx="118" cy="106" r="13"/><path d="M95 106 L105 106 M69 104 L56 100 M131 104 L144 100"/></g>',
  sunglasses:
    '<g><rect x="66" y="96" width="30" height="20" rx="8" fill="#151515"/><rect x="104" y="96" width="30" height="20" rx="8" fill="#151515"/><path d="M96 104 L104 104 M66 102 L55 99 M134 102 L145 99" stroke="#151515" stroke-width="3.5"/><path d="M72 101 L80 101" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/></g>',
  cap: '<g fill="#e5484d"><path d="M50 90 Q50 50 100 50 Q150 50 150 90 Z"/><path d="M98 86 Q140 80 172 92 Q150 98 98 94 Z"/><circle cx="100" cy="50" r="4" fill="#b8282e"/></g>',
  beanie:
    '<g><path d="M50 92 Q48 44 100 44 Q152 44 150 92 Z" fill="#2f6fde"/><rect x="46" y="82" width="108" height="16" rx="8" fill="#1f4fae"/><circle cx="100" cy="40" r="9" fill="#f5f5f5"/></g>',
  earrings: '<circle cx="52" cy="128" r="5" fill="#f5c542"/><circle cx="148" cy="128" r="5" fill="#f5c542"/>',
  beard: '', // dessinée avec la couleur des cheveux (voir plus bas)
}

/* ---------- Assemblage ---------- */

export function avatarSvg(config) {
  const c = { ...DEFAULT_AVATAR, ...config }
  const ink = '#2a1d1a'
  const hatOn = c.accessory === 'cap' || c.accessory === 'beanie'
  // Sous un chapeau, on ne garde que les cheveux qui dépassent derrière
  const hairBack = HAIR_BACK[c.hair] && !(hatOn && c.hair === 'bun') ? HAIR_BACK[c.hair] : ''
  const hairFront = hatOn ? '' : HAIR_FRONT[c.hair] || ''
  const beard =
    c.accessory === 'beard'
      ? `<path d="M58 118 Q60 170 100 172 Q140 170 142 118 Q132 150 100 150 Q68 150 58 118Z" fill="${c.hairColor}"/>`
      : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <rect width="200" height="200" fill="${c.background}"/>
  <g fill="${c.hairColor}">${hairBack}</g>
  <rect x="86" y="150" width="28" height="24" rx="8" fill="${c.skin}"/>
  <path d="M40 200 Q44 166 100 164 Q156 166 160 200Z" fill="${c.background === '#1f2937' ? '#4b5563' : '#ffffff'}" fill-opacity=".85"/>
  <g fill="${c.skin}">${FACE[c.face] || FACE.round}</g>
  <circle cx="51" cy="112" r="9" fill="${c.skin}"/><circle cx="149" cy="112" r="9" fill="${c.skin}"/>
  <circle cx="72" cy="124" r="8" fill="#ff7a7a" fill-opacity=".25"/><circle cx="128" cy="124" r="8" fill="#ff7a7a" fill-opacity=".25"/>
  ${beard}
  <g fill="${ink}">${EYES[c.eyes] || EYES.dots}</g>
  ${MOUTH[c.mouth] || MOUTH.smile}
  <g fill="${c.hairColor}">${hairFront}</g>
  ${ACCESSORY[c.accessory] || ''}
</svg>`
}

export const avatarDataUrl = (config) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(avatarSvg(config))}`

// Transforme l'avatar en image PNG (comme une vraie photo de contact)
export function avatarToPng(config, size = 320) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onerror = reject
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      canvas.getContext('2d').drawImage(img, 0, 0, size, size)
      resolve(canvas.toDataURL('image/png'))
    }
    img.src = avatarDataUrl(config)
  })
}
