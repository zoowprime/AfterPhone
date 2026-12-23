/* Outils de calcul du moteur Memoji (aucune dépendance) */

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const DEG = Math.PI / 180

// Hasard toujours identique pour une même graine (le Memoji ne « bouge » pas d'un dessin à l'autre)
export function rng(seed = 1) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Fusion douce de deux volumes
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
export const smax = (a, b, k) => -smin(-a, -b, k)

// Distance (approchée) à une ellipsoïde
export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx
  const py = y - cy
  const pz = z - cz
  const k0 = Math.hypot(px / rx, py / ry, pz / rz)
  const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz))
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}

export function capsule(x, y, z, a, b, r) {
  const bx = b[0] - a[0]
  const by = b[1] - a[1]
  const bz = b[2] - a[2]
  const px = x - a[0]
  const py = y - a[1]
  const pz = z - a[2]
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - r
}

// Bruit doux 3D
const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise(x, y, z) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const iz = Math.floor(z)
  const f = (t) => t * t * (3 - 2 * t)
  const u = f(x - ix)
  const v = f(y - iy)
  const w = f(z - iz)
  const g = (a, b, c) => hash(ix + a, iy + b, iz + c)
  return lerp(
    lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v),
    lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v),
    w,
  )
}

// Courbe passant par des points [[x, y], …] triés par x
export function curve(points, x) {
  if (x <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    if (x <= points[i][0]) {
      const [x0, y0] = points[i - 1]
      const [x1, y1] = points[i]
      return lerp(y0, y1, smooth(0, 1, (x - x0) / (x1 - x0)))
    }
  }
  return points[points.length - 1][1]
}

/* ---------- Couleurs ---------- */

export const rgb = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const hex = ([r, g, b]) =>
  `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`
export const mix = (a, b, t) => {
  const A = rgb(a)
  const B = rgb(b)
  return hex(A.map((v, i) => lerp(v, B[i], t)))
}
export const dark = (c, t) => mix(c, '#000000', t)
export const light = (c, t) => mix(c, '#ffffff', t)
export const alpha = (c, a) => `rgba(${rgb(c).join(',')},${a})`
export const luma = (c) => {
  const [r, g, b] = rgb(c)
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255
}
