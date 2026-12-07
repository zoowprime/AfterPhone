/* =========================================
   TOUR BANCALE — PETIT MOTEUR PHYSIQUE 2D
   -----------------------------------------
   Corps rigides faits de rectangles (une pièce = plusieurs carrés soudés).
   Méthode « impulsions séquentielles » avec contacts mémorisés d'une image
   à l'autre (warm starting) : c'est ce qui rend les piles stables.
   Repère écran : x vers la droite, y vers le BAS, 1 unité = 1 case.
   ========================================= */

const ALLOWED_PENETRATION = 0.01
const BIAS_FACTOR = 0.2
const ITERATIONS = 20

/* ---------- Petits outils vectoriels ---------- */

const dot = (ax, ay, bx, by) => ax * bx + ay * by

// Boîte « monde » d'une partie : centre, demi-tailles, cos/sin de l'angle
function worldBox(body, part) {
  const c = body.cos
  const s = body.sin
  return {
    x: body.x + c * part.lx - s * part.ly,
    y: body.y + s * part.lx + c * part.ly,
    hx: part.hx,
    hy: part.hy,
    c,
    s,
  }
}

/* ---------- Création des corps ---------- */

let nextId = 1

/**
 * parts : [{ lx, ly, hx, hy }] positions locales (avant recentrage).
 * isStatic : socle immobile.
 */
export function createBody({ x, y, angle = 0, parts, isStatic = false, density = 1, friction = 0.75, data = {} }) {
  // Centre de masse = moyenne pondérée par l'aire
  let mass = 0
  let cx = 0
  let cy = 0
  for (const p of parts) {
    const m = 4 * p.hx * p.hy * density
    mass += m
    cx += p.lx * m
    cy += p.ly * m
  }
  cx /= mass
  cy /= mass
  let inertia = 0
  const local = parts.map((p) => {
    const m = 4 * p.hx * p.hy * density
    const lx = p.lx - cx
    const ly = p.ly - cy
    inertia += (m * ((2 * p.hx) ** 2 + (2 * p.hy) ** 2)) / 12 + m * (lx * lx + ly * ly)
    return { lx, ly, hx: p.hx, hy: p.hy }
  })
  // La position donnée correspond au repère d'origine des parts
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const body = {
    id: nextId++,
    x: x + c * cx - s * cy,
    y: y + s * cx + c * cy,
    angle,
    cos: c,
    sin: s,
    vx: 0,
    vy: 0,
    w: 0,
    parts: local,
    friction,
    invMass: isStatic ? 0 : 1 / mass,
    invI: isStatic ? 0 : 1 / inertia,
    isStatic,
    data,
    aabb: null,
  }
  updateAabb(body)
  return body
}

export function setAngle(body, angle) {
  body.angle = angle
  body.cos = Math.cos(angle)
  body.sin = Math.sin(angle)
  updateAabb(body)
}

export function setPosition(body, x, y) {
  body.x = x
  body.y = y
  updateAabb(body)
}

export function makeStatic(body) {
  body.invMass = 0
  body.invI = 0
  body.vx = 0
  body.vy = 0
  body.w = 0
  body.isStatic = true
}

function updateAabb(body) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const part of body.parts) {
    const b = worldBox(body, part)
    const ex = Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hy
    const ey = Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hy
    minX = Math.min(minX, b.x - ex)
    maxX = Math.max(maxX, b.x + ex)
    minY = Math.min(minY, b.y - ey)
    maxY = Math.max(maxY, b.y + ey)
  }
  body.aabb = { minX, minY, maxX, maxY }
}

const aabbOverlap = (a, b, margin = 0) =>
  a.minX - margin <= b.maxX && b.minX - margin <= a.maxX && a.minY - margin <= b.maxY && b.minY - margin <= a.maxY

/* ---------- Collision boîte / boîte (axes séparateurs + découpage) ---------- */

// Coins du côté « incident » de la boîte B face à la normale de référence
function incidentEdge(h, box, nx, ny) {
  // Normale dans le repère de la boîte, retournée
  const lx = -(box.c * nx + box.s * ny)
  const ly = -(-box.s * nx + box.c * ny)
  let v
  if (Math.abs(lx) > Math.abs(ly)) {
    v = lx > 0
      ? [[h.x, -h.y, 3, 4], [h.x, h.y, 4, 1]]
      : [[-h.x, h.y, 1, 2], [-h.x, -h.y, 2, 3]]
  } else {
    v = ly > 0
      ? [[h.x, h.y, 4, 1], [-h.x, h.y, 1, 2]]
      : [[-h.x, -h.y, 2, 3], [h.x, -h.y, 3, 4]]
  }
  return v.map(([x, y, inE, outE]) => ({
    x: box.x + box.c * x - box.s * y,
    y: box.y + box.s * x + box.c * y,
    in1: 0,
    out1: 0,
    in2: inE,
    out2: outE,
  }))
}

function clip(vIn, nx, ny, offset, clipEdge) {
  const out = []
  const d0 = dot(nx, ny, vIn[0].x, vIn[0].y) - offset
  const d1 = dot(nx, ny, vIn[1].x, vIn[1].y) - offset
  if (d0 <= 0) out.push({ ...vIn[0] })
  if (d1 <= 0) out.push({ ...vIn[1] })
  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1)
    const v = {
      x: vIn[0].x + t * (vIn[1].x - vIn[0].x),
      y: vIn[0].y + t * (vIn[1].y - vIn[0].y),
    }
    if (d0 > 0) Object.assign(v, vIn[0], { x: v.x, y: v.y, in1: clipEdge, in2: 0 })
    else Object.assign(v, vIn[1], { x: v.x, y: v.y, out1: clipEdge, out2: 0 })
    out.push(v)
  }
  return out
}

/* Teste si deux boîtes se chevauchent (marge > 0 = on tolère un contact) */
function boxesOverlap(A, B, margin) {
  const dx = B.x - A.x
  const dy = B.y - A.y
  // C = RotA^T * RotB
  const c11 = A.c * B.c + A.s * B.s
  const c12 = -A.c * B.s + A.s * B.c
  const c21 = -A.s * B.c + A.c * B.s
  const c22 = A.s * B.s + A.c * B.c
  const dAx = A.c * dx + A.s * dy
  const dAy = -A.s * dx + A.c * dy
  const dBx = B.c * dx + B.s * dy
  const dBy = -B.s * dx + B.c * dy
  const fAx = Math.abs(dAx) - A.hx - (Math.abs(c11) * B.hx + Math.abs(c12) * B.hy)
  const fAy = Math.abs(dAy) - A.hy - (Math.abs(c21) * B.hx + Math.abs(c22) * B.hy)
  const fBx = Math.abs(dBx) - (Math.abs(c11) * A.hx + Math.abs(c21) * A.hy) - B.hx
  const fBy = Math.abs(dBy) - (Math.abs(c12) * A.hx + Math.abs(c22) * A.hy) - B.hy
  return fAx < -margin && fAy < -margin && fBx < -margin && fBy < -margin
}

function collideBoxes(A, B, key, out) {
  const hA = { x: A.hx, y: A.hy }
  const hB = { x: B.hx, y: B.hy }
  const dx = B.x - A.x
  const dy = B.y - A.y
  const dAx = A.c * dx + A.s * dy
  const dAy = -A.s * dx + A.c * dy
  const dBx = B.c * dx + B.s * dy
  const dBy = -B.s * dx + B.c * dy
  const c11 = A.c * B.c + A.s * B.s
  const c12 = -A.c * B.s + A.s * B.c
  const c21 = -A.s * B.c + A.c * B.s
  const c22 = A.s * B.s + A.c * B.c
  const a11 = Math.abs(c11)
  const a12 = Math.abs(c12)
  const a21 = Math.abs(c21)
  const a22 = Math.abs(c22)

  const faceAx = Math.abs(dAx) - hA.x - (a11 * hB.x + a12 * hB.y)
  const faceAy = Math.abs(dAy) - hA.y - (a21 * hB.x + a22 * hB.y)
  if (faceAx > 0 || faceAy > 0) return
  const faceBx = Math.abs(dBx) - (a11 * hA.x + a21 * hA.y) - hB.x
  const faceBy = Math.abs(dBy) - (a12 * hA.x + a22 * hA.y) - hB.y
  if (faceBx > 0 || faceBy > 0) return

  // Colonnes des rotations
  const A1 = [A.c, A.s]
  const A2 = [-A.s, A.c]
  const B1 = [B.c, B.s]
  const B2 = [-B.s, B.c]

  let axis = 0
  let separation = faceAx
  let n = dAx > 0 ? A1 : [-A1[0], -A1[1]]
  const relTol = 0.95
  const absTol = 0.01
  if (faceAy > relTol * separation + absTol * hA.y) {
    axis = 1
    separation = faceAy
    n = dAy > 0 ? A2 : [-A2[0], -A2[1]]
  }
  if (faceBx > relTol * separation + absTol * hB.x) {
    axis = 2
    separation = faceBx
    n = dBx > 0 ? B1 : [-B1[0], -B1[1]]
  }
  if (faceBy > relTol * separation + absTol * hB.y) {
    axis = 3
    separation = faceBy
    n = dBy > 0 ? B2 : [-B2[0], -B2[1]]
  }

  let front
  let side
  let negSide
  let posSide
  let negEdge
  let posEdge
  let fn
  let sn
  let inc
  if (axis === 0) {
    fn = n
    front = dot(A.x, A.y, fn[0], fn[1]) + hA.x
    sn = A2
    side = dot(A.x, A.y, sn[0], sn[1])
    negSide = -side + hA.y
    posSide = side + hA.y
    negEdge = 3
    posEdge = 1
    inc = incidentEdge(hB, B, fn[0], fn[1])
  } else if (axis === 1) {
    fn = n
    front = dot(A.x, A.y, fn[0], fn[1]) + hA.y
    sn = A1
    side = dot(A.x, A.y, sn[0], sn[1])
    negSide = -side + hA.x
    posSide = side + hA.x
    negEdge = 2
    posEdge = 4
    inc = incidentEdge(hB, B, fn[0], fn[1])
  } else if (axis === 2) {
    fn = [-n[0], -n[1]]
    front = dot(B.x, B.y, fn[0], fn[1]) + hB.x
    sn = B2
    side = dot(B.x, B.y, sn[0], sn[1])
    negSide = -side + hB.y
    posSide = side + hB.y
    negEdge = 3
    posEdge = 1
    inc = incidentEdge(hA, A, fn[0], fn[1])
  } else {
    fn = [-n[0], -n[1]]
    front = dot(B.x, B.y, fn[0], fn[1]) + hB.y
    sn = B1
    side = dot(B.x, B.y, sn[0], sn[1])
    negSide = -side + hB.x
    posSide = side + hB.x
    negEdge = 2
    posEdge = 4
    inc = incidentEdge(hA, A, fn[0], fn[1])
  }

  let cp = clip(inc, -sn[0], -sn[1], negSide, negEdge)
  if (cp.length < 2) return
  cp = clip(cp, sn[0], sn[1], posSide, posEdge)
  if (cp.length < 2) return

  for (const v of cp) {
    const sep = dot(fn[0], fn[1], v.x, v.y) - front
    if (sep <= 0) {
      let f = [v.in1, v.out1, v.in2, v.out2]
      if (axis >= 2) f = [v.in2, v.out2, v.in1, v.out1]
      out.push({
        x: v.x - sep * fn[0],
        y: v.y - sep * fn[1],
        nx: n[0],
        ny: n[1],
        sep,
        key: `${key}:${f.join('')}`,
        Pn: 0,
        Pt: 0,
      })
    }
  }
}

/* ---------- Monde ---------- */

export function createWorld({ gravity = 22 } = {}) {
  return { bodies: [], arbiters: new Map(), gravity }
}

export function addBody(world, body) {
  world.bodies.push(body)
}

export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body)
  for (const key of world.arbiters.keys()) {
    const [a, b] = key.split('-').map(Number)
    if (a === body.id || b === body.id) world.arbiters.delete(key)
  }
}

/* La pièce (pas encore dans le monde) touche-t-elle quelque chose ? */
export function overlapsWorld(world, body, margin = 0.02) {
  for (const other of world.bodies) {
    if (!aabbOverlap(body.aabb, other.aabb)) continue
    for (const pa of body.parts) {
      const A = worldBox(body, pa)
      for (const pb of other.parts) {
        if (boxesOverlap(A, worldBox(other, pb), margin)) return true
      }
    }
  }
  return false
}

function contactsBetween(a, b) {
  const out = []
  for (let i = 0; i < a.parts.length; i += 1) {
    const A = worldBox(a, a.parts[i])
    for (let j = 0; j < b.parts.length; j += 1) {
      collideBoxes(A, worldBox(b, b.parts[j]), `${i}.${j}`, out)
    }
  }
  return out
}

export function step(world, dt) {
  const invDt = dt > 0 ? 1 / dt : 0
  const bodies = world.bodies
  const seen = new Set()

  // 1. Contacts (en gardant les impulsions de l'image précédente)
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      let a = bodies[i]
      let b = bodies[j]
      if (a.invMass === 0 && b.invMass === 0) continue
      if (!aabbOverlap(a.aabb, b.aabb, 0.05)) continue
      if (a.id > b.id) [a, b] = [b, a]
      const key = `${a.id}-${b.id}`
      const contacts = contactsBetween(a, b)
      if (!contacts.length) {
        world.arbiters.delete(key)
        continue
      }
      seen.add(key)
      const old = world.arbiters.get(key)
      if (old) {
        for (const c of contacts) {
          const prev = old.contacts.find((o) => o.key === c.key)
          if (prev) {
            c.Pn = prev.Pn
            c.Pt = prev.Pt
          }
        }
      }
      world.arbiters.set(key, { a, b, contacts, friction: Math.sqrt(a.friction * b.friction) })
    }
  }
  for (const key of world.arbiters.keys()) if (!seen.has(key)) world.arbiters.delete(key)

  // 2. Gravité
  for (const b of bodies) {
    if (b.invMass === 0) continue
    b.vy += world.gravity * dt
    // Léger amortissement : évite les tremblements infinis
    b.vx *= 0.999
    b.vy *= 0.999
    b.w *= 0.995
  }

  // 3. Pré-calcul des contacts + warm starting
  for (const arb of world.arbiters.values()) {
    const { a, b } = arb
    for (const c of arb.contacts) {
      c.r1x = c.x - a.x
      c.r1y = c.y - a.y
      c.r2x = c.x - b.x
      c.r2y = c.y - b.y
      const rn1 = dot(c.r1x, c.r1y, c.nx, c.ny)
      const rn2 = dot(c.r2x, c.r2y, c.nx, c.ny)
      const kN =
        a.invMass + b.invMass +
        a.invI * (dot(c.r1x, c.r1y, c.r1x, c.r1y) - rn1 * rn1) +
        b.invI * (dot(c.r2x, c.r2y, c.r2x, c.r2y) - rn2 * rn2)
      c.massN = 1 / kN
      const tx = c.ny
      const ty = -c.nx
      const rt1 = dot(c.r1x, c.r1y, tx, ty)
      const rt2 = dot(c.r2x, c.r2y, tx, ty)
      const kT =
        a.invMass + b.invMass +
        a.invI * (dot(c.r1x, c.r1y, c.r1x, c.r1y) - rt1 * rt1) +
        b.invI * (dot(c.r2x, c.r2y, c.r2x, c.r2y) - rt2 * rt2)
      c.massT = 1 / kT
      c.bias = -BIAS_FACTOR * invDt * Math.min(0, c.sep + ALLOWED_PENETRATION)
      const Px = c.Pn * c.nx + c.Pt * tx
      const Py = c.Pn * c.ny + c.Pt * ty
      a.vx -= a.invMass * Px
      a.vy -= a.invMass * Py
      a.w -= a.invI * (c.r1x * Py - c.r1y * Px)
      b.vx += b.invMass * Px
      b.vy += b.invMass * Py
      b.w += b.invI * (c.r2x * Py - c.r2y * Px)
    }
  }

  // 4. Impulsions
  for (let it = 0; it < ITERATIONS; it += 1) {
    for (const arb of world.arbiters.values()) {
      const { a, b } = arb
      for (const c of arb.contacts) {
        let dvx = b.vx - b.w * c.r2y - a.vx + a.w * c.r1y
        let dvy = b.vy + b.w * c.r2x - a.vy - a.w * c.r1x
        const vn = dot(dvx, dvy, c.nx, c.ny)
        let dPn = c.massN * (-vn + c.bias)
        const Pn0 = c.Pn
        c.Pn = Math.max(Pn0 + dPn, 0)
        dPn = c.Pn - Pn0
        let Px = dPn * c.nx
        let Py = dPn * c.ny
        a.vx -= a.invMass * Px
        a.vy -= a.invMass * Py
        a.w -= a.invI * (c.r1x * Py - c.r1y * Px)
        b.vx += b.invMass * Px
        b.vy += b.invMass * Py
        b.w += b.invI * (c.r2x * Py - c.r2y * Px)

        dvx = b.vx - b.w * c.r2y - a.vx + a.w * c.r1y
        dvy = b.vy + b.w * c.r2x - a.vy - a.w * c.r1x
        const tx = c.ny
        const ty = -c.nx
        const vt = dot(dvx, dvy, tx, ty)
        let dPt = c.massT * -vt
        const maxPt = arb.friction * c.Pn
        const Pt0 = c.Pt
        c.Pt = Math.max(-maxPt, Math.min(Pt0 + dPt, maxPt))
        dPt = c.Pt - Pt0
        Px = dPt * tx
        Py = dPt * ty
        a.vx -= a.invMass * Px
        a.vy -= a.invMass * Py
        a.w -= a.invI * (c.r1x * Py - c.r1y * Px)
        b.vx += b.invMass * Px
        b.vy += b.invMass * Py
        b.w += b.invI * (c.r2x * Py - c.r2y * Px)
      }
    }
  }

  // 5. Déplacement
  for (const b of bodies) {
    if (b.invMass === 0) continue
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.angle += b.w * dt
    b.cos = Math.cos(b.angle)
    b.sin = Math.sin(b.angle)
    updateAabb(b)
  }
}

/* Point le plus haut (y le plus petit) d'un corps */
export function topOf(body) {
  return body.aabb.minY
}

export { worldBox }
