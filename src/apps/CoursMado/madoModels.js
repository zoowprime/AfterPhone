/* =========================================
   COURS, MADO ! — TOUS LES OBJETS 3D
   Mado, les pontons, la mangrove, les obstacles, la trombe d'eau.
   ========================================= */

import * as THREE from 'three'
import { ball, box, merge, ring, soft, tube } from '../games/runner3d'

const COAT = '#12908e'
const COAT_DARK = '#0b6b6e'
const BOOT = '#ff7a2f'
const SKIN = '#c98d63'
const HAIR = '#e9e6ee'
const WOOD = '#8a6248'
const WOOD_DARK = '#5d4032'
const ROPE = '#d9bd8b'

/* Mado regarde vers -z. Bras et jambes tournent autour de l'épaule et de la hanche. */
export function buildMado({ model }) {
  const root = new THREE.Group()
  const body = new THREE.Group()
  const part = (x, y, z, parts, lights) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.add(model(parts, lights)())
    body.add(g)
    return g
  }
  const torso = part(0, 0.62, 0, [
    tube(0.22, 0.42, 0.62, COAT, [0, 0.26, 0], 14),
    tube(0.43, 0.43, 0.05, COAT_DARK, [0, -0.04, 0], 14),
    ball(0.24, COAT, [0, 0.55, 0], [1.1, 0.7, 1]),
    ring(0.17, 0.06, '#f4d58a', [0, 0.68, 0, Math.PI / 2, 0, 0]),
    // Sac à lanterne sur le dos
    soft(0.34, 0.36, 0.18, 0.05, '#7a4b2c', [0, 0.3, 0.32]),
    box(0.05, 0.5, 0.03, '#5c3620', [-0.14, 0.36, -0.25, 0.25, 0, 0]),
    box(0.05, 0.5, 0.03, '#5c3620', [0.14, 0.36, -0.25, 0.25, 0, 0]),
    tube(0.016, 0.024, 1.3, '#d9a441', [0.2, 0.75, 0.36, 0.18, 0, -0.22], 6),
  ])
  const head = part(0, 1.42, 0, [
    ball(0.23, SKIN, [0, 0.1, 0], [1, 1.02, 0.96]),
    ball(0.245, HAIR, [0, 0.16, 0.045], [1.02, 0.95, 0.95]),
    ball(0.13, HAIR, [0, 0.42, 0.1]),
    ring(0.075, 0.022, BOOT, [0, 0.34, 0.08, Math.PI / 2 - 0.3, 0, 0]),
    ball(0.045, '#b87650', [0, 0.07, -0.23]),
    ring(0.07, 0.014, '#2b2230', [-0.09, 0.13, -0.215]),
    ring(0.07, 0.014, '#2b2230', [0.09, 0.13, -0.215]),
    ball(0.024, '#2b2230', [-0.09, 0.13, -0.212]),
    ball(0.024, '#2b2230', [0.09, 0.13, -0.212]),
    box(0.1, 0.02, 0.02, '#8d3b38', [0, -0.015, -0.222]),
  ])
  const arm = (side) =>
    part(side * 0.27, 1.16, 0, [
      tube(0.075, 0.09, 0.36, COAT, [side * 0.03, -0.16, 0], 10),
      tube(0.1, 0.1, 0.05, COAT_DARK, [side * 0.03, -0.33, 0], 10),
      ball(0.075, SKIN, [side * 0.03, -0.41, 0]),
    ])
  const leg = (side) =>
    part(side * 0.13, 0.58, 0, [
      tube(0.075, 0.07, 0.3, '#3b4668', [0, -0.12, 0], 10),
      tube(0.105, 0.095, 0.28, BOOT, [0, -0.38, 0], 12),
      soft(0.17, 0.12, 0.3, 0.05, BOOT, [0, -0.51, -0.05]),
    ])
  const arms = [arm(-1), arm(1)]
  const legs = [leg(-1), leg(1)]

  // Lanterne à éclairs : elle s'allume quand on ramasse les bocaux
  const lampMat = new THREE.MeshBasicMaterial({ color: '#24545c' })
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), lampMat)
  lamp.position.set(0, 1.0, 0.45)
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 20, 14),
    new THREE.MeshBasicMaterial({ color: '#4fe3f5', transparent: true, opacity: 0, depthWrite: false }),
  )
  halo.position.y = 0.85
  body.add(lamp)
  root.add(body, halo)
  return { root, body, torso, head, arms, legs, lampMat, halo }
}

export function buildKit(stage) {
  const { model } = stage
  const stripes = (w, h, d, y) =>
    Array.from({ length: 6 }, (_, i) =>
      box(w / 6 - 0.002, h, d, i % 2 ? '#fff3df' : BOOT, [-w / 2 + (w / 6) * (i + 0.5), y, 0]))

  const crate = (x, y, tint, ry = 0) => [
    soft(0.92, 0.72, 0.8, 0.04, tint, [x, y, 0, 0, ry, 0]),
    box(0.96, 0.08, 0.84, WOOD_DARK, [x, y - 0.24, 0, 0, ry, 0]),
    box(0.96, 0.08, 0.84, WOOD_DARK, [x, y + 0.24, 0, 0, ry, 0]),
  ]

  return {
    // À sauter : un tronc échoué, avec un pélican qui s'en moque
    log: model([
      tube(0.27, 0.32, 4.7, '#7b5a45', [0, 0.29, 0, 0, 0, Math.PI / 2]),
      tube(0.2, 0.2, 0.03, '#e0bd90', [-2.36, 0.29, 0, 0, 0, Math.PI / 2]),
      tube(0.2, 0.2, 0.03, '#e0bd90', [2.36, 0.29, 0, 0, 0, Math.PI / 2]),
      tube(0.05, 0.09, 0.5, '#7b5a45', [0.7, 0.42, -0.3, -1.1, 0, 0.2], 7),
      ball(0.16, '#5f9d58', [-0.9, 0.52, 0], [1.6, 0.4, 1]),
      ball(0.18, '#f5efe4', [1.75, 0.76, 0], [0.9, 1, 1.4]),
      tube(0.05, 0.06, 0.32, '#f5efe4', [1.75, 0.98, -0.16, 0.25, 0, 0], 8),
      ball(0.1, '#f5efe4', [1.75, 1.15, -0.2]),
      tube(0.015, 0.05, 0.38, '#f2a541', [1.75, 1.05, -0.42, 1.15, 0, 0], 8),
    ]),
    // À passer en se baissant : barrière de tempête, bien rayée
    beam: model([
      tube(0.1, 0.13, 2.6, WOOD_DARK, [-2.35, 1.2, 0], 8),
      tube(0.1, 0.13, 2.6, WOOD_DARK, [2.35, 1.2, 0], 8),
      ...stripes(4.6, 0.62, 0.16, 1.52),
      box(4.9, 0.12, 0.22, WOOD_DARK, [0, 2.32, 0]),
      ...[-1.6, -0.6, 0.5, 1.5].map((x, i) => tube(0.012, 0.012, 0.5, ROPE, [x, 2.05, 0, 0, 0, i % 2 ? 0.1 : -0.1], 5)),
    ]),
    // À contourner : casiers de pêche empilés
    crates: model([
      ...crate(0, 0.37, '#3f8f8a'),
      ...crate(0.04, 1.12, '#d9694a', 0.2),
      ball(0.17, '#ffd166', [0.42, 1.55, 0.1]),
      ring(0.24, 0.07, '#fff3df', [-0.2, 0.5, 0.46]),
    ]),
    // Là où la foudre va tomber : un paratonnerre de fortune
    rod: model([
      tube(0.3, 0.42, 0.14, '#39424f', [0, 0.08, 0], 10),
      tube(0.03, 0.04, 1.7, '#c9ced6', [0, 0.95, 0], 6),
    ], [ball(0.1, '#fff27a', [0, 1.84, 0])]),
    jar: model([
      tube(0.13, 0.13, 0.06, '#c7873f', [0, 0.2, 0], 12),
      tube(0.13, 0.13, 0.03, '#c7873f', [0, -0.18, 0], 12),
    ], [
      tube(0.12, 0.12, 0.34, '#59dff0', [0, 0, 0], 12),
      box(0.045, 0.18, 0.26, '#ffffff', [0.03, 0.05, 0, 0, 0, -0.4]),
      box(0.045, 0.18, 0.26, '#ffffff', [-0.03, -0.06, 0, 0, 0, -0.4]),
    ]),
    // Panneau de virage : flèche lumineuse au bout du ponton
    sign: (way) => model([
      tube(0.08, 0.1, 2.3, WOOD_DARK, [-0.9, 1.15, 0], 8),
      tube(0.08, 0.1, 2.3, WOOD_DARK, [0.9, 1.15, 0], 8),
      soft(2.7, 0.95, 0.12, 0.04, '#24454d', [0, 1.75, 0]),
    ], [
      box(1.5, 0.15, 0.06, '#ffd166', [0, 1.75, 0.08]),
      ...(way !== 'left' ? [box(0.55, 0.15, 0.06, '#ffd166', [0.62, 1.91, 0.08, 0, 0, -0.75]), box(0.55, 0.15, 0.06, '#ffd166', [0.62, 1.59, 0.08, 0, 0, 0.75])] : []),
      ...(way !== 'right' ? [box(0.55, 0.15, 0.06, '#ffd166', [-0.62, 1.91, 0.08, 0, 0, 0.75]), box(0.55, 0.15, 0.06, '#ffd166', [-0.62, 1.59, 0.08, 0, 0, -0.75])] : []),
    ]),
    // Cabane de pêcheur sur pilotis
    shack: model([
      ...[[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]].map(([x, z]) => tube(0.12, 0.14, 2.2, WOOD_DARK, [x, 0.3, z], 7)),
      box(3.8, 0.16, 3.2, WOOD, [0, 1.35, 0]),
      box(3, 1.9, 2.4, '#d98c6a', [0, 2.35, 0]),
      box(3.02, 0.18, 2.42, '#fff0d8', [0, 1.55, 0]),
      box(3.8, 0.12, 1.9, '#3a5560', [0, 3.65, 0.78, 0.5, 0, 0]),
      box(3.8, 0.12, 1.9, '#466672', [0, 3.65, -0.78, -0.5, 0, 0]),
    ], [box(0.7, 0.7, 2.44, '#ffd98a', [0.7, 2.45, 0]), box(3.04, 0.7, 0.8, '#ffd98a', [0, 2.45, 0])]),
  }
}

/* Mangrove : racines en arceaux et feuillage en boules (dessinée en une fois) */
export const treeGeometry = () =>
  merge([
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2
      return tube(0.05, 0.08, 2, '#6d5146', [Math.cos(a) * 0.62, 0.55, Math.sin(a) * 0.62, -Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62], 6)
    }),
    tube(0.14, 0.2, 2, '#6d5146', [0, 2.1, 0, 0.08, 0, 0.1], 7),
    ball(1.25, '#2f7a5b', [0.1, 3.5, 0], [1.25, 0.72, 1.2]),
    ball(0.95, '#4b9a62', [-0.9, 3.95, 0.3], [1.1, 0.7, 1]),
    ball(0.85, '#256a56', [1, 3.15, -0.5], [1.1, 0.75, 1]),
    ball(0.7, '#7db765', [0.35, 4.3, -0.2], [1.2, 0.6, 1.1]),
  ])

export const reedGeometry = () =>
  merge([0, 1, 2, 3, 4, 5].map((i) =>
    tube(0.012, 0.035, 1.2 + (i % 3) * 0.35, i % 2 ? '#a3a854' : '#7f9a52',
      [Math.cos(i * 2.1) * 0.3, 0.6, Math.sin(i * 1.7) * 0.3, Math.sin(i) * 0.18, 0, Math.cos(i * 2) * 0.2], 4)))

/* Trombe d'eau qui poursuit Mado : anneaux qui tournent, de plus en plus larges */
export function buildTwister(stage) {
  const root = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({ color: '#66758a', roughness: 1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, flatShading: true })
  const rings = Array.from({ length: 13 }, (_, i) => {
    const r = 0.7 + i * i * 0.085
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.22, r, 1.7, 11, 1, true), mat)
    mesh.position.y = i * 1.45
    root.add(mesh)
    return mesh
  })
  const foam = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.55, 7, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#dbe8ea', flatShading: true }))
  root.add(foam)
  root.visible = false
  stage.scene.add(root)
  return {
    root,
    update(time) {
      rings.forEach((m, i) => {
        m.rotation.y = time * (7 - i * 0.35)
        m.position.x = Math.sin(time * 2.2 + i * 0.5) * i * 0.11
        m.position.z = Math.cos(time * 1.7 + i * 0.45) * i * 0.11
      })
      foam.rotation.y = -time * 5
      foam.scale.setScalar(1 + Math.sin(time * 9) * 0.08)
    },
  }
}
