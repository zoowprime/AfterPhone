import * as THREE from 'three'
import { Builder, V, alignY, spline } from './geo'
import { DEG, clamp, curve, dark, lerp, light, luma, noise, rng, smooth } from './math'
import { hairMaterial } from './materials'
import { fiberMesh } from './face'

/* =========================================
   CHEVEUX
   - une calotte posée sur le crâne (implantation, dégradé, volume) ;
   - des mèches qui « poussent » : elles suivent une direction, la gravité,
     et glissent sur la tête sans jamais la traverser ;
   - boucles, locks, tresses, chignons.
   Un chapeau cache tout ce qui est au-dessus de son bord (hat.covers).
   ========================================= */

// Implantation : hauteur de la racine selon l'angle autour de la tête (0 = front)
const LINES = {
  normal: [[0, 0.66], [22, 0.655], [46, 0.6], [59, 0.44], [66, 0.22], [71, -0.02], [79, -0.04], [84, 0.25], [103, 0.24], [114, -0.12], [132, -0.42], [180, -0.52]],
  high: [[0, 0.72], [22, 0.74], [40, 0.74], [58, 0.52], [66, 0.24], [71, 0], [79, -0.02], [84, 0.25], [103, 0.24], [114, -0.12], [132, -0.42], [180, -0.52]],
  receding: [[0, 0.78], [14, 0.8], [30, 0.95], [48, 0.86], [60, 0.55], [67, 0.24], [72, 0], [79, -0.02], [84, 0.25], [103, 0.24], [114, -0.12], [132, -0.42], [180, -0.52]],
  bald: [[0, 2], [50, 2], [60, 0.55], [67, 0.24], [72, 0], [79, -0.02], [84, 0.25], [103, 0.24], [114, -0.12], [132, -0.42], [180, -0.52]],
}

const azOf = (x, z) => Math.abs(Math.atan2(x, z + 0.1)) / DEG
const lineAt = (line, x, z) => curve(LINES[line], azOf(x, z))

const FLOWS = {
  back: () => V(0, 0.05, -1),
  slick: (p) => V(p.x * 0.35, 0.1, -1),
  down: (p) => V(p.x * 0.3, -1, p.z * 0.15),
  forward: (p) => V(p.x * 0.4, -0.25, 1),
  up: (p) => V(p.x, p.y * 0.9, p.z).normalize(),
  left: () => V(-1, -0.1, 0.25),
  right: () => V(1, -0.1, 0.25),
  part: (p) => V(Math.sign(p.x || 1) * 1, -0.55, -0.15),
  sidePart: (p) => V(p.x < -0.3 ? -1 : 1, -0.45, -0.1),
  crown: (p) => V(p.x, -0.45, p.z + 0.15).normalize(),
}

export function buildHair(c, head, { low, hat }) {
  const id = c.hair
  if (id === 'none') return null
  const g = new THREE.Group()
  const r = rng(41)
  const covers = hat?.covers || (() => false)
  const hatted = Boolean(hat?.covers)
  const vol = 1 + c.shape.hairVolume * 0.5
  const long = 1 + c.shape.hairLength * 0.55
  const main = new THREE.Color(c.hairColor)
  const deep = new THREE.Color(dark(c.hairColor, luma(c.hairColor) > 0.6 ? 0.12 : 0.35))
  const hi = new THREE.Color(light(c.hairColor, luma(c.hairColor) > 0.6 ? 0.25 : 0.1))
  const tips = c.hairTips ? new THREE.Color(c.hairTips) : null
  const tmp = new THREE.Color()
  // t : 0 racine → 1 pointe ; k : variation d'une mèche à l'autre
  const shade = (t, k) => {
    tmp.copy(deep).lerp(main, clamp(0.35 + t * 1.1)).lerp(k > 0.5 ? hi : deep, Math.abs(k - 0.5) * 0.7)
    if (tips) tmp.lerp(tips, smooth(0.3, 0.85, t) * (0.6 + k * 0.4))
    return [tmp.r, tmp.g, tmp.b]
  }

  const B = new Builder() // mèches lisses
  const R = new Builder() // locks, tresses

  /* ---------- Calotte ---------- */
  const cap = ({ line = 'normal', h = 0.05, side = 1, bump = 0, freq = 6, fibers = 0, len = 0.06, dir = 'down', top = 0, from = -1, stripe = 0, shape, skinny = false }) => {
    const heightAt = (p) => {
      const y0 = lineAt(line, p.x, p.z)
      const m = smooth(y0 - 0.015, y0 + 0.05, p.y)
      if (m <= 0.02 || p.y < from) return -1
      if (stripe && Math.abs(p.x) > stripe) return -1
      const k = lerp(side, 1, smooth(0.25, 0.8, p.y))
      let v = h * vol * k * Math.sqrt(m) + 0.004
      if (from > -1) v *= Math.sqrt(smooth(from, from + 0.12, p.y))
      if (bump) v *= 1 + bump * (noise(p.x * freq, p.y * freq, p.z * freq) * 2 - 1)
      if (top) v += top * vol * smooth(0.55, 1, p.y)
      if (shape) v = shape(p, v)
      if (covers(p)) v = Math.min(v, 0.03)
      return v
    }
    const { geometry, heights, positions } = head.layer((u, v, p) => heightAt(p))
    const col = geometry.attributes.color
    const p = V()
    for (let i = 0; i < head.verts; i++) {
      p.fromArray(positions, i * 3)
      const s = shade(skinny ? 0.35 : 0.3 + 0.35 * noise(p.x * 8, p.y * 8, p.z * 8), 0.5)
      col.setXYZ(i, s[0], s[1], s[2])
    }
    const mesh = new THREE.Mesh(geometry, hairMaterial({ repeat: [34, 5], rough: 0.6 }))
    mesh.castShadow = mesh.receiveShadow = true
    g.add(mesh)
    if (fibers) {
      const pool = []
      for (let i = 0; i < head.verts; i++) if (heights[i] > 0.003) pool.push(i)
      const N = geometry.attributes.normal
      const list = []
      const cols = []
      const total = low ? fibers * 0.4 : fibers
      for (let i = 0; i < total * 3 && list.length < total && pool.length; i++) {
        const a = pool[(r() * pool.length) | 0]
        const q = V().fromArray(positions, a * 3)
        if (covers(q)) continue
        const nn = V().fromBufferAttribute(N, a)
        const f = FLOWS[dir](q).addScaledVector(nn, 0.55 + r() * 0.5).add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5))
        list.push({ p: q.addScaledVector(nn, -0.012), dir: f, len: len * (0.6 + r() * 0.7), r: 0.005 + r() * 0.002 })
        cols.push(new THREE.Color().setRGB(...shade(0.4 + r() * 0.4, r())))
      }
      if (list.length) g.add(fiberMesh(list, (i) => cols[i]))
    }
    return { heightAt, positions, heights, normals: geometry.attributes.normal }
  }

  /* ---------- Une mèche qui pousse depuis le crâne ---------- */
  const grow = (root, { flow = 'down', len = 0.5, n = 14, grav = 0, lift = 0.05, liftTip, stick = 0.5, wave = 0, waveN = 2, face = 58, jitter = 0.12, phase = 0, flick = 0 }) => {
    const pts = [root.clone()]
    const p = root.clone()
    const nn = head.normalOf(head.base, p.x, p.y, p.z)
    const f = typeof flow === 'function' ? flow : FLOWS[flow]
    let d = nn.clone().multiplyScalar(0.5).add(f(p, 0)).normalize()
    const wob = V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(jitter * 2)
    const step = (len * long) / n
    for (let i = 1; i <= n; i++) {
      const s = i / n
      const want = f(p, s).add(wob)
      want.y -= grav * s * 1.6
      if (flick && s > 0.65) want.addScaledVector(V(Math.sign(p.x) * 1, 0.6, -0.2), flick * (s - 0.65) * 4)
      d.lerp(want.normalize(), 0.42).normalize()
      p.addScaledVector(d, step)
      const L = lerp(lift, liftTip ?? lift, s) * (covers(p) ? 0.3 : vol)
      const dist = head.base(p.x, p.y, p.z)
      head.normalOf(head.base, p.x, p.y, p.z, nn)
      if (dist < L) p.addScaledVector(nn, L - dist)
      else p.addScaledVector(nn, (L - dist) * stick * (1 - s * 0.6))
      // On garde le visage dégagé
      if (face && p.y < 0.6 && p.z > 0) {
        const az = azOf(p.x, p.z)
        if (az < face) {
          const k = (face - az) * DEG * 0.8
          const s0 = Math.sign(p.x || 1)
          p.x += s0 * Math.cos(az * DEG) * k
          p.z -= Math.sin(az * DEG) * k
        }
      }
      pts.push(p.clone())
    }
    if (wave) {
      const side = V(0, 1, 0)
      pts.forEach((q, i) => {
        if (!i) return
        const s = i / n
        const t = pts[i].clone().sub(pts[i - 1]).normalize()
        head.normalOf(head.base, q.x, q.y, q.z, nn)
        side.crossVectors(t, nn).normalize()
        q.addScaledVector(side, Math.sin(s * Math.PI * 2 * waveN + phase) * wave * smooth(0, 0.35, s))
        q.addScaledVector(nn, (Math.cos(s * Math.PI * 2 * waveN + phase) * 0.5 + 0.5) * wave * smooth(0.1, 0.4, s))
      })
    }
    // Sous un chapeau : on ne garde que ce qui dépasse
    if (hatted) {
      let k = pts.length - 1
      while (k >= 0 && !covers(pts[k])) k--
      if (k >= 0) pts.splice(0, Math.max(0, k - 1))
    }
    return pts.length > 3 ? pts : null
  }

  const place = (az, el) => head.scalp(az * DEG, el * DEG)

  // Mèches réparties : area [azMin, azMax, elMin, elMax] (symétrique si mirror)
  const locks = ({ n, area, mirror = true, thick = 0.06, flat = 0.5, kind = 'lock', lineCheck, ...o }) => {
    const count = Math.round(low ? n * 0.8 : n)
    for (let i = 0; i < count; i++) {
      // Répartition régulière + petit désordre
      const a = (i * 0.61803 + r() * 0.12) % 1
      const b = (i + 0.5) / count
      const sideSign = mirror ? (i % 2 ? 1 : -1) : 1
      const az = lerp(area[0], area[1], a) * sideSign
      const el = lerp(area[2], area[3], b)
      const root = place(az, el)
      if (lineCheck && root.y < lineAt(lineCheck, root.x, root.z) + 0.02) continue
      const opt = { ...o, len: o.len * (0.85 + r() * 0.3), phase: r() * 6 }
      const pts = grow(root, opt)
      if (pts) strand(pts, thick * (0.8 + r() * 0.4) * Math.sqrt(vol), flat, kind)
    }
  }

  const strand = (pts, thick, flat = 0.5, kind = 'lock') => {
    const path = spline(pts, Math.max(16, Math.round(pts.length * (kind === 'lock' ? 1.6 : 3.2))))
    const k = r()
    const start = hatted ? 0.25 : 0
    const color = (t) => shade(start + t * (1 - start), k)
    const up = (t, i) => head.normalOf(head.base, path[i].x, path[i].y, path[i].z)
    if (kind === 'lock') {
      B.sweep(path, {
        radius: (t, a) => {
          const v = thick * (0.62 + 0.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.6)) * Math.pow(1 - t * 0.985, 0.55) * (1 + 0.09 * Math.sin(a * 5 + k * 9))
          return [v, v * flat]
        },
        up, seg: 11, caps: 2, color, uOffset: k,
      })
    } else if (kind === 'loc') {
      const L = path.length
      R.sweep(path, { radius: (t, a) => thick * (1 + 0.1 * Math.sin(a * 2 + t * L * 0.9) + 0.05 * Math.sin(t * L * 1.7 + k * 5)) * (0.92 + 0.12 * t), seg: 11, caps: 4, color, uOffset: k, vScale: 1.5 })
    } else if (kind === 'twist') {
      const L = path.length
      R.sweep(path, { radius: (t, a) => thick * (0.82 + 0.28 * Math.abs(Math.cos(a - t * L * 0.55))) * (1 - 0.25 * t), seg: 14, caps: 4, color, uOffset: k })
    } else if (kind === 'braid') {
      const L = path.length
      R.sweep(path, { radius: (t, a) => { const v = thick * (0.8 + 0.3 * Math.abs(Math.sin(t * L * 0.55 + (Math.cos(a) > 0 ? 0 : Math.PI / 2)))) * (1 - 0.3 * t); return [v, v * 0.8] }, up, seg: 12, caps: 3, color, uOffset: k })
    } else if (kind === 'coil') {
      // Ressort autour du chemin
      const nT = path.length * (low ? 2 : 3)
      const base = spline(pts, nT)
      const turns = nT / 13
      const o = V()
      const w = V()
      const coil = base.map((q, i) => {
        const t = i / nT
        const tan = base[Math.min(nT, i + 1)].clone().sub(base[Math.max(0, i - 1)]).normalize()
        o.crossVectors(tan, V(0.3, 0.2, 1)).normalize()
        w.crossVectors(tan, o)
        const a = t * turns * Math.PI * 2 + k * 6
        return q.clone().addScaledVector(o, Math.cos(a) * thick).addScaledVector(w, Math.sin(a) * thick)
      })
      B.sweep(coil, { radius: (t) => thick * 0.55 * (1 - 0.35 * t), seg: 7, caps: 2, color })
    }
  }

  /* ---------- Boucles posées sur une surface ---------- */
  let coilGeo = null
  const coils = (points, size) => {
    if (!points.length) return
    if (!coilGeo) {
      const b = new Builder()
      const pts = []
      for (let i = 0; i <= 22; i++) {
        const t = i / 22
        const a = t * Math.PI * 3.6
        const q = 1 - 0.5 * t
        pts.push(V(Math.cos(a) * q, t * 0.9 - 0.2, Math.sin(a) * q))
      }
      b.sweep(pts, { radius: (t) => 0.4 * (1 - 0.35 * t), seg: 7, caps: 2 })
      coilGeo = b.build()
    }
    const mat = hairMaterial({ vertex: false, repeat: [1, 2], rough: 0.5 })
    const mesh = new THREE.InstancedMesh(coilGeo, mat, points.length)
    const m = new THREE.Matrix4()
    const q2 = new THREE.Quaternion()
    points.forEach(({ p, n: nn }, i) => {
      const s = size * (0.75 + r() * 0.5)
      const q = alignY(nn).multiply(q2.setFromEuler(new THREE.Euler((r() - 0.5) * 1.6, r() * 6.3, (r() - 0.5) * 1.6)))
      m.compose(p, q, V(s, s, s))
      mesh.setMatrixAt(i, m)
      const k = shade(0.25 + r() * 0.6, r())
      mesh.setColorAt(i, new THREE.Color().setRGB(...k))
    })
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    g.add(mesh)
  }

  // Tirage régulier de points sur une calotte
  const scatter = (layer, n, off = 0, test) => {
    const out = []
    const min = Math.sqrt(4.5 / n) * 0.62
    for (let i = 0; i < n * 14 && out.length < n; i++) {
      const a = (r() * head.verts) | 0
      if (layer.heights[a] <= 0.01) continue
      const p = V().fromArray(layer.positions, a * 3)
      if (covers(p) || (test && !test(p))) continue
      if (out.some((o) => o.p.distanceToSquared(p) < min * min)) continue
      const nn = V().fromBufferAttribute(layer.normals, a)
      out.push({ p: p.addScaledVector(nn, off), n: nn })
    }
    return out
  }

  // Boule bouclée ou lisse (chignon, afro puff, macaron)
  const ball = (center, size, kind = 'smooth') => {
    if (covers(center)) return
    if (kind === 'curly') {
      const b = new THREE.SphereGeometry(size * 0.92, 28, 20)
      const m = new THREE.Mesh(b, hairMaterial({ vertex: false, color: dark(c.hairColor, 0.3), repeat: [8, 8] }))
      m.position.copy(center)
      m.castShadow = true
      g.add(m)
      const pts = []
      const n = Math.round(130 * (size / 0.3) ** 2)
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n
        const a = i * 2.39996
        const q = Math.sqrt(1 - y * y)
        const nn = V(Math.cos(a) * q, y, Math.sin(a) * q)
        pts.push({ p: center.clone().addScaledVector(nn, size), n: nn })
      }
      coils(pts, 0.052)
      return
    }
    // Chignon : mèche enroulée
    const axis = center.clone().sub(V(0, 0.2, -0.1)).normalize()
    const q = alignY(axis)
    for (let k = 0; k < 7; k++) {
      const pts = []
      const a0 = (k / 7) * Math.PI * 2
      for (let i = 0; i <= 16; i++) {
        const t = i / 16
        const a = a0 + t * 3.4
        const lat = lerp(-1.1, 1.35, t)
        pts.push(V(Math.cos(a) * Math.cos(lat) * size, Math.sin(lat) * size * 0.8, Math.sin(a) * Math.cos(lat) * size).applyQuaternion(q).add(center))
      }
      const tone = r()
      B.sweep(pts, { radius: () => [size * 0.42, size * 0.22], up: (t, i) => pts[i].clone().sub(center).normalize(), seg: 10, caps: 3, color: (t) => shade(0.3 + t * 0.4, tone) })
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(size * 0.85, 20, 14), hairMaterial({ vertex: false, color: dark(c.hairColor, 0.3) }))
    core.position.copy(center)
    g.add(core)
  }

  // Queue : mèches libres depuis un point
  const tail = (from, { len = 1, n = 22, spread = 0.1, dir = V(0, 0.3, -1), thick = 0.075, wave = 0, kind = 'lock', grav = 1.5 }) => {
    if (covers(from)) return
    for (let i = 0; i < n; i++) {
      const a = i * 2.4
      const q = Math.sqrt((i + 0.5) / n)
      const off = V(Math.cos(a) * q, Math.sin(a) * q, 0).multiplyScalar(spread)
      const pts = [from.clone().addScaledVector(off, 0.25)]
      const d = dir.clone().add(off.clone().multiplyScalar(1.5)).normalize()
      const p = pts[0].clone()
      const L = (len * long * (0.8 + r() * 0.35)) / 12
      const ph = r() * 6
      for (let s = 1; s <= 12; s++) {
        d.y -= (grav * s) / 40
        d.normalize()
        p.addScaledVector(d, L)
        const w = p.clone().addScaledVector(off, Math.sin((s / 12) * Math.PI) * 1.3 * vol)
        if (wave) w.add(V(Math.sin(s * 0.9 + ph) * wave, 0, Math.cos(s * 0.9 + ph) * wave))
        const dist = head.base(w.x, w.y, w.z)
        if (dist < 0.05) w.addScaledVector(head.normalOf(head.base, w.x, w.y, w.z), 0.05 - dist)
        pts.push(w)
      }
      strand(pts, thick, 0.65, kind)
    }
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 10, 24), new THREE.MeshPhysicalMaterial({ color: '#1a1a1f', roughness: 0.6 }))
    tie.position.copy(from).addScaledVector(dir, 0.02)
    tie.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize())
    g.add(tie)
  }

  /* ---------- Coiffures ---------- */
  const T = [0, 180, 34, 88] // tout le dessus
  const smoothCap = (h = 0.05, line = 'normal') => cap({ line, h, side: 0.7, fibers: 900, len: 0.06, dir: 'slick' })
  const longSides = (o) => {
    locks({ n: 46, area: [4, 60, 48, 84], flow: 'part', len: 1.35, grav: 1.4, lift: 0.075, thick: 0.1, face: 64, ...o })
    locks({ n: 60, area: [55, 180, 10, 62], flow: 'down', len: 1.15, grav: 1.4, lift: 0.07, thick: 0.1, face: 66, ...o })
  }
  const STYLES = {
    buzz: () => cap({ h: 0.012, fibers: 5200, len: 0.026, dir: 'up', skinny: true }),
    fade: () => cap({ h: 0.045, side: 0.12, from: 0.3, fibers: 4200, len: 0.05, dir: 'up' }),
    waves: () => cap({ h: 0.028, side: 0.6, fibers: 0, shape: (p, v) => v + 0.012 * Math.sin(Math.hypot(p.x, (p.y - 1) * 1.1, p.z + 0.2) * 46 + noise(p.x * 4, p.y * 4, p.z * 4) * 4) }),
    short: () => { cap({ h: 0.05, side: 0.45, fibers: 2200, len: 0.06, dir: 'forward' }); locks({ n: 150, area: T, flow: 'forward', len: 0.42, lift: 0.1, thick: 0.085, face: 0, jitter: 0.35, lineCheck: 'high' }) },
    messy: () => { cap({ h: 0.09, side: 0.5, fibers: 900, len: 0.08, dir: 'up' }); locks({ n: 130, area: [0, 180, 26, 88], flow: (p) => V(p.x + (r() - 0.5) * 1.6, 0.5 + r() * 0.5, p.z + (r() - 0.3) * 1.6), len: 0.36, lift: 0.09, liftTip: 0.22, thick: 0.062, face: 0, jitter: 0.8, stick: 0.2, lineCheck: 'normal' }) },
    spiky: () => { cap({ h: 0.06, side: 0.45, fibers: 700, len: 0.06, dir: 'up' }); locks({ n: 74, area: [0, 180, 42, 90], flow: 'up', len: 0.42, lift: 0.05, stick: 0, thick: 0.085, flat: 0.85, face: 0, jitter: 0.3, lineCheck: 'normal' }) },
    quiff: () => { cap({ h: 0.05, side: 0.3, fibers: 1600, len: 0.05, dir: 'back' }); locks({ n: 90, area: [0, 60, 40, 84], flow: (p, s) => V(p.x * 0.4, s < 0.45 ? 1.1 : 0.15, s < 0.45 ? 0.35 : -1), len: 0.62, lift: 0.1, liftTip: 0.16, stick: 0.1, thick: 0.07, face: 0, lineCheck: 'normal' }); locks({ n: 40, area: [60, 180, 42, 84], flow: 'back', len: 0.4, lift: 0.07, thick: 0.06, lineCheck: 'normal' }) },
    pompadour: () => { cap({ h: 0.05, side: 0.35, fibers: 1000, len: 0.05, dir: 'slick' }); locks({ n: 110, area: [0, 55, 40, 88], flow: (p, s) => V(p.x * 0.2, s < 0.35 ? 1.5 : -0.1, s < 0.35 ? 0.75 : -1), len: 0.95, lift: 0.2, liftTip: 0.12, stick: 0.25, thick: 0.085, flat: 0.45, face: 0, jitter: 0.06, lineCheck: 'normal' }); locks({ n: 60, area: [50, 150, 8, 55], flow: 'slick', len: 0.7, lift: 0.055, thick: 0.075, flat: 0.35, lineCheck: 'normal' }) },
    slick: () => { smoothCap(0.05); locks({ n: 120, area: [0, 125, 20, 86], flow: 'slick', len: 0.95, lift: 0.07, thick: 0.07, flat: 0.38, jitter: 0.05, face: 0, lineCheck: 'normal' }) },
    side: () => { cap({ h: 0.05, side: 0.5, fibers: 900, len: 0.05, dir: 'sidePart' }); locks({ n: 100, area: [0, 75, 40, 88], flow: (p) => (p.x < -0.34 ? V(-0.8, -0.8, -0.3) : V(1, 0.1, -0.12)), len: 0.72, lift: 0.1, thick: 0.075, face: 0, jitter: 0.08, lineCheck: 'normal' }); locks({ n: 50, area: [75, 180, 15, 80], flow: 'down', len: 0.4, lift: 0.06, thick: 0.07, lineCheck: 'normal' }) },
    curtains: () => { smoothCap(0.06); locks({ n: 60, area: [0, 60, 42, 86], flow: (p, s) => V(Math.sign(p.x || 1), s < 0.3 ? 0.35 : -1, s < 0.35 ? 0.55 : -0.05), len: 0.85, grav: 0.4, lift: 0.1, liftTip: 0.07, thick: 0.09, face: 47, jitter: 0.1 }); locks({ n: 60, area: [60, 180, 12, 74], flow: 'down', len: 0.55, lift: 0.075, thick: 0.08, lineCheck: 'normal' }) },
    fringe: () => { smoothCap(0.07); locks({ n: 78, area: [0, 58, 44, 84], flow: (p) => V(p.x * 0.5, -0.75, 0.75), len: 0.64, lift: 0.085, thick: 0.085, face: 0, jitter: 0.15 }); locks({ n: 64, area: [58, 180, 10, 74], flow: 'down', len: 0.5, lift: 0.075, thick: 0.08, lineCheck: 'normal' }) },
    emo: () => { smoothCap(0.07); locks({ n: 80, area: [0, 70, 44, 88], flow: () => V(1, -0.62, 0.35), len: 0.95, lift: 0.09, thick: 0.09, face: 0, jitter: 0.12, mirror: true }); locks({ n: 80, area: [60, 180, 5, 74], flow: 'down', len: 0.75, grav: 0.8, lift: 0.075, thick: 0.08, flick: 0.6, lineCheck: 'normal' }) },
    flattop: () => {
      // Bloc aux côtés droits : on monte jusqu'au plateau sans dépasser les parois
      const plateau = 1.22 + (vol - 1) * 0.3
      cap({ h: 0.05, side: 0.25, from: 0.28, fibers: 5200, len: 0.04, dir: 'up', shape: (p, v) => {
        const k = smooth(0.46, 0.66, p.y)
        if (!k) return v
        const nn = head.normalOf(head.base, p.x, p.y, p.z)
        const room = (at, max, dir) => (Math.abs(dir) < 0.04 ? 9 : Math.max(0.03, (max - Math.abs(at)) / Math.abs(dir)))
        return lerp(v, Math.min(room(p.y, plateau, nn.y), room(p.x, 0.76 * head.W, nn.x), room(p.z, p.z > 0 ? 0.74 : 0.95, nn.z)), k)
      } })
    },
    mohawk: () => { cap({ h: 0.01, fibers: 2600, len: 0.022, dir: 'up', skinny: true }); for (let i = 0; i < 74; i++) { const el = lerp(38, 172, i / 73); const root = head.scalp(el > 90 ? Math.PI : 0, (el > 90 ? 180 - el : el) * DEG); root.x += (r() - 0.5) * 0.17; const up = root.clone().sub(V(0, 0.1, -0.1)).normalize(); const pts = grow(root, { flow: () => up.clone().add(V((r() - 0.5) * 0.25, 0.15, -0.15)), len: 0.6 * (0.85 + r() * 0.3), n: 10, stick: 0, face: 0, jitter: 0.1 }); if (pts) strand(pts, 0.08, 0.7) } },
    curlyTop: () => { cap({ h: 0.03, side: 0.2, from: 0.25, fibers: 1600, len: 0.035, dir: 'up' }); const L = cap({ h: 0.13, from: 0.55, bump: 0.3, freq: 7 }); coils(scatter(L, 210, 0.01), 0.07) },
    curly: () => { const L = cap({ h: 0.14, side: 0.75, bump: 0.35, freq: 5 }); coils(scatter(L, 380, 0.0), 0.08) },
    afro: () => { const L = cap({ h: 0.3, side: 0.95, bump: 0.08, freq: 5 }); coils(scatter(L, 620, -0.005), 0.052) },
    bigAfro: () => { const L = cap({ h: 0.52, side: 1.1, bump: 0.08, freq: 4 }); coils(scatter(L, 850, -0.005), 0.062) },
    puffs: () => { smoothCap(0.03); locks({ n: 60, area: [0, 160, 16, 88], flow: (p) => V(Math.sign(p.x || 1) * 0.9, 0.7, -0.2), len: 0.55, lift: 0.04, thick: 0.06, flat: 0.35, jitter: 0.03, face: 0, lineCheck: 'normal' }); for (const d of [-1, 1]) ball(V(d * 0.78 * head.W, 1.0, -0.12), 0.34 * vol, 'curly') },
    cornrows: () => {
      cap({ h: 0.008, fibers: 900, len: 0.018, dir: 'back', skinny: true })
      for (let k = -4; k <= 4; k++) {
        const x = k * 0.17 * head.W
        const pts = []
        for (let i = 0; i <= 22; i++) {
          const a = lerp(33 - Math.abs(k) * 1.5, 205, i / 22) * DEG
          const d = V(x * (1.15 - 0.35 * smooth(120, 205, a / DEG)), Math.sin(a), Math.cos(a)).normalize()
          const q = V(0, 0.2, -0.1)
          const t = head.cast(q.x, q.y, q.z, d.x, d.y, d.z, head.base)
          pts.push(q.addScaledVector(d, t + 0.022))
        }
        const end = pts[22]
        for (let i = 1; i < 9; i++) pts.push(end.clone().add(V(x * 0.05 * i, -0.075 * i * long, -0.02 * i)))
        const vis = hatted ? pts.filter((q) => !covers(q)) : pts
        if (vis.length > 4) strand(vis, 0.052, 0.8, 'braid')
      }
    },
    boxBraids: () => { cap({ h: 0.03, fibers: 0 }); locks({ n: 44, area: [2, 62, 46, 86], flow: 'part', len: 1.5, grav: 1.4, lift: 0.06, thick: 0.042, kind: 'braid', face: 66, jitter: 0.08 }); locks({ n: 62, area: [60, 180, 10, 66], flow: 'down', len: 1.35, grav: 1.4, lift: 0.06, thick: 0.042, kind: 'braid', face: 68, jitter: 0.08 }) },
    locs: () => { cap({ h: 0.04, fibers: 0 }); locks({ n: 34, area: [0, 62, 42, 86], flow: 'part', len: 1.15, grav: 1.3, lift: 0.085, thick: 0.066, kind: 'loc', face: 66, jitter: 0.12 }); locks({ n: 48, area: [60, 180, 8, 66], flow: 'down', len: 0.98, grav: 1.2, lift: 0.08, thick: 0.066, kind: 'loc', face: 70, jitter: 0.14 }) },
    shortLocs: () => { cap({ h: 0.05, side: 0.5, fibers: 0 }); locks({ n: 76, area: [0, 180, 30, 88], flow: (p) => V(p.x * 1.4, 0.15, p.z * 1.1 + 0.2), len: 0.5, grav: 1.5, lift: 0.09, liftTip: 0.14, thick: 0.06, kind: 'loc', face: 0, jitter: 0.3, stick: 0.25, lineCheck: 'normal' }) },
    locsBun: () => { cap({ h: 0.03, fibers: 0 }); locks({ n: 54, area: [0, 165, 14, 82], flow: (p) => V(-p.x * 1.2, 0.75, -0.75), len: 0.75, lift: 0.055, thick: 0.055, kind: 'loc', face: 0, jitter: 0.05, lineCheck: 'normal' }); const top = V(0, 1.22, -0.35); if (!covers(top)) for (let i = 0; i < 26; i++) { const a = i * 2.4; const q = Math.sqrt((i + 0.5) / 26); const d = V(Math.cos(a) * q, 1.1 - q * 0.6, Math.sin(a) * q - 0.2).normalize(); strand([0, 1, 2, 3, 4, 5].map((k) => top.clone().addScaledVector(d, k * 0.075).add(V(d.x * k * k * 0.008, -k * k * 0.013 * q, d.z * k * k * 0.008 - 0.02 * k))).map((v) => v.add(V(0, -0.15, 0.03))), 0.052, 1, 'loc') } },
    twists: () => { cap({ h: 0.04, side: 0.5, fibers: 0 }); locks({ n: 105, area: [0, 180, 24, 88], flow: (p) => V(p.x * 1.2, 0.1, p.z + 0.25), len: 0.42, grav: 1.3, lift: 0.08, liftTip: 0.12, thick: 0.048, kind: 'twist', face: 0, jitter: 0.35, stick: 0.3, lineCheck: 'normal' }) },
    mullet: () => { cap({ h: 0.07, side: 0.5, fibers: 900, len: 0.07, dir: 'forward' }); locks({ n: 74, area: [0, 100, 40, 88], flow: (p) => V(p.x * 0.8, -0.1, p.z > 0.3 ? 0.4 : -0.6), len: 0.42, lift: 0.09, thick: 0.075, face: 0, jitter: 0.4, lineCheck: 'normal' }); locks({ n: 58, area: [84, 180, -14, 50], flow: 'down', len: 0.95, grav: 1, lift: 0.07, liftTip: 0.14, thick: 0.085, flick: 0.9, jitter: 0.22 }) },
    swept: () => { smoothCap(0.06, 'high'); locks({ n: 110, area: [0, 120, 22, 86], flow: 'slick', len: 1.15, lift: 0.095, thick: 0.095, flat: 0.45, jitter: 0.14, face: 0, lineCheck: 'high' }); locks({ n: 56, area: [84, 180, -10, 40], flow: 'down', len: 0.75, grav: 0.8, lift: 0.08, liftTip: 0.16, thick: 0.09, flick: 0.9, jitter: 0.25 }) },
    surfer: () => { smoothCap(0.07); locks({ n: 60, area: [2, 62, 44, 86], flow: (p) => V(Math.sign(p.x + 0.2) * 1, -0.45, 0.05), len: 1.05, grav: 1, lift: 0.1, thick: 0.095, wave: 0.03, waveN: 1.6, face: 58, flick: 0.6 }); locks({ n: 70, area: [58, 180, 6, 64], flow: 'down', len: 0.85, grav: 1, lift: 0.085, liftTip: 0.13, thick: 0.095, wave: 0.03, flick: 0.7, face: 64 }) },
    bob: () => { smoothCap(0.08); longSides({ len: 0.98, lift: 0.1, liftTip: 0.12 }) },
    bobFringe: () => { smoothCap(0.08); longSides({ len: 0.98, lift: 0.1, liftTip: 0.12 }); locks({ n: 60, area: [0, 50, 50, 82], flow: (p) => V(p.x * 0.35, -0.85, 0.7), len: 0.66, lift: 0.095, thick: 0.085, face: 0, jitter: 0.05 }) },
    long: () => { smoothCap(0.07); longSides({ len: 1.95, lift: 0.085, liftTip: 0.1, jitter: 0.06 }) },
    longWavy: () => { smoothCap(0.08); longSides({ len: 1.95, lift: 0.1, liftTip: 0.15, wave: 0.06, waveN: 2.4, thick: 0.115 }) },
    longCurly: () => { cap({ h: 0.12, side: 0.9, bump: 0.3, freq: 5 }); locks({ n: 60, area: [2, 60, 44, 86], flow: 'part', len: 1.3, grav: 1.2, lift: 0.14, liftTip: 0.2, thick: 0.06, kind: 'coil', face: 62, jitter: 0.25 }); locks({ n: 88, area: [58, 180, 4, 66], flow: 'down', len: 1.15, grav: 1.2, lift: 0.13, liftTip: 0.22, thick: 0.06, kind: 'coil', face: 66, jitter: 0.25 }) },
    ponytail: () => { smoothCap(0.045); locks({ n: 100, area: [0, 150, 8, 84], flow: 'slick', len: 0.95, lift: 0.06, thick: 0.07, flat: 0.35, jitter: 0.03, face: 0, lineCheck: 'normal' }); tail(V(0, 0.3, -1.05), { len: 1.25, dir: V(0.5, 0.05, -1), spread: 0.13 }) },
    highPony: () => { smoothCap(0.045); locks({ n: 110, area: [0, 170, 8, 78], flow: (p) => V(-p.x * 0.9, 0.9, -0.55), len: 0.85, lift: 0.06, thick: 0.07, flat: 0.35, jitter: 0.03, face: 0, lineCheck: 'normal' }); tail(V(0.04, 1.08, -0.42), { len: 1.6, dir: V(0.55, 0.85, -0.35), spread: 0.16, n: 30, thick: 0.085, wave: 0.02, grav: 2.4 }) },
    pigtails: () => { smoothCap(0.05); locks({ n: 90, area: [2, 170, 8, 84], flow: (p) => V(Math.sign(p.x || 1), -0.15, -0.2), len: 0.7, lift: 0.06, thick: 0.075, flat: 0.35, jitter: 0.03, face: 0, lineCheck: 'normal' }); for (const d of [-1, 1]) tail(V(d * 0.93 * head.W, 0.42, -0.25), { len: 1.05, dir: V(d * 1, 0.25, -0.05), spread: 0.13, n: 18 }) },
    manBun: () => { cap({ h: 0.04, side: 0.25, fibers: 1600, len: 0.045, dir: 'back' }); locks({ n: 90, area: [0, 160, 34, 84], flow: (p) => V(-p.x * 0.8, 0.6, -0.8), len: 0.75, lift: 0.055, thick: 0.065, flat: 0.35, jitter: 0.04, face: 0, lineCheck: 'normal' }); ball(V(0, 1.14, -0.42), 0.2 * vol) },
    spaceBuns: () => { smoothCap(0.05); locks({ n: 90, area: [2, 170, 10, 84], flow: (p) => V(Math.sign(p.x || 1) * 0.6, 0.8, -0.2), len: 0.6, lift: 0.055, thick: 0.07, flat: 0.35, jitter: 0.04, face: 0, lineCheck: 'normal' }); for (const d of [-1, 1]) ball(V(d * 0.55 * head.W, 1.08, -0.1), 0.23 * vol) },
    twoBraids: () => { smoothCap(0.045); locks({ n: 90, area: [2, 170, 6, 84], flow: (p) => V(Math.sign(p.x || 1), -0.5, -0.35), len: 0.7, lift: 0.055, thick: 0.075, flat: 0.35, jitter: 0.03, face: 0, lineCheck: 'normal' }); for (const d of [-1, 1]) { const pts = grow(place(d * 112, -14), { flow: (p, s) => V(d * (0.45 - s * 0.6), -1, 0.35 - s * 0.2), len: 1.25, n: 16, grav: 0.4, lift: 0.1, stick: 0.1, face: 70 }); if (pts) strand(pts, 0.12, 0.9, 'braid') } },
    receding: () => { cap({ line: 'receding', h: 0.04, side: 0.7, fibers: 3000, len: 0.07, dir: 'slick' }); locks({ n: 56, area: [0, 150, 24, 84], flow: 'slick', len: 0.45, lift: 0.055, thick: 0.05, flat: 0.35, face: 0, lineCheck: 'receding' }) },
    bald: () => { cap({ line: 'bald', h: 0.05, fibers: 2600, len: 0.075, dir: 'back', shape: (p, v) => v * (1 - smooth(0.5, 0.68, p.y)) - (p.y > 0.66 ? 1 : 0) }) },
  }
  STYLES[id]?.()

  if (B.count) g.add(B.mesh(hairMaterial({ repeat: [1, 1], rough: 0.46 })))
  if (R.count) g.add(R.mesh(hairMaterial({ repeat: [2, 2], rough: 0.68 })))
  return g
}

// Ombre des racines peinte sur la peau (dégradés, crâne tondu, raies)
export function paintScalp(c, head, paint) {
  if (c.hair === 'none') return
  const { ctx } = paint
  const strong = { buzz: 0.75, mohawk: 0.55, cornrows: 0.4, receding: 0.6 }[c.hair] ?? 0.85
  const fade = ['fade', 'flattop', 'curlyTop'].includes(c.hair)
  const line = c.hair === 'bald' ? 'bald' : c.hair === 'receding' ? 'receding' : 'normal'
  ctx.save()
  ctx.filter = `blur(${paint.w / 220}px)`
  const pts = []
  for (let az = -128; az <= 128; az += 2) pts.push(paint.polar(az, curve(LINES[line], Math.abs(az)) + 0.02))
  pts.push([paint.w, 0], [0, 0])
  const [, y0] = paint.polar(0, 0.45)
  const [, y1] = paint.polar(0, 0)
  let fill = c.hairColor
  if (fade) {
    fill = ctx.createLinearGradient(0, y0, 0, y1)
    fill.addColorStop(0, c.hairColor)
    fill.addColorStop(1, `${c.hairColor}00`)
  }
  ctx.globalAlpha = strong
  ctx.fillStyle = fill
  paint.path(pts).fill()
  ctx.restore()
}
