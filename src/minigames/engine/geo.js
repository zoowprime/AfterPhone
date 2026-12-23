import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { V } from './util'

/* Fabrique de formes : tours, tubes, profils extrudés, volumes organiques */

export function mesh(geometry, material, { at, rot, scale, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material)
  if (at) m.position.set(...at)
  if (rot) m.rotation.set(...rot)
  if (scale) typeof scale === 'number' ? m.scale.setScalar(scale) : m.scale.set(...scale)
  m.castShadow = cast
  m.receiveShadow = receive
  return m
}
export function group(...children) {
  const g = new THREE.Group()
  for (const c of children) if (c) g.add(c)
  return g
}
export const box = (w, h, d, material, o = {}) => mesh(new RoundedBoxGeometry(w, h, d, o.seg || 3, Math.min(o.r ?? 0.04, w / 2.01, h / 2.01, d / 2.01)), material, o)
export const cyl = (r1, r2, h, material, o = {}) => mesh(new THREE.CylinderGeometry(r1, r2, h, o.seg || 40, 1, o.open), material, o)
export const ball = (r, material, o = {}) => mesh(new THREE.SphereGeometry(r, o.seg || 28, (o.seg || 28) * 0.7), material, o)

// Pièce tournée : liste [rayon, hauteur], adoucie si demandé
export function lathe(points, material, { seg = 72, soft = 0, ...o } = {}) {
  let p = points.map(([x, y]) => new THREE.Vector2(x, y))
  if (soft) p = new THREE.SplineCurve(p).getPoints(soft).map((q) => q.setX(Math.max(0, q.x)))
  return mesh(new THREE.LatheGeometry(p, seg), material, o)
}
export const curve = (points, closed = false, tension = 0.5) => new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))), closed, 'catmullrom', tension)
export function tube(points, r, material, { n = 48, seg = 12, closed = false, ...o } = {}) {
  return mesh(new THREE.TubeGeometry(points.getPoint ? points : curve(points, closed), n, r, seg, closed), material, o)
}

// Profil plat extrudé avec chanfrein ; trous possibles. Les points [x, y, r] ont un angle arrondi.
export function shapeOf(points) {
  const s = new THREE.Shape()
  const n = points.length
  points.forEach((p, i) => {
    const r = p[2] || 0
    if (!r) return i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])
    const a = points[(i + n - 1) % n]
    const b = points[(i + 1) % n]
    const toward = (q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1])
      const k = Math.min(r, l / 2) / l
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]
    }
    const [x0, y0] = toward(a)
    const [x1, y1] = toward(b)
    if (i) s.lineTo(x0, y0)
    else s.moveTo(x0, y0)
    s.quadraticCurveTo(p[0], p[1], x1, y1)
    return undefined
  })
  s.closePath()
  return s
}
export function extrude(points, depth, material, { bevel = 0.03, holes = [], ...o } = {}) {
  const s = Array.isArray(points) ? shapeOf(points) : points
  for (const h of holes) s.holes.push(new THREE.Path(shapeOf(h).getPoints(8)))
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10 })
  g.translate(0, 0, -depth / 2 + bevel)
  return mesh(g, material, o)
}

// Surface en grille déformée : fn(u, v) → [x, y, z]
export function surface(nu, nv, fn, material, o = {}) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn(p.getX(i) + 0.5, 0.5 - p.getY(i)))
  g.computeVertexNormals()
  return mesh(g, material, o)
}

/* ---------- Volumes organiques : champ de distance → maillage lisse ---------- */

export const sd = {
  smin: (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k
    return Math.min(a, b) - h * h * k * 0.25
  },
  smax: (a, b, k) => -sd.smin(-a, -b, k),
  sphere: (x, y, z, c, r) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r,
  ellipsoid: (x, y, z, c, r) => {
    const px = (x - c[0]) / r[0]
    const py = (y - c[1]) / r[1]
    const pz = (z - c[2]) / r[2]
    const k0 = Math.hypot(px, py, pz)
    const k1 = Math.hypot(px / r[0], py / r[1], pz / r[2])
    return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1
  },
  // Capsule conique de a vers b
  bone: (x, y, z, a, b, ra, rb) => {
    const bx = b[0] - a[0]
    const by = b[1] - a[1]
    const bz = b[2] - a[2]
    const px = x - a[0]
    const py = y - a[1]
    const pz = z - a[2]
    const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)))
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h)
  },
  rbox: (x, y, z, c, s, r) => {
    const qx = Math.abs(x - c[0]) - s[0] + r
    const qy = Math.abs(y - c[1]) - s[1] + r
    const qz = Math.abs(z - c[2]) - s[2] + r
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
  },
}

// Maillage par « surface nets ». f(x, y, z) < 0 à l'intérieur. color(x, y, z) → [r, g, b] linéaires.
export function organic(f, min, max, cell, material, { color, uv = 1, ...o } = {}) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 2)
  const [nx, ny, nz] = n
  const at = (i, j, k) => i + nx * (j + ny * k)
  const val = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell)
  const id = new Int32Array(nx * ny * nz).fill(-1)
  const pos = []
  const idx = []
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  const c = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0
        for (let q = 0; q < 8; q++) {
          c[q] = val[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]
          if (c[q] < 0) mask |= 1 << q
        }
        if (mask === 0 || mask === 255) continue
        let x = 0
        let y = 0
        let z = 0
        let m = 0
        for (const [a, b] of E) {
          if (c[a] < 0 === c[b] < 0) continue
          const t = c[a] / (c[a] - c[b])
          x += (a & 1) + ((b & 1) - (a & 1)) * t
          y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
          z += (a >> 2) + ((b >> 2) - (a >> 2)) * t
          m++
        }
        id[at(i, j, k)] = pos.length / 3
        pos.push(min[0] + (i + x / m) * cell, min[1] + (j + y / m) * cell, min[2] + (k + z / m) * cell)
      }
    }
  }
  const quad = (a, b, cc, d, flip) => {
    if (a < 0 || b < 0 || cc < 0 || d < 0) return
    if (flip) idx.push(a, cc, b, a, d, cc)
    else idx.push(a, b, cc, a, cc, d)
  }
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const v = val[at(i, j, k)] < 0
        if (v !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v)
        if (v !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v)
        if (v !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v)
      }
    }
  }
  const e = cell * 0.5
  const count = pos.length / 3
  const nrm = new Float32Array(pos.length)
  const uvs = new Float32Array(count * 2)
  const cols = color ? new Float32Array(pos.length) : null
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3]
    const y = pos[i * 3 + 1]
    const z = pos[i * 3 + 2]
    const gx = f(x + e, y, z) - f(x - e, y, z)
    const gy = f(x, y + e, z) - f(x, y - e, z)
    const gz = f(x, y, z + e) - f(x, y, z - e)
    const l = 1 / (Math.hypot(gx, gy, gz) || 1)
    nrm.set([gx * l, gy * l, gz * l], i * 3)
    uvs.set([(x + z * 0.7) * uv, (y + z * 0.7) * uv], i * 2)
    if (cols) cols.set(color(x, y, z, gy * l), i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  if (cols) g.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  g.setIndex(idx)
  return mesh(g, material, o)
}
export const lin = (hex) => new THREE.Color(hex).toArray()

/* ---------- Beaucoup de petits objets identiques ---------- */

const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const EUL = new THREE.Euler()
const P = V()
const S = V()
export function scatter(geometry, material, count, place, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geometry, material, count)
  m.castShadow = cast
  m.receiveShadow = receive
  m.frustumCulled = false
  const col = new THREE.Color()
  for (let i = 0; i < count; i++) {
    const o = place(i) || {}
    put(m, i, o.at || [0, -99, 0], o.rot || [0, 0, 0], o.scale ?? 1)
    if (o.color) m.setColorAt(i, col.set(o.color))
  }
  return m
}
export function put(m, i, at, rot, scale) {
  P.set(at[0], at[1], at[2])
  Q.setFromEuler(EUL.set(rot[0], rot[1], rot[2]))
  if (typeof scale === 'number') S.setScalar(scale)
  else S.set(scale[0], scale[1], scale[2])
  m.setMatrixAt(i, M.compose(P, Q, S))
  m.instanceMatrix.needsUpdate = true
}
// Caillou irrégulier (grains, mottes, éclats)
export function rock(seed = 1, rough = 0.35, detail = 1, flat = false) {
  let g = new THREE.IcosahedronGeometry(1, detail)
  if (!flat) {
    g.deleteAttribute('normal')
    g.deleteAttribute('uv')
    g = mergeVertices(g)
  }
  const p = g.attributes.position
  const v = V()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const h = Math.sin(v.x * 7.1 + seed) * Math.cos(v.y * 6.3 + seed * 2) * Math.sin(v.z * 5.7 + seed * 3)
    v.multiplyScalar(1 + h * rough * 2)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

/* ---------- Formes qui changent à chaque image ---------- */

// Corde / fil : suit une liste de points (Vector3)
export function rope(n, r, material, seg = 7) {
  const g = new THREE.CylinderGeometry(1, 1, 1, seg, n, true)
  const m = mesh(g, material)
  m.frustumCulled = false
  const uv = g.attributes.uv
  const p = g.attributes.position
  const t = V()
  const a = V()
  const b = V()
  const c = V()
  m.userData.set = (points, radius = r) => {
    const cv = curve(points)
    const row = []
    for (let i = 0; i <= n; i++) {
      cv.getPoint(i / n, c)
      cv.getTangent(i / n, t)
      a.set(0, 1, 0)
      if (Math.abs(t.y) > 0.9) a.set(1, 0, 0)
      a.cross(t).normalize()
      b.crossVectors(t, a)
      row.push([c.clone(), a.clone(), b.clone()])
    }
    for (let i = 0; i < p.count; i++) {
      const [o, u, v] = row[Math.round((1 - uv.getY(i)) * n)]
      const ang = uv.getX(i) * Math.PI * 2
      const x = Math.cos(ang) * radius
      const y = Math.sin(ang) * radius
      p.setXYZ(i, o.x + u.x * x + v.x * y, o.y + u.y * x + v.y * y, o.z + u.z * x + v.z * y)
    }
    p.needsUpdate = true
    g.computeVertexNormals()
  }
  return m
}
// Fait gonfler une forme le long de ses normales (artère qui bat, sac qui se remplit)
export function pulsing(m) {
  const p = m.geometry.attributes.position
  const n = m.geometry.attributes.normal
  const p0 = p.array.slice()
  return (k) => {
    for (let i = 0; i < p0.length; i++) p.array[i] = p0[i] + n.array[i] * k
    p.needsUpdate = true
  }
}
