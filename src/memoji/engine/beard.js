import * as THREE from 'three'
import { Builder, V, spline } from './geo'
import { clamp, dark, noise, rng, smooth } from './math'
import { hairMaterial } from './materials'
import { fiberMesh, mouthShape } from './face'
import { Paint } from './paint'

/* =========================================
   BARBE ET MOUSTACHE
   Barbe : un pochoir dessiné autour du visage donne l'épaisseur, puis des
   milliers de poils sont plantés dessus. Moustache : mèches souples + poils.
   ========================================= */

// h épaisseur, drop longueur vers le bas, len poils
const SPECS = {
  soul: { h: 0.05, len: 0.06 },
  goatee: { h: 0.085, len: 0.1, drop: 0.05 },
  circle: { h: 0.065, len: 0.075, drop: 0.02 },
  chinPuff: { h: 0.13, len: 0.09, drop: 0.09 },
  anchor: { h: 0.06, len: 0.07, drop: 0.03 },
  strap: { h: 0.03, len: 0.035 },
  short: { h: 0.034, len: 0.045 },
  boxed: { h: 0.055, len: 0.055, drop: 0.02 },
  full: { h: 0.09, len: 0.09, drop: 0.06 },
  long: { h: 0.12, len: 0.13, drop: 0.34 },
  viking: { h: 0.14, len: 0.15, drop: 0.6 },
  sideburns: { h: 0.045, len: 0.06 },
  chops: { h: 0.08, len: 0.085, drop: 0.02 },
  braided: { h: 0.08, len: 0.08, drop: 0.08 },
}

function drawRegion(p, head, m, type) {
  const { ctx } = p
  const my = head.mouthY
  const fill = (pts) => p.path(pts).fill()
  const F = (x, y) => p.point(x, y)
  const A = (az, y) => p.polar(az, y)
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = '#fff'
  const both = (fn) => [-1, 1].forEach(fn)
  const jaw = (inner) => both((d) => {
    const pts = [A(d * 80, 0.2), A(d * 69, 0.2), A(d * 66, 0), ...inner(d), F(0, -0.72), A(0, -1.3), A(d * 105, -1.3), A(d * 98, -0.55), A(d * 86, -0.25)]
    fill(pts)
  })
  const chin = (w, top) => fill([F(-w, top), F(w, top), F(w * 1.05, my - 0.32), A(26, -1.3), A(-26, -1.3), F(-w * 1.05, my - 0.32)])
  const corner = m.base(0.9)
  if (['full', 'long', 'viking', 'short', 'braided'].includes(type)) {
    jaw((d) => [A(d * 60, -0.17), F(d * 0.5, -0.36), F(d * (m.w + 0.09), corner + 0.08), F(d * (m.w + 0.04), corner + 0.06), F(0, my - 0.05)])
  } else if (type === 'boxed') {
    jaw((d) => [A(d * 63, -0.2), F(d * 0.6, -0.5), F(d * (m.w + 0.13), corner - 0.02), F(d * (m.w + 0.06), corner + 0.05), F(0, my - 0.05)])
  } else if (type === 'strap') {
    both((d) => {
      ctx.lineWidth = p.w * 0.022
      ctx.lineJoin = 'round'
      p.path([A(d * 75, 0.2), A(d * 74, -0.1), A(d * 70, -0.42), F(d * 0.55, -0.68), F(d * 0.3, my - 0.31), F(0, my - 0.34)], false).stroke()
    })
  } else if (type === 'sideburns' || type === 'chops') {
    both((d) => fill(type === 'sideburns'
      ? [A(d * 80, 0.2), A(d * 69, 0.2), A(d * 66, 0), A(d * 63, -0.3), A(d * 76, -0.34), A(d * 82, -0.1)]
      : [A(d * 80, 0.2), A(d * 69, 0.2), A(d * 64, 0), A(d * 50, -0.3), F(d * 0.42, my + 0.02), F(d * 0.4, my - 0.18), A(d * 58, -0.72), A(d * 82, -0.5), A(d * 84, -0.2)]))
  } else if (type === 'soul') {
    fill([F(-0.05, my - 0.09), F(0.05, my - 0.09), F(0.07, my - 0.17), F(0, my - 0.24), F(-0.07, my - 0.17)])
  } else if (type === 'goatee') chin(0.19, my - 0.2)
  else if (type === 'chinPuff') chin(0.23, my - 0.18)
  else if (type === 'circle') {
    chin(0.24, my - 0.16)
    both((d) => fill([F(d * (m.w + 0.015), corner + 0.09), F(d * (m.w + 0.09), corner + 0.06), F(d * (m.w + 0.08), my - 0.25), F(d * 0.12, my - 0.3), F(d * (m.w - 0.05), my - 0.14)]))
  } else if (type === 'anchor') {
    fill([F(-0.05, my - 0.09), F(0.05, my - 0.09), F(0.05, my - 0.26), F(0.24, my - 0.2), F(0.27, my - 0.3), A(18, -1.3), A(-18, -1.3), F(-0.27, my - 0.3), F(-0.24, my - 0.2), F(-0.05, my - 0.26)])
  }
  // On dégage les lèvres
  ctx.globalCompositeOperation = 'destination-out'
  const t = m.lip * 1.7 + 0.012
  const pts = []
  for (let i = 0; i <= 24; i++) { const q = -1 + i / 12; pts.push(F(q * (m.w + 0.02), m.up(q) + t * 0.8)) }
  for (let i = 24; i >= 0; i--) { const q = -1 + i / 12; pts.push(F(q * (m.w + 0.02), m.lo(q) - t * 1.15)) }
  fill(pts)
  ctx.globalCompositeOperation = 'source-over'
}

// Zone de la barbe de trois jours (peinte sur la peau)
export function stubbleSampler(c, head) {
  const m = mouthShape(c, head)
  const p = new Paint(head, 512)
  p.ctx.filter = 'blur(7px)'
  drawRegion(p, head, m, 'full')
  p.ctx.fillStyle = '#fff'
  p.path([p.point(-0.28, m.base(1) + 0.09), p.point(-0.1, head.noseBottom - 0.03), p.point(0.1, head.noseBottom - 0.03), p.point(0.28, m.base(1) + 0.09)]).fill()
  return p.sampler()
}

function colorField(c) {
  const main = new THREE.Color(c.beardColor || c.hairColor)
  const deep = new THREE.Color(dark(c.beardColor || c.hairColor, 0.35))
  const grey = new THREE.Color('#c9c7c4')
  const out = new THREE.Color()
  return (p, k = 0.5) => {
    const n = noise(p.x * 9 + 3, p.y * 3.2, p.z * 9)
    out.copy(main).lerp(deep, clamp(n * 0.5 + (0.5 - k) * 0.6))
    if (c.beardGrey > 0) {
      // Le menton garde une mèche sombre, les côtés blanchissent
      const side = 0.35 + 0.65 * smooth(0.05, 0.2, Math.abs(p.x))
      const g = smooth(0.62 - c.beardGrey * 0.6, 0.95 - c.beardGrey * 0.6, noise(p.x * 13, p.y * 4 + 9, p.z * 13)) * side
      out.lerp(grey, g * Math.min(1, c.beardGrey * 1.4))
    }
    return out
  }
}

export function buildBeard(c, head, { low }) {
  const spec = SPECS[c.beard]
  if (!spec) return null
  const m = mouthShape(c, head)
  const p = new Paint(head, 512)
  p.ctx.filter = `blur(${['boxed', 'strap', 'anchor'].includes(c.beard) ? 2 : 4}px)`
  drawRegion(p, head, m, c.beard)
  const mask = p.sampler()
  const len = 1 + c.shape.beardLength * 0.8
  const drop = (spec.drop || 0) * Math.max(0.2, 1 + c.shape.beardLength * 1.1)
  const h = spec.h * (1 + c.shape.beardLength * 0.35)
  const color = colorField(c)
  const my = head.mouthY
  const { geometry, heights, positions } = head.layer(
    (u, v, q) => {
      if (q.y > 0.3 || (q.z < -0.25)) return -1
      const k = mask(u, v)
      if (k < 0.12) return -1
      const n = noise(q.x * 14, q.y * 6, q.z * 14) - 0.5
      return h * Math.sqrt(smooth(0.1, 0.95, k)) * (1 + n * 0.45) + 0.002
    },
    drop > 0.01 && ((q) => {
      const k = smooth(my - 0.12, my - 0.42, q.y) * smooth(0.0, 0.4, q.z)
      const point = Math.exp(-((q.x / 0.42) ** 2))
      const n = noise(q.x * 11 + 5, 0, q.z * 5) * 0.35 + 0.8
      q.y -= drop * k * point * n
      q.z += drop * k * 0.12
      q.x *= 1 - k * Math.min(0.32, drop * 0.5)
    }),
  )
  const col = geometry.attributes.color
  const q = V()
  for (let i = 0; i < head.verts; i++) {
    if (heights[i] <= 0) continue
    const k = color(q.fromArray(positions, i * 3), 0.35)
    col.setXYZ(i, k.r, k.g, k.b)
  }
  const g = new THREE.Group()
  const mesh = new THREE.Mesh(geometry, hairMaterial({ repeat: [26, 3], rough: 0.62 }))
  mesh.castShadow = mesh.receiveShadow = true
  g.add(mesh)

  // Poils
  const nor = geometry.attributes.normal
  const pool = []
  for (let i = 0; i < head.verts; i++) if (heights[i] > 0.004) pool.push(i)
  if (pool.length) {
    const r = rng(17)
    const count = Math.min(9000, Math.round(pool.length * (low ? 0.45 : 1.6)))
    const list = []
    const cols = []
    const nn = V()
    for (let i = 0; i < count; i++) {
      const a = pool[(r() * pool.length) | 0]
      const root = V().fromArray(positions, a * 3)
      nn.fromBufferAttribute(nor, a)
      root.x += (r() - 0.5) * 0.02
      root.y += (r() - 0.5) * 0.02
      root.addScaledVector(nn, -0.02)
      const dir = V(Math.sign(root.x) * 0.12 + (r() - 0.5) * 0.5, -1, 0.12 + (r() - 0.5) * 0.4).addScaledVector(nn, 0.45 + r() * 0.35).normalize()
      const L = spec.len * len * (0.6 + r() * 0.8) * Math.min(1, heights[a] / h + 0.25)
      list.push({ p: root, dir, len: L, r: 0.0048 + r() * 0.0022 })
      cols.push(color(root, 0.4 + r() * 0.9).clone().offsetHSL(0, 0, (r() - 0.35) * 0.05))
    }
    g.add(fiberMesh(list, (i) => cols[i]))
  }

  // Tresse de viking
  if (c.beard === 'braided') {
    const b = new Builder()
    const s = head.front(0, head.chinY - 0.02, 0.02, head.base)
    const L = 0.55 * len
    const path = spline([s.clone().add(V(0, 0.06, -0.02)), s.clone().add(V(0, -L * 0.35, 0.06)), s.clone().add(V(0, -L, 0.05))], 40)
    const base = color(s, 0.6).clone()
    b.sweep(path, { radius: (t, a) => (0.085 - t * 0.035) * (1 + 0.2 * Math.abs(Math.sin(t * 17 + (Math.cos(a) > 0 ? 0 : Math.PI / 2)))), seg: 16, caps: 5, color: () => [base.r, base.g, base.b] })
    g.add(b.mesh(hairMaterial({ repeat: [3, 6] })))
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.02, 12, 28), new THREE.MeshPhysicalMaterial({ color: c.metal, metalness: 1, roughness: 0.2 }))
    ring.position.copy(path[34])
    ring.rotation.x = Math.PI / 2
    g.add(ring)
  }
  return g
}

/* ---------- Moustaches ---------- */

// Chemin de la moitié droite (x vers l'extérieur, y autour de la gouttière) et épaisseurs
const HALVES = {
  classic: { p: [[0.0, 0.012], [0.12, 0.012], [0.23, -0.035], [0.31, -0.095]], r: [0.05, 0.058, 0.045, 0.014], hair: 260 },
  thin: { p: [[0.015, 0.0], [0.12, 0.0], [0.22, -0.04], [0.29, -0.09]], r: [0.022, 0.026, 0.02, 0.008], hair: 130 },
  pencil: { p: [[0.02, -0.02], [0.12, -0.015], [0.22, -0.05], [0.28, -0.09]], r: [0.011, 0.013, 0.011, 0.005], hair: 60 },
  chevron: { p: [[0.0, 0.0], [0.11, 0.0], [0.22, -0.045], [0.31, -0.115]], r: [0.075, 0.078, 0.062, 0.022], hair: 420 },
  walrus: { p: [[0.0, -0.01], [0.13, -0.02], [0.25, -0.085], [0.32, -0.2]], r: [0.092, 0.098, 0.085, 0.045], hair: 650, long: 1.7 },
  handlebar: { p: [[0.0, 0.0], [0.12, 0.0], [0.23, -0.05], [0.33, -0.06], [0.4, 0.0], [0.39, 0.06]], r: [0.052, 0.056, 0.042, 0.026, 0.015, 0.006], hair: 220 },
  horseshoe: { p: [[0.0, 0.01], [0.13, 0.01], [0.25, -0.04], [0.33, -0.14], [0.345, -0.27], [0.32, -0.38]], r: [0.045, 0.052, 0.048, 0.042, 0.042, 0.022], hair: 420 },
  droopy: { p: [[0.03, 0.0], [0.14, -0.002], [0.25, -0.06], [0.33, -0.17], [0.365, -0.33], [0.36, -0.5]], r: [0.03, 0.04, 0.036, 0.028, 0.02, 0.006], hair: 240, long: 1.5, free: true },
  split: { p: [[0.05, -0.005], [0.13, 0.0], [0.23, -0.04], [0.3, -0.09]], r: [0.03, 0.04, 0.032, 0.01], hair: 170 },
}

export function buildMustache(c, head, { low }) {
  const spec = HALVES[c.mustache]
  if (!spec) return null
  const m = mouthShape(c, head)
  const color = colorField(c)
  const b = new Builder()
  const r = rng(29)
  const list = []
  const cols = []
  const lipTop = m.up(0) + m.lip * 1.5
  const y0 = Math.max((head.noseBottom + lipTop) / 2 + 0.005, lipTop + 0.02)
  const stretch = (m.w + 0.04) / 0.29
  for (const d of [-1, 1]) {
    const smile = m.base(d * 0.95) - m.base(0)
    const pts = spline(spec.p.map(([x, y], i) => {
      const X = d * x * stretch
      const k = smooth(0.08, 0.3, x)
      const pt = head.front(X, y0 + y + smile * k * 0.85, 0.03, head.base)
      if (spec.free && i > 3) pt.z += 0.03
      return pt
    }), 28)
    const rad = (t) => {
      const f = t * (spec.r.length - 1)
      const i = Math.min(spec.r.length - 2, f | 0)
      return spec.r[i] + (spec.r[i + 1] - spec.r[i]) * (f - i)
    }
    const up = (t, i) => head.normalOf(head.base, pts[i].x, pts[i].y, pts[i].z)
    b.sweep(pts, {
      radius: (t, a) => { const v = rad(t) * (1 + 0.07 * Math.sin(a * 7 + t * 5)); return [v, v * 0.68 + 0.006] },
      up, seg: 16, caps: 4, vScale: 0.7,
      color: (t) => { const k = color(pts[Math.round(t * 28)], 0.45); return [k.r, k.g, k.b] },
    })
    const n = low ? spec.hair * 0.4 : spec.hair
    for (let i = 0; i < n; i++) {
      const t = r()
      const j = Math.min(27, (t * 28) | 0)
      const nn = up(0, j)
      const tan = pts[j + 1].clone().sub(pts[j]).normalize()
      const side = tan.clone().cross(nn)
      const down = side.y < 0 ? 1 : -1
      const h = r() * 2 - 1
      const R = rad(t)
      const root = pts[j].clone().addScaledVector(side, h * R * 0.9).addScaledVector(nn, R * 0.6 * Math.sqrt(1 - h * h * 0.8))
      const dir = tan.multiplyScalar(0.7).addScaledVector(side, down * (0.55 + r() * 0.6)).addScaledVector(nn, 0.3)
      list.push({ p: root, dir, len: (0.045 + R * 0.55) * (spec.long || 1) * (0.6 + r() * 0.6), r: 0.0045 + r() * 0.0015 })
      cols.push(color(root, 0.4 + r() * 0.9).clone())
    }
  }
  const g = new THREE.Group()
  g.add(b.mesh(hairMaterial({ repeat: [2, 1], rough: 0.55 })))
  if (list.length) g.add(fiberMesh(list, (i) => cols[i]))
  return g
}

