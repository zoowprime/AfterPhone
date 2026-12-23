import * as THREE from 'three'
import { Builder, V, spline } from './geo'
import { canvas, cloth, matte, metal, plastic, texture } from './materials'
import { lensArt } from './prints'

/* =========================================
   LUNETTES — contour de verre dessiné en 2D, puis monture en relief,
   verres courbés et branches jusqu'aux oreilles.
   ========================================= */

// Contours : points autour du centre du verre (droite du dessin ; l'autre est en miroir).
// x > 0 vers l'extérieur. t épaisseur de monture, d profondeur
const superE = (w, h, p, mod = (x, y) => [x, y]) =>
  Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2
    const q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / p)
    return mod(q(Math.cos(a)) * w, q(Math.sin(a)) * h)
  })

const HEART = Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * Math.PI * 2
  return [0.0152 * 16 * Math.sin(a) ** 3, 0.0152 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.02]
})

const SPECS = {
  wayfarer: { o: superE(0.245, 0.185, 3.2, (x, y) => [x * (1 + 0.42 * y), y + (y > 0 ? 0.05 * x : 0)]), t: 0.036, d: 0.032 },
  aviator: { o: superE(0.245, 0.215, 2.5, (x, y) => [x * (1 + 0.35 * y) + (y < 0 ? 0.12 * y * -1 * 0.4 : 0), y - 0.03]), t: 0.013, metal: true, double: true },
  sport: { o: superE(0.29, 0.135, 2.9, (x, y) => [x + 0.02, y + 0.28 * x * x * Math.sign(1) * 0.9 - 0.015 + x * 0.09]), t: 0.036, d: 0.036, wrap: 0.75, gap: 0.0, thickTemple: 1.7 },
  round: { o: superE(0.2, 0.2, 2), t: 0.016, metal: true },
  square: { o: superE(0.235, 0.205, 6), t: 0.032, d: 0.03 },
  thin: { o: superE(0.225, 0.16, 3.4, (x, y) => [x * (1 + 0.3 * y), y]), t: 0.011, metal: true },
  cateye: { o: superE(0.24, 0.155, 2.8, (x, y) => [x + (y > 0 ? 0.03 : 0), y + (y > 0 && x > 0 ? 0.5 * x * y * 4 : 0) + x * 0.1]), t: 0.034, d: 0.03 },
  heart: { o: HEART, t: 0.03, d: 0.03 },
  rect: { o: superE(0.235, 0.115, 5), t: 0.024, d: 0.026 },
  oversize: { o: superE(0.29, 0.265, 3, (x, y) => [x * (1 + 0.15 * y), y - 0.03]), t: 0.034, d: 0.03 },
  narrow: { o: superE(0.24, 0.085, 2.6, (x, y) => [x, y + x * 0.12]), t: 0.018, d: 0.022 },
  steampunk: { o: superE(0.205, 0.205, 2), t: 0.05, d: 0.09, metal: true, strap: true },
}

// Verre unique : contour complet symétrique avec le creux du nez
const half = (pts) => [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])]
const SINGLE = {
  shield: { o: half([[0, 0.17], [0.28, 0.175], [0.5, 0.16], [0.585, 0.1], [0.58, -0.06], [0.51, -0.185], [0.35, -0.21], [0.19, -0.17], [0.095, -0.02], [0, 0.045]]), t: 0.034, d: 0.034, wrap: 0.62 },
  ski: { o: half([[0, 0.27], [0.32, 0.27], [0.55, 0.23], [0.64, 0.08], [0.62, -0.12], [0.52, -0.25], [0.3, -0.27], [0.15, -0.2], [0, -0.1]]), t: 0.06, d: 0.075, wrap: 0.6, strap: true },
}

export function buildGlasses(c, head) {
  if (c.glasses === 'none') return null
  const g = new THREE.Group()
  if (c.glasses === 'eyepatch') return eyepatch(c, head, g)
  const single = SINGLE[c.glasses]
  const spec = single || SPECS[c.glasses]
  if (!spec) return null
  const k = 1 + c.shape.glassesSize * 0.25
  const wrap = spec.wrap ?? 0.34
  const cy = head.eyeY + 0.0
  const pts2 = spec.o.map(([x, y]) => [x * k, y * k])
  const maxX = Math.max(...pts2.map((p) => p[0]))
  const cx = single ? 0 : Math.max(head.eyeX + 0.005, maxX * 0.98 + 0.065)
  // Avance : la monture ne doit traverser ni l'arcade ni les joues
  let zf = 0
  for (const [x, y] of pts2) for (const q of [1, 0.6]) {
    const X = cx + x * q
    const Y = cy + y * q
    if (Math.abs(X) < 0.12 && !single) continue
    zf = Math.max(zf, head.surfaceZ(X, Y, head.base) + 0.045 + wrap * X * X)
  }
  zf = Math.max(zf, head.surfaceZ(0, cy + 0.02) + 0.02)
  if (spec.strap) zf += 0.05
  const map3 = (x, y, dz = 0) => V(x, cy + y, zf - wrap * x * x + dz)
  const upOf = (p) => V(2 * wrap * p.x, 0, 1).normalize()

  const frameMat = spec.metal ? metal(c.frameColor, { roughness: 0.24 }) : plastic(c.frameColor)
  const frame = new Builder()
  const lensMat = (flip) => {
    if (c.lensClear) {
      return new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.13, roughness: 0.02, clearcoat: 1, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false })
    }
    return new THREE.MeshPhysicalMaterial({
      map: texture(canvas(512, 384, (ctx, w, h) => lensArt(ctx, w, h, c.lensArt, c.lensColor, flip))),
      roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.9, transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    })
  }

  const sides = single ? [0] : [-1, 1]
  const outer = []
  for (const s of sides) {
    const m = s || 1
    const ring = spline(pts2.map(([x, y]) => map3(m * (cx + x), y)), 90, true)
    const order = m < 0 ? ring : ring
    frame.sweep(order, { radius: () => [spec.t * k, (spec.d || spec.t) * 0.9], closed: true, seg: 14, up: (t, i) => upOf(order[i % order.length]) })
    // Verre
    const mid = pts2.reduce((a, p) => [a[0] + p[0] / pts2.length, a[1] + p[1] / pts2.length], [0, 0])
    if (single) mid[1] = 0.09 * k
    const xs = pts2.map((p) => p[0])
    const ys = pts2.map((p) => p[1])
    const box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const lens = new Builder()
    const loop = ring.map((p) => [m * p.x - cx, p.y - cy])
    lens.grid(loop.length + 1, 12, (u, v, o) => {
      const [x, y] = loop[Math.round(u * loop.length) % loop.length]
      const X = mid[0] + (x - mid[0]) * v
      const Y = mid[1] + (y - mid[1]) * v
      o.copy(map3(m * (cx + X), Y, 0.028 * (1 - v * v)))
    }, {
      wrap: true, flip: m > 0,
      uv: (u, v) => {
        const [x, y] = loop[Math.round(u * loop.length) % loop.length]
        const X = mid[0] + (x - mid[0]) * v
        const Y = mid[1] + (y - mid[1]) * v
        const uu = (X - box[0]) / (box[1] - box[0])
        return [m < 0 ? 1 - uu : uu, (Y - box[2]) / (box[3] - box[2])]
      },
    })
    const lm = lens.mesh(lensMat(false))
    lm.castShadow = !c.lensClear
    lm.renderOrder = 3
    g.add(lm)
    for (const d of single ? [-1, 1] : [m]) {
      const e = pts2.reduce((a, p) => (p[0] - Math.abs(p[1] - 0.06) * 0.4 > a[0] - Math.abs(a[1] - 0.06) * 0.4 ? p : a))
      outer.push([d, map3(d * (cx + e[0]), Math.min(e[1] + 0.02, 0.09 * k))])
    }
  }
  // Pont
  if (!single) {
    const inner = cx - maxX * 0.97
    const by = spec.metal ? 0.05 : 0.055
    const pts = spline([map3(-inner - 0.015, by), map3(-inner * 0.4, by + 0.03, 0.012), map3(inner * 0.4, by + 0.03, 0.012), map3(inner + 0.015, by)], 14)
    frame.sweep(pts, { radius: () => [spec.t * (spec.metal ? 0.9 : 1.05), spec.t * 0.9], up: (t, i) => upOf(pts[i]), seg: 12 })
    if (spec.double) {
      const p2 = spline([map3(-inner - 0.1, 0.17 * k), map3(0, 0.175 * k, 0.012), map3(inner + 0.1, 0.17 * k)], 14)
      frame.sweep(p2, { radius: spec.t * 0.9, seg: 10 })
    }
  }
  // Branches ou sangle
  if (spec.strap) {
    const n = 60
    const path = []
    const a0 = outer.find((o) => o[0] === -1)[1]
    const a1 = outer.find((o) => o[0] === 1)[1]
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const th = (1 - t) * (Math.PI * 1.55) + t * (Math.PI * 0.45)
      const dir = V(Math.sin(th), 0, Math.cos(th))
      const r = head.cast(0, cy + 0.06, -0.1, dir.x, 0, dir.z, head.base)
      const p = V(dir.x * (r + 0.075), cy + 0.06, -0.1 + dir.z * (r + 0.075))
      path.push(p)
    }
    path[0].copy(a0)
    path[n].copy(a1)
    g.add(new Builder().sweep(path, { radius: () => [0.085, 0.018], up: (t, i) => V(path[i].x, 0, path[i].z + 0.1).normalize() }).mesh(cloth(c.frameColor, 'weave', [3, 40], 1)))
  } else {
    for (const [d, p] of outer) {
      const ear = V(d * (head.earX + 0.035), cy + 0.075, 0.02)
      const pts = spline([p, p.clone().lerp(ear, 0.12).add(V(d * 0.035, 0.0, 0)), p.clone().lerp(ear, 0.55).add(V(d * 0.05, 0, 0)), ear, ear.clone().add(V(-d * 0.01, -0.1, -0.16))], 26)
      const th = spec.t * (spec.thickTemple || 1)
      frame.sweep(pts, { radius: (t) => [th * (spec.metal ? 0.9 : 1.25 - 0.35 * t), Math.max(0.01, spec.t * 0.42)], up: V(1, 0, 0), seg: 10 })
    }
  }
  g.add(frame.mesh(frameMat))

  if (c.glassesUp) {
    // Relevées sur le front : pivot aux oreilles
    const pivot = new THREE.Group()
    const hinge = V(0, cy + 0.08, 0.0)
    const inner = new THREE.Group()
    inner.position.copy(hinge).negate()
    inner.add(...g.children.slice())
    pivot.add(inner)
    pivot.position.copy(hinge)
    pivot.rotation.x = -0.62
    const hat = c.hat !== 'none' && !['headband', 'sweatband', 'party', 'crown'].includes(c.hat)
    pivot.scale.setScalar(hat ? 1.17 : 1.05)
    const out = new THREE.Group()
    out.add(pivot)
    return out
  }
  return g
}

function eyepatch(c, head, g) {
  const b = new Builder()
  const x0 = -head.eyeX
  b.grid(33, 14, (u, v, o) => {
    const a = u * Math.PI * 2
    const x = Math.cos(a) * 0.235 * v
    const y = Math.sin(a) * (Math.sin(a) < 0 ? 0.24 : 0.19) * v
    o.copy(head.front(x0 + x, head.eyeY + y, 0.03 + 0.045 * (1 - v * v), head.base))
  }, { wrap: true })
  g.add(b.mesh(matte(c.frameColor, { roughness: 0.5 })))
  // Lanière : le tour complet de la tête, en biais
  const pts = Array.from({ length: 73 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    const tilt = 0.16 + 0.3 * Math.sin(a)
    const d = V(Math.sin(a), tilt, Math.cos(a)).normalize()
    const from = V(0, 0.05, -0.05)
    const hair = c.hair === 'none' ? 0.016 : 0.016 + 0.05 * Math.max(0, 0.4 - Math.cos(a))
    return from.addScaledVector(d, head.cast(from.x, from.y, from.z, d.x, d.y, d.z, head.base) + hair)
  })
  g.add(new Builder().sweep(pts, { radius: 0.016 }).mesh(matte(c.frameColor)))
  return g
}
