import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { BROWS, EYES, GAZES, MOUTHS } from '../catalog'
import { Builder, V, alignY, matrix, spline } from './geo'
import { alpha, clamp, curve, dark, lerp, light, luma, mix, rgb, rng, smin } from './math'
import { canvas, gem, hairMaterial, matte, metal, plastic, texture } from './materials'
import { Paint } from './paint'
import { drawTattoos } from './tattoos'
import { paintScalp } from './hair'

/* =========================================
   VISAGE — peau peinte, yeux, sourcils, bouche, dents, marques
   ========================================= */

/* ---------- Formes communes (yeux, bouche) ---------- */

export function eyeShape(c, head, side) {
  const E = EYES[c.eyes] || EYES.round
  const k = 1 + c.shape.eyeSize * 0.22
  const w = E.w * k
  const tilt = E.tilt + c.shape.eyeTilt * 0.22
  const cos = Math.cos(tilt)
  const sin = Math.sin(tilt)
  const arc = E.wink && side < 0 ? E.wink : E.arc
  const lid = E.lid2 && side < 0 ? E.lid2 : E.lid
  const place = (x, y) => [side * (head.eyeX + x * cos - y * sin), head.eyeY + x * sin + y * cos]
  const round = (q) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q), 2.2)), E.p || 0.5)
  const bot = (q) => -E.b * k * round(q)
  const top = (q) => {
    let y = E.t * k * round(q)
    if (lid) y = smin(y, lid[0] * k + lid[1] * q * w, 0.03)
    return Math.max(y, bot(q) + 0.004)
  }
  const line = (fn, n = 26) => Array.from({ length: n + 1 }, (_, i) => {
    const q = -1 + (2 * i) / n
    return place(q * w, fn(q))
  })
  return { E, w, k, side, arc, top, bot, place, line, lid }
}

export function mouthShape(c, head) {
  const M = MOUTHS[c.mouth] || MOUTHS.smile
  const w = M.w * (1 + c.shape.mouthSize * 0.2)
  const dir = c.smokeSide
  const p = M.p || 0.6
  const base = (q) => head.mouthY + M.smile * (q * q - 0.35) + (M.asym || 0) * dir * (q * 0.6 + q * Math.abs(q) * 0.6)
  const bow = (q) => Math.pow(Math.max(0, 1 - q * q), p)
  return {
    M, w, base,
    up: (q) => base(q) + M.up * bow(q),
    lo: (q) => base(q) - M.lo * bow(q),
    open: M.up + M.lo > 0.02,
    lip: 0.064 * (1 + c.shape.lips * 0.55) * (M.lip || 1),
  }
}

const steps = (n, a = -1, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

/* ---------- Peau ---------- */

function paintSkin(c, head, size, stubbleMask) {
  const p = new Paint(head, size, c.skin)
  const { ctx } = p
  const L = luma(c.skin)
  const s = c.shape
  const warm = mix(c.skin, '#c0281a', 0.42)
  const deep = mix(dark(c.skin, 0.5), '#5a1408', 0.3)
  const W = (color) => (a) => alpha(color, a)
  const r = rng(11)

  // Zones naturellement plus chaudes ou plus sombres
  for (const d of [-1, 1]) {
    p.blob(d * 0.5, -0.24, 0.3, 0.24, W(warm), 0.16 + c.blush * 0.55)
    p.blob(d * head.eyeX, head.eyeY - 0.02, 0.32, 0.27, W(deep), 0.17)
  }
  p.blob(0, head.noseY, 0.2, 0.17, W(warm), 0.2 + c.blush * 0.3)
  p.blob(0, head.mouthY - 0.17, 0.28, 0.07, W(deep), 0.22)
  p.blob(0, 0.5, 0.6, 0.3, W(light(c.skin, 0.4)), 0.12)

  // Fard et pli de la paupière
  for (const d of [-1, 1]) {
    const e = eyeShape(c, head, d)
    const lift = (q, h) => e.place(q * e.w * 1.05, (e.arc ? 0.02 : e.top(q)) + h * Math.sqrt(Math.max(0, 1 - q * q * 0.85)))
    if (c.makeup) {
      ctx.save()
      ctx.filter = `blur(${size / 170}px)`
      const pts = [...steps(20).map((q) => lift(q, 0.11)), ...steps(20, 1, -1).map((q) => lift(q, -0.03))]
      p.path(pts.map(([x, y]) => p.point(x, y))).fillStyle = alpha(c.makeup, 0.8)
      ctx.fill()
      ctx.restore()
    }
    if (!e.arc) {
      ctx.save()
      ctx.filter = `blur(${size / 700}px)`
      p.path(steps(20, -0.92, 0.96).map((q) => lift(q, 0.045)).map(([x, y]) => p.point(x, y)), false)
      ctx.strokeStyle = alpha(deep, 0.5)
      ctx.lineWidth = size / 420
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
    }
  }

  paintScalp(c, head, p)

  // Rides
  const wr = { none: 0, light: 0.5, medium: 0.85, old: 1.3 }[c.wrinkles]
  if (wr) {
    ctx.save()
    const lineOf = (pts, width, a) => {
      for (const [dy, color, k] of [[0, deep, a], [-0.012, light(c.skin, 0.45), a * 0.55]]) {
        ctx.filter = `blur(${size / 800}px)`
        p.path(pts.map(([x, y]) => p.point(x, y + dy)), false)
        ctx.strokeStyle = alpha(color, Math.min(0.85, k))
        ctx.lineWidth = (width * size) / 2048
        ctx.lineCap = 'round'
        ctx.stroke()
      }
    }
    const rows = c.wrinkles === 'light' ? 2 : 3
    for (let i = 0; i < rows; i++) {
      const w = 0.3 - i * 0.05
      lineOf(steps(14).map((q) => [q * w, 0.46 + i * 0.085 + 0.02 * Math.cos(q * 5 + i)]), 5, 0.42 * wr)
    }
    for (const d of [-1, 1]) {
      lineOf(steps(10, 0, 1).map((t) => [d * (0.18 + 0.15 * t), -0.24 - 0.24 * t + 0.03 * Math.sin(t * 3)]), 6, 0.45 * wr)
      if (wr > 0.6) {
        for (let i = -1; i <= 1; i++) {
          lineOf(steps(6, 0, 1).map((t) => [d * (head.eyeX + 0.24 + t * 0.09), head.eyeY + 0.01 + i * 0.045 * (1 + t)]), 4, 0.4 * wr)
        }
        lineOf(steps(8, 0, 1).map((t) => [d * (head.eyeX - 0.14 + t * 0.26), head.eyeY - 0.2 - 0.035 * Math.sin(t * 3.1)]), 5, 0.42 * wr)
        lineOf(steps(4, 0, 1).map((t) => [d * 0.045, 0.2 + t * 0.09]), 5, 0.4 * wr)
      }
    }
    ctx.restore()
  }

  // Taches de rousseur
  const fr = { none: 0, light: 45, medium: 110, heavy: 260 }[c.freckles]
  for (let i = 0; i < fr; i++) {
    const wide = c.freckles === 'heavy'
    const x = (r() + r() - 1) * (wide ? 0.72 : 0.6)
    const y = -0.17 + (r() + r() - 1) * (wide ? 0.42 : 0.15)
    const q = 0.006 + r() * 0.009
    p.at(x, y, (g) => {
      g.fillStyle = alpha(mix(dark(c.skin, 0.35), '#8a3a12', 0.35), 0.35 + r() * 0.4)
      g.beginPath()
      g.ellipse(0, 0, q, q * 0.85, r() * 3, 0, 7)
      g.fill()
    })
  }

  // Barbe de trois jours : des centaines de petits points
  const st = { none: 0, light: 0.35, medium: 0.7, heavy: 1 }[c.stubble]
  if (st && stubbleMask) {
    const color = c.beardColor || c.hairColor
    const inside = stubbleMask
    ctx.save()
    ctx.globalAlpha = 0.16 * st
    const tint = canvas(p.w / 4, p.h / 4, (g, w, h) => {
      const img = g.createImageData(w, h)
      const [cr, cg, cb] = rgb(mix(color, c.skin, 0.15))
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4
        img.data.set([cr, cg, cb, 255 * inside((x + 0.5) / w, 1 - (y + 0.5) / h)], k)
      }
      g.putImageData(img, 0, 0)
    })
    ctx.drawImage(tint, 0, 0, p.w, p.h)
    ctx.globalAlpha = 1
    ctx.fillStyle = alpha(dark(color, 0.25), 0.5 + 0.35 * st)
    const n = 26000 * st
    for (let i = 0; i < n; i++) {
      const u = 0.08 + r() * 0.84
      const v = 0.08 + r() * 0.5
      if (inside(u, v) < 0.35 + r() * 0.6) continue
      const q = (0.7 + r() * 0.9) * (size / 2048)
      ctx.beginPath()
      ctx.ellipse(u * p.w, (1 - v) * p.h, q, q * 1.5, 0, 0, 7)
      ctx.fill()
    }
    ctx.restore()
  }

  // Grains de beauté
  const moles = {
    none: [], cheek: [[-0.42, -0.3]], lip: [[0.2, head.mouthY + 0.13]], eye: [[-head.eyeX - 0.06, head.eyeY - 0.24]],
    chin: [[0.14, head.mouthY - 0.22]], several: [[-0.42, -0.3], [0.2, head.mouthY + 0.13], [0.45, 0.35], [0.5, -0.4]],
  }[c.moles]
  for (const [x, y] of moles) {
    p.blob(x, y, 0.03, 0.03, W('#1e0d08'), 0.95)
    p.blob(x, y, 0.018, 0.018, W('#1e0d08'), 1)
  }

  paintMarks(c, head, p, r, L)
  drawTattoos(c, head, p)

  // Teinte des lèvres sous le relief
  p.blob(0, head.mouthY, 0.3 * (1 + s.mouthSize * 0.2), 0.12, W(warm), 0.25)
  return p.el
}

function paintMarks(c, head, p, r) {
  const { ctx } = p
  const has = (id) => c.marks.includes(id)
  const eye = (d) => {
    const x = d * head.eyeX
    const y = head.eyeY - 0.02
    p.blob(x, y, 0.4, 0.37, (a) => `rgba(120,60,30,${a})`, 0.35)
    p.blob(x, y - 0.02, 0.35, 0.32, (a) => `rgba(74,22,84,${a})`, 0.95)
    p.blob(x - d * 0.06, y - 0.12, 0.25, 0.15, (a) => `rgba(48,12,66,${a})`, 0.8)
    p.blob(x + d * 0.08, y + 0.14, 0.2, 0.12, (a) => `rgba(110,26,70,${a})`, 0.6)
  }
  // D et G : côtés du personnage
  if (has('blackeyeR')) eye(-1)
  if (has('blackeyeL')) eye(1)
  if (has('bruise')) {
    p.blob(0.5, -0.36, 0.26, 0.2, (a) => `rgba(88,34,100,${a})`, 0.75)
    p.blob(0.47, -0.34, 0.15, 0.1, (a) => `rgba(140,24,52,${a})`, 0.6)
  }
  const scar = (pts, w = 1) => {
    ctx.save()
    ctx.lineCap = 'round'
    const run = (dx, color, lw) => {
      p.path(pts.map(([x, y]) => p.point(x + dx, y)), false)
      ctx.strokeStyle = color
      ctx.lineWidth = lw * w * (p.w / 2048)
      ctx.stroke()
    }
    run(0.006, 'rgba(90,20,16,.55)', 17)
    run(0, alpha(mix(light(c.skin, 0.45), '#ff9d8c', 0.35), 1), 10)
    ctx.restore()
  }
  if (has('scarEye')) scar([[-head.eyeX - 0.05, 0.4], [-head.eyeX - 0.02, 0.27], [-head.eyeX, 0.18], [-head.eyeX + 0.02, -0.2], [-head.eyeX + 0.05, -0.36]], 1.3)
  if (has('scarCheek')) scar([[0.62, -0.14], [0.52, -0.26], [0.44, -0.33], [0.33, -0.42]], 1.5)
  if (has('scarBrow')) scar([[0.42, 0.42], [0.45, 0.32], [0.46, 0.2]])
  if (has('scarLip')) scar([[-0.1, head.mouthY + 0.2], [-0.085, head.mouthY + 0.1], [-0.1, head.mouthY - 0.02], [-0.12, head.mouthY - 0.14]])
  if (has('stitches')) {
    scar([[-0.62, -0.18], [-0.5, -0.3], [-0.36, -0.38]], 1.2)
    ctx.strokeStyle = 'rgba(15,12,14,.95)'
    ctx.lineWidth = 4 * (p.w / 2048)
    for (let i = 0; i < 6; i++) {
      const t = i / 5
      const x = lerp(-0.6, -0.38, t)
      const y = lerp(-0.2, -0.37, t)
      p.path([p.point(x - 0.025, y - 0.035), p.point(x + 0.025, y + 0.035)], false)
      ctx.stroke()
    }
  }
  if (has('cutCheek')) {
    scar([[-0.6, -0.2], [-0.42, -0.26]], 0.8)
    p.blob(-0.52, -0.25, 0.1, 0.04, (a) => `rgba(150,8,14,${a})`, 0.9)
    p.at(-0.5, -0.24, (g) => {
      g.fillStyle = 'rgba(150,6,12,.92)'
      for (const [x, l, w] of [[-0.04, 0.12, 0.009], [0.01, 0.2, 0.011], [0.05, 0.08, 0.008]]) {
        g.beginPath()
        g.roundRect(x - w, -l, w * 2, l, w)
        g.fill()
      }
    })
  }
  if (has('nosebleed')) {
    p.at(0.055, head.noseBottom + 0.03, (g) => {
      g.fillStyle = 'rgba(150,6,12,.95)'
      const l = head.noseBottom - head.mouthY - 0.02
      g.beginPath()
      g.moveTo(-0.03, 0)
      g.bezierCurveTo(-0.035, -l * 0.6, -0.02, -l, 0.005, -l - 0.02)
      g.bezierCurveTo(0.035, -l, 0.03, -l * 0.5, 0.028, 0)
      g.fill()
    })
  }
  if (has('dirt')) {
    ctx.save()
    ctx.filter = `blur(${p.w / 500}px)`
    for (let i = 0; i < 26; i++) {
      p.blob((r() - 0.5) * 1.3, -0.1 + (r() - 0.5) * 1.2, 0.05 + r() * 0.14, 0.03 + r() * 0.07, (a) => `rgba(46,32,22,${a})`, 0.25 + r() * 0.3)
    }
    ctx.restore()
  }
  if (has('kiss')) {
    p.at(0.52, -0.3, (g) => {
      g.rotate(-0.35)
      g.scale(0.12, 0.12)
      g.fillStyle = 'rgba(205,16,52,.88)'
      g.beginPath()
      g.moveTo(-1, 0.05)
      g.bezierCurveTo(-0.6, 0.6, -0.25, 0.75, 0, 0.45)
      g.bezierCurveTo(0.25, 0.75, 0.6, 0.6, 1, 0.05)
      g.bezierCurveTo(0.5, 0.18, -0.5, 0.18, -1, 0.05)
      g.moveTo(-0.95, -0.08)
      g.bezierCurveTo(-0.5, 0.02, 0.5, 0.02, 0.95, -0.08)
      g.bezierCurveTo(0.5, -0.85, -0.5, -0.85, -0.95, -0.08)
      g.fill()
      g.globalCompositeOperation = 'destination-out'
    })
  }
  // Poudre : voile blanc sous le nez (les grains en relief sont ajoutés en 3D)
  const pw = { none: 0, hint: 0.35, nose: 0.7, messy: 0.85, tony: 1 }[c.powder]
  if (pw) {
    const white = (a) => `rgba(250,250,255,${a})`
    const y = head.noseBottom - 0.02
    p.blob(-0.05, y, 0.1, 0.07, white, pw * 0.9)
    p.blob(0.06, y, 0.1, 0.07, white, pw * 0.8)
    p.blob(0, y - 0.05, 0.13, 0.07, white, pw * 0.7)
    if (pw > 0.8) {
      p.blob(0, head.noseY - 0.02, 0.17, 0.14, white, pw * 0.75)
      p.blob(0.2, y + 0.02, 0.14, 0.07, white, pw * 0.5)
    }
    if (pw === 1) {
      p.blob(0, head.mouthY - 0.15, 0.24, 0.12, white, 0.7)
      p.blob(-0.24, y + 0.02, 0.2, 0.1, white, 0.6)
      p.blob(0, head.mouthY + 0.06, 0.3, 0.1, white, 0.6)
    }
  }
}

/* ---------- Trous (yeux, bouche) ---------- */

function paintHoles(c, head, size) {
  const p = new Paint(head, size, '#ffffff')
  p.ctx.fillStyle = '#000'
  for (const d of [-1, 1]) {
    const e = eyeShape(c, head, d)
    if (e.arc) continue
    p.path([...e.line(e.top), ...e.line(e.bot).reverse()].map(([x, y]) => p.point(x, y))).fill()
  }
  const m = mouthShape(c, head)
  if (m.open) {
    const pts = [...steps(30).map((q) => [q * m.w, m.up(q)]), ...steps(30, 1, -1).map((q) => [q * m.w, m.lo(q)])]
    p.path(pts.map(([x, y]) => p.point(x, y))).fill()
  }
  return p.el
}

export const skinMaterial = (color, extra = {}) => {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.46,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
    sheen: 0.6,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#ff9c7a'),
    ...extra,
  })
  m.sheenColor.multiplyScalar(0.35)
  return m
}

export function buildSkin(c, head, { size, stubbleMask }) {
  const material = skinMaterial('#ffffff', {
    map: texture(paintSkin(c, head, size, stubbleMask)),
    alphaMap: texture(paintHoles(c, head, size), { srgb: false }),
    alphaTest: 0.5,
  })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao;\nvarying float vAo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAo;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(.62,.36,.3), vec3(1.), vAo);')
  }
  material.customProgramCacheKey = () => 'memoji-skin'
  const mesh = new THREE.Mesh(head.geometry(), material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/* ---------- Oreilles ---------- */

export function buildEars(c, head) {
  const g = new THREE.Group()
  const k = { normal: 1, small: 0.8, big: 1.22, out: 1.08, pointy: 1.05 }[c.ears] * (1 + c.shape.earSize * 0.25)
  const out = c.ears === 'out' ? 0.95 : 0.5
  const tip = c.ears === 'pointy' ? 0.16 : 0
  const inner = mix(c.skin, '#a8301c', 0.22)
  const b = new Builder()
  // Ovale bombé, ourlet épais et creux au centre
  b.grid(41, 26, (u, v, o) => {
    const a = u * Math.PI * 2
    const r = Math.sin((v * Math.PI) / 2) // 0 centre → 1 bord
    const x = Math.cos(a)
    const y = Math.sin(a)
    const lobe = y < 0 ? 1 - 0.28 * y * y : 1 + 0.08 * y
    const X = x * r * 0.17 * lobe
    const Y = y * r * 0.27 + tip * Math.max(0, y) ** 6 * r
    const rim = Math.exp(-(((r - 0.83) / 0.17) ** 2)) * 0.06 * (y < -0.75 ? 0.75 : 1)
    const bowl = -0.075 * Math.exp(-(((X + 0.035) / 0.065) ** 2) - (((Y + 0.03) / 0.12) ** 2))
    const fold = 0.028 * Math.exp(-(((Math.hypot(X + 0.06, Y * 0.7) - 0.115) / 0.022) ** 2)) * (r < 0.8 ? 1 : 0)
    const edge = r > 0.93 ? -0.05 * ((r - 0.93) / 0.07) ** 2 : 0
    o.set(X, Y, rim + bowl + fold + edge)
  }, { wrap: true, color: (u, v) => {
    const r = Math.sin((v * Math.PI) / 2)
    const t = clamp(1 - r * 1.15) * 0.75
    const A = new THREE.Color(c.skin).lerp(new THREE.Color(inner), 0.25 + t)
    return [A.r * (1 - t * 0.3), A.g * (1 - t * 0.4), A.b * (1 - t * 0.4)]
  } })
  // Dos de l'oreille
  b.grid(41, 10, (u, v, o) => {
    const a = u * Math.PI * 2
    const r = Math.sin((v * Math.PI) / 2)
    const y = Math.sin(a)
    const lobe = y < 0 ? 1 - 0.28 * y * y : 1 + 0.08 * y
    o.set(Math.cos(a) * r * 0.17 * lobe, y * r * 0.27 + tip * Math.max(0, y) ** 6 * r, -0.07 * Math.cos((v * Math.PI) / 2) - 0.002)
  }, { wrap: true, flip: true, color: () => { const A = new THREE.Color(c.skin); return [A.r, A.g, A.b] } })
  const geometry = b.build()
  const material = skinMaterial('#ffffff', { vertexColors: true, side: THREE.DoubleSide })
  const anchors = []
  for (const d of [-1, 1]) {
    const m = new THREE.Mesh(geometry, material)
    m.castShadow = m.receiveShadow = true
    const pivot = new THREE.Group()
    pivot.position.set(d * (head.earX - 0.035), -0.03, 0.0)
    // La face de l'oreille regarde vers l'extérieur et l'avant
    pivot.rotation.set(0, d * (Math.PI / 2 - out), d * -0.1)
    m.position.set(d * 0.12 * k, 0, 0.01)
    m.scale.set(d * k, k, k)
    pivot.add(m)
    g.add(pivot)
    pivot.updateMatrixWorld(true)
    anchors.push({ d, k, pivot, at: (x, y, z) => m.localToWorld(V(x, y, z)) })
  }
  g.userData.anchors = anchors
  return g
}

/* ---------- Yeux ---------- */

function drawEye(c, e, H) {
  const size = 320
  const S = size / (2 * H)
  return canvas(size, size, (ctx) => {
    ctx.translate(size / 2, size / 2)
    ctx.scale(S, -S)
    const base = { white: '#fbfbfb', tired: '#f6e9e4', red: '#f6cfc8', high: '#ee9c93', yellow: '#f5e3a0', black: '#0c0b0f' }[c.sclera]
    ctx.fillStyle = base
    ctx.fillRect(-H, -H, 2 * H, 2 * H)
    const edge = ctx.createRadialGradient(0, 0, e.w * 0.45, 0, 0, e.w * 1.15)
    edge.addColorStop(0, 'rgba(0,0,0,0)')
    edge.addColorStop(1, c.sclera === 'black' ? 'rgba(0,0,0,.4)' : 'rgba(120,60,62,.38)')
    ctx.fillStyle = edge
    ctx.fillRect(-H, -H, 2 * H, 2 * H)
    const veins = { tired: 6, red: 16, high: 26 }[c.sclera] || 0
    const r = rng(5 + e.side)
    for (let i = 0; i < veins; i++) {
      const d = i % 2 ? 1 : -1
      let x = d * e.w * 1.05
      let y = (r() - 0.5) * e.w * 0.9
      ctx.strokeStyle = `rgba(190,20,24,${0.35 + r() * 0.35})`
      ctx.lineWidth = 0.003 + r() * 0.003
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let k = 0; k < 5; k++) {
        x -= d * e.w * 0.11
        y += (r() - 0.5) * 0.03
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }

    // Iris
    const gz = GAZES[c.gaze]
    const mid = (e.top(0) + e.bot(0)) / 2
    const open = e.top(0) - e.bot(0)
    const R = 0.138 * e.k * (e.E.iris || 1) * (e.w < 0.17 ? 0.85 : 1)
    const gx = gz.cross ? -e.side * 0.07 : gz.x * 0.075 - e.side * 0.008
    const gy = mid * 0.55 + gz.y * Math.min(0.05, open * 0.2)
    ctx.translate(gx, gy)
    const g = ctx.createRadialGradient(0, -R * 0.35, R * 0.1, 0, 0, R)
    g.addColorStop(0, light(c.eyeColor, 0.28))
    g.addColorStop(0.55, c.eyeColor)
    g.addColorStop(0.86, dark(c.eyeColor, 0.35))
    g.addColorStop(1, dark(c.eyeColor, 0.78))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, R, 0, 7)
    ctx.fill()
    ctx.save()
    ctx.clip()
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2 + r() * 0.08
      ctx.strokeStyle = r() < 0.5 ? alpha(light(c.eyeColor, 0.5), 0.28) : alpha(dark(c.eyeColor, 0.6), 0.3)
      ctx.lineWidth = 0.0035
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * R * 0.4, Math.sin(a) * R * 0.4)
      ctx.lineTo(Math.cos(a) * R * (0.75 + r() * 0.2), Math.sin(a) * R * (0.75 + r() * 0.2))
      ctx.stroke()
    }
    ctx.restore()
    ctx.fillStyle = '#060507'
    ctx.beginPath()
    const pr = R * { normal: 0.5, tiny: 0.2, huge: 0.8, cat: 0.62 }[c.pupil]
    ctx.ellipse(0, 0, c.pupil === 'cat' ? R * 0.16 : pr, pr, 0, 0, 7)
    ctx.fill()
    // Reflets
    ctx.fillStyle = 'rgba(255,255,255,.96)'
    ctx.beginPath()
    ctx.ellipse(-R * 0.34, R * 0.38, R * 0.24, R * 0.2, 0.5, 0, 7)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.28)'
    ctx.beginPath()
    ctx.ellipse(R * 0.36, -R * 0.42, R * 0.2, R * 0.12, 0.7, 0, 7)
    ctx.fill()
    ctx.translate(-gx, -gy)

    // Ombre de la paupière du haut
    ctx.filter = 'blur(7px)'
    ctx.strokeStyle = 'rgba(30,8,10,.6)'
    ctx.lineWidth = 0.045
    ctx.beginPath()
    steps(20).forEach((q, i) => {
      const [x, y] = [e.side * q * e.w, e.top(q) + 0.008]
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.stroke()
  })
}

export function buildEyes(c, head) {
  const g = new THREE.Group()
  const lashes = new Builder()
  const rims = new Builder()
  const lashColor = '#120c0b'
  const on = (x, y, off) => head.front(x, y, off, head.base)
  const nAt = (pt) => head.normalOf(head.base, pt.x, pt.y, pt.z)
  for (const d of [-1, 1]) {
    const e = eyeShape(c, head, d)
    if (e.arc) {
      const pts = steps(18).map((q) => {
        const [x, y] = e.place(q * e.w, e.arc * (1 - q * q) - e.arc * 0.4)
        return on(x, y, 0.006)
      })
      lashes.sweep(pts, { radius: (t) => 0.013 + 0.009 * Math.sin(t * Math.PI), up: (t, i) => nAt(pts[i]), seg: 8 })
      addLashes(c, lashes, pts, d, nAt, e.arc > 0 ? 1 : -1)
      continue
    }
    // Globe : suit la courbe du visage, juste sous la peau
    const H = Math.max(e.w, e.E.t, e.E.b) * 1.12
    const b = new Builder()
    b.grid(26, 26, (u, v, o) => {
      const lx = (u * 2 - 1) * H
      const ly = (v * 2 - 1) * H
      const x = d * head.eyeX + lx
      const y = head.eyeY + ly
      const rr = (lx * lx + ly * ly) / (H * H)
      o.copy(on(x, y, 0))
      o.z -= 0.045 - 0.035 * Math.max(0, 1 - rr)
    })
    const eye = b.mesh(new THREE.MeshPhysicalMaterial({
      map: texture(drawEye(c, e, H)), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.75,
    }))
    eye.castShadow = false
    g.add(eye)
    // Bord de la paupière puis ligne des cils
    const contour = [...e.line(e.top, 22), ...e.line(e.bot, 22).reverse().slice(1, -1)].map(([x, y]) => on(x, y, -0.004))
    rims.sweep(contour, { radius: 0.013, closed: true, seg: 7, up: (t, i) => nAt(contour[i % contour.length]) })
    const topLine = steps(24, -0.84, 1).map((q) => {
      const [x, y] = e.place(q * e.w * 1.02, e.top(q) + 0.006)
      return on(x, y, 0.009)
    })
    if (c.lashes !== 'none' || c.makeup) {
      const [wx, wy] = e.place(e.w * 1.16, 0.045)
      topLine.push(on(wx, wy, 0.008))
    }
    const thick = c.lashes === 'none' ? 1 : 1.3
    lashes.sweep(topLine, {
      radius: (t) => (0.004 + 0.013 * Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.62)) * thick * (t > 0.97 ? 0.4 : 1),
      up: (t, i) => nAt(topLine[i]), seg: 8,
    })
    addLashes(c, lashes, topLine.slice(0, 25), d, nAt, 1)
  }
  if (rims.count) g.add(rims.mesh(skinMaterial(mix(c.skin, '#b04a3a', 0.12))))
  if (lashes.count) g.add(lashes.mesh(plastic(lashColor, { roughness: 0.5, clearcoat: 0.2 })))
  return g
}

function addLashes(c, b, line, d, nAt, dir) {
  const spec = { none: null, soft: [7, 0.045, 0.0045], long: [9, 0.075, 0.0058], doll: [12, 0.105, 0.0075] }[c.lashes]
  if (!spec) return
  const [n, len, r] = spec
  for (let i = 0; i < n; i++) {
    const t = 0.18 + (0.82 * i) / (n - 1)
    const p = line[Math.round(t * (line.length - 1))]
    const nn = nAt(p)
    const L = len * (0.55 + 0.45 * t)
    const out = V(d * (t - 0.25) * 1.1, dir * 0.75, 0).addScaledVector(nn, 0.75).normalize()
    const up = V(d * (t - 0.1) * 0.7, dir * 1, 0.1).normalize()
    const pts = spline([p, p.clone().addScaledVector(out, L * 0.55), p.clone().addScaledVector(out, L * 0.75).addScaledVector(up, L * 0.5)], 6)
    b.sweep(pts, { radius: (s) => r * (1 - s * 0.85), seg: 5, caps: 1 })
  }
}

/* ---------- Sourcils ---------- */

export function buildBrows(c, head, { low }) {
  const B = BROWS[c.brows]
  if (!B || c.brows === 'none') return null
  const b = new Builder()
  const s = c.shape
  const k = 1 + s.browSize * 0.45
  const color = new THREE.Color(c.browColor || (luma(c.hairColor) > 0.75 && c.hairColor !== '#ffffff' ? c.hairColor : dark(c.hairColor, 0.12)))
  const r = rng(3)
  const fibers = []
  for (const d of [-1, 1]) {
    const e = eyeShape(c, head, d)
    const y0 = head.eyeY + 0.245 + s.browY * 0.09 + (B.raise && d > 0 ? B.raise : 0) + Math.max(0, s.eyeSize) * 0.03
    const x0 = B.mono ? 0 : 0.125 + s.eyeGap * 0.03
    const x1 = 0.125 + 0.43 * (B.len || 1) + s.eyeGap * 0.03
    const yAt = (t) => curve([[0, B.y[0]], [0.35, B.y[1]], [0.7, B.y[2]], [1, B.y[3]]], t) + (t - 0.5) * s.browAngle * 0.17
    const n = 22
    const pts = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      pts.push(head.front(d * lerp(x0, x1, t), y0 + yAt(t) - (e.arc ? 0.02 : 0), 0.012, head.base))
    }
    const rad = (t) => curve([[0, B.r[0]], [0.4, B.r[1]], [1, B.r[2]]], t) * k
    const up = (t, i) => head.normalOf(head.base, pts[i].x, pts[i].y, pts[i].z)
    const parts = B.slit ? [[0, 15], [17, n]] : [[0, n]]
    for (const [a, z] of parts) {
      const seg = pts.slice(a, z + 1)
      b.sweep(seg, {
        radius: (t) => { const v = rad(lerp(a, z, t) / n); return [v, v * 0.62 + 0.012] },
        up: (t, i) => up(t, a + i), seg: 14, caps: 5, vScale: 0.4, color: () => [color.r, color.g, color.b],
      })
    }
    // Petits poils qui dépassent
    const count = low ? 0 : B.fuzzy ? 260 : 70
    for (let i = 0; i < count; i++) {
      const t = r()
      if (B.slit && t > 0.66 && t < 0.8) continue
      const j = Math.min(n - 1, Math.floor(t * n))
      const nn = up(0, j)
      const tan = pts[j + 1].clone().sub(pts[j]).normalize()
      const side = tan.clone().cross(nn).multiplyScalar(d)
      const h = (r() * 2 - 1) * rad(t)
      const p = pts[j].clone().addScaledVector(side, h).addScaledVector(nn, rad(t) * 0.55 * Math.sqrt(1 - (h / rad(t)) ** 2))
      const dir = tan.addScaledVector(side, 0.25 + (r() - 0.5) * 0.5).addScaledVector(nn, 0.35)
      fibers.push({ p, dir, len: (B.fuzzy ? 0.085 : 0.05) * (0.6 + r() * 0.6), r: 0.0045 })
    }
  }
  const g = new THREE.Group()
  g.add(b.mesh(hairMaterial({ repeat: [2, 1], rough: 0.55 })))
  if (fibers.length) g.add(fiberMesh(fibers, () => color))
  return g
}

/* ---------- Poils (instances très légères) ---------- */

let fiberGeo = null
export function fiberMesh(list, colorOf) {
  if (!fiberGeo) {
    const b = new Builder()
    const pts = [0, 0.3, 0.6, 0.85, 1].map((t) => V(0, t, 0.22 * t * t))
    b.sweep(pts, { radius: (t) => 1 - 0.88 * t, seg: 3, caps: 0 })
    // Le rayon est réglé par l'échelle X/Z : la courbure suit la longueur
    const g = b.build()
    fiberGeo = g
    fiberGeo.userData.shared = true
  }
  const material = new THREE.MeshPhysicalMaterial({ roughness: 0.55, envMapIntensity: 0.62, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    // Épaisseur indépendante de la courbure
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 fib;')
      .replace('#include <begin_vertex>', `
        float bend = 0.22 * uvY(position.y) ;
        vec3 transformed = vec3(position.x * fib.x, position.y * fib.y, (position.z - bend) * fib.x + bend * fib.y);`)
      .replace('void main() {', 'float uvY(float y){ return y * y; }\nvoid main() {')
  }
  material.customProgramCacheKey = () => 'memoji-fiber'
  const geometry = fiberGeo.clone()
  const mesh = new THREE.InstancedMesh(geometry, material, list.length)
  const fib = new Float32Array(list.length * 2)
  const m = new THREE.Matrix4()
  const one = V(1, 1, 1)
  list.forEach((f, i) => {
    m.compose(f.p, alignY(f.dir), one)
    mesh.setMatrixAt(i, m)
    mesh.setColorAt(i, colorOf(i, f))
    fib[i * 2] = f.r
    fib[i * 2 + 1] = f.len
  })
  geometry.setAttribute('fib', new THREE.InstancedBufferAttribute(fib, 2))
  mesh.frustumCulled = false
  mesh.castShadow = false
  mesh.receiveShadow = true
  return mesh
}

/* ---------- Bouche ---------- */

export const lipColorOf = (c) => {
  if (c.lipColor) return c.lipColor
  const L = luma(c.skin)
  return mix(mix(c.skin, '#b3372f', L > 0.45 ? 0.42 : 0.34), '#3a0f0c', L > 0.45 ? 0.08 : 0.12)
}

export function buildMouth(c, head) {
  const g = new THREE.Group()
  const m = mouthShape(c, head)
  const { M } = m
  const on = (x, y, off = 0) => head.front(x, y, off, head.base)
  const nAt = (p) => head.normalOf(head.base, p.x, p.y, p.z)

  if (m.open) {
    // Fond de la bouche
    const b = new Builder()
    b.grid(30, 14, (u, v, o) => {
      const q = lerp(-1.04, 1.04, u)
      const qq = clamp(q, -1, 1)
      const y = lerp(m.lo(qq) - 0.012, m.up(qq) + 0.012, v)
      o.copy(on(q * m.w, y, -0.006))
      o.z -= 0.2 * Math.min(1, (1 - qq * qq) * 2.2) * Math.pow(Math.sin(Math.PI * v), 0.6)
    })
    const inside = b.mesh(new THREE.MeshStandardMaterial({ color: '#3d0b0d', roughness: 0.6, side: THREE.DoubleSide }))
    inside.castShadow = false
    g.add(inside)
    if (M.teeth) g.add(buildTeeth(c, head, m, on))
    if (M.tongue || M.tongueOut) {
      const t = new Builder()
      const y = m.lo(0)
      const path = M.tongueOut
        ? spline([on(0, y + 0.05, -0.12), on(0, y + 0.035, 0.0), on(0, y - 0.01, 0.075), on(0, y - 0.09, 0.09), on(0, y - 0.17, 0.075)], 18)
        : spline([on(0, y + 0.06, -0.2), on(0, y + 0.055, -0.1), on(0, y + 0.035, -0.045)], 10)
      t.sweep(path, {
        radius: (s, a) => [(M.tongueOut ? 0.1 : m.w * 0.55) * (1 - 0.25 * s), 0.035 - (Math.sin(a) > 0 ? 0.014 * Math.exp(-((Math.cos(a) / 0.25) ** 2)) : 0)],
        up: (s) => V(0, 1, 0).lerp(V(0, 0.15, 1), M.tongueOut ? s : 0.2), seg: 22, caps: 6,
      })
      g.add(t.mesh(plastic('#d9575c', { roughness: 0.35, clearcoat: 0.6 })))
    }
  }

  // Lèvres
  const lips = new Builder()
  const n = 34
  const full = (q) => Math.pow(Math.max(0, 1 - q * q), 0.55)
  const up = steps(n).map((q) => on(q * m.w * 1.03, m.up(q) + m.lip * 0.5 * full(q), 0.004))
  const lo = steps(n).map((q) => on(q * m.w * 1.03, m.lo(q) - m.lip * 0.75 * full(q), 0.004))
  const bow = (q) => 1 + 0.16 * Math.exp(-(((Math.abs(q) - 0.2) / 0.14) ** 2)) - 0.14 * Math.exp(-((q / 0.09) ** 2))
  lips.sweep(up, {
    radius: (t) => { const q = t * 2 - 1; const v = 0.008 + m.lip * 0.66 * full(q) * bow(q); return [v, v * 0.95 + 0.006] },
    up: (t, i) => nAt(up[i]), seg: 14, caps: 4,
  })
  lips.sweep(lo, {
    radius: (t) => { const q = t * 2 - 1; const v = 0.008 + m.lip * 0.84 * full(q); return [v, v * 0.95 + 0.006] },
    up: (t, i) => nAt(lo[i]), seg: 14, caps: 4,
  })
  const gloss = c.lipColor ? 0.55 : 0.18
  const mesh = lips.mesh(skinMaterial(lipColorOf(c), { roughness: c.lipColor ? 0.32 : 0.45, clearcoat: gloss, clearcoatRoughness: 0.2, sheen: 0.2 }))
  g.add(mesh)
  if (!m.open) {
    // Trait entre les lèvres
    const line = steps(24).map((q) => on(q * m.w * 0.99, m.base(q), 0.022 + 0.012 * full(q)))
    const b = new Builder()
    b.sweep(line, { radius: (t) => [0.0075 * full(t * 2 - 1) + 0.002, 0.012], up: (t, i) => nAt(line[i]), seg: 6 })
    g.add(b.mesh(new THREE.MeshStandardMaterial({ color: mix(lipColorOf(c), '#1a0404', 0.8), roughness: 0.9 })))
  }
  return g
}

function buildTeeth(c, head, m, on) {
  const g = new THREE.Group()
  const { M } = m
  const white = c.teeth === 'natural' ? '#efe3c4' : '#fbfaf5'
  const enamel = plastic(white, { roughness: 0.2, clearcoat: 0.9, envMapIntensity: 0.8 })
  const grill = { gold: metal('#f0b93a'), silver: metal('#d9dee6'), diamond: metal('#e6eef8', { roughness: 0.1 }) }[c.teeth]
  const gold = metal('#f0b93a')
  const add = (row) => {
    let x = c.teeth === 'gap' ? 0.012 : 0
    const widths = row > 0 ? [0.062, 0.052, 0.054, 0.05, 0.05] : [0.044, 0.046, 0.05, 0.048, 0.046]
    widths.forEach((w, i) => {
      const cx = x + w / 2
      x += w
      if (cx > m.w * 0.95) return
      for (const d of [-1, 1]) {
        if (c.teeth === 'missing' && row > 0 && ((d === 1 && i === 1))) continue
        const q = clamp((d * cx) / m.w, -0.98, 0.98)
        const mid = m.base(q) + (M.up - M.lo) * 0.18
        const open = m.up(q) - m.lo(q)
        let a
        let z
        if (M.teeth === 'both') {
          a = row > 0 ? mid + 0.002 : m.lo(q) - 0.03
          z = row > 0 ? m.up(q) + 0.03 : mid - 0.002
          if (m.M.lo > 0.15) { a = row > 0 ? m.up(q) - 0.06 : m.lo(q) - 0.03; z = row > 0 ? m.up(q) + 0.03 : m.lo(q) + 0.035 }
        } else {
          z = m.up(q) + 0.03
          a = m.up(q) - (M.teeth === 'bite' ? open + 0.03 : Math.min(0.078, open * 0.62)) + (i > 1 ? 0.008 : 0)
        }
        const h = Math.max(0.02, z - a)
        const depth = M.teeth === 'bite' ? 0.02 : -0.05
        const p = on(d * cx, (a + z) / 2, 0)
        const base = on(d * cx, m.base(0), depth)
        p.z = Math.min(p.z + depth, base.z + 0.02) - Math.abs(q) * 0.035
        const geo = new RoundedBoxGeometry(w * 0.97, h, 0.045, 3, 0.012)
        const golden = c.teeth === 'goldTooth' && row > 0 && d === -1 && i === 2
        const tooth = new THREE.Mesh(geo, grill || (golden ? gold : enamel))
        tooth.position.copy(p)
        tooth.rotation.y = d * cx * 1.15
        tooth.receiveShadow = true
        g.add(tooth)
        if (c.teeth === 'diamond') {
          for (let k = 0; k < 2; k++) {
            const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 1), gem())
            s.position.copy(p).add(V(0, h * (0.02 - 0.24 * k) - 0.008, 0.024))
            g.add(s)
          }
        }
      }
    })
  }
  add(1)
  if (M.teeth === 'both') add(-1)
  return g
}

/* ---------- Pansements, sueur, larmes, poudre en relief ---------- */

function decal(head, cx, cy, w, h, rot, off, fn = head.sdf) {
  const b = new Builder()
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  b.grid(26, 14, (u, v, o) => {
    const a = (u * 2 - 1)
    const z = (v * 2 - 1)
    const ex = Math.abs(a) > 0.75 ? Math.sqrt(1 - ((Math.abs(a) - 0.75) / 0.25) ** 2) : 1
    const x = a * w
    const y = z * h * (0.15 + 0.85 * ex)
    const edge = Math.min(1, (1 - Math.abs(z)) * 5) * Math.min(1, (1 - Math.abs(a)) * 10)
    o.copy(head.front(cx + x * cos - y * sin, cy + x * sin + y * cos, off * edge - 0.004, fn))
  })
  return b
}

export function buildMarks(c, head) {
  const g = new THREE.Group()
  const has = (id) => c.marks.includes(id)
  const plaster = (x, y, w, h, rot) => {
    const tex = texture(canvas(256, 96, (ctx) => {
      ctx.fillStyle = '#e8b78e'
      ctx.fillRect(0, 0, 256, 96)
      ctx.fillStyle = '#f7e3cc'
      ctx.fillRect(88, 0, 80, 96)
      ctx.fillStyle = 'rgba(140,80,50,.5)'
      for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) for (const o of [12, 180]) {
        ctx.beginPath()
        ctx.arc(o + i * 10, 14 + j * 17, 2, 0, 7)
        ctx.fill()
      }
    }))
    g.add(decal(head, x, y, w, h, rot, 0.022).mesh(matte('#ffffff', { map: tex })))
  }
  if (has('plasterNose')) plaster(0, head.noseY + 0.13, 0.2, 0.05, 0)
  if (has('plasterCheek')) plaster(0.47, -0.27, 0.16, 0.052, -0.35)
  const drop = (x, y, s, long = 1.5) => {
    const p = head.front(x, y, 0.004)
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.026 * s, 18, 14),
      new THREE.MeshPhysicalMaterial({ color: '#d8f1ff', transparent: true, opacity: 0.72, roughness: 0.02, clearcoat: 1, envMapIntensity: 2.2 }),
    )
    m.position.copy(p)
    m.scale.set(1, long, 0.7)
    m.quaternion.setFromUnitVectors(V(0, 0, 1), head.normalOf(head.sdf, p.x, p.y, p.z))
    g.add(m)
  }
  if (has('sweat')) [[-0.45, 0.42, 1], [-0.55, 0.22, 1.3], [0.4, 0.5, 1.1], [0.6, 0.12, 0.9], [-0.2, 0.55, 0.8], [0.62, -0.2, 1.2], [-0.66, -0.15, 1]].forEach((a) => drop(...a))
  if (has('tears')) {
    for (const d of [-1, 1]) {
      const e = eyeShape(c, head, d)
      const y0 = head.eyeY + (e.arc ? -0.05 : e.bot(0))
      const pts = steps(12, 0, 1).map((t) => head.front(d * (head.eyeX + 0.03 + t * 0.05), y0 - t * 0.3, 0.002))
      const b = new Builder()
      b.sweep(pts, { radius: (t) => [0.02 + 0.012 * t, 0.012 + 0.008 * t], up: (t, i) => head.normalOf(head.sdf, pts[i].x, pts[i].y, pts[i].z) })
      g.add(b.mesh(new THREE.MeshPhysicalMaterial({ color: '#cfeeff', transparent: true, opacity: 0.62, roughness: 0.03, clearcoat: 1, envMapIntensity: 2 })))
    }
  }
  return g.children.length ? g : null
}

export function buildPowder(c, head, { low }) {
  if (c.powder === 'none') return null
  const r = rng(21)
  const y = head.noseBottom - 0.02
  const hairy = c.mustache !== 'none' || ['full', 'circle', 'long', 'viking', 'boxed', 'braided', 'short'].includes(c.beard)
  const spots = {
    hint: [[0, y, 0.09, 0.03, 70]],
    nose: [[0, y - 0.015, 0.12, 0.045, 300]],
    messy: [[0, y - 0.02, 0.15, 0.05, 420], [0.02, head.noseY - 0.02, 0.12, 0.07, 200], [0.2, y, 0.12, 0.05, 90]],
    tony: [[0, y - 0.02, 0.2, 0.06, 620], [0, head.noseY - 0.01, 0.14, 0.09, 420], [0, head.mouthY - 0.16, 0.2, 0.07, 260], [-0.25, y, 0.2, 0.08, 150], [0.27, y, 0.18, 0.08, 120]],
  }[c.powder]
  const list = []
  for (const [cx, cy, rx, ry, n] of spots) {
    for (let i = 0; i < (low ? n * 0.6 : n); i++) {
      const a = r() * 7
      const q = Math.sqrt(-2 * Math.log(1 - r() * 0.98)) * 0.5
      const x = cx + Math.cos(a) * q * rx
      const yy = cy + Math.sin(a) * q * ry
      const under = hairy && yy < y + 0.01 && yy > head.mouthY + 0.02
      list.push([head.front(x, yy, under ? 0.075 + r() * 0.012 : 0.002), 0.0035 + r() ** 3 * 0.011])
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.75, sheen: 1, sheenColor: new THREE.Color('#ffffff'), emissive: '#8a8a98', emissiveIntensity: 0.35 }), list.length)
  list.forEach(([p, s], i) => mesh.setMatrixAt(i, matrix(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, 0)), V(s, s, s))))
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return mesh
}

