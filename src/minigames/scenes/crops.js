import * as THREE from 'three'
import { cyl, group, lathe, mesh, organic, put, rock, scatter, sd, surface, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains } from '../engine/fx'
import { V, clamp, dampV, fbm, noise, rng, smooth } from '../engine/util'
import { basket, farmer, yard } from './farm'
import { LEAVES, fanLeaf } from './grow'

/* FERME — récolte : six cultures, plants mûrs et pas mûrs, panier */

const both = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.65, ...o })

// Feuille ondulée réutilisée partout (longueur 1 vers +Y)
function blade(w = 0.3, wave = 0.05, bend = 0.5, n = 14) {
  const g = new THREE.PlaneGeometry(1, 1, 6, n)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2
    const v = p.getY(i) + 0.5
    const k = Math.sin(Math.PI * Math.min(1, v ** 0.7)) * w
    p.setXYZ(i, u * k, v * (1 - bend * 0.25 * v), Math.abs(u) * k * 0.4 - bend * v * v * 0.5 + Math.sin(v * 21 + u * 2) * wave * Math.abs(u))
  }
  g.computeVertexNormals()
  return g
}

/* ---------- Tomate ---------- */

const tomatoGeo = (() => {
  let g
  return () => (g ??= organic((x, y, z) => {
    const a = Math.atan2(z, x)
    const r = Math.hypot(x, z)
    return sd.ellipsoid(x, y, z, [0, 0, 0], [0.36, 0.31, 0.36]) - Math.cos(a * 5) * 0.016 * Math.min(1, r * 4) + Math.exp(-((r / 0.1) ** 2)) * 0.06 * (y > 0 ? 1 : 0.2)
  }, [-0.45, -0.42, -0.45], [0.45, 0.42, 0.45], 0.034, null).geometry)
})()
function tomato(ripe) {
  const skin = new THREE.MeshPhysicalMaterial({ color: ripe ? '#d3200f' : '#8fae3e', roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12 })
  const k = ripe ? 1 : 0.74
  const g = group(mesh(tomatoGeo(), skin, { scale: k }), cyl(0.024, 0.03, 0.24, M.matte('#5b7f33'), { at: [0, 0.33 * k, 0], rot: [0, 0, 0.2] }))
  const leaf = blade(0.12, 0, 0.9, 5)
  for (let i = 0; i < 5; i++) g.add(mesh(leaf, both({ color: '#4f7f2c' }), { at: [0, 0.25 * k, 0], rot: [1.75, 0, 0], scale: 0.26 }))
  g.children.slice(2).forEach((m, i) => { m.rotation.set(1.5, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = i * 1.2566 })
  return g
}

/* ---------- Salade, oignon, blé, chanvre ---------- */

function lettuce(ripe) {
  const n = ripe ? 46 : 12
  const m = scatter(blade(0.42, 0.075, 0.5), both({ roughness: 0.55 }), n, (i) => {
    const t = i / n
    return { color: ripe ? new THREE.Color('#d8eb95').lerp(new THREE.Color('#4c8a2b'), t ** 0.7) : ['#c3d98a', '#d5e4a4'][i % 2] }
  })
  const q = new THREE.Quaternion()
  const e = new THREE.Euler(0, 0, 0, 'YXZ')
  const mx = new THREE.Matrix4()
  for (let i = 0; i < n; i++) {
    const t = i / n
    e.set(0.12 + t * (ripe ? 1.18 : 0.7), i * 2.4, 0)
    const s = (ripe ? 0.42 + t * 0.42 : 0.26 + t * 0.14)
    m.setMatrixAt(i, mx.compose(V(Math.sin(i * 2.4) * t * 0.1, 0.02 + (1 - t) * 0.08, Math.cos(i * 2.4) * t * 0.1), q.setFromEuler(e), V(s * 1.05, s, s)))
  }
  return group(m, ripe && mesh(rock(3, 0.08, 3), M.matte('#d9ec9c'), { at: [0, 0.24, 0], scale: [0.24, 0.24, 0.24] }))
}
function onion(ripe) {
  const k = ripe ? 1 : 0.55
  const skin = new THREE.MeshPhysicalMaterial({ color: ripe ? '#c9772c' : '#f2efe0', roughness: 0.38, clearcoat: 0.5, normalMap: M.wood().normalMap, normalScale: new THREE.Vector2(0.25, 0.25) })
  const bulb = lathe([[0, -0.26], [0.1, -0.25], [0.3, -0.12], [0.35, 0.04], [0.28, 0.2], [0.12, 0.33], [0.07, 0.45], [0.05, 0.56]], skin, { soft: 40, seg: 40, scale: k })
  const g = group(bulb)
  const green = both({ color: ripe ? '#9aa24a' : '#6fa53c' })
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256 + 0.3
    const l = ripe ? 0.8 : 0.9
    g.add(tube([[0, 0.45 * k, 0], [Math.cos(a) * 0.1, 0.45 * k + l * 0.5, Math.sin(a) * 0.1], [Math.cos(a) * (ripe ? 0.55 : 0.3), 0.45 * k + l * (ripe ? 0.55 : 0.95), Math.sin(a) * (ripe ? 0.5 : 0.28)]], 0.03 * (0.6 + k * 0.4), green, { n: 14, seg: 7 }))
  }
  return g
}
function wheat(ripe, stems = 5) {
  const tint = ripe ? ['#e2b04a', '#d09a34', '#edc566'] : ['#8fb04c', '#7c9f3f', '#a4c161']
  const g = group()
  const grain = new THREE.SphereGeometry(1, 8, 6)
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 })
  const awn = new THREE.CylinderGeometry(0.0035, 0.006, 0.42, 4)
  const len = 18
  const ear = scatter(grain, mat, stems * len, () => ({ color: tint[0] }))
  const hair = scatter(awn, new THREE.MeshStandardMaterial({ roughness: 0.7 }), stems * len, () => ({ color: tint[2] }), { cast: false })
  for (let s = 0; s < stems; s++) {
    const a = s * 2.4
    const lean = s ? 0.14 : 0.03
    const h = 1.5 - (s % 3) * 0.12
    const tip = V(Math.cos(a) * lean * 1.9, h, Math.sin(a) * lean * 1.9)
    g.add(tube([[Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04], [Math.cos(a) * lean * 0.7, h * 0.6, Math.sin(a) * lean * 0.7], tip], 0.02, M.matte(tint[1]), { n: 10, seg: 6 }))
    for (let i = 0; i < len; i++) {
      const t = i / len
      const b = i * 2.6 + s
      const w = 0.062 * Math.sin(Math.PI * (0.18 + t * 0.78))
      const at = [tip.x * (1 + t * 0.2) + Math.cos(b) * w, tip.y + t * 0.58, tip.z * (1 + t * 0.2) + Math.sin(b) * w]
      put(ear, s * len + i, at, [Math.sin(b) * 0.35, 0, -Math.cos(b) * 0.35], [0.036, 0.068, 0.036])
      ear.setColorAt(s * len + i, new THREE.Color(tint[i % 3]))
      put(hair, s * len + i, [at[0] * 1.02 + Math.cos(b) * 0.06, at[1] + 0.24, at[2] + Math.sin(b) * 0.06], [Math.sin(b) * 0.3, 0, -Math.cos(b) * 0.3], 1)
    }
  }
  g.add(ear, hair)
  return g
}
function hemp(ripe) {
  const tone = ripe ? ['#9a7442', '#7d5a30', '#b38d55'] : ['#79a84a', '#8dbb5a', '#689640']
  const r = rng(9)
  const n = 60
  return group(
    scatter(rock(4, 0.12, 2), new THREE.MeshStandardMaterial({ roughness: 0.85 }), n, (i) => {
      const t = i / n
      const a = i * 2.4
      const w = 0.2 * Math.sin(Math.PI * (0.22 + t * 0.74))
      return { at: [Math.cos(a) * w, t * 0.86, Math.sin(a) * w], rot: [a, i, 0], scale: 0.085 - t * 0.03, color: tone[i % 3] }
    }),
    scatter(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.45 }), ripe ? 34 : 1, (i) => ({ at: [Math.cos(i * 1.9) * 0.24 * Math.sin(Math.PI * (0.2 + (i / 34) * 0.75)), (i / 34) * 0.8, Math.sin(i * 1.9) * 0.24], scale: 0.038 + r() * 0.012, color: ['#5e4526', '#7a5c36', '#8f8663'][i % 3] })),
    scatter(blade(0.1, 0, 0.6, 5), both({}), 14, (i) => ({ at: [0, 0.1 + i * 0.05, 0], rot: [0.9, i * 2.4, 0], scale: 0.34, color: ripe ? '#a99a4e' : LEAVES[i % 4] })),
  )
}
// Pied de pommes de terre déterré : tubercules, terre et fanes
const tuberGeo = (() => {
  let g
  return () => (g ??= organic((x, y, z) => sd.ellipsoid(x, y, z, [0, 0, 0], [0.3, 0.2, 0.22]) + (fbm(x * 4, y * 4, z * 4) - 0.45) * 0.09, [-0.42, -0.32, -0.34], [0.42, 0.32, 0.34], 0.034, null, {
    color: (x, y, z) => {
      const eye = fbm(x * 13, y * 13, z * 13) > 0.62 ? 0.62 : 1
      const c = (0.72 + fbm(x * 7 + 3, y * 7, z * 7) * 0.6) * eye
      return [c, c * 0.98, c * 0.94]
    },
  }).geometry)
})()
function potato(ripe) {
  const skin = new THREE.MeshStandardMaterial({ color: ripe ? '#c98d47' : '#94ab4f', roughness: 0.75, vertexColors: true })
  const spots = ripe ? [[-0.3, 0.1, 0.12, 1.05], [0.3, 0.12, 0.1, 1], [0.02, 0.2, -0.16, 0.95], [0.04, 0.02, 0.34, 0.85]] : [[-0.14, 0.06, 0.1, 0.5], [0.16, 0.05, 0.06, 0.45]]
  const g = group(group(...spots.map(([x, y, z, k], i) => mesh(tuberGeo(), skin, { at: [x, y, z], rot: [i * 0.7, i * 1.9, i * 0.4], scale: k }))))
  g.add(scatter(blade(0.26, 0.04, 0.8), both({}), ripe ? 9 : 7, (i) => ({ at: [0, 0.16, -0.08], rot: [ripe ? 0.75 + (i % 3) * 0.25 : 0.25 + (i % 3) * 0.2, i * 2.4, 0], scale: ripe ? 0.62 : 0.55, color: ripe ? ['#a9a24c', '#8b9440', '#c2ad58'][i % 3] : ['#5f9a38', '#72ab46'][i % 2] })))
  return g
}

// Où se tient le produit sur le plant (hauteur) et taille du plant décoratif
const CROPS = {
  tomate: { make: tomato, y: 1.05, k: 1, soil: ['#96714a', '#4b3320'] },
  salade: { make: lettuce, y: 0.1, k: 1.05, soil: ['#8a6844', '#442d1b'] },
  oignon: { make: onion, y: 0.2, k: 1, soil: ['#8a6844', '#442d1b'] },
  ble: { make: wheat, y: 0, k: 0.92, soil: ['#b1925c', '#6e5331'] },
  chanvre: { make: hemp, y: 0.95, k: 1, soil: ['#8a6844', '#442d1b'] },
  pomme_de_terre: { make: potato, y: 0.18, k: 1.05, soil: ['#7d5b3a', '#3b2616'] },
}

// Rangs de plants décoratifs, tous identiques entre eux (instances)
function rows(rig, crop, lanes) {
  const r = rng(15)
  const spots = lanes.flatMap((z, l) => Array.from({ length: 12 }, (_, i) => ({ x: -6.2 + i * 1.04 + (l % 2) * 0.5 + (r() - 0.5) * 0.2, z: z + (r() - 0.5) * 0.2, t: r() * 6.28, k: 0.88 + r() * 0.24 })))
  const n = spots.length
  const many = (geo, mat, per, fn, opt) => {
    const m = scatter(geo, mat, n * per, () => ({}), opt)
    const mx = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler(0, 0, 0, 'YXZ')
    const c = new THREE.Color()
    spots.forEach((s, i) => {
      for (let k = 0; k < per; k++) {
        const o = fn(k, s)
        m.setMatrixAt(i * per + k, mx.compose(V(s.x + o.at[0] * s.k, o.at[1] * s.k, s.z + o.at[2] * s.k), q.setFromEuler(e.set(...o.rot)), V().setScalar(o.s * s.k)))
        m.setColorAt(i * per + k, c.set(o.c))
      }
    })
    rig.add(m)
  }
  const stake = (h, w, c) => many(new THREE.CylinderGeometry(w, w * 1.2, h, 7), M.matte(c), 1, () => ({ at: [0, h / 2, 0], rot: [0, 0, 0], s: 1, c: '#ffffff' }))
  if (crop === 'tomate') {
    stake(1.9, 0.035, '#a3764a')
    many(fanLeaf(), both({}), 20, (k, s) => {
      const a = k * 2.4 + s.t
      return { at: [Math.sin(a) * 0.16, 0.3 + k * 0.082, Math.cos(a) * 0.16], rot: [1.25 - (k / 20) * 0.6, a, 0], s: 0.52 - (k / 20) * 0.16, c: ['#4d7f30', '#3f6d28', '#5d9239'][k % 3] }
    })
    many(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.7 }), 2, (k, s) => ({ at: [Math.sin(s.t + k * 3) * 0.26, 0.5 + k * 0.4, Math.cos(s.t + k * 3) * 0.2 - 0.2], rot: [0, 0, 0], s: 0.8, c: '#6d8f38' }))
  } else if (crop === 'salade') {
    many(blade(0.42, 0.07, 0.5), both({}), 12, (k, s) => ({ at: [0, 0.03, 0], rot: [0.55 + (k / 12) * 0.7, k * 2.4 + s.t, 0], s: 0.42 + (k / 12) * 0.14, c: ['#6fa53f', '#5a9133', '#86b853'][k % 3] }))
  } else if (crop === 'pomme_de_terre') {
    many(fanLeaf(), both({}), 22, (k, s) => {
      const a = k * 2.4 + s.t
      const t = k / 22
      return { at: [Math.sin(a) * (0.3 - t * 0.2), 0.12 + t * 0.42, Math.cos(a) * (0.3 - t * 0.2)], rot: [1.35 - t * 0.7, a, 0], s: 0.42 - t * 0.1, c: ['#4f8a30', '#3f7528', '#66a03e'][k % 3] }
    })
    many(rock(3, 0.1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 6, (k, s) => ({ at: [Math.sin(k * 1.4 + s.t) * (0.05 + (k % 3) * 0.05), 0.62 + (k % 2) * 0.05, Math.cos(k * 1.4 + s.t) * 0.1], rot: [0, k, 0], s: 0.026, c: k % 3 ? '#f6f1ff' : '#f3d25a' }))
  } else if (crop === 'oignon') {
    many(blade(0.055, 0, 0.8), both({}), 8, (k, s) => ({ at: [0, 0.05, 0], rot: [0.15 + (k % 4) * 0.16, k * 2.4 + s.t, 0], s: 0.95, c: ['#6a9c3c', '#588a30', '#84ad50'][k % 3] }))
  } else if (crop === 'ble') {
    many(new THREE.CylinderGeometry(0.011, 0.016, 1.5, 5), both({}), 9, (k, s) => ({ at: [Math.cos(k * 2.4 + s.t) * 0.055 * k, 0.72, Math.sin(k * 2.4 + s.t) * 0.045 * k], rot: [Math.sin(k + s.t) * 0.12, 0, Math.cos(k * 2 + s.t) * 0.12], s: 0.9, c: ['#c9a24a', '#b8923d', '#d6b45f'][k % 3] }))
    many(rock(2, 0.1, 2).scale(0.8, 3.4, 0.8), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 9, (k, s) => ({ at: [Math.cos(k * 2.4 + s.t) * 0.055 * k - Math.cos(k * 2 + s.t) * 0.09, 1.5, Math.sin(k * 2.4 + s.t) * 0.045 * k + Math.sin(k + s.t) * 0.09], rot: [0, k, 0], s: 0.055, c: ['#cfa245', '#b98d36'][k % 2] }))
    many(blade(0.06, 0, 1.1), both({}), 8, (k, s) => ({ at: [0, 0.2 + k * 0.08, 0], rot: [0.5, k * 2.4 + s.t, 0], s: 0.6, c: ['#b99c4c', '#a88a3c'][k % 2] }))
  } else {
    stake(1.7, 0.035, '#6d9440')
    many(fanLeaf(), both({}), 18, (k, s) => {
      const a = k * 2.094 + s.t + Math.floor(k / 3) * 0.6
      return { at: [Math.sin(a) * 0.14, 0.25 + Math.floor(k / 3) * 0.24, Math.cos(a) * 0.14], rot: [1.35 - Math.floor(k / 3) * 0.13, a, 0], s: 0.62 - Math.floor(k / 3) * 0.05, c: LEAVES[k % 4] }
    })
  }
}

const LANES = [-3.1, -0.55, 1.95]
const itemAt = (it) => [(it.x - 0.5) * [9.6, 8.4, 7.2][it.lane] + 0.45, LANES[it.lane]]

export function harvestScene(p, crop) {
  return (rig) => {
    const C = CROPS[crop] || CROPS.tomate
    rig.view([0, 4.9, 9.8], [0, 0.95, -0.35], 34)
    yard(rig, { look: [0, 0.5, 0], span: 7.5, straw: 80, horizon: 0.2, color: C.soil })
    // Buttes de terre
    const soil = M.soil(C.soil[0], C.soil[1], 4)
    for (const z of LANES) {
      rig.add(surface(90, 12, (u, v) => {
        const x = (u - 0.5) * 17
        const a = (v - 0.5) * 2
        return [x, 0.22 * Math.cos((a * Math.PI) / 2) ** 0.8 - 0.02 + (fbm(x * 1.6, a * 2, z) - 0.45) * 0.12 * (1 - Math.abs(a)), z + a * 0.72]
      }, soil))
    }
    const r = rng(21)
    rig.add(scatter(rock(5, 0.2, 2), M.matte('#7a5a3a'), 260, () => ({ at: [(r() - 0.5) * 15, 0.03, (r() - 0.55) * 9], rot: [r() * 6, r() * 6, 0], scale: 0.03 + r() * 0.07 })))
    rows(rig, crop, LANES.map((z) => z - 0.24))
    const items = p.list.map((it) => {
      const [x, z] = itemAt(it)
      const o = group(C.make(it.ripe))
      const s = C.k * (0.96 + (it.id % 5) * 0.03)
      o.children[0].rotation.y = it.id * 1.7
      if (crop === 'tomate' || crop === 'chanvre') {
        // Branche qui porte le fruit, vers le joueur
        const b = tube([[0, C.y - (crop === 'tomate' ? 0 : 0.95), -0.24], [0, C.y + (crop === 'tomate' ? 0.52 : -0.1), -0.12], [0, C.y + (crop === 'tomate' ? 0.4 : 0.05), 0.24]], 0.024, M.matte('#5b7f33'), { n: 16, seg: 6 })
        b.position.set(x, 0, z)
        b.visible = false
        rig.add(b)
        o.userData.branch = b
      }
      o.visible = false
      o.position.set(x, C.y, z + 0.3)
      rig.add(o)
      return { it, o, s, home: V(x, C.y, z + 0.3), state: 'wait', at: 0 }
    })
    // Panier et sa récolte
    const B = V(-5.0, 0.05, 2.6)
    const bk = basket(1.05, 0.95)
    bk.position.copy(B)
    bk.rotation.y = 0.5
    rig.add(bk)
    const arm = hold('pinch', group(), farmer({ at: 0.05, roll: 0.7, tilt: 0.35, scale: 0.95 }))
    arm.position.set(3, 3, 5)
    rig.add(arm)
    const dirt = grains(rig, rock(2, 0.3, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), 120)
    let stored = 0
    let grab = -9
    const T = V()
    const lift = { tomate: 0, salade: 0.25, oignon: 0.1, pomme_de_terre: 0.15, ble: 1.1, chanvre: 0.4 }[crop] ?? 0
    return {
      basket: () => rig.project(V(B.x, 0.55, B.z + 1)),
      point: (id) => rig.project(V(items[id].home.x, items[id].home.y + lift, items[id].home.z)),
      take(id, ripe) {
        const q = items[id]
        q.state = ripe ? 'fly' : 'drop'
        q.at = rig.time
        q.slot = ripe ? stored++ : 0
        grab = rig.time
        arm.position.copy(q.home).add(V(0, lift + 0.1, 0.1))
        rig.shake(0.14)
        for (let i = 0; i < 12; i++) dirt.emit({ at: [q.home.x, 0.3, q.home.z], vel: [(Math.random() - 0.5) * 2, 1.4 + Math.random() * 1.4, (Math.random() - 0.5) * 2], size: 0.03 + Math.random() * 0.03, color: i % 3 ? '#5a3f28' : '#7da24a', life: 0.8 })
      },
      update({ t, pointer }, dt) {
        for (const q of items) {
          const { it, o } = q
          if (q.state === 'wait' || q.state === 'on') {
            const age = t - it.at
            const left = it.at + it.life - t
            o.visible = age >= 0 && left > 0
            q.state = o.visible ? 'on' : 'wait'
            if (o.visible) {
              const pop = clamp(age / 260)
              const k = (0.3 + 0.7 * smooth(pop) + Math.sin(pop * Math.PI) * 0.16) * clamp(left / 220)
              o.scale.setScalar(Math.max(0.001, q.s * k))
              o.position.copy(q.home)
              o.rotation.z = (noise(rig.time * 1.4, it.id) - 0.5) * 0.14 + (left < 500 ? Math.sin(left / 28) * 0.05 : 0)
            }
          } else if (q.state === 'fly') {
            const k = clamp((rig.time - q.at) / 0.62)
            const a = q.slot * 2.4
            const d = 0.62 * Math.sqrt(((q.slot % 9) + 0.4) / 9)
            T.set(B.x + Math.cos(a) * d, 0.72 + Math.floor(q.slot / 9) * 0.24, B.z + Math.sin(a) * d)
            o.visible = true
            o.position.lerpVectors(q.home, T, smooth(k))
            o.position.y += Math.sin(k * Math.PI) * 1.7
            o.scale.setScalar(q.s * (1 - k * 0.34))
            o.rotation.set(k * (crop === 'ble' || crop === 'chanvre' ? 1.3 : 2.4), 0, k * (crop === 'ble' || crop === 'chanvre' ? 0.4 : 2))
          } else {
            const k = rig.time - q.at
            o.position.y = Math.max(0.12, q.home.y - 5 * k * k)
            o.rotation.z += dt * (k < 0.5 ? 5 : 0)
            o.scale.setScalar(Math.max(0.001, q.s * clamp((1.1 - k) * 3)))
            o.visible = k < 1.1
          }
          if (o.userData.branch) o.userData.branch.visible = q.state === 'on'
        }
        const since = rig.time - grab
        if (pointer) {
          const g = rig.ground(pointer.x, pointer.y, C.y + lift)
          T.copy(g).add(V(0.12, 0.3, 0.3))
          T.y = Math.max(0.4, T.y)
        } else T.set(4.4, 2.3, 4.4)
        if (since > 0.16) dampV(arm.position, T, 20, dt)
        arm.rotation.x = -0.05 - Math.sin(clamp(since / 0.3) * Math.PI) * 0.35
        dirt.step(dt)
      },
    }
  }
}
