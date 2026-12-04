/* =========================================
   SNAPMATIC — FAUX COMPTES DE DÉMONSTRATION (SIMULÉ)
   -----------------------------------------
   Pour que le fil ne soit pas vide tant qu'il n'y a pas de serveur.
   Les images sont des scènes « coucher de soleil / néons » dessinées
   ici en SVG (créations originales After Phone, rien n'est repris d'un jeu).
   ========================================= */

import { avatarDataUrl } from '../Settings/avatar'

/* ---------- Petites scènes en SVG ---------- */

// Hasard « reproductible » : même numéro => même dessin
function rng(seed) {
  let a = seed * 9301 + 49297
  return () => {
    a = (a * 1103515245 + 12345) & 0x7fffffff
    return a / 0x7fffffff
  }
}

const PALETTES = [
  ['#2b1055', '#d53369', '#ff9a3c', '#ffd86b'],
  ['#0f0c29', '#5b2a86', '#ff2e88', '#ff8a3d'],
  ['#06283d', '#1363df', '#47b5ff', '#ffe3a9'],
  ['#1a0b2e', '#7b2ff7', '#22e3ff', '#f72585'],
  ['#3a0ca3', '#f72585', '#ff9e00', '#ffe66d'],
  ['#10002b', '#c9184a', '#ff758f', '#ffccd5'],
]

function palm(x, baseY, s, color) {
  const lean = 60 * s
  const tx = x + lean
  const ty = baseY - 330 * s
  // Tronc courbé, plus large en bas
  const trunk = `<path d="M${x - 14 * s} ${baseY} Q${x + 6 * s} ${baseY - 170 * s} ${tx - 5 * s} ${ty} L${tx + 5 * s} ${ty} Q${x + 24 * s} ${baseY - 170 * s} ${x + 14 * s} ${baseY} Z" fill="${color}"/>`
  // Palmes : feuilles pleines qui retombent
  const leaves = [-170, -135, -100, -70, -30, 5, 40]
    .map((angle) => {
      const rad = (angle * Math.PI) / 180
      const len = 150 * s
      const ex = tx + Math.cos(rad) * len
      const ey = ty + Math.sin(rad) * len * 0.45 + 55 * s
      const mx = (tx + ex) / 2
      const my = (ty + ey) / 2 - 38 * s
      const w = 16 * s
      return `<path d="M${tx} ${ty} Q${mx} ${my - w} ${ex} ${ey} Q${mx} ${my + w} ${tx} ${ty} Z" fill="${color}"/>`
    })
    .join('')
  return `${trunk}${leaves}<circle cx="${tx}" cy="${ty + 4 * s}" r="${9 * s}" fill="${color}"/>`
}

function sun(cx, cy, r, colors, stripeColor) {
  let stripes = ''
  for (let i = 0; i < 6; i++) {
    const y = cy + r * 0.1 + i * r * 0.16
    stripes += `<rect x="${cx - r}" y="${y}" width="${r * 2}" height="${4 + i * 3}" fill="${stripeColor}"/>`
  }
  return `<defs><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colors[3]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#sun)"/>${stripes}`
}

export function sceneDataUrl(n, format = 'post') {
  const w = 1080
  const h = format === 'post' ? 1350 : 1920
  const p = PALETTES[n % PALETTES.length]
  const random = rng(n + 7)
  const horizon = h * 0.62
  const variant = n % 4
  let body = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset=".55" stop-color="${p[1]}"/><stop offset="1" stop-color="${p[2]}"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#sky)"/>`

  // étoiles
  for (let i = 0; i < 40; i++) {
    body += `<circle cx="${random() * w}" cy="${random() * horizon * 0.6}" r="${1 + random() * 2.5}" fill="#fff" opacity="${0.3 + random() * 0.6}"/>`
  }

  if (variant === 0 || variant === 3) {
    body += sun(w / 2, horizon - 40, 230, p, p[1])
    body += `<rect y="${horizon}" width="${w}" height="${h - horizon}" fill="${p[0]}"/>`
    for (let i = 0; i < 14; i++) {
      const y = horizon + 20 + i * i * 4
      body += `<rect x="${w / 2 - 260 + i * 6}" y="${y}" width="${520 - i * 12}" height="4" fill="${p[3]}" opacity="${0.6 - i * 0.035}"/>`
    }
    body += palm(120, h, variant === 3 ? 2.2 : 1.6, '#0b0614')
    body += palm(w - 160, h + 40, variant === 3 ? 1.4 : 1.9, '#0b0614')
  } else if (variant === 1) {
    // ville de nuit
    body += sun(w * 0.7, horizon - 260, 120, p, p[1])
    let x = 0
    while (x < w) {
      const bw = 70 + random() * 110
      const bh = 180 + random() * 420
      body += `<rect x="${x}" y="${horizon - bh + 160}" width="${bw - 8}" height="${bh + h}" fill="#0b0614"/>`
      for (let wy = horizon - bh + 190; wy < horizon + 120; wy += 34) {
        for (let wx = x + 12; wx < x + bw - 24; wx += 26) {
          if (random() > 0.55) {
            body += `<rect x="${wx}" y="${wy}" width="12" height="16" fill="${random() > 0.5 ? p[2] : p[3]}" opacity=".85"/>`
          }
        }
      }
      x += bw
    }
    body += `<rect y="${horizon + 160}" width="${w}" height="${h}" fill="#05030a"/>`
    body += `<rect y="${horizon + 160}" width="${w}" height="6" fill="${p[2]}" opacity=".9"/>`
  } else {
    // route rétro en perspective
    body += sun(w / 2, horizon - 10, 260, p, p[1])
    body += `<rect y="${horizon}" width="${w}" height="${h - horizon}" fill="#0b0614"/>`
    for (let i = 0; i <= 16; i++) {
      const bx = (w / 16) * i
      body += `<line x1="${w / 2}" y1="${horizon}" x2="${(bx - w / 2) * 4 + w / 2}" y2="${h}" stroke="${p[2]}" stroke-width="3" opacity=".7"/>`
    }
    for (let i = 1; i < 12; i++) {
      const y = horizon + Math.pow(i / 12, 2) * (h - horizon)
      body += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${p[2]}" stroke-width="3" opacity=".6"/>`
    }
    body += palm(60, horizon + 30, 0.9, '#0b0614') + palm(w - 120, horizon + 30, 0.9, '#0b0614')
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

// On ne garde que la « recette » (numéro + format) : l'image est redessinée à l'affichage
export const art = (n, format) => ({ kind: 'image', art: [n, format] })

const artCache = new Map()
export function artUrl([n, format]) {
  const key = `${n}-${format}`
  if (!artCache.has(key)) artCache.set(key, sceneDataUrl(n, format))
  return artCache.get(key)
}

/* ---------- Comptes ---------- */

export const SEED_USERS = [
  {
    id: 'seed-riley',
    username: 'sunset.riley',
    displayName: 'Riley Santos',
    bio: 'Chasseuse de couchers de soleil 🌅 | Côte est',
    avatar: avatarDataUrl({ face: 'oval', skin: '#c68652', hair: 'long', hairColor: '#1d1a1a', eyes: 'happy', mouth: 'smile', accessory: 'earrings', background: '#fecaca' }),
  },
  {
    id: 'seed-palmnights',
    username: 'palmnights',
    displayName: 'Palm Nights Club',
    bio: 'Le club qui ne dort jamais 🌴🎶 Tous les soirs dès 23 h',
    avatar: avatarDataUrl({ face: 'square', skin: '#8d5a36', hair: 'buzz', hairColor: '#1d1a1a', eyes: 'dots', mouth: 'grin', accessory: 'sunglasses', background: '#603779' }),
  },
  {
    id: 'seed-kay',
    username: 'kaykay.drive',
    displayName: 'Kay',
    bio: 'Voitures, néons et vitesse 🏁',
    avatar: avatarDataUrl({ face: 'heart', skin: '#f6c9a2', hair: 'side', hairColor: '#ff6fae', eyes: 'big', mouth: 'smile', accessory: 'none', background: '#a5f3fc' }),
  },
  {
    id: 'seed-marco',
    username: 'marco.wav',
    displayName: 'Marco',
    bio: 'Beatmaker 🎧 DM pour les collabs',
    avatar: avatarDataUrl({ face: 'round', skin: '#e0a878', hair: 'curly', hairColor: '#4a2c1a', eyes: 'sleepy', mouth: 'neutral', accessory: 'beard', background: '#fde68a' }),
  },
  {
    id: 'seed-dee',
    username: 'ocean.dee',
    displayName: 'Dee',
    bio: 'Surf le matin, plage le soir 🌊',
    avatar: avatarDataUrl({ face: 'round', skin: '#5b3a24', hair: 'bun', hairColor: '#d9a441', eyes: 'wink', mouth: 'grin', accessory: 'none', background: '#bbf7d0' }),
  },
  {
    id: 'seed-jade',
    username: 'jade.moreau',
    displayName: 'Jade Moreau',
    bio: 'Photographe de rue 📸 La ville la nuit',
    avatar: avatarDataUrl({ face: 'oval', skin: '#ffe0c7', hair: 'short', hairColor: '#7b5cff', eyes: 'dots', mouth: 'smile', accessory: 'glasses', background: '#c7d2fe' }),
  },
]

const ids = SEED_USERS.map((u) => u.id)
const others = (id, count) => ids.filter((x) => x !== id).slice(0, count)

/* ---------- Données de départ ---------- */

export function buildSeed(meId, now = Date.now()) {
  const H = 3600 * 1000
  let n = 0
  const id = () => `seed${(n++).toString(36)}`

  const users = {}
  for (const u of SEED_USERS) users[u.id] = { ...u, seed: true, createdAt: now - 30 * 24 * H }

  const following = {
    'seed-riley': ['seed-dee', 'seed-jade', 'seed-palmnights'],
    'seed-palmnights': ['seed-marco'],
    'seed-kay': ['seed-riley', 'seed-marco'],
    'seed-marco': ['seed-palmnights', 'seed-kay', 'seed-riley'],
    'seed-dee': ['seed-riley'],
    'seed-jade': ['seed-riley', 'seed-kay', 'seed-dee', 'seed-marco'],
  }

  const comment = (authorId, text, hoursAgo) => ({ id: id(), authorId, text, createdAt: now - hoursAgo * H })

  const posts = [
    { authorId: 'seed-riley', n: 0, caption: 'Le ciel a décidé de faire le show ce soir 🌅', hours: 1, comments: [comment('seed-dee', 'Incroyable 😍', 0.8), comment('seed-jade', 'Les couleurs !!', 0.5)] },
    { authorId: 'seed-palmnights', n: 13, caption: 'Ce soir : soirée néon 💜 Dress code fluo obligatoire', hours: 3, comments: [comment('seed-marco', 'Je mixe à partir de 1 h 🔥', 2.5)] },
    { authorId: 'seed-kay', n: 6, caption: 'Route de nuit, fenêtres ouvertes, musique à fond 🏁', hours: 6, comments: [] },
    { authorId: 'seed-jade', n: 17, caption: 'Downtown après la pluie. Série complète bientôt 📸', hours: 10, comments: [comment('seed-riley', 'Trop hâte de voir la suite', 9)] },
    { authorId: 'seed-dee', n: 8, caption: 'Session du matin, eau parfaite 🌊🏄', hours: 20, comments: [comment('seed-kay', 'Tu me réserves une place la prochaine fois ?', 18)] },
    { authorId: 'seed-marco', n: 3, caption: 'Nouveau son qui arrive vendredi. Vous êtes prêts ? 🎧', hours: 28, comments: [] },
    { authorId: 'seed-riley', n: 10, caption: 'Golden hour sur le front de mer', hours: 50, comments: [] },
    { authorId: 'seed-jade', n: 5, caption: 'Les néons de la 5e avenue', hours: 75, comments: [] },
  ].map((p) => ({
    id: id(),
    authorId: p.authorId,
    media: art(p.n, 'post'),
    caption: p.caption,
    createdAt: now - p.hours * H,
    likes: others(p.authorId, 2 + (p.n % 4)),
    saves: [],
    comments: p.comments,
  }))

  // Les stories de démo ne vieillissent pas (ageMin = âge fixe affiché)
  const stories = [
    { authorId: 'seed-riley', n: 2, ageMin: 35, caption: '' },
    { authorId: 'seed-riley', n: 4, ageMin: 12, caption: 'Vue d\'en haut 😮' },
    { authorId: 'seed-palmnights', n: 1, ageMin: 90, caption: 'Les portes ouvrent à 23 h' },
    { authorId: 'seed-kay', n: 14, ageMin: 180, caption: '' },
    { authorId: 'seed-jade', n: 9, ageMin: 300, caption: 'Repérage photo ce soir' },
  ].map((s) => ({
    id: id(),
    authorId: s.authorId,
    media: art(s.n, 'story'),
    caption: s.caption,
    ageMin: s.ageMin,
    createdAt: now - s.ageMin * 60000,
    likes: [],
    viewers: [],
  }))

  const notes = {
    'seed-dee': { text: 'Plage ce soir ? 🌊', ageMin: 40 },
    'seed-marco': { text: 'Studio toute la nuit 🎧', ageMin: 120 },
    'seed-kay': { text: 'Qui vient rouler ?', ageMin: 15 },
  }

  const snaps = [
    {
      id: id(),
      fromId: 'seed-jade',
      toIds: [meId],
      media: art(11, 'snap'),
      caption: 'Regarde ça avant que ça disparaisse 👀',
      createdAt: now - 0.4 * H,
      openedBy: [],
    },
  ]

  const conversations = [
    {
      id: id(),
      type: 'direct',
      members: [meId, 'seed-riley'],
      name: '',
      wallpaper: null,
      messages: [
        { id: id(), authorId: 'seed-riley', text: 'Bienvenue sur Snapmatic ! 🌴', createdAt: now - 2 * H },
        { id: id(), authorId: 'seed-riley', text: 'Poste ton premier coucher de soleil 😉', createdAt: now - 2 * H + 30000 },
      ],
      unread: 2,
      createdAt: now - 2 * H,
      updatedAt: now - 2 * H + 30000,
    },
  ]

  return { version: 1, users, following, posts, stories, snaps, notes, conversations }
}
