import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { box, cyl, group, lathe, mesh, put, rock, scatter, surface, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains, smoke } from '../engine/fx'
import { clandestinSet } from '../engine/props'
import { V, clamp, damp, dampV, fbm, lerp, noise, rng, smooth } from '../engine/util'
import { worker } from './armory'

/* SERRE ET LABO CLANDESTIN — pots, arrosage, sachets, ballon chauffé, balance */

/* ---------- Plante : feuilles à sept folioles, têtes résineuses ---------- */

export function fanLeaf() {
  const parts = []
  const N = 9
  ;[[0, 1], [0.55, 0.9], [-0.55, 0.9], [1.05, 0.66], [-1.05, 0.66], [1.65, 0.36], [-1.65, 0.36]].forEach(([a, l]) => {
    const pos = []
    const idx = []
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const w = Math.sin(Math.PI * Math.min(1, t ** 0.75 * 1.02)) * 0.135 * l * (i % 2 ? 1.16 : 0.86)
      const y = t * l
      const z = -t * t * 0.24 * l
      for (const [x, dz] of [[-w, 0.02], [0, -0.012], [w, 0.02]]) pos.push(x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a), z + dz)
      if (i < N) for (const k of [0, 1]) {
        const q = i * 3 + k
        idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    parts.push(g)
  })
  const g = mergeGeometries(parts)
  g.computeVertexNormals()
  return g
}
export const LEAVES = ['#4f8f35', '#5fa33f', '#3f7a2c', '#73b04c']

function plant(rig, x, z, y, seed, size = 1) {
  const r = rng(seed)
  const nodes = 9
  const perNode = 3
  const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide })
  const leaves = scatter(fanLeaf(), leafMat, nodes * perNode, (i) => ({ color: LEAVES[i % 4] }))
  const buds = scatter(rock(seed, 0.12, 2), new THREE.MeshStandardMaterial({ roughness: 0.85 }), 40, (i) => ({ color: ['#7fa050', '#93b562', '#6b8f45'][i % 3] }))
  const hairs = scatter(new THREE.CylinderGeometry(0.006, 0.004, 0.16, 4), M.matte('#d9822e'), 90, () => ({}), { cast: false })
  const stem = cyl(0.035, 0.07, 1, M.matte('#6d9440'), { seg: 12 })
  rig.add(leaves, buds, hairs, stem)
  const turn = Array.from({ length: nodes }, () => r() * 6.28)
  return (g, time) => {
    const h = Math.max(0.001, g * 2.3 * size)
    stem.visible = g > 0.01
    stem.position.set(x, y + h / 2, z)
    stem.scale.set(0.5 + g * 0.6, h, 0.5 + g * 0.6)
    for (let n = 0; n < nodes; n++) {
      const born = clamp((g * (nodes + 1.5) - n) / 2.4)
      const yy = y + h * Math.min(1, (n + 0.8) / nodes)
      const big = (0.42 + 0.62 * Math.sin((Math.PI * (n + 1.2)) / (nodes + 1.6))) * size * smooth(born)
      for (let k = 0; k < perNode; k++) {
        const a = turn[n] + (k * 6.283) / perNode
        const sway = noise(time * 0.7 + n, k + seed, 1) * 0.16
        const droop = -1.5 + n * 0.095 + sway
        const d = 0.05 + 0.3 * big
        E1.set(-droop, 0, 0)
        E2.set(0, a, 0)
        Q1.setFromEuler(E2).multiply(Q2.setFromEuler(E1))
        leaves.setMatrixAt(n * perNode + k, MX.compose(P1.set(x + Math.sin(a) * d, yy + d * 0.35, z + Math.cos(a) * d), Q1, S1.setScalar(Math.max(0.0001, big))))
      }
    }
    const bloom = smooth((g - 0.62) / 0.38)
    leaves.instanceMatrix.needsUpdate = true
    for (let i = 0; i < 40; i++) {
      const t = i / 40
      const a = i * 2.4
      const rad = 0.13 * size * (1 - t * 0.6)
      put(buds, i, [x + Math.cos(a) * rad, y + h * (0.86 + t * 0.32 * bloom), z + Math.sin(a) * rad], [a, i, 0], Math.max(0.0001, (0.1 - t * 0.035) * size * bloom))
    }
    for (let i = 0; i < 90; i++) {
      const t = i / 90
      const a = i * 2.4
      const rad = 0.24 * size * (1 - t * 0.55)
      put(hairs, i, [x + Math.cos(a) * rad, y + h * (0.86 + t * 0.32), z + Math.sin(a) * rad], [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1], Math.max(0.0001, bloom * size))
    }
  }
}
const E1 = new THREE.Euler()
const E2 = new THREE.Euler()
const Q1 = new THREE.Quaternion()
const Q2 = new THREE.Quaternion()
const MX = new THREE.Matrix4()
const P1 = V()
const S1 = V()

function growSet(s) {
  s.background = new THREE.Color('#140b18')
  const l = new THREE.DirectionalLight('#ff9be6', 2.2)
  l.position.set(1, 8, 3)
  s.add(l, new THREE.AmbientLight('#8a5cff', 0.7))
  s.add(box(40, 24, 0.4, M.metal('#8f889c', 0.55), { at: [0, 5, -11] }))
  const r = rng(8)
  for (let i = 0; i < 150; i++) s.add(mesh(rock(i % 6, 0.4, 1), M.matte(['#3c6d2c', '#4f8a38', '#2f5524'][i % 3]), { at: [(r() - 0.5) * 28, 0.6 + r() * 3, -7 - r() * 2], scale: 0.4 + r() * 0.5 }))
  s.add(box(34, 1.4, 3, M.matte('#20242a'), { at: [0, -0.2, -8] }))
  for (const x of [-7, 0, 7]) s.add(mesh(new THREE.PlaneGeometry(5.4, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.6, 6.4) }), { at: [x, 6.6, -7] }))
}

/* ---------- Pots : planter, puis arroser ---------- */

const POT_X = [-2.55, 0, 2.55]
export function potsScene(mode = 'seed') {
  return (rig) => {
    const water = mode === 'water'
    rig.mood('grow', { intensity: 0.95, exposure: 1.05 })
    if (water) rig.view([0, 4.4, 9.6], [0, 2.05, 0], 32)
    else rig.view([0, 5.8, 7.6], [0, 1.25, 0], 31)
    rig.key({ color: '#ffd9f0', power: 2.9, at: [-2.5, 8, 4], look: [0, 1, 0], span: 5.4 })
    rig.lamp('#ff7ad6', 9, [0, 6, -3], 20)
    rig.lamp('#a08bff', 9, [-6, 3, 1], 16)
    rig.worktop(box(24, 0.4, 9, M.steelTop('#7d8288'), { at: [0, -0.2, -1], r: 0.06 }))
    const soil = M.soil('#5a3d28', '#1c110a', 1)
    const TOP = 1.32
    const grow = POT_X.map((x, i) => {
      rig.add(lathe([[0, 0.05], [0.66, 0.05], [0.7, 0.1], [0.9, 1.12], [1.0, 1.14], [1.02, 1.42], [0.94, 1.44], [0.9, 1.3], [0, 1.25]], M.stone('#b5633c', '#6b2f17', 1.5), { at: [x, 0, 0], seg: 64 }))
      rig.add(lathe([[0, 0], [0.95, 0], [1.02, 0.12], [0.96, 0.12], [0.9, 0.04], [0, 0.04]], M.stone('#a4552f', '#5b2712', 1.5), { at: [x, 0, 0], seg: 48 }))
      const top = surface(40, 14, (u, v) => {
        const a = u * 6.2832
        const d = v * 0.91
        const hole = Math.exp(-((d / 0.16) ** 2)) * 0.1
        return [Math.cos(a) * d, fbm(Math.cos(a) * d * 4 + i * 7, Math.sin(a) * d * 4, 2) * 0.16 - hole - 0.05, -Math.sin(a) * d]
      }, soil.clone(), { at: [x, TOP, 0] })
      rig.add(top)
      rig.add(scatter(rock(i + 2, 0.4, 1), M.matte('#efe9df'), 16, (k) => ({ at: [x + Math.cos(k * 2.4) * 0.2 * Math.sqrt(k), TOP + 0.05, Math.sin(k * 2.4) * 0.2 * Math.sqrt(k)], scale: 0.022 + (k % 3) * 0.01 })))
      return { x, top, set: plant(rig, x, 0, TOP, 30 + i * 9, water ? 1 : 0.8), g: 0, wet: 0 }
    })
    rig.backdrop(growSet, { blur: 3 })
    const dirt = grains(rig, rock(5, 0.4, 0), M.matte('#4a3120'), 120)

    if (!water) {
      const seed = mesh(new THREE.SphereGeometry(0.085, 20, 14), M.wood('#b58a55', '#4a2f16', 0.5, 0.5, 0.5), { scale: [0.8, 1.15, 0.7] })
      const tool = hold('pinch', group(seed), worker({ at: 0.09, roll: 0.75, tilt: 0.1, scale: 0.85 }))
      tool.position.set(4, 3, 3)
      rig.add(tool)
      const mounds = grow.map((p) => {
        const m = mesh(rock(8, 0.2, 3), soil, { at: [p.x, TOP - 0.08, 0], scale: 0.001 })
        rig.add(m)
        return m
      })
      const T = V()
      return {
        point: (i) => rig.project(V(POT_X[i], TOP, 0)),
        update({ progress, active, pointer }, dt) {
          if (active !== null) T.set(POT_X[active], TOP + 0.32 - progress[active] * 0.36, 0.02)
          else if (pointer) {
            const q = rig.ground(pointer.x, pointer.y, TOP + 0.6)
            T.set(q.x, TOP + 0.75, clamp(q.z, -1, 2))
          }
          dampV(tool.position, T, 18, dt)
          tool.rotation.z = active !== null ? Math.sin(rig.time * 16) * 0.05 : 0
          seed.visible = active === null || progress[active] < 0.96
          if (active !== null && Math.random() < dt * 40) dirt.emit({ at: [T.x, TOP, 0], vel: [(Math.random() - 0.5) * 1.5, 0.8 + Math.random(), (Math.random() - 0.5) * 1.5], size: 0.035, floor: TOP - 0.05, life: 1 })
          grow.forEach((p, i) => {
            const d = smooth((progress[i] - 0.7) / 0.3)
            mounds[i].scale.set(0.3 * d + 0.001, 0.13 * d + 0.001, 0.3 * d + 0.001)
            // Une pousse perce dès que la graine est bien enfoncée
            p.g = damp(p.g, progress[i] >= 1 ? 0.13 : 0, 2.2, dt)
            p.set(p.g, rig.time)
          })
          dirt.step(dt)
        },
      }
    }

    // Arrosoir en zinc : pomme percée, anse, jet en pluie
    const zinc = M.metal('#c3cdd2', 0.34)
    const can = group(
      lathe([[0, 0], [0.62, 0], [0.64, 0.04], [0.56, 0.95], [0.5, 1.0], [0.47, 0.98], [0.54, 0.1], [0, 0.08]], zinc, { seg: 56 }),
      ...[0.18, 0.8].map((y) => mesh(new THREE.TorusGeometry(0.625 - y * 0.075, 0.018, 8, 56), zinc, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] })),
      tube([[-0.55, 0.2, 0], [-0.95, 0.55, 0], [-1.3, 1.05, 0]], 0.075, zinc),
      lathe([[0.07, 0], [0.2, 0.2], [0.21, 0.23], [0, 0.26]], zinc, { at: [-1.28, 1.02, 0], rot: [0, 0, 0.75], seg: 32 }),
      tube([[0.55, 0.15, 0], [0.98, 0.35, 0], [1.0, 0.95, 0], [0.45, 1.1, 0]], 0.05, zinc),
    )
    can.position.set(1.3, -1.02, 0)
    const palm = hold('grip', null, worker({ at: 0, roll: 2.7, scale: 0.8 }))
    palm.position.set(2.28, -0.42, 0)
    const pourer = group(can, palm)
    rig.add(pourer)
    pourer.position.set(2, 5, 1)
    const drops = grains(rig, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhysicalMaterial({ color: '#cfeaff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.8 }), 260, { bounce: 0.2 })
    let tilt = 0
    return {
      update({ level, round, holding }, dt) {
        const i = Math.min(2, round)
        const x = POT_X[i]
        dampV(pourer.position, V(x + 0.25, 4.05, 0.62), 5, dt)
        tilt = damp(tilt, holding ? 0.62 : 0.05, 9, dt)
        pourer.rotation.z = tilt + noise(rig.time * 1.3) * 0.02
        pourer.rotation.y = -0.18
        if (holding && tilt > 0.35) {
          const o = pourer.localToWorld(V(-0.13, 0.12, 0))
          for (let k = 0; k < 4; k++) drops.emit({ at: [o.x + (Math.random() - 0.5) * 0.2, o.y, o.z + (Math.random() - 0.5) * 0.25], vel: [-1.0 + (Math.random() - 0.5) * 1.1, -0.6, -0.75 + (Math.random() - 0.5) * 1], size: 0.026, shape: [0.6, 2.4, 0.6], life: 0.95, floor: TOP, drag: 0 })
        }
        grow.forEach((p, k) => {
          const w = k < i ? 1 : k === i ? Math.min(1.05, level) : 0
          p.wet = damp(p.wet, w, 5, dt)
          p.g = damp(p.g, 0.13 + (k < round ? 0.87 : k === i ? Math.min(1, level) * 0.6 : 0), 2.4, dt)
          p.set(p.g, rig.time)
          p.top.material.color.setScalar(1 - p.wet * 0.5)
          p.top.material.roughness = 1 - p.wet * 0.55
        })
        drops.step(dt)
        dirt.step(dt)
      },
    }
  }
}

/* ---------- Ensacher ---------- */

// rocks : petits cailloux clairs au lieu des têtes séchées
export function bagScene({ rocks = false } = {}) {
  return (rig) => {
    rig.mood(rocks ? 'clandestin' : 'grow', { intensity: 1, exposure: 1.05 })
    rig.view([0.2, 6.2, 6.8], [0.2, 0.3, 0.1], 31)
    rig.key({ color: rocks ? '#e6fbff' : '#ffe6f4', power: 3.1, at: [-3.5, 8, 3], span: 5 })
    rig.lamp(rocks ? '#8feaff' : '#ff7ad6', 8, [2, 5, -4], 18)
    rig.worktop(box(24, 0.4, 14, rocks ? M.steelTop() : M.wood('#80583a', '#40261a', 2.5, 1.8), { at: [0, -0.2, -1], r: 0.05 }))
    if (rig.tall) rig.backdrop(rocks ? clandestinSet : growSet, { blur: 3 })
    // Plateau de têtes séchées
    rig.add(lathe([[0, 0.03], [1.5, 0.03], [1.62, 0.24], [1.68, 0.24], [1.56, 0], [0, 0]], M.metal('#c3cdd2', 0.35), { at: [3.4, 0.02, -0.9], seg: 64 }))
    const r = rng(6)
    const bud = rocks ? rock(4, 0.4, 1, true) : rock(7, 0.13, 3)
    const cols = rocks ? ['#f7eed2', '#efe0b4', '#fbf6e6', '#e6d3a0'] : ['#6f9446', '#86a857', '#5b7d3a', '#9aa85c']
    const nug = (n, at, spread) => {
      const g = group(
        scatter(bud, new THREE.MeshStandardMaterial({ roughness: 0.92 }), n * 11, (i) => {
          const c = Math.floor(i / 11)
          const a = c * 2.4
          const d = Math.sqrt((c + 0.3) / n) * spread
          return { at: [at[0] + Math.cos(a) * d + (r() - 0.5) * 0.2, at[1] + r() * 0.14, at[2] + Math.sin(a) * d * 0.8 + (r() - 0.5) * 0.2], rot: [r() * 6, r() * 6, 0], scale: 0.055 + r() * 0.055, color: cols[Math.floor(r() * 4)] }
        }),
        rocks ? new THREE.Group() : scatter(new THREE.CylinderGeometry(0.006, 0.003, 0.13, 4), M.matte('#d9822e'), n * 9, (i) => {
          const a = (i % n) * 2.4
          const d = Math.sqrt(((i % n) + 0.3) / n) * spread
          return { at: [at[0] + Math.cos(a) * d + (r() - 0.5) * 0.3, at[1] + 0.12 + r() * 0.1, at[2] + Math.sin(a) * d * 0.8 + (r() - 0.5) * 0.3], rot: [r() * 3, 0, r() * 3] }
        }, { cast: false }),
      )
      return g
    }
    rig.add(nug(26, [3.4, 0.13, -0.9], 1.25))
    // Sachet à fermeture : film souple gonflé, lèvres et curseur
    const film = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide, depthWrite: false })
    const pouch = () => {
      const sheet = (k) => surface(30, 34, (u, v) => {
        const e = Math.min(1, Math.min(u, 1 - u, v * 0.8 + 0.02, 1 - v) * 7)
        const puff = smooth(e) * (0.2 + fbm(u * 5, v * 5, k + 3) * 0.16) * Math.min(1, v * 2.2)
        return [(u - 0.5) * 1.9, k > 0 ? 0.03 + puff : 0.015, (v - 0.5) * 2.4]
      }, film, { cast: false })
      const zip = group(...[0, 0.07].map((d) => box(1.88, 0.03, 0.028, M.plastic('#e14b8a', 0.3), { at: [0, 0.07, -0.98 + d], r: 0.012 })))
      return group(nug(5, [0, 0.12, 0.3], 0.5), sheet(-1), sheet(1), zip)
    }
    const bags = Array.from({ length: 4 }, () => {
      const b = pouch()
      b.visible = false
      rig.add(b)
      return b
    })
    const pull = box(0.2, 0.1, 0.26, M.plastic('#ffffff', 0.25), { r: 0.04 })
    const tool = hold('pinch', group(pull), worker({ at: 0.06, roll: 0.75, tilt: 0.1, scale: 0.85 }))
    rig.add(tool)
    let n = 0
    let at = -9
    let good = false
    const home = V(-0.1, 0.02, 0.35)
    return {
      act(ok) {
        at = rig.time
        good = ok
        if (ok) n++
      },
      update(_, dt) {
        const t = rig.time - at
        const cur = good && t < 0.62 ? n - 1 : n
        const slide = t < 0.3 ? smooth(t / 0.3) * (good ? 1 : 0.35) : good ? (t < 0.62 ? 1 : 0) : 0.35 * (1 - smooth((t - 0.3) / 0.25))
        bags.forEach((b, i) => {
          b.visible = i <= cur && i < 4
          if (i < cur) {
            dampV(b.position, V(-3.3 + i * 0.22, 0.02 + i * 0.2, 0.2 - i * 0.16), 9, dt)
            b.rotation.y = damp(b.rotation.y, 0.25 - i * 0.3, 8, dt)
          } else if (b.visible) {
            if (!b.userData.in) {
              b.userData.in = rig.time
              b.position.set(home.x + 2, 0.5, home.z - 2)
            }
            dampV(b.position, home, 9, dt)
          }
        })
        const done = cur >= 3
        dampV(tool.position, done ? V(4, 3, 4) : V(home.x - 0.86 + slide * 1.72, 0.14, home.z - 0.94), t < 0.3 ? 50 : 10, dt)
        if (t > 0.29 && t - dt <= 0.29 && at > 0) rig.shake(good ? 0.3 : 0.15)
      },
    }
  }
}

/* ---------- Ballon chauffé ---------- */

// tones : [froid, chaud] couleur du liquide
export function flaskScene(tones = ['#e3dab0', '#c98a35']) {
  return (rig) => {
    rig.mood('clandestin', { intensity: 1.05 })
    rig.view([0.5, 3.9, 9.4], [0.35, 2.25, 0], 32)
    rig.key({ color: '#e6fbff', power: 2.9, at: [-4, 8, 5], look: [0, 1.5, 0], span: 5 })
    rig.lamp('#8feaff', 14, [5, 4, -3], 18)
    const fire = rig.lamp('#ff9a4a', 0, [0, 1.4, 0.7], 9)
    rig.worktop(box(24, 0.4, 9, M.steelTop(), { at: [0, -0.2, -1], r: 0.06 }))
    // Trépied, toile métallique, bec à gaz
    const iron = M.gun('#59616a', 1)
    rig.add(mesh(new THREE.TorusGeometry(0.95, 0.05, 10, 60), iron, { at: [0, 1.72, 0], rot: [Math.PI / 2, 0, 0] }))
    for (const a of [0.5, 2.6, 4.7]) rig.add(tube([[Math.cos(a) * 0.95, 1.72, Math.sin(a) * 0.95], [Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25]], 0.045, iron))
    for (let i = -9; i <= 9; i++) {
      const w = 0.98
      rig.add(box(w * 2, 0.018, 0.018, iron, { at: [0, 1.78, i * 0.105], r: 0.005 }), box(0.018, 0.018, w * 2, iron, { at: [i * 0.105, 1.78, 0], r: 0.005 }))
    }
    const hot = mesh(new THREE.CircleGeometry(0.62, 40), M.glow('#ff5a1a', 2.2, { opacity: 0 }), { at: [0, 1.8, 0], rot: [-Math.PI / 2, 0, 0], cast: false })
    rig.add(hot)
    rig.add(lathe([[0, 0], [0.55, 0], [0.58, 0.06], [0.52, 0.16], [0.2, 0.24], [0.16, 0.3], [0.16, 0.92], [0.19, 0.94], [0.19, 1.02], [0.12, 1.02]], M.brass(), { seg: 48 }), cyl(0.21, 0.21, 0.2, M.chrome(), { at: [0, 0.46, 0], seg: 20 }))
    rig.add(tube([[0.5, 0.12, 0], [1.2, 0.1, 0.2], [2.0, 0.1, -0.5], [3.4, 0.12, -1.6]], 0.08, M.rubber('#b5562a')))
    // Robinet, tourné par la main
    const knob = group(cyl(0.2, 0.2, 0.22, M.plastic('#c22d1f'), { seg: 8 }), box(0.5, 0.1, 0.1, M.plastic('#c22d1f'), { at: [0, 0.12, 0] }))
    const valve = group(knob)
    valve.position.set(1.55, 0.42, 0.75)
    rig.add(valve, cyl(0.12, 0.16, 0.36, M.brass(), { at: [1.55, 0.18, 0.75] }))
    const arm = hold('pinch', group(), worker({ at: 0.24, roll: 0.75, tilt: 0.1, scale: 0.8 }))
    arm.position.copy(valve.position)
    rig.add(arm)
    // Flammes : cônes emboîtés, animés dans le shader
    const flameMat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader: `uniform float t; uniform float k; varying float h; varying vec3 n; varying vec3 v;
        void main(){ h = uv.y; vec3 p = position; float w = h * h;
          p.x += (sin(t * 17.0 + h * 7.0) * 0.06 + sin(t * 31.0 + h * 11.0) * 0.03) * w; p.z += cos(t * 21.0 + h * 8.0) * 0.05 * w;
          p.y *= 0.35 + k * 0.8; p.xz *= (0.75 + k * 0.45) * (1.0 + smoothstep(0.55, 1.0, h * (0.4 + k * 0.8)) * 1.6 * k);
          n = normalMatrix * normal; vec4 q = modelViewMatrix * vec4(p, 1.0); v = -q.xyz; gl_Position = projectionMatrix * q; }`,
      fragmentShader: `uniform float k; varying float h; varying vec3 n; varying vec3 v;
        void main(){ float f = abs(dot(normalize(n), normalize(v)));
          vec3 blue = vec3(0.1, 0.35, 1.5), hot = vec3(2.6, 1.0, 0.25);
          vec3 c = mix(blue, hot, smoothstep(0.25, 0.9, h) * k); float a = (0.25 + 0.75 * pow(1.0 - f, 1.4)) * (1.0 - smoothstep(0.55, 1.0, h)) * smoothstep(0.0, 0.06, h);
          gl_FragColor = vec4(c, a * (0.35 + k * 0.65)); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    })
    const flameGeo = (r, h) => {
      const g = new THREE.LatheGeometry([[0.13, 0], [r, 0.25], [r * 0.9, 0.5], [r * 0.5, 0.78], [0.01, 1]].map(([x, y]) => new THREE.Vector2(x, y * h)), 28)
      return g
    }
    for (const [r, h] of [[0.2, 0.95], [0.11, 0.6]]) {
      const f = mesh(flameGeo(r, h), flameMat, { at: [0, 1.0, 0], cast: false, receive: false })
      f.renderOrder = 7
      rig.add(f)
    }
    // Ballon, liquide, thermomètre, pince
    const R = 0.98
    const cy = 2.78
    const gl = M.glass()
    const ballon = lathe([...Array.from({ length: 26 }, (_, i) => { const a = -Math.PI / 2 + (i / 25) * 2.86; return [Math.max(0, Math.cos(a) * R), Math.sin(a) * R] }), [0.25, 1.15], [0.24, 1.9], [0.3, 1.96], [0.26, 1.98], [0.2, 1.9]], gl, { at: [0, cy, 0], cast: false })
    ballon.renderOrder = 6
    const soup = M.liquid('#d9cfa0', 0.9)
    const th = 1.5
    const liq = mesh(new THREE.SphereGeometry(R * 0.955, 48, 32, 0, 6.2832, th, Math.PI - th), soup, { at: [0, cy, 0], cast: true })
    liq.renderOrder = 2
    const top = surface(1, 1, () => [0, 0, 0], soup, {})
    top.geometry.dispose()
    top.geometry = new THREE.RingGeometry(0.001, R * 0.95 * Math.sin(th), 56, 12).rotateX(-Math.PI / 2)
    top.material = new THREE.MeshPhysicalMaterial({ color: '#e5dcb2', roughness: 0.1, clearcoat: 1 })
    top.position.set(0, cy + R * 0.955 * Math.cos(th), 0)
    top.renderOrder = 3
    rig.add(ballon, liq, top)
    rig.add(cyl(0.035, 0.035, 2.4, gl, { at: [0.06, cy + 1.05, 0], rot: [0, 0, -0.04] }), cyl(0.014, 0.014, 1.6, M.matte('#d3221a'), { at: [0.05, cy + 0.7, 0], rot: [0, 0, -0.04] }))
    rig.add(cyl(0.06, 0.06, 5.6, M.chrome(), { at: [-1.7, 2.8, -0.5] }), box(1.5, 0.14, 1.2, iron, { at: [-1.7, 0.07, -0.3] }), cyl(0.045, 0.045, 1.5, M.chrome(), { at: [-0.95, cy + 1.45, -0.25], rot: [0, 0.32, Math.PI / 2] }), mesh(new THREE.TorusGeometry(0.29, 0.05, 10, 36), M.rubber('#3a3f45'), { at: [0, cy + 1.45, 0], rot: [Math.PI / 2, 0, 0] }))
    // Bulles, vapeur
    const bub = scatter(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#fffbe8', transparent: true, opacity: 0.6, roughness: 0.05, clearcoat: 1 }), 70, () => ({}), { cast: false })
    bub.renderOrder = 4
    rig.add(bub)
    const B = Array.from({ length: 70 }, (_, i) => ({ p: Math.random(), a: i * 2.4, d: Math.sqrt((i % 23) / 23), s: 0.02 + Math.random() * 0.045 }))
    const steam = smoke(rig, 50)
    rig.backdrop((s) => clandestinSet(s), { blur: 3 })
    const p0 = top.geometry.attributes.position.array.slice()
    const cold = new THREE.Color(tones[0])
    const warm = new THREE.Color(tones[1])
    let turn = 0
    return {
      update({ temp, holding, hot: over }, dt) {
        const fireK = clamp(damp(flameMat.uniforms.k.value, holding ? 1 : 0.12, 9, dt))
        flameMat.uniforms.k.value = fireK
        flameMat.uniforms.t.value = rig.time
        fire.intensity = fireK * (9 + noise(rig.time * 14) * 7)
        hot.material.opacity = smooth((temp - 0.3) / 0.6) * 0.4
        turn = damp(turn, holding ? 1.2 : 0, 10, dt)
        knob.rotation.y = -turn
        arm.rotation.y = -turn * 0.35
        soup.color.copy(cold).lerp(warm, smooth((temp - 0.15) / 0.75))
        top.material.color.copy(soup.color).lerp(cold, 0.35)
        const boil = clamp((temp - 0.3) / 0.45)
        const pa = top.geometry.attributes.position
        for (let i = 0; i < pa.count; i++) pa.setY(i, (noise(p0[i * 3] * 6, p0[i * 3 + 2] * 6, rig.time * 5) - 0.5) * 0.2 * boil)
        pa.needsUpdate = true
        top.geometry.computeVertexNormals()
        B.forEach((b, i) => {
          b.p += dt * (0.5 + boil * 1.4) * (0.7 + (i % 5) * 0.12)
          if (b.p > 1) b.p = 0
          const y = -0.86 + b.p * 0.93
          const max = Math.sqrt(Math.max(0, 0.9 * 0.9 - y * y))
          const on = i / 70 < boil
          put(bub, i, [Math.cos(b.a) * b.d * max * 0.92, cy + y, Math.sin(b.a) * b.d * max * 0.92], [0, 0, 0], on ? b.s * (0.5 + b.p) : 0.0001)
        })
        if (Math.random() < dt * (2 + boil * 24)) steam.emit({ at: [(Math.random() - 0.5) * 0.2, cy + 2.05, 0], vel: [0.12 + (Math.random() - 0.5) * 0.3, 0.9 + boil * 0.6, 0], size: 0.35, grow: 3, alpha: 0.05 + boil * 0.22, life: 1.8, color: over ? '#8b7a63' : '#f2f7f8' })
        if (over) rig.shake(dt * 2.4)
        steam.step(dt)
      },
    }
  }
}

/* ---------- Balance ---------- */

export function scaleScene() {
  return (rig) => {
    rig.mood('clandestin', { intensity: 1.05 })
    rig.view([0.2, 5.3, 8.2], [0.1, 1.05, 0], 31)
    rig.key({ color: '#e6fbff', power: 2.9, at: [-4, 8, 4], look: [0, 0.8, 0], span: 5 })
    rig.lamp('#8feaff', 16, [5, 4, -3], 18)
    rig.worktop(box(24, 0.4, 9, M.steelTop(), { at: [0, -0.2, -1], r: 0.06 }))
    rig.add(box(3.3, 0.55, 3.2, M.plastic('#23282d', 0.35), { at: [0, 0.28, 0.25], r: 0.14 }), cyl(1.28, 1.28, 0.1, M.metal('#dfe5e9', 0.2), { at: [0, 0.66, -0.1], seg: 80 }), cyl(0.5, 0.6, 0.12, M.matte('#111315'), { at: [0, 0.56, -0.1] }))
    for (const x of [0.95, 1.3]) rig.add(cyl(0.12, 0.12, 0.05, M.plastic('#59636b'), { at: [x, 0.56, 1.52] }))
    const cv = document.createElement('canvas')
    cv.width = 320
    cv.height = 96
    const cx = cv.getContext('2d')
    const lcd = new THREE.CanvasTexture(cv)
    lcd.colorSpace = THREE.SRGBColorSpace
    lcd.userData.own = true
    rig.add(mesh(new THREE.PlaneGeometry(1.5, 0.45), new THREE.MeshBasicMaterial({ map: lcd }), { at: [-0.45, 0.562, 1.5], rot: [-Math.PI / 2, 0, 0], cast: false }))
    let shown = ''
    const show = (txt, color) => {
      if (shown === txt + color) return
      shown = txt + color
      cx.fillStyle = '#06231a'
      cx.fillRect(0, 0, 320, 96)
      cx.fillStyle = color
      cx.font = '700 66px ui-monospace, Menlo, monospace'
      cx.textAlign = 'right'
      cx.fillText(txt, 300, 72)
      lcd.needsUpdate = true
    }
    const white = new THREE.MeshStandardMaterial({ color: '#f5f4f0', roughness: 0.96 })
    // Coupelle en papier et tas qui monte
    rig.add(lathe([[0, 0.73], [0.85, 0.73], [1.05, 0.86], [1.07, 0.86], [0.86, 0.715], [0, 0.715]], M.matte('#e9e4d8', { side: THREE.DoubleSide }), { seg: 56 }).translateZ(-0.1))
    const heap = surface(56, 26, (u, v) => {
      const a = u * 6.2832
      const n = fbm(Math.cos(a) * v * 4 + 5, Math.sin(a) * v * 4 + 5, 2)
      return [Math.cos(a) * v * (0.94 + n * 0.12), ((1 - v) ** 1.25) * 0.95 + (n - 0.45) * 0.14 * (1 - v), -Math.sin(a) * v * (0.94 + n * 0.12)]
    }, white, { at: [0, 0.735, -0.1] })
    rig.add(heap)
    // Pelle inox et son contenu
    const steel = M.metal('#cfd7dc', 0.25)
    const scoop = group(
      surface(26, 20, (u, v) => {
        const a = (u - 0.5) * Math.PI * 1.05
        const w = 0.42 * (0.82 + v * 0.18)
        return [Math.sin(a) * w, 0.42 - Math.cos(a) * w, (v - 0.5) * 1.3]
      }, M.metal('#cfd7de', 0.25), {}),
      cyl(0.07, 0.09, 1.3, steel, { at: [0, 0.2, 1.25], rot: [Math.PI / 2, 0, 0] }),
      mesh(new THREE.CircleGeometry(0.36, 30, Math.PI, Math.PI), steel, { at: [0, 0.4, 0.64] }),
    )
    scoop.children[0].material = Object.assign(steel.clone(), { side: THREE.DoubleSide })
    const load = mesh(rock(4, 0.1, 4), white, { at: [0, 0.3, 0.05], scale: [0.34, 0.26, 0.56] })
    const palm = hold('grip', null, worker({ at: 0, scale: 0.85, tilt: 0 }))
    const wrist = group(palm)
    wrist.position.set(0, 0.2, 1.45)
    wrist.rotation.set(Math.PI / 2, 0, 0)
    const tool = group(scoop, load, wrist)
    tool.rotation.y = 1.75
    const pivot = group(tool)
    rig.add(pivot)
    // Sac de produit de coupe, ouvert
    rig.add(lathe([[0, 0], [0.75, 0], [0.86, 0.2], [0.82, 1.0], [0.88, 1.5], [0.98, 1.6], [0.9, 1.62], [0.8, 1.5], [0.74, 1.1], [0, 1.1]], M.cloth('#d8cdb5', '#a3967c', 40, 2), { at: [-3.1, 0, -1.1], soft: 60, seg: 40 }), mesh(rock(9, 0.12, 4), white, { at: [-3.1, 1.1, -1.1], scale: [0.72, 0.3, 0.72] }))
    const fall = grains(rig, rock(3, 0.4, 0), white, 340, { bounce: 0 })
    const dust = smoke(rig, 40)
    rig.backdrop((s) => clandestinSet(s), { blur: 3 })
    let tilt = 0
    let lvl = 0
    return {
      update({ level, holding, inside }, dt) {
        lvl = damp(lvl, level, holding ? 30 : 9, dt)
        const k = Math.cbrt(clamp(lvl, 0.0001, 1.05))
        heap.scale.set(0.2 + k * 0.66, k * 1.02, 0.2 + k * 0.66)
        heap.visible = lvl > 0.01
        tilt = damp(tilt, holding ? 0.52 : 0, 10, dt)
        pivot.position.set(0.6, 2.55 + noise(rig.time) * 0.05, 0.25)
        pivot.rotation.z = tilt + (holding ? Math.sin(rig.time * 34) * 0.018 : 0)
        load.scale.set(0.34, 0.26 * (1 - lvl * 0.5), 0.56 * (1 - lvl * 0.2))
        const o = pivot.localToWorld(V(-0.62, 0.12, 0.1))
        const peak = 0.735 + k * 0.95
        if (holding && tilt > 0.25) {
          for (let i = 0; i < 6; i++) fall.emit({ at: [o.x + (Math.random() - 0.5) * 0.18, o.y - Math.random() * 0.15, o.z + (Math.random() - 0.5) * 0.18], vel: [0.25 + (Math.random() - 0.5) * 0.2, -0.6, 0.1 + (Math.random() - 0.5) * 0.2], size: 0.016 + Math.random() * 0.026, life: 0.7, floor: lerp(0.78, peak, 0.8), drag: 0 })
          if (Math.random() < dt * 14) dust.emit({ at: [0, peak, 0], vel: [(Math.random() - 0.5) * 0.8, 0.25, (Math.random() - 0.5) * 0.6], size: 0.5, grow: 1.6, alpha: 0.14 })
        }
        show(`${(lvl * 100).toFixed(1)} g`, inside ? '#7dff9a' : '#ffb84a')
        fall.step(dt)
        dust.step(dt)
      },
    }
  }
}
