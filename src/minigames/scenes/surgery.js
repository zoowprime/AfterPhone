import * as THREE from 'three'
import { box, cyl, extrude, group, lathe, mesh, pulsing, put, rock, rope, scatter, surface, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains } from '../engine/fx'
import { labSet } from '../engine/props'
import { drawn, repeated, tex } from '../engine/textures'
import { V, clamp, damp, fbm, lerp, outBack, rng, smooth } from '../engine/util'

/* BLOC OPÉRATOIRE — incision, intervention, suture
   Les règles travaillent dans un repère 720 × 400 : px() et py() le posent sur le patient. */

const K = 130
export const world = (x, y, h = 0) => V((x - 360) / K, h, (y - 200) / K)
export const board = (v) => ({ x: v.x * K + 360, y: v.z * K + 200 })
const skinY = (x, z) => 0.1 - z * z * 0.035 - x * x * 0.006
const RED = '#a30a16'
const SLEEVE = ['#4fa3b0', '#1f6470']
const GLOVE = () => M.nitrile('#d9dcd2')

function theatre(rig) {
  rig.mood('theatre', { intensity: 0.62 })
  rig.view([0, 6.5, 3.7], [0, 0, 0.12], 26.5)
  rig.key({ color: '#fff6e8', power: 3.4, at: [-2.2, 8, 1.5], span: 4, soft: 6 })
  rig.lamp('#bfe9ff', 10, [4, 3, -4], 14)
  rig.bloom = 0.14
  rig.sway = 0.6
}

// Champ opératoire : tissu plissé avec une fenêtre sur la peau
function drape(rig, hx, hz) {
  const mat = M.cloth('#2f8f9c', '#135763', 64, 9)
  rig.add(surface(150, 110, (u, v) => {
    const x = (u - 0.5) * 13
    const z = (v - 0.5) * 9
    const d = Math.max(Math.abs(x) - hx, Math.abs(z) - hz)
    const hem = Math.exp(-(((d - 0.14) / 0.1) ** 2)) * 0.09
    const folds = (fbm(x * 0.7 + 4, z * 0.9, 2) - 0.45) * 0.7 * smooth(d * 0.7) + Math.sin(x * 2.1 + z * 1.3) * 0.05 * smooth(d)
    return [x, d < 0 ? -0.6 : 0.1 + hem + folds - smooth(d * 0.4) * 0.35, z]
  }, mat))
}

function skinMaterial(o = {}) {
  const t = repeated(tex('skin'), 3.2, 2)
  return new THREE.MeshPhysicalMaterial({ ...t, roughness: 0.75, vertexColors: true, normalScale: new THREE.Vector2(0.45, 0.45), clearcoat: 0.18, clearcoatRoughness: 0.5, sheen: 0.25, sheenColor: new THREE.Color('#ff8a6a'), ...o })
}
// Couleur de la peau : badigeon d'antiseptique au centre
const SKIN = new THREE.Color('#e0a383')
const IODINE = new THREE.Color('#b9682c')
function skinColor(x, z) {
  const d = Math.hypot(x / 2.1, z / 1.15) + (fbm(x * 2.2 + 5, z * 2.2, 1) - 0.45) * 0.5
  return SKIN.clone().lerp(IODINE, (1 - smooth((d - 0.6) * 2)) * 0.5)
}
function paintSkin(m) {
  const p = m.geometry.attributes.position
  const c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) skinColor(p.getX(i), p.getZ(i)).toArray(c, i * 3)
  m.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3))
}
function skinPatch(rig) {
  const shape = (u, v) => {
    const x = (u - 0.5) * 6.4
    const z = (v - 0.5) * 3.9
    return [x, skinY(x, z), z]
  }
  const m = surface(90, 56, shape, skinMaterial())
  paintSkin(m)
  rig.add(m)
  // Calque peint (marqueur, sang étalé), dans le repère des règles
  const ink = drawn(1440, 800, () => {})
  const layer = surface(90, 56, (u, v) => {
    const w = world(u * 720, v * 400)
    return [w.x, skinY(w.x, w.z) + 0.004, w.z]
  }, new THREE.MeshPhysicalMaterial({ map: ink, transparent: true, roughness: 0.3, clearcoat: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false })
  layer.renderOrder = 1
  rig.add(layer)
  return { ink, ctx: ink.userData.ctx, paint: () => { ink.needsUpdate = true } }
}

// Entaille : lèvres gonflées, parois et fond ; largeur réglable en chaque point
function wound(rig, max, lift = 0) {
  const OFF = [-2.3, -1.35, -0.8, -0.3, 0.3, 0.8, 1.35, 2.3]
  const HGT = [0, 0.95, 0.75, 0.12, 0.12, 0.75, 0.95, 0]
  const COL = [['#b3402f', 0], ['#c86f59', 1], ['#b02a2c', 1], ['#3d0208', 1], ['#3d0208', 1], ['#b02a2c', 1], ['#c86f59', 1], ['#b3402f', 0]]
  const n = OFF.length
  const pos = new THREE.BufferAttribute(new Float32Array(max * n * 3), 3)
  const col = new Float32Array(max * n * 4)
  const idx = []
  for (let i = 0; i < max; i++) {
    for (let k = 0; k < n; k++) {
      const c = new THREE.Color(COL[k][0])
      col.set([c.r, c.g, c.b, COL[k][1]], (i * n + k) * 4)
      if (i < max - 1 && k < n - 1) {
        const a = i * n + k
        idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', pos)
  g.setAttribute('color', new THREE.BufferAttribute(col, 4))
  g.setIndex(idx)
  const m = mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), { cast: false })
  m.frustumCulled = false
  m.renderOrder = 2
  rig.add(m)
  // pts : [{ x, z, w }]
  return (pts) => {
    const c = Math.min(max, pts.length)
    g.setDrawRange(0, Math.max(0, (c - 1) * (n - 1) * 6))
    m.visible = c > 1
    for (let i = 0; i < c; i++) {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(c - 1, i + 1)]
      let tx = b.x - a.x
      let tz = b.z - a.z
      const l = Math.hypot(tx, tz) || 1
      tx /= l
      tz /= l
      const { x, z, w } = pts[i]
      for (let k = 0; k < n; k++) {
        const px = x - tz * OFF[k] * w
        const pz = z + tx * OFF[k] * w
        pos.setXYZ(i * n + k, px, skinY(px, pz) + lift + 0.006 + HGT[k] * Math.min(0.05, w * 0.6), pz)
      }
    }
    pos.needsUpdate = true
    g.computeVertexNormals()
  }
}

const gauze = (blood = 0) => {
  const t = drawn(256, 256, (c) => {
    c.fillStyle = '#f4f3ee'
    c.fillRect(0, 0, 256, 256)
    c.strokeStyle = 'rgba(150,160,160,0.28)'
    for (let i = 0; i < 256; i += 6) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i, 256)
      c.moveTo(0, i)
      c.lineTo(256, i)
      c.stroke()
    }
    for (let i = 0; i < blood; i++) {
      const g = c.createRadialGradient(90 + i * 31, 120 + ((i * 47) % 60), 2, 90 + i * 31, 120 + ((i * 47) % 60), 46)
      g.addColorStop(0, 'rgba(130,8,20,0.85)')
      g.addColorStop(1, 'rgba(150,20,30,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 256)
    }
  })
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 1 })
  return group(...[0, 1, 2].map((i) => surface(12, 12, (u, v) => [(u - 0.5) * 1.05, i * 0.03 + fbm(u * 5 + i, v * 5, i) * 0.07, (v - 0.5) * 0.95], mat)))
}

function handles(r = 0.15) {
  const s = M.metal('#cdd5da', 0.24)
  return [-1, 1].map((k) => mesh(new THREE.TorusGeometry(r, 0.035, 10, 32), s, { at: [k * 0.17, 0, 0], scale: [1, 1.25, 1] }))
}
// Pince hémostatique posée ou tenue (pointe à l'origine, manche vers +Y)
function clamp2(long = 2.2) {
  const s = M.metal('#cdd5da', 0.24)
  const arm = (k) => tube([[k * 0.012, 0, 0], [k * 0.03, 0.5, 0], [0, 0.72, 0.012 * k], [-k * 0.1, 1.2, 0], [-k * 0.18, long - 0.25, 0]], 0.034, s, { n: 30, seg: 8 })
  const g = group(arm(1), arm(-1), cyl(0.05, 0.05, 0.11, s, { at: [0, 0.72, 0], rot: [Math.PI / 2, 0, 0] }))
  const h = handles()
  h.forEach((m) => { m.position.y = long })
  g.add(...h, ...[0.02, 0.1, 0.18, 0.26].map((y) => box(0.07, 0.014, 0.045, s, { at: [0, y + 0.03, 0], r: 0.004 })))
  return g
}
function forceps() {
  const s = M.metal('#d3dade', 0.26)
  const arm = (k) => {
    const g = group(
      extrude([[-0.012, 0], [0.014, 0], [0.05, 0.5], [0.095, 1.2, 0.05], [0.08, 2.1], [-0.02, 2.1], [0.01, 1.2, 0.05], [0.004, 0.5]], 0.11, s, { bevel: 0.008, rot: [0, k < 0 ? Math.PI : 0, 0] }),
      ...Array.from({ length: 12 }, (_, i) => box(0.012, 0.022, 0.1, M.matte('#79848b'), { at: [k * (0.088 - Math.abs(i - 6) * 0.0014), 0.95 + i * 0.045, 0], r: 0.004 })),
    )
    return g
  }
  const L = arm(-1)
  const R = arm(1)
  const p1 = new THREE.Group()
  const p2 = new THREE.Group()
  p1.position.y = p2.position.y = 2.1
  L.position.y = R.position.y = -2.1
  p1.add(L)
  p2.add(R)
  const g = group(p1, p2, box(0.17, 0.12, 0.11, s, { at: [0, 2.08, 0] }))
  g.userData.open = (a) => {
    p1.rotation.z = -a
    p2.rotation.z = a
  }
  return g
}
function scalpel() {
  const s = M.metal('#c4cdd2', 0.3)
  const blade = extrude([[0, 0], [0.11, 0.1, 0.06], [0.1, 0.42], [0.02, 0.46], [-0.012, 0.16]], 0.018, M.metal('#eef3f6', 0.1), { bevel: 0.007 })
  const neck = extrude([[0.02, 0.36], [0.09, 0.36], [0.1, 0.62], [0.1, 1.9, 0.04], [0.0, 1.9, 0.04], [0.0, 0.62]], 0.05, s, { bevel: 0.012 })
  const ribs = Array.from({ length: 9 }, (_, i) => box(0.1, 0.018, 0.062, M.matte('#6c777d'), { at: [0.05, 0.74 + i * 0.045, 0], r: 0.004 }))
  return group(blade, neck, ...ribs)
}
function props(rig, open) {
  const a = clamp2()
  a.position.set(-2.55, 0.3, -1.95)
  a.rotation.set(Math.PI / 2 - 0.05, 0, -1.9)
  const b = clamp2(2)
  b.position.set(-0.9, 0.32, -2.2)
  b.rotation.set(Math.PI / 2 - 0.05, 0, -1.72)
  const g1 = gauze(3)
  g1.position.set(open ? 3.05 : 2.75, 0.26, -1.3)
  g1.rotation.y = 0.35
  const g2 = gauze(0)
  g2.position.set(-3.3, 0.2, 0.9)
  g2.rotation.y = -0.3
  rig.add(a, b, g1, g2)
}

/* ---------- 1. Incision ---------- */

export function incisionScene(p) {
  return (rig) => {
    theatre(rig)
    if (rig.tall) rig.backdrop((s) => labSet(s, { wall: '#4d7f88', shelf: '#8fb0b6' }), { blur: 4 })
    drape(rig, 2.75, 1.5)
    const skin = skinPatch(rig)
    props(rig)
    const c = skin.ctx
    const mark = () => {
      c.clearRect(0, 0, 1440, 800)
      c.lineCap = c.lineJoin = 'round'
      const line = () => {
        c.beginPath()
        p.line.forEach(([x, y], i) => (i ? c.lineTo(x * 2, y * 2) : c.moveTo(x * 2, y * 2)))
        c.stroke()
      }
      c.strokeStyle = 'rgba(80, 30, 150, 0.16)'
      c.lineWidth = 15
      line()
      c.strokeStyle = 'rgba(74, 24, 140, 0.85)'
      c.lineWidth = 6
      c.setLineDash([22, 17])
      line()
      c.setLineDash([])
      // Repères de fermeture en travers
      for (const k of [4, 9, 14, 19]) {
        const [x, y] = p.line[k]
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(x * 2, y * 2 - 22)
        c.lineTo(x * 2, y * 2 + 22)
        c.stroke()
      }
      skin.paint()
    }
    mark()
    const cut = wound(rig, 700)
    const drops = scatter(new THREE.SphereGeometry(1, 16, 10), M.wet('#7a0a13', 0.12), 60, () => ({}))
    rig.add(drops)
    const tool = hold('pen', scalpel(), { at: 0.95, roll: 0.35, glove: GLOVE(), sleeve: SLEEVE })
    rig.add(tool)
    let lift = 1
    let smear = 0
    const aim = world(p.line[0][0] + 60, p.line[0][1] + 40)
    return {
      update({ samples, t, pointer, down }, dt) {
        // Un trait = suite de points rapprochés dans le temps
        const pts = []
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i]
          const w = world(s[1], s[2])
          const age = clamp((t - s[0]) / 700)
          const prev = samples[i - 1]
          const next = samples[i + 1]
          const gap = (prev && s[0] - prev[0] > 200) || (next && next[0] - s[0] > 200)
          const last = pts[pts.length - 1]
          if (last && Math.hypot(last.x - w.x, last.z - w.z) < 0.02) continue
          const end = Math.min(1, i / 5, (samples.length - 1 - i) / 5 + (down ? 0.3 : 0))
          pts.push({ x: w.x, z: w.z, w: gap ? 0.001 : (0.012 + age * 0.042) * (0.15 + 0.85 * end) })
        }
        cut(pts)
        // Le sang perle, puis coule un peu et tache la peau
        for (let i = 0; i < 60; i++) {
          const s = samples[i * 9 + 4]
          if (!s) {
            put(drops, i, [0, -9, 0], [0, 0, 0], 0.001)
            continue
          }
          const w = world(s[1], s[2])
          const age = t - s[0]
          const k = clamp(age / 900)
          const run = clamp((age - 700) / 5000) * (0.1 + (i % 4) * 0.05)
          const side = i % 3 === 0 ? -1 : 1
          const z = w.z + side * 0.045 + run
          const r = (0.02 + (i % 5) * 0.006) * k
          put(drops, i, [w.x, skinY(w.x, z) + r * 0.25, z - run * 0.3], [0, 0, 0], [r, r * 0.55, r * (1 + run * 7)])
        }
        if (samples.length > smear + 6) {
          smear = samples.length
          const s = samples[smear - 3]
          const g = c.createRadialGradient(s[1] * 2, s[2] * 2, 2, s[1] * 2, s[2] * 2, 26)
          g.addColorStop(0, 'rgba(140, 10, 20, 0.28)')
          g.addColorStop(1, 'rgba(140, 10, 20, 0)')
          c.fillStyle = g
          c.fillRect(s[1] * 2 - 30, s[2] * 2 - 30, 60, 60)
          skin.paint()
        }
        if (pointer) aim.copy(world(pointer.x, pointer.y))
        lift = damp(lift, down ? 0 : 1, 14, dt)
        const y = skinY(aim.x, aim.z) - 0.05 + lift * 0.34
        tool.position.lerp(V(aim.x, y, aim.z), 1 - Math.exp(-34 * dt))
        tool.rotation.set(0.5 - lift * 0.1, 0.1, -0.62 + lift * 0.08)
      },
      height: 0.09,
    }
  }
}

/* ---------- 2. Intervention ---------- */

const FLOOR = -0.36
const CAV = [1.92, 1.24]
const floorY = (x, z) => FLOOR + (fbm(x * 1.8 + 3, z * 1.8, 5) - 0.45) * 0.34

export function interventionScene(p, kind) {
  return (rig) => {
    theatre(rig)
    rig.view([0, 6.3, 3.9], [0, -0.1, 0.12], 26.5)
    if (rig.tall) rig.backdrop((s) => labSet(s, { wall: '#4d7f88', shelf: '#8fb0b6' }), { blur: 4 })
    drape(rig, 2.75, 1.62)
    // Bord de la plaie : peau percée d'une ouverture ovale
    const ring = (q0, q1, nv, y, mat, color) => {
      const m = surface(110, nv, (u, v) => {
        const a = -u * Math.PI * 2
        const q = lerp(q0, q1, v)
        const wob = 1 + (fbm(Math.cos(a) * 1.6 + 4, Math.sin(a) * 1.6, 7) - 0.45) * 0.14
        const x = Math.cos(a) * CAV[0] * q * wob
        const z = Math.sin(a) * CAV[1] * q * wob
        return [x, y(q, x, z), z]
      }, mat)
      const pos = m.geometry.attributes.position
      const c = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) color(pos.getX(i), pos.getZ(i), lerp(q0, q1, Math.floor(i / 111) / nv)).toArray(c, i * 3)
      m.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3))
      return rig.add(m)
    }
    ring(1.0, 2.1, 20, (q, x, z) => skinY(x, z) + Math.exp(-(((q - 1.05) / 0.05) ** 2)) * 0.06, skinMaterial(), (x, z, q) => skinColor(x, z).lerp(new THREE.Color('#c4553f'), Math.exp(-(q - 1) * 14) * 0.6))
    // Graisse sous-cutanée, muscle puis fond
    const fat = new THREE.Color('#e3b75a')
    const muscle = new THREE.Color('#8e1a1c')
    const deep = new THREE.Color('#a8322c')
    const meatN = repeated(tex('meat', '#a83a34', '#c98d78'), 2.4, 1.6)
    const flesh = new THREE.MeshPhysicalMaterial({ map: meatN.map, normalMap: meatN.normalMap, vertexColors: true, roughness: 0.45, clearcoat: 0.7, clearcoatRoughness: 0.25 })
    ring(0, 1.0, 52, (q, x, z) => {
      const wall = smooth((q - 0.74) / 0.26)
      return lerp(floorY(x, z), 0.09, wall) + (q > 0.8 ? (fbm(x * 9, z * 9, 2) - 0.45) * 0.12 * (1 - smooth((q - 0.94) * 16)) : 0)
    }, flesh, (x, z, q) => {
      const n = fbm(x * 3, z * 3, 9)
      const c = deep.clone().lerp(muscle, clamp(n * 1.6)).multiplyScalar(1.25)
      if (q > 0.78) c.lerp(fat.clone().multiplyScalar(2.1), smooth((q - 0.78 + (n - 0.5) * 0.12) * 12))
      if (q > 0.965) c.lerp(new THREE.Color('#f0c0ac').multiplyScalar(1.5), 0.8)
      return c
    })
    // Lobules de graisse luisants
    const r = rng(8)
    rig.add(scatter(rock(5, 0.05, 3), M.wet('#d9ab55', 0.42, { clearcoat: 0.5 }), 120, () => {
      const a = r() * Math.PI * 2
      const q = 0.86 + r() * 0.1
      const x = Math.cos(a) * CAV[0] * q
      const z = Math.sin(a) * CAV[1] * q
      return { at: [x, lerp(FLOOR, 0.06, smooth((q - 0.74) / 0.26)) + 0.0, z], scale: 0.045 + r() * 0.055, color: ['#ffffff', '#ffe9c4', '#ffd9b0'][Math.floor(r() * 3)] }
    }))
    props(rig, true)

    // Écarteurs
    const s = M.metal('#ccd4d9', 0.22)
    for (const k of [-1, 1]) {
      const e = group(
        ...[-0.34, -0.11, 0.11, 0.34].map((z) => tube([[0, -0.36, z], [0.06, -0.3, z], [0.1, 0.1, z], [0.22, 0.24, z], [0.6, 0.27, z * 0.6]], 0.035, s, { n: 24, seg: 8 })),
        box(1.5, 0.05, 0.42, s, { at: [1.28, 0.27, 0], r: 0.02 }),
      )
      e.position.set(k * 1.6, 0, 0.08)
      if (k < 0) e.rotation.y = Math.PI
      rig.add(e)
    }

    // Artères (qui battent) et nerfs
    const vessels = p.hazards.map((h, i) => {
      const c = world(h.x, h.y)
      const a = i * 1.1 + 0.3
      const R = h.r / K
      const pts = [-3.4, -2, -0.8, 0, 0.8, 2, 3.4].map((k) => {
        const x = c.x + Math.cos(a) * k * R + Math.sin(k * 1.9 + i) * 0.07
        const z = c.z + Math.sin(a) * k * R * 0.75
        return [x, floorY(x, z) + (Math.abs(k) > 3 ? -0.14 : 0.075), z]
      })
      const artery = h.kind === 'artery'
      const m = tube(pts, artery ? 0.075 : 0.055, artery ? M.wet('#c21f2a', 0.2) : M.wet('#ecd98f', 0.35), { n: 60, seg: 14 })
      rig.add(m)
      if (!artery) for (const o of [-0.035, 0.03]) rig.add(tube(pts.map(([x, y, z]) => [x, y + 0.042, z + o]), 0.012, M.matte('#c7ab5a'), { n: 50, seg: 6 }))
      else rig.add(tube(pts.slice(2, 5).map(([x, y, z], j) => [x + 0.05 * j, y + 0.02 - j * 0.05, z + j * 0.13]), 0.026, M.wet('#c21f2a', 0.2), { n: 20, seg: 8 }))
      return { beat: artery ? pulsing(m) : null, at: V(c.x, floorY(c.x, c.z) + 0.1, c.z) }
    })

    // Cibles
    const metalRag = new THREE.MeshStandardMaterial({ color: '#a59a86', metalness: 1, roughness: 0.38 })
    const targets = p.targets.map((g, i) => {
      const c = world(g.x, g.y)
      c.y = floorY(c.x, c.z)
      const pool = mesh(new THREE.SphereGeometry(1, 28, 12), M.wet(kind === 'screw' ? '#8c1a1c' : RED, 0.1), { at: [c.x, c.y + 0.015, c.z], scale: 0.001, cast: false })
      const parts = [pool]
      let item = null
      let clip = null
      if (kind === 'fragment') {
        item = group(mesh(rock(i + 2, 0.42, 1, true), metalRag, { scale: [0.095, 0.05, 0.075] }), mesh(rock(i + 7, 0.3, 1, true), M.copper(), { scale: [0.05, 0.035, 0.06], at: [0.045, 0.01, 0.02] }))
        item.rotation.set(i, i * 2, 0.3)
        parts.push(item)
      } else if (kind === 'screw') {
        const bone = mesh(rock(i + 3, 0.07, 3), new THREE.MeshPhysicalMaterial({ color: '#d6c08e', roughness: 0.5, clearcoat: 0.5 }), { at: [c.x, c.y + 0.0, c.z], scale: [0.46, 0.1, 0.17], rot: [0, i * 0.7, 0] })
        const plate = group(box(0.62, 0.03, 0.17, M.metal('#c9d2d8', 0.25), { at: [0, 0, 0], r: 0.014 }), ...[-0.2, 0.2].map((x) => mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.034, 18), M.matte('#1d2327'), { at: [x, 0, 0] })))
        plate.position.set(c.x, c.y + 0.105, c.z)
        plate.rotation.y = i * 0.7
        const hole = mesh(new THREE.CircleGeometry(0.04, 20), M.matte('#2a1a0e'), { rot: [-Math.PI / 2, 0, 0], at: [c.x, c.y + 0.124, c.z] })
        item = group(
          cyl(0.085, 0.07, 0.05, M.metal('#dde4e8', 0.16), { seg: 28 }),
          mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 6), M.matte('#22282c'), { at: [0, 0.012, 0], cast: false }),
          cyl(0.032, 0.02, 0.3, M.metal('#b9c3c9', 0.3), { at: [0, -0.17, 0] }),
          ...Array.from({ length: 7 }, (_, k) => mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 18), M.metal('#dde4e8', 0.2), { rot: [Math.PI / 2 + 0.16, 0, 0], at: [0, -0.06 - k * 0.034, 0] })),
        )
        parts.push(bone, plate, hole, item)
      } else {
        clip = group(tube([[-0.035, 0.1, 0], [-0.02, -0.03, 0], [0, -0.05, 0], [0.02, -0.03, 0], [0.035, 0.1, 0]], 0.014, M.metal('#e8eef1', 0.14), { n: 24, seg: 8 }), box(0.09, 0.03, 0.05, M.metal('#e8eef1', 0.14), { at: [0, 0.03, 0] }))
        clip.position.set(c.x, c.y + 0.06, c.z)
        clip.rotation.set(0.5, i, 0.2)
        parts.push(clip)
      }
      const all = group(...parts)
      all.visible = false
      rig.add(all)
      return { g, c, pool, item, clip, all, spurt: 0 }
    })

    // Haricot en inox où tombent les éclats
    const dish = lathe([[0, 0.02], [0.55, 0.02], [0.68, 0.12], [0.74, 0.3], [0.78, 0.31], [0.77, 0.33], [0.7, 0.31], [0.63, 0.12], [0.5, 0.05], [0, 0.05]], M.metal('#d5dcdf', 0.2), { at: [2.75, 0.2, 1.15], scale: [1, 1, 0.68] })
    if (kind === 'fragment') rig.add(dish)

    const pick = kind === 'screw'
      ? (() => {
          const spin = group(cyl(0.032, 0.03, 1, s, { at: [0, 0.5, 0] }), lathe([[0, 0.95], [0.07, 0.96], [0.11, 1.1], [0.105, 1.6], [0.125, 1.9], [0.1, 2.05], [0, 2.08]], M.plastic('#1f5fae', 0.35), { soft: 40, seg: 8 }))
          const g = group(spin)
          g.userData.spin = spin
          return g
        })()
      : forceps()
    const tool = hold('pen', pick, { at: 1.38, roll: 0.35, glove: GLOVE(), sleeve: SLEEVE })
    rig.add(tool)
    const blood = grains(rig, new THREE.SphereGeometry(1, 10, 8), M.wet('#9c0f1c', 0.12), 160, { gravity: 6, bounce: 0 })
    const aim = V(0.8, 0, 0.6)
    let press = 0
    return {
      height: FLOOR + 0.03,
      point: (g) => {
        const c = world(g.x, g.y)
        return V(c.x, floorY(c.x, c.z) + 0.05, c.z)
      },
      // Clic : la pince se ferme ; mauvais endroit = projection de sang
      act(result, pos) {
        press = 1
        const c = world(pos.x, pos.y)
        const y = floorY(c.x, c.z)
        if (result === 'hazard') {
          rig.shake(0.9)
          for (let i = 0; i < 46; i++) blood.emit({ at: [c.x, y + 0.1, c.z], vel: [(Math.random() - 0.5) * 1.8, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 1.8], size: 0.016 + Math.random() * 0.024, life: 1.1, floor: y + 0.02 })
        } else rig.shake(0.12)
      },
      update({ t, now, hit, hitAt, pointer }, dt) {
        const pulse = Math.max(0, Math.sin(now / 135)) ** 3
        vessels.forEach((v) => v.beat?.(pulse * 0.012 - 0.003))
        press = damp(press, 0, 7, dt)
        if (pointer) aim.copy(world(pointer.x, pointer.y))
        targets.forEach((o, i) => {
          const { g, c } = o
          const got = hit.has(i)
          const live = !got && t >= g.at && t <= g.at + g.life
          const age = got ? (now - hitAt[i]) / 1000 : 0
          o.all.visible = live || got || (kind !== 'screw' && t > g.at + g.life)
          if (!o.all.visible) return
          const born = clamp((t - g.at) / 260)
          const missed = !got && !live
          if (kind === 'bleed') {
            const size = got ? Math.max(0.11, 0.24 - age * 0.14) : 0.1 + clamp((t - g.at) / 1700) * 0.18
            o.pool.scale.set(size * (1 + pulse * 0.08), size * 0.24, size * 0.85)
            o.clip.visible = got
            o.clip.scale.setScalar(got ? outBack(age * 4) : 0.001)
            o.spurt += dt
            if ((live || missed) && pulse > 0.4 && o.spurt > (missed ? 0.06 : 0.022)) {
              o.spurt = 0
              const a = i * 2 + Math.sin(now / 300) * 0.5
              for (let k = 0; k < 2; k++) blood.emit({ at: [c.x, c.y + 0.05, c.z], vel: [Math.cos(a) * 0.45 + (Math.random() - 0.5) * 0.3, 1.3 + Math.random() * 0.6, Math.sin(a) * 0.45 + (Math.random() - 0.5) * 0.3], size: 0.013 + Math.random() * 0.016, life: 0.7, floor: c.y + 0.02 })
            }
          } else if (kind === 'fragment') {
            o.pool.scale.set(0.15 * born, 0.025, 0.12 * born)
            o.item.visible = !missed
            if (!got) {
              o.item.position.set(c.x, c.y + 0.045, c.z)
              o.item.scale.setScalar(Math.max(0.01, born))
            } else if (age < 0.28) o.item.position.copy(tool.position)
            else {
              const k = smooth((age - 0.28) / 0.5)
              const to = V(2.62 + (i % 3) * 0.16, 0.29, 1.08 + (i % 2) * 0.16)
              o.item.position.lerpVectors(o.from || (o.from = o.item.position.clone()), to, k)
              o.item.position.y += Math.sin(k * Math.PI) * 0.7
              o.item.rotation.x += dt * 9 * (1 - k)
            }
          } else {
            o.pool.scale.set(0.5 * born, 0.03, 0.27 * born)
            o.all.scale.setScalar(1)
            o.item.visible = got
            const k = smooth(age / 0.5)
            o.item.position.set(c.x, c.y + 0.42 - k * 0.27, c.z)
            o.item.rotation.y = -k * 16
          }
        })
        blood.step(dt)
        const grab = press > 0.25
        const y = floorY(aim.x, aim.z) + (kind === 'screw' ? 0.2 : 0.09) + (grab ? 0 : 0.26)
        tool.position.lerp(V(aim.x, y, aim.z), 1 - Math.exp(-30 * dt))
        tool.rotation.set(0.42, 0, -0.5)
        pick.userData.open?.(grab ? 0.004 : 0.055)
        if (pick.userData.spin && press > 0.05) pick.userData.spin.rotation.y -= dt * 34 * press
      },
    }
  }
}

/* ---------- 3. Suture ---------- */

const SY = 186
const SX = [196, 524]
export function sutureScene(n) {
  return (rig) => {
    theatre(rig)
    rig.view([0, 5.3, 3.5], [0, 0, 0.42], 26.5)
    if (rig.tall) rig.backdrop((s) => labSet(s, { wall: '#4d7f88', shelf: '#8fb0b6' }), { blur: 4 })
    drape(rig, 2.75, 1.5)
    const skin = skinPatch(rig)
    const c = skin.ctx
    // Traces de sang nettoyé autour de la plaie
    for (let i = 0; i < 40; i++) {
      const x = (SX[0] + ((i * 61) % 330)) * 2
      const y = (SY + Math.sin(i * 3.1) * 22) * 2
      const g = c.createRadialGradient(x, y, 2, x, y, 40)
      g.addColorStop(0, 'rgba(150, 20, 26, 0.13)')
      g.addColorStop(1, 'rgba(150, 20, 26, 0)')
      c.fillStyle = g
      c.fillRect(x - 40, y - 40, 80, 80)
    }
    skin.paint()
    props(rig)
    const cut = wound(rig, 120)
    const thread = new THREE.MeshPhysicalMaterial({ color: '#1c3f9e', roughness: 0.3, clearcoat: 0.6 })
    const at = (i) => world(lerp(SX[0], SX[1], (i + 0.5) / n), SY)
    const HALF = 0.15
    const holes = scatter(new THREE.CircleGeometry(1, 14), new THREE.MeshStandardMaterial({ color: '#5c0d12', roughness: 0.3 }), n * 2, () => ({}), { cast: false })
    rig.add(holes)
    const stitches = Array.from({ length: n }, (_, i) => {
      const p = at(i)
      const y = skinY(p.x, 0) + 0.012
      const g = group(
        tube([[-0.02, -0.02, -HALF], [-0.012, 0.045, -HALF * 0.6], [0, 0.062, 0], [0.012, 0.045, HALF * 0.6], [0.02, -0.02, HALF]], 0.0155, thread, { n: 30, seg: 8 }),
        mesh(new THREE.TorusKnotGeometry(0.024, 0.011, 40, 8), thread, { at: [-0.01, 0.045, -HALF * 0.85] }),
        tube([[-0.01, 0.05, -HALF * 0.85], [-0.06, 0.1, -HALF * 1.3], [-0.13, 0.05, -HALF * 1.9]], 0.0115, thread, { n: 16, seg: 6 }),
        tube([[-0.01, 0.05, -HALF * 0.85], [0.06, 0.11, -HALF * 1.2], [0.15, 0.06, -HALF * 1.6]], 0.0115, thread, { n: 16, seg: 6 }),
      )
      g.position.set(p.x, y, p.z)
      g.visible = false
      rig.add(g)
      return g
    })
    // Aiguille courbe au bout du porte-aiguille ; le fil la suit
    const needle = mesh(new THREE.TorusGeometry(0.17, 0.013, 8, 40, Math.PI * 1.05), M.metal('#eef3f6', 0.1), { rot: [0, Math.PI / 2, 0] })
    const holder = clamp2(2.3)
    holder.position.y = 0.06
    const tool = hold('pen', group(needle, holder), { at: 1.55, roll: 0.35, glove: GLOVE(), sleeve: SLEEVE })
    rig.add(tool)
    // Main gauche : pince qui soulève le bord
    const fix = forceps()
    const left = hold('pen', fix, { at: 1.38, roll: -0.35, glove: GLOVE(), sleeve: SLEEVE, left: true })
    rig.add(left)
    const line = rope(30, 0.0125, thread)
    rig.add(line)
    const beads = grains(rig, new THREE.SphereGeometry(1, 8, 6), M.wet('#8a0c18', 0.12), 30, { gravity: 5, bounce: 0 })
    const eye = V()
    const pos = V(0.5, 1, 0.6)
    const lpos = V(-0.8, 1, 0.3)
    const close = Array(n).fill(0)
    let turn = 0
    let tug = 0
    return {
      key: V(0, 0.1, 1.15),
      mistake() {
        rig.shake(0.5)
        tug = 1
        const p = at(Math.min(n - 1, stitches.filter((g) => g.visible).length))
        for (let i = 0; i < 8; i++) beads.emit({ at: [p.x, 0.13, p.z + HALF * 0.6], vel: [(Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 0.6], size: 0.012 + Math.random() * 0.01, life: 0.8, floor: 0.09 })
      },
      update({ idx, stitchedAt, now, over, lost }, dt) {
        const pts = []
        for (let i = 0; i < n; i++) close[i] = damp(close[i], i < idx ? 1 : 0, 9, dt)
        for (let i = 0; i <= 60; i++) {
          const k = i / 60
          const w = world(lerp(SX[0] - 12, SX[1] + 12, k), SY + Math.sin(k * 5) * 3)
          const s = clamp(k * n - 0.5, 0, n - 1)
          const a = Math.floor(s)
          const cl = lerp(close[a], close[Math.min(n - 1, a + 1)], s - a)
          pts.push({ x: w.x, z: w.z, w: Math.sin(k * Math.PI) ** 0.5 * lerp(0.098, 0.018, cl) + 0.002 })
        }
        cut(pts)
        stitches.forEach((g, i) => {
          const age = (now - (stitchedAt[i] || 0)) / 1000
          g.visible = i < idx && age > 0.16
          const k = clamp((age - 0.16) * 5)
          g.scale.set(1, 1 + (1 - outBack(k)) * 1.6, 1)
        })
        for (let i = 0; i < n; i++) {
          const p = at(i)
          for (const k of [0, 1]) {
            const z = p.z + (k ? HALF : -HALF)
            put(holes, i * 2 + k, [p.x, skinY(p.x, z) + 0.008, z], [-Math.PI / 2, 0, 0], i < idx ? 0.024 : 0.001)
          }
        }
        // Geste : piquer, tourner le poignet, ressortir, tirer le fil
        const last = idx > 0 ? (now - stitchedAt[idx - 1]) / 1000 : 9
        const sewing = last < 0.42
        const cur = at(sewing ? idx - 1 : Math.min(idx, n - 1))
        const y0 = skinY(cur.x, 0)
        tug = damp(tug, 0, 7, dt)
        let goal
        if (sewing) {
          const k = last / 0.42
          turn = lerp(0, -2.5, smooth(k * 1.6))
          goal = V(cur.x, y0 + 0.05 + smooth((k - 0.5) * 2) * 0.55, cur.z + lerp(HALF, -HALF, smooth(k * 1.5)) + smooth((k - 0.55) * 2.2) * 0.35)
        } else {
          turn = damp(turn, 0.25, 12, dt)
          goal = over ? V(1.7, 1.1, 0.9) : V(cur.x + Math.sin(now / 420) * 0.015, y0 + 0.17 + Math.sin(now / 300) * 0.02, cur.z + HALF + 0.05)
        }
        pos.lerp(goal, 1 - Math.exp((sewing ? -40 : -13) * dt))
        tool.position.copy(pos)
        tool.position.x += Math.sin(now / 22) * 0.05 * tug
        tool.rotation.set(0.42, 0, -0.42)
        needle.rotation.set(turn, Math.PI / 2, 0, 'YXZ')
        const lg = over ? V(-2, 1.1, 0.9) : V(cur.x - 0.16, y0 + 0.02 + (sewing ? 0.05 : 0), cur.z - HALF * 0.7)
        lpos.lerp(lg, 1 - Math.exp(-11 * dt))
        left.position.copy(lpos)
        left.rotation.set(0.5, 0, 0.55)
        fix.userData.open(over ? 0.05 : 0.012)
        needle.updateWorldMatrix(true, false)
        eye.set(0.17, 0, 0).applyMatrix4(needle.matrixWorld)
        const from = idx > (sewing ? 1 : 0) ? at(idx - (sewing ? 2 : 1)) : V(at(0).x - 0.4, 0, 0.5)
        const a = V(from.x, skinY(from.x, from.z) + 0.05, from.z - (idx ? HALF * 0.85 : 0))
        const slack = lost ? 0.05 : 0.3
        const mid = a.clone().lerp(eye, 0.5)
        line.userData.set([a, V(lerp(a.x, mid.x, 0.6), 0.13, mid.z + slack), V(mid.x + 0.2, 0.15 + (eye.y - 0.1) * 0.3, mid.z + slack * 1.4), eye.clone()])
        line.visible = !lost
        beads.step(dt)
      },
    }
  }
}
