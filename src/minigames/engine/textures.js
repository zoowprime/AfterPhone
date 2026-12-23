import * as THREE from 'three'
import { clamp, rng } from './util'

/* =========================================
   MATIÈRES CALCULÉES (aucune image à télécharger)
   Chaque recette décrit relief, couleur et brillance d'un carreau qui se
   répète ; on en tire la couleur, la carte de relief et la rugosité.
   ========================================= */

const cache = new Map()
export const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}

// Bruit qui se répète sans couture : p = nombre de cellules
function tileNoise(seed) {
  const r = rng(seed)
  const T = new Float32Array(65536).map(() => r())
  return (x, y, px, py) => {
    const X = Math.floor(x)
    const Y = Math.floor(y)
    let u = x - X
    let v = y - Y
    u = u * u * (3 - 2 * u)
    v = v * v * (3 - 2 * v)
    const x0 = ((X % px) + px) % px
    const x1 = (x0 + 1) % px
    const y0 = (((Y % py) + py) % py) * 256
    const y1 = ((y0 / 256 + 1) % py) * 256
    const a = T[x0 + y0]
    const b = T[x1 + y0]
    const c = T[x0 + y1]
    const d = T[x1 + y1]
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

function bake(size, strength, fn) {
  const n = size * size
  const h = new Float32Array(n)
  const col = new Uint8ClampedArray(n * 4)
  const rgh = new Uint8ClampedArray(n * 4)
  const nrm = new Uint8ClampedArray(n * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const o = fn(x / size, y / size)
      h[i] = o.h
      const c = o.c || [255, 255, 255]
      col.set([c[0], c[1], c[2], 255], i * 4)
      const r = clamp(o.r ?? 0.6) * 255
      rgh.set([r, r, r, 255], i * 4)
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const dx = (h[y * size + ((x + 1) % size)] - h[y * size + ((x + size - 1) % size)]) * strength
      const dy = (h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x]) * strength
      const l = 1 / Math.hypot(dx, dy, 1)
      nrm.set([(-dx * l * 0.5 + 0.5) * 255, (dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], i * 4)
    }
  }
  const tex = (data, srgb) => {
    const el = document.createElement('canvas')
    el.width = el.height = size
    el.getContext('2d').putImageData(new ImageData(data, size, size), 0, 0)
    const t = new THREE.CanvasTexture(el)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  return { map: tex(col, true), normalMap: tex(nrm, false), roughnessMap: tex(rgh, false) }
}

const RECIPES = {
  // Bois : fibres étirées et cernes
  wood: (base, dark) => {
    const N = tileNoise(11)
    const A = rgb(base)
    const B = rgb(dark)
    return bake(512, 5, (u, v) => {
      const warp = N(u * 3, v * 5, 3, 5) * 0.9 + N(u * 8, v * 9, 8, 9) * 0.25
      const rings = 0.5 + 0.5 * Math.sin((v * 7 + warp) * Math.PI * 2)
      const fibre = N(u * 7, v * 180, 7, 180)
      const fine = N(u * 24, v * 250, 24, 250)
      const pore = fine > 0.8 ? (fine - 0.8) * 3 : 0
      const k = clamp(rings * 0.38 + fibre * 0.34 + N(u * 4, v * 6, 4, 6) * 0.3 + pore * 0.25)
      return { h: fibre * 0.5 - pore + rings * 0.15, c: mix(A, B, k), r: 0.5 + fibre * 0.2 + pore * 0.3 }
    })
  },
  // Métal brossé, avec de fines rayures
  brushed: () => {
    const N = tileNoise(21)
    return bake(512, 1.1, (u, v) => {
      const l = N(u * 5, v * 256, 5, 256) * 0.6 + N(u * 30, v * 220, 30, 220) * 0.4
      const smear = N(u * 6, v * 6, 6, 6)
      const g = 226 + l * 24 - smear * 12
      return { h: l, c: [g, g, g], r: 0.45 + l * 0.35 + smear * 0.25 }
    })
  },
  // Métal bronzé usé
  gunmetal: () => {
    const N = tileNoise(31)
    return bake(512, 1.4, (u, v) => {
      const g = N(u * 200, v * 200, 200, 200)
      const w = N(u * 5, v * 5, 5, 5) * 0.6 + N(u * 17, v * 17, 17, 17) * 0.4
      const c = 208 + g * 30 + w * 16
      return { h: g * 0.7, c: [c, c, c], r: 0.55 + g * 0.2 + w * 0.3 }
    })
  },
  // Plastique grainé
  grain: () => {
    const N = tileNoise(41)
    return bake(512, 3.2, (u, v) => {
      const g = N(u * 150, v * 150, 150, 150) * 0.7 + N(u * 230, v * 230, 230, 230) * 0.3
      const c = 225 + g * 30
      return { h: g, c: [c, c, c], r: 0.8 + g * 0.2 }
    })
  },
  // Pierre, granit
  stone: (base, dark) => {
    const N = tileNoise(51)
    const A = rgb(base)
    const B = rgb(dark)
    return bake(512, 4, (u, v) => {
      const g = N(u * 90, v * 90, 90, 90)
      const m = N(u * 22, v * 22, 22, 22) * 0.6 + N(u * 6, v * 6, 6, 6) * 0.4
      const pit = g > 0.78 ? g - 0.78 : 0
      return { h: g * 0.5 + m * 0.7 - pit * 3, c: mix(A, B, clamp(m * 0.7 + g * 0.35)), r: 0.75 + g * 0.2 }
    })
  },
  // Peau : pores et fins plis croisés
  skin: () => {
    const N = tileNoise(61)
    const cells = tileNoise(62)
    return bake(512, 2.4, (u, v) => {
      const a = Math.abs(N(u * 60 + N(u * 20, v * 20, 20, 20) * 2, v * 60, 60, 60) - 0.5) * 2
      const b = Math.abs(cells(u * 44, v * 74 + a, 44, 74) - 0.5) * 2
      const pore = N(u * 120, v * 120, 120, 120) > 0.84 ? 1 : 0
      const blot = N(u * 7, v * 7, 7, 7) * 0.6 + N(u * 19, v * 19, 19, 19) * 0.4
      return { h: Math.min(a, b) * 0.8 - pore * 0.35, c: mix([255, 236, 226], [240, 196, 180], blot * 0.9 + pore * 0.25), r: 0.6 + a * 0.2 }
    })
  },
  // Terre, compost
  soil: (base, dark) => {
    const N = tileNoise(71)
    const A = rgb(base)
    const B = rgb(dark)
    return bake(512, 7, (u, v) => {
      const c1 = N(u * 34, v * 34, 34, 34)
      const c2 = N(u * 90, v * 90, 90, 90)
      const c3 = N(u * 9, v * 9, 9, 9)
      const h = c1 * 0.6 + c2 * 0.35 + c3 * 0.3
      return { h, c: mix(B, A, clamp(h * 1.25 - 0.25)), r: 0.9 + c2 * 0.1 }
    })
  },
  // Toile : jute (grosse trame) ou champ opératoire (trame fine)
  weave: (base, dark, count = 64) => {
    const N = tileNoise(81)
    const A = rgb(base)
    const B = rgb(dark)
    return bake(512, 5, (u, v) => {
      const wu = u * count + N(u * 16, v * 16, 16, 16) * 0.5
      const wv = v * count + N(u * 16, v * 16 + 3, 16, 16) * 0.5
      const over = (Math.floor(wu) + Math.floor(wv)) % 2 === 0
      const a = Math.sin((wu % 1) * Math.PI)
      const b = Math.sin((wv % 1) * Math.PI)
      const h = over ? a * (0.6 + 0.4 * b) : b * (0.6 + 0.4 * a)
      const thread = N(over ? wu * 1 : u * 200, over ? v * 200 : wv * 1, 200, 200)
      return { h: h * 0.8 + thread * 0.2, c: mix(B, A, clamp(h * 0.75 + thread * 0.35)), r: 0.9 }
    })
  },
  // Cuir
  leather: (base, dark) => {
    const N = tileNoise(91)
    const A = rgb(base)
    const B = rgb(dark)
    return bake(512, 4, (u, v) => {
      const a = Math.abs(N(u * 40, v * 40, 40, 40) - N(u * 40 + 9, v * 40 + 4, 40, 40))
      const w = N(u * 6, v * 6, 6, 6)
      const h = Math.sqrt(a)
      return { h, c: mix(B, A, clamp(h * 0.8 + w * 0.5 - 0.1)), r: 0.75 - h * 0.15 }
    })
  },
  // Pelage court ou chaume : poils couchés
  hair: (base, dark) => {
    const N = tileNoise(101)
    const A = rgb(base)
    const B = rgb(dark)
    return bake(512, 3.5, (u, v) => {
      const bend = N(u * 6, v * 6, 6, 6) * 6
      const s = N(u * 170 + bend, v * 14, 170, 14) * 0.7 + N(u * 90 + bend, v * 22, 90, 22) * 0.3
      return { h: s, c: mix(B, A, clamp(s * 1.3 - 0.15)), r: 0.85 }
    })
  },
  // Croûte de pain
  crust: () => {
    const N = tileNoise(111)
    return bake(512, 5, (u, v) => {
      const a = N(u * 26, v * 26, 26, 26)
      const b = N(u * 80, v * 80, 80, 80)
      const crack = Math.abs(N(u * 12, v * 12, 12, 12) - 0.5) < 0.025 ? 1 : 0
      const c = 200 + a * 34 + b * 20 - crack * 40
      return { h: a * 0.5 + b * 0.4 - crack * 0.8, c: [c, c, c], r: 0.7 + b * 0.25 }
    })
  },
  // Viande persillée
  meat: (base, fat) => {
    const N = tileNoise(121)
    const A = rgb(base)
    const F = rgb(fat)
    return bake(512, 2.5, (u, v) => {
      const w = N(u * 7, v * 7, 7, 7) * 1.4
      const vein = Math.abs(N(u * 9 + w, v * 13 + w, 9, 13) - 0.5)
      const v2 = Math.abs(N(u * 22 + w, v * 26, 22, 26) - 0.5)
      const f = clamp(1 - vein * 26) * 0.9 + clamp(1 - v2 * 22) * 0.45
      const fibre = N(u * 26, v * 150, 26, 150)
      return { h: fibre * 0.5 + f * 0.5, c: mix(mix(A, [A[0] * 0.62, A[1] * 0.5, A[2] * 0.5], fibre * 0.7), F, clamp(f)), r: 0.35 + fibre * 0.2 + f * 0.1 }
    })
  },
  // Murs et briques
  brick: (base, dark) => {
    const N = tileNoise(131)
    const A = rgb(base)
    const B = rgb(dark)
    const M = [150, 138, 122]
    return bake(512, 6, (u, v) => {
      const row = Math.floor(v * 8)
      const x = u * 4 + (row % 2) * 0.5
      const fx = x % 1
      const fy = (v * 8) % 1
      const edge = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy)
      const g = N(u * 70, v * 70, 70, 70)
      const inside = clamp((edge - 0.06 - g * 0.03) * 14)
      const tone = N((Math.floor(x) % 4) * 3.7, row * 2.3, 64, 64)
      return { h: inside * 0.9 + g * 0.3, c: mix(M, mix(A, B, clamp(tone * 0.8 + g * 0.4)), inside), r: 0.9 }
    })
  },
}

export function tex(name, ...args) {
  return once(`${name}|${args.join('|')}`, () => RECIPES[name](...args))
}

// Même matière avec une autre répétition (les images sont partagées)
export function repeated(set, rx, ry = rx) {
  const out = {}
  for (const k in set) {
    out[k] = set[k].clone()
    out[k].repeat.set(rx, ry)
  }
  return out
}

// Image dessinée à la main (étiquettes, cadrans, écrans)
export function drawn(w, h, draw, { srgb = true } = {}) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  const ctx = el.getContext('2d')
  draw(ctx, w, h)
  const t = new THREE.CanvasTexture(el)
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.userData = { ctx, own: true }
  return t
}
