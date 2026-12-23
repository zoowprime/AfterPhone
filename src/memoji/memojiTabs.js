import * as cat from './catalog'

/* =========================================
   ONGLETS DE L'ÉDITEUR
   Chaque section : type 'grid' (vignettes), 'color' (couleurs), 'slider'
   (−1 à 1, dans config.shape), 'range' (0 à 1), 'pose' ou 'toggle'.
   - when(config) : affichée seulement si c'est utile
   - note(config) : explique pourquoi le choix ne se voit pas
   - thumb : ce qu'on change dans la vignette pour bien voir le choix
   ========================================= */

const grid = (key, options, frame, more = {}) => ({ type: 'grid', key, options, frame, ...more })
const color = (key, palette, title, more = {}) => ({ type: 'color', key, palette: cat.COLORS[palette], title, ...more })
const sliders = (...keys) => ({ type: 'sliders', keys })

const bare = { mask: 'none' }
const noHat = { mask: 'none', hat: 'none' }
const noGlasses = { mask: 'none', glasses: 'none' }

const MASK = (c) => cat.MASKS[c.mask].label.toLowerCase()
const hairNote = (c) => {
  if (['balaclava', 'ski'].includes(c.mask) && c.hat === 'none') return `Caché par le masque (${MASK(c)}).`
  if (['helmet', 'hood', 'durag'].includes(c.hat)) return `En partie caché par : ${cat.HATS[c.hat].label.toLowerCase()}.`
  return null
}
const mouthNote = (c) => (!['none', 'balaclava', 'clown'].includes(c.mask) ? `Caché par le masque (${MASK(c)}).` : null)
const beardNote = (c) => (c.mask !== 'none' ? `Caché ou en partie caché par le masque (${MASK(c)}).` : null)
const glassesOn = (c) => c.glasses !== 'none'
const hasBeard = (c) => c.beard !== 'none' || c.mustache !== 'none' || c.stubble !== 'none'

export const TABS = [
  { id: 'start', label: 'Départ', sections: [{ type: 'presets' }] },
  {
    id: 'skin', label: 'Peau',
    sections: [
      color('skin', 'skin', 'Couleur de peau'),
      { type: 'range', key: 'blush', title: 'Joues roses' },
      grid('freckles', cat.FRECKLES, 'cheek', { title: 'Taches de rousseur', thumb: noGlasses }),
      grid('moles', cat.MOLES, 'cheek', { title: 'Grain de beauté', thumb: noGlasses }),
      grid('wrinkles', cat.WRINKLES, 'cheek', { title: 'Rides', thumb: { ...noGlasses, hat: 'none' } }),
    ],
  },
  {
    id: 'face', label: 'Visage',
    sections: [grid('face', cat.FACES, 'full', { thumb: noGlasses }), sliders('width', 'cheeks', 'jaw', 'chin')],
  },
  {
    id: 'hair', label: 'Cheveux',
    sections: [
      grid('hair', cat.HAIRS, 'hair', { thumb: { ...noHat, glasses: 'none' }, note: hairNote }),
      color('hairColor', 'hair', 'Couleur'),
      color('hairTips', 'hair', 'Pointes colorées', { optional: 'Sans' }),
      sliders('hairVolume', 'hairLength'),
    ],
  },
  {
    id: 'eyes', label: 'Yeux',
    sections: [
      grid('eyes', cat.EYES, 'eyes', { thumb: noGlasses }),
      color('eyeColor', 'eye', 'Couleur des yeux'),
      sliders('eyeSize', 'eyeGap', 'eyeY', 'eyeTilt'),
      grid('sclera', cat.SCLERAS, 'eyes', { title: 'Blanc de l’œil', thumb: noGlasses }),
      grid('pupil', cat.PUPILS, 'eyes', { title: 'Pupille', thumb: noGlasses }),
      grid('gaze', cat.GAZES, 'eyes', { title: 'Regard', thumb: noGlasses }),
      grid('lashes', cat.LASHES, 'eyes', { title: 'Cils', thumb: noGlasses }),
      color('makeup', 'makeup', 'Maquillage', { optional: 'Sans' }),
    ],
  },
  {
    id: 'brows', label: 'Sourcils',
    sections: [
      grid('brows', cat.BROWS, 'brows', { thumb: { ...noGlasses, hat: 'none' } }),
      sliders('browSize', 'browY', 'browAngle'),
      color('browColor', 'hair', 'Couleur', { optional: 'Comme les cheveux' }),
    ],
  },
  { id: 'nose', label: 'Nez', sections: [grid('nose', cat.NOSES, 'nose', { thumb: noGlasses }), sliders('noseSize', 'noseWidth', 'noseY')] },
  {
    id: 'mouth', label: 'Bouche',
    sections: [
      grid('mouth', cat.MOUTHS, 'mouth', { thumb: { ...bare, smoke: 'none' }, note: mouthNote }),
      color('lipColor', 'lip', 'Rouge à lèvres', { optional: 'Naturel' }),
      sliders('mouthSize', 'mouthY', 'lips'),
      grid('teeth', cat.TEETH, 'mouth', { title: 'Dents', thumb: { ...bare, smoke: 'none', mouth: 'teeth' }, note: (c) => (cat.MOUTHS[c.mouth].teeth ? null : 'Choisis une bouche ouverte pour voir les dents.') }),
    ],
  },
  {
    id: 'beard', label: 'Barbe',
    sections: [
      grid('beard', cat.BEARDS, 'beard', { title: 'Barbe', thumb: { ...bare, smoke: 'none' }, note: beardNote }),
      grid('mustache', cat.MUSTACHES, 'mouth', { title: 'Moustache', thumb: { ...bare, smoke: 'none' } }),
      grid('stubble', cat.STUBBLES, 'beard', { title: 'Barbe naissante', thumb: { ...bare, smoke: 'none' } }),
      color('beardColor', 'hair', 'Couleur', { optional: 'Comme les cheveux', when: hasBeard }),
      { type: 'range', key: 'beardGrey', title: 'Poils gris', when: hasBeard },
      { ...sliders('beardLength'), when: (c) => c.beard !== 'none' },
    ],
  },
  {
    id: 'vice', label: 'Fumette & poudre',
    sections: [
      grid('smoke', cat.SMOKES, 'beard', { title: 'À la bouche', thumb: bare, note: mouthNote }),
      { type: 'choice', key: 'smokeSide', title: 'Côté', options: [[-1, 'Sa droite'], [1, 'Sa gauche']], when: (c) => c.smoke !== 'none' },
      { type: 'toggle', key: 'smokeOn', title: 'Fumée', when: (c) => ['cigarette', 'joint', 'cone', 'blunt', 'cigar', 'pipe', 'vape'].includes(c.smoke) },
      grid('powder', cat.POWDERS, 'mouth', { title: 'Poudre', thumb: { ...bare, smoke: 'none' } }),
    ],
  },
  {
    id: 'glasses', label: 'Lunettes',
    sections: [
      grid('glasses', cat.GLASSES, 'eyes', { thumb: { ...bare, glassesUp: false } }),
      { type: 'toggle', key: 'glassesUp', title: 'Relevées sur le front', when: (c) => glassesOn(c) && !['eyepatch'].includes(c.glasses) },
      color('frameColor', 'frame', 'Monture', { when: glassesOn }),
      color('lensColor', 'lens', 'Verres', { when: (c) => glassesOn(c) && !c.lensClear }),
      { type: 'toggle', key: 'lensClear', title: 'Verres transparents', when: glassesOn },
      grid('lensArt', cat.LENS_ARTS, 'eyes', { title: 'Reflet dans les verres', when: (c) => glassesOn(c) && !c.lensClear, thumb: { ...bare, glassesUp: false } }),
      { ...sliders('glassesSize'), when: glassesOn },
    ],
  },
  {
    id: 'hats', label: 'Chapeaux',
    sections: [
      grid('hat', cat.HATS, 'hat', { thumb: bare }),
      color('hatColor', 'wear', 'Couleur', { when: (c) => c.hat !== 'none' }),
      color('hatColor2', 'wear', 'Deuxième couleur et logo', { when: (c) => c.hat !== 'none' }),
      grid('logo', cat.LOGOS, 'hat', { title: 'Logo', when: (c) => c.hat !== 'none', thumb: bare }),
    ],
  },
  {
    id: 'masks', label: 'Masques',
    sections: [grid('mask', cat.MASKS, 'full'), color('maskColor', 'wear', 'Couleur', { when: (c) => !['none', 'clown', 'hockey'].includes(c.mask) })],
  },
  {
    id: 'jewels', label: 'Bijoux & oreilles',
    sections: [
      grid('earring', cat.EARRINGS, 'full', { title: 'Boucles d’oreilles', thumb: { ...noHat, hair: 'fade' } }),
      grid('piercings', cat.PIERCINGS, 'cheek', { title: 'Piercings', multi: true, thumb: noGlasses }),
      color('metal', 'metal', 'Métal'),
      grid('ears', cat.EARS, 'full', { title: 'Oreilles', thumb: { ...noHat, hair: 'fade' } }),
      sliders('earSize'),
    ],
  },
  {
    id: 'marks', label: 'Marques & tatouages',
    sections: [
      grid('marks', cat.MARKS, 'cheek', { title: 'Blessures et marques', multi: true, thumb: { ...noGlasses, tattoos: [] } }),
      grid('tattoos', cat.TATTOOS, 'cheek', { title: 'Tatouages', multi: true, thumb: { ...noGlasses, hat: 'none', marks: [] } }),
    ],
  },
  { id: 'extras', label: 'Extras', sections: [grid('extras', cat.EXTRAS, 'full', { multi: true, thumb: { mask: 'none' } })] },
  {
    id: 'pose', label: 'Pose & fond',
    sections: [
      { type: 'pose' },
      grid('bgStyle', cat.BG_STYLES, 'full', { title: 'Fond' }),
      color('bg', 'bg', 'Couleur du fond'),
      color('bg2', 'bg', 'Deuxième couleur', { when: (c) => !['solid', 'sunset'].includes(c.bgStyle) }),
    ],
  },
]

// Marques placées du côté droit du visage : la vignette le tourne vers nous
const RIGHT_SIDE = {
  marks: ['blackeyeR', 'scarEye', 'cutCheek', 'stitches', 'scarLip'],
  tattoos: ['teardrops', 'cross', 'heart', 'web', 'bolt'],
  piercings: ['noseStud', 'lip'],
  extras: ['penEar'],
  earring: ['one'],
}

// Réglages de la vignette d'un choix
export function thumbConfig(config, section, id) {
  const { key, multi, thumb } = section
  return {
    ...config,
    ...thumb,
    [key]: multi ? [id] : id,
    smokeOn: false,
    pose: { yaw: RIGHT_SIDE[key]?.includes(id) ? 20 : -18, pitch: 0, roll: 0, zoom: 0 },
    // Fond neutre, sauf quand on choisit justement le fond
    ...(key === 'bgStyle' ? {} : { bgStyle: 'solid' }),
  }
}
