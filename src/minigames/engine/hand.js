import * as THREE from 'three'
import { group, lathe, organic, sd } from './geo'
import { cloth, nitrile } from './materials'
import { once } from './textures'

/* =========================================
   MAINS GANTÉES
   Squelette (paume, 5 doigts à 3 phalanges) habillé d'une peau lisse.
   Repère : poignet à l'origine, doigts vers +Y, dos de la main vers +Z,
   pouce vers -X (main droite). Unité : 10 cm.
   ========================================= */

const D = Math.PI / 180
// Doigt : [base], écartement, longueurs, rayon
const FINGERS = [
  { base: [-0.32, 0.98, 0], fan: 6, len: [0.44, 0.27, 0.21], r: 0.105 },
  { base: [-0.1, 1.03, 0.02], fan: 1, len: [0.5, 0.31, 0.22], r: 0.11 },
  { base: [0.12, 0.98, 0.01], fan: -4, len: [0.46, 0.29, 0.22], r: 0.103 },
  { base: [0.32, 0.88, -0.02], fan: -10, len: [0.35, 0.21, 0.19], r: 0.09 },
]
// curl : flexion des 3 phalanges de chaque doigt ; thumb : directions des 3 segments du pouce
export const POSES = {
  // Main qui serre un manche (axe X, dans la paume)
  grip: { curl: [[72, 88, 50], [76, 90, 52], [78, 90, 52], [80, 88, 50]], thumb: [[-0.55, 0.62, -0.6], [0.1, 0.7, -0.75], [0.75, 0.45, -0.45]] },
  // Tenue « stylo » : scalpel, pince, baguette
  pen: { curl: [[52, 38, 22], [60, 46, 30], [76, 72, 40], [82, 80, 46]], thumb: [[-0.35, 0.62, -0.7], [0.12, 0.86, -0.55], [0.3, 0.86, -0.4]] },
  // Pince pouce-index, objet délicat
  pinch: { curl: [[50, 52, 26], [54, 56, 30], [62, 60, 34], [66, 60, 34]], thumb: [[-0.35, 0.5, -0.78], [0.15, 0.82, -0.6], [0.32, 0.85, -0.42]] },
  // Main ouverte qui entoure un récipient
  cup: { curl: [[26, 42, 26], [28, 44, 26], [30, 44, 26], [34, 42, 26]], thumb: [[-0.6, 0.35, -0.72], [-0.2, 0.55, -0.82], [0.25, 0.6, -0.75]] },
  // Paume à plat, doigts souples
  flat: { curl: [[8, 14, 8], [6, 12, 8], [8, 14, 8], [12, 16, 10]], thumb: [[-0.72, 0.62, -0.32], [-0.35, 0.9, -0.22], [-0.15, 0.96, -0.2]] },
  // Index tendu (appuyer, tenir un outil le long du doigt)
  point: { curl: [[14, 18, 10], [66, 84, 46], [72, 86, 48], [76, 84, 46]], thumb: [[-0.45, 0.6, -0.66], [0.05, 0.82, -0.6], [0.5, 0.72, -0.5]] },
}

function skeleton(pose) {
  const bones = []
  FINGERS.forEach((f, i) => {
    let p = f.base
    let a = 0
    const fan = f.fan * D * (1 - Math.min(1, pose.curl[i][0] / 90) * 0.75)
    f.len.forEach((l, k) => {
      a += pose.curl[i][k] * D
      const q = [p[0] - Math.sin(fan) * Math.cos(a) * l, p[1] + Math.cos(fan) * Math.cos(a) * l, p[2] - Math.sin(a) * l]
      bones.push({ a: p, b: q, ra: f.r * (1 - k * 0.09), rb: f.r * (1 - (k + 1) * 0.09), i, k })
      p = q
    })
  })
  let p = [-0.24, 0.22, -0.06]
  ;[[0.44, 0.17], [0.34, 0.128], [0.27, 0.112]].forEach(([l, r], k) => {
    const d = pose.thumb[k]
    const n = Math.hypot(...d)
    const q = [p[0] + (d[0] / n) * l, p[1] + (d[1] / n) * l, p[2] + (d[2] / n) * l]
    bones.push({ a: p, b: q, ra: r, rb: r * (k === 0 ? 0.8 : 0.9), i: 4, k })
    p = q
  })
  return bones
}

const geometry = (name) =>
  once(`hand|${name}`, () => {
    const bones = skeleton(POSES[name])
    const f = (x, y, z) => {
      let d = sd.rbox(x, y, z, [0, 0.58, 0], [0.42, 0.5, 0.155], 0.15)
      d = sd.smin(d, sd.ellipsoid(x, y, z, [-0.24, 0.42, -0.13], [0.22, 0.38, 0.17]), 0.14)
      d = sd.smin(d, sd.ellipsoid(x, y, z, [0.26, 0.36, -0.1], [0.17, 0.36, 0.15]), 0.14)
      d = sd.smin(d, sd.bone(x, y * 1, z * 1.15, [0, -0.5, 0], [0, 0.2, 0], 0.3, 0.31), 0.22)
      // Chaque doigt fond dans la paume, mais reste séparé de ses voisins
      const fing = [9, 9, 9, 9, 9]
      for (const b of bones) fing[b.i] = sd.smin(fing[b.i], sd.bone(x, y, z, b.a, b.b, b.ra, b.rb), 0.045)
      let all = 9
      for (let i = 0; i < 4; i++) all = sd.smin(all, fing[i], 0.02)
      d = sd.smin(d, all, 0.1)
      d = sd.smin(d, fing[4], 0.07)
      // Tendons du dos, plis du gant au poignet
      if (z > 0.05 && y > 0.25 && y < 1.1) d -= Math.max(0, Math.cos(x * 28.5 + 2.6)) * 0.012 * Math.min(1, (y - 0.25) * 2)
      if (y < 0.32) d += Math.sin(y * 34 + Math.sin(x * 7 + z * 9) * 1.4) * 0.011 * Math.min(1, (0.32 - y) * 4)
      return d
    }
    return organic(f, [-0.95, -0.52, -1.05], [0.62, 2.15, 0.42], 0.031, null, { uv: 1.3 }).geometry.clone()
  })

const sleeveGeo = () =>
  once('sleeve', () => {
    const p = []
    for (let i = 0; i <= 44; i++) {
      const y = -0.3 - i * 0.2
      const fold = Math.sin(i * 1.7) * 0.018 + Math.sin(i * 0.9 + 1) * 0.022
      p.push([0.39 + i * 0.0095 + fold, y])
    }
    p.unshift([0.33, -0.33], [0.4, -0.27])
    return lathe(p, null, { seg: 36 }).geometry
  })

// sleeve : couleurs de manche, ou null pour un bras court ; left : main gauche
export function hand(pose, { glove = nitrile(), sleeve = ['#d9e6ea', '#a9bcc4'], left = false } = {}) {
  let geo = geometry(pose)
  if (left) {
    geo = once(`hand|${pose}|left`, () => {
      const g = geo.clone()
      g.scale(-1, 1, 1)
      const ix = g.index.array
      for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]
      return g
    })
  }
  const h = new THREE.Mesh(geo, glove)
  const cuff = lathe([[0.31, -0.5], [0.335, -0.46], [0.345, -0.2], [0.335, -0.16], [0.318, -0.17]], glove, { seg: 36 })
  const parts = [h, cuff]
  if (sleeve) parts.push(new THREE.Mesh(sleeveGeo(), cloth(sleeve[0], sleeve[1], 64, 5)))
  for (const m of parts) m.castShadow = m.receiveShadow = true
  const g = group(...parts)
  // Le contenu tenu suit la main ; l'ensemble se place par le bout de l'outil
  g.userData.hand = true
  return g
}

/* ---------- Tenir un outil ----------
   Repère de l'outil : pointe à l'origine, manche vers +Y. at = distance entre la
   pointe et les doigts ; roll = orientation de l'avant-bras autour du manche. */
function gripOf(pose) {
  if (pose === 'grip') return { p: [0, 0.86, -0.27], d: [-1, 0, 0] }
  const b = skeleton(POSES[pose])
  const i = b[2].b
  const t = b[14].b
  const p = [(i[0] + t[0]) / 2, (i[1] + t[1]) / 2, (i[2] + t[2]) / 2]
  const w = [-0.34 - p[0], 0.86 - p[1], 0.14 - p[2]]
  const n = Math.hypot(...w)
  return { p, d: w.map((v) => v / n) }
}
export function hold(pose, tool, { at = 1, roll = 0, flip = false, scale = 1, tilt = 0, ...o } = {}) {
  const h = hand(pose, o)
  const g = gripOf(pose)
  if (o.left) {
    g.p[0] *= -1
    g.d[0] *= -1
  }
  const d = new THREE.Vector3(...g.d).multiplyScalar(flip ? -1 : 1)
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll)
  if (tilt) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt))
  q.multiply(new THREE.Quaternion().setFromUnitVectors(d, new THREE.Vector3(0, 1, 0)))
  h.quaternion.copy(q)
  h.scale.setScalar(scale)
  h.position.set(0, at, 0).sub(new THREE.Vector3(...g.p).multiplyScalar(scale).applyQuaternion(q))
  const all = group(tool, h)
  all.userData.arm = h
  return all
}
// Milieu du bout du pouce et de l'index, dans le repère de la main
export const pinchPoint = (pose) => gripOf(pose).p
