import * as THREE from 'three'
import { V } from './geo'
import { capsule, clamp, ell, smin } from './math'
import { FACES, NOSES } from '../catalog'

/* =========================================
   TÊTE — un volume sculpté par fusion douce de formes simples
   (crâne, joues, mâchoire, menton, nez). Toutes les autres pièces
   (cheveux, barbe, lunettes…) se posent dessus en interrogeant ce volume :
   elles suivent donc n'importe quelle forme de visage.
   Repère : +Z devant, +Y en haut, rayon de la tête ≈ 1.
   ========================================= */

export const SKULL = { x: 0, y: 0.2, z: -0.1 }
const CYL_Z = 0.2 // axe de la projection cylindrique (peinture du visage)
export const AZ_MAX = 130 // degrés couverts de chaque côté par la peinture
export const Y_MAX = 1.3

export function makeHead(c) {
  const f = FACES[c.face] || FACES.oval
  const n = NOSES[c.nose] || NOSES.round
  const s = c.shape
  const W = f.w * (1 + s.width * 0.12)
  const jaw = f.jaw * (1 + s.jaw * 0.22)
  const cheek = f.cheek + s.cheeks * 0.07
  const chinY = -0.8 - f.len - s.chin * 0.09
  const chinR = f.chin * (1 + s.chin * 0.1)
  const ns = 1 + s.noseSize * 0.3
  const nw = 1 + s.noseWidth * 0.35
  const eyeX = 0.335 * (0.4 + 0.6 * W) + s.eyeGap * 0.05
  const eyeY = 0.03 + s.eyeY * 0.07
  const mouthY = -0.53 - f.len * 0.4 + s.mouthY * 0.05
  const noseY = -0.2 + s.noseY * 0.05

  // Sans le nez : sert aux objets qui ne doivent pas suivre le nez (moustache, masque…)
  const base = (x0, y, z) => {
    const x = Math.abs(x0)
    let d = ell(x, y, z, 0, SKULL.y + f.top * 0.5, SKULL.z, 0.82 * W, 0.86 + f.top, 0.88)
    d = smin(d, ell(x, y, z, 0, -0.26, 0.12, 0.695 * W * f.mid, 0.62, 0.72), 0.22)
    d = smin(d, ell(x, y, z, 0, -0.52 - f.len * 0.6, 0.12, 0.535 * jaw, 0.36 + f.len * 0.3, 0.6), 0.2)
    d = smin(d, ell(x, y, z, 0, chinY + chinR * 0.55, 0.42, chinR * 1.25, chinR * 0.95, chinR), 0.26)
    d = smin(d, ell(x, y, z, 0.34 * W, -0.25, 0.5, 0.26 + cheek, 0.25 + cheek, 0.27 + cheek), 0.2)
    // Arcade et paupières
    d = smin(d, ell(x, y, z, eyeX, eyeY + 0.02, 0.6, 0.25, 0.2, 0.2), 0.09)
    d = smin(d, ell(x, y, z, 0, mouthY, 0.62, 0.32, 0.2, 0.2), 0.12)
    return d
  }
  const nose = (x0, y, z) => {
    const x = Math.abs(x0)
    const tz = 0.86 + n.z * ns
    const ty = noseY + n.y
    let d = capsule(x, y, z, [0, eyeY + 0.02, 0.76], [0, ty + 0.06, tz - 0.06], n.bridge * ns)
    if (n.hump) d = smin(d, ell(x, y, z, 0, noseY + 0.13, 0.86, n.hump * 0.8, 0.1, n.hump), 0.06)
    d = smin(d, ell(x, y, z, 0, ty, tz, n.tip * ns * nw, n.tip * ns * n.flat, n.tip * ns), 0.07)
    d = smin(d, ell(x, y, z, n.ala * ns * nw, ty - 0.03, tz - 0.1, n.wing * ns * nw, n.wing * 0.88 * ns, n.wing * 1.15 * ns), 0.05)
    // Narines (petits creux dessous)
    const h = ell(x, y, z, n.ala * 0.62 * ns * nw, ty - n.tip * ns * n.flat * 0.98, tz - 0.05, 0.035 * nw, 0.035, 0.045)
    return -smin(-d, h, 0.035)
  }
  const sdf = (x, y, z) => {
    const d = base(x, y, z)
    if (z < 0.4 || Math.abs(x) > 0.6 || y > 0.5 || y < -0.7) return d
    return smin(d, nose(x, y, z), 0.09)
  }

  const normalOf = (fn, x, y, z, out = new THREE.Vector3()) => {
    const e = 0.004
    const d = fn(x, y, z)
    return out.set(fn(x + e, y, z) - d, fn(x, y + e, z) - d, fn(x, y, z + e) - d).normalize()
  }

  // Point de la surface en face de (x, y), vu de devant
  const surfaceZ = (x, y, fn = sdf) => {
    let z = 1.6
    for (let i = 0; i < 60; i++) {
      const d = fn(x, y, z)
      if (d < 0.0008) return z
      z -= Math.max(d * 0.85, 0.002)
      if (z < -0.2) return z
    }
    return z
  }
  const front = (x, y, off = 0, fn = sdf) => {
    const p = V(x, y, surfaceZ(x, y, fn))
    return off ? p.addScaledVector(normalOf(fn, p.x, p.y, p.z), off) : p
  }

  // Rayon de la surface dans une direction depuis le centre
  const cast = (ox, oy, oz, dx, dy, dz, fn = sdf) => {
    let t = 1.9
    for (let i = 0; i < 50; i++) {
      const d = fn(ox + dx * t, oy + dy * t, oz + dz * t)
      if (d < 0.0008) break
      t -= Math.max(d * 0.85, 0.0015)
      if (t < 0.05) break
    }
    return t
  }
  // Point du crâne à un azimut (0 = devant, 90 = oreille gauche du dessin) et une hauteur d'angle
  const scalp = (az, el, off = 0) => {
    const ce = Math.cos(el)
    const d = V(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce)
    const t = cast(SKULL.x, SKULL.y, SKULL.z, d.x, d.y, d.z, base)
    return V(SKULL.x, SKULL.y, SKULL.z).addScaledVector(d, t + off)
  }

  // Coordonnées (0..1) d'un point dans la peinture du visage
  const uvOf = (x, y, z) => [
    clamp(0.5 + (Math.atan2(x, z + CYL_Z) * 180) / Math.PI / (2 * AZ_MAX)),
    clamp(0.5 + y / (2 * Y_MAX)),
  ]

  /* ---------- Maillage : rayons serrés vers l'avant (détail du visage) ---------- */
  const rings = 150
  const segs = 176
  const verts = (rings + 1) * (segs + 1)
  const pos = new Float32Array(verts * 3)
  const nor = new Float32Array(verts * 3)
  const uv = new Float32Array(verts * 2)
  const ao = new Float32Array(verts)
  const O = [0, -0.05, 0]
  const v = new THREE.Vector3()
  let k = 0
  for (let j = 0; j <= rings; j++) {
    const t = j / rings
    const pol = Math.PI * (0.42 * t + 0.58 * t * t * t)
    for (let i = 0; i <= segs; i++, k++) {
      const a = (i / segs) * Math.PI * 2
      const dx = Math.sin(pol) * Math.cos(a)
      const dy = Math.sin(pol) * Math.sin(a)
      const dz = Math.cos(pol)
      const r = cast(O[0], O[1], O[2], dx, dy, dz)
      const x = O[0] + dx * r
      const y = O[1] + dy * r
      const z = O[2] + dz * r
      pos.set([x, y, z], k * 3)
      normalOf(sdf, x, y, z, v)
      nor.set([v.x, v.y, v.z], k * 3)
      uv.set(uvOf(x, y, z), k * 2)
      // Creux un peu plus sombres (sous le nez, autour des yeux)
      let occ = 0
      for (let q = 1; q <= 3; q++) {
        const h = q * 0.06
        occ += Math.max(0, h - sdf(x + v.x * h, y + v.y * h, z + v.z * h)) / h / q
      }
      ao[k] = clamp(1 - occ * 0.75)
    }
  }
  const index = []
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * (segs + 1) + i
      const b = a + 1
      const d = a + segs + 1
      index.push(a, d, b, b, d, d + 1)
    }
  }

  const geometry = () => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1))
    g.setIndex(index)
    return g
  }

  // Couche posée sur la tête (barbe, cagoule, cheveux ras…).
  // height(uv, point, normal) => épaisseur (≤ 0 : rien) ; push : déplacement en plus
  const layer = (height, push) => {
    const P = new Float32Array(verts * 3)
    const H = new Float32Array(verts)
    const col = new Float32Array(verts * 3).fill(1)
    const p = V()
    const nn = V()
    for (let i = 0; i < verts; i++) {
      p.fromArray(pos, i * 3)
      nn.fromArray(nor, i * 3)
      const h = height(uv[i * 2], uv[i * 2 + 1], p, nn)
      H[i] = h
      p.addScaledVector(nn, Math.max(h, -0.03))
      if (h > 0 && push) push(p, h, nn, i)
      p.toArray(P, i * 3)
    }
    const idx = []
    for (let i = 0; i < index.length; i += 3) {
      if (H[index[i]] > 0 || H[index[i + 1]] > 0 || H[index[i + 2]] > 0) idx.push(index[i], index[i + 1], index[i + 2])
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(P, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    // Couture du maillage (premier et dernier point de chaque anneau)
    const N = g.attributes.normal
    for (let j = 0; j <= rings; j++) {
      const a = j * (segs + 1)
      const b = a + segs
      v.fromBufferAttribute(N, a).add(nn.fromBufferAttribute(N, b)).normalize()
      N.setXYZ(a, v.x, v.y, v.z)
      N.setXYZ(b, v.x, v.y, v.z)
    }
    return { geometry: g, heights: H, positions: P }
  }

  return {
    sdf, base, normalOf, surfaceZ, front, cast, scalp, uvOf, geometry, layer,
    pos, nor, uv, verts,
    W, eyeX, eyeY, mouthY, noseY, chinY: chinY - chinR * 0.4,
    noseTip: V(0, noseY + n.y, 0.86 + n.z * ns + n.tip * ns),
    noseHalf: (n.ala + n.wing) * ns * nw,
    noseBottom: noseY + n.y - n.tip * ns * n.flat,
    earX: 0.82 * W,
    skull: { rx: 0.82 * W, ry: 0.86 + f.top, rz: 0.88, y: SKULL.y + f.top * 0.5 },
  }
}
