import * as THREE from 'three'

/* =========================================
   FORMES 3D DE BASE
   - Builder : accumule plusieurs morceaux dans une seule géométrie
   - sweep : tube souple le long d'un chemin (mèches, lèvres, montures…)
   ========================================= */

export const V = (x, y, z) => new THREE.Vector3(x, y, z)

export class Builder {
  constructor() {
    this.pos = []
    this.nor = []
    this.uv = []
    this.col = []
    this.idx = []
  }

  get count() {
    return this.pos.length / 3
  }

  // Grille nu × nv de points ; wrap : la grille se referme sur elle-même (tube)
  grid(nu, nv, point, { wrap = false, uv, color, flip = false } = {}) {
    const base = this.count
    const P = new Float32Array(nu * nv * 3)
    const tmp = new THREE.Vector3()
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        point(i / (nu - 1), j / (nv - 1), tmp)
        P.set([tmp.x, tmp.y, tmp.z], (j * nu + i) * 3)
      }
    }
    const at = (i, j, k) => P[(j * nu + i) * 3 + k]
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const i0 = wrap ? (i === 0 ? nu - 2 : i - 1) : Math.max(0, i - 1)
        const i1 = wrap ? (i === nu - 1 ? 1 : i + 1) : Math.min(nu - 1, i + 1)
        const j0 = Math.max(0, j - 1)
        const j1 = Math.min(nv - 1, j + 1)
        const ax = at(i1, j, 0) - at(i0, j, 0)
        const ay = at(i1, j, 1) - at(i0, j, 1)
        const az = at(i1, j, 2) - at(i0, j, 2)
        const bx = at(i, j1, 0) - at(i, j0, 0)
        const by = at(i, j1, 1) - at(i, j0, 1)
        const bz = at(i, j1, 2) - at(i, j0, 2)
        let nx = ay * bz - az * by
        let ny = az * bx - ax * bz
        let nz = ax * by - ay * bx
        const l = Math.hypot(nx, ny, nz) || 1
        const s = flip ? -1 / l : 1 / l
        nx *= s
        ny *= s
        nz *= s
        this.pos.push(at(i, j, 0), at(i, j, 1), at(i, j, 2))
        this.nor.push(nx, ny, nz)
        const t = uv ? uv(i / (nu - 1), j / (nv - 1)) : [i / (nu - 1), j / (nv - 1)]
        this.uv.push(t[0], t[1])
        const c = color ? color(i / (nu - 1), j / (nv - 1)) : [1, 1, 1]
        this.col.push(c[0], c[1], c[2])
      }
    }
    for (let j = 0; j < nv - 1; j++) {
      for (let i = 0; i < nu - 1; i++) {
        const a = base + j * nu + i
        const b = a + 1
        const c = a + nu
        const d = c + 1
        if (flip) this.idx.push(a, c, b, b, c, d)
        else this.idx.push(a, b, c, b, d, c)
      }
    }
    return this
  }

  // Tube le long de path. radius(t, angle) => r ou [largeur, épaisseur].
  // up : normale (par point) qui oriente l'épaisseur ; sans up, repère transporté.
  sweep(path, { radius = 0.05, seg = 10, up, closed = false, caps = 3, color, vScale = 1, uOffset = 0 } = {}) {
    const n = path.length
    if (n < 2) return this
    const R = typeof radius === 'function' ? radius : () => radius
    const tan = path.map((_, i) => {
      const a = closed ? path[(i - 1 + n) % n] : path[Math.max(0, i - 1)]
      const b = closed ? path[(i + 1) % n] : path[Math.min(n - 1, i + 1)]
      return b.clone().sub(a).normalize()
    })
    const frames = []
    let ref = null
    for (let i = 0; i < n; i++) {
      let u = up ? (typeof up === 'function' ? up(i / (n - 1), i) : up).clone() : ref
      if (!u) u = Math.abs(tan[i].y) < 0.9 ? V(0, 1, 0) : V(0, 0, 1)
      u = u.clone().addScaledVector(tan[i], -u.dot(tan[i]))
      if (u.lengthSq() < 1e-8) u = ref ? ref.clone() : V(1, 0, 0)
      u.normalize()
      ref = u
      frames.push({ u, s: tan[i].clone().cross(u) })
    }
    // Anneaux : bouts arrondis compris
    const rings = []
    for (let k = 0; !closed && k < caps; k++) {
      const a = (k / caps) * (Math.PI / 2)
      rings.push({ i: 0, off: -Math.cos(a), k: Math.max(0.001, Math.sin(a)), t: 0 })
    }
    for (let i = 0; i < n; i++) rings.push({ i, off: 0, k: 1, t: i / (closed ? n : n - 1) })
    if (closed) rings.push({ i: 0, off: 0, k: 1, t: 1 })
    for (let k = caps - 1; !closed && k >= 0; k--) {
      const a = (k / caps) * (Math.PI / 2)
      rings.push({ i: n - 1, off: Math.cos(a), k: Math.max(0.001, Math.sin(a)), t: 1 })
    }
    const last = rings.length - 1
    return this.grid(
      seg + 1,
      rings.length,
      (a, b, out) => {
        const ring = rings[Math.round(b * last)]
        const ang = a * Math.PI * 2
        const r = R(ring.t, ang)
        const rx = Array.isArray(r) ? r[0] : r
        const ry = Array.isArray(r) ? r[1] : r
        const f = frames[ring.i]
        out
          .copy(path[ring.i])
          .addScaledVector(tan[ring.i], ring.off * Math.min(rx, ry))
          .addScaledVector(f.s, Math.cos(ang) * rx * ring.k)
          .addScaledVector(f.u, Math.sin(ang) * ry * ring.k)
      },
      {
        wrap: true,
        flip: true,
        uv: (a, b) => [a + uOffset, rings[Math.round(b * last)].t * vScale],
        color: color && ((a, b) => color(rings[Math.round(b * last)].t)),
      },
    )
  }

  // Ajoute une géométrie Three toute faite (déplacée par une matrice)
  add(geometry, matrix, color = [1, 1, 1]) {
    const g = geometry.index ? geometry : geometry
    const base = this.count
    const p = g.attributes.position
    const nn = g.attributes.normal
    const t = g.attributes.uv
    const v = new THREE.Vector3()
    const m3 = new THREE.Matrix3().getNormalMatrix(matrix || new THREE.Matrix4())
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      if (matrix) v.applyMatrix4(matrix)
      this.pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(nn, i).applyMatrix3(m3).normalize()
      this.nor.push(v.x, v.y, v.z)
      this.uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0)
      this.col.push(...color)
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i))
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i)
    geometry.dispose()
    return this
  }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setIndex(this.idx)
    return g
  }

  mesh(material) {
    const m = new THREE.Mesh(this.build(), material)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }
}

// Courbe lisse passant par des points, rééchantillonnée
export const spline = (points, n = 24, closed = false, tension = 0.5) => {
  const c = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', tension)
  const out = c.getSpacedPoints(n)
  if (closed) out.pop()
  return out
}

// Oriente un objet : son axe Y suit dir
export const alignY = (dir) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize())

export const matrix = (pos, quat = new THREE.Quaternion(), scale = V(1, 1, 1)) =>
  new THREE.Matrix4().compose(pos, quat, scale)
