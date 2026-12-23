import * as THREE from 'three'
import { box, cyl, extrude, group, lathe, mesh, rock, scatter, surface } from './geo'
import * as M from './materials'
import { drawn } from './textures'
import { V, fbm, rng } from './util'

/* Accessoires et décors partagés entre les scènes */

/* ---------- Repères lumineux posés dans la scène ---------- */

export function ringPool(rig, n, y = 0, width = 0.02) {
  const list = Array.from({ length: n }, () => {
    const m = mesh(new THREE.RingGeometry(1 - width, 1, 96), M.glow('#ffffff', 1.4, { side: THREE.DoubleSide, depthTest: false }), { rot: [-Math.PI / 2, 0, 0], at: [0, y, 0], cast: false, receive: false })
    m.visible = false
    m.renderOrder = 8
    rig.add(m)
    return m
  })
  return (items) =>
    list.forEach((m, i) => {
      const o = items[i]
      m.visible = !!o && o.alpha > 0.01
      if (!m.visible) return
      if (o.at) m.position.set(...o.at)
      m.scale.setScalar(o.r)
      m.material.color.set(o.color).multiplyScalar(o.power ?? 1.6)
      m.material.opacity = o.alpha
    })
}

/* ---------- Verrerie et flacons ---------- */

export function labelTexture(title, sub, color = '#1d6f8f') {
  return drawn(256, 160, (c, w, h) => {
    c.fillStyle = '#f7f5ee'
    c.fillRect(0, 0, w, h)
    c.fillStyle = color
    c.fillRect(0, 0, w, 34)
    c.fillStyle = '#fff'
    c.font = '700 18px Inter, Arial'
    c.fillText('AFTER STORY PHARMA', 12, 23)
    c.fillStyle = '#1b2226'
    c.font = '800 30px Inter, Arial'
    c.fillText(title.slice(0, 14), 12, 76)
    c.font = '500 16px Inter, Arial'
    c.fillText(sub, 12, 102)
    for (let i = 0; i < 46; i++) if ((i * 7919) % 5 > 1) c.fillRect(12 + i * 4, 116, 2 + (i % 3 === 0 ? 1 : 0), 32)
  })
}
// Étiquette enroulée sur un cylindre
export function wrap(r, h, y, texture, span = 2.4, turn = 0) {
  const m = mesh(new THREE.CylinderGeometry(r, r, h, 32, 1, true, -span / 2 + turn, span), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }), { at: [0, y, 0], cast: false })
  return m
}
export function bottle({ r = 0.5, h = 1.4, glass = M.glass('#8a4208', 0.72, 0.95), cap = '#14181b', label, fill } = {}) {
  const g = group(
    lathe([[0, 0], [r * 0.92, 0], [r, 0.06], [r, h * 0.62], [r * 0.86, h * 0.74], [r * 0.38, h * 0.84], [r * 0.36, h * 0.97], [r * 0.42, h]], glass, { cast: true }),
    cap && cyl(r * 0.46, r * 0.46, h * 0.16, M.plastic(cap), { at: [0, h * 1.02, 0] }),
    label && wrap(r * 1.008, h * 0.36, h * 0.34, label),
    fill && cyl(r * 0.92, r * 0.92, h * 0.45, M.liquid(fill, 0.9), { at: [0, h * 0.25, 0], cast: false }),
  )
  return g
}
// Récipient en verre à paroi épaisse et bec verseur
export function beaker(r, h, { mat = M.glass(), lip = 0.06, wall = 0.045 } = {}) {
  const m = lathe([[0, 0.02], [r - 0.1, 0.02], [r - 0.02, 0.05], [r, 0.12], [r, h - 0.06], [r + lip, h], [r + lip * 0.5, h + 0.015], [r - wall, h - 0.05], [r - wall, 0.14], [r - 0.12, 0.09], [0, 0.09]], mat, { cast: false })
  m.renderOrder = 4
  return m
}
// Graduations sérigraphiées
export function graduations(r, h, y, { marks = 20, major = 4, from = 0, to = 100, color = '#ffffff', turn = 0 } = {}) {
  const t = drawn(256, 1024, (c, w, H) => {
    c.clearRect(0, 0, w, H)
    c.fillStyle = color
    c.font = '600 44px Arial'
    c.textAlign = 'right'
    for (let i = 1; i < marks; i++) {
      const yy = H - (H * i) / marks
      const big = i % major === 0
      c.fillRect(w - (big ? 110 : 60), yy - 3, big ? 110 : 60, 6)
      if (big) c.fillText(String(Math.round(from + ((to - from) * i) / marks)), w - 122, yy + 15)
    }
  })
  const m = mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true, turn, 1.1), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.8, depthWrite: false }), { at: [0, y, 0], cast: false, receive: false })
  m.renderOrder = 6
  return m
}

/* ---------- Mortier et pilon ---------- */

export function mortar(material, { r = 1 } = {}) {
  const spout = extrude([[-0.16, 0, 0.05], [0, 0.22, 0.12], [0.16, 0, 0.05]], 0.09, material, { bevel: 0.03, at: [r * 1.03, 1.13, 0], rot: [-Math.PI / 2, 0, -Math.PI / 2] })
  return group(
    lathe([[0, 0], [r * 0.62, 0], [r * 0.64, 0.06], [r * 0.56, 0.14], [r * 0.66, 0.26], [r * 0.9, 0.56], [r * 1.02, 0.95], [r * 1.09, 1.1], [r * 1.08, 1.17], [r * 1.0, 1.18], [r * 0.93, 1.1], [r * 0.86, 0.86], [r * 0.68, 0.55], [r * 0.4, 0.37], [0, 0.31]], material, { soft: 90 }),
    spout,
  )
}
export const pestle = (material) =>
  lathe([[0, 0], [0.13, 0.015], [0.235, 0.09], [0.265, 0.21], [0.22, 0.34], [0.14, 0.5], [0.12, 0.9], [0.13, 1.5], [0.165, 1.86], [0.165, 2.0], [0.1, 2.08], [0, 2.1]], material, { soft: 70, seg: 40 })

// Tas de poudre dans un bol : hauteur et rayon réglables
export function powderBed(r, material, bump = 0.05, seed = 1) {
  return surface(40, 40, (u, v) => {
    const a = u * Math.PI * 2
    const d = v * r
    return [Math.cos(a) * d, (1 - v * v) * 0.13 + (fbm(Math.cos(a) * d * 5 + seed, Math.sin(a) * d * 5, seed) - 0.45) * bump * 3 * (1 - v * 0.5), -Math.sin(a) * d]
  }, material, {})
}

/* ---------- Décors flous ---------- */

const lights = (s, color = '#ffffff', power = 2.4, at = [-4, 9, 8]) => {
  const l = new THREE.DirectionalLight(color, power)
  l.position.set(...at)
  s.add(l)
}

export function labSet(s, { wall = '#8fa4ab', shelf = '#dfe6e8', z = -9 } = {}) {
  s.background = new THREE.Color(wall).multiplyScalar(0.35)
  lights(s, '#eaf6ff', 2)
  s.add(box(60, 90, 0.4, M.matte(wall), { at: [0, 5, z - 2] }))
  const r = rng(5)
  const tones = ['#7a3a08', '#2f6f9c', '#d8e6ea', '#3f8f6b', '#b8472e', '#e8d9a8', '#5a4a8c']
  for (let k = 0; k < 4; k++) {
    const y = -0.6 + k * 2.7
    s.add(box(34, 0.18, 2.2, M.matte(shelf), { at: [0, y, z] }))
    for (let x = -14; x < 14; x += 0.85 + r() * 0.8) {
      const h = 0.9 + r() * 1.1
      const w = 0.22 + r() * 0.26
      const c = tones[Math.floor(r() * tones.length)]
      if (r() < 0.7) s.add(cyl(w, w, h, M.plastic(c, 0.2), { at: [x, y + 0.1 + h / 2, z + r() - 0.3] }), cyl(w * 0.5, w * 0.5, 0.3, M.plastic('#f2f4f5'), { at: [x, y + 0.2 + h, z] }))
      else s.add(box(w * 2.6, h, 0.9, M.matte(c), { at: [x, y + 0.1 + h / 2, z] }))
    }
  }
  for (const x of [-7.5, 0.5, 8.5]) s.add(mesh(new THREE.PlaneGeometry(5.5, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4.6, 4.8) }), { at: [x, 9.2, z + 1.4] }))
}

export function shopSet(s, { z = -9 } = {}) {
  s.background = new THREE.Color('#0d0b09')
  lights(s, '#ffcf98', 2.2, [-3, 8, 7])
  s.add(box(60, 90, 0.4, M.matte('#3b342c'), { at: [0, 5, z - 1] }))
  const r = rng(9)
  // Panneau perforé et outils accrochés
  s.add(box(26, 9, 0.2, M.wood('#8d6b45', '#5b4028', 3, 1), { at: [0, 4.4, z - 0.6] }))
  for (let x = -11.5; x < 12; x += 1.5 + r() * 0.6) {
    const y = 3 + r() * 3.4
    const h = 1.4 + r() * 1.4
    s.add(box(0.28 + r() * 0.2, h, 0.2, M.steel(), { at: [x, y, z - 0.3], rot: [0, 0, (r() - 0.5) * 0.3] }), box(0.45, h * 0.6, 0.35, M.plastic(['#b4261c', '#d98a16', '#1c4f8c', '#20242a'][Math.floor(r() * 4)]), { at: [x, y + h * 0.75, z - 0.25] }))
  }
  for (let x = -12; x < 12; x += 3.1) s.add(box(2.6, 1.5, 1.4, M.plastic(['#992a1d', '#2f3a44', '#4c5a2f'][Math.floor(r() * 3)]), { at: [x, -0.3, z + 0.6] }))
  s.add(mesh(new THREE.SphereGeometry(0.55, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.4, 3.4) }), { at: [-5.5, 8, z + 2] }))
  s.add(mesh(new THREE.SphereGeometry(0.4, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2) }), { at: [6.5, 8.6, z + 1] }))
}

export function clandestinSet(s, { z = -8 } = {}) {
  s.background = new THREE.Color('#0a1216')
  lights(s, '#c9f3ff', 1.5, [2, 9, 7])
  s.add(box(40, 24, 0.4, M.brick(5, 3), { at: [0, 5, z - 2] }))
  const r = rng(14)
  s.add(box(26, 0.2, 2.4, M.steel(), { at: [0, 1.2, z] }), box(26, 0.2, 2.4, M.steel(), { at: [0, 4.4, z] }))
  for (let x = -12; x < 12; x += 1.4 + r()) {
    for (const y of [1.3, 4.5]) {
      const h = 0.9 + r() * 1.5
      const c = ['#1f5f9c', '#e6e8ea', '#b5bdc2', '#c9a02a', '#394349'][Math.floor(r() * 5)]
      s.add(r() < 0.6 ? cyl(0.4 + r() * 0.25, 0.45 + r() * 0.25, h, M.plastic(c), { at: [x, y + h / 2, z] }) : box(1, h, 1, M.matte(c), { at: [x, y + h / 2, z] }))
    }
  }
  for (const x of [-6, 4]) s.add(mesh(new THREE.PlaneGeometry(6, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 6.4, 7) }), { at: [x, 8, z + 1] }))
}

// Ciel de fin d'après-midi, collines, grange, haie
export function farmSet(s, { barn = -9, horizon = 0 } = {}) {
  const sky = drawn(16, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#5f94c4')
    g.addColorStop(0.45, '#b9cdd2')
    g.addColorStop(0.62, '#ffe1a6')
    g.addColorStop(1, '#f6c582')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
  sky.userData.own = false
  s.background = sky
  lights(s, '#ffd9a0', 3.6, [-9, 8, 5])
  const hill = (z, y, c, k) =>
    s.add(surface(60, 8, (u, v) => {
      const x = (u - 0.5) * 120
      return [x, horizon + y + (v < 0.5 ? fbm(u * 6 * k, 3 * k, 1) * 7 * (1 - v * 2) : 0) - v * 6, z + v * 6]
    }, M.matte(c)))
  hill(-46, 0.5, '#8fa48f', 1)
  hill(-36, -1.4, '#7c9350', 1.7)
  s.add(mesh(new THREE.PlaneGeometry(160, 60), M.matte('#87914a'), { rot: [-Math.PI / 2, 0, 0], at: [0, horizon - 1.6, -20] }))
  const r = rng(3)
  for (let i = 0; i < 26; i++) {
    const x = -34 + i * 2.8 + r()
    const k = 1.2 + r() * 1.7
    s.add(mesh(rock(i, 0.25, 2), M.matte(['#4f6a2a', '#66803a', '#3f5a26'][i % 3]), { at: [x, horizon - 1 + k * 0.7, -30 + r() * 5], scale: [k * 1.2, k, k] }))
  }
  if (barn !== null) {
    s.add(box(9, 6, 6, M.wood('#a5422f', '#6b2316', 1, 3), { at: [barn, horizon + 1.4, -20] }))
    s.add(extrude([[-5.2, 0], [0, 3.6], [5.2, 0]], 6.8, M.matte('#5b4c46'), { at: [barn, horizon + 4.3, -20], bevel: 0 }))
    s.add(box(3, 3.6, 0.3, M.matte('#f1e5cf'), { at: [barn, horizon + 0.2, -16.9] }))
    s.add(cyl(1.7, 1.7, 9, M.steel('#c2c8c6', 0.5), { at: [barn + 8, horizon + 2.9, -23] }), mesh(new THREE.SphereGeometry(1.7, 20, 10), M.steel('#c2c8c6', 0.5), { at: [barn + 8, horizon + 7.4, -23] }))
  }
  for (let x = -30; x < 30; x += 2.6) s.add(box(0.3, 2.2, 0.3, M.wood(), { at: [x, horizon - 0.6, -13] }))
  for (const y of [-0.1, 0.5]) s.add(box(60, 0.28, 0.12, M.wood('#b98a55', '#6d4524', 12, 0.3), { at: [0, horizon + y - 0.2, -13] }))
}
// Sol de terre et brins de paille
export function farmGround(rig, { y = 0, size = 26, straw = 260, color = ['#a5825a', '#5b4128'] } = {}) {
  rig.add(mesh(new THREE.PlaneGeometry(size * 1.6, size), M.soil(color[0], color[1], 7), { rot: [-Math.PI / 2, 0, 0], at: [0, y, -size * 0.18], cast: false }))
  const r = rng(77)
  rig.add(scatter(new THREE.CylinderGeometry(0.012, 0.016, 0.55, 5), M.matte('#d9b766'), straw, () => ({ at: [(r() - 0.5) * size, y + 0.015, (r() - 0.6) * size * 0.6], rot: [Math.PI / 2 + (r() - 0.5) * 0.15, 0, r() * 6], color: ['#e8cb80', '#cfa652', '#b98f45'][Math.floor(r() * 3)] })))
}
export const up = V(0, 1, 0)
