import * as THREE from 'three'
import { ball, box, cyl, extrude, group, lathe, mesh, put, rock, scatter, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains, smoke } from '../engine/fx'
import { drawn, once } from '../engine/textures'
import { V, clamp, damp, dampV, lerp, noise, outBack, rng, smooth } from '../engine/util'
import { weapon } from './weapons'

/* BRAQUAGE — caisse, coffre, vitrine, porte blindée, casiers et chariot de billets.
   Néons roses et turquoise de Vice City ; l'alarme bat en rouge quand elle est partie. */

export const thief = (o) => ({ glove: M.leather('#33343a', '#131417', 1.5), sleeve: ['#23222b', '#121117'], ...o })
export const rand = (k) => (Math.random() - 0.5) * k
const X90 = Math.PI / 2
const shared = (key, make) => once(`heist|${key}`, () => Object.assign(make(), { userData: { shared: true } }))

/* ---------- Pièce, lumières, alarme ---------- */

export function room(rig, { wall = '#4a4456', floor = '#6a6278', z = -4.6, y = 0, at = [0, 2.6, 0], span = 7, power = 2.5 } = {}) {
  rig.mood('clandestin', { intensity: 0.55, exposure: 1.05 })
  rig.key({ color: '#fff1e0', power, at: [at[0] - 3.5, at[1] + 6, at[2] + 6.5], look: at, span })
  rig.lamp('#ff4fb4', span > 7 ? 45 : 90, [at[0] - 10, at[1] + 3, at[2] + 6.5], 26)
  rig.lamp('#35d6e8', 70, [at[0] + 10, at[1] + 2, at[2] + 6.5], 26)
  rig.add(
    wall && box(44, 26, 0.4, M.matte(wall), { at: [0, 9, z], r: 0.01 }),
    mesh(new THREE.PlaneGeometry(50, 34), M.stone(floor, '#2b2633', 8), { at: [0, y, 6], rot: [-X90, 0, 0], cast: false }),
  )
  const beacon = rig.lamp('#ff2036', 0, [at[0] + 3, at[1] + 7, at[2] + 9], 34)
  return {
    // Pulsation lente : visible sans clignoter fort
    step(alarm) {
      beacon.intensity = alarm ? 90 + 90 * Math.sin(rig.time * 3.2) : 0
    },
  }
}

// Gerbe d'étincelles
export function sparkler(rig, max = 160) {
  const g = grains(rig, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), max, { gravity: 8, bounce: 0.35 })
  g.mesh.receiveShadow = false
  const colors = ['#fff0b8', '#ffc25a', '#ff8a2a'].map((c) => new THREE.Color(c).multiplyScalar(3))
  return {
    burst(at, n = 20, k = 1, floor = 0) {
      for (let i = 0; i < n; i++) g.emit({ at: [at.x, at.y, at.z], vel: [rand(5) * k, rand(5) * k + 1, (0.6 + Math.random() * 3.4) * k], size: 0.014 + Math.random() * 0.018, shape: [1, 1, 4], life: 0.3 + Math.random() * 0.5, color: colors[i % 3], floor })
    },
    step: g.step,
  }
}

/* ---------- Argent et bijoux ---------- */

const noteFace = () =>
  shared('note', () => new THREE.MeshStandardMaterial({
    roughness: 0.85,
    map: drawn(256, 116, (c, w, h) => {
      c.fillStyle = '#b9cfa8'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#3f6b45'
      c.lineWidth = 5
      c.strokeRect(9, 9, w - 18, h - 18)
      c.fillStyle = '#4b7a50'
      c.beginPath()
      c.ellipse(w / 2, h / 2, 30, 38, 0, 0, 7)
      c.fill()
      c.font = '900 30px Georgia, serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      for (const x of [44, w - 44]) c.fillText('100', x, h / 2)
      c.fillStyle = '#f1ead8'
      c.fillRect(w / 2 - 17, 0, 34, h)
      c.fillStyle = '#a8433f'
      c.fillRect(w / 2 - 17, 0, 4, h)
      c.fillRect(w / 2 + 13, 0, 4, h)
    }),
  }))
const noteEdge = () =>
  shared('edge', () => new THREE.MeshStandardMaterial({
    roughness: 0.9,
    map: drawn(64, 64, (c) => {
      for (let y = 0; y < 64; y += 2) {
        c.fillStyle = ['#c9d6b9', '#9fb692', '#b6c8a7', '#86a07b'][(y / 2) % 4]
        c.fillRect(0, y, 64, 2)
      }
    }),
  }))
// Liasses posées selon place(i) → { at, rot, scale }
export const wads = (n, place) => scatter(new THREE.BoxGeometry(1.5, 0.3, 0.68), [noteEdge(), noteEdge(), noteFace(), noteFace(), noteEdge(), noteEdge()], n, place)

const gemMat = (color) => shared(`gem${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.04, metalness: 0.1, clearcoat: 1, envMapIntensity: 2.6, emissive: color, emissiveIntensity: 0.12 }))
export const GEMS = ['#bfeaff', '#ff3d6e', '#38e0a0', '#5a7dff', '#ffffff', '#ffb02e']
export function ringJewel(color) {
  return group(
    mesh(new THREE.TorusGeometry(0.2, 0.035, 14, 40), M.brass(), { at: [0, 0.2, 0] }),
    mesh(new THREE.ConeGeometry(0.13, 0.12, 8), gemMat(color), { at: [0, 0.45, 0], rot: [Math.PI, 0, 0] }),
    mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.05, 8), gemMat(color), { at: [0, 0.535, 0] }),
  )
}
export function necklace(color) {
  const g = group()
  for (let i = 0; i <= 22; i++) {
    const a = (i / 22) * Math.PI * 1.7 + Math.PI * 0.15 - X90
    g.add(ball(i === 11 ? 0.001 : 0.052, M.brass(), { at: [Math.cos(a + Math.PI / 2 + X90) * 0.55, 0.06, Math.sin(a + Math.PI / 2 + X90) * 0.55], seg: 12 }))
  }
  g.add(mesh(new THREE.OctahedronGeometry(0.17, 0), gemMat(color), { at: [0, 0.12, 0.62], scale: [0.85, 0.7, 1.15] }))
  return g
}
export function watch() {
  const face = drawn(128, 128, (c) => {
    c.fillStyle = '#101a2e'
    c.fillRect(0, 0, 128, 128)
    c.strokeStyle = '#ffe2a0'
    c.lineWidth = 4
    for (let i = 0; i < 12; i++) {
      c.save()
      c.translate(64, 64)
      c.rotate((i * Math.PI) / 6)
      c.beginPath()
      c.moveTo(0, -52)
      c.lineTo(0, -42)
      c.stroke()
      c.restore()
    }
    c.beginPath()
    c.moveTo(34, 48)
    c.lineTo(64, 64)
    c.lineTo(94, 38)
    c.stroke()
  })
  return group(
    mesh(new THREE.TorusGeometry(0.36, 0.09, 12, 44), M.brass(), { at: [0, 0.34, -0.1], rot: [0.35, 0, 0], scale: [0.85, 1, 1.4] }),
    cyl(0.25, 0.27, 0.12, M.brass(), { at: [0, 0.6, 0.15], rot: [0.9, 0, 0] }),
    mesh(new THREE.CircleGeometry(0.215, 32), new THREE.MeshStandardMaterial({ map: face, roughness: 0.25 }), { at: [0, 0.642, 0.204], rot: [0.9 - X90, 0, 0] }),
  )
}

/* ---------- Outils ---------- */

// Foret vers -z, pointe à l'origine
function drillTool() {
  const orange = M.plastic('#f0741a', 0.35)
  const dark = M.polymer('#1b1c20')
  const bitMat = new THREE.MeshStandardMaterial({ color: '#c9d0d6', metalness: 1, roughness: 0.3, emissive: '#ff4a12', emissiveIntensity: 0 })
  const flutes = Array.from({ length: 9 }, (_, i) => mesh(new THREE.TorusGeometry(0.085, 0.022, 6, 18), bitMat, { at: [0, 0, 0.16 + i * 0.13], rot: [0.5, 0, 0] }))
  const bit = group(cyl(0.085, 0.085, 1.3, bitMat, { at: [0, 0, 0.75], rot: [X90, 0, 0], seg: 18 }), mesh(new THREE.ConeGeometry(0.09, 0.16, 16), bitMat, { at: [0, 0, 0.07], rot: [-X90, 0, 0] }), ...flutes)
  const chuck = group(cyl(0.3, 0.2, 0.5, M.gun('#4c525b'), { at: [0, 0, 1.6], rot: [X90, 0, 0] }), ...Array.from({ length: 10 }, (_, i) => box(0.03, 0.05, 0.4, M.matte('#17181a'), { at: [Math.cos(i * 0.628) * 0.27, Math.sin(i * 0.628) * 0.27, 1.65], rot: [0, 0, i * 0.628 + X90], r: 0.01 })))
  const spin = group(bit, chuck)
  const body = group(
    cyl(0.47, 0.36, 0.55, orange, { at: [0, 0, 2.05], rot: [X90, 0, 0] }),
    box(0.94, 0.98, 1.5, orange, { at: [0, 0, 3], r: 0.3 }),
    cyl(0.42, 0.46, 0.36, dark, { at: [0, 0, 3.85], rot: [X90, 0, 0] }),
    ...[-0.24, 0, 0.24].map((y) => box(0.98, 0.08, 0.5, dark, { at: [0, y, 3.15], r: 0.02 })),
    box(0.5, 1.9, 0.68, dark, { at: [0, -1.25, 3.15], rot: [-0.16, 0, 0], r: 0.18 }),
    box(0.94, 0.62, 1.5, dark, { at: [0, -2.35, 3.25], r: 0.12 }), box(0.96, 0.1, 1.52, orange, { at: [0, -2.2, 3.25], r: 0.03 }),
    box(0.16, 0.36, 0.2, orange, { at: [0, -0.7, 2.72], r: 0.06 }),
  )
  const fist = hold('grip', null, thief({ at: 0, roll: X90, scale: 1.05 }))
  fist.position.set(0, -1.15, 3.13)
  const tool = group(spin, body, fist)
  return { tool, spin, bitMat }
}

// Bombe collante : pavé gris, sangles, minuteur
function stickyBomb() {
  const led = new THREE.MeshBasicMaterial({ color: '#3a0508' })
  const screen = drawn(128, 64, () => {})
  const g = group(
    box(1.25, 0.85, 0.34, M.matte('#8c8a6e'), { at: [0, 0, 0.17], r: 0.09 }),
    ...[-0.36, 0.36].map((x) => box(0.17, 0.9, 0.38, M.matte('#1c1d20'), { at: [x, 0, 0.17], r: 0.04 })),
    box(0.52, 0.42, 0.14, M.polymer('#25272c'), { at: [0, 0.04, 0.4], r: 0.04 }),
    mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({ map: screen }), { at: [0, 0.1, 0.475], cast: false }),
    ball(0.045, led, { at: [0, -0.1, 0.48], seg: 12, cast: false }),
    tube([[0.22, 0, 0.42], [0.42, 0.24, 0.5], [0.5, -0.1, 0.36]], 0.022, M.plastic('#d8322a')),
    tube([[-0.22, 0, 0.42], [-0.42, 0.24, 0.5], [-0.5, -0.1, 0.36]], 0.022, M.plastic('#2a6ad8')),
  )
  return {
    object: g,
    show(text, on) {
      led.color.set(on ? '#ff2a36' : '#3a0508').multiplyScalar(on ? 4 : 1)
      if (g.userData.text === text) return
      g.userData.text = text
      const { ctx } = screen.userData
      ctx.fillStyle = '#0a0204'
      ctx.fillRect(0, 0, 128, 64)
      ctx.fillStyle = '#ff4450'
      ctx.font = '800 46px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, 64, 34)
      screen.needsUpdate = true
    },
  }
}
function grenade() {
  const green = M.gun('#5c6b45', 2)
  const g = group(
    lathe([[0, -0.52], [0.26, -0.48], [0.42, -0.2], [0.44, 0.1], [0.34, 0.38], [0.18, 0.48], [0, 0.5]], green, { soft: 40 }),
    ...[-0.24, 0, 0.24].map((y) => mesh(new THREE.TorusGeometry(0.43 - Math.abs(y) * 0.25, 0.02, 6, 40), M.matte('#2c3422'), { at: [0, y - 0.04, 0], rot: [X90, 0, 0] })),
    cyl(0.14, 0.16, 0.26, M.steel('#8d949b'), { at: [0, 0.58, 0] }),
    box(0.16, 0.75, 0.06, M.steel('#9aa39a'), { at: [0.3, 0.4, 0], rot: [0, 0, 0.35], r: 0.02 }),
    mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 24), M.metal('#d9dfe3'), { at: [-0.24, 0.6, 0.05] }),
    box(1.5, 0.14, 0.05, M.matte('#9aa0a6'), { at: [0, -0.1, -0.3], r: 0.02 }),
  )
  g.position.z = 0.4
  return { object: group(g), show: () => {} }
}

// Outils de casse : tête à l'origine, manche vers +Y
const SMASH = {
  marteau: () => [group(box(0.42, 0.42, 1, M.steel('#aab2ba'), { r: 0.08 }), cyl(0.09, 0.1, 3, M.wood('#b98a55', '#6d4524', 0.5, 2), { at: [0, 1.5, 0], seg: 18 })), 2.5],
  pied_de_biche: () => [group(tube([[0.75, 0.25, 0], [0.7, 0.02, 0], [0.4, -0.1, 0], [0.08, 0.1, 0], [0, 0.5, 0], [0, 4.6, 0]], 0.14, M.plastic('#c4252b', 0.3), { seg: 6 })), 2.9],
  batte: () => [group(lathe([[0, -0.1], [0.28, -0.04], [0.33, 0.4], [0.3, 1.5], [0.15, 3], [0.12, 4.2], [0.19, 4.3], [0, 4.36]], M.wood('#c99a62', '#7d5230', 0.6, 2, 0.5), { soft: 60 })), 2.9],
  machette: () => [group(extrude([[-0.28, -0.1, 0.2], [0.34, 0, 0.12], [0.22, 2.6, 0.05], [-0.16, 2.6, 0.03]], 0.06, M.steel('#c2cad1', 0.25), { bevel: 0.02 }), box(0.3, 1.2, 0.22, M.wood('#5b3a22', '#2b190d'), { at: [0.03, 3.15, 0], r: 0.09 })), 3.15],
  club_golf: () => [group(box(0.85, 0.36, 0.26, M.chrome(), { at: [-0.3, 0, 0], rot: [0, 0, 0.2], r: 0.08 }), cyl(0.05, 0.06, 4.2, M.metal(), { at: [0, 2.1, 0], seg: 14 }), cyl(0.1, 0.09, 1.2, M.rubber(), { at: [0, 3.7, 0], seg: 16 })), 3.6],
  cle_serre_tube: () => [group(box(0.75, 0.34, 0.3, M.steel('#aab2ba'), { at: [-0.12, 0, 0], r: 0.05 }), box(0.6, 0.24, 0.3, M.steel('#aab2ba'), { at: [-0.05, 0.42, 0], r: 0.05 }), box(0.3, 3, 0.22, M.plastic('#c4252b'), { at: [0.12, 1.7, 0], r: 0.08 })), 2.5],
  matraque_telescopique: () => [group(cyl(0.09, 0.09, 1.2, M.chrome(), { at: [0, 0.6, 0] }), cyl(0.12, 0.12, 1.1, M.gun(), { at: [0, 1.7, 0] }), cyl(0.16, 0.16, 1.3, M.rubber(), { at: [0, 2.8, 0] }), ball(0.13, M.chrome())), 2.8],
  poing_americain: () => [group(...[-0.36, -0.12, 0.12, 0.36].map((x) => mesh(new THREE.TorusGeometry(0.13, 0.045, 10, 24), M.brass(), { at: [0, 0.12, x], rot: [0, X90, 0] }))), 0.3],
}
export function smashTool(id) {
  const make = SMASH[id]
  if (make) {
    const [tool, at] = make()
    return hold('grip', tool, thief({ at, roll: 2.2, scale: 1.05 }))
  }
  // Pistolet tenu par le canon : la crosse frappe
  const gun = group(...weapon('pistol').parts.map((p) => p.object))
  gun.rotation.z = X90
  gun.position.set(-0.55, 0.95, 0)
  return hold('grip', gun, thief({ at: 1.5, roll: 2.2, scale: 1.05 }))
}

// Pistolet pointé vers -z, bout du canon à l'origine
function aimedPistol() {
  const gun = group(...weapon('pistol').parts.map((p) => p.object))
  gun.position.x = -1.05
  const turn = group(gun)
  turn.rotation.y = X90
  const right = hold('grip', null, thief({ at: 0, roll: X90, scale: 1 }))
  right.position.set(0, -0.62, 1.78)
  return group(turn, right)
}

/* ---------- Ce qu'on ouvre ----------
   open(k)  0 fermé → 1 ouvert ; blow(k) : ouvert par l'explosif
   drill    point à percer ; charges : où poser les explosifs */

function safeTarget(rig) {
  const skin = M.gun('#5b6270', 2)
  const dark = M.gun('#2c3038', 2)
  const Y = 2.75
  const inside = M.matte('#3a3a44')
  rig.add(
    box(5.4, 0.45, 3.6, skin, { at: [0, Y + 2.5, -1.85], r: 0.1 }), box(5.4, 0.45, 3.6, skin, { at: [0, Y - 2.5, -1.85], r: 0.1 }),
    box(0.45, 5.4, 3.6, skin, { at: [-2.48, Y, -1.85], r: 0.1 }), box(0.45, 5.4, 3.6, skin, { at: [2.48, Y, -1.85], r: 0.1 }),
    box(5, 5, 0.2, inside, { at: [0, Y, -3.5] }), box(4.5, 0.1, 3, dark, { at: [0, Y + 0.2, -1.9] }),
  )
  const r = rng(7)
  rig.add(wads(30, (i) => {
    const up = i >= 18
    const k = up ? i - 18 : i
    const col = k % (up ? 2 : 3)
    return { at: [(col - (up ? 1.2 : 1)) * 1.55 + (r() - 0.5) * 0.08, Y - 2.12 + (up ? 2.52 : 0) + Math.floor(k / (up ? 2 : 3)) * 0.3, -1.1 + (r() - 0.5) * 0.12], rot: [0, (r() - 0.5) * 0.14, 0] }
  }))
  const gold = group(...[0, 1, 2].map((i) => box(1.1, 0.26, 0.5, M.brass(), { at: [1.45, Y + 0.38 + i * 0.27, -1.1], rot: [0, i * 0.09, 0], r: 0.05 })))
  rig.add(gold)
  const lamp = rig.lamp('#ffd48a', 0, [0, Y + 1.4, 1.3], 8)

  const keys = []
  const keyMat = (n) => new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: '#7ff5e4', emissiveIntensity: 0, map: drawn(64, 64, (c) => {
    c.fillStyle = '#e8ebef'
    c.fillRect(0, 0, 64, 64)
    c.fillStyle = '#15171c'
    c.font = '800 40px Inter, system-ui, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(n, 32, 35)
  }) })
  const pad = group(box(1.75, 2.75, 0.18, dark, { at: [0, 0, 0.05], r: 0.08 }))
  ;['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0'].forEach((n, i) => {
    const m = keyMat(n)
    const side = M.matte('#c8ccd2')
    const k = mesh(new THREE.BoxGeometry(0.42, 0.36, 0.14), [side, side, side, side, m, side], { at: [((i % 3) - 1) * 0.51, 0.28 - Math.floor(i / 3) * 0.45, 0.2] })
    k.userData = { key: n, face: m }
    keys.push(k)
    pad.add(k)
  })
  const lcd = drawn(256, 96, () => {})
  pad.add(mesh(new THREE.PlaneGeometry(1.45, 0.54), new THREE.MeshBasicMaterial({ map: lcd }), { at: [0, 0.93, 0.15], cast: false }))
  pad.position.set(0.95, 0.35, 0.28)

  const wheel = group(
    mesh(new THREE.TorusGeometry(0.62, 0.075, 14, 48), M.chrome(), { at: [0, 0, 0.42] }),
    ...[0, 1, 2].map((i) => cyl(0.06, 0.06, 1.2, M.chrome(), { at: [0, 0, 0.42], rot: [0, 0, (i * Math.PI) / 3] })),
    cyl(0.2, 0.24, 0.5, M.chrome(), { at: [0, 0, 0.25], rot: [X90, 0, 0] }),
  )
  wheel.position.set(-0.95, -0.1, 0.2)
  const face = group(
    box(4.5, 4.5, 0.55, skin, { r: 0.12 }), box(3.95, 3.95, 0.12, M.gun('#6b7382', 2), { at: [0, 0, 0.28], r: 0.08 }),
    ...[-1.5, 0, 1.5].map((y) => cyl(0.13, 0.13, 0.6, M.chrome(), { at: [2.3, y, -0.05], rot: [0, 0, X90] })),
    pad, wheel, mesh(new THREE.PlaneGeometry(1.3, 0.3), new THREE.MeshStandardMaterial({ transparent: true, metalness: 0.8, roughness: 0.35, map: drawn(256, 60, (c) => {
      c.fillStyle = '#e4c274'
      c.font = '800 34px Georgia, serif'
      c.textAlign = 'center'
      c.fillText('VICE SAFE CO.', 128, 42, 250)
    }) }), { at: [-0.95, 1.4, 0.35], cast: false }),
  )
  face.position.set(2.25, 0, 0)
  const door = group(face)
  door.position.set(-2.25, Y, 0)
  rig.add(door, ...[-1.4, 1.4].map((y) => cyl(0.15, 0.15, 0.8, M.chrome(), { at: [-2.4, Y + y, 0.15] })))
  let spinning = 0
  const drill = V(1.0, Y - 1.35, 0.36)
  return {
    keys, drill, center: V(0, Y, 0), charges: [V(0.05, Y - 1.35, 0.34)], view: [[0.5, 3.6, 10.4], [0, 2.75, 0], 33],
    lcd(text, color = '#46f5b0') {
      const { ctx } = lcd.userData
      ctx.fillStyle = '#07120f'
      ctx.fillRect(0, 0, 256, 96)
      ctx.fillStyle = color
      ctx.font = '700 62px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, 128, 52)
      lcd.needsUpdate = true
    },
    open(k) {
      spinning = smooth(clamp(k * 2.4))
      wheel.rotation.z = -spinning * 3.4
      door.rotation.y = -smooth(clamp((k - 0.35) / 0.65)) * 1.95
      lamp.intensity = clamp(k * 2) * 11
    },
    blow(k) {
      lamp.intensity = clamp(k * 3) * 11
      door.rotation.y = -outBack(clamp(k * 1.6)) * 1.75
      door.rotation.z = -smooth(clamp(k * 2)) * 0.07
    },
  }
}

function vaultTarget(rig) {
  const wall = M.gun('#7b8494', 3)
  const frame = M.steel('#a9b2bd', 0.35, 2)
  const Y = 3.9
  const R = 3.1
  // Mur percé d'un cercle
  const s = new THREE.Shape([[-12, -4.2], [12, -4.2], [12, 9], [-12, 9]].map(([x, y]) => new THREE.Vector2(x, y)))
  s.holes.push(new THREE.Path().absarc(0, 0, R + 0.1, 0, Math.PI * 2, true))
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 64 })
  rig.add(mesh(g, wall, { at: [0, Y, -1.3] }), mesh(new THREE.TorusGeometry(R + 0.35, 0.3, 20, 90), frame, { at: [0, Y, 0], scale: [1, 1, 0.7] }))
  rig.add(scatter(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 16), M.chrome(), 24, (i) => ({ at: [Math.cos((i / 24) * 6.283) * (R + 0.36), Y + Math.sin((i / 24) * 6.283) * (R + 0.36), 0.2], rot: [X90, 0, 0] })))
  // Couloir des coffres, éclairé quand la porte s'ouvre
  rig.add(box(9, 0.2, 9, M.metal('#4a4d58', 0.35), { at: [0, Y - R - 0.1, -5.5] }), box(9, 7, 0.3, M.brass(), { at: [0, Y, -9.6] }))
  rig.add(scatter(new THREE.BoxGeometry(1.25, 0.62, 0.1), M.steel('#d9b765', 0.3), 60, (i) => ({ at: [((i % 6) - 2.5) * 1.35, Y - 2.8 + Math.floor(i / 6) * 0.7, -9.4] })))
  const r = rng(4)
  rig.add(wads(40, (i) => ({ at: [-1.6 + (i % 4) * 1.6 - 0.8, Y - R + 0.15 + Math.floor(i / 8) * 0.31, -6.5 + (Math.floor(i / 4) % 2) * 0.75], rot: [0, (r() - 0.5) * 0.1, 0] })))
  const lamp = rig.lamp('#ffcf7a', 0, [0, Y + 1.5, -5], 16)

  const face = group(
    cyl(R, R, 0.9, frame, { rot: [X90, 0, 0], seg: 80 }), cyl(R - 0.5, R - 0.4, 0.2, M.gun('#5a6270', 3), { at: [0, 0, 0.5], rot: [X90, 0, 0], seg: 80 }),
    mesh(new THREE.TorusGeometry(R - 0.45, 0.09, 12, 80), M.brass(), { at: [0, 0, 0.58] }),
    cyl(1.25, 1.35, 0.25, frame, { at: [0, 0, 0.65], rot: [X90, 0, 0], seg: 60 }),
  )
  const bolts = group(...Array.from({ length: 12 }, (_, i) => {
    const b = cyl(0.17, 0.17, 1.1, M.chrome(), { at: [Math.cos((i * Math.PI) / 6) * (R - 0.95), Math.sin((i * Math.PI) / 6) * (R - 0.95), 0.66], rot: [0, 0, (i * Math.PI) / 6 + X90] })
    b.userData.a = (i * Math.PI) / 6
    return b
  }))
  const wheel = group(
    mesh(new THREE.TorusGeometry(1.05, 0.1, 16, 60), M.chrome(), { at: [0, 0, 1.15] }), cyl(0.32, 0.38, 0.7, M.brass(), { at: [0, 0, 0.95], rot: [X90, 0, 0] }),
    ...Array.from({ length: 5 }, (_, i) => cyl(0.075, 0.09, 1.5, M.chrome(), { at: [Math.cos(i * 1.2566) * 0.7, Math.sin(i * 1.2566) * 0.7, 1.15], rot: [0, 0, i * 1.2566 - X90] })),
    ...Array.from({ length: 5 }, (_, i) => ball(0.15, M.chrome(), { at: [Math.cos(i * 1.2566) * 1.42, Math.sin(i * 1.2566) * 1.42, 1.15], seg: 18 })),
  )
  face.add(bolts, wheel)
  face.position.x = R + 0.3
  const door = group(face)
  door.position.set(-R - 0.3, Y, 0.15)
  rig.add(door, ...[-1.3, 1.3].map((y) => cyl(0.3, 0.3, 1.1, frame, { at: [-R - 0.55, Y + y, 0.45] })))
  const set = (k, spin) => {
    wheel.rotation.z = -spin * 5
    bolts.children.forEach((b) => b.position.set(Math.cos(b.userData.a) * (R - 0.95 - spin * 0.35), Math.sin(b.userData.a) * (R - 0.95 - spin * 0.35), 0.66))
    door.rotation.y = -k * 1.75
    lamp.intensity = clamp(k * 2) * 40
  }
  return {
    center: V(0, Y, 0), charges: [V(-1.85, Y + 1.15, 0.78), V(1.85, Y - 1.15, 0.78)], view: [[1.2, 4.9, 15.5], [0, 3.7, 0], 33], big: true,
    open: (k) => set(smooth(clamp((k - 0.4) / 0.6)), smooth(clamp(k * 2.2))),
    blow: (k) => {
      set(outBack(clamp(k * 1.4)) * 0.8, clamp(k * 3) * 0.6)
      door.rotation.z = -smooth(clamp(k * 2)) * 0.05
    },
  }
}

function boxesTarget(rig) {
  const plate = (n) => {
    const m = drawn(128, 48, (c) => {
      c.fillStyle = '#20222a'
      c.font = '800 30px Inter, system-ui, sans-serif'
      c.textAlign = 'center'
      c.fillText(n, 64, 35)
    })
    return new THREE.MeshStandardMaterial({ map: m, transparent: true, roughness: 0.5 })
  }
  const brassy = M.steel('#d2b068', 0.5)
  const Y = 2.8
  rig.add(box(15, 9, 0.6, M.gun('#4a5160', 3), { at: [0, Y + 0.4, -0.7], r: 0.05 }))
  const spots = []
  for (let j = 0; j < 6; j++) for (let i = -3; i <= 3; i++) if (!(Math.abs(i) < 2 && j > 1 && j < 5)) spots.push([i * 1.75, Y - 3.5 + j * 1.18])
  rig.add(scatter(new THREE.BoxGeometry(1.62, 1.05, 0.24), brassy, spots.length, (i) => ({ at: [spots[i][0], spots[i][1], -0.35] })))
  rig.add(scatter(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 18), M.chrome(), spots.length * 2, (i) => ({ at: [spots[i >> 1][0] + (i % 2 ? 0.3 : -0.3), spots[i >> 1][1] - 0.12, -0.2], rot: [X90, 0, 0] })))
  // Le grand casier du milieu
  const W = 5.05
  const H = 3.4
  const cy = Y + 0.04
  rig.add(box(W, H, 0.1, M.matte('#17181d'), { at: [0, cy, -0.42] }))
  const r = rng(12)
  rig.add(wads(18, (i) => ({ at: [(i % 3 - 1) * 1.55, cy - H / 2 + 0.2 + Math.floor(i / 3) * 0.3, -0.05], rot: [0, (r() - 0.5) * 0.1, 0], scale: [1, 1, 0.7] })))
  for (let i = 0; i < 4; i++) {
    const j = ringJewel(GEMS[i])
    j.position.set(-1.5 + i, cy + 0.4, 0.05)
    rig.add(j)
  }
  const lamp = rig.lamp('#ffd48a', 0, [0, cy + 0.8, 1], 6)
  const face = group(box(W - 0.1, H - 0.1, 0.3, brassy, { r: 0.06 }), box(W - 0.6, H - 0.6, 0.06, M.steel('#e3c480', 0.28), { at: [0, 0, 0.16], r: 0.04 }),
    mesh(new THREE.PlaneGeometry(1.5, 0.56), plate('N° 214'), { at: [0, 0.95, 0.2], cast: false }),
    ...[-0.8, 0.8].map((x) => group(cyl(0.3, 0.33, 0.16, M.chrome(), { at: [x, -0.15, 0.22], rot: [X90, 0, 0] }), box(0.06, 0.26, 0.05, M.matte('#050506'), { at: [x, -0.15, 0.3], r: 0.01 }))),
    box(1.2, 0.14, 0.24, M.chrome(), { at: [0, -1.05, 0.32], r: 0.05 }))
  face.position.set(W / 2, 0, 0)
  const door = group(face)
  door.position.set(-W / 2, cy, 0.2)
  rig.add(door)
  return {
    drill: V(0.8, cy - 0.15, 0.52), center: V(0, cy, 0), charges: [V(0, cy + 0.1, 0.42)], view: [[0.6, 3.6, 10.2], [0, 2.75, 0], 33],
    open: (k) => {
      door.rotation.y = -smooth(clamp((k - 0.2) / 0.8)) * 1.95
      lamp.intensity = clamp(k * 2) * 9
    },
    blow: (k) => {
      door.rotation.y = -outBack(clamp(k * 1.5)) * 1.7
      door.rotation.z = -smooth(clamp(k * 2)) * 0.12
      lamp.intensity = clamp(k * 2) * 9
    },
  }
}
const TARGETS = { safe: safeTarget, door: vaultTarget, box: boxesTarget }

/* ---------- Percer ---------- */

export function drillScene(kind) {
  return (rig) => {
    rig.aspect = rig.tall ? 0.95 : undefined
    const goal = TARGETS[kind](rig)
    const at = goal.drill
    rig.view([at.x + 2.6, at.y + 1.9, 7.6], [at.x - 0.2, at.y + 0.35, 0.6], 34)
    const light = room(rig, { at: [0, 2.8, 0] })
    const { tool, spin, bitMat } = drillTool()
    tool.position.copy(at)
    rig.add(tool)
    const hole = mesh(new THREE.CircleGeometry(0.13, 24), new THREE.MeshBasicMaterial({ color: '#050304' }), { at: [at.x, at.y, at.z + 0.012], scale: 0.01, cast: false, receive: false })
    const hot = mesh(new THREE.CircleGeometry(0.34, 32), M.glow('#ff5a1e', 0), { at: [at.x, at.y, at.z + 0.016], cast: false, receive: false })
    rig.add(hole, hot)
    const spark = sparkler(rig, 200)
    const chips = grains(rig, rock(3, 0.4, 0), M.steel('#c9d0d6'), 120, { bounce: 0.3 })
    const fume = smoke(rig, 50)
    const glowLamp = rig.lamp('#ff8a3a', 0, [at.x, at.y + 0.2, at.z + 1.6], 6)
    let press = 0
    let speed = 0
    let end = 0
    return {
      tip: () => rig.project(at),
      update({ drilling, heat, progress, over, failed, alarm }, dt) {
        light.step(alarm)
        press = damp(press, drilling ? 1 : 0, 9, dt)
        speed = damp(speed, drilling ? 1 : 0, drilling ? 8 : 2.5, dt)
        spin.rotation.z -= speed * dt * 34
        const out = over ? smooth(clamp(end * 3)) : 0
        const j = press * 0.022
        tool.position.set(at.x + noise(rig.time * 31, 1) * j + out * 3.4, at.y + noise(rig.time * 37, 2) * j - out * 2.2, at.z + 0.55 - press * (0.55 + progress * 0.85) + out * 2.6)
        bitMat.emissiveIntensity = smooth((heat - 0.45) / 0.55) * 2.6
        hole.scale.setScalar(Math.max(0.01, Math.min(1, progress * 6)))
        hot.material.color.set('#ff5a1e').multiplyScalar(heat * press * 1.6)
        glowLamp.intensity = press * (2 + heat * 5 + noise(rig.time * 22) * 3)
        if (drilling && !over) {
          rig.shake(dt * (1.2 + heat))
          if (Math.random() < dt * (14 + heat * 34)) spark.burst(at.clone().add(V(0, 0, 0.06)), 4, 0.6 + heat * 0.4)
          if (Math.random() < dt * 40) chips.emit({ at: [at.x + rand(0.1), at.y + rand(0.1), at.z + 0.1], vel: [rand(1.6), 0.4 + Math.random(), 0.7 + Math.random()], size: 0.016 + Math.random() * 0.024, life: 1.4 })
          if (Math.random() < dt * (4 + heat * 26)) fume.emit({ at: [at.x + rand(0.2), at.y + 0.15, at.z + 0.2], vel: [rand(0.3), 0.9, 0.3], size: 0.35, grow: 2.4, alpha: 0.1 + heat * 0.24, color: heat > 0.85 ? '#5b5560' : '#cfd3da' })
        }
        if (over) {
          end = Math.min(1, end + dt / 2)
          if (!failed) {
            hole.visible = hot.visible = false
            goal.open(end)
            rig.view(goal.view[0], goal.view[1], goal.view[2])
          }
        }
        spark.step(dt)
        chips.step(dt)
        fume.step(dt)
      },
    }
  }
}

/* ---------- Taper le code ---------- */

export function codeScene() {
  return (rig) => {
    rig.aspect = rig.tall ? 0.8 : undefined
    const goal = safeTarget(rig)
    const near = [[1.15, 3.55, 6.4], [0.75, 3, 0.2], 34]
    rig.view(...near)
    const light = room(rig, { at: [0, 2.8, 0] })
    const pointer = hold('point', null, thief({ at: 0, scale: 0.9 }))
    // Le bout de l'index à l'origine, l'avant-bras vers le joueur
    const finger = group(pointer.userData.arm)
    finger.children[0].position.set(0.31, -1.95, 0.35)
    finger.children[0].rotation.set(0, 0, 0)
    const arm = group(finger)
    finger.rotation.set(-1.05, 0.28, -0.22)
    rig.add(arm)
    const rest = V(2.3, 1.3, 2.4)
    arm.position.copy(rest)
    const aim = rest.clone()
    let push = 0
    let key = null
    let end = 0
    goal.lcd('----')
    return {
      // Touche sous le pointeur
      keyAt: (x, y) => rig.pick(x, y, goal.keys)?.object.userData.key || null,
      press(k) {
        key = goal.keys.find((o) => o.userData.key === k) || null
        if (!key) return
        key.getWorldPosition(aim)
        aim.z += 0.1
        push = 1
      },
      show: (text, color) => goal.lcd(text, color),
      update({ hover, open, alarm }, dt) {
        light.step(alarm)
        push = Math.max(0, push - dt * 4)
        const target = open ? V(3.4, -1.5, 4) : push > 0 ? aim : key ? aim.clone().add(V(0.12, -0.12, 0.55)) : rest
        dampV(arm.position, target, push > 0 ? 30 : 7, dt)
        for (const k of goal.keys) {
          k.position.z = damp(k.position.z, k === key && push > 0.35 ? 0.14 : 0.2, 30, dt)
          k.userData.face.emissiveIntensity = damp(k.userData.face.emissiveIntensity, k === key && push > 0.2 ? 0.8 : k.userData.key === hover ? 0.3 : 0, 14, dt)
        }
        if (open) {
          end = Math.min(1, end + dt / 2)
          goal.open(end)
          rig.view(goal.view[0], goal.view[1], goal.view[2])
        }
      },
    }
  }
}

/* ---------- Faire sauter ---------- */

export function blastScene(kind, tool) {
  return (rig) => {
    rig.aspect = rig.tall ? (kind === 'door' ? 1.15 : 0.9) : undefined
    const goal = TARGETS[kind](rig)
    rig.view(...goal.view)
    const light = room(rig, { at: goal.center.toArray(), span: goal.big ? 9 : 7, z: goal.big ? -14 : -4.6, y: goal.big ? -0.3 : 0 })
    const size = goal.big ? 1.25 : 1
    const bombs = goal.charges.map((c) => {
      const b = tool === 'grenade_frag' ? grenade() : stickyBomb()
      const h = hold('flat', null, thief({ at: 0, scale: 1 })).userData.arm
      h.position.set(0.1, -1.1, 0.75)
      h.rotation.set(-0.35, 0, 0)
      const carry = group(b.object, h)
      carry.scale.setScalar(size)
      carry.visible = false
      rig.add(carry)
      return { ...b, carry, hand: h, at: c, k: 0, on: false }
    })
    const spark = sparkler(rig, 260)
    const fire = smoke(rig, 70, { additive: true })
    const fume = smoke(rig, 90)
    const debris = grains(rig, rock(6, 0.4, 0, true), M.gun('#4c525b'), 90, { bounce: 0.3 })
    const flash = rig.lamp('#ffd9a0', 0, [goal.center.x, goal.center.y, 4], 40)
    let boom = 0
    let blown = false
    return {
      spots: () => goal.charges.map((c) => rig.project(c)),
      place(i) {
        bombs[i].on = true
        bombs[i].carry.visible = true
      },
      update({ count, armed, fired, alarm }, dt) {
        light.step(alarm)
        for (const b of bombs) {
          if (!b.on) continue
          b.k = Math.min(1, b.k + dt * 1.5)
          const inn = smooth(b.k / 0.55)
          b.carry.position.set(b.at.x + (1 - inn) * 1.6, b.at.y - (1 - inn) * 2.6, b.at.z + (1 - inn) * 4)
          const away = smooth((b.k - 0.62) / 0.38)
          b.hand.position.set(0.1 + away * 1.8, -1.1 - away * 4, 0.75 + away * 5)
          b.hand.visible = away < 0.98
          b.show(armed ? `0:0${Math.max(0, count)}` : 'ARM', armed ? Math.sin(rig.time * 12) > 0 : b.k > 0.6)
          if (fired) b.carry.visible = false
        }
        if (fired && !blown) {
          blown = true
          boom = 1
          rig.shake(1.5)
          for (const c of goal.charges) {
            spark.burst(c, 90, 1.8)
            for (let i = 0; i < 20; i++) fire.emit({ at: [c.x + rand(1), c.y + rand(1), c.z + 0.3], vel: [rand(5), rand(4) + 1, 1 + Math.random() * 3], size: 1.2 * size, grow: 1.8, alpha: 0.55, life: 0.4 + Math.random() * 0.5, color: i % 2 ? '#ff9a3a' : '#ffd27a', power: 1.6 })
            for (let i = 0; i < 40 / goal.charges.length; i++) fume.emit({ at: [c.x + rand(2), c.y + rand(2), c.z + 0.6], vel: [rand(4), 0.8 + rand(2), 0.8 + Math.random() * 1.6], size: 1.8 * size, grow: 1.6, alpha: 0.42, life: 1.6 + Math.random() * 1.6, color: i % 3 ? '#8d8792' : '#5d5864' })
            for (let i = 0; i < 40 / goal.charges.length; i++) debris.emit({ at: [c.x + rand(1), c.y + rand(1), c.z + 0.2], vel: [rand(7), 1 + Math.random() * 4, 1.5 + Math.random() * 4], size: 0.05 + Math.random() * 0.14, life: 2.6 })
          }
        }
        if (blown) {
          boom = Math.max(0, boom - dt * 1.4)
          flash.intensity = boom * boom * 260
          goal.blow(1 - boom)
        }
        for (const p of [spark, fire, fume, debris]) p.step(dt)
      },
    }
  }
}

/* ---------- Pirater ---------- */

export const HACK = { cols: 5, rows: 4, w: 640, h: 512, top: 118 }
// Hors banque : mur de villa (boîtier d'alarme) ou portière de voiture
function wallTarget(rig, car) {
  const lamp = rig.lamp('#46f5b0', 0, [6.5, 4, 3], 14)
  rig.add(box(30, 18, 0.5, car ? M.plastic('#5b2bb0', 0.18) : M.stone('#d9b7c4', '#a9808f', 3), { at: [6.5, 4, -0.4], r: 0.1 }))
  if (car) rig.add(box(30, 0.16, 0.2, M.chrome(), { at: [6.5, 7.6, -0.1] }), box(2.6, 0.5, 0.4, M.chrome(), { at: [10.6, 5.4, 0.05], r: 0.18 }))
  else rig.add(box(3, 0.1, 0.3, M.brass(), { at: [1.8, 6.6, -0.1] }), box(2.6, 3.4, 0.14, M.wood('#5b3a22', '#2b190d', 1, 1, 0.5), { at: [1.8, 4.6, -0.12], r: 0.05 }), box(2.1, 2.9, 0.16, M.matte('#35a6b0'), { at: [1.8, 4.6, -0.1] }))
  return { open: (k) => { lamp.intensity = Math.sin(clamp(k * 1.6) * Math.PI * 0.5) * 60 } }
}
export function hackScene(kind = 'door') {
  return (rig) => {
    rig.aspect = rig.tall ? 0.95 : undefined
    const vault = kind === 'door'
    const goal = vault ? vaultTarget(rig) : wallTarget(rig, kind === 'car')
    const near = [[7.1, 4.75, 7.6], [6.5, 4, 0.6], 33]
    rig.view(...near)
    const light = room(rig, { at: [4, 4, 0], z: -14, span: 9, y: -0.3 })
    // Boîtier de la porte, capot ouvert, et le boîtier de piratage branché dessus
    rig.add(box(3.4, 1.1, 0.3, M.gun('#343a45', 2), { at: [6.5, 6.6, 0.05], r: 0.08 }), box(2.9, 0.6, 0.1, M.matte('#0c1c18'), { at: [6.5, 6.6, 0.2] }))
    const ledMat = new THREE.MeshBasicMaterial({ color: '#ff3040' })
    rig.add(...[0, 1, 2, 3, 4].map((i) => ball(0.07, ledMat, { at: [5.7 + i * 0.4, 6.6, 0.28], seg: 12, cast: false })))
    const screen = drawn(HACK.w, HACK.h, () => {})
    const glassy = mesh(new THREE.PlaneGeometry(3.6, 2.88), new THREE.MeshBasicMaterial({ map: screen }), { at: [0, 0.1, 0.36], cast: false })
    const device = group(
      box(4.3, 3.9, 0.6, M.polymer('#2a2d34'), { r: 0.16 }), box(3.85, 3.12, 0.08, M.matte('#050708'), { at: [0, 0.1, 0.29] }), glassy,
      ...[-1.7, 1.7].map((x) => box(0.5, 4.1, 0.66, M.rubber('#7a2f8f'), { at: [x * 1.24, 0, 0], r: 0.14 })),
      cyl(0.07, 0.07, 1.3, M.polymer(), { at: [1.6, 2.5, -0.1] }), cyl(0.07, 0.07, 0.9, M.polymer(), { at: [1.3, 2.3, -0.1] }),
    )
    device.position.set(6.5, 3.75, 0.55)
    rig.add(device)
    ;[['#d8322a', -1], ['#2a6ad8', -0.4], ['#e8c22a', 0.3]].forEach(([c, x]) => rig.add(tube([[6.5 + x, 6.4, 0.3], [6.5 + x * 1.3, 6.1, 0.95], [6.5 + x, 5.6, 0.6]], 0.05, M.plastic(c))))
    const left = hold('cup', null, thief({ at: 0, scale: 1.1, left: true })).userData.arm
    left.position.set(4.15, 2.1, 1.35)
    left.rotation.set(-0.5, 0.5, -0.45)
    rig.add(left)
    let end = 0
    return {
      ctx: screen.userData.ctx,
      paint: () => {
        screen.needsUpdate = true
      },
      // Position sur l'écran du boîtier, en pixels de l'écran
      screenAt(x, y) {
        const uv = rig.pick(x, y, [glassy])?.uv
        return uv ? { x: uv.x * HACK.w, y: (1 - uv.y) * HACK.h } : null
      },
      update({ open, alarm }, dt) {
        light.step(alarm)
        device.position.y = 3.75 + Math.sin(rig.time * 1.3) * 0.015
        if (open) {
          end = Math.min(1, end + dt / 2.6)
          ledMat.color.set('#46f5b0')
          goal.open(end)
          if (vault) rig.view([3, 5, 16.5], [0.8, 3.7, 0], 34)
        }
      },
    }
  }
}

/* ---------- Vitrine ---------- */

// Une étoile de fissures dans une texture de vitre
export function crack(ctx, cx, cy) {
  ctx.strokeStyle = 'rgba(240,252,255,0.85)'
  for (let i = 0; i < 17; i++) {
    let a = (i / 17) * 6.283 + rand(0.3)
    let x = cx
    let y = cy
    ctx.lineWidth = 1 + Math.random() * 2.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let j = 0; j < 6; j++) {
      a += rand(0.6)
      x += Math.cos(a) * (18 + Math.random() * 34)
      y += Math.sin(a) * (18 + Math.random() * 34)
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.lineWidth = 1.2
  for (const r of [26, 58, 96]) {
    ctx.beginPath()
    ctx.arc(cx, cy, r + rand(8), Math.random() * 3, 3 + Math.random() * 3)
    ctx.stroke()
  }
}

const CASE = { w: 6.4, d: 3.6, y: 2.6 }
export function smashScene(tool) {
  return (rig) => {
    rig.aspect = rig.tall ? 1.2 : undefined
    rig.view([0, 9.2, 6.6], [0, 1.9, -0.05], 32)
    const light = room(rig, { at: [0, 1.6, 0], wall: '#3d2f52', span: 6 })
    const trim = M.brass()
    rig.add(box(CASE.w + 0.5, 1.7, CASE.d + 0.5, M.wood('#4a2c3f', '#1f1019', 2, 1, 0.4), { at: [0, 0.85, 0], r: 0.08 }))
    rig.add(box(CASE.w, 0.1, CASE.d, M.cloth('#3b1650', '#260b36', 64, 5), { at: [0, 1.73, 0], r: 0.03 }))
    for (const z of [-1, 1]) rig.add(box(CASE.w + 0.12, 0.09, 0.09, trim, { at: [0, CASE.y, (z * CASE.d) / 2], r: 0.02 }))
    for (const x of [-1, 1]) {
      rig.add(box(0.09, 0.09, CASE.d + 0.12, trim, { at: [(x * CASE.w) / 2, CASE.y, 0], r: 0.02 }))
      for (const z of [-1, 1]) rig.add(box(0.09, 0.9, 0.09, trim, { at: [(x * CASE.w) / 2, 2.15, (z * CASE.d) / 2], r: 0.02 }))
    }
    rig.lamp('#fff0d0', 9, [0, 2.45, -1.2], 6)
    // Présentoirs et bijoux
    const items = [
      [necklace('#ff3d6e'), -1.9, 0.35, 1.25], [watch(), 0, 0.55, 1.15], [necklace('#5a7dff'), 1.95, 0.35, 1.25],
      [ringJewel('#bfeaff'), -2.5, -1.05, 1.2], [ringJewel('#38e0a0'), -0.95, -1.05, 1.2], [ringJewel('#ffb02e'), 0.75, -1.05, 1.2], [watch(), 2.3, -1, 1],
    ].map(([o, x, z, s]) => {
      const g = group(o)
      g.position.set(x, 1.84, z)
      g.scale.setScalar(s)
      rig.add(cyl(0.72, 0.76, 0.08, M.cloth('#5a2478', '#3a1450', 64, 3), { at: [x, 1.8, z] }), g)
      return { g, home: g.position.clone(), k: 0 }
    })
    // Vitre du dessus et ses fissures
    const cracks = drawn(1024, 576, () => {})
    const pane = mesh(new THREE.PlaneGeometry(CASE.w, CASE.d), M.glass('#dff2f6', 0.1, 0.5), { at: [0, CASE.y, 0], rot: [-X90, 0, 0], cast: false, receive: false })
    const lines = mesh(new THREE.PlaneGeometry(CASE.w, CASE.d), new THREE.MeshBasicMaterial({ map: cracks, transparent: true, depthWrite: false }), { at: [0, CASE.y + 0.01, 0], rot: [-X90, 0, 0], cast: false, receive: false })
    rig.add(pane, lines)
    const shard = new THREE.CylinderGeometry(1, 1, 0.12, 3)
    const shards = grains(rig, shard, M.glass('#dff6ff', 0.4, 0.9), 220, { bounce: 0.3, cast: false })
    const dust = smoke(rig, 40)

    const arm = smashTool(tool)
    const lean = group(arm)
    // Manche vers le joueur, à droite
    arm.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.42, 0.42, 0.8).normalize())
    rig.add(lean)
    const aim = V(0.8, CASE.y, 0.4)
    lean.position.copy(aim).add(V(0.4, 1.5, 0.8))
    let swing = 0
    let broken = false
    let queue = null
    const bag = V(4.4, 0.6, 4.4)
    return {
      spot: (p) => rig.project(V(p.x * CASE.w * 0.36, CASE.y, p.y * CASE.d * 0.32)),
      jewel: (i) => rig.project(items[i].home.clone().add(V(0, 0.35, 0))),
      jewels: items.length,
      hit(p, last) {
        aim.set(p.x * CASE.w * 0.36, CASE.y, p.y * CASE.d * 0.32)
        swing = 1
        queue = { p: aim.clone(), last }
      },
      take(i) {
        items[i].k = 0.001
      },
      update({ done, alarm }, dt) {
        light.step(alarm)
        swing = Math.max(0, swing - dt * 3.4)
        const down = swing > 0.55
        const high = broken ? V(4.5, 4.5, 6) : aim.clone().add(V(0.35, 1.35, 0.7))
        dampV(lean.position, down ? aim : high, down ? 34 : 8, dt)
        lean.rotation.x = damp(lean.rotation.x, down ? 0.14 : -0.3, down ? 34 : 8, dt)
        if (queue && swing < 0.72) {
          const { p, last } = queue
          queue = null
          rig.shake(last ? 0.9 : 0.5)
          const { ctx } = cracks.userData
          const cx = (p.x / CASE.w + 0.5) * 1024
          const cy = (p.z / CASE.d + 0.5) * 576
          crack(ctx, cx, cy)
          cracks.needsUpdate = true
          for (let i = 0; i < (last ? 190 : 14); i++) {
            const x = last ? rand(CASE.w) : p.x + rand(0.4)
            const z = last ? rand(CASE.d) : p.z + rand(0.4)
            shards.emit({ at: [x, CASE.y, z], vel: [rand(2.4), last ? Math.random() * 1.6 : 1 + Math.random() * 2, rand(2.4)], size: 0.04 + Math.random() * (last ? 0.16 : 0.05), life: last ? 9 : 1.4, floor: Math.abs(x) < CASE.w / 2 && Math.abs(z) < CASE.d / 2 ? 1.8 : 0 })
          }
          if (last) {
            broken = true
            pane.visible = lines.visible = false
            for (let i = 0; i < 12; i++) dust.emit({ at: [rand(5), CASE.y, rand(3)], vel: [rand(1), 0.6, rand(1)], size: 1, grow: 1.6, alpha: 0.14, color: '#e8f6ff' })
          }
        }
        for (const it of items) {
          if (!it.k) {
            it.g.rotation.y = broken && !done ? Math.sin(rig.time * 1.6 + it.home.x) * 0.25 : 0
            continue
          }
          it.k = Math.min(1, it.k + dt * 1.7)
          const q = smooth(it.k)
          it.g.position.lerpVectors(it.home, bag, q)
          it.g.position.y += Math.sin(q * Math.PI) * 2.2
          it.g.rotation.y += dt * 6
          it.g.visible = it.k < 1
        }
        shards.step(dt)
        dust.step(dt)
      },
    }
  }
}

/* ---------- Caisse enregistreuse ---------- */

function register(rig, { at = [0, 1, 0], turn = 0 } = {}) {
  const shell = M.plastic('#d9d4cc', 0.5)
  const dark = M.polymer('#23252b')
  const lcd = drawn(256, 80, (c) => {
    c.fillStyle = '#06201c'
    c.fillRect(0, 0, 256, 80)
    c.fillStyle = '#57f5cf'
    c.font = '700 44px monospace'
    c.textAlign = 'right'
    c.fillText('$ 24.90', 240, 56)
  })
  const drawer = group(
    box(3.5, 0.62, 0.16, M.gun('#4a505b', 2), { at: [0, 0, 1.45], r: 0.05 }), box(3.3, 0.06, 2.9, dark, { at: [0, -0.24, 0] }),
    ...[-1.62, 1.62].map((x) => box(0.07, 0.42, 2.9, dark, { at: [x, -0.05, 0] })), ...[-0.55, 0.55].map((x) => box(0.05, 0.4, 2.2, dark, { at: [x, -0.05, 0.25] })),
    cyl(0.12, 0.13, 0.08, M.chrome(), { at: [0, 0.02, 1.55], rot: [X90, 0, 0] }),
  )
  const notes = wads(9, (i) => ({ at: [((i % 3) - 1) * 1.08, -0.16 + Math.floor(i / 3) * 0.1, 0.35], rot: [0, X90, 0], scale: [1.15, 0.33, 1.2] }))
  drawer.add(notes)
  drawer.position.set(0, 0.42, 0)
  const keys = scatter(new THREE.BoxGeometry(0.24, 0.12, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 28, (i) => {
    const row = Math.floor(i / 7)
    return { at: [-1.05 + (i % 7) * 0.31, 1.22 + row * 0.13, 0.98 - row * 0.29], rot: [0.42, 0, 0], color: i % 7 > 4 ? ['#ff6ec7', '#35d6e8'][i % 2] : '#f4f1ea' }
  })
  const g = group(
    box(3.7, 0.85, 3.1, dark, { at: [0, 0.42, -0.06], r: 0.06 }),
    extrude([[-1.45, 0], [1.4, 0], [1.4, 0.14, 0.08], [-0.2, 0.95, 0.15], [-1.45, 0.95, 0.1]], 3.3, shell, { at: [0, 0.86, 0], rot: [0, -X90, 0], bevel: 0.06 }),
    keys, cyl(0.12, 0.14, 0.8, dark, { at: [0.8, 2.15, -0.85] }), box(1.7, 0.75, 0.28, dark, { at: [0.8, 2.75, -0.8], rot: [-0.12, 0, 0], r: 0.08 }),
    mesh(new THREE.PlaneGeometry(1.45, 0.45), new THREE.MeshBasicMaterial({ map: lcd }), { at: [0.8, 2.74, -0.645], rot: [-0.12, 0, 0], cast: false }), drawer,
  )
  g.position.set(...at)
  g.rotation.y = turn
  rig.add(g)
  return {
    group: g, notes,
    slide: (k) => {
      drawer.position.z = k * 1.9
    },
  }
}
function counter(rig, wall) {
  rig.add(box(22, 0.3, 6.4, M.stone('#a193ad', '#5a4d68', 2), { at: [0, 0.85, 0.4], r: 0.06 }), box(22, 1, 6, M.matte('#2a2333'), { at: [0, 0.3, 0.3] }))
  // Rayons flous derrière le comptoir
  const r = rng(9)
  rig.backdrop((s) => {
    s.add(new THREE.HemisphereLight('#ffc6ee', '#2a2040', 1.4))
    s.add(mesh(new THREE.PlaneGeometry(60, 30), M.matte(wall), { at: [0, 6, -9] }))
    for (let y = 0; y < 4; y++) {
      s.add(box(30, 0.2, 1.4, M.matte('#d8cfe6'), { at: [0, y * 2.3 - 0.4, -7.8] }))
      for (let i = 0; i < 26; i++) s.add(box(0.7, 1 + r() * 0.7, 0.6, M.matte(['#ff6ec7', '#35d6e8', '#ffd166', '#8a5cff', '#ff7a59', '#7ee36b'][Math.floor(r() * 6)]), { at: [-13 + i * 1.04, y * 2.3 + 0.35, -7.6] }))
    }
    s.add(mesh(new THREE.PlaneGeometry(7, 0.35), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4fb4').multiplyScalar(4) }), { at: [-4, 8.6, -7] }))
    s.add(mesh(new THREE.PlaneGeometry(5, 0.35), new THREE.MeshBasicMaterial({ color: new THREE.Color('#35d6e8').multiplyScalar(4) }), { at: [5, 8.6, -7] }))
  }, { blur: 3, light: 0.75 })
}

// Menacer : le caissier vide la caisse, ses mains filent parfois vers le bouton d'alarme
export function threatScene() {
  return (rig) => {
    rig.aspect = rig.tall ? 1.25 : undefined
    rig.view([0, 5.4, 9.4], [0, 1.9, -0.4], 32)
    const light = room(rig, { at: [0, 1.5, 0], wall: null, span: 7 })
    counter(rig, '#5b4a78')
    // La caisse est tournée vers le caissier
    const till = register(rig, { at: [-0.7, 1, -0.6], turn: Math.PI + 0.25 })
    const redMat = new THREE.MeshStandardMaterial({ color: '#e0202c', roughness: 0.35, emissive: '#ff1020', emissiveIntensity: 0.4 })
    const button = group(box(1, 0.16, 1, M.polymer('#22242a'), { at: [0, 0.08, 0] }), cyl(0.33, 0.36, 0.2, redMat, { at: [0, 0.24, 0] }))
    button.position.set(3.4, 1, -1.1)
    rig.add(button)
    // Mains nues du caissier, paumes vers le bas, bras vers le fond
    const skin = shared('skin', () => new THREE.MeshPhysicalMaterial({ color: '#b98062', roughness: 0.55, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb59a') }))
    const clerk = [false, true].map((left) => {
      const h = hold('cup', null, { glove: skin, sleeve: ['#3aa6a0', '#1f6d69'], at: 0, scale: 0.95, left }).userData.arm
      h.quaternion.setFromAxisAngle(V(0, 1, 1).normalize(), Math.PI)
      h.position.set(0, 0, 0)
      const g = group(h)
      rig.add(g)
      return g
    })
    // Son buste, coupé par le haut de l'image
    rig.add(lathe([[2, -2], [2.05, 1], [2.3, 4], [2.5, 6], [1.6, 7]], M.cloth('#3aa6a0', '#1f6d69', 64, 5), { soft: 30, at: [-0.4, 1, -7.2], scale: [1.1, 1, 0.6] }), box(2.5, 5, 0.3, M.cloth('#e9e2ee', '#b9aec6', 64, 4), { at: [-0.4, 2.4, -6.05], r: 0.1 }))
    const bag = group(lathe([[0, 0], [1, 0.03], [1.25, 0.5], [1.15, 1.15], [0.95, 1.4], [1.02, 1.46]], M.cloth('#2b2a33', '#17161d', 64, 6), { soft: 40 }), tube([[-0.8, 1.3, 0], [-0.5, 2, 0.1], [0.5, 2, 0.1], [0.8, 1.3, 0]], 0.08, M.cloth('#17161d', '#0c0b10', 64, 2)))
    bag.position.set(-3.6, 1, 0.7)
    rig.add(bag)
    const wad = wads(1, () => ({ at: [0, 0, 0] }))
    const carried = group(wad)
    rig.add(carried)
    const gun = aimedPistol()
    rig.add(gun)
    let slide = 0
    let phase = 0
    let recoil = 0
    let up = 0
    const handR = V()
    return {
      hands: () => rig.project(V(3.4, 1.5, -1.1)),
      // Le joueur réagit : l'arme se redresse, les mains reviennent
      scare() {
        recoil = 1
      },
      update({ reach, done, idle, alarm, pointer }, dt) {
        light.step(alarm)
        slide = damp(slide, idle ? 0 : 1, 3, dt)
        till.slide(slide)
        recoil = Math.max(0, recoil - dt * 2.6)
        if (!idle && !done && reach < 0.05) phase += dt * 0.55
        const k = phase % 1
        // Aller-retour caisse → sac
        const go = k < 0.5 ? smooth(k * 2) : 1 - smooth((k - 0.5) * 2)
        const shake = noise(rig.time * 9, 3) * 0.06
        const tillAt = V(-0.7, 2.05, -2.7)
        const bagAt = V(-3.5, 2.75, 0.2)
        handR.lerpVectors(tillAt, bagAt, idle ? 0 : go).add(V(0, Math.sin(go * Math.PI) * 0.5 + shake, 0))
        clerk[0].position.copy(done ? V(-1.6, 4.1, -2.6) : handR).add(V(0, 0, -1.7))
        const alarmAt = V(3.4, 1.75, -1.1)
        const home = done ? V(1.8, 4.1, -2.6) : V(0.7, 1.75, -2.5)
        const r = home.lerp(alarmAt, smooth(reach))
        clerk[1].position.copy(r).add(V(0, shake + Math.sin(reach * Math.PI) * 0.5, -1.7))
        up = damp(up, done ? 1 : 0, 5, dt)
        clerk.forEach((c, i) => c.rotation.set(0.22 - up * 1.75, (i ? 0.16 : -0.16) * (1 - up), 0))
        carried.position.copy(handR).add(V(0.1, -0.15, 0.1))
        carried.visible = !idle && !done && k > 0.02 && k < 0.5
        redMat.emissiveIntensity = 0.4 + reach * 2
        const aimX = pointer ? clamp((pointer.x / rig.W - 0.5) * 2, -1, 1) : 0
        const mid = V(0.95 + aimX * 0.6, 3 + recoil * 0.35, 3.6)
        gun.position.x = damp(gun.position.x, mid.x, 8, dt)
        gun.position.y = damp(gun.position.y, mid.y + noise(rig.time * 1.4, 5) * 0.08, 8, dt)
        gun.position.z = damp(gun.position.z, mid.z, 8, dt)
        gun.rotation.set(-0.02 + recoil * 0.12, 0.14 - aimX * 0.18, 0)
      },
    }
  }
}

// Forcer le tiroir : crochet ou tournevis
export function pryScene(tool) {
  return (rig) => {
    rig.aspect = rig.tall ? 0.95 : undefined
    rig.view([1.7, 4.3, 8.4], [0.1, 1.95, 0.5], 32)
    const light = room(rig, { at: [0, 1.6, 0.5], wall: null, span: 6 })
    counter(rig, '#4a3d66')
    const till = register(rig, { at: [0, 1, 0] })
    const pick = tool === 'crochet'
    const shaft = pick
      ? group(tube([[0, 0, 0], [0.05, 0.1, 0], [0, 0.3, 0], [0, 2.1, 0]], 0.04, M.chrome()), box(0.2, 1, 0.09, M.steel('#8d949b'), { at: [0, 2.4, 0], r: 0.04 }))
      : group(cyl(0.085, 0.085, 1.9, M.chrome(), { at: [0, 1, 0], seg: 18 }), box(0.24, 0.24, 0.05, M.chrome(), { at: [0, 0.1, 0], r: 0.01 }), cyl(0.21, 0.24, 1.35, M.plastic('#d8322a'), { at: [0, 2.55, 0], seg: 8 }))
    const right = hold(pick ? 'pen' : 'grip', shaft, thief({ at: pick ? 2.3 : 2.55, roll: pick ? 0.6 : 2.2, scale: 1 }))
    const pivot = group(right)
    right.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.35, 0.3, 0.88).normalize())
    const lock = V(0.12, 1.45, 1.62)
    pivot.position.copy(lock)
    rig.add(pivot)
    const spark = sparkler(rig, 80)
    let twist = 0
    let slip = 0
    let out = 0
    let end = 0
    return {
      lock: () => rig.project(lock),
      hit(good) {
        if (good) {
          twist = 1
          out += 0.05
          rig.shake(0.3)
          spark.burst(lock, 14, 0.5)
        } else slip = 1
      },
      update({ wobble, over, failed, alarm }, dt) {
        light.step(alarm)
        twist = Math.max(0, twist - dt * 3)
        slip = Math.max(0, slip - dt * 3)
        if (over) end = Math.min(1, end + dt / 1.1)
        const gone = over ? smooth(end * 1.6) : 0
        pivot.rotation.set(wobble * 0.08 + twist * 0.2, wobble * 0.1, -twist * 0.45 + slip * 0.2)
        pivot.position.set(lock.x + slip * 0.25 + gone * 3, lock.y - gone * 1.4, lock.z + slip * 0.35 + gone * 3)
        till.slide(over && !failed ? outBack(smooth(end)) : out)
        spark.step(dt)
      },
    }
  }
}

/* ---------- Chariot de billets ---------- */

export const CART_WADS = 16
export function grabScene() {
  return (rig) => {
    rig.aspect = rig.tall ? 1.4 : undefined
    rig.view([0.7, 7.8, 8.2], [0.7, 1.9, 0.2], 33)
    const light = room(rig, { at: [0, 1.6, 0], wall: '#55512f', floor: '#4a4d58', span: 7 })
    rig.add(scatter(new THREE.BoxGeometry(1.5, 0.85, 0.12), M.steel('#d2b068', 0.34), 60, (i) => ({ at: [((i % 10) - 4.5) * 1.65, 0.6 + Math.floor(i / 10) * 1, -4.3] })))
    const metal = M.steel('#9aa3ad', 0.35, 2)
    rig.add(box(5.4, 0.14, 3.5, metal, { at: [-0.9, 1.5, 0], r: 0.04 }), box(5.4, 0.14, 3.5, metal, { at: [-0.9, 0.5, 0], r: 0.04 }))
    for (const x of [-3.5, 1.7]) for (const z of [-1.65, 1.65]) rig.add(cyl(0.07, 0.07, 1.5, M.chrome(), { at: [x, 0.95, z] }), cyl(0.18, 0.18, 0.12, M.rubber(), { at: [x, 0.18, z], rot: [X90, 0, 0] }))
    rig.add(tube([[-3.6, 1.6, -1.6], [-3.75, 2.9, -1.6], [-3.75, 2.9, 1.6], [-3.6, 1.6, 1.6]], 0.075, M.chrome()))
    const r = rng(21)
    const home = Array.from({ length: CART_WADS }, (_, i) => ({ at: V(-2.55 + (i % 4) * 1.14 - 0.02, 1.76 + (i >= 8 ? 0.32 : 0), (Math.floor(i / 4) % 2 ? -0.75 : 0.8) + (r() - 0.5) * 0.1), rot: X90 + (r() - 0.5) * 0.12, k: 0 }))
    const top = wads(CART_WADS, (i) => ({ at: home[i].at.toArray(), rot: [0, home[i].rot, 0] }))
    rig.add(top)
    rig.add(wads(24, (i) => ({ at: [-2.8 + (i % 4) * 1.3, 0.75 + Math.floor(i / 8) * 0.31, Math.floor(i / 4) % 2 ? -0.8 : 0.8], rot: [0, X90, 0] })))
    // Sac de sport ouvert
    const cloth = M.cloth('#2c2a38', '#171620', 64, 6)
    const bagAt = V(3.9, 1.1, 1.2)
    const bag = group(
      mesh(new THREE.TorusGeometry(1.35, 0.34, 18, 48), cloth, { rot: [X90, 0, 0], at: [0, 0.75, 0], scale: [1, 1.25, 1] }),
      cyl(1.45, 1.6, 1.4, cloth, { at: [0, 0, 0], scale: [1, 1, 1.25] }),
      tube([[-1.2, 0.8, 0.9], [-0.7, 1.4, 1.9], [0.7, 1.4, 1.9], [1.2, 0.8, 0.9]], 0.09, M.cloth('#ff4fb4', '#a42a72', 64, 2)),
    )
    bag.position.copy(bagAt)
    bag.position.y = 0.75
    rig.add(bag)
    const fill = wads(8, (i) => ({ at: [3.4 + (i % 2) * 0.9, 1.2, 0.5 + (i % 4) * 0.45], rot: [(r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5] }))
    rig.add(fill)
    const grab = hold('cup', null, thief({ at: 0, scale: 1 })).userData.arm
    grab.rotation.set(-X90 - 0.3, 0, 0)
    const hand = group(grab)
    grab.position.set(0, 0.25, 1.1)
    hand.position.set(1.5, 3, 3)
    rig.add(hand)
    const target = V(1.5, 3, 3)
    let taken = 0
    return {
      at: (i) => rig.project(home[i].at.clone().add(V(0, 0.15, 0))),
      take(i) {
        home[i].k = 0.001
        target.copy(home[i].at).add(V(0, 0.2, 0))
        taken++
      },
      update({ over, alarm }, dt) {
        light.step(alarm)
        home.forEach((h, i) => {
          if (!h.k || h.k >= 1) return
          h.k = Math.min(1, h.k + dt * 1.9)
          const q = smooth((h.k - 0.12) / 0.88)
          const p = h.at.clone().lerp(bagAt.clone().add(V(rand(0.02), 0.3, 0)), q)
          p.y += Math.sin(q * Math.PI) * 1.7
          put(top, i, p.toArray(), [q * 2.4, h.rot + q * 2, 0], h.k >= 1 ? 0.0001 : 1)
          if (h.k > 0.12) target.lerp(V(2.4, 3, 2.6), 0.1)
        })
        const full = clamp(taken / CART_WADS)
        fill.position.y = lerp(-0.8, 0.45, full)
        dampV(hand.position, over ? V(4, 2.4, 6) : target, 14, dt)
      },
    }
  }
}
