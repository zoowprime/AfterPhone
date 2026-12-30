/* =========================================
   CHAUD DEVANT ! — TOUS LES OBJETS 3D
   Le livreur et son scooter, les voitures du bouchon, les obstacles,
   les clients et le front de mer art déco.
   ========================================= */

import * as THREE from 'three'
import { ball, box, merge, pick, rand, ring, soft, tube } from '../games/runner3d'

const HALF = Math.PI / 2
const DARK = '#2a2433'
const TYRE = '#1d1a24'
const GLASS = '#3d5568'

/* Tino et son scooter, tournés vers -z */
export function buildRider({ model }) {
  const root = new THREE.Group()
  const lean = new THREE.Group()
  root.add(lean)
  const add = (parent, x, y, z, parts, lights) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.add(model(parts, lights)())
    parent.add(g)
    return g
  }
  add(lean, 0, 0, 0, [
    soft(0.36, 0.3, 0.8, 0.12, '#f7f0dd', [0, 0.52, 0.3]),
    soft(0.32, 0.07, 0.7, 0.03, '#6b3b2a', [0, 0.71, 0.26]),
    soft(0.36, 0.08, 0.55, 0.03, '#1fa39a', [0, 0.32, -0.28]),
    soft(0.44, 0.62, 0.12, 0.05, '#1fa39a', [0, 0.62, -0.56, -0.22, 0, 0]),
    tube(0.035, 0.035, 0.75, DARK, [0, 0.85, -0.68, -0.22, 0, 0], 8),
    tube(0.028, 0.028, 0.74, DARK, [0, 1.12, -0.6, 0, 0, HALF], 8),
    ball(0.055, '#f7f0dd', [-0.42, 1.28, -0.62], [1.3, 1, 0.5]),
    ball(0.055, '#f7f0dd', [0.42, 1.28, -0.62], [1.3, 1, 0.5]),
    soft(0.22, 0.1, 0.4, 0.04, '#f7f0dd', [0, 0.46, -0.8]),
    // Caisse à pizzas
    box(0.34, 0.05, 0.42, DARK, [0, 0.8, 0.72]),
    soft(0.58, 0.52, 0.56, 0.05, '#e2402f', [0, 1.08, 0.74]),
    box(0.6, 0.07, 0.58, '#fff3d9', [0, 1.16, 0.74]),
    tube(0.15, 0.15, 0.02, '#ffd23f', [0, 1.04, 1.03, HALF, 0, 0], 18),
    ball(0.028, '#e2402f', [-0.05, 1.08, 1.045]),
    ball(0.028, '#e2402f', [0.06, 1.05, 1.045]),
    ball(0.028, '#e2402f', [-0.01, 0.98, 1.045]),
  ], [
    ball(0.07, '#fff6c9', [0, 0.98, -0.72], [1, 1, 0.6]),
    box(0.2, 0.05, 0.03, '#ff4b4b', [0, 0.6, 0.71]),
  ])
  const wheel = (z) =>
    add(lean, 0, 0.22, z, [
      ring(0.17, 0.065, TYRE, [0, 0, 0, 0, HALF, 0]),
      tube(0.11, 0.11, 0.08, '#d9d4cc', [0, 0, 0, 0, 0, HALF], 10),
      box(0.09, 0.2, 0.04, DARK),
    ])
  const wheels = [wheel(-0.82), wheel(0.52)]

  const rider = add(lean, 0, 0.76, 0.22, [
    soft(0.4, 0.52, 0.27, 0.1, '#7a3fa0', [0, 0.27, -0.03, -0.12, 0, 0]),
    soft(0.33, 0.44, 0.05, 0.02, '#fff7ea', [0, 0.24, -0.19, -0.12, 0, 0]),
    box(0.42, 0.05, 0.3, '#fff7ea', [0, 0.1, 0]),
    ...[-1, 1].flatMap((s) => [
      tube(0.07, 0.06, 0.56, '#7a3fa0', [s * 0.27, 0.36, -0.29, 1.08, 0, s * 0.14], 8),
      ball(0.07, '#a86a45', [s * 0.33, 0.27, -0.57]),
      tube(0.085, 0.07, 0.46, '#33405f', [s * 0.14, 0, -0.22, 1.42, 0, 0], 8),
      tube(0.07, 0.06, 0.4, '#33405f', [s * 0.15, -0.2, -0.45, 0.1, 0, 0], 8),
      soft(0.13, 0.1, 0.27, 0.04, '#ffd23f', [s * 0.15, -0.38, -0.5]),
    ]),
  ])
  const head = add(rider, 0, 0.7, -0.05, [
    ball(0.17, '#a86a45', [0, 0.02, -0.03]),
    ball(0.2, '#ffd23f', [0, 0.09, 0.015], [1, 0.95, 1.05]),
    box(0.3, 0.035, 0.14, '#e9b51e', [0, 0.1, -0.19, 0.15, 0, 0]),
    ball(0.07, '#3f9b4b', [-0.05, 0.31, 0.02], [1.5, 0.3, 0.8]),
    ball(0.06, '#56b65f', [0.07, 0.31, 0.02], [1.4, 0.3, 0.8]),
    box(0.17, 0.04, 0.04, '#3a2319', [0, -0.035, -0.19]),
    ball(0.02, DARK, [-0.06, 0.045, -0.195]),
    ball(0.02, DARK, [0.06, 0.045, -0.195]),
  ])
  return { root, lean, rider, head, wheels }
}

const wheelsOf = (w, front, back, r = 0.33) =>
  [front, back].flatMap((z) => [-1, 1].flatMap((s) => [
    tube(r, r, 0.22, TYRE, [s * (w / 2 - 0.08), r, z, 0, 0, HALF], 14),
    tube(r * 0.55, r * 0.55, 0.24, '#cfcad2', [s * (w / 2 - 0.08), r, z, 0, 0, HALF], 10),
  ]))
const lampsOf = (w, y, front, back) => [-1, 1].flatMap((s) => [
  box(0.3, 0.13, 0.05, '#ff5340', [s * (w / 2 - 0.24), y, back]),
  box(0.3, 0.13, 0.05, '#fff3c4', [s * (w / 2 - 0.24), y, front]),
])

export function buildKit({ model }) {
  // Les voitures montrent leurs feux arrière (vers +z)
  const sedan = (tint) => Object.assign(model([
    soft(1.85, 0.55, 4.1, 0.16, tint, [0, 0.58, 0]),
    soft(1.55, 0.56, 2, 0.18, tint, [0, 1.05, 0.18]),
    box(1.4, 0.36, 2.04, GLASS, [0, 1.08, 0.18]),
    box(1.59, 0.34, 1.5, GLASS, [0, 1.08, 0.18]),
    box(1.7, 0.12, 0.12, '#dcd8d2', [0, 0.42, 2.03]),
    box(0.5, 0.16, 0.04, '#fff7ea', [0, 0.6, 2.06]),
    ...wheelsOf(1.85, -1.28, 1.28),
  ], lampsOf(1.85, 0.7, -2.05, 2.05)), { half: 2.05, top: 1.35 })

  const cabrio = (tint) => Object.assign(model([
    soft(1.85, 0.5, 4.2, 0.16, tint, [0, 0.55, 0]),
    box(1.35, 0.14, 1.6, '#f4e4cf', [0, 0.78, 0.35]),
    soft(1.25, 0.4, 0.2, 0.06, '#f4e4cf', [0, 0.95, 1.05, 0.15, 0, 0]),
    soft(1.25, 0.4, 0.2, 0.06, '#f4e4cf', [0, 0.95, 0.15, 0.15, 0, 0]),
    box(1.45, 0.42, 0.05, GLASS, [0, 0.98, -0.62, 0.45, 0, 0]),
    // Flotteur ananas à l'arrière : on part à la plage
    ball(0.33, '#ffb830', [0.25, 1.18, 0.75], [1, 1.25, 1]),
    ...[0, 1, 2, 3].map((i) => box(0.09, 0.4, 0.03, '#3f9b4b', [0.25 + Math.cos(i * 1.6) * 0.09, 1.72, 0.75 + Math.sin(i * 1.6) * 0.09, Math.sin(i * 1.6) * 0.4, 0, -Math.cos(i * 1.6) * 0.4])),
    ...wheelsOf(1.85, -1.32, 1.32),
  ], lampsOf(1.85, 0.66, -2.1, 2.1)), { half: 2.1, top: 1.3 })

  const van = (tint) => Object.assign(model([
    soft(2, 1.75, 4.4, 0.14, tint, [0, 1.28, 0]),
    box(2.02, 0.28, 4.3, '#fff3d9', [0, 0.95, 0]),
    box(1.5, 0.55, 0.05, GLASS, [0, 1.65, 2.2]),
    box(0.04, 1.3, 0.05, DARK, [0, 1.25, 2.21]),
    box(1.7, 0.6, 0.05, GLASS, [0, 1.6, -2.2]),
    // Planches de surf sur le toit
    soft(0.5, 0.09, 2.9, 0.04, '#ff6f91', [-0.42, 2.27, 0]),
    soft(0.5, 0.09, 2.6, 0.04, '#38c6bd', [0.38, 2.27, 0.2]),
    box(1.7, 0.06, 0.08, DARK, [0, 2.19, -0.9]),
    box(1.7, 0.06, 0.08, DARK, [0, 2.19, 0.9]),
    ...wheelsOf(2, -1.4, 1.4, 0.36),
  ], lampsOf(2, 0.68, -2.21, 2.21)), { half: 2.2, top: 2.25 })

  // Camion de glaces, avec un cornet géant
  const truck = Object.assign(model([
    soft(2.1, 1.9, 4.9, 0.12, '#fff0e2', [0, 1.4, 0]),
    box(2.12, 0.35, 4.8, '#ff8fb1', [0, 0.72, 0]),
    ...[0, 1, 2, 3, 4, 5].map((i) => box(0.35, 0.14, 0.5, i % 2 ? '#ffffff' : '#38c6bd', [-0.88 + i * 0.35, 2.05, 2.6, 0.35, 0, 0])),
    box(1.6, 0.6, 0.05, GLASS, [0, 1.6, 2.45]),
    tube(0.34, 0.05, 0.9, '#dd9f58', [0, 2.75, 0.5], 12),
    ball(0.42, '#ff8fb1', [0, 3.32, 0.5]),
    ball(0.33, '#fff3d9', [0, 3.75, 0.5]),
    ball(0.1, '#d3263f', [0, 4.1, 0.5]),
    ...wheelsOf(2.1, -1.6, 1.6, 0.38),
  ], lampsOf(2.1, 0.55, -2.47, 2.47)), { half: 2.45, top: 2.4 })

  const surfer = (x, skin, shorts) => [
    tube(0.09, 0.08, 0.75, skin, [x - 0.1, 0.38, 0], 8),
    tube(0.09, 0.08, 0.75, skin, [x + 0.1, 0.38, 0], 8),
    soft(0.42, 0.34, 0.27, 0.07, shorts, [x, 0.84, 0]),
    soft(0.42, 0.45, 0.25, 0.08, skin, [x, 1.2, 0]),
    ball(0.16, skin, [x, 1.95, 0.3]),
    ball(0.17, '#4b2b20', [x, 2.02, 0.34], [1, 0.8, 1]),
    tube(0.055, 0.05, 0.55, skin, [x - 0.2, 1.5, 0, 0, 0, 0.12], 7),
    tube(0.055, 0.05, 0.55, skin, [x + 0.2, 1.5, 0, 0, 0, -0.12], 7),
  ]
  const stripes = Array.from({ length: 9 }, (_, i) =>
    box(0.86, 0.34, 0.09, i % 2 ? '#fff7ea' : '#ff6a2b', [-3.44 + i * 0.86, 0.62, 0]))

  return {
    cars: [
      sedan('#ff7f6b'), sedan('#4fc3b8'), sedan('#f6c945'), sedan('#9d7be0'),
      cabrio('#ff5d8f'), cabrio('#58a6e8'), van('#7fc8a9'), van('#f08a4b'), truck,
    ],
    // À sauter : barrière de chantier sur toute la largeur
    barrier: model([
      ...stripes,
      ...[-3.4, -1.15, 1.15, 3.4].map((x) => box(0.12, 0.8, 0.5, DARK, [x, 0.4, 0])),
    ], [-3.4, -1.15, 1.15, 3.4].map((x) => ball(0.1, '#ffd23f', [x, 0.92, 0]))),
    // À passer en se baissant : deux surfeurs traversent avec une planche géante
    board: model([
      ...surfer(-4, '#8d5a3b', '#38c6bd'),
      ...surfer(4, '#d79a72', '#ffd23f'),
      soft(9.2, 0.15, 0.85, 0.07, '#fff3d9', [0, 1.72, 0]),
      box(8.8, 0.17, 0.12, '#ff5d8f', [0, 1.72, 0.2]),
      box(8.8, 0.17, 0.12, '#38c6bd', [0, 1.72, -0.2]),
      soft(0.08, 0.35, 0.4, 0.03, DARK, [3.2, 1.55, 0]),
    ]),
    // Tremplin : une planche sur des caisses de fruits
    ramp: model([
      box(1.9, 0.1, 3, '#d8975a', [0, 0.52, 0, 0.33, 0, 0]),
      ...[-0.6, 0, 0.6].map((x) => box(0.5, 0.75, 0.6, '#a96b3d', [x, 0.38, -1])),
      ...[-0.6, 0, 0.6].map((x) => ball(0.17, '#ff9d2e', [x, 0.8, -1.35])),
    ], [0, 1, 2].map((i) => box(0.9, 0.03, 0.18, '#ffd23f', [0, 0.36 + i * 0.27, 0.68 - i * 0.78, 0.33, 0, 0]))),
    bill: model([
      soft(0.62, 0.34, 0.05, 0.02, '#4fbf73'),
      tube(0.1, 0.1, 0.07, '#eafbe9', [0, 0, 0, HALF, 0, 0], 14),
      box(0.54, 0.025, 0.06, '#eafbe9', [0, 0.12, 0]),
      box(0.54, 0.025, 0.06, '#eafbe9', [0, -0.12, 0]),
    ]),
    // Client affamé, au bord du trottoir
    client: (shirt, skin) => model([
      tube(0.09, 0.08, 0.7, '#3c4a6b', [-0.11, 0.35, 0], 8),
      tube(0.09, 0.08, 0.7, '#3c4a6b', [0.11, 0.35, 0], 8),
      soft(0.46, 0.62, 0.3, 0.1, shirt, [0, 1, 0]),
      ball(0.19, skin, [0, 1.5, 0]),
      ball(0.2, '#2d1d1c', [0, 1.57, -0.05], [1, 0.85, 1]),
      tube(0.055, 0.05, 0.6, skin, [-0.32, 1.45, 0, 0, 0, 0.45], 7),
      tube(0.055, 0.05, 0.6, skin, [0.32, 1.45, 0, 0, 0, -0.45], 7),
    ]),
    pizza: model([
      soft(0.62, 0.1, 0.62, 0.03, '#fff3d9'),
      box(0.4, 0.02, 0.4, '#e2402f', [0, 0.055, 0]),
    ]),
  }
}

/* ---------- Front de mer ---------- */

const FRONTS = ['#ffd3c4', '#bfe8df', '#fff0c9', '#f9bcd0', '#cfd8f5', '#ffe0ae']
const TRIMS = ['#ff7f6b', '#2ea89f', '#f2a33a', '#d9548a', '#6f7fd0']
const NEONS = ['#ff4fa3', '#37e6e0', '#ffcf3d', '#a57bff']

// Un hôtel : façade ronde, bandeaux, grande enseigne verticale
function hotel(solids, windows, neons, z, width) {
  const x = 11.6
  const floors = Math.floor(rand(3, 6))
  const h = floors * 2.3 + 1.6
  const wall = pick(FRONTS)
  const trim = pick(TRIMS)
  const neon = pick(NEONS)
  const front = x - 3.5
  solids.push(
    soft(7, h, width, 0.5, wall, [x, h / 2, z]),
    box(0.5, h + 1.8, 1.2, trim, [front - 0.1, (h + 1.8) / 2, z]),
    box(1.6, 0.18, width * 0.8, trim, [front - 0.7, 2.7, z]),
  )
  neons.push(box(0.1, h * 0.62, 0.16, neon, [front - 0.4, h * 0.62, z + 0.35]), box(0.1, h * 0.62, 0.16, neon, [front - 0.4, h * 0.62, z - 0.35]))
  neons.push(box(0.08, 0.1, width * 0.8, neon, [front - 1.52, 2.7, z]))
  for (let f = 0; f < floors; f += 1) {
    const y = 1.7 + f * 2.3
    if (f) solids.push(box(0.55, 0.12, width * 0.9, trim, [front - 0.12, y + 1.05, z]))
    for (const s of [-1, 1]) {
      windows.push(box(0.1, 1.15, width * 0.27, pick(['#ffffff', '#ffe9c4', '#dff3ff']), [front - 0.02, y, z + s * width * 0.26]))
    }
  }
}

const palm = (x, z, lean) => {
  const parts = []
  for (let i = 0; i < 6; i += 1) parts.push(tube(0.13, 0.17, 1.15, i % 2 ? '#b88a63' : '#a97b57', [x + lean * i * i * 0.05, 0.55 + i * 1.08, z, 0, 0, -lean * i * 0.1], 7))
  const tx = x + lean * 1.8
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2
    const c = i % 2 ? '#3f9b5f' : '#58b56b'
    parts.push(
      box(1.4, 0.05, 0.42, c, [tx + Math.cos(a) * 0.65, 6.75, z + Math.sin(a) * 0.65, 0, -a, 0.12]),
      box(1.3, 0.05, 0.32, c, [tx + Math.cos(a) * 1.75, 6.42, z + Math.sin(a) * 1.75, 0, -a, -0.62]),
    )
  }
  parts.push(ball(0.16, '#7b4f33', [tx + 0.15, 6.55, z + 0.1]), ball(0.16, '#7b4f33', [tx - 0.15, 6.5, z - 0.1]))
  return parts
}

export const CHUNK = 48

/* Un tronçon de boulevard : hôtels à droite, plage et mer à gauche */
export function buildChunk({ solid }, glass, neonMat) {
  const solids = []
  const windows = []
  const neons = []
  solids.push(
    box(8.6, 0.1, CHUNK, '#6d6478', [0, -0.05, 0]),
    box(3.6, 0.22, CHUNK, '#f1d9c5', [6.1, 0.03, 0]),
    box(2.8, 0.22, CHUNK, '#f6e2cd', [-5.7, 0.03, 0]),
    box(0.16, 0.26, CHUNK, '#fff7ea', [4.38, 0.03, 0]),
    box(0.16, 0.26, CHUNK, '#fff7ea', [-4.38, 0.03, 0]),
    box(13, 0.1, CHUNK, '#f8dfa8', [-13.4, -0.08, 0, 0, 0, 0.03]),
  )
  for (let z = -CHUNK / 2 + 2; z < CHUNK / 2; z += 6) {
    for (const x of [-1.25, 1.25]) solids.push(box(0.13, 0.02, 2.6, '#fff3d9', [x, 0.01, z]))
  }
  for (let z = -CHUNK / 2; z < CHUNK / 2; z += 3) solids.push(box(3.5, 0.02, 0.06, '#dcb9a6', [6.1, 0.145, z]))
  const widths = [11, 13, 11, 12].sort(() => Math.random() - 0.5)
  let z = -CHUNK / 2
  widths.forEach((w) => {
    hotel(solids, windows, neons, z + w / 2, w - 0.8)
    z += w
  })
  for (let i = 0; i < 4; i += 1) {
    const at = -CHUNK / 2 + 6 + i * 12
    solids.push(...palm(-6.2, at + rand(-1, 1), rand(-0.6, 0.3)))
    // Lampadaire boule
    solids.push(tube(0.05, 0.08, 3.4, '#2ea89f', [4.8, 1.7, at + 5], 7))
    neons.push(ball(0.22, '#fff0c0', [4.8, 3.5, at + 5]))
    // Parasol et serviette
    const px = rand(-16, -9)
    const tint = pick(TRIMS)
    solids.push(
      tube(0.04, 0.04, 2, '#fff7ea', [px, 0.9, at], 6),
      tube(0.05, 1.3, 0.5, tint, [px, 2, at], 10),
      box(0.8, 0.05, 1.7, pick(FRONTS), [px + 1.5, 0.05, at]),
    )
  }
  if (Math.random() < 0.6) {
    // Cabine de sauveteur
    const at = rand(-15, 15)
    const tint = pick(TRIMS)
    solids.push(
      ...[-0.8, 0.8].flatMap((a) => [-0.8, 0.8].map((b) => tube(0.09, 0.09, 1.7, '#fff7ea', [-12 + a, 0.8, at + b], 6))),
      box(2.6, 0.15, 2.6, '#fff7ea', [-12, 1.65, at]),
      box(1.8, 1.4, 1.8, tint, [-12, 2.4, at]),
      box(2.5, 0.16, 2.5, '#fff7ea', [-12, 3.2, at, 0, 0, 0.12]),
    )
  }
  const group = new THREE.Group()
  const body = new THREE.Mesh(merge(solids), solid)
  body.receiveShadow = true
  group.add(body, new THREE.Mesh(merge(windows), glass), new THREE.Mesh(merge(neons), neonMat))
  return group
}
