import * as THREE from 'three'
import { Builder, V, spline } from './geo'
import { DEG, clamp, dark, lerp, light, noise, smooth } from './math'
import { canvas, cloth, matte, metal, plastic, texture } from './materials'
import { SKULL } from './head'
import { drawLogo, paisley, weaveStraw } from './prints'

/* =========================================
   CHAPEAUX — posés sur le crâne, à la taille de chaque tête.
   dome() : coque ajustée, du bord (incliné) jusqu'au sommet.
   covers(p) : vrai pour tout point caché dessous (les cheveux s'arrêtent là).
   ========================================= */

function dome(head, { yF = 0.52, yB = 0.12, off = 0.09, h = 0, box = 1, disp, lean = 0 }) {
  const k = head.skull
  const rx = k.rx + off
  const rz = k.rz + off
  const ry = k.ry + off + h
  const planeAt = (z) => lerp(yB, yF, clamp((z + 1) / 2, -0.1, 1.1))
  const lat0 = (th) => {
    let phi = 0.3
    for (let i = 0; i < 8; i++) {
      const z = SKULL.z + Math.cos(th) * Math.cos(phi) * rz
      phi = Math.asin(clamp((planeAt(z) - k.y) / ry, -0.9, 0.95))
    }
    return phi
  }
  const at = (th, t, extra = 0, out = V()) => {
    const phi = lerp(lat0(th), Math.PI / 2, t)
    const c = Math.pow(Math.max(0, Math.cos(phi)), box)
    const s = Math.sin(phi)
    const e = extra + (disp ? disp(th, t, phi) : 0)
    return out.set(Math.sin(th) * c * (rx + e), k.y + s * (ry + e), SKULL.z + Math.cos(th) * c * (rz + e) - lean * Math.max(0, s) ** 3)
  }
  const normal = (th, t) => {
    const a = at(th + 0.02, t).sub(at(th - 0.02, t))
    const b = at(th, Math.min(1, t + 0.02)).sub(at(th, Math.max(0, t - 0.02)))
    return a.cross(b).normalize()
  }
  const shell = (material, { nu = 97, nv = 34 } = {}) => {
    const b = new Builder()
    b.grid(nu, nv, (u, v, o) => at((u * 2 - 1) * Math.PI, v, 0, o), { wrap: true })
    return b.mesh(material)
  }
  const ring = (t = 0, extra = 0, n = 72, a = -Math.PI, z = Math.PI) =>
    Array.from({ length: n }, (_, i) => at(lerp(a, z, i / (z - a > 6.2 ? n : n - 1)), t, extra))
  const covers = (p) => p.y > planeAt(p.z) + 0.015
  return { at, normal, shell, ring, covers, planeAt, k }
}

// Logo cousu à l'avant
function badge(c, d, { th = 0, t = 0.38, size = 0.24, off = 0.012 }) {
  if (c.logo === 'none') return null
  const solid = c.logo === 'disc' || c.logo === 'patch'
  const el = canvas(256, 256, (ctx) => drawLogo(ctx, c.logo, c.hatColor2, 256))
  const w = c.logo === 'patch' ? size * 0.92 : size
  const ht = c.logo === 'patch' ? size * 0.52 : size
  const center = d.at(th, t)
  const n = d.normal(th, t)
  const side = V(0, 1, 0).cross(n).normalize()
  const up = n.clone().cross(side)
  const b = new Builder()
  b.grid(25, 25, (u, v, o) => {
    const x = (u * 2 - 1) * w * 0.5
    const y = (v * 2 - 1) * ht * 0.5
    // Projection approchée sur la coque
    const p = center.clone().addScaledVector(side, x).addScaledVector(up, y)
    const rel = p.sub(V(0, d.k.y, SKULL.z))
    const a = Math.atan2(rel.x, rel.z)
    const lat = Math.atan2(rel.y / d.k.ry, Math.hypot(rel.x / d.k.rx, rel.z / d.k.rz))
    let lo = 0
    let hi = 1
    for (let i = 0; i < 12; i++) {
      const m = (lo + hi) / 2
      const q = d.at(a, m)
      if (Math.atan2((q.y - d.k.y) / d.k.ry, Math.hypot(q.x / d.k.rx, (q.z - SKULL.z) / d.k.rz)) < lat) lo = m
      else hi = m
    }
    const r = Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1))
    d.at(a, lo, solid ? off * (r > 0.97 ? 0.2 : 1.7) : off * 0.6, o)
  })
  const mesh = b.mesh(matte('#ffffff', { map: texture(el), transparent: true, alphaTest: 0.35, roughness: 0.55 }))
  mesh.castShadow = false
  return mesh
}

const tube = (pts, radius, material, o = {}) => new Builder().sweep(pts, { radius, seg: 10, ...o }).mesh(material)
const outward = (pts, d) => (t, i) => {
  const p = pts[i % pts.length]
  return V(p.x / d.k.rx, 0.15, (p.z - SKULL.z) / d.k.rz).normalize()
}

/* ---------- Casquettes ---------- */

function cap(c, head, { back = false, turn = 0, trucker = false }) {
  const g = new THREE.Group()
  const d = dome(head, { yF: back ? 0.5 : 0.56, yB: back ? 0.24 : 0.16, off: 0.095, h: 0.15, box: 0.82 })
  const fabric = cloth(c.hatColor, 'weave', [46, 14], 0.5)
  // Repère de la casquette : « avant » = visière
  const front = back ? Math.PI : turn
  const arch = 0.5
  const mat = fabric.clone()
  mat.alphaTest = 0.5
  mat.map = texture(canvas(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    if (trucker) {
      ctx.fillStyle = c.hatColor2
      const half = (68 / 360) * w
      const mid = (0.5 + front / (Math.PI * 2)) * w
      ctx.fillStyle = 'rgba(0,0,0,.10)'
      for (let x = 0; x < w; x += 9) for (let y = 0; y < h; y += 9) if (Math.abs(x - mid) > half) ctx.fillRect(x, y, 5, 5)
    }
    // Coutures
    ctx.strokeStyle = 'rgba(0,0,0,.28)'
    ctx.lineWidth = 2
    for (let i = 0; i < 6; i++) {
      const x = ((((0.5 + front / (Math.PI * 2)) + i / 6) % 1) * w)
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
  }))
  mat.alphaMap = texture(canvas(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    const rear = (((0.5 + (front + Math.PI) / (Math.PI * 2)) % 1) + 1) % 1
    ctx.fillStyle = '#000'
    for (const o of [-1, 0, 1]) {
      ctx.beginPath()
      ctx.ellipse((rear + o) * w, h, (arch / (Math.PI * 2)) * w, h * 0.34, 0, 0, 7)
      ctx.fill()
    }
  }), { srgb: false })
  g.add(d.shell(mat, { nu: 121, nv: 40 }))

  // Ouverture arrière : liseré et languette
  const rearA = front + Math.PI
  const rim = Array.from({ length: 31 }, (_, i) => {
    const a = lerp(-1, 1, i / 30)
    return d.at(rearA + a * arch, 0.34 * Math.sqrt(1 - a * a), 0.002)
  })
  g.add(tube(rim, 0.013, matte(dark(c.hatColor, 0.18))))
  const strap = Array.from({ length: 21 }, (_, i) => d.at(rearA + lerp(-1, 1, i / 20) * arch * 1.04, 0.05, 0.004))
  g.add(tube(strap, () => [0.048, 0.012], matte(back ? '#1a1a1d' : dark(c.hatColor, 0.3)), { up: outward(strap, d) }))
  for (let i = -4; back && i <= 4; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), matte('#050506'))
    s.position.copy(d.at(rearA + i * 0.09, 0.05, 0.016))
    g.add(s)
  }
  // Ourlet
  const hem = d.ring(0.004, 0.0, 90).filter((_, i) => {
    const a = -Math.PI + (i / 90) * Math.PI * 2
    return Math.abs(Math.atan2(Math.sin(a - rearA), Math.cos(a - rearA))) > arch
  })
  const start = hem.findIndex((p, i) => i && p.distanceTo(hem[i - 1]) > 0.3)
  const run = start > 0 ? [...hem.slice(start), ...hem.slice(0, start)] : hem
  g.add(tube(run, 0.014, matte(dark(c.hatColor, 0.12))))

  // Visière
  const b = new Builder()
  const half = 1.12
  const L = 0.62
  const visor = (u, v, y, o) => {
    const a = (u * 2 - 1)
    const p = d.at(front + a * half, 0.01, -0.01)
    const ext = L * Math.pow(Math.max(0, 1 - a * a), 0.42)
    const dir = V(Math.sin(front), 0, Math.cos(front))
    o.copy(p).addScaledVector(dir, ext * v)
    o.y += 0.02 - v * v * 0.05 - v * 0.03 - a * a * v * 0.1 + y
  }
  b.grid(45, 14, (u, v, o) => visor(u, v, 0.014, o), { flip: true })
  b.grid(45, 14, (u, v, o) => visor(u, v, -0.014, o))
  const vis = b.mesh(cloth(trucker ? c.hatColor2 : c.hatColor, 'weave', [16, 10], 0.5))
  g.add(vis)
  const edge = Array.from({ length: 45 }, (_, i) => { const o = V(); visor(i / 44, 1, 0, o); return o })
  g.add(tube(edge, 0.018, matte(dark(trucker ? c.hatColor2 : c.hatColor, 0.08))))
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 10), matte(dark(trucker ? c.hatColor2 : c.hatColor, 0.06)))
  btn.position.copy(d.at(0, 1, 0.005))
  btn.scale.y = 0.45
  btn.castShadow = true
  g.add(btn)
  if (!back) {
    const lg = badge(c, d, { th: front, t: 0.36, size: 0.4 })
    if (lg) g.add(lg)
  }
  return { object: g, covers: (p) => d.covers(p) && !(back && p.z > 0.3 && Math.abs(Math.atan2(p.x, p.z + 0.1)) < arch * 0.7 && p.y < 0.66 && false) }
}

/* ---------- Bonnets ---------- */

function beanie(c, head, { low = false, pom = false, docker = false }) {
  const g = new THREE.Group()
  const d = dome(head, {
    yF: docker ? 0.72 : low ? 0.4 : 0.6, yB: docker ? 0.42 : low ? -0.02 : 0.1,
    off: 0.105, h: docker ? 0 : low ? 0.12 : 0.24, lean: docker ? 0 : low ? 0.12 : 0.18,
    disp: (th, t) => 0.007 * Math.sin(th * 46) * (1 - t) + (docker ? 0 : 0.035 * (noise(Math.sin(th) * 3 + 4, t * 4, Math.cos(th) * 3 + 4) - 0.5) * smooth(0.25, 0.6, t)),
  })
  const knit = (r, b = 2.4) => cloth(c.hatColor, 'knit', r, b)
  g.add(d.shell(knit([64, 16]), { nu: 241, nv: 34 }))
  const hT = docker ? 0.1 : 0.155
  const ring = d.ring(hT * (docker ? 0.9 : 0.62), 0.034, 120)
  g.add(tube(ring, () => [hT, 0.052], knit([1, 74], 2.6), { closed: true, seg: 18, up: outward(ring, d) }))
  // Logo sur le revers
  if (c.logo !== 'none') {
    const el = canvas(256, 256, (ctx) => drawLogo(ctx, c.logo, c.hatColor2, 256))
    const th = 0.36
    const w = c.logo === 'patch' ? 0.29 : 0.23
    const h = c.logo === 'patch' ? 0.14 : 0.21
    const m = new Builder()
    m.grid(17, 9, (u, v, o) => {
      const x = (u * 2 - 1) * w * 0.5
      const y = (v * 2 - 1) * h * 0.5
      const p = d.at(th + x / (d.k.rz + 0.15), hT * 0.62, 0)
      const n = V(p.x, 0, p.z - SKULL.z).normalize()
      const bulge = 0.052 * Math.sqrt(Math.max(0, 1 - (y / hT) ** 2))
      o.copy(p).addScaledVector(n, 0.048 + bulge)
      o.y += y
    })
    const mesh = m.mesh(matte('#ffffff', { map: texture(el), alphaTest: 0.35, transparent: true, roughness: 0.6 }))
    g.add(mesh)
  }
  if (pom) {
    const p = d.at(0, 1, 0.12)
    const list = new Builder()
    const n = 260
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n
      const a = i * 2.39996
      const q = Math.sqrt(1 - y * y)
      const dir = V(Math.cos(a) * q, y, Math.sin(a) * q)
      const L = 0.2 + 0.03 * noise(i, 0, 0)
      list.sweep([p.clone(), p.clone().addScaledVector(dir, L * 0.6), p.clone().addScaledVector(dir, L)], { radius: 0.021, seg: 5, caps: 2 })
    }
    g.add(list.mesh(cloth(c.hatColor2, 'weave', [2, 2], 0.6)))
  }
  return { object: g, covers: d.covers }
}

/* ---------- Chapeaux à bord ---------- */

function brimmed(c, head, { yF = 0.56, yB = 0.24, off = 0.085, h = 0.1, box = 0.8, disp, width = 0.5, curl = 0, droop = 0.03, material, band, edge = true, top }) {
  const g = new THREE.Group()
  const d = dome(head, { yF, yB, off, h, box, disp })
  const mat = material || cloth(c.hatColor, 'weave', [60, 18], 0.35)
  g.add(d.shell(mat, { nu: 121, nv: 44 }))
  const b = new Builder()
  const brim = (u, v, y, o) => {
    const th = (u * 2 - 1) * Math.PI
    const p = d.at(th, 0.01, -0.015)
    const w = typeof width === 'function' ? width(th) : width
    const s = Math.abs(Math.sin(th))
    o.set(p.x + Math.sin(th) * w * v * (1 - curl * 0.28 * v * s), p.y + y - droop * v + curl * v * v * s * s * 0.42 - curl * v * v * (1 - s) * 0.14, p.z + Math.cos(th) * w * v)
  }
  b.grid(97, 14, (u, v, o) => brim(u, v, 0.012, o), { wrap: true, flip: true })
  b.grid(97, 14, (u, v, o) => brim(u, v, -0.012, o), { wrap: true })
  g.add(b.mesh(mat))
  if (edge) {
    const pts = Array.from({ length: 96 }, (_, i) => { const o = V(); brim(i / 96, 1, 0, o); return o })
    g.add(tube(pts, 0.016, matte(dark(c.hatColor, 0.15)), { closed: true }))
  }
  if (band) {
    const ring = d.ring(band.t ?? 0.09, 0.008, 96)
    g.add(tube(ring, () => [band.w ?? 0.07, 0.014], matte(band.color), { closed: true, up: outward(ring, d) }))
  }
  top?.(g, d)
  const lg = badge(c, d, { t: 0.4, size: 0.3 })
  if (lg) g.add(lg)
  return { object: g, covers: d.covers }
}

/* ---------- Capuche, casque ---------- */

function wrapShell(head, { open = 62, off = 0.2, offY = 0.2, bottom = -1.25 }) {
  const k = head.skull
  const at = (a, v, extra = 0, out = V()) => {
    const pol = lerp(open, 178, v) * DEG
    const e = off + extra
    const s = Math.sin(pol)
    const y = Math.cos(a) * s
    out.set(Math.sin(a) * s * (k.rx + e), k.y - 0.12 + y * (y < 0 ? 1.14 : k.ry + offY + extra), SKULL.z + 0.06 + Math.cos(pol) * (k.rz + e))
    if (out.y < bottom) out.y = bottom + (out.y - bottom) * 0.2
    return out
  }
  return { at }
}

function hood(c, head) {
  const g = new THREE.Group()
  const s = wrapShell(head, { open: 58, off: 0.2, offY: 0.24 })
  const b = new Builder()
  b.grid(97, 40, (u, v, o) => s.at((u * 2 - 1) * Math.PI, v, 0.03 * (noise(Math.sin(u * 6.28) * 2.5 + 5, v * 5, Math.cos(u * 6.28) * 2.5 + 5) - 0.5), o), { wrap: true })
  const mat = cloth(c.hatColor, 'weave', [70, 40], 0.8)
  g.add(b.mesh(mat))
  const rim = Array.from({ length: 80 }, (_, i) => s.at((i / 80) * Math.PI * 2 - Math.PI, 0, 0.0))
  g.add(tube(rim, 0.06, mat, { closed: true, seg: 14 }))
  // Cordons
  for (const d of [-1, 1]) {
    const p = s.at(d * 2.5, 0, 0.03)
    const pts = spline([p, p.clone().add(V(-d * 0.02, -0.18, 0.12)), p.clone().add(V(-d * 0.05, -0.45, 0.14))], 12)
    g.add(tube(pts, 0.024, matte(c.hatColor2)))
  }
  return { object: g, covers: (p) => p.z < 0.42 - Math.max(0, p.y) * 0.1 || p.y > 0.78, hidesEars: true }
}

function helmet(c, head) {
  const g = new THREE.Group()
  const s = wrapShell(head, { open: 52, off: 0.19, offY: 0.2, bottom: -0.72 })
  const b = new Builder()
  b.grid(97, 40, (u, v, o) => s.at((u * 2 - 1) * Math.PI, v, 0, o), { wrap: true })
  const map = texture(canvas(512, 256, (ctx, w, h) => {
    ctx.fillStyle = c.hatColor
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = c.hatColor2
    ctx.fillRect(w * 0.47, 0, w * 0.06, h)
    ctx.fillRect(w * 0.445, 0, w * 0.012, h)
    ctx.fillRect(w * 0.543, 0, w * 0.012, h)
  }))
  g.add(b.mesh(plastic('#ffffff', { map })))
  const rim = Array.from({ length: 80 }, (_, i) => s.at((i / 80) * Math.PI * 2 - Math.PI, 0, 0))
  g.add(tube(rim, 0.035, matte('#141417'), { closed: true }))
  return { object: g, covers: (p) => p.z < 0.5 || p.y > 0.7, hidesEars: true }
}

/* ---------- Tous les couvre-chefs ---------- */

const HATS = {
  cap: (c, h) => cap(c, h, {}),
  capBack: (c, h) => cap(c, h, { back: true }),
  capSide: (c, h) => cap(c, h, { turn: 0.75 }),
  trucker: (c, h) => cap(c, h, { trucker: true }),
  beanie: (c, h) => beanie(c, h, {}),
  beanieLow: (c, h) => beanie(c, h, { low: true }),
  beaniePom: (c, h) => beanie(c, h, { pom: true }),
  fisher: (c, h) => beanie(c, h, { docker: true }),
  bucket: (c, h) => brimmed(c, h, { yF: 0.52, yB: 0.2, h: 0.08, box: 0.55, width: 0.34, droop: 0.24, material: cloth(c.hatColor, 'weave', [60, 20], 0.8) }),
  cowboy: (c, h) => brimmed(c, h, {
    yF: 0.6, yB: 0.36, h: 0.36, box: 0.6, width: (t) => 0.62 + 0.14 * Math.abs(Math.cos(t)), curl: 1.15, droop: 0.02,
    disp: (th, t) => -0.17 * smooth(0.5, 0.95, t) * Math.exp(-((Math.sin(th) / 0.45) ** 2)) - 0.09 * smooth(0.3, 0.7, t) * Math.exp(-(((Math.abs(th) - 0.7) / 0.3) ** 2)),
    band: { color: c.hatColor2, w: 0.045 },
  }),
  fedora: (c, h) => brimmed(c, h, {
    yF: 0.6, yB: 0.32, h: 0.26, box: 0.58, width: 0.36, curl: 0.3, droop: 0.06,
    disp: (th, t) => -0.15 * smooth(0.55, 0.95, t) * Math.exp(-((Math.sin(th) / 0.4) ** 2)) - 0.12 * smooth(0.25, 0.65, t) * Math.exp(-(((Math.abs(th) - 0.55) / 0.26) ** 2)),
    band: { color: c.hatColor2, w: 0.085, t: 0.1 },
  }),
  straw: (c, h) => brimmed(c, h, {
    yF: 0.58, yB: 0.3, h: 0.12, box: 0.7, width: 0.55, curl: 0.25, droop: 0.08,
    material: matte('#ffffff', { map: texture(canvas(512, 512, (ctx, w, hh) => weaveStraw(ctx, w, hh, c.hatColor)), { repeat: [6, 3] }) }),
    band: { color: c.hatColor2, w: 0.07 },
  }),
  hardhat: (c, h) => {
    const r = brimmed({ ...c }, h, {
      yF: 0.56, yB: 0.3, off: 0.13, h: 0.03, box: 0.85, width: (t) => 0.1 + 0.2 * Math.max(0, Math.cos(t)) ** 2, droop: 0.05,
      disp: (th, t) => 0.045 * smooth(0.12, 0.3, t) * Math.max(...[-0.32, 0, 0.32].map((x) => Math.exp(-(((Math.sin(th) * Math.cos(t * 1.3) - x) / 0.055) ** 2)))),
      material: plastic(c.hatColor),
    })
    return r
  },
  police: (c, h) => {
    const g = new THREE.Group()
    const d = dome(h, { yF: 0.6, yB: 0.4, off: 0.08, h: -0.1 })
    const b = new Builder()
    const prof = [[0, 0.0], [0.02, 0.2], [0.24, 0.36], [0.27, 0.42], [0.2, 0.46], [-0.4, 0.5], [-0.93, 0.5]]
    b.grid(97, 40, (u, v, o) => {
      const th = (u * 2 - 1) * Math.PI
      const f = v * (prof.length - 1)
      const i = Math.min(prof.length - 2, f | 0)
      const r = lerp(prof[i][0], prof[i + 1][0], f - i)
      const y = lerp(prof[i][1], prof[i + 1][1], f - i)
      const p = d.at(th, 0.01)
      const front = Math.cos(th)
      o.set(p.x + Math.sin(th) * r * 1.0, p.y + y * (1 + 0.28 * front) , p.z + Math.cos(th) * r * 1.0)
    }, { wrap: true })
    g.add(b.mesh(cloth(c.hatColor, 'weave', [70, 14], 0.4)))
    const ring = d.ring(0.09, 0.012, 96)
    g.add(tube(ring, () => [0.1, 0.02], matte('#121216', { roughness: 0.4 }), { closed: true, up: outward(ring, d) }))
    const v = new Builder()
    const vf = (u, w, y, o) => {
      const a = u * 2 - 1
      const p = d.at(a * 1.0, 0.0, 0.0)
      const e = 0.42 * Math.pow(Math.max(0, 1 - a * a), 0.5) * w
      o.set(p.x, p.y + y - e * 0.55 - a * a * w * 0.08, p.z + e)
    }
    v.grid(41, 10, (u, w, o) => vf(u, w, 0.012, o), { flip: true })
    v.grid(41, 10, (u, w, o) => vf(u, w, -0.012, o))
    g.add(v.mesh(plastic('#0b0b0e')))
    const gold = metal(c.metal)
    const star = new THREE.Shape()
    for (let i = 0; i < 14; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 7
      const r = i % 2 ? 0.075 : 0.125
      star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
    }
    const s = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.012, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 3 }), gold)
    s.position.copy(d.at(0, 0.09, 0.12)).add(V(0, 0.25, 0.02))
    s.rotation.x = 0.22
    s.castShadow = true
    g.add(s)
    const cord = Array.from({ length: 25 }, (_, i) => d.at(lerp(-1.05, 1.05, i / 24), 0.02, 0.05))
    g.add(tube(cord, 0.018, gold))
    return { object: g, covers: d.covers }
  },
  military: (c, h) => brimmed(c, h, { yF: 0.6, yB: 0.4, h: -0.02, box: 0.42, width: (t) => 0.42 * Math.max(0, Math.cos(t * 0.95)) ** 0.7 * (Math.abs(t) < 1.25 ? 1 : 0), droop: 0.14, material: cloth(c.hatColor, 'weave', [60, 20], 0.8), band: { color: dark(c.hatColor, 0.14), w: 0.06, t: 0.07 } }),
  beret: (c, h) => {
    const g = new THREE.Group()
    const d = dome(h, { yF: 0.66, yB: 0.36, off: 0.09, h: -0.06, disp: (th, t) => 0.24 * Math.sin(Math.min(1, t * 1.25) * Math.PI) ** 0.8 * (0.7 + 0.5 * Math.sin(th + 0.4)) })
    g.add(d.shell(cloth(c.hatColor, 'weave', [80, 30], 0.7)))
    const ring = d.ring(0.01, 0, 90)
    g.add(tube(ring, () => [0.045, 0.02], matte(dark(c.hatColor, 0.35)), { closed: true, up: outward(ring, d) }))
    const lg = badge(c, d, { th: 0.5, t: 0.2, size: 0.22 })
    if (lg) g.add(lg)
    return { object: g, covers: d.covers }
  },
  durag: (c, h) => {
    const g = new THREE.Group()
    const satin = plastic(c.hatColor, { roughness: 0.34, clearcoat: 0.25, sheen: 1, sheenColor: new THREE.Color(light(c.hatColor, 0.5)) })
    const d = dome(h, { yF: 0.53, yB: 0.02, off: 0.06, disp: (th, t) => 0.012 * Math.sin(th * 9 + t * 5) * smooth(0, 0.3, t) * (1 - smooth(0.7, 1, t)) + 0.02 * Math.exp(-((Math.sin(th) / 0.05) ** 2)) })
    g.add(d.shell(satin, { nu: 181, nv: 40 }))
    const ring = d.ring(0.05, 0.006, 96)
    g.add(tube(ring, () => [0.07, 0.022], satin, { closed: true, up: outward(ring, d) }))
    for (const s of [-1, 1]) {
      const p = d.at(Math.PI, 0.1, 0.03)
      const pts = spline([p, p.clone().add(V(s * 0.3, -0.12, -0.1)), p.clone().add(V(s * 0.75, -0.5, 0.1)), p.clone().add(V(s * 0.95, -0.95, 0.22))], 20)
      g.add(tube(pts, (t) => [0.05 + t * 0.06, 0.014], satin))
    }
    return { object: g, covers: d.covers }
  },
  bandana: (c, h) => {
    const g = new THREE.Group()
    const d = dome(h, { yF: 0.54, yB: 0.16, off: 0.065, disp: (th, t) => 0.012 * Math.sin(th * 7 + t * 6) * (1 - t) })
    const map = texture(canvas(1024, 512, (ctx, w, hh) => paisley(ctx, w, hh, c.hatColor, c.hatColor2)))
    const m = matte('#ffffff', { map, roughness: 0.75 })
    g.add(d.shell(m))
    const ring = d.ring(0.03, 0.006, 90)
    g.add(tube(ring, () => [0.045, 0.024], matte(c.hatColor), { closed: true, up: outward(ring, d) }))
    const k = d.at(2.55, 0.05, 0.05)
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 12), matte(c.hatColor))
    knot.position.copy(k)
    knot.castShadow = true
    g.add(knot)
    for (const [x, y] of [[0.42, -0.3], [0.28, -0.5]]) {
      g.add(tube(spline([k, k.clone().add(V(x * 0.6, y * 0.3, 0.02)), k.clone().add(V(x, y, 0.05))], 12), (t) => [0.03 + 0.075 * t, 0.014], matte(c.hatColor)))
    }
    return { object: g, covers: d.covers }
  },
  headband: (c, h) => bandOnly(c, h, 0.075, 0.03, true),
  sweatband: (c, h) => bandOnly(c, h, 0.12, 0.055, false),
  crown: (c, h) => {
    const g = new THREE.Group()
    const d = dome(h, { yF: 0.7, yB: 0.52, off: 0.07 })
    const gold = metal(c.metal, { roughness: 0.22 })
    const b = new Builder()
    const wall = (u, v, e, o) => {
      const th = (u * 2 - 1) * Math.PI
      const p = d.at(th, 0, e)
      const tooth = Math.abs((((u * 8) % 1) + 1) % 1 - 0.5) * 2
      o.set(p.x * (1 + v * 0.1), p.y + v * (0.24 + 0.3 * tooth), SKULL.z + (p.z - SKULL.z) * (1 + v * 0.1))
    }
    b.grid(193, 8, (u, v, o) => wall(u, v, 0.02, o), { wrap: true })
    b.grid(193, 8, (u, v, o) => wall(u, v, -0.015, o), { wrap: true, flip: true })
    g.add(b.mesh(gold))
    for (const t of [0.0, 0.32]) {
      const ring = Array.from({ length: 96 }, (_, i) => { const o = V(); wall(i / 96, 0, 0.005, o); o.y += t * 0.55 + 0.02; o.x *= 1 + t * 0.07; o.z = SKULL.z + (o.z - SKULL.z) * (1 + t * 0.07); return o })
      g.add(tube(ring, 0.03, gold, { closed: true }))
    }
    for (let i = 0; i < 8; i++) {
      const o = V()
      wall(i / 8, 1, 0, o)
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), gold)
      s.position.copy(o)
      s.castShadow = true
      g.add(s)
      wall((i + 0.5) / 8, 0, 0.035, o)
      const j = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshPhysicalMaterial({ color: i % 2 ? '#d7143c' : c.hatColor, roughness: 0.05, metalness: 0.2, clearcoat: 1, flatShading: true, envMapIntensity: 2 }))
      j.position.copy(o).add(V(0, 0.105, 0))
      g.add(j)
    }
    return { object: g, covers: () => false }
  },
  santa: (c, h) => {
    const g = new THREE.Group()
    const d = dome(h, { yF: 0.56, yB: 0.2, off: 0.09, h: 0.02 })
    const red = cloth(c.hatColor, 'weave', [50, 20], 0.7)
    const top = d.at(0, 1)
    const path = spline([V(0, d.k.y + 0.25, SKULL.z), V(0, top.y - 0.12, SKULL.z), V(0.22, top.y + 0.22, -0.18), V(0.72, top.y + 0.12, -0.12), V(1.08, top.y - 0.38, 0.05)], 40)
    g.add(d.shell(red))
    g.add(tube(path.slice(8), (t) => [lerp(0.72, 0.075, Math.pow(t, 0.62)), lerp(0.72, 0.075, Math.pow(t, 0.62))], red, { seg: 40 }))
    const fur = cloth('#ffffff', 'weave', [40, 8], 4)
    const ring = d.ring(0.06, 0.045, 100)
    g.add(tube(ring, (t, a) => { const v = 0.115 + 0.012 * noise(t * 90, a * 3, 1); return [v, v * 0.72] }, fur, { closed: true, seg: 16, up: outward(ring, d) }))
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 18), fur)
    pom.position.copy(path[40])
    pom.castShadow = true
    g.add(pom)
    return { object: g, covers: d.covers }
  },
  hood,
  helmet,
  party: (c, h) => {
    const g = new THREE.Group()
    const map = texture(canvas(512, 256, (ctx, w, hh) => {
      ctx.fillStyle = c.hatColor
      ctx.fillRect(0, 0, w, hh)
      ctx.fillStyle = c.hatColor2
      for (let i = -2; i < 14; i++) {
        ctx.beginPath()
        ctx.moveTo(i * 48, hh)
        ctx.lineTo(i * 48 + 20, hh)
        ctx.lineTo(i * 48 + 80, 0)
        ctx.lineTo(i * 48 + 60, 0)
        ctx.fill()
      }
    }))
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 48, 1, true), plastic('#ffffff', { map }))
    cone.position.set(0.12, 1.4, 0.05)
    cone.rotation.set(0.12, 0, -0.14)
    cone.castShadow = true
    g.add(cone)
    const tip = V(0, 0.44, 0).applyEuler(cone.rotation).add(cone.position)
    const b = new Builder()
    for (let i = 0; i < 90; i++) {
      const y = 1 - (2 * (i + 0.5)) / 90
      const a = i * 2.4
      const q = Math.sqrt(1 - y * y)
      b.sweep([tip.clone(), tip.clone().add(V(Math.cos(a) * q * 0.06, y * 0.06, Math.sin(a) * q * 0.06)), tip.clone().add(V(Math.cos(a) * q * 0.13, y * 0.13, Math.sin(a) * q * 0.13))], { radius: 0.012, seg: 4, caps: 1 })
    }
    g.add(b.mesh(matte(c.hatColor2)))
    for (const d of [-1, 1]) {
      const pts = Array.from({ length: 24 }, (_, i) => {
        const t = i / 23
        const a = lerp(20, 178, t) * DEG
        const dir = V(d * Math.sin(a) * 1, Math.cos(a), 0.12)
        const r = h.cast(0, 0, 0, dir.x, dir.y, dir.z, h.base)
        return dir.multiplyScalar(r + 0.008)
      })
      g.add(tube(pts, 0.006, matte('#f2f2f5')))
    }
    return { object: g, covers: null }
  },
}

function bandOnly(c, head, w, thick, knot) {
  const g = new THREE.Group()
  const n = 96
  const ring = Array.from({ length: n }, (_, i) => {
    const th = (i / n) * Math.PI * 2 - Math.PI
    const y = lerp(0.36, 0.56, (Math.cos(th) + 1) / 2)
    const dir = V(Math.sin(th), 0, Math.cos(th))
    const r = head.cast(0, y, SKULL.z, dir.x, 0, dir.z, head.base)
    const out = c.hair === 'none' ? 0.012 : 0.065
    return V(dir.x * (r + out), y, SKULL.z + dir.z * (r + out))
  })
  const mat = cloth(c.hatColor, knot ? 'weave' : 'knit', knot ? [60, 6] : [3, 70], knot ? 0.6 : 2)
  g.add(tube(ring, () => [w, thick], mat, { closed: true, seg: 16, up: (t, i) => V(ring[i % n].x, 0.2, ring[i % n].z - SKULL.z).normalize() }))
  if (!knot) {
    for (const o of [-1, 1]) {
      const line = ring.map((p) => p.clone().sub(V(0, 0, SKULL.z)).multiplyScalar(1.0).add(V(0, o * 0.045, SKULL.z)))
      const m = tube(line.map((p) => V(p.x * (1 + thick * 0.95), p.y, SKULL.z + (p.z - SKULL.z) * (1 + thick * 0.95))), 0.012, matte(c.hatColor2), { closed: true })
      g.add(m)
    }
  } else {
    const k = ring[4].clone().multiplyScalar(1.03)
    for (const [x, y] of [[0.4, -0.35], [0.22, -0.55]]) g.add(tube(spline([k, k.clone().add(V(x * 0.6, y * 0.35, 0)), k.clone().add(V(x, y, 0.04))], 12), (t) => [0.04 + 0.03 * t, 0.014], mat))
  }
  return { object: g, covers: null }
}

export function buildHat(c, head) {
  return HATS[c.hat] ? HATS[c.hat](c, head) : null
}

