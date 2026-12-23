import * as THREE from 'three'
import { box, cyl, extrude, group, lathe, lin, mesh, organic, put, rock, scatter, sd, surface, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains, smoke } from '../engine/fx'
import { drawn } from '../engine/textures'
import { V, clamp, damp, dampV, fbm, lerp, noise, rng, smooth } from '../engine/util'
import { labSet } from '../engine/props'
import { basket, farmer, yard } from './farm'

/* FERME — élevage : œufs, traite, tonte, découpe */

const skin = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o })
const eye = (at, r = 0.05) => group(mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#1a0f08', roughness: 0.08, clearcoat: 1 }), { at }), mesh(new THREE.SphereGeometry(r * 0.25, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), { at: [at[0] - r * 0.3, at[1] + r * 0.45, at[2] + r * 0.75], cast: false }))

/* ---------- Œufs : pondoir à trois étages ---------- */

const ROW_Y = [3.95, 2.3, 0.65]
const eggGeo = () => new THREE.LatheGeometry(Array.from({ length: 26 }, (_, i) => {
  const a = -Math.PI / 2 + (i / 25) * Math.PI
  return new THREE.Vector2(Math.max(0, Math.cos(a) * 0.2 * (1 - Math.sin(a) * 0.13)), Math.sin(a) * 0.27)
}), 32)

function henGeometry(tone) {
  const f = (x, y, z) => {
    let d = sd.ellipsoid(x, y, z, [0.06, 0.38, 0], [0.56, 0.38, 0.4])
    d = sd.smin(d, sd.bone(x, y, z, [-0.34, 0.5, 0], [-0.5, 0.95, 0], 0.24, 0.155), 0.2)
    d = sd.smin(d, sd.ellipsoid(x, y, z, [-0.53, 1.0, 0], [0.17, 0.155, 0.14]), 0.08)
    d = sd.smin(d, sd.bone(x, y, z, [0.4, 0.55, 0], [0.76, 0.95, 0], 0.2, 0.07), 0.2)
    d = sd.smin(d, sd.ellipsoid(x, y, z, [0.12, 0.42, 0.34], [0.36, 0.2, 0.1]), 0.05)
    // Plumes : écailles imbriquées
    return d + Math.sin(x * 26 + Math.sin(y * 19 + z * 6) * 1.8) * Math.cos(y * 21 + x * 5) * 0.012
  }
  const [a, b, c] = tone.map(lin)
  return organic(f, [-0.85, -0.12, -0.55], [0.98, 1.3, 0.6], 0.042, null, {
    color: (x, y, z) => {
      const n = fbm(x * 9, y * 9, z * 9)
      const k = clamp(n * 1.3 - 0.2 + (x > 0.45 ? 0.55 : 0) + (y > 0.75 && x < -0.3 ? -0.3 : 0))
      const s = Math.sin(x * 26 + Math.sin(y * 19 + z * 6) * 1.8) * 0.12
      return a.map((v, i) => clamp((v + (b[i] - v) * k) * (0.92 + s) + c[i] * 0.02))
    },
  }).geometry
}
function hen(geo) {
  const red = new THREE.MeshPhysicalMaterial({ color: '#c81e16', roughness: 0.5, clearcoat: 0.4 })
  const horn = M.plastic('#d9962e', 0.4)
  return group(
    mesh(geo, skin({ roughness: 0.8 })),
    ...[0, 1, 2, 3].map((i) => mesh(new THREE.SphereGeometry(0.06, 12, 8), red, { at: [-0.63 + i * 0.065, 1.16 + Math.sin((i / 3) * Math.PI) * 0.045, 0], scale: [0.8, 1.35, 0.4] })),
    ...[-0.05, 0.05].map((z) => mesh(new THREE.SphereGeometry(0.05, 12, 8), red, { at: [-0.63, 0.86, z], scale: [0.8, 1.5, 0.5] })),
    mesh(new THREE.ConeGeometry(0.055, 0.17, 12), horn, { at: [-0.75, 0.97, 0], rot: [0, 0, Math.PI / 2 + 0.2] }),
    eye([-0.6, 1.03, 0.115], 0.028),
  )
}

export function eggsScene(p) {
  return (rig) => {
    rig.view([0.75, 3.7, 11.2], [0.7, 2.5, 0], 33)
    yard(rig, { look: [0, 2.4, 0], span: 6, ground: false })
    const wall = M.wood('#a87446', '#5c3a1c', 2.4, 1.4)
    rig.add(box(10.6, 6.4, 0.2, wall, { at: [-0.5, 2.9, -1.2] }), box(0.24, 6.4, 2.4, M.wood(), { at: [-5.1, 2.9, 0] }), box(0.24, 6.4, 2.4, M.wood(), { at: [3.85, 2.9, 0] }), box(9.4, 0.2, 2.8, M.wood(), { at: [-0.6, 5.85, 0.1] }))
    rig.add(mesh(new THREE.PlaneGeometry(26, 12), M.soil('#a5825a', '#5b4128', 6), { rot: [-Math.PI / 2, 0, 0], at: [0, -0.35, 3] }))
    const r = rng(20)
    for (const y of ROW_Y) {
      rig.add(box(8.8, 0.14, 2.2, M.wood('#b98a55', '#68441f', 3, 0.6), { at: [-0.6, y - 0.22, 0] }), box(8.8, 0.36, 0.12, M.wood('#c39761', '#74501f', 3, 0.3), { at: [-0.6, y - 0.08, 1.1] }))
      rig.add(surface(70, 12, (u, v) => [-0.6 + (u - 0.5) * 8.7, y - 0.12 + fbm(u * 26, v * 5, y) * 0.26 + Math.abs(v - 0.5) * 0.12, (v - 0.5) * 2], M.matte('#b48b3c')))
      rig.add(scatter(new THREE.CylinderGeometry(0.011, 0.013, 0.72, 5), new THREE.MeshStandardMaterial({ roughness: 0.75 }), 620, () => ({ at: [-0.6 + (r() - 0.5) * 8.6, y - 0.02 + r() * 0.17, (r() - 0.42) * 1.9], rot: [Math.PI / 2 + (r() - 0.5) * 0.7, 0, r() * 6.28], scale: 0.7 + r() * 0.6, color: ['#ecd084', '#d6ae55', '#c0953f', '#f5dea0'][Math.floor(r() * 4)] })))
    }
    const henG = [henGeometry(['#b8602a', '#4e210e', '#ffffff']), henGeometry(['#f4eee2', '#b9ae9b', '#ffffff'])]
    const g = eggGeo()
    const items = p.list.map((it) => {
      const o = it.ripe ? group(mesh(g, new THREE.MeshPhysicalMaterial({ color: ['#eacba3', '#f3e4cd', '#d9ad80', '#faf3e6'][it.id % 4], roughness: 0.5, clearcoat: 0.25 }), { rot: [1.2, 0, 0.5 + it.id] })) : hen(henG[it.id % 3 ? 0 : 1])
      const home = V(-4.2 + it.x * 7.2, ROW_Y[it.lane] + (it.ripe ? 0.22 : 0), 0.35)
      o.position.copy(home)
      o.visible = false
      if (!it.ripe && it.id % 2) o.rotation.y = Math.PI * 0.12
      rig.add(o)
      return { it, o, home, state: 'wait', at: 0, k: 1.25 }
    })
    const B = V(5.15, -0.2, 2.2)
    const bk = basket(1.05, 0.95)
    bk.position.copy(B)
    rig.add(bk, scatter(new THREE.CylinderGeometry(0.011, 0.013, 0.7, 5), M.matte('#e0bd68'), 90, () => ({ at: [B.x + (r() - 0.5) * 1.1, B.y + 0.5 + r() * 0.12, B.z + (r() - 0.5) * 1.1], rot: [Math.PI / 2, 0, r() * 6] })))
    const arm = hold('pinch', group(), farmer({ at: 0.05, roll: 0.75, tilt: 0.55, scale: 0.95 }))
    rig.add(arm)
    const feathers = grains(rig, new THREE.SphereGeometry(1, 8, 5), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 70, { gravity: 1.7, bounce: 0 })
    let stored = 0
    let grab = -9
    const T = V()
    return {
      basket: () => rig.project(V(B.x, 0.35, B.z + 1)),
      point: (id) => rig.project(items[id].home.clone().add(V(0, items[id].it.ripe ? 0 : 0.5, 0.2))),
      take(id, ripe) {
        const q = items[id]
        q.state = ripe ? 'fly' : 'scare'
        q.at = rig.time
        q.slot = ripe ? stored++ : 0
        grab = rig.time
        arm.position.copy(q.home).add(V(0, 0.15, 0.25))
        if (!ripe) {
          rig.shake(0.5)
          for (let i = 0; i < 26; i++) feathers.emit({ at: [q.home.x, q.home.y + 0.6, 0.5], vel: [(Math.random() - 0.5) * 3, 1 + Math.random() * 2, Math.random() * 1.6], size: 0.1, shape: [0.35, 0.06, 1], color: id % 3 ? '#b8602a' : '#f4eee2', life: 1.7, drag: 1.6, floor: -0.3 })
        }
      },
      update({ t, pointer }, dt) {
        for (const q of items) {
          const { it, o } = q
          if (q.state === 'wait' || q.state === 'on') {
            const age = t - it.at
            const left = it.at + it.life - t
            o.visible = age >= 0 && left > 0
            q.state = o.visible ? 'on' : 'wait'
            if (!o.visible) continue
            const pop = clamp(age / 240)
            const s = (0.35 + 0.65 * smooth(pop) + Math.sin(pop * Math.PI) * 0.14) * clamp(left / 220)
            o.scale.setScalar(Math.max(0.001, s * q.k))
            if (!it.ripe) {
              // La poule respire et tourne la tête
              o.scale.y *= 1 + Math.sin(rig.time * 5 + it.id) * 0.02
              o.rotation.z = (noise(rig.time * 1.6, it.id) - 0.5) * 0.12
            }
          } else if (q.state === 'fly') {
            const k = clamp((rig.time - q.at) / 0.6)
            const a = q.slot * 2.4
            const d = 0.66 * Math.sqrt(((q.slot % 9) + 0.4) / 9)
            T.set(B.x + Math.cos(a) * d, B.y + 0.78 + Math.floor(q.slot / 9) * 0.24, B.z + Math.sin(a) * d)
            o.position.lerpVectors(q.home, T, smooth(k))
            o.position.y += Math.sin(k * Math.PI) * 1.2
            o.position.z += Math.sin(k * Math.PI) * 1.3
            o.scale.setScalar(q.k * (1 - k * 0.1))
            o.rotation.set(k * 5, a, 0)
          } else {
            const k = rig.time - q.at
            o.position.y = q.home.y + Math.abs(Math.sin(k * 17)) * 0.3 * clamp(1.1 - k)
            o.rotation.z = Math.sin(k * 40) * 0.16 * clamp(1 - k)
            o.scale.setScalar(Math.max(0.001, q.k * clamp((1.1 - k) * 4)))
            o.visible = k < 1.1
          }
        }
        if (pointer) T.copy(rig.onPlane(pointer.x, pointer.y, new THREE.Plane(V(0, 0, 1), -0.9))).add(V(0.18, 0.05, 0.25))
        else T.set(5, 2.4, 4)
        if (rig.time - grab > 0.15) dampV(arm.position, T, 20, dt)
        feathers.step(dt)
      },
    }
  }
}

/* ---------- Traite ---------- */

export function milkScene() {
  return (rig) => {
    rig.view([-0.2, 3.35, 9.4], [-0.35, 2.15, 0], 33)
    yard(rig, { look: [0, 1.6, 0], span: 6, straw: 520 })
    const f = (x, y, z) => {
      // Tonneau du corps, bassin, poitrail, encolure et tête à gauche
      let d = sd.ellipsoid(x, y, z, [0.1, 3.75, -0.4], [2.75, 1.12, 1.0])
      d = sd.smin(d, sd.ellipsoid(x, y, z, [2.0, 3.95, -0.4], [0.95, 0.95, 0.86]), 0.5)
      d = sd.smin(d, sd.ellipsoid(x, y, z, [-1.9, 3.7, -0.4], [0.95, 1.12, 0.84]), 0.5)
      d = sd.smin(d, sd.bone(x, y, z, [-2.4, 4.1, -0.4], [-5.2, 5.6, -0.3], 0.74, 0.46), 0.4)
      // Pattes : cuisse, jarret, canon, sabot
      for (const zz of [-0.95, 0.16]) {
        d = sd.smin(d, sd.bone(x, y, z, [2.15, 3.5, zz * 0.85], [2.3, 2.0, zz], 0.52, 0.25), 0.35)
        d = sd.smin(d, sd.bone(x, y, z, [2.3, 2.0, zz], [2.12, 0.3, zz], 0.23, 0.155), 0.12)
        d = sd.smin(d, sd.bone(x, y, z, [-2.0, 3.2, zz * 0.85], [-2.05, 1.75, zz], 0.44, 0.24), 0.35)
        d = sd.smin(d, sd.bone(x, y, z, [-2.05, 1.75, zz], [-2.05, 0.3, zz], 0.22, 0.155), 0.12)
      }
      return d + (noise(x * 14, y * 14, z * 14) - 0.5) * 0.012
    }
    const [w, bk, pk] = ['#f3eee4', '#1b1512', '#d99a92'].map(lin)
    rig.add(organic(f, [-5.4, 0.12, -1.65], [3.2, 6.1, 0.9], 0.085, skin({ roughness: 0.78, normalMap: M.leather().normalMap, normalScale: new THREE.Vector2(0.25, 0.25) }), {
      uv: 0.8,
      color: (x, y, z) => {
        const spot = fbm(x * 0.62 + 3.1, y * 0.62 + 1.4, z * 0.5 + 2, 3)
        const k = clamp((spot - 0.44) * 13)
        const belly = clamp((2.95 - y) * 1.6) * (Math.abs(x) < 1.7 ? 1 : 0) * 0.65
        return w.map((v, i) => lerp(lerp(v, bk[i], y < 1.8 ? 0 : k), pk[i], belly) * (0.93 + noise(x * 30, y * 9, z * 30) * 0.1))
      },
    }))
    for (const x of [2.12, -2.05]) for (const z of [-0.95, 0.16]) rig.add(cyl(0.18, 0.24, 0.34, M.plastic('#2d231c', 0.5), { at: [x, 0.17, z] }))
    const tail = tube([[2.85, 4.4, -0.4], [3.15, 3.8, -0.35], [3.1, 2.7, -0.3], [3.0, 2.1, -0.3]], 0.065, M.matte('#e9e2d5'))
    rig.add(group(tail, mesh(rock(3, 0.12, 3), M.matte('#1f1814'), { at: [3.0, 1.85, -0.3], scale: [0.14, 0.36, 0.14] })))
    // Pis et trayons
    const flesh = new THREE.MeshPhysicalMaterial({ color: '#e0a196', roughness: 0.5, clearcoat: 0.25, sheen: 0.6, sheenColor: new THREE.Color('#ffd9cf') })
    const U = V(0.85, 2.56, 0.1)
    rig.add(organic((x, y, z) => {
      let d = sd.ellipsoid(x, y, z, [0, 0.12, 0], [0.88, 0.56, 0.62])
      for (const a of [-0.36, 0.36]) for (const b of [-0.26, 0.26]) d = sd.smin(d, sd.ellipsoid(x, y, z, [a, -0.16, b], [0.35, 0.34, 0.3]), 0.12)
      return d + (fbm(x * 3, y * 7, z * 3) - 0.45) * 0.06
    }, [-1.05, -0.7, -0.8], [1.05, 0.85, 0.8], 0.055, flesh, { at: U.toArray() }))
    const TX = [-0.36, 0.36]
    const teat = (x, z) => {
      const t = lathe([[0, -0.52], [0.055, -0.51], [0.085, -0.45], [0.09, -0.3], [0.115, 0], [0.16, 0.08]], flesh, { soft: 24, seg: 24 })
      t.position.set(U.x + x, U.y - 0.42, U.z + z)
      rig.add(t)
      return t
    }
    TX.forEach((x) => teat(x, -0.26))
    const teats = TX.map((x) => teat(x, 0.28))
    // Seau en fer blanc, lait qui monte
    const P = V(0.85, 0, 0.55)
    const zinc = M.metal('#c9d2d7', 0.3)
    rig.add(lathe([[0, 0.02], [0.62, 0.02], [0.66, 0.08], [0.86, 1.1], [0.9, 1.12], [0.9, 1.17], [0.83, 1.15], [0.62, 0.12], [0, 0.1]], zinc, { at: P.toArray(), seg: 64 }), mesh(new THREE.TorusGeometry(0.75, 0.02, 8, 56), zinc, { at: [P.x, 0.55, P.z], rot: [Math.PI / 2, 0, 0] }), mesh(new THREE.TorusGeometry(0.88, 0.028, 8, 40, Math.PI), M.gun(), { at: [P.x, 1.1, P.z], rot: [1.25, 0, 0] }))
    const milk = new THREE.MeshPhysicalMaterial({ color: '#fffdf6', roughness: 0.22, clearcoat: 0.8 })
    const surf = surface(40, 10, (u, v) => [Math.cos(u * 6.2832) * v, 0, -Math.sin(u * 6.2832) * v], milk, {})
    rig.add(surf)
    const flat = surf.geometry.attributes.position.array.slice()
    const foam = scatter(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.15, transparent: true, opacity: 0.75, clearcoat: 1 }), 60, () => ({}), { cast: false })
    rig.add(foam)
    // Tabouret
    rig.add(cyl(0.6, 0.6, 0.14, M.wood('#b98a55', '#68441f', 0.8, 0.8), { at: [3.3, 0.95, 2.1] }), ...[0, 2.1, 4.2].map((a) => tube([[3.3 + Math.cos(a) * 0.3, 0.92, 2.1 + Math.sin(a) * 0.3], [3.3 + Math.cos(a) * 0.55, 0, 2.1 + Math.sin(a) * 0.55]], 0.055, M.wood())))
    // Deux mains, une par trayon
    const hands = [0, 1].map((i) => {
      const h = hold('grip', null, farmer({ at: 0, roll: i ? 2.7 : -2.7, left: !i, scale: 0.72, glove: M.nitrile('#d9b48f') }))
      const g = group(h)
      g.position.copy(teats[i].position).add(V(0, -0.2, 0.02))
      rig.add(g)
      return g
    })
    const jets = grains(rig, new THREE.SphereGeometry(1, 10, 8), milk, 240, { gravity: 10, bounce: 0 })
    const steam = smoke(rig, 20)
    const pulled = [-9, -9]
    const good = [0, 0]
    let lvl = 0
    let wave = 0
    return {
      side: (i) => rig.project(V(U.x + (i ? 2.1 : -2.1), 2.1, 1)),
      pull(side, ok) {
        pulled[side] = rig.time
        good[side] = ok
        if (ok) wave = 1
      },
      update({ level }, dt) {
        lvl = damp(lvl, level, 2.5, dt)
        wave = damp(wave, 0, 3, dt)
        const y = 0.16 + lvl * 0.86
        const rad = 0.63 + y * 0.185
        const sp = surf.geometry.attributes.position
        for (let i = 0; i < sp.count; i++) {
          const d = Math.hypot(flat[i * 3], flat[i * 3 + 2])
          sp.setY(i, Math.sin(d * 16 - rig.time * 13) * 0.022 * wave * (1 - d))
        }
        sp.needsUpdate = true
        surf.geometry.computeVertexNormals()
        surf.position.set(P.x, y, P.z)
        surf.scale.set(rad, 1, rad)
        surf.visible = lvl > 0.004
        for (let i = 0; i < 60; i++) {
          const a = i * 2.4 + rig.time * 0.12
          const d = Math.sqrt(((i * 37) % 60) / 60) * rad * 0.93
          put(foam, i, [P.x + Math.cos(a) * d, y + 0.01, P.z + Math.sin(a) * d], [0, 0, 0], surf.visible ? (0.02 + (i % 5) * 0.011) * clamp(lvl * 5) : 0.0001)
        }
        hands.forEach((h, i) => {
          const t = rig.time - pulled[i]
          const k = t < 0.09 ? smooth(t / 0.09) : 1 - smooth((t - 0.13) / 0.2)
          h.position.y = teats[i].position.y - 0.2 - k * 0.17
          h.scale.setScalar(1 - k * 0.04)
          h.rotation.x = k * 0.1
          teats[i].scale.set(1 - k * 0.22, 1 + k * 0.4, 1 - k * 0.22)
          if (t < 0.17 && t >= 0) for (let q = 0; q < (good[i] ? 7 : 1); q++) {
            const o = teats[i].position
            jets.emit({ at: [o.x, o.y - 0.62 - Math.random() * 0.22, o.z], vel: [(P.x - o.x) * 1.1 + (Math.random() - 0.5) * 0.16, -4.2, (P.z - o.z) * 1.2 + (Math.random() - 0.5) * 0.16], size: 0.027, shape: [0.7, 3.2, 0.7], life: 0.42, floor: y, drag: 0, gravity: good[i] ? 8 : 14 })
          }
        })
        if (Math.random() < dt * 2.5 * clamp(lvl * 4)) steam.emit({ at: [P.x + (Math.random() - 0.5) * 0.8, y + 0.2, P.z], vel: [0.05, 0.35, 0], size: 0.6, grow: 1.8, alpha: 0.12, life: 2 })
        jets.step(dt)
        steam.step(dt)
      },
    }
  }
}

/* ---------- Tonte ---------- */

const SX = (f) => -3.9 + f * 7.8
export function shearScene(p) {
  return (rig) => {
    rig.view([0, 4.7, 9.2], [0, 2.35, 0], 33)
    yard(rig, { look: [0, 1.8, 0], span: 6.5, straw: 620 })
    const n = p.list.length
    const C = V(0.05, 2.7, 0)
    const RX = 3.05
    const RY = 1.55
    const RZ = 1.4
    // Peau rase sous la laine, pattes, tête
    const bodyF = (x, y, z) => sd.ellipsoid(x, y, z, [C.x, C.y, 0], [RX, RY, RZ])
    const f = (x, y, z) => {
      let d = bodyF(x, y, z)
      d = sd.smin(d, sd.bone(x, y, z, [-2.6, 3.3, 0.1], [-3.55, 4.0, 0.35], 0.75, 0.42), 0.4)
      return d + (noise(x * 18, y * 18, z * 18) - 0.5) * 0.02
    }
    const [pale, rose] = ['#f3dccb', '#dba794'].map(lin)
    rig.add(organic(f, [-4.3, 0.9, -1.6], [3.4, 4.7, 1.7], 0.095, skin({ roughness: 0.8 }), {
      color: (x, y, z, up) => {
        const nap = noise(x * 22, y * 22, z * 22) * 0.1
        const strip = Math.sin(x * 7 + y * 1.5) * 0.03
        return pale.map((v, i) => clamp(lerp(rose[i], v, clamp(0.55 + up * 0.4)) + nap + strip))
      },
    }))
    const dark = ['#3a2f29', '#241c18', '#54463d'].map(lin)
    const head = organic((x, y, z) => {
      let d = sd.bone(x, y, z, [0, 0, 0], [-0.62, -0.42, 0.18], 0.4, 0.25)
      d = sd.smin(d, sd.ellipsoid(x, y, z, [0.02, 0.1, 0], [0.42, 0.4, 0.38]), 0.2)
      for (const k of [-1, 1]) d = sd.smin(d, sd.ellipsoid(x - k * 0.08, y, z - k * 0.52, [0.14, 0.08, 0], [0.13, 0.1, 0.34]), 0.07)
      return d + (noise(x * 24, y * 24, z * 24) - 0.5) * 0.012
    }, [-1.1, -0.9, -1.1], [0.65, 0.7, 1.1], 0.055, skin({ roughness: 0.85 }), { color: (x, y, z, up) => dark[0].map((v, i) => lerp(v, dark[up > 0 ? 2 : 1][i], Math.abs(up) * 0.5)) })
    const skull = group(head, eye([-0.24, 0.13, 0.37], 0.06), mesh(new THREE.SphereGeometry(0.03, 8, 6), M.matte('#0d0907'), { at: [-0.83, -0.4, 0.29] }), scatter(rock(4, 0.1, 2), M.matte('#efe7d8'), 34, (i) => ({ at: [0.1 + Math.cos(i * 2.4) * 0.3 * Math.sqrt(i / 34), 0.44 + (1 - i / 34) * 0.1, Math.sin(i * 2.4) * 0.3 * Math.sqrt(i / 34)], scale: 0.13 })))
    skull.position.set(-3.75, 4.2, 0.45)
    skull.scale.setScalar(1.15)
    rig.add(skull)
    for (const x of [-1.9, 1.95]) for (const z of [-0.62, 0.62]) rig.add(lathe([[0.1, 0], [0.13, 0.02], [0.14, 0.2], [0.105, 0.3], [0.1, 0.8], [0.13, 1.1], [0.19, 1.7]], M.matte('#2e2520'), { at: [x, 0, z], soft: 30, seg: 20 }))
    // Toison : mèches bouclées, rangées par bande de tonte
    const curl = rock(7, 0.1, 2)
    const woolMat = new THREE.MeshStandardMaterial({ roughness: 1, normalMap: M.soil().normalMap, normalScale: new THREE.Vector2(0.7, 0.7) })
    const r = rng(31)
    // Hauteur de chaque bande, de l'épaule du dos vers le ventre
    const bandY = (i) => C.y + RY * (0.78 - ((i + 0.5) / n) * 1.42)
    const bandH = (RY * 1.42) / n
    const tufts = []
    for (let i = 0; i < 2300; i++) {
      const a = r() * Math.PI * 2
      const h = r() * 2 - 1
      const q = Math.sqrt(1 - h * h)
      const x = h * RX
      const y = q * Math.sin(a) * RY
      const z = q * Math.cos(a) * RZ
      if (z < -0.5) continue
      const front = z > -0.1
      const band = front ? Math.floor((C.y + RY * 0.78 - (C.y + y)) / bandH) : -1
      tufts.push({ at: [C.x + x * 1.03, C.y + y * 1.05, z * 1.06], rot: [r() * 6, r() * 6, 0], s: 0.19 + r() * 0.1, band: band >= 0 && band < n ? band : -1, x: C.x + x, gone: 0, c: 0.86 + r() * 0.14 - (y < -0.8 ? 0.12 : 0) })
    }
    const wool = scatter(curl, woolMat, tufts.length, (i) => ({ ...tufts[i], scale: tufts[i].s, color: new THREE.Color('#f6efe1').multiplyScalar(tufts[i].c) }))
    rig.add(wool)
    // Point sur le flanc, face à la caméra
    const flank = (x, y, lift = 0) => {
      const k = 1 - ((x - C.x) / RX) ** 2 - ((y - C.y) / RY) ** 2
      return V(x, y, (k > 0 ? Math.sqrt(k) * RZ : 0) + lift)
    }
    // Repères : entrée et sortie de la laine
    const marks = ['#7dff8f', '#ffd35a'].map((c) => {
      const m = mesh(new THREE.TorusGeometry(0.34, 0.035, 10, 44), M.glow(c, 2.2, { depthTest: false }), { cast: false, receive: false })
      m.renderOrder = 9
      rig.add(m)
      return m
    })
    // Tondeuse : corps, peigne, câble
    const comb = M.metal('#dfe5e9', 0.2)
    const body = group(
      lathe([[0, 0.5], [0.19, 0.5], [0.22, 0.62], [0.2, 1.1], [0.235, 1.5], [0.225, 2.1], [0.16, 2.24], [0, 2.26]], M.plastic('#1f5f9c', 0.35), { soft: 50, seg: 36, scale: [1, 1, 0.85] }),
      box(0.56, 0.4, 0.13, comb, { at: [0, 0.32, 0], r: 0.03 }),
      ...Array.from({ length: 11 }, (_, i) => box(0.026, 0.28, 0.05, comb, { at: [-0.25 + i * 0.05, 0.06, 0], r: 0.006 })),
      cyl(0.225, 0.225, 0.12, M.chrome(), { at: [0, 0.62, 0] }),
      box(0.1, 0.34, 0.08, M.plastic('#c22d1f'), { at: [0, 1.3, 0.2], r: 0.03 }),
    )
    const blade = box(0.5, 0.08, 0.06, comb, { at: [0, 0.16, 0.08], r: 0.01 })
    body.add(blade)
    const cut = hold('grip', body, farmer({ at: 1.55, roll: 2.6, scale: 0.95 }))
    const tool = group(cut)
    cut.rotation.set(0.5, 0, -1.02)
    rig.add(tool)
    const fluff = grains(rig, curl, new THREE.MeshStandardMaterial({ color: '#f3ebdc', roughness: 1 }), 150, { gravity: 4.4, bounce: 0.05, cast: true })
    const T = V()
    return {
      mark: (i, f, up = 0) => rig.project(flank(SX(f), bandY(i) + up, 0.2)),
      update({ band, f: at, on, shearing, idle }, dt) {
        const s = p.list[Math.max(0, band)]
        const x = SX(at)
        const y = bandY(Math.max(0, band))
        marks.forEach((m, i) => {
          m.visible = band >= 0 && !idle
          m.position.copy(flank(SX(i ? s.b : s.a), y, 0.26))
          m.scale.setScalar(1 + Math.sin(rig.time * 6 + i) * 0.07)
        })
        T.copy(flank(clamp(x, C.x - RX * 0.99, C.x + RX * 0.99), y, on ? 0.02 : 0.34))
        T.x = x
        dampV(tool.position, idle || band < 0 ? V(3.4, 4.3, 3) : T, 24, dt)
        blade.position.x = on ? Math.sin(rig.time * 90) * 0.03 : 0
        tool.rotation.z = on ? Math.sin(rig.time * 70) * 0.006 : 0
        if (shearing && band >= 0) {
          tufts.forEach((q, i) => {
            if (q.gone || q.band !== band || q.x > x + 0.1 || q.x < x - 0.75) return
            q.gone = 1
            put(wool, i, [0, -99, 0], [0, 0, 0], 0.0001)
            if (Math.random() < 0.4) fluff.emit({ at: [q.at[0], q.at[1], q.at[2] + 0.15], vel: [-0.8 - Math.random(), 0.8 + Math.random() * 0.8, 0.9 + Math.random()], size: q.s * 0.45, life: 5, drag: 0.9 })
          })
        }
        skull.rotation.z = (noise(rig.time * 0.6) - 0.5) * 0.18
        skull.rotation.y = (noise(rig.time * 0.5, 4) - 0.5) * 0.3
        fluff.step(dt)
      },
    }
  }
}

/* ---------- Découpe (propre, à l'étal) ---------- */

const MEAT = {
  vache: { a: '#a8262a', b: '#7d1418', fat: '#f3e3c8', rind: '#e9d5b0', r: [0.98, 0.76], marble: 1 },
  cochon: { a: '#dd8f80', b: '#c26c62', fat: '#fbeedd', rind: '#f2d3ab', r: [0.92, 0.7], marble: 0.55 },
  mouton: { a: '#9c3230', b: '#74201f', fat: '#efdfc4', rind: '#e2c89c', r: [0.8, 0.66], marble: 0.7 },
  poule: { a: '#f0c3a4', b: '#e2a585', fat: '#fdf0da', rind: '#efc98d', r: [0.74, 0.56], marble: 0.15 },
}
export const CUT_X = [-2.0, -1.0, 0, 1.0, 2.0]
export function cutScene(p, species) {
  return (rig) => {
    const m = MEAT[species] || MEAT.vache
    rig.view([-3.5, 4.9, 7.6], [0.15, 0.95, 0.15], 32)
    yard(rig, { look: [0, 1, 0], span: 5, ground: false, set: false })
    rig.backdrop((s) => labSet(s, { wall: '#cbb999', shelf: '#8a5c34' }), { blur: 3 })
    // Étal en bois debout
    rig.add(box(9.6, 0.9, 4.6, M.wood('#c8995f', '#7c5028', 2.4, 1.6), { at: [0, 0, 0], r: 0.1 }))
    rig.add(mesh(new THREE.PlaneGeometry(40, 20), M.stone('#8d8478', '#4d463d', 6), { rot: [-Math.PI / 2, 0, 0], at: [0, -2.6, 0] }))
    const TOP = 0.45
    const [ry, rz] = [m.r[1], m.r[0]]
    // Coupe : maigre persillé, couverture de gras
    const face = drawn(512, 512, (c) => {
      const g = c.createRadialGradient(230, 230, 20, 256, 256, 270)
      g.addColorStop(0, m.a)
      g.addColorStop(1, m.b)
      c.fillStyle = m.fat
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = g
      c.beginPath()
      c.ellipse(256, 270, 226, 216, 0, 0, 7)
      c.fill()
      const r = rng(7)
      c.lineCap = 'round'
      for (let i = 0; i < 150 * m.marble; i++) {
        let x = 60 + r() * 390
        let y = 80 + r() * 380
        c.strokeStyle = m.fat
        c.globalAlpha = 0.35 + r() * 0.5
        c.lineWidth = 0.8 + r() * 3.4
        c.beginPath()
        c.moveTo(x, y)
        let a = r() * 6.28
        for (let k = 0; k < 6; k++) {
          a += (r() - 0.5) * 1.3
          x += Math.cos(a) * 12
          y += Math.sin(a) * 12
          c.lineTo(x, y)
        }
        c.stroke()
      }
      c.globalAlpha = 0.16
      for (let i = 0; i < 700; i++) {
        c.strokeStyle = r() < 0.5 ? '#ffffff' : '#3a0608'
        c.lineWidth = 1
        const x = r() * 512
        const y = r() * 512
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + (r() - 0.5) * 14, y + (r() - 0.5) * 14)
        c.stroke()
      }
    })
    const cutMat = M.wet('#ffffff', 0.42, { map: face, side: THREE.DoubleSide, clearcoat: 0.55, clearcoatRoughness: 0.3 })
    const hide = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35, normalMap: M.leather().normalMap, normalScale: new THREE.Vector2(0.5, 0.5) })
    const L = 3.1
    const rad = (x) => {
      const k = 1 - (Math.abs(x) / L) ** 4 * 0.16
      return k * (0.94 + fbm(x * 0.9 + 4, 2, 1) * 0.13)
    }
    const at = (x, a) => {
      const k = rad(x) * (1 + (fbm(Math.cos(a) * 1.7 + x, Math.sin(a) * 1.7, x * 1.2) - 0.45) * 0.16)
      const y = Math.sin(a) * ry * k
      return [x, Math.max(-ry * 0.86, y) + ry * 0.86, Math.cos(a) * rz * k]
    }
    const edges = [-L, ...CUT_X, L]
    const [ca, cf, cr] = [m.a, m.fat, m.rind].map(lin)
    const parts = edges.slice(0, -1).map((x0, i) => {
      const x1 = edges[i + 1]
      const nx = 14
      const o = surface(60, nx, (u, v) => at(lerp(x0, x1, v), u * Math.PI * 2), hide)
      const pos = o.geometry.attributes.position
      const col = new Float32Array(pos.count * 3)
      for (let q = 0; q < pos.count; q++) {
        const x = pos.getX(q)
        const y = pos.getY(q)
        const z = pos.getZ(q)
        // Couverture de gras dessus, maigre qui affleure sur les côtés
        const t = clamp((y / ry - 1.36 + (fbm(x * 2.2, y * 2, z * 2.2) - 0.45) * 1.7) * 2.6)
        const c = ca.map((c0, k) => lerp(c0, lerp(cf[k], cr[k], fbm(x * 5, z * 5, 1)), t))
        col.set(c, q * 3)
      }
      o.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3))
      const cap = (x, dir) => {
        const c = surface(60, 6, (u, v) => {
          const e = at(x, u * Math.PI * 2 * dir)
          return [x + dir * 0.002, ry * 0.82 + (e[1] - ry * 0.82) * v, e[2] * v]
        }, cutMat)
        const uv = c.geometry.attributes.uv
        const pp = c.geometry.attributes.position
        for (let q = 0; q < uv.count; q++) uv.setXY(q, 0.5 + pp.getZ(q) / (rz * 2.25), 0.04 + pp.getY(q) / (ry * 2.0))
        return c
      }
      const g = group(o, cap(x0, -1), cap(x1, 1), ...[0.5].map((f) => { const x = lerp(x0, x1, f); return tube(Array.from({ length: 48 }, (_, k) => { const e = at(x + Math.sin(k) * 0.006, (k / 48) * Math.PI * 2); return [e[0], (e[1] - ry * 0.86) * 1.012 + ry * 0.86, e[2] * 1.012] }), 0.022, M.cloth('#efe5cc', '#b9a884', 20, 1), { closed: true, n: 90, seg: 6 }) }))
      g.position.y = TOP
      rig.add(g)
      return { g, x: 0 }
    })
    // Traits à la craie alimentaire, marque dorée et repère mobile
    const yAt = (x, z) => {
      const k = Math.sqrt(clamp(1 - (z / (rz * rad(x))) ** 2))
      return TOP + ry * 0.86 + ry * rad(x) * k
    }
    const Z0 = -rz * 0.82
    const Z1 = rz * 0.82
    const zOf = (f) => lerp(Z0, Z1, f)
    const line = (x, a, b, w, mat, lift = 0.03) => tube(Array.from({ length: 12 }, (_, i) => { const z = lerp(a, b, i / 11); return [x, yAt(x, z) + lift, z] }), w, mat, { n: 24, seg: 6, cast: false, receive: false })
    const traces = CUT_X.map((x) => {
      const l = line(x, Z0, Z1, 0.016, M.glow('#fff6de', 0.9, { opacity: 0.6 }))
      rig.add(l)
      return l
    })
    const golds = CUT_X.map((x, i) => {
      const t = p.list[i].target
      const l = line(x, zOf(t - 0.05), zOf(t + 0.05), 0.055, M.glow('#ffc53d', 2.6, { depthTest: false }), 0.05)
      l.renderOrder = 8
      l.visible = false
      rig.add(l)
      return l
    })
    // Couteau de boucher
    const steel = M.metal('#e8edf0', 0.13)
    const knife = group(
      extrude([[0, 0], [0.24, 0.16], [0.36, 0.5], [0.4, 2.3], [-0.03, 2.3], [-0.03, 0.4]], 0.036, steel, { bevel: 0.014 }),
      box(0.44, 0.1, 0.16, M.brass(), { at: [0.19, 2.34, 0] }),
      extrude([[0.02, 2.38, 0.05], [0.36, 2.38, 0.05], [0.33, 3.1, 0.1], [0.4, 3.6, 0.15], [0.05, 3.62, 0.15], [0.0, 3.0, 0.1]], 0.2, M.wood('#5a3118', '#24110a', 0.5, 1, 0.6), { bevel: 0.05 }),
      ...[2.6, 2.95, 3.3].map((y) => cyl(0.035, 0.035, 0.215, M.brass(), { at: [0.19, y, 0], rot: [Math.PI / 2, 0, 0] })),
    )
    const h = hold('grip', group(knife), farmer({ at: 3.0, roll: 2.5, scale: 0.95, glove: M.nitrile('#e8eef0'), sleeve: ['#f1f3f3', '#c9d0d2'] }))
    knife.position.x = -0.18
    const tool = group(h)
    // Lame couchée vers l'avant, tranchant vers le bas
    h.rotation.set(Math.PI / 2 - 0.42, 0, 0)
    knife.rotation.y = -Math.PI / 2
    rig.add(tool)
    // Autour : fusil, papier, brin de romarin
    rig.add(group(cyl(0.05, 0.035, 2.3, M.steel(), { at: [0, 1.7, 0] }), cyl(0.11, 0.1, 0.9, M.wood('#5a3118', '#24110a', 0.5, 1), { at: [0, 0.1, 0] })).translateX(3.9).translateY(TOP + 0.1).translateZ(1.8).rotateZ(1.35))
    rig.add(tube([[-4.2, TOP + 0.05, 1.7], [-3.6, TOP + 0.12, 1.5], [-3.0, TOP + 0.05, 1.75]], 0.02, M.matte('#6b5a34')), scatter(new THREE.BoxGeometry(0.022, 0.24, 0.05), M.matte('#ffffff'), 60, (i) => ({ at: [-4.2 + (i / 60) * 1.2, TOP + 0.12, 1.7 - Math.sin((i / 60) * Math.PI) * 0.2], rot: [Math.sin(i * 2) * 1.1, i, Math.cos(i * 2) * 0.9], color: ['#4d6b3a', '#5f7f48'][i % 2] })))
    rig.add(scatter(rock(2, 0.2, 0), M.matte('#ffffff'), 80, (i) => ({ at: [3.6 + Math.cos(i * 2.4) * 0.11 * Math.sqrt(i) * 0.7, TOP + 0.02, -1.4 + Math.sin(i * 2.4) * 0.11 * Math.sqrt(i) * 0.6], scale: 0.022 + (i % 3) * 0.008, color: i % 4 ? '#fafafa' : '#2a211b' })))
    const cutAt = CUT_X.map(() => -9)
    const T = V()
    return {
      point: (i) => rig.project(V(CUT_X[i] + parts[i].x, yAt(CUT_X[i], 0) + 0.7, -rz)),
      update({ active, pos, cuts, idle }, dt) {
        let busy = -1
        cuts.forEach((c, i) => {
          if (c && cutAt[i] < 0) {
            cutAt[i] = rig.time
            rig.shake(0.35)
          }
          if (c && rig.time - cutAt[i] < 0.5) busy = i
        })
        // Chaque tranche s'écarte de la suivante
        let gap = 0
        parts.forEach((q, i) => {
          q.x = damp(q.x, gap - 0.3, 7, dt)
          q.g.position.x = q.x
          q.g.rotation.z = damp(q.g.rotation.z, cuts[i] && i < 5 ? 0.05 : 0, 6, dt)
          if (cuts[i]) gap += 0.17
        })
        traces.forEach((l, i) => {
          l.visible = !cuts[i]
          l.position.x = parts[i].x
          l.material.opacity = i === active ? 0.9 : 0.35
          golds[i].visible = i === active && !cuts[i]
          golds[i].position.x = parts[i].x
        })
        if (busy >= 0) {
          const k = clamp((rig.time - cutAt[busy]) / 0.42)
          const x = CUT_X[busy] + parts[busy].x + 0.05
          T.set(x, lerp(yAt(CUT_X[busy], 0), TOP + 0.05, smooth(k * 1.3)), lerp(-rz * 1.15, -rz * 0.6, Math.sin(k * Math.PI)))
          dampV(tool.position, T, 60, dt)
          tool.rotation.x = 0.36 * (1 - smooth(k * 1.3))
        } else if (active >= 0 && !idle) {
          const x = CUT_X[active]
          const z = zOf(pos)
          T.set(x + parts[active].x, yAt(x, z) + 0.06, z)
          dampV(tool.position, T, 45, dt)
          tool.rotation.x = damp(tool.rotation.x, 0.2, 10, dt)
        } else {
          dampV(tool.position, V(2.6, 2.4, 1.4), 5, dt)
          tool.rotation.x = damp(tool.rotation.x, 0.3, 5, dt)
        }
      },
    }
  }
}
