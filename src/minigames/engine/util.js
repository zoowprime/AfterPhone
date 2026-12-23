import * as THREE from 'three'

/* Petits outils communs aux scènes 3D des mini-jeux */

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (t) => {
  const k = clamp(t)
  return k * k * (3 - 2 * k)
}
export const outBack = (t) => {
  const k = clamp(t) - 1
  return 1 + 2.4 * k * k * k + 1.4 * k * k
}
// Rapprochement régulier, indépendant du nombre d'images par seconde
export const damp = (a, b, speed, dt) => a + (b - a) * (1 - Math.exp(-speed * dt))
export const dampV = (v, target, speed, dt) => v.lerp(target, 1 - Math.exp(-speed * dt))

// Hasard reproductible
export function rng(seed = 1) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Bruit lisse 3D (relief des matières organiques)
const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x)
  const Y = Math.floor(y)
  const Z = Math.floor(z)
  const s = (t) => t * t * (3 - 2 * t)
  const u = s(x - X)
  const v = s(y - Y)
  const w = s(z - Z)
  const l = (a, b, t) => a + (b - a) * t
  return l(
    l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
    l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v),
    w,
  )
}
export const fbm = (x, y, z, oct = 4) => {
  let a = 0.5
  let s = 0
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, y, z)
    x *= 2.03
    y *= 2.03
    z *= 2.03
    a *= 0.5
  }
  return s
}
