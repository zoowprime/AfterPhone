import * as THREE from 'three'
import { box, cyl, extrude, group, lathe, mesh, organic, put, rock, scatter, sd, surface, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { flames, grains, smoke } from '../engine/fx'
import { farmGround, farmSet } from '../engine/props'
import { drawn } from '../engine/textures'
import { V, clamp, damp, dampV, fbm, lerp, noise, rng, smooth } from '../engine/util'

/* FERME — compost (mélanger, retourner, ensacher) et fournil */

export const DUNG = ['#4a2f1b', '#5b3a22', '#3b2414', '#6a4528']
export const GREEN = ['#6f9a3a', '#88ad48', '#557f2e', '#a3b85a']
export const farmer = (o) => ({ glove: M.leather('#c08a4c', '#6b431f', 1.5), sleeve: ['#4a6a8f', '#2b4463'], ...o })
const plank = (w, h, d, o, seed = 0) => box(w, h, d, M.wood(['#b98a55', '#a97b49', '#c39761'][seed % 3], '#68441f', Math.max(1, Math.round(w / 2)), 0.4), { r: 0.025, ...o })

// Cour ou champ en fin d'après-midi
export function yard(rig, { ground = true, horizon = 0, barn = -9, straw = 260, look = [0, 1, 0], span = 6, set = true, color } = {}) {
  rig.mood('farm', { intensity: 0.75 })
  rig.key({ color: '#ffdfae', power: 3.5, at: [-5, 7.5, 5], look, span })
  if (ground) farmGround(rig, { straw, ...(color ? { color } : {}) })
  if (set) rig.backdrop((s) => farmSet(s, { horizon, barn }), { blur: 2.2 })
}

const leafGeo = () => {
  const g = new THREE.PlaneGeometry(1, 0.46, 4, 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const k = 1 - (x * 2) ** 2 * 0.86
    p.setXYZ(i, x, p.getY(i) * k, x * x * 0.5 + Math.abs(p.getY(i)) * 0.4)
  }
  g.computeVertexNormals()
  return g
}

// Panier d'osier tressé
export function basket(r = 0.9, h = 0.85) {
  const wick = M.cloth('#c8924f', '#6f4519', 26, 2)
  return group(
    lathe([[0, 0], [r * 0.72, 0], [r * 0.8, 0.08], [r * 0.98, h * 0.8], [r, h], [r * 0.93, h], [r * 0.9, h * 0.78], [r * 0.72, 0.12], [0, 0.1]], wick, { seg: 56 }),
    mesh(new THREE.TorusGeometry(r * 0.98, 0.065, 10, 60), wick, { at: [0, h, 0], rot: [Math.PI / 2, 0, 0] }),
    mesh(new THREE.TorusGeometry(r * 0.96, 0.05, 10, 40, Math.PI), wick, { at: [0, h, 0] }),
  )
}

/* ---------- 1. Mélanger ---------- */

export function compostMixScene() {
  return (rig) => {
    rig.view([0, 5.6, 10.6], [0, 1.45, 0], 33)
    yard(rig, { look: [0, 1, 0], span: 7 })
    // Bac à claire-voie : on voit monter les couches
    const W = 3
    const D = 1.9
    const HGT = 2.1
    for (let i = 0; i < 4; i++) {
      const y = 0.25 + i * 0.54
      rig.add(plank(W + 0.24, 0.3, 0.1, { at: [0, y, D / 2 + 0.06] }, i), plank(W + 0.24, 0.3, 0.1, { at: [0, y, -D / 2 - 0.06] }, i + 1), plank(0.1, 0.3, D, { at: [-W / 2 - 0.06, y, 0] }, i), plank(0.1, 0.3, D, { at: [W / 2 + 0.06, y, 0] }, i + 2))
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) rig.add(plank(0.2, 2.35, 0.2, { at: [x * (W / 2 + 0.06), 1.15, z * (D / 2 + 0.1)] }))
    const MAX = 44
    const strata = scatter(new THREE.BoxGeometry(1, 1, 1, 1, 1, 1), M.soil('#ffffff', '#b8b0a4', 2), MAX, () => ({}))
    rig.add(strata)
    const r = rng(4)
    const lumps = scatter(rock(3, 0.17, 2), new THREE.MeshStandardMaterial({ roughness: 1 }), 170, () => ({}))
    const pos = Array.from({ length: 170 }, () => [(r() - 0.5) * W * 0.94, (r() - 0.5) * D * 0.92, r() * 6, 0.06 + r() * 0.1])
    const chaff = scatter(leafGeo(), new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), 150, () => ({}))
    const pos2 = Array.from({ length: 150 }, () => [(r() - 0.5) * W * 0.94, (r() - 0.5) * D * 0.92, r() * 6, 0.16 + r() * 0.14])
    rig.add(lumps, chaff)
    const col = new THREE.Color()

    // Brouette qui bascule vers le bac (pivot près de la roue)
    const steel = new THREE.MeshPhysicalMaterial({ color: '#3f7f55', roughness: 0.45, clearcoat: 0.5, metalness: 0.2 })
    const tray = surface(24, 12, (u, v) => {
      const a = u * Math.PI * 2
      const k = 0.62 + v * 0.42
      const sq = (t) => Math.sign(t) * Math.abs(t) ** 0.5
      return [sq(Math.cos(a)) * 1.15 * k, v * 0.85, sq(Math.sin(a)) * 0.72 * k]
    }, Object.assign(steel, { side: THREE.DoubleSide }), {})
    const heap = mesh(rock(6, 0.16, 4), M.soil('#6b4527', '#2a170a', 1.5), { at: [0, 0.75, 0], scale: [1.05, 0.55, 0.66] })
    const wheel = group(mesh(new THREE.TorusGeometry(0.36, 0.11, 14, 40), M.rubber()), cyl(0.27, 0.27, 0.1, M.metal('#c9cfd2', 0.4), { rot: [Math.PI / 2, 0, 0] }))
    wheel.position.set(1.15, -0.05, 0)
    const barrow = group(group(tray, mesh(new THREE.CircleGeometry(0.7, 24), steel, { rot: [-Math.PI / 2, 0, 0], at: [0, 0.01, 0], scale: [1.05, 0.65, 1] }), heap), wheel, ...[-0.4, 0.4].flatMap((z) => [tube([[1.15, -0.05, z * 0.35], [0.4, 0.02, z], [-1.2, 0.2, z], [-2.5, 0.4, z * 1.25]], 0.055, M.wood()), tube([[-0.8, 0.1, z], [-1.0, -0.42, z * 1.05]], 0.045, M.gun())]))
    barrow.children[0].position.x = -0.35
    const bp = group(barrow)
    bp.position.set(-2.35, 1.75, 0.15)
    barrow.position.set(-1.15, 0.05, 0)
    rig.add(bp)
    // Rampe
    rig.add(plank(3.6, 0.12, 1.3, { at: [-3.7, 1.02, 0.15], rot: [0, 0, 0.24] }), plank(0.2, 1.2, 1.2, { at: [-2.4, 0.6, 0.15] }))
    const palm = hold('grip', null, farmer({ at: 0, roll: 1.2, scale: 0.9 }))
    palm.position.set(-3.5, 0.52, 0.55)
    palm.rotation.set(0, 0, Math.PI / 2)
    barrow.add(palm)

    // Cageot de déchets verts, versé à droite
    const crate = group()
    for (let i = 0; i < 3; i++) for (const z of [-0.72, 0.72]) crate.add(plank(2, 0.25, 0.07, { at: [0, 0.16 + i * 0.34, z] }, i))
    for (let i = 0; i < 3; i++) for (const x of [-1, 1]) crate.add(plank(0.07, 0.25, 1.4, { at: [x, 0.16 + i * 0.34, 0] }, i + 1))
    crate.add(plank(2, 0.06, 1.4, { at: [0, 0.03, 0] }))
    crate.add(scatter(leafGeo(), new THREE.MeshStandardMaterial({ roughness: 0.65, side: THREE.DoubleSide }), 240, (i) => ({ at: [(r() - 0.5) * 1.9, 0.6 + r() * 0.65, (r() - 0.5) * 1.35], rot: [r() * 6, r() * 6, r() * 6], scale: 0.35 + r() * 0.28, color: GREEN[i % 4] })))
    const cHand = hold('grip', null, farmer({ at: 0, roll: 2.6, scale: 0.95 }))
    cHand.position.set(1.05, 0.92, 0.35)
    cHand.rotation.x = Math.PI / 2
    crate.add(cHand)
    crate.position.set(1.05, 0, 0)
    const cp = group(crate)
    cp.position.set(1.95, 2.55, 0.15)
    rig.add(cp)
    const dung = grains(rig, rock(2, 0.4, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), 200, { bounce: 0.1 })
    const green = grains(rig, leafGeo(), new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), 200, { gravity: 6, bounce: 0 })
    const dust = smoke(rig, 30)
    let a = 0
    let b = 0.3
    let lvl = 0.12
    return {
      update({ holding, idle, level, layers }, dt) {
        a = damp(a, holding && !idle ? 0.62 : 0, 7, dt)
        b = damp(b, holding || idle ? 0.05 : 0.72, 7, dt)
        bp.rotation.z = -a
        heap.position.x = a * 0.35
        cp.rotation.z = b
        lvl = damp(lvl, level, 5, dt)
        const top = 0.08 + HGT * lvl
        const n = Math.max(1, layers.length)
        for (let i = 0; i < MAX; i++) {
          if (i < n) {
            const h = (HGT * lvl) / n
            put(strata, i, [0, 0.08 + h * (i + 0.5), 0], [0, 0, 0], [W - 0.03, h * 1.02, D - 0.02])
            strata.setColorAt(i, col.set(layers[i] || DUNG[0]))
          } else put(strata, i, [0, -99, 0], [0, 0, 0], 0.001)
        }
        strata.instanceColor.needsUpdate = true
        const last = layers.slice(-12)
        const share = last.filter((c) => DUNG.includes(c)).length / (last.length || 1)
        pos.forEach((p, i) => {
          put(lumps, i, [p[0], top + 0.02 + fbm(p[0] * 1.4, p[1] * 1.4, 3) * 0.24, p[1]], [p[2], p[2] * 2, 0], p[3] * (i / 170 < 0.35 + share * 0.65 ? 1 : 0.001))
          lumps.setColorAt(i, col.set(DUNG[i % 4]))
        })
        pos2.forEach((p, i) => {
          put(chaff, i, [p[0], top + 0.08 + fbm(p[0] * 1.4, p[1] * 1.4, 3) * 0.24, p[1]], [-1.4 + Math.sin(p[2]) * 0.6, p[2], p[2]], p[3] * (i / 150 < 1.05 - share ? 1.4 : 0.001))
          chaff.setColorAt(i, col.set(GREEN[i % 4]))
        })
        lumps.instanceColor.needsUpdate = chaff.instanceColor.needsUpdate = true
        if (!idle) {
          if (holding && a > 0.3) for (let i = 0; i < 4; i++) dung.emit({ at: [-1.75 + Math.random() * 0.3, 2.05 - Math.random() * 0.2, (Math.random() - 0.5) * 0.9 + 0.15], vel: [1.6 + Math.random() * 1.2, 0.3, (Math.random() - 0.5) * 0.6], size: 0.05 + Math.random() * 0.08, color: DUNG[i % 4], floor: top, life: 0.9 })
          if (!holding && b > 0.35) for (let i = 0; i < 4; i++) green.emit({ at: [1.75 - Math.random() * 0.3, 2.75 - Math.random() * 0.2, (Math.random() - 0.5) * 1.1 + 0.15], vel: [-1.5 - Math.random() * 1.2, 0.2, (Math.random() - 0.5) * 0.6], size: 0.2 + Math.random() * 0.12, color: GREEN[i % 4], floor: top, life: 1.1 })
          if (Math.random() < dt * 9) dust.emit({ at: [(Math.random() - 0.5) * 1.6, top + 0.2, 0.3], vel: [(Math.random() - 0.5) * 0.5, 0.4, 0.2], size: 0.9, grow: 1.5, alpha: 0.12, color: '#d9bd92' })
        }
        dung.step(dt)
        green.step(dt)
        dust.step(dt)
      },
    }
  }
}

/* ---------- 2. Retourner le tas ---------- */

export const HEAP_H = 1.1
export function compostTurnScene(p) {
  return (rig) => {
    rig.view([0, 6.6, 9.4], [0.1, 0.95, 0.1], 33)
    yard(rig, { look: [0, 0.6, 0], span: 6.5, straw: 420 })
    const H = 1.75
    const R = 3
    const hAt = (x, z) => {
      const d = Math.hypot(x, z * 1.15) / R
      return Math.max(0, 1 - d ** 2.1) * H * (0.86 + fbm(x * 1.1 + 5, z * 1.1 + 5, 1) * 0.3) + (fbm(x * 4, z * 4, 6) - 0.45) * 0.22 * clamp(1.1 - d)
    }
    const dirt = M.soil('#7a5232', '#28160a', 3).clone()
    rig.add(surface(90, 40, (u, v) => {
      const a = u * Math.PI * 2
      const x = Math.cos(a) * v * R * 1.04
      const z = -Math.sin(a) * v * R * 0.92
      return [x, hAt(x, z) - 0.02 - (v > 0.97 ? 0.1 : 0), z]
    }, dirt))
    const r = rng(42)
    const on = (k) => {
      const a = r() * 6.283
      const d = Math.sqrt(r()) * R * k
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d * 0.87
      return [x, hAt(x, z), z]
    }
    const bits = [
      [scatter(rock(5, 0.17, 2), new THREE.MeshStandardMaterial({ roughness: 1 }), 520, (i) => ({ color: DUNG[i % 4] })), 520, 1, () => 0.05 + r() * 0.1],
      [scatter(new THREE.CylinderGeometry(0.014, 0.016, 0.62, 5), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 420, (i) => ({ color: ['#dcbf72', '#c9a552', '#b58d3e'][i % 3] })), 420, 1.12, () => 0.7 + r() * 0.7],
      [scatter(leafGeo(), new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), 170, (i) => ({ color: [...GREEN, '#a8803f'][i % 5] })), 170, 1.05, () => 0.2 + r() * 0.16],
    ].map(([m, n, k, s]) => {
      rig.add(m)
      return { m, list: Array.from({ length: n }, () => ({ at: on(k), rot: [r() * 6, r() * 6, r() * 6], s: s(), kick: 0 })) }
    })
    // Fourche à quatre dents
    const iron = M.metal('#b7bfc4', 0.35)
    const tines = [-1.5, -0.5, 0.5, 1.5].map((k) => tube([[k * 0.17, 0, 0.12], [k * 0.175, 0.45, 0.0], [k * 0.16, 0.95, 0.03], [k * 0.06, 1.18, 0.06]], 0.026, iron, { n: 24, seg: 8 }))
    const fork = group(...tines, cyl(0.075, 0.09, 0.4, iron, { at: [0, 1.32, 0.06] }), cyl(0.07, 0.075, 4.4, M.wood('#c39455', '#7a4f26', 0.4, 2), { at: [0, 3.6, 0.06] }))
    const tool = hold('grip', fork, farmer({ at: 3.5, roll: 2.6, scale: 1.05 }))
    const low = hold('grip', group(), farmer({ at: 2.15, roll: -2.5, scale: 1.05, left: true, flip: true }))
    tool.add(low)
    rig.add(tool)
    // Thermomètre à cadran, sonde plantée dans le tas
    const face = drawn(512, 512, (c) => {
      const ang = (v) => Math.PI * (0.75 + ((v - p.min) / (p.max - p.min)) * 1.5)
      c.fillStyle = '#fbf6e8'
      c.fillRect(0, 0, 512, 512)
      for (const [a, b, k] of [[p.min, p.low, '#5fa3d6'], [p.low, p.high, '#4bb551'], [p.high, p.max, '#e2492c']]) {
        c.strokeStyle = k
        c.lineWidth = 40
        c.beginPath()
        c.arc(256, 256, 196, ang(a), ang(b))
        c.stroke()
      }
      c.strokeStyle = c.fillStyle = '#25241f'
      c.font = '700 38px Arial'
      c.textAlign = 'center'
      for (let v = p.min; v <= p.max; v += 5) {
        const a = ang(v)
        const big = v % 10 === 0
        c.lineWidth = big ? 8 : 4
        c.beginPath()
        c.moveTo(256 + Math.cos(a) * 172, 256 + Math.sin(a) * 172)
        c.lineTo(256 + Math.cos(a) * (big ? 146 : 156), 256 + Math.sin(a) * (big ? 146 : 156))
        c.stroke()
        if (big) c.fillText(String(v), 256 + Math.cos(a) * 112, 270 + Math.sin(a) * 112)
      }
      c.fillText('°C', 256, 400)
    })
    const needle = group(box(0.045, 0.62, 0.02, M.matte('#c3271c'), { at: [0, 0.24, 0], r: 0.006 }), cyl(0.07, 0.07, 0.04, M.gun(), { rot: [Math.PI / 2, 0, 0] }))
    needle.position.z = 0.1
    const dial = group(cyl(0.86, 0.86, 0.18, M.chrome(), { rot: [Math.PI / 2, 0, 0], seg: 64 }), mesh(new THREE.CircleGeometry(0.78, 64), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 }), { at: [0, 0, 0.092] }), needle, mesh(new THREE.SphereGeometry(1.7, 40, 10, 0, 6.3, 0, 0.48), M.glass('#ffffff', 0.05, 0.35), { rot: [Math.PI / 2, 0, 0], at: [0, 0, -1.33], cast: false }))
    dial.position.set(-4.05, 2.7, -0.5)
    dial.rotation.set(-0.34, 0.3, 0)
    rig.add(dial, tube([[-3.95, 1.95, -0.55], [-3.3, 1.3, -0.4], [-2.0, 0.7, -0.2]], 0.05, M.chrome()))
    const guide = mesh(new THREE.TorusGeometry(1.75, 0.022, 6, 90), M.glow('#fff0c8', 1.1, { opacity: 0.55, depthTest: false }), { at: [0, HEAP_H, 0], rot: [Math.PI / 2, 0, 0], cast: false, receive: false })
    rig.add(guide)
    const steam = smoke(rig, 90)
    const toss = grains(rig, rock(7, 0.4, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), 220)
    const heat = rig.lamp('#ff6a2a', 0, [0, 2.4, 1.4], 8)
    const T = V()
    const prev = V()
    return {
      height: HEAP_H,
      update({ temp, pointer, speed, idle }, dt) {
        const k = clamp((temp - p.high) / 14)
        const c = clamp((p.low - temp) / 18)
        dirt.color.setRGB(1 + k * 0.7, 1 - k * 0.12 - c * 0.12, 1 - k * 0.35 + c * 0.12)
        heat.intensity = k * 9
        needle.rotation.z = Math.PI * (0.75 - ((damp(this.shown ?? temp, temp, 8, dt) - p.min) / (p.max - p.min)) * 1.5)
        this.shown = damp(this.shown ?? temp, temp, 8, dt)
        // Dents dans le tas : elles suivent le relief
        const d = Math.min(1, 2.3 / (Math.hypot(pointer.x, pointer.z) || 1))
        T.set(pointer.x * d, 0, pointer.z * d)
        T.y = hAt(T.x, T.z) - 0.22 + (idle ? 0.9 : 0)
        prev.copy(tool.position)
        dampV(tool.position, T, 22, dt)
        tool.rotation.set(0.42 - T.z * 0.08, -T.x * 0.12, -0.2 - T.x * 0.13)
        const move = prev.distanceTo(tool.position)
        for (const { m, list } of bits) {
          list.forEach((b, i) => {
            const e = Math.hypot(b.at[0] - T.x, b.at[2] - T.z)
            if (e < 0.75 && move > 0.01) b.kick = Math.min(1, b.kick + move * 2.4 * (1 - e))
            if (b.kick > 0.002 || !m.userData.ready) {
              b.rot[0] += b.kick * dt * 7
              put(m, i, [b.at[0], b.at[1] + b.kick * 0.32, b.at[2]], b.rot, b.s)
              b.kick = damp(b.kick, 0, 4.5, dt)
            }
          })
          m.userData.ready = true
        }
        const fast = clamp(speed / p.target, 0, 2)
        if (!idle && fast > 0.45) for (let i = 0; i < 3 * fast; i++) toss.emit({ at: [T.x + (Math.random() - 0.5) * 0.6, T.y + 0.4, T.z + (Math.random() - 0.5) * 0.5], vel: [(Math.random() - 0.5) * 2.4, 1.6 + Math.random() * 2, (Math.random() - 0.5) * 2.4], size: 0.03 + Math.random() * 0.06, color: Math.random() < 0.75 ? DUNG[i % 4] : '#d2b060', floor: Math.max(0, T.y - 0.1), life: 1 })
        if (Math.random() < dt * clamp((temp - 40) / 24, 0.05, 1.6) * 34) {
          const a = Math.random() * 6.283
          const q = Math.sqrt(Math.random()) * 2.3
          const x = Math.cos(a) * q
          const z = Math.sin(a) * q
          steam.emit({ at: [x, hAt(x, z) + 0.1, z], vel: [0.25, 0.75, 0], size: 0.8, grow: 2.4, alpha: 0.12 + clamp((temp - 45) / 30) * 0.24, life: 2.4 })
        }
        guide.material.opacity = idle ? 0.2 : 0.4 + Math.sin(rig.time * 5) * 0.12
        steam.step(dt)
        toss.step(dt)
      },
    }
  }
}

/* ---------- 3. Ensacher ---------- */

const jute = () => M.cloth('#cdab72', '#84643a', 70, 3)
function sackShape(closed) {
  const rows = 40
  return surface(56, rows, (u, v) => {
    const a = u * Math.PI * 2
    const y = 1 - v
    let k = 0.86 + Math.sin(Math.min(1, y * 1.15) * Math.PI) * 0.2
    if (closed && y > 0.74) k *= y < 0.86 ? lerp(1, 0.2, smooth((y - 0.74) / 0.12)) : lerp(0.2, 0.46, smooth((y - 0.86) / 0.14))
    if (y < 0.06) k *= 0.88 + y * 2
    if (v > 0.965) k *= (1 - v) / 0.035
    const fold = Math.sin(a * 9 + y * 5) * 0.022 * (0.4 + y) + (closed && y > 0.7 ? Math.sin(a * 16) * 0.05 * k : 0)
    const sq = 1 + 0.07 * Math.cos(a * 4)
    const w = (fbm(Math.cos(a) * 1.6 + 4, y * 2.4, Math.sin(a) * 1.6 + 4) - 0.45) * 0.16
    return [Math.cos(a) * (k * sq + fold + w) * 0.8, y * 2, -Math.sin(a) * (k * sq + fold + w) * 0.62]
  }, jute())
}
const stamp = () =>
  drawn(512, 384, (c) => {
    c.clearRect(0, 0, 512, 384)
    c.fillStyle = 'rgba(52,34,14,.86)'
    c.textAlign = 'center'
    c.font = '900 92px Arial'
    c.fillText('ENGRAIS', 256, 150)
    c.font = '700 40px Arial'
    c.fillText('COMPOST · 25 KG', 256, 214)
    c.lineWidth = 9
    c.strokeStyle = 'rgba(52,34,14,.8)'
    c.strokeRect(20, 48, 472, 206)
    c.globalCompositeOperation = 'destination-out'
    const r = rng(3)
    for (let i = 0; i < 900; i++) c.fillRect(r() * 512, r() * 384, 1 + r() * 6, 1 + r() * 2)
  })
function sack(closed) {
  const print = surface(20, 8, (u, v) => {
    const a = -Math.PI / 2 + (u - 0.5) * 1.5
    const y = 1.5 - v * 0.95
    return [Math.cos(a) * 0.87, y, -Math.sin(a) * 0.69]
  }, new THREE.MeshStandardMaterial({ map: stamp(), transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4 }), { cast: false })
  return group(
    sackShape(closed),
    print,
    closed ? mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 30), M.cloth('#efe2b8', '#a98f55', 20, 1), { at: [0, 1.72, 0], rot: [Math.PI / 2, 0, 0] }) : mesh(new THREE.TorusGeometry(0.74, 0.05, 8, 48), jute(), { at: [0, 2, 0], rot: [Math.PI / 2, 0, 0], scale: [0.92, 0.74, 1] }),
  )
}

export function compostBagScene(count = 6) {
  return (rig) => {
    rig.view([0.2, 4.1, 11.2], [0, 2.15, 0], 33)
    yard(rig, { look: [0, 1, 0], span: 7 })
    const iron = M.steel('#b4bdc0', 0.45)
    // Trémie sur pieds, goulotte
    const funnel = surface(48, 10, (u, v) => {
      const a = u * Math.PI * 2 + Math.PI / 4
      const k = lerp(1.9, 0.34, v)
      const sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
      const m = lerp(sq, 1, v)
      return [Math.cos(a) * k * m, lerp(5.3, 3.5, v), -Math.sin(a) * k * m * 0.8]
    }, Object.assign(iron.clone(), { side: THREE.DoubleSide }))
    rig.add(funnel, cyl(0.34, 0.34, 0.5, iron, { at: [0, 3.3, 0], open: true }), box(3.9, 0.16, 0.1, iron, { at: [0, 5.3, 1.53] }), ...[-1.8, 1.8].flatMap((x) => [-1.2, 1.2].map((z) => box(0.14, 5.4, 0.14, M.gun('#59616a'), { at: [x, 2.65, z] }))), box(3.7, 0.12, 0.12, M.gun('#59616a'), { at: [0, 3.55, -1.2] }))
    const r = rng(8)
    rig.add(scatter(rock(4, 0.17, 2), new THREE.MeshStandardMaterial({ roughness: 1 }), 170, (i) => ({ at: [(r() - 0.5) * 3.4, 5.15 + r() * 0.35, (r() - 0.5) * 2.5], rot: [r() * 6, r() * 6, 0], scale: 0.12 + r() * 0.14, color: DUNG[i % 4] })))
    // Vanne tenue à la main
    const gate = group(box(0.95, 0.06, 0.6, M.metal('#cfd6da', 0.25)), cyl(0.05, 0.05, 0.9, M.chrome(), { at: [0.9, 0, 0], rot: [0, 0, Math.PI / 2] }), cyl(0.12, 0.12, 0.5, M.plastic('#c22d1f'), { at: [1.35, 0, 0], rot: [Math.PI / 2, 0, 0] }))
    gate.position.set(0, 3.05, 0)
    const palm = hold('grip', null, farmer({ at: 0, roll: 2.6, scale: 0.9 }))
    palm.rotation.x = Math.PI / 2
    palm.position.set(1.35, 0, 0)
    gate.add(palm)
    rig.add(gate)
    // Bascule : plateau, colonne, cadran 0–35 kg
    const SY = 0.36
    rig.add(box(2.5, 0.14, 2, M.steel('#c4cbce', 0.5), { at: [0, SY - 0.07, 0] }), box(2.2, 0.24, 1.7, M.gun('#59616a'), { at: [0, 0.12, 0] }))
    const face = drawn(512, 512, (c) => {
      const ang = (kg) => Math.PI * (0.8 + (kg / 35) * 1.4)
      c.fillStyle = '#fcf7ea'
      c.fillRect(0, 0, 512, 512)
      c.strokeStyle = '#4bb551'
      c.lineWidth = 44
      c.beginPath()
      c.arc(256, 256, 198, ang(24.3), ang(25.7))
      c.stroke()
      c.strokeStyle = c.fillStyle = '#25241f'
      c.textAlign = 'center'
      c.font = '700 40px Arial'
      for (let k = 0; k <= 35; k++) {
        const a = ang(k)
        const big = k % 5 === 0
        c.lineWidth = big ? 8 : 3
        c.beginPath()
        c.moveTo(256 + Math.cos(a) * 222, 256 + Math.sin(a) * 222)
        c.lineTo(256 + Math.cos(a) * (big ? 184 : 200), 256 + Math.sin(a) * (big ? 184 : 200))
        c.stroke()
        if (big) c.fillText(String(k), 256 + Math.cos(a) * 146, 270 + Math.sin(a) * 146)
      }
      c.fillText('kg', 256, 390)
    })
    const needle = group(box(0.045, 0.78, 0.02, M.matte('#c3271c'), { at: [0, 0.3, 0], r: 0.006 }), cyl(0.07, 0.07, 0.04, M.gun(), { rot: [Math.PI / 2, 0, 0] }))
    needle.position.z = 0.12
    const dial = group(cyl(1, 1, 0.2, M.plastic('#b9352a', 0.3), { rot: [Math.PI / 2, 0, 0], seg: 64 }), mesh(new THREE.CircleGeometry(0.88, 64), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 }), { at: [0, 0, 0.105] }), needle)
    dial.position.set(3.3, 2.2, 0.35)
    dial.rotation.y = -0.22
    rig.add(dial, box(0.2, 1.4, 0.2, M.gun('#59616a'), { at: [3.3, 0.6, 0.25] }), box(2.2, 0.12, 0.16, M.gun('#59616a'), { at: [2.2, 0.1, 0.2] }))
    // Palette et sacs finis
    for (let i = 0; i < 5; i++) rig.add(plank(3, 0.1, 0.34, { at: [-4, 0.34, -0.9 + i * 0.46] }, i))
    for (const x of [-5.2, -4, -2.8]) rig.add(plank(0.3, 0.26, 2.2, { at: [x, 0.15, 0] }))
    const open = sack(false)
    const fillTop = mesh(rock(3, 0.14, 3), M.soil('#6b4527', '#2a170a', 1.2), { scale: [0.62, 0.16, 0.46] })
    const tied = Array.from({ length: count }, () => {
      const s = sack(true)
      s.visible = false
      rig.add(s)
      return s
    })
    rig.add(open, fillTop)
    const slot = (i) => ({ at: V(-4.6 + (i % 2) * 1.3, 0.72 + Math.floor(i / 2) * 0.66, 0.95 - 0.1 * Math.floor(i / 2)), turn: (i % 2 ? 1 : -1) * 0.06 })
    const stream = grains(rig, rock(2, 0.4, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), 320, { bounce: 0.05 })
    const dust = smoke(rig, 40)
    let g = 0
    let kg = 0
    return {
      mouth: () => rig.project(V(0, 3, 0.6)),
      burst() {
        rig.shake(0.7)
        for (let i = 0; i < 60; i++) stream.emit({ at: [(Math.random() - 0.5) * 0.8, 2.6, (Math.random() - 0.5) * 0.7], vel: [(Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 3 + 1], size: 0.06 + Math.random() * 0.08, color: DUNG[i % 4], life: 1.8 })
      },
      update({ fill, filling, moving, sacks }, dt) {
        g = damp(g, filling ? 1 : 0, 16, dt)
        gate.position.x = g * 0.7
        kg = damp(kg, filling ? fill * 25 : 0, filling ? 30 : 7, dt)
        needle.rotation.z = Math.PI * (0.7 - (Math.min(35, kg) / 35) * 1.4)
        const f = clamp(fill, 0, 1.3)
        open.visible = moving < 0
        const sy = 0.62 + Math.min(1, f) * 0.38
        const sx = 0.78 + Math.min(1.15, f) * 0.22
        open.position.set(Math.sin(rig.time * 40) * 0.006 * g, SY, 0)
        open.scale.set(sx, sy, sx)
        fillTop.visible = open.visible && f > 0.03
        fillTop.position.set(0, SY + 0.12 + Math.min(1.05, f) * 1.72, 0)
        tied.forEach((s, i) => {
          const o = sacks[i]
          s.visible = !!o
          if (!o) return
          const k = i === sacks.length - 1 && moving >= 0 ? smooth(moving) : 1
          const to = slot(i)
          const size = 0.78 + Math.min(1.1, o.fill) * 0.22
          s.scale.set(size, size, size)
          s.position.set(lerp(0, to.at.x, k), lerp(SY, to.at.y, k) + Math.sin(k * Math.PI) * 1.1, lerp(0, to.at.z, k))
          s.rotation.set(-Math.PI / 2 * k, to.turn * k, 0)
        })
        if (filling) {
          const floor = SY + 0.2 + Math.min(1.1, f) * 1.75
          for (let i = 0; i < 7; i++) stream.emit({ at: [(Math.random() - 0.5) * 0.42, 3.05 - Math.random() * 0.25, (Math.random() - 0.5) * 0.42], vel: [(Math.random() - 0.5) * 0.3, -2.4, (Math.random() - 0.5) * 0.3], size: 0.04 + Math.random() * 0.075, color: DUNG[i % 4], floor, life: 0.6, drag: 0 })
          if (Math.random() < dt * 12) dust.emit({ at: [(Math.random() - 0.5) * 0.8, floor + 0.2, 0.4], vel: [(Math.random() - 0.5) * 0.9, 0.4, 0.5], size: 0.7, grow: 1.6, alpha: 0.16, color: '#c9a77a' })
        }
        stream.step(dt)
        dust.step(dt)
      },
    }
  }
}

/* ---------- Fournil ---------- */

const loafC = (b) => (b < 1 ? new THREE.Color('#f4e4bd').lerp(new THREE.Color('#c57a2c'), b ** 1.3) : new THREE.Color('#c57a2c').lerp(new THREE.Color('#1c100a'), clamp((b - 1) / 0.42)))
function loaf(seed) {
  const f = (x, y, z) => {
    let d = sd.ellipsoid(x, y, z, [0, 0.12, 0], [0.62, 0.36, 0.4])
    d = sd.smax(d, -(y + 0.1), 0.1)
    // Grignes : trois entailles ouvertes par la cuisson
    for (const k of [-0.3, 0, 0.3]) {
      const u = (x - k) * 0.86 + z * 0.5
      const w = Math.abs(u) - 0.035
      if (y > 0.2) d = sd.smax(d, -Math.max(w, 0.42 - y, Math.abs(z) - 0.27), 0.07)
    }
    return d + (fbm(x * 5 + seed, y * 5, z * 5 + seed) - 0.45) * 0.045
  }
  const crumb = (x, y, z) => Math.min(...[-0.3, 0, 0.3].map((k) => Math.abs((x - k) * 0.86 + z * 0.5)))
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, vertexColors: true, normalMap: M.wood().normalMap, normalScale: new THREE.Vector2(0.12, 0.12) })
  const m = organic(f, [-0.8, -0.3, -0.6], [0.8, 0.7, 0.6], 0.036, mat, {
    uv: 1.2,
    color: (x, y, z, up) => {
      const flour = clamp(fbm(x * 9 + seed, z * 9, y * 9) * 1.6 - 0.45) * clamp(up * 1.3)
      const c = (y > 0.2 && crumb(x, y, z) < 0.05 ? 1.32 : 0.8 + up * 0.2) + flour * 0.35
      return [c, c * (1 + flour * 0.08), c * (1 + flour * 0.3)]
    },
  })
  return { m, mat }
}

export const LOAF_X = [-2.1, -0.7, 0.7, 2.1]
export function ovenScene(n = 4) {
  return (rig) => {
    rig.view([0, 4.5, 10.2], [0, 1.92, 0], 33)
    yard(rig, { ground: false, look: [0, 1.5, 1], span: 6.5, horizon: 1.2, barn: null })
    const Y = 1.35
    const Z = 0
    // Façade en briques percée d'une voûte
    const arch = (w, h, base) => {
      const out = [[-w, base]]
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI - (i / 24) * Math.PI
        out.push([Math.cos(a) * w, base + 0.7 + Math.sin(a) * (h - 0.7)])
      }
      out.push([w, base])
      return out
    }
    const uvScale = (m, k) => {
      const uv = m.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k)
      return m
    }
    rig.add(uvScale(extrude([[-7.6, -0.6], [7.6, -0.6], [7.6, 6], [-7.6, 6]], 0.7, M.brick(), { bevel: 0.02, holes: [arch(3.1, 2.15, Y)], at: [0, 0, Z - 0.35] }), 0.34))
    // Claveaux autour de l'ouverture
    for (let i = 0; i <= 22; i++) {
      const a = Math.PI - (i / 22) * Math.PI
      const shade = ['#b9613f', '#a85234', '#c4704c'][i % 3]
      rig.add(box(0.36, 0.58, 0.5, M.stone(shade, '#5a2817', 0.6), { at: [Math.cos(a) * 3.36, Y + 0.7 + Math.sin(a) * 1.72, Z + 0.02], rot: [0, 0, a - Math.PI / 2 + (Math.cos(a) * 0.16)], r: 0.04 }))
    }
    // Intérieur : voûte noircie, sole, braises
    const soot = M.brick().clone()
    soot.color = new THREE.Color('#8f6a58')
    soot.side = THREE.BackSide
    rig.add(uvScale(mesh(new THREE.CylinderGeometry(3.1, 3.1, 4.6, 48, 1, true, -Math.PI / 2, Math.PI), soot, { at: [0, Y + 0.45, Z - 2.9], rot: [-Math.PI / 2, 0, 0], scale: [1, 1, 0.56], cast: false }), 3))
    rig.add(mesh(new THREE.PlaneGeometry(6.4, 2.6), M.matte('#1d0f09'), { at: [0, Y + 1.1, Z - 4.4], cast: false }))
    rig.add(box(6.3, 0.2, 5, M.stone('#8d7866', '#3f3128', 3), { at: [0, Y - 0.1, Z - 2.7], r: 0.02 }))
    rig.add(box(8.4, 0.34, 1.5, M.stone('#b3a998', '#6b6357', 2.5), { at: [0, Y - 0.17, Z + 0.7], r: 0.06 }))
    for (const x of [-3.2, 3.2]) rig.add(uvScale(box(0.24, 1.5, 4.6, M.brick(), { at: [x, Y + 0.4, Z - 2.9] }), 1.4))
    const base = extrude([[-4.1, -0.6], [4.1, -0.6], [4.1, 1.1], [-4.1, 1.1]], 1.1, M.brick(), { bevel: 0.01, at: [0, 0, Z + 0.62] })
    rig.add(uvScale(base, 0.34))
    rig.add(mesh(new THREE.PlaneGeometry(30, 16), M.stone('#8d7f6d', '#4d4438', 6), { at: [0, -0.55, 4], rot: [-Math.PI / 2, 0, 0] }))
    const r = rng(12)
    const logs = Array.from({ length: 7 }, (_, i) => cyl(0.15, 0.18, 1.5 + r() * 0.6, M.wood('#4a2d1a', '#120a06', 0.5, 1.5), { at: [-2.1 + i * 0.7, Y + 0.18 + (i % 2) * 0.18, Z - 3.7 + r() * 0.4], rot: [0, r() * 0.9 - 0.4, Math.PI / 2] }))
    rig.add(...logs)
    const ember = scatter(rock(4, 0.4, 0), new THREE.MeshBasicMaterial(), 170, (i) => ({ at: [(r() - 0.5) * 5, Y + 0.05 + r() * 0.08, Z - 3.7 + (r() - 0.5) * 1.1], scale: 0.05 + r() * 0.08, color: new THREE.Color(['#ff5a12', '#ff8a2a', '#c22c06'][i % 3]) }), { cast: false })
    rig.add(ember)
    const fire = [flames(5, 1.9, { power: 0.55 }), flames(3.6, 2.2, { power: 0.4 })]
    fire[0].position.set(0, Y + 0.95, Z - 3.8)
    fire[1].position.set(0.3, Y + 1.05, Z - 3.5)
    rig.add(...fire)
    const glow = [rig.lamp('#ff7a2a', 34, [-1.2, Y + 1.1, Z - 2.9], 9), rig.lamp('#ff8f3a', 34, [1.2, Y + 1.0, Z - 2.9], 9)]
    // Table de bois devant le four
    rig.add(box(9.4, 0.22, 2.4, M.wood('#c39455', '#7a4f26', 2, 1), { at: [0, 0.32, 3], r: 0.05 }))
    rig.add(scatter(new THREE.SphereGeometry(1, 6, 4), M.matte('#fbf6ea'), 260, () => ({ at: [(r() - 0.5) * 8.4, 0.44, 3 + (r() - 0.5) * 2], scale: 0.012 + r() * 0.02 }), { cast: false }))
    const loaves = Array.from({ length: n }, (_, i) => {
      const l = loaf(i * 5 + 2)
      rig.add(l.m)
      return { ...l, x: LOAF_X[i], turn: (r() - 0.5) * 0.3 }
    })
    // Pelle de boulanger
    const wood = M.wood('#d3a86c', '#8a5c30', 0.6, 2, 0.8)
    const peel = group(extrude([[-0.72, 0, 0.3], [0.72, 0, 0.3], [0.66, 1.5, 0.4], [0.12, 2.0, 0.2], [-0.12, 2.0, 0.2], [-0.66, 1.5, 0.4]], 0.07, wood, { bevel: 0.02 }), cyl(0.075, 0.085, 5, wood, { at: [0, 4.4, 0] }))
    const tool = hold('grip', peel, farmer({ at: 4.3, roll: 2.6 }))
    tool.rotation.x = Math.PI / 2
    const shovel = group(tool)
    shovel.position.set(4.6, 1.1, 5)
    rig.add(shovel)
    const steam = smoke(rig, 80)
    const T = V()
    return {
      point: (i) => rig.project(V(LOAF_X[i], Y + 0.25, Z - 0.85)),
      gauge: (i) => rig.project(V(LOAF_X[i], Y - 0.42, Z + 1.4)),
      update({ list, pointer }, dt) {
        fire.forEach((f) => f.userData.step(rig.time))
        glow.forEach((l, i) => { l.intensity = 26 + noise(rig.time * 9, i * 7) * 22 })
        let busy = -1
        list.forEach(({ b, out }, i) => {
          const l = loaves[i]
          l.mat.color.copy(loafC(b))
          l.mat.roughness = b > 1.1 ? 0.95 : 0.8 - b * 0.18
          const rise = 0.8 + Math.min(1, b * 1.6) * 0.24
          const home = V(l.x, Y + 0.1, Z - 0.85)
          const board = V(l.x * 1.12, 0.52, 3.1)
          if (out < 0) l.m.position.copy(home)
          else {
            const k = clamp(out / 0.75)
            if (k < 1) busy = i
            const s = smooth(k)
            l.m.position.lerpVectors(home, board, s)
            l.m.position.y += Math.sin(s * Math.PI) * 0.7
          }
          l.m.scale.set(1, rise, 1)
          l.m.rotation.y = l.turn
          const hot = out < 0 ? (b > 1.15 ? 14 : 2 + b * 3) : out < 6 ? 5 * (1 - out / 6) : 0
          if (Math.random() < dt * hot) steam.emit({ at: [l.m.position.x + (Math.random() - 0.5) * 0.7, l.m.position.y + 0.35, l.m.position.z], vel: [(Math.random() - 0.5) * 0.2, 0.7, 0.15], size: 0.5, grow: 2.2, alpha: b > 1.15 ? 0.5 : 0.17, color: b > 1.15 ? '#2b2420' : '#ffffff', life: 1.6 })
        })
        if (busy >= 0) T.copy(loaves[busy].m.position).add(V(0, -0.14, -0.55))
        else if (pointer) {
          let near = 0
          list.forEach((o, i) => { if (Math.abs(rig.project(V(LOAF_X[i], Y, -0.8)).x - pointer.x) < Math.abs(rig.project(V(LOAF_X[near], Y, -0.8)).x - pointer.x)) near = i })
          T.set(LOAF_X[near], Y - 0.02, Z + 0.55)
        } else T.set(4.6, 0.8, 4.5)
        dampV(shovel.position, T, busy >= 0 ? 40 : 9, dt)
        shovel.rotation.x = -0.1
        shovel.rotation.y = 0.12
        steam.step(dt)
      },
    }
  }
}
