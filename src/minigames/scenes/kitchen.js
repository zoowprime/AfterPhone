import * as THREE from 'three'
import { ball, box, cyl, group, lathe, lin, mesh, organic, put, rock, scatter, sd, surface, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains, pour, smoke } from '../engine/fx'
import { drawn, once } from '../engine/textures'
import { V, clamp, damp, dampV, fbm, lerp, outBack, rng, smooth } from '../engine/util'

/* FAST-FOOD — plaque, friteuse, salage et assemblage des burgers */

const cook = (o) => ({ glove: M.nitrile('#23272d'), sleeve: ['#c0392b', '#7f1d14'], ...o })
const rand = (k) => (Math.random() - 0.5) * k
const std = (o) => new THREE.MeshStandardMaterial(o)
const phy = (o) => new THREE.MeshPhysicalMaterial(o)
const C = (hex) => new THREE.Color(hex)
// Dégradé cru → cuit → brûlé (v = 1 : cuit)
const tone = (raw, done, burnt) => {
  const [a, b, c] = [C(raw), C(done), C(burnt)]
  return (v) => (v < 1 ? a.clone().lerp(b, clamp(v) ** 1.15) : b.clone().lerp(c, clamp((v - 1) / 0.5)))
}

/* ---------- Cuisine en arrière-plan ---------- */

const tiles = () =>
  once('kitchen-tiles', () => {
    const t = drawn(256, 256, (c, w, h) => {
      c.fillStyle = '#b9b4aa'
      c.fillRect(0, 0, w, h)
      for (let y = 0; y < 4; y++) {
        for (let x = -1; x < 3; x++) {
          c.fillStyle = ['#f3efe6', '#ece7dc', '#f7f4ee'][(x + y * 2 + 4) % 3]
          c.fillRect(x * 128 + (y % 2) * 64 + 2, y * 64 + 2, 124, 60)
        }
      }
    })
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  })

function kitchenSet(s, { z = -8 } = {}) {
  s.background = C('#1c1613')
  const wall = tiles().clone()
  wall.repeat.set(10, 12)
  s.add(mesh(new THREE.PlaneGeometry(50, 60), std({ map: wall, roughness: 0.4 }), { at: [0, 4, z - 2] }))
  s.add(box(60, 1.1, 0.3, M.plastic('#c0281f'), { at: [0, 6.3, z - 1.8] }), box(60, 0.25, 0.32, M.plastic('#ffc53d'), { at: [0, 5.6, z - 1.8] }))
  // Étagères en inox garnies, hotte et lampes chauffantes
  const r = rng(31)
  for (const y of [1.2, 3.6]) {
    s.add(box(26, 0.16, 1.8, M.steel(), { at: [0, y, z] }))
    for (let x = -12; x < 12; x += 1.1 + r() * 0.7) {
      const h = 0.7 + r() * 1
      if (r() < 0.45) s.add(cyl(0.4, 0.36, h, M.plastic(['#e8e2d4', '#c0281f', '#f0b429', '#3f7d3b'][Math.floor(r() * 4)]), { at: [x, y + h / 2 + 0.08, z] }))
      else s.add(box(0.9, h, 0.9, r() < 0.5 ? M.steel() : M.matte('#c89a63'), { at: [x, y + h / 2 + 0.08, z] }))
    }
  }
  s.add(box(30, 1.6, 3, M.steel(), { at: [0, 8.6, z + 1] }))
  for (const x of [-7, -2.4, 2.4, 7]) s.add(lathe([[0.2, 0.9], [0.3, 0.7], [0.85, 0]], M.copper(), { at: [x, 6.2, z + 1.6] }), ball(0.34, M.glow('#ffb45e', 4), { at: [x, 6.1, z + 1.6], cast: false }))
  const l = new THREE.DirectionalLight('#fff0dc', 2.4)
  l.position.set(2, 9, 8)
  s.add(l, new THREE.AmbientLight('#ffe9d0', 0.5))
}
function kitchen(rig, { span = 6.5, look = [0, 0, 0], power = 2.7 } = {}) {
  rig.mood('kitchen', { intensity: 0.75, exposure: 0.98 })
  rig.backdrop((s) => kitchenSet(s), { blur: 2.2, light: 0.5 })
  rig.key({ color: '#fff0dc', power, at: [-3.4, 8, 4.6], look, span, soft: 6 })
  rig.lamp('#ffb468', 14, [4.5, 4.2, -1.5], 14)
}

/* ---------- Aliments (rayon du burger : 1) ---------- */

// Deux faces cuites séparément : couleur du dessus et du dessous
function twoFace(mat) {
  const u = { up: { value: C('#ffffff') }, down: { value: C('#ffffff') } }
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = position.y;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFace; uniform vec3 up; uniform vec3 down;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(down, up, smoothstep(-0.07, 0.07, vFace));')
  }
  mat.customProgramCacheKey = () => 'twoFace'
  mat.userData.face = u
  return mat
}

const pattyGeo = (n) =>
  once(`patty${n}`, () => organic((x, y, z) => {
    const a = Math.atan2(z, x)
    const R = 0.98 + (fbm(Math.cos(a) * 1.6 + n * 5, Math.sin(a) * 1.6, n) - 0.45) * 0.16
    const d = Math.max(Math.hypot(x, z) - R + 0.12, Math.abs(y) - 0.02)
    const out = Math.hypot(Math.max(Math.hypot(x, z) - R + 0.12, 0), Math.max(Math.abs(y) - 0.02, 0)) + Math.min(d, 0) - 0.115
    return out + (fbm(x * 12 + n, y * 12, z * 12) - 0.45) * 0.075 + (fbm(x * 4 + n, y * 4, z * 4) - 0.45) * 0.04
  }, [-1.2, -0.3, -1.2], [1.2, 0.3, 1.2], 0.034, null, {
    uv: 1.4,
    color: (x, y, z) => {
      const c = 0.4 + fbm(x * 15 + n, y * 15, z * 15) * 1.15
      return [c, c * 0.97, c * 0.94]
    },
  }).geometry)
const MEAT = tone('#a03a34', '#643619', '#120a07')
function patty(n = 0) {
  const mat = twoFace(phy({ vertexColors: true, roughness: 0.62, clearcoat: 0.45, clearcoatRoughness: 0.4 }))
  const m = mesh(pattyGeo(n % 2), mat)
  m.userData.cook = (up, down = up) => {
    mat.userData.face.up.value.copy(MEAT(up))
    mat.userData.face.down.value.copy(MEAT(down))
    mat.clearcoat = Math.max(0.1, 0.55 - Math.max(up, down) * 0.2)
  }
  m.userData.cook(1.02)
  return m
}

// Tranche de bacon : bandes de gras, ondule en cuisant
const RASHER = tone('#ffb9ae', '#d2744c', '#241009')
function rasher(seed = 0, len = 2.3) {
  // Deux épaisseurs : le dessus et le dessous n'ont pas la même cuisson
  const mats = [1, -1].map(() => phy({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }))
  const side = (k, mat) => {
    const s = surface(56, 9, (u, v) => {
      const w = 0.27 + Math.sin(u * 9 + seed) * 0.03
      return [(u - 0.5) * len, Math.sin(u * 15 + seed) * 0.055 + Math.sin(u * 7 + v * 4 + seed) * 0.03 + k * 0.022, (v - 0.5) * 2 * w + Math.sin(u * 8 + seed * 2) * 0.05]
    }, mat)
    const p = s.geometry.attributes.position
    const uv = s.geometry.attributes.uv
    const col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const v = uv.getY(i) + (fbm(uv.getX(i) * 5, uv.getY(i) * 2, seed) - 0.45) * 0.35
      const fat = clamp(Math.sin(v * 15 + seed) * 1.6 - 0.2)
      col.set([lerp(0.72, 1.12, fat), lerp(0.36, 1.12, fat), lerp(0.32, 0.98, fat)], i * 3)
    }
    s.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return s
  }
  const g = group(side(1, mats[0]), side(-1, mats[1]))
  g.userData.cook = (up, down = up) => {
    mats[0].color.copy(RASHER(up))
    mats[1].color.copy(RASHER(down))
  }
  g.userData.cook(1)
  return g
}
function rashers(n = 2) {
  const list = Array.from({ length: n }, (_, i) => {
    const b = rasher(i * 2.1 + 0.4)
    b.position.set((i % 2) * 0.12 - 0.06, 0, (i - (n - 1) / 2) * 0.68)
    b.rotation.y = (i % 2 ? 1 : -1) * 0.08
    return b
  })
  const g = group(...list)
  g.userData.cook = (a, b) => list.forEach((x) => x.userData.cook(a, b))
  return g
}

// Panure : grosse croûte irrégulière
const CRUST = tone('#f0ddb0', '#d88d2c', '#26130a')
const crustGeo = (kind) =>
  once(`crust|${kind}`, () => {
    const big = kind === 'fillet'
    const r = big ? [1.0, 0.24, 0.92] : [0.4, 0.2, 0.3]
    const k = big ? 1 : 1.9
    const b = r.map((v) => v + 0.2)
    return organic((x, y, z) => sd.ellipsoid(x, y, z, [0, 0, 0], r) + (fbm(x * 3.2 * k, y * 3 * k, z * 3.2 * k) - 0.45) * (big ? 0.24 : 0.11) + (fbm(x * 11 * k, y * 11 * k, z * 11 * k + 4) - 0.45) * (big ? 0.12 : 0.05), b.map((v) => -v), b, big ? 0.048 : 0.036, null, {
      uv: 1.4,
      color: (x, y, z) => {
        const c = 0.55 + fbm(x * 9 * k, y * 9 * k, z * 9 * k + 4) * 1.05
        return [c * 1.04, c, c * 0.88]
      },
    }).geometry
  })
const crustMat = () => std({ vertexColors: true, roughness: 0.72 })
function fillet() {
  const mat = crustMat()
  mat.color.copy(CRUST(1))
  const m = mesh(crustGeo('fillet'), mat)
  m.userData.cook = (v) => mat.color.copy(CRUST(v))
  return m
}

// Pains : dôme brioché, mie toastée, sésame
const BUN = (v) => C('#f1cd86').lerp(C('#b8651f'), clamp(v)).toArray()
function shade(m, fn) {
  const p = m.geometry.attributes.position
  const c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i)), i * 3)
  m.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return m
}
const bunMat = () => phy({ vertexColors: true, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 })
const crumb = (y, up) =>
  shade(surface(72, 16, (u, v) => {
    const a = (up ? 1 : -1) * u * Math.PI * 2
    const [x, z] = [Math.cos(a) * v * 1.05, -Math.sin(a) * v * 1.05]
    return [x, y + (up ? 1 : -1) * (fbm(x * 7, z * 7, 5) - 0.45) * 0.05 * (1 - v ** 6), z]
  }, std({ vertexColors: true, roughness: 0.95 })), (x, _, z) => {
    const r = Math.hypot(x, z)
    return C('#fbe9bd').lerp(C('#c98a42'), clamp((r - 0.78) * 2.4 + (fbm(x * 8, z * 8, 2) - 0.42) * 1.5)).toArray()
  })
function heel() {
  const crust = shade(lathe([[0, -0.3], [0.8, -0.3], [0.98, -0.24], [1.06, -0.1], [1.04, 0]], bunMat(), { soft: 40 }), (x, y) => BUN(0.9 - clamp((y + 0.12) * 5) * 0.7))
  return group(crust, crumb(0, true))
}
function crown() {
  const dome = shade(lathe([[1.0, 0], [1.08, 0.08], [1.06, 0.26], [0.92, 0.5], [0.64, 0.68], [0.3, 0.76], [0, 0.78]], bunMat(), { soft: 50 }), (x, y, z) => BUN(clamp(y * 1.7 - 0.12) + (fbm(x * 3, y * 3, z * 3) - 0.45) * 0.35))
  const r = rng(8)
  const n = 74
  const seeds = scatter(new THREE.SphereGeometry(1, 8, 6), std({ roughness: 0.5 }), n, (i) => {
    const d = Math.sqrt((i + 0.5) / n) * 0.86
    const a = i * 2.4 + r() * 0.4
    const y = 0.78 - 0.44 * d ** 2.6
    return { at: [Math.cos(a) * d, y - 0.005, Math.sin(a) * d], rot: [r() * 0.5, r() * 6, r() * 0.4], scale: [0.045, 0.018, 0.027], color: ['#fbf0d2', '#f3dfae', '#fff8e6'][i % 3] }
  })
  return group(dome, seeds, crumb(0.005, false))
}

function lettuce() {
  const m = surface(110, 14, (u, v) => {
    const a = u * Math.PI * 2
    const r = v * (1.14 + (fbm(Math.cos(a) * 2, Math.sin(a) * 2, 4) - 0.45) * 0.4)
    const k = v ** 3
    return [Math.cos(a) * r, 0.05 + (Math.sin(a * 13) * 0.085 + Math.sin(a * 23 + 1) * 0.05) * k + (fbm(Math.cos(a) * r * 4, Math.sin(a) * r * 4, 1) - 0.45) * 0.08 - k * 0.07, -Math.sin(a) * r]
  }, phy({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.35 }))
  return shade(m, (x, y, z) => C('#e4f2a6').lerp(C('#4f9a26'), clamp(Math.hypot(x, z) * 1.15 - 0.3 + (fbm(x * 6, z * 6, 3) - 0.45) * 0.8)).toArray())
}
const tomatoFace = () =>
  once('tomato-slice', () => drawn(256, 256, (c) => {
    c.fillStyle = '#c9251a'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#e4513b'
    c.beginPath()
    c.arc(128, 128, 112, 0, 7)
    c.fill()
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate(128, 128)
      c.rotate(i * 1.2566)
      c.fillStyle = '#b8301c'
      c.beginPath()
      c.ellipse(64, 0, 34, 27, 0, 0, 7)
      c.fill()
      c.fillStyle = '#f2b35c'
      for (let k = 0; k < 7; k++) {
        c.beginPath()
        c.ellipse(52 + (k % 4) * 10, -13 + Math.floor(k / 2) * 9, 5.5, 3.2, k, 0, 7)
        c.fill()
      }
      c.restore()
    }
    c.fillStyle = '#ef8a6c'
    c.beginPath()
    c.arc(128, 128, 18, 0, 7)
    c.fill()
  }))
function tomatoes() {
  const face = phy({ map: tomatoFace(), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12 })
  const skin = phy({ color: '#c3200f', roughness: 0.25, clearcoat: 1 })
  return group(...[[0.44, 0.1, 0], [-0.36, -0.4, 0.03], [-0.3, 0.46, 0.05]].map(([x, z, y], i) => mesh(new THREE.CylinderGeometry(0.58, 0.57, 0.1, 44), [skin, face, face], { at: [x, 0.05 + y, z], rot: [0.03 * i, i * 1.7, 0.03] })))
}
function onions() {
  const mat = phy({ color: '#f4eaf4', roughness: 0.22, clearcoat: 1, transparent: true, opacity: 0.94 })
  const rim = phy({ color: '#8e3a78', roughness: 0.3, clearcoat: 1 })
  return group(...[[0.36, 0.2, 0.5], [-0.4, 0.3, 0.46], [0, -0.42, 0.52], [0.05, 0.05, 0.3], [-0.42, -0.3, 0.3], [0.5, -0.36, 0.28]].flatMap(([x, z, r], i) => [0, 0.09].slice(0, r > 0.4 ? 2 : 1).map((k) => mesh(new THREE.TorusGeometry(r - k * 1.6, 0.042, 10, 44), k ? mat : i % 2 ? rim : mat, { at: [x, 0.04 + (i % 3) * 0.028, z], rot: [Math.PI / 2 + (i % 2 ? 0.07 : -0.05), 0, 0], scale: [1, 1, 0.9] }))))
}
function cheese() {
  const f = (k) => (u, v) => {
    const x = (u - 0.5) * 1.96
    const z = (v - 0.5) * 1.96
    const over = Math.max(0, Math.hypot(x, z) - 0.92)
    const q = 1 - over * 0.42
    return [x * q, 0.045 * k - over * over * 1.5 - over * 0.32, z * q]
  }
  const mat = phy({ color: '#fcae1a', roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.3, side: THREE.DoubleSide, sheen: 0.4, sheenColor: C('#ffe08a') })
  return group(surface(30, 30, f(1), mat), surface(30, 30, f(0), mat))
}
function sauce() {
  const g = organic((x, y, z) => {
    let d = 9
    for (let i = 0; i < 26; i++) {
      const a = i * 0.72
      const r = 0.1 + i * 0.027
      d = sd.smin(d, sd.ellipsoid(x, y, z, [Math.cos(a) * r, 0, Math.sin(a) * r], [0.19, 0.075, 0.19]), 0.06)
    }
    return sd.smax(d, -y - 0.03, 0.03)
  }, [-1.1, -0.1, -1.1], [1.1, 0.16, 1.1], 0.045, phy({ color: '#e8834f', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }))
  return g
}
function egg() {
  const white = organic((x, y, z) => {
    const a = Math.atan2(z, x)
    const R = 0.94 + Math.sin(a * 3 + 1) * 0.09 + Math.sin(a * 5) * 0.05
    return Math.max(Math.hypot(x, z) - R, Math.abs(y) - 0.045 - Math.exp(-((Math.hypot(x, z) / 0.5) ** 2)) * 0.04) * 0.7 - 0.02 + (fbm(x * 5, 1, z * 5) - 0.45) * 0.05
  }, [-1.2, -0.2, -1.2], [1.2, 0.25, 1.2], 0.05, phy({ vertexColors: true, roughness: 0.35, clearcoat: 0.7 }), {
    color: (x, y, z) => lin('#fffdf4').map((v, i) => v * lerp(1, [0.62, 0.4, 0.2][i], clamp((Math.hypot(x, z) - 0.84) * 5))),
  })
  return group(white, ball(0.36, phy({ color: '#ffa310', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 }), { at: [0, 0.05, 0], scale: [1, 0.52, 1] }))
}

// Épaisseur prise dans le burger, hauteur du centre, fabrication
export const LAYERS = {
  sauce: { h: 0.05, y: 0.02, make: sauce },
  salade: { h: 0.11, y: 0.02, make: lettuce },
  steak: { h: 0.25, y: 0.13, make: () => patty(0) },
  tomate: { h: 0.14, y: 0.01, make: tomatoes },
  oignon: { h: 0.09, y: 0, make: onions },
  cheddar: { h: 0.045, y: 0.01, make: cheese },
  bacon: { h: 0.12, y: 0.07, make: () => rashers(3) },
  poulet: { h: 0.4, y: 0.2, make: fillet },
  oeuf: { h: 0.13, y: 0.06, make: egg },
  chapeau: { h: 0.78, y: 0, make: crown },
}

/* ---------- Plaque de cuisson ---------- */

export const GRILL_X = [-3.15, -1.05, 1.05, 3.15]
export function grillScene(itemId) {
  return (rig) => {
    if (rig.tall) rig.aspect = 1.42
    rig.view([0, 7, 8.9], [0, 0, 1], 33)
    kitchen(rig, { span: 6.4 })
    const bacon = itemId === 'bacon_grille'
    // Plaque d'acier culottée, rebords, bac à graisse
    const seared = drawn(1024, 512, (c, w, h) => {
      c.fillStyle = '#4b4744'
      c.fillRect(0, 0, w, h)
      const r = rng(3)
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(${r() < 0.5 ? '20,15,12' : '125,112,100'},${0.015 + r() * 0.035})`
        c.beginPath()
        c.ellipse(r() * w, r() * h, 6 + r() * 34, 4 + r() * 20, r() * 3, 0, 7)
        c.fill()
      }
      for (const x of GRILL_X) {
        const px = (x / 9.4 + 0.5) * w
        const g = c.createRadialGradient(px, h * 0.45, 20, px, h * 0.45, 130)
        g.addColorStop(0, 'rgba(24,14,8,0.75)')
        g.addColorStop(0.7, 'rgba(45,26,14,0.4)')
        g.addColorStop(1, 'rgba(45,26,14,0)')
        c.fillStyle = g
        c.fillRect(px - 140, 0, 280, h)
      }
    })
    seared.userData.own = true
    rig.add(box(9.6, 0.4, 5, phy({ map: seared, metalness: 0.65, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.22 }), { at: [0, -0.2, -0.1], r: 0.05 }))
    rig.add(box(10, 1.2, 0.18, M.steel(), { at: [0, 0.35, -2.65] }), box(0.18, 0.8, 5.1, M.steel(), { at: [-4.9, 0.15, -0.1] }), box(0.18, 0.8, 5.1, M.steel(), { at: [4.9, 0.15, -0.1] }))
    rig.worktop(box(26, 0.5, 5.4, M.steelTop(), { at: [0, -0.62, 4.4], r: 0.06 }))
    rig.add(box(26, 0.5, 6, M.steelTop(), { at: [0, -0.75, -1], r: 0.06 }))
    // Plateau de service, garni d'un papier
    const tray = group(box(9, 0.08, 1.7, M.metal('#cfd5d9', 0.3), { r: 0.04 }), box(8.6, 0.02, 1.4, M.matte('#f3ead7'), { at: [0, 0.055, 0], r: 0.005 }), ...[-0.85, 0.85].map((z) => box(9, 0.16, 0.06, M.metal('#cfd5d9', 0.3), { at: [0, 0.06, z] })), ...[-4.5, 4.5].map((x) => box(0.06, 0.16, 1.7, M.metal('#cfd5d9', 0.3), { at: [x, 0.06, 0] })))
    tray.position.set(0, -0.3, 3.65)
    rig.add(tray)

    const Z = -0.25
    const pieces = GRILL_X.map((x, i) => {
      const o = bacon ? rashers(2) : patty(i)
      const pool = mesh(new THREE.CircleGeometry(1.15, 40), phy({ color: '#6b4420', roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false }), { rot: [-Math.PI / 2, 0, 0], at: [x, 0.006, Z], cast: false })
      const g = group(o)
      g.rotation.y = i * 1.3 * (bacon ? 0.04 : 1)
      g.visible = pool.visible = false
      rig.add(g, pool)
      return { o, g, pool, x, seen: false }
    })
    // Spatule
    const blade = group(
      box(1.15, 0.03, 1.15, M.steel('#d5dade', 0.22), { at: [0, 0, 0], r: 0.012 }),
      tube([[0, 0.02, 0.5], [0, 0.3, 1.0], [0, 0.55, 1.7]], 0.055, M.steel(), { n: 20 }),
    )
    const handle = hold('grip', cyl(0.12, 0.1, 2.6, M.polymer(), { at: [0, 1.2, 0] }), cook({ at: 1.3, roll: 2.5, scale: 1.05 }))
    handle.position.set(0, 0.52, 1.6)
    handle.rotation.x = Math.PI / 2 - 0.36
    const spat = group(blade, handle)
    spat.position.set(2, 1.4, 3)
    rig.add(spat)

    const steam = smoke(rig, 110)
    const fat = grains(rig, new THREE.SphereGeometry(1, 6, 5), phy({ color: '#f0c070', roughness: 0.1, clearcoat: 1 }), 130, { gravity: 9, bounce: 0.1 })
    const T = V()
    const puff = (x, n) => {
      for (let k = 0; k < n; k++) steam.emit({ at: [x + rand(1.3), 0.2, Z + rand(1.1)], vel: [rand(0.5), 1 + Math.random() * 0.8, rand(0.3)], size: 0.7, grow: 2.2, alpha: 0.16, life: 1.5 })
      for (let k = 0; k < n * 2; k++) {
        const a = Math.random() * 6.28
        fat.emit({ at: [x + Math.cos(a) * 0.9, 0.08, Z + Math.sin(a) * 0.9], vel: [Math.cos(a) * 1.2, 1.3 + Math.random() * 1.6, Math.sin(a) * 1.2], size: 0.02 + Math.random() * 0.025, life: 0.8 })
      }
    }
    return {
      point: (i) => rig.project(V(GRILL_X[i], 0.2, Z)),
      gauge: (i) => rig.project(V(GRILL_X[i], 0, Z + 1.72)),
      flip: (i) => {
        puff(GRILL_X[i], 9)
        rig.shake(0.12)
      },
      update({ list, pointer }, dt) {
        let busy = -1
        list.forEach(({ on, side, done, burnt, since }, i) => {
          const q = pieces[i]
          q.g.visible = on >= 0
          q.pool.visible = on >= 0 && side < 2
          if (on < 0) return
          if (!q.seen) {
            q.seen = true
            puff(q.x, 8)
          }
          q.pool.scale.setScalar(0.75 + clamp(done[0]) * 0.3)
          q.pool.material.opacity = 0.2 + clamp(done[0]) * 0.3
          // up/down : faces de l'objet, qui tourne sur lui-même au retournement
          q.o.userData.cook(side ? done[1] : done[0] * 0.18, done[0])
          const shrink = 1 - clamp((done[0] + done[1]) / 2) * 0.1
          const base = bacon ? 0.08 : 0.15
          const turn = side ? smooth(clamp(since / 0.5)) : 0
          if (side === 2) {
            const k = clamp(since / 0.7)
            if (k < 1) busy = i
            q.g.position.set(q.x * lerp(1, 0.94, smooth(k)), lerp(base, -0.12, smooth(k)) + Math.sin(k * Math.PI) * 1, lerp(Z, 3.65, smooth(k)))
            q.o.rotation.x = Math.PI
          } else {
            const fall = clamp(on / 0.28)
            const hop = side ? Math.sin(clamp(since / 0.5) * Math.PI) * 1.25 : 0
            if (side && since < 0.5) busy = i
            q.g.position.set(q.x, base + (1 - fall * fall) * 1.6 + hop, Z)
            q.o.rotation.x = Math.PI * turn
          }
          q.g.scale.set(shrink * 0.92, 1 + (1 - shrink) * 1.6, shrink * 0.92)
          const v = side ? done[1] : done[0]
          const hot = side === 2 ? (since < 5 ? 2.5 : 0) : burnt ? 16 : 3 + v * 5
          if (Math.random() < dt * hot) steam.emit({ at: [q.g.position.x + rand(1.2), q.g.position.y + 0.15, q.g.position.z + rand(1)], vel: [rand(0.2), 0.8, 0], size: 0.6, grow: 2.4, alpha: burnt ? 0.5 : 0.09, color: burnt ? '#2b2522' : '#ffffff', life: 1.8 })
          if (side < 2 && Math.random() < dt * 14) {
            const a = Math.random() * 6.28
            fat.emit({ at: [q.x + Math.cos(a), 0.03, Z + Math.sin(a)], vel: [rand(0.7), 0.7 + Math.random() * 1.1, rand(0.7)], size: 0.012 + Math.random() * 0.016, life: 0.5 })
          }
        })
        if (busy >= 0) T.copy(pieces[busy].g.position).add(V(0, -0.2, 0.15))
        else if (pointer) {
          const g = rig.ground(pointer.x, pointer.y, 0.3)
          let near = GRILL_X[0]
          for (const x of GRILL_X) if (Math.abs(x - g.x) < Math.abs(near - g.x)) near = x
          T.set(near, 0.12, Z + 1.35)
        } else T.set(3.6, 0.9, 3)
        dampV(spat.position, T, busy >= 0 ? 34 : 10, dt)
        spat.rotation.x = damp(spat.rotation.x, busy >= 0 ? 0.25 : 0.04, 14, dt)
        steam.step(dt)
        fat.step(dt)
      },
    }
  }
}

/* ---------- Friteuse ---------- */

const FOODS = {
  frites: { n: 54, geo: () => new THREE.BoxGeometry(0.105, 0.105, 1), mat: () => std({ roughness: 0.55 }), tone: tone('#f2e8bf', '#eeb03a', '#331a0a'), size: (r) => [0.9 + r() * 0.3, 0.9 + r() * 0.3, 0.7 + r() * 0.5], lie: true },
  nuggets: { n: 13, geo: () => crustGeo('nugget'), mat: crustMat, tone: CRUST, size: (r) => 0.88 + r() * 0.2 },
  poulet_croustillant: { n: 4, geo: () => crustGeo('fillet'), mat: crustMat, tone: CRUST, size: (r) => 0.5 + r() * 0.06 },
}
export const foodOf = (id) => (FOODS[id] ? id : 'frites')

// Tas d'aliments dans un rectangle w × d ; hop(i) → hauteur et rotation en plus
function pile(id, count, w, d, layers, seed = 1) {
  const F = FOODS[foodOf(id)]
  const mat = F.mat()
  const r = rng(seed)
  const items = Array.from({ length: count }, (_, i) => {
    const level = Math.floor((i / count) * layers)
    const k = 1 - (level / layers) * 0.45
    return { at: [(r() - 0.5) * w * k, level * (F.lie ? 0.1 : 0.2) + r() * 0.05, (r() - 0.5) * d * k], rot: F.lie ? [(r() - 0.5) * 0.35, r() * 6.28, r() * 1.5] : [(r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7], s: F.size(r), k: r() }
  })
  const m = scatter(F.geo(), mat, count, (i) => ({ at: items[i].at, rot: items[i].rot, scale: items[i].s, color: C('#ffffff').multiplyScalar(0.86 + items[i].k * 0.22) }))
  m.userData.tone = (v) => mat.color.copy(F.tone(v))
  m.userData.hop = (fn) => items.forEach((o, i) => {
    const [y, t] = fn(o.k)
    put(m, i, [o.at[0], o.at[1] + y, o.at[2]], [o.rot[0] + t, o.rot[1] + t * 0.4, o.rot[2]], o.s)
  })
  return m
}

const wire = () =>
  once('wire', () => {
    const t = drawn(64, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h)
      c.strokeStyle = '#ffffff'
      c.lineWidth = 9
      c.strokeRect(0, 0, w, h)
    })
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  })
function basketOf(w, h, d) {
  const side = (a, b, o) => {
    const t = wire().clone()
    t.repeat.set(Math.round(a / 0.13), Math.round(b / 0.13))
    return mesh(new THREE.PlaneGeometry(a, b), std({ color: '#d4dade', map: t, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.9, roughness: 0.3 }), o)
  }
  const s = M.steel('#d8dde1', 0.25)
  const rim = [[-w / 2, h, -d / 2], [w / 2, h, -d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2]]
  return group(
    side(w, d, { rot: [-Math.PI / 2, 0, 0] }),
    side(w, h, { at: [0, h / 2, d / 2] }),
    side(w, h, { at: [0, h / 2, -d / 2] }),
    side(d, h, { at: [w / 2, h / 2, 0], rot: [0, Math.PI / 2, 0] }),
    side(d, h, { at: [-w / 2, h / 2, 0], rot: [0, Math.PI / 2, 0] }),
    ...rim.map((a, i) => tube([a, rim[(i + 1) % 4]], 0.035, s, { n: 2, seg: 8 })),
    // Manche vers le joueur
    tube([[-0.3, h, d / 2], [-0.12, h + 0.22, d / 2 + 0.6], [-0.1, h + 0.3, d / 2 + 1.1]], 0.035, s, { n: 18, seg: 8 }),
    tube([[0.3, h, d / 2], [0.12, h + 0.22, d / 2 + 0.6], [0.1, h + 0.3, d / 2 + 1.1]], 0.035, s, { n: 18, seg: 8 }),
    cyl(0.14, 0.15, 1.15, M.polymer('#26292d'), { at: [0, h + 0.38, d / 2 + 1.55], rot: [Math.PI / 2 - 0.16, 0, 0] }),
  )
}

export const FRY_X = [-2.7, 0, 2.7]
export function fryScene(itemId) {
  return (rig) => {
    if (rig.tall) rig.aspect = 1.55
    rig.view([0, 6, 8.6], [0, 0.35, 0.35], 32)
    kitchen(rig, { span: 6.4 })
    const steelM = M.steelTop('#c3cbd0')
    const [W, D] = [2.1, 2.7]
    // Bacs : dessus de la friteuse percé de trois cuves
    const xs = [-5.4, ...FRY_X.flatMap((x) => [x - W / 2, x + W / 2]), 5.4]
    for (let i = 0; i < xs.length; i += 2) rig.add(box(xs[i + 1] - xs[i], 0.35, D + 1.6, steelM, { at: [(xs[i] + xs[i + 1]) / 2, 0.18, 0], r: 0.02 }))
    for (const z of [-1, 1]) rig.add(box(10.8, 0.35, 0.8, steelM, { at: [0, 0.18, z * (D / 2 + 0.4)], r: 0.02 }))
    rig.add(box(11, 2.6, 0.3, M.steel('#c9d0d6', 0.38, 2), { at: [0, 1.2, -2.3] }))
    rig.add(tube([[-5, 1.7, -2.02], [5, 1.7, -2.02]], 0.07, M.chrome(), { n: 4 }))
    rig.add(box(10.9, 2, 0.2, M.steel('#b9c1c7', 0.35, 2), { at: [0, -0.8, 2.12] }))
    for (const x of FRY_X) rig.add(cyl(0.24, 0.26, 0.16, M.polymer(), { at: [x, -0.35, 2.3], rot: [Math.PI / 2, 0, 0] }), box(0.05, 0.2, 0.03, M.matte('#ffffff'), { at: [x, -0.24, 2.39] }), ball(0.07, M.glow('#ff8a2a', 3), { at: [x + 0.5, -0.35, 2.26], cast: false }))
    rig.worktop(box(26, 0.4, 5, M.steelTop(), { at: [0, -1.6, 4.6] }))
    // Huile : couleur chaude, dense au fond
    const oils = FRY_X.map((x) => {
      rig.add(box(W, 0.1, D, M.matte('#3a2008'), { at: [x, -1.2, 0], r: 0.01 }))
      for (const s of [-1, 1]) rig.add(box(0.04, 1.4, D, M.steel('#a98b5a'), { at: [x + s * (W / 2 + 0.01), -0.5, 0], r: 0.005 }), box(W, 1.4, 0.04, M.steel('#a98b5a'), { at: [x, -0.5, s * (D / 2 + 0.01)], r: 0.005 }))
      const o = surface(26, 32, (u, v) => [(u - 0.5) * W, 0, (v - 0.5) * D], M.liquid('#c9811c', 0.62), { at: [x, -0.02, 0], cast: false })
      o.renderOrder = 2
      rig.add(o)
      return o
    })
    const F = FOODS[foodOf(itemId)]
    const baskets = FRY_X.map((x, i) => {
      const b = basketOf(1.8, 0.95, 2.2)
      const food = pile(itemId, F.n, 1.35, 1.55, F.lie ? 5 : 2, i * 7 + 3)
      food.position.y = F.lie ? 0.2 : 0.3
      const g = group(b, food)
      g.position.set(x, 1.8, 0)
      rig.add(g)
      return { g, food, seen: false }
    })
    const palm = hold('grip', group(), cook({ at: 0, roll: 2.5, scale: 1.05 }))
    palm.rotation.x = Math.PI / 2 - 0.16
    const arm = group(palm)
    arm.position.set(4, 2, 5)
    rig.add(arm)
    // Bulles serrées à la surface
    const NB = 150
    const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), phy({ color: '#ffd98a', roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1, depthWrite: false }), NB * 3)
    bub.frustumCulled = false
    bub.renderOrder = 3
    rig.add(bub)
    const bubs = Array.from({ length: NB * 3 }, () => ({ k: Math.random(), x: rand(1), z: rand(1), s: 0.5 + Math.random() }))
    const steam = smoke(rig, 130)
    const drops = grains(rig, new THREE.SphereGeometry(1, 6, 5), phy({ color: '#e9a63a', roughness: 0.05, clearcoat: 1 }), 120, { gravity: 9, bounce: 0 })
    const T = V()
    return {
      point: (i) => rig.project(V(FRY_X[i], 0.35, 0)),
      gauge: (i) => rig.project(V(FRY_X[i], 0.3, D / 2 + 0.75)),
      lift: () => rig.shake(0.15),
      update({ list, pointer }, dt) {
        let busy = -1
        list.forEach(({ on, v, out }, i) => {
          const q = baskets[i]
          q.food.userData.tone(v)
          const wet = on >= 0 && out < 0
          if (wet && !q.seen) {
            q.seen = true
            for (let k = 0; k < 14; k++) steam.emit({ at: [FRY_X[i] + rand(1.6), 0.2, rand(2)], vel: [rand(0.6), 1.2 + Math.random(), 0], size: 0.8, grow: 2.2, alpha: 0.18, life: 1.6 })
          }
          const down = on < 0 ? 0 : smooth(clamp(on / 0.5))
          const up = out < 0 ? 0 : outBack(clamp(out / 0.55))
          if (out >= 0 && out < 0.6) busy = i
          // Relevé : le panier s'accroche à la barre et s'égoutte
          q.g.position.y = lerp(1.7, -0.5, down) + up * 1.75 + (wet ? Math.sin(rig.time * 9 + i) * 0.012 : 0)
          q.g.position.z = -up * 0.35
          q.g.rotation.x = up * 0.16
          q.food.userData.hop((k) => [wet ? Math.sin(rig.time * 5 + k * 40) * 0.035 + 0.1 * k : 0, wet ? Math.sin(rig.time * 3 + k * 50) * 0.08 : 0])
          const power = wet ? 1 - clamp(v) * 0.35 : 0
          for (let k = 0; k < NB; k++) {
            const b = bubs[i * NB + k]
            b.k += dt * (1.6 + b.s)
            if (b.k > 1) {
              b.k = 0
              b.x = rand(1)
              b.z = rand(1)
            }
            const s = k / NB < power ? Math.sin(b.k * Math.PI) * 0.07 * b.s : 0.0001
            put(bub, i * NB + k, [FRY_X[i] + b.x * 1.95, 0.0, b.z * 2.55], [0, 0, 0], [s, s * 0.7, s])
          }
          const p = oils[i].geometry.attributes.position
          for (let k = 0; k < p.count; k++) p.setY(k, (fbm(p.getX(k) * 3 + rig.time * 1.4, p.getZ(k) * 3, rig.time * 1.8 + i) - 0.45) * (0.015 + power * 0.12))
          p.needsUpdate = true
          oils[i].geometry.computeVertexNormals()
          const burnt = v > 1.3
          if (Math.random() < dt * (wet ? 9 : out >= 0 && out < 5 ? 3 : 0.6)) steam.emit({ at: [FRY_X[i] + rand(1.5), Math.max(0.2, q.g.position.y + 0.6), rand(1.8)], vel: [rand(0.2), 0.9, 0], size: 0.7, grow: 2.3, alpha: burnt ? 0.5 : 0.1, color: burnt ? '#2e2823' : '#ffffff', life: 1.9 })
          if (out > 0.3 && out < 3 && Math.random() < dt * 30 * (1 - out / 3)) drops.emit({ at: [FRY_X[i] + rand(1.5), q.g.position.y, rand(1.8)], vel: [0, -0.4, 0], size: 0.035, floor: 0, life: 0.7 })
        })
        let tz = 0
        if (busy >= 0) {
          T.copy(baskets[busy].g.position).add(V(0, 1.36, 2.75))
          tz = 0.1
        } else if (pointer) {
          const x = rig.ground(pointer.x, pointer.y, 0.4).x
          let near = 0
          FRY_X.forEach((f, i) => { if (Math.abs(f - x) < Math.abs(FRY_X[near] - x)) near = i })
          T.copy(baskets[near].g.position).add(V(0, 1.42, 2.85))
        } else T.set(4.4, 1.6, 4.4)
        dampV(arm.position, T, busy >= 0 ? 40 : 10, dt)
        arm.rotation.x = damp(arm.rotation.x, tz, 12, dt)
        bub.instanceMatrix.needsUpdate = true
        steam.step(dt)
        drops.step(dt)
      },
    }
  }
}

/* ---------- Égoutter et saler ---------- */

export function saltScene(itemId) {
  return (rig) => {
    if (rig.tall) rig.aspect = 1.25
    rig.view([0, 5.4, 8], [0, 0.95, 0], 32)
    kitchen(rig, { span: 5 })
    rig.worktop(box(26, 0.5, 8, M.steelTop(), { at: [0, -0.25, 0.6] }))
    // Grand bac en inox garni de papier
    const s = M.metal('#cdd4d8', 0.28)
    const pan = group(box(5, 0.08, 3.2, s, { at: [0, 0.06, 0] }), ...[-1, 1].flatMap((k) => [box(5.1, 0.75, 0.08, s, { at: [0, 0.4, k * 1.6], rot: [k * 0.12, 0, 0] }), box(0.08, 0.75, 3.2, s, { at: [k * 2.5, 0.4, 0], rot: [0, 0, -k * 0.12] })]))
    const paper = surface(30, 20, (u, v) => [(u - 0.5) * 4.7, 0.13 + (Math.abs(u - 0.5) * 2) ** 6 * 0.6 + (Math.abs(v - 0.5) * 2) ** 6 * 0.5 + (fbm(u * 9, v * 6, 2) - 0.45) * 0.07, (v - 0.5) * 3], std({ color: '#efe0c2', roughness: 0.9, side: THREE.DoubleSide }))
    const F = FOODS[foodOf(itemId)]
    const food = pile(itemId, F.lie ? 170 : F.n * 2 + 2, 3.6, 2.1, F.lie ? 8 : 3, 11)
    food.position.y = F.lie ? 0.22 : 0.36
    food.scale.setScalar(F.lie ? 1.05 : 1.15)
    food.userData.tone(1)
    const all = group(pan, paper, food)
    rig.add(all)
    // Salière tenue à l'envers
    const shaker = group(
      lathe([[0, 0], [0.3, 0.02], [0.36, 0.1], [0.36, 0.3]], M.chrome()),
      lathe([[0.36, 0.3], [0.38, 0.4], [0.33, 0.95], [0.4, 1.3], [0, 1.34]], M.glass('#eef7fa', 0.16, 0.6)),
      cyl(0.31, 0.33, 0.55, M.matte('#fdfdfb'), { at: [0, 0.6, 0] }),
    )
    const arm = hold('cup', shaker, cook({ at: 0.75, roll: 0.6, scale: 1.05 }))
    rig.add(arm)
    const salt = grains(rig, rock(2, 0.2, 0), std({ color: '#ffffff', roughness: 0.4 }), 420, { bounce: 0.12 })
    const steam = smoke(rig, 50)
    let last = -9
    let kick = 0
    let side = 1
    const P = V(0.9, 2.3, 0.2)
    return {
      target: () => rig.project(V(0, 1.0, 0)),
      hit(power) {
        last = rig.time
        kick = 0.35 + power * 0.65
        side = -side
        rig.shake(0.18 * kick)
        for (let i = 0; i < 26 + power * 40; i++) salt.emit({ at: [arm.position.x + rand(0.4), arm.position.y - 0.05, arm.position.z + rand(0.4)], vel: [rand(2.4) - side * 0.6, -1.6 - Math.random() * 2, rand(2)], size: 0.022 + Math.random() * 0.018, floor: 0.45 + Math.random() * 0.45, life: 3.4 })
      },
      update({ idle }, dt) {
        const a = rig.time - last
        const j = a < 0.55 ? Math.sin((a / 0.55) * Math.PI) * kick : 0
        food.userData.hop((k) => [j * (0.1 + k * 0.75), a < 0.55 ? Math.sin((a / 0.55) * Math.PI * 2) * (k - 0.5) * kick : 0])
        all.position.y = -Math.sin(clamp(a / 0.18) * Math.PI) * 0.05 * kick
        P.set(Math.sin(rig.time * 1.1) * 1.1, 1.85, 0.5 + Math.cos(rig.time * 0.8) * 0.3)
        if (idle) P.set(3, 2.2, 1.2)
        dampV(arm.position, P, 7, dt)
        arm.rotation.z = -0.35 + Math.sin(clamp(a / 0.26) * Math.PI) * 0.5 * side
        arm.position.y -= Math.sin(clamp(a / 0.26) * Math.PI) * 0.12
        if (Math.random() < dt * 5) steam.emit({ at: [rand(3), 0.9, rand(1.6)], vel: [rand(0.2), 0.7, 0], size: 0.7, grow: 2.2, alpha: 0.13, life: 2 })
        salt.step(dt)
        steam.step(dt)
      },
    }
  }
}

/* ---------- Assemblage du burger ---------- */

const REACH = 1.55 // écart du jeu (1) → distance dans la scène
const HANG = 1.25 // hauteur de l'ingrédient au-dessus du burger

function squeezer() {
  return group(lathe([[0, 1.75], [0.36, 1.72], [0.4, 1.5], [0.4, 0.75], [0.3, 0.6], [0.3, 0.5]], M.plastic('#e8834f', 0.3), { soft: 30, seg: 36 }), lathe([[0.32, 0.6], [0.32, 0.46], [0.12, 0.34], [0.05, 0]], M.plastic('#fff4e0'), { seg: 30 }))
}

export function stackScene(p) {
  return (rig) => {
    // Téléphone : deux rangées de bacs, cadrage plus serré
    const tall = rig.tall
    if (tall) rig.aspect = 1.02
    rig.view(tall ? [0, 6.2, 11.4] : [0, 4.5, 10.2], tall ? [0, 1.95, 0] : [0, 1.25, 0], 33)
    kitchen(rig, { span: 6.2, look: [0, 0.4, 0] })
    rig.worktop(box(30, 0.5, 9, M.steelTop(), { at: [0, -0.25, 0.4] }))
    // Planche et papier d'emballage
    rig.add(box(4.6, 0.2, 3, M.wood('#c99a62', '#8b5e34', 1.4, 0.8), { at: [0, 0.1, 1.85], r: 0.08 }))
    const wrapT = drawn(256, 256, (c) => {
      c.fillStyle = '#fbf3e0'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#d3392c'
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) c.fillRect(x * 32, y * 32, 32, 32)
    })
    wrapT.userData.own = true
    rig.add(surface(24, 24, (u, v) => [(u - 0.5) * 2.7, 0.215 + (fbm(u * 5, v * 5, 1) - 0.4) * 0.03 + Math.max(0, Math.hypot(u - 0.5, v - 0.5) - 0.5) * 0.5, (v - 0.5) * 2.5], std({ map: wrapT, roughness: 0.85, side: THREE.DoubleSide }), { at: [0, 0, 1.85], rot: [0, 0.35, 0] }))
    const B = V(0, 0.24, 1.85)
    const bottom = heel()
    bottom.position.set(0, B.y + 0.3, B.z)
    rig.add(bottom)
    const base = B.y + 0.3

    // Bacs gastronomes
    const n = p.trays.length
    const front = tall ? Math.ceil(n / 2) : n
    const spots = p.trays.map((_, i) => {
      const row = i < front ? 0 : 1
      const k = row ? i - front : i
      const m = row ? n - front : front
      const step = tall ? 1.95 : 1.42
      return V((k - (m - 1) / 2) * step + (tall ? 0 : 0.92), (tall && row ? 0.85 : 0) + 0.12, tall ? -1.05 - row * 1.75 : -1.35)
    })
    const steelM = M.metal('#cfd6da', 0.26)
    const pans = p.trays.map((id, i) => {
      const w = tall ? 1.8 : 1.32
      const d = 1.55
      const g = group(box(w, 0.05, d, steelM, { at: [0, 0.03, 0] }), ...[-1, 1].flatMap((s) => [box(w, 0.62, 0.05, steelM, { at: [0, 0.32, (s * d) / 2] }), box(0.05, 0.62, d, steelM, { at: [(s * w) / 2, 0.32, 0] }), box(w + 0.1, 0.035, 0.12, steelM, { at: [0, 0.63, (s * d) / 2] }), box(0.12, 0.035, d + 0.1, steelM, { at: [(s * w) / 2, 0.63, 0] })]))
      const r = rng(i * 9 + 2)
      if (id === 'sauce') {
        for (const x of [-0.31, 0.31]) {
          const s = squeezer()
          s.rotation.set(Math.PI, 0, 0)
          s.position.set(x, 1.32, x * 0.4)
          s.scale.setScalar(0.72)
          g.add(s)
        }
      } else {
        const L = LAYERS[id]
        const proto = L.make()
        const count = id === 'chapeau' ? 2 : 5
        for (let k = 0; k < count; k++) {
          const o = k ? proto.clone() : proto
          const s = tall ? 0.62 : 0.52
          o.scale.setScalar(s)
          o.position.set((r() - 0.5) * 0.22, 0.28 + k * Math.max(0.09, L.h * 0.42), (r() - 0.5) * 0.18)
          o.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3)
          if (id === 'chapeau') o.position.set(0, 0.34 + k * 0.28, (k - 0.5) * 0.35)
          g.add(o)
        }
      }
      g.position.copy(spots[i])
      if (tall && i >= front) rig.add(box(w + 0.2, 0.85, d, M.steelTop(), { at: [spots[i].x, 0.42, spots[i].z] }))
      rig.add(g)
      const glow = mesh(new THREE.PlaneGeometry(w + 0.22, d + 0.22), M.glow('#ffd45a', 0.8), { rot: [-Math.PI / 2, 0, 0], at: [spots[i].x, spots[i].y + 0.66, spots[i].z], cast: false, receive: false })
      glow.visible = false
      rig.add(glow)
      return { g, glow }
    })

    // Une pièce par couche du ticket
    let top = base
    const layers = p.layers.map((id, i) => {
      const L = LAYERS[id]
      const o = group(L.make())
      o.visible = false
      o.rotation.y = i * 0.9
      rig.add(o)
      const y = top + L.y
      top += L.h
      return { id, o, y, h: L.h, at: -9, x: 0 }
    })
    const wear = cook({ at: 0.02, roll: 0.5, tilt: 0.25, scale: 1.02 })
    const arm = hold('pinch', group(), wear)
    const bottle = squeezer()
    const sauceArm = hold('cup', bottle, cook({ at: 1.1, roll: 0.5, scale: 1 }))
    rig.add(arm, sauceArm)
    sauceArm.visible = false
    const jet = pour(rig, M.liquid('#e8834f', 0.95), { r: 0.06 })
    const crumbs = grains(rig, rock(3, 0.3, 0), std({ roughness: 0.8 }), 90)
    const steam = smoke(rig, 40)
    const T = V()
    const pos = V(2.6, 2.6, 2.6)
    let shakeTray = -9
    let badTray = 0
    return {
      trays: () => spots.map((s) => rig.project(V(s.x, s.y + 0.5, s.z))),
      labels: () => spots.map((s) => rig.project(V(s.x, s.y + 0.16, s.z + 0.8))),
      span: () => Math.abs(rig.project(V(spots[1].x, 0.5, spots[1].z)).x - rig.project(V(spots[0].x, 0.5, spots[0].z)).x),
      heldAt: () => rig.project(pos),
      aim: (i) => rig.project(V(0, layers[Math.min(i, layers.length - 1)].y, B.z)),
      wrong(i) {
        shakeTray = rig.time
        badTray = i
        rig.shake(0.2)
      },
      grab(tray) {
        pos.copy(spots[tray]).add(V(0, 0.9, 0.2))
      },
      place(i, x) {
        const l = layers[i]
        l.at = rig.time
        l.x = x * REACH
        l.from = pos.y
        rig.shake(0.1)
      },
      update({ placed, holding, x, hover }, dt) {
        const now = rig.time
        // Main et ingrédient tenu
        const next = layers[placed]
        const liquid = holding && next.id === 'sauce'
        const height = (next ? next.y : top) + HANG
        if (holding) {
          T.set(x * REACH, height, B.z)
          // Arrivée depuis le bac, puis balancement fidèle à la règle du jeu
          dampV(pos, T, 16, dt)
          if (Math.abs(pos.y - height) < 0.25) pos.x = damp(pos.x, T.x, 60, dt)
        } else {
          // Repos à droite, pour ne pas cacher les bacs : le bac visé s'éclaire tout seul
          dampV(pos, T.set(tall ? 1.9 : 3.4, tall ? 2.4 : 2.3, 1), 7, dt)
        }
        const pouring = layers.find((l) => l.id === 'sauce' && now - l.at < 0.5)
        sauceArm.visible = liquid || Boolean(pouring)
        arm.visible = !sauceArm.visible
        sauceArm.position.set(pouring ? pouring.x : pos.x, pos.y - 0.25 - (pouring ? 0.25 : 0), pos.z)
        sauceArm.rotation.z = -0.12
        const wide = next && ['bacon', 'steak', 'poulet', 'oeuf', 'salade', 'cheddar'].includes(next.id)
        arm.position.set(pos.x + (holding ? (wide ? 0.85 : 0.6) : 0), pos.y + (holding ? (next.id === 'chapeau' ? 0.55 : 0.1) : 0), pos.z + (holding ? 0.35 : 0))
        jet.update(Boolean(pouring) && now - pouring.at < 0.38, V(sauceArm.position.x, sauceArm.position.y, B.z), 0, 0, pouring ? pouring.y : 0, now, dt)

        layers.forEach((l, i) => {
          if (i < placed) {
            const a = now - l.at
            l.o.visible = true
            if (l.id === 'sauce') {
              const k = smooth(clamp((a - 0.12) / 0.4))
              l.o.scale.set(Math.max(0.01, k), Math.max(0.01, k), Math.max(0.01, k))
              l.o.position.set(l.x, l.y, B.z)
              return
            }
            const k = clamp(a / 0.26)
            const squash = a < 0.26 ? 0 : Math.exp(-(a - 0.26) * 9) * Math.cos((a - 0.26) * 24) * 0.22
            l.o.position.set(l.x, lerp(l.from ?? l.y, l.y, k * k), B.z)
            l.o.scale.set(1 + squash * 0.35, 1 - squash, 1 + squash * 0.35)
            l.o.rotation.z = -clamp(l.x / REACH, -1, 1) * 0.16 * k
            if (!l.landed && k >= 1) {
              l.landed = true
              rig.shake(0.12)
              for (let q = 0; q < 10; q++) crumbs.emit({ at: [l.x + rand(1.6), l.y + 0.1, B.z + rand(1.4)], vel: [rand(2.4), 0.8 + Math.random(), rand(2) + 0.6], size: 0.018 + Math.random() * 0.02, color: ['#e9c98a', '#7fb544', '#c98a42'][q % 3], floor: 0.24, life: 1.6 })
            }
          } else if (i === placed && holding && !liquid) {
            l.o.visible = true
            l.o.position.copy(pos)
            l.o.scale.setScalar(1)
            l.o.rotation.z = -Math.cos(now * 1.6) * 0.05
          } else l.o.visible = false
        })
        pans.forEach((q, i) => {
          const a = now - shakeTray
          q.g.position.x = spots[i].x + (i === badTray && a < 0.4 ? Math.sin(a * 60) * 0.06 * (1 - a / 0.4) : 0)
          q.glow.visible = !holding && hover === i
        })
        if (Math.random() < dt * 2.5 && placed > 1) steam.emit({ at: [rand(1.2), layers[placed - 1].y + 0.2, B.z], vel: [rand(0.1), 0.6, 0], size: 0.6, grow: 2.2, alpha: 0.1, life: 1.8 })
        crumbs.step(dt)
        steam.step(dt)
      },
    }
  }
}
