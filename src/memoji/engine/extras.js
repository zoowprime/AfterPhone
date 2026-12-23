import * as THREE from 'three'
import { Builder, V, alignY, spline } from './geo'
import { DEG, dark, lerp, light, smooth } from './math'
import { canvas, cloth, gem, matte, metal, plastic, texture } from './materials'
import { eyeShape, mouthShape } from './face'
import { Paint } from './paint'
import { drawLogo, paisley } from './prints'

/* =========================================
   ACCESSOIRES — bouche (cigarette, joint, cigare…), masques,
   bijoux, casque audio, chaînes.
   ========================================= */

const sweep = (pts, radius, material, o = {}) => new Builder().sweep(pts, { radius, ...o }).mesh(material)

/* ---------- Dans la bouche ---------- */

const paperTex = (draw) => texture(canvas(256, 512, draw))

function roll(length, r0, r1, material, seg = 28) {
  // Cylindre le long de +Y : v = 0 côté bouche
  const b = new Builder()
  b.grid(seg + 1, 24, (u, v, o) => {
    const a = u * Math.PI * 2
    const r = lerp(r0, r1, v)
    o.set(Math.cos(a) * r, v * length, -Math.sin(a) * r)
  }, { wrap: true, flip: true })
  return b.mesh(material)
}

function ember(length, r, hot = '#ff5a1c') {
  const g = new THREE.Group()
  const ash = new THREE.Mesh(new THREE.SphereGeometry(r * 1.0, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({
    map: texture(canvas(128, 128, (ctx) => {
      ctx.fillStyle = '#8d8a88'
      ctx.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 420; i++) {
        const v = 40 + Math.random() * 180
        ctx.fillStyle = `rgba(${v},${v},${v},.7)`
        ctx.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 2 + Math.random() * 6)
      }
    })), roughness: 1,
    emissive: new THREE.Color(hot), emissiveIntensity: 1.6,
    emissiveMap: texture(canvas(128, 128, (ctx) => {
      ctx.fillStyle = '#1a0500'
      ctx.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = `rgba(255,${120 + Math.random() * 120},40,.75)`
        ctx.beginPath()
        ctx.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 7, 0, 7)
        ctx.fill()
      }
    })),
  }))
  ash.position.y = length
  ash.scale.y = 0.55
  g.add(ash)
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, r * 0.5, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#2a1610' }))
  ring.position.y = length - r * 0.2
  g.add(ring)
  return g
}

const ITEMS = {
  cigarette: () => {
    const g = new THREE.Group()
    const map = paperTex((ctx, w, h) => {
      ctx.fillStyle = '#fbfaf7'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#d99a4e'
      ctx.fillRect(0, h * 0.72, w, h * 0.28)
      ctx.fillStyle = 'rgba(255,240,200,.45)'
      for (let i = 0; i < 90; i++) ctx.fillRect(Math.random() * w, h * (0.73 + Math.random() * 0.27), 5, 4)
      ctx.fillStyle = '#c9a24a'
      ctx.fillRect(0, h * 0.705, w, 5)
    })
    g.add(roll(0.62, 0.043, 0.043, matte('#ffffff', { map })), ember(0.62, 0.043))
    return { object: g, length: 0.66, r: 0.043, smoke: 0.9 }
  },
  joint: () => {
    const g = new THREE.Group()
    const map = paperTex((ctx, w, h) => {
      ctx.fillStyle = '#f7f3ea'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = `rgba(120,120,70,${0.05 + Math.random() * 0.09})`
        ctx.beginPath()
        ctx.ellipse(Math.random() * w, Math.random() * h * 0.8, 10 + Math.random() * 22, 6 + Math.random() * 14, 1, 0, 7)
        ctx.fill()
      }
      ctx.strokeStyle = 'rgba(120,100,70,.35)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(w * 0.2, 0)
      ctx.lineTo(w * 0.75, h)
      ctx.stroke()
      ctx.fillStyle = 'rgba(200,180,140,.5)'
      ctx.fillRect(0, h * 0.86, w, h * 0.14)
    })
    g.add(roll(0.72, 0.034, 0.062, matte('#ffffff', { map })), ember(0.72, 0.062))
    return { object: g, length: 0.76, r: 0.036, smoke: 1.2 }
  },
  cone: () => {
    const g = new THREE.Group()
    const map = paperTex((ctx, w, h) => {
      ctx.fillStyle = '#e8d8b4'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(130,100,50,.3)'
      for (let i = 0; i < 40; i++) {
        ctx.beginPath()
        ctx.moveTo(0, i * 14)
        ctx.lineTo(w, i * 14 + 30)
        ctx.stroke()
      }
      ctx.fillStyle = '#4f9d3a'
      ctx.fillRect(0, h * 0.74, w, h * 0.06)
      ctx.fillStyle = '#d9c491'
      ctx.fillRect(0, h * 0.8, w, h * 0.2)
    })
    g.add(roll(0.92, 0.036, 0.115, matte('#ffffff', { map })), ember(0.92, 0.115))
    return { object: g, length: 1.0, r: 0.038, smoke: 1.9 }
  },
  blunt: () => {
    const g = new THREE.Group()
    const map = paperTex((ctx, w, h) => {
      ctx.fillStyle = '#6b4022'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 130; i++) {
        ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? '30,14,6' : '170,110,60'},.25)`
        ctx.lineWidth = 1 + Math.random() * 3
        const y = Math.random() * h
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.quadraticCurveTo(w / 2, y + 30, w, y + 60)
        ctx.stroke()
      }
    })
    g.add(roll(0.72, 0.052, 0.06, matte('#ffffff', { map })), ember(0.72, 0.06))
    return { object: g, length: 0.76, r: 0.052, smoke: 1.4 }
  },
  cigar: () => {
    const g = new THREE.Group()
    const map = paperTex((ctx, w, h) => {
      ctx.fillStyle = '#4b2814'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 160; i++) {
        ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? '20,8,3' : '140,84,44'},.22)`
        ctx.lineWidth = 1 + Math.random() * 4
        const y = Math.random() * h
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.quadraticCurveTo(w / 2, y + 40, w, y + 90)
        ctx.stroke()
      }
      ctx.fillStyle = '#c21f2b'
      ctx.fillRect(0, h * 0.62, w, h * 0.09)
      ctx.fillStyle = '#e8b53a'
      ctx.fillRect(0, h * 0.61, w, h * 0.015)
      ctx.fillRect(0, h * 0.705, w, h * 0.015)
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.arc((i + 0.5) * w * 0.25, h * 0.664, h * 0.026, 0, 7)
        ctx.fill()
      }
    })
    g.add(roll(0.74, 0.078, 0.092, matte('#ffffff', { map, roughness: 0.5 })), ember(0.74, 0.092, '#ff9a1c'))
    return { object: g, length: 0.8, r: 0.078, smoke: 1.6 }
  },
  pipe: () => {
    const g = new THREE.Group()
    const wood = plastic('#5a2c14', { roughness: 0.3 })
    g.add(sweep(spline([V(0, 0, 0), V(0, 0.32, 0.01), V(0, 0.56, -0.07), V(0, 0.68, -0.14)], 24), (t) => lerp(0.026, 0.055, t), plastic('#121214')))
    const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.13], [0.08, -0.12], [0.125, -0.05], [0.13, 0.06], [0.118, 0.17], [0.09, 0.175], [0.085, 0.1], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 32), wood)
    bowl.castShadow = true
    bowl.userData.upright = true
    bowl.position.set(0, 0.72, -0.12)
    g.add(bowl)
    return { object: g, length: 0.72, r: 0.028, smoke: 1.5, bowl }
  },
  vape: (c) => {
    const g = new THREE.Group()
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.42, 10, 28), plastic('#ffffff', {
      map: texture(canvas(64, 256, (ctx, w, h) => {
        const gr = ctx.createLinearGradient(0, 0, 0, h)
        gr.addColorStop(0, '#19c1ff')
        gr.addColorStop(0.5, '#a463ff')
        gr.addColorStop(1, '#ff2d8a')
        ctx.fillStyle = gr
        ctx.fillRect(0, 0, w, h)
      })),
    }))
    body.scale.z = 0.62
    body.position.y = 0.42
    body.castShadow = true
    g.add(body, roll(0.16, 0.03, 0.052, plastic('#1b1b20')))
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: '#9dff6a' }))
    led.position.set(0, 0.55, 0.074)
    g.add(led)
    return { object: g, length: 0.1, r: 0.03, smoke: 2.6, c }
  },
  toothpick: () => ({ object: roll(0.46, 0.013, 0.004, matte('#e2bd83')), length: 0.46, r: 0.012 }),
  lollipop: () => {
    const g = new THREE.Group()
    g.add(roll(0.42, 0.017, 0.017, matte('#ffffff')))
    return { object: g, length: 0.42, r: 0.017 }
  },
  straw: () => {
    const g = new THREE.Group()
    const map = paperTex((ctx, w, h) => {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#ff2d8a'
      ctx.lineWidth = 26
      for (let i = -4; i < 14; i++) {
        ctx.beginPath()
        ctx.moveTo(0, i * 60)
        ctx.lineTo(w, i * 60 + 120)
        ctx.stroke()
      }
    })
    g.add(roll(0.6, 0.032, 0.032, plastic('#ffffff', { map })))
    return { object: g, length: 0.6, r: 0.03 }
  },
  rose: () => {
    const g = new THREE.Group()
    const stem = roll(0.95, 0.017, 0.017, matte('#2f7d32'))
    stem.position.y = -0.4
    g.add(stem)
    const petal = plastic('#d11432', { roughness: 0.5, clearcoat: 0.2 })
    const b = new Builder()
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4
      const q = i / 14
      const R = 0.035 + q * 0.1
      b.grid(9, 7, (u, v, o) => {
        const s = (u - 0.5) * (1.7 - q * 0.4)
        const r = R * (0.45 + 0.62 * Math.sin(v * 1.7)) + (v > 0.8 ? (v - 0.8) * 0.12 * q : 0)
        o.set(Math.cos(a + s) * r, 0.55 + v * (0.2 - q * 0.05), Math.sin(a + s) * r)
      })
    }
    g.add(b.mesh(petal))
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 8), matte('#2f7d32'))
    leaf.scale.set(0.5, 1, 0.12)
    leaf.position.set(0.06, 0.3, 0)
    leaf.rotation.z = -0.8
    g.add(leaf)
    return { object: g, length: 0.1, r: 0.017, flat: true }
  },
  bill: () => {
    const map = paperTex((ctx, w, h) => {
      ctx.fillStyle = '#a9c79a'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#3f6b3a'
      ctx.lineWidth = 5
      ctx.strokeRect(12, 12, w - 24, h - 24)
      ctx.fillStyle = '#3f6b3a'
      ctx.font = '900 90px Georgia, serif'
      ctx.textAlign = 'center'
      for (const y of [120, 260, 400]) ctx.fillText('100', w / 2, y)
    })
    return { object: roll(0.52, 0.05, 0.05, matte('#ffffff', { map })), length: 0.52, r: 0.05, nose: true }
  },
  bubblegum: () => null,
}

export function buildSmoke(c, head) {
  const make = ITEMS[c.smoke]
  if (!make) return null
  const g = new THREE.Group()
  const m = mouthShape(c, head)
  if (c.smoke === 'bubblegum') {
    const p = head.front(0, m.base(0), 0.2, head.base)
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.27, 40, 30), new THREE.MeshPhysicalMaterial({ color: '#ff7db5', roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.93 }))
    s.position.copy(p)
    s.castShadow = true
    g.add(s)
    return g
  }
  const item = make(c)
  const side = c.smokeSide
  let p
  let dir
  if (item.nose) {
    // Paille à billet : dans la narine
    p = V(side * 0.07, head.noseBottom + 0.03, head.noseTip.z - 0.13)
    dir = V(side * 0.32, -0.75, 0.62).normalize()
  } else {
    const q = 0.42 * side
    const y = (m.up(q) + m.lo(q)) / 2
    p = head.front(q * m.w, y, 0, head.base)
    const n = head.normalOf(head.base, p.x, p.y, p.z)
    dir = n.clone().multiplyScalar(0.8).add(V(side * 0.62, -0.26, 0.12)).normalize()
    if (item.flat) dir = V(side, 0.05, 0.1).normalize()
    p.addScaledVector(n, item.flat ? 0.035 : 0.0)
    p.addScaledVector(dir, item.flat ? 0 : -0.045)
  }
  item.object.position.copy(p)
  item.object.quaternion.copy(alignY(dir))
  if (item.bowl) {
    // Le fourneau reste vertical
    item.bowl.quaternion.copy(item.object.quaternion).invert()
  }
  g.add(item.object)
  if (c.smoke === 'lollipop') {
    // La boule gonfle la joue
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.085, 22, 16), plastic('#ff2d55', { roughness: 0.08 }))
    s.position.copy(p).addScaledVector(dir, 0.045)
    g.add(s)
  }
  if (item.smoke) {
    const tip = p.clone().addScaledVector(dir, item.length)
    if (item.bowl) tip.copy(V(0, 0.72, -0.12).applyQuaternion(item.object.quaternion).add(p)).add(V(0, 0.18, 0))
    g.userData = { tip, smoke: item.smoke }
  }
  return g
}

/* ---------- Masques ---------- */

export function buildMask(c, head, { size }) {
  if (c.mask === 'none') return null
  const g = new THREE.Group()
  const w = size
  const cut = new Paint(head, w, '#000000')
  const F = (x, y) => cut.point(x, y)
  const fillAll = () => { cut.ctx.fillStyle = '#fff'; cut.ctx.fillRect(0, 0, cut.w, cut.h) }
  const holes = []
  const eyeHole = (k = 1.32, dy = 0) => {
    for (const d of [-1, 1]) {
      const pts = Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * Math.PI * 2
        return [d * head.eyeX + Math.cos(a) * 0.235 * k * 0.86, head.eyeY + dy + Math.sin(a) * 0.2 * k * 0.86]
      })
      holes.push(pts)
    }
  }
  const mouthHole = (sx = 0.36, sy = 0.17) => holes.push(Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2
    return [Math.cos(a) * sx, head.mouthY + Math.sin(a) * sy]
  }))
  const slit = () => holes.push(Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2
    const q = (v, p) => Math.sign(v) * Math.abs(v) ** p
    return [q(Math.cos(a), 0.55) * (head.eyeX + 0.26), head.eyeY + 0.045 + q(Math.sin(a), 0.6) * 0.23]
  }))
  const punch = () => {
    cut.ctx.fillStyle = '#000'
    for (const h of holes) cut.path(h.map(([x, y]) => F(x, y))).fill()
  }
  const shell = (h, material, push) => {
    const L = head.layer(typeof h === 'function' ? h : () => h, push)
    material.alphaMap = texture(cut.el, { srgb: false })
    material.alphaTest = 0.5
    material.side = THREE.DoubleSide
    const m = new THREE.Mesh(L.geometry, material)
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  const rims = (h, r, material) => {
    for (const pts of holes) {
      const p3 = pts.map(([x, y]) => head.front(x, y, h))
      g.add(sweep(p3, r, material, { closed: true, seg: 10 }))
    }
  }
  const type = c.mask
  if (type === 'balaclava' || type === 'ski') {
    fillAll()
    if (type === 'balaclava') { eyeHole(); mouthHole() } else slit()
    punch()
    const knit = cloth(c.maskColor, 'knit', [70, 34], 1.8)
    shell((u, v, p) => 0.05 + 0.02 * smooth(0.3, 1, p.y), knit)
    rims(0.05, 0.026, cloth(c.maskColor, 'knit', [2, 30], 2))
    g.userData.hides = { hair: c.hat === 'none', ears: true, beard: true, brows: true, mouth: type === 'ski' }
  } else if (type === 'bandana' || type === 'gaiter') {
    const tie = type === 'bandana'
    const top = (az) => (tie ? head.noseY + 0.13 - 0.0006 * az * 0.6 : head.noseY + 0.08) - Math.abs(az) * 0.0008
    const pts = []
    for (let az = -128; az <= 128; az += 4) pts.push(cut.polar(az, top(az) + 0.012 * Math.sin(az * 0.2)))
    pts.push([cut.w, cut.h], [0, cut.h])
    cut.ctx.fillStyle = '#fff'
    cut.path(pts).fill()
    const mat = tie
      ? matte('#ffffff', { map: texture(canvas(2048, 1024, (ctx, a, b) => paisley(ctx, a, b, c.maskColor, light(c.maskColor, 0.88)))), roughness: 0.8 })
      : cloth(c.maskColor, 'weave', [90, 40], 0.7)
    shell((u, v, p) => (p.y > head.noseY + 0.28 ? -1 : 0.045 + 0.016 * Math.sin(p.x * 13 + p.y * 7) * smooth(-0.2, -0.8, p.y) + 0.03 * smooth(0.1, 0.5, Math.abs(p.y - head.mouthY) < 0.3 ? 0.5 : 0)), mat, (p) => {
      const k = smooth(head.mouthY - 0.1, -1, p.y) * smooth(-0.3, 0.5, p.z)
      p.y -= k * (tie ? 0.34 * Math.exp(-((p.x / 0.5) ** 2)) + 0.06 : 0.12)
    })
    g.userData.hides = { mouth: true, beard: ['full', 'long', 'viking', 'braided', 'chinPuff'].includes(c.beard) ? false : true }
  } else if (type === 'surgical') {
    const y0 = head.noseY + 0.13
    cut.ctx.fillStyle = '#fff'
    cut.path([F(-0.3, y0 - 0.05), F(0, y0 + 0.02), F(0.3, y0 - 0.05), cut.polar(48, y0 - 0.2), cut.polar(50, -0.62), F(0.36, head.chinY + 0.02), cut.polar(0, -1.25), F(-0.36, head.chinY + 0.02), cut.polar(-50, -0.62), cut.polar(-48, y0 - 0.2)]).fill()
    const mat = matte(c.maskColor === '#17171b' ? '#a9d6e8' : c.maskColor, { roughness: 0.85 })
    shell((u, v, p) => 0.055 + 0.012 * Math.sin(p.y * 34) * smooth(0.02, -0.15, p.y) * smooth(-0.9, -0.7, p.y), mat)
    for (const d of [-1, 1]) for (const [y, ey] of [[y0 - 0.17, 0.16], [-0.6, -0.24]]) {
      const pts = Array.from({ length: 14 }, (_, i) => {
        const t = i / 13
        const az = lerp(47, 86, t) * DEG
        const Y = lerp(y, ey, t)
        const r = head.cast(0, Y, 0, Math.sin(az), 0, Math.cos(az), head.base)
        return V(d * Math.sin(az) * (r + 0.02), Y, Math.cos(az) * (r + 0.02))
      })
      g.add(sweep(pts, 0.011, matte('#ffffff')))
    }
    g.userData.hides = { mouth: true, beard: ['long', 'viking', 'braided', 'full'].includes(c.beard) ? false : true }
  } else {
    // Clown et hockey : masque rigide peint
    fillAll()
    const side = []
    cut.ctx.fillStyle = '#000'
    for (const s of [-1, 1]) {
      side.length = 0
      side.push(cut.polar(s * 74, 1.3), cut.polar(s * 66, 0.5), cut.polar(s * 64, -0.3), cut.polar(s * 54, -0.75), cut.polar(s * 34, -1.3), cut.polar(s * 130, -1.3), cut.polar(s * 130, 1.3))
      cut.path(side).fill()
    }
    cut.ctx.fillRect(0, 0, cut.w, cut.polar(0, 0.78)[1])
    eyeHole(1.12)
    if (type === 'clown') mouthHole(0.3, 0.12)
    punch()
    const art = new Paint(head, w, type === 'clown' ? '#fbf8f4' : '#efeadd')
    const { ctx } = art
    if (type === 'clown') {
      for (const d of [-1, 1]) {
        art.blob(d * head.eyeX, head.eyeY + 0.02, 0.33, 0.36, (a) => `rgba(20,80,190,${a})`, 0.95)
        art.blob(d * 0.5, -0.32, 0.17, 0.14, (a) => `rgba(230,30,40,${a})`, 0.9)
      }
      art.at(0, head.mouthY, (q) => {
        q.fillStyle = '#d5152a'
        q.beginPath()
        q.moveTo(-0.52, 0.17)
        q.bezierCurveTo(-0.3, 0.2, -0.12, 0.17, 0, 0.17)
        q.bezierCurveTo(0.12, 0.17, 0.3, 0.2, 0.52, 0.17)
        q.bezierCurveTo(0.4, -0.3, -0.4, -0.3, -0.52, 0.17)
        q.fill()
      })
    } else {
      ctx.fillStyle = '#141416'
      for (const [x, y] of [[0, 0.58], [-0.12, 0.5], [0.12, 0.5], [-0.24, 0.58], [0.24, 0.58], [0, 0.42], [-0.45, -0.28], [-0.36, -0.36], [-0.52, -0.4], [0.45, -0.28], [0.36, -0.36], [0.52, -0.4], [-0.2, -0.48], [-0.1, -0.48], [0, -0.48], [0.1, -0.48], [0.2, -0.48], [-0.15, -0.58], [-0.05, -0.58], [0.05, -0.58], [0.15, -0.58], [-0.1, -0.68], [0, -0.68], [0.1, -0.68]]) {
        art.at(x, y, (q) => { q.beginPath(); q.arc(0, 0, 0.026, 0, 7); q.fill() })
      }
      ctx.fillStyle = '#c4161f'
      for (const pts of [[[0, 0.38], [-0.09, 0.2], [0.09, 0.2]], [[-0.62, -0.1], [-0.42, -0.2], [-0.6, -0.25]], [[0.62, -0.1], [0.42, -0.2], [0.6, -0.25]]]) art.path(pts.map(([x, y]) => art.point(x, y))).fill()
    }
    shell(type === 'hockey' ? 0.075 : 0.045, plastic('#ffffff', { map: texture(art.el), roughness: 0.4, clearcoat: 0.4 }))
    if (type === 'clown') {
      const n = new THREE.Mesh(new THREE.SphereGeometry(0.17, 30, 22), plastic('#e0142c'))
      n.position.copy(head.noseTip).add(V(0, 0.0, 0.02))
      n.castShadow = true
      g.add(n)
    }
    g.userData.hides = { brows: true, beard: true, mouth: type === 'hockey' }
  }
  return g
}

/* ---------- Bijoux et accessoires ---------- */

export function buildExtras(c, head, { ears, hat }) {
  const g = new THREE.Group()
  const mt = metal(c.metal)
  const add = (geo, mat, pos, rot) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.copy(pos)
    if (rot) m.rotation.set(...rot)
    m.castShadow = true
    g.add(m)
    return m
  }

  // Boucles d'oreilles
  if (c.earring !== 'none' && !hat?.hidesEars && !['balaclava', 'ski'].includes(c.mask)) {
    for (const { d, at, k } of ears.userData.anchors) {
      if (c.earring === 'one' && d > 0) continue
      const lobe = at(0.0, -0.205, 0.05)
      const front = at(0.0, -0.205, 0.13).sub(lobe).normalize()
      const face = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), front)
      const hoop = (r, t, p = lobe) => {
        const m = add(new THREE.TorusGeometry(r, t, 14, 44), mt, p.clone().add(V(0, -r * 0.9, 0)))
        m.quaternion.setFromUnitVectors(V(0, 0, 1), V(d * 0.75, 0, 0.66).normalize())
      }
      const e = c.earring
      if (e === 'stud') add(new THREE.SphereGeometry(0.036, 18, 14), mt, lobe)
      if (e === 'pearl') add(new THREE.SphereGeometry(0.052, 22, 16), new THREE.MeshPhysicalMaterial({ color: '#f8f1e7', roughness: 0.18, clearcoat: 1, sheen: 1, iridescence: 0.5 }), lobe)
      if (e === 'diamond') {
        const s = add(new THREE.OctahedronGeometry(0.048, 1), gem(), lobe.clone().addScaledVector(front, 0.016))
        s.quaternion.copy(face)
        add(new THREE.TorusGeometry(0.05, 0.011, 8, 24), mt, lobe).quaternion.copy(face)
      }
      if (e === 'hoop' || e === 'one') hoop(0.082, 0.017)
      if (e === 'bigHoop') hoop(0.2, 0.018)
      if (e === 'double') { hoop(0.07, 0.014); hoop(0.052, 0.012, at(0.075, -0.15, 0.05)) }
      if (e === 'cross') {
        hoop(0.04, 0.01)
        const p = lobe.clone().add(V(0, -0.2, 0))
        add(new THREE.BoxGeometry(0.026, 0.2, 0.022), mt, p)
        add(new THREE.BoxGeometry(0.115, 0.026, 0.022), mt, p.clone().add(V(0, 0.035, 0)), [0, d * 0.7, 0])
      }
      if (e === 'tunnel') {
        add(new THREE.TorusGeometry(0.052, 0.017, 12, 30), mt, lobe.clone().addScaledVector(front, 0.012)).quaternion.copy(face)
        add(new THREE.CircleGeometry(0.046, 24), new THREE.MeshBasicMaterial({ color: '#0a0606' }), lobe.clone().addScaledVector(front, 0.014)).quaternion.copy(face)
      }
      if (e === 'industrial') {
        const a = at(-0.1, 0.19, 0.07)
        const b = at(0.13, 0.1, 0.07)
        g.add(sweep([a, a.clone().lerp(b, 0.5), b], 0.011 * k, mt))
        for (const p of [a, b]) add(new THREE.SphereGeometry(0.024, 14, 10), mt, p)
      }
    }
  }

  // Piercings
  const has = (id) => c.piercings.includes(id)
  const nz = head.noseHalf
  if (!['balaclava', 'ski', 'bandana', 'gaiter', 'surgical', 'clown', 'hockey'].includes(c.mask)) {
    if (has('noseRing')) {
      const p = V(nz * 0.86, head.noseBottom + 0.04, head.noseTip.z - 0.11)
      add(new THREE.TorusGeometry(0.064, 0.017, 12, 34, Math.PI * 1.75), mt, p, [0.1, 0.9, -0.5])
    }
    if (has('noseStud')) add(new THREE.SphereGeometry(0.032, 14, 10), mt, head.front(-nz * 0.8, head.noseY - 0.01, 0.006))
    if (has('septum')) {
      const p = V(0, head.noseBottom + 0.012, head.noseTip.z - 0.09)
      add(new THREE.TorusGeometry(0.06, 0.017, 12, 30, Math.PI * 1.7), mt, p.add(V(0, -0.02, 0.02)), [-0.35, 0, Math.PI * 0.65])
      for (const d of [-1, 1]) add(new THREE.SphereGeometry(0.027, 12, 10), mt, p.clone().add(V(d * 0.026, -0.044, 0.018)))
    }
    if (has('lip')) {
      const m = mouthShape(c, head)
      const p = head.front(-m.w * 0.5, m.lo(-0.5) - m.lip * 0.9, 0.035, head.base)
      add(new THREE.TorusGeometry(0.056, 0.016, 12, 30), mt, p, [0, 1.2, 0])
    }
    if (has('labret')) {
      const m = mouthShape(c, head)
      add(new THREE.SphereGeometry(0.032, 14, 10), mt, head.front(0, m.lo(0) - m.lip * 2.6, 0.012, head.base))
    }
  }
  if (has('brow')) {
    const e = eyeShape(c, head, 1)
    for (const y of [0.31, 0.17]) add(new THREE.SphereGeometry(0.03, 14, 10), mt, head.front(head.eyeX + 0.17, e.place(0, y)[1], 0.03, head.base))
  }
  if (has('bridge')) for (const d of [-1, 1]) add(new THREE.SphereGeometry(0.03, 14, 10), mt, head.front(d * 0.09, head.eyeY + 0.09, 0.008))

  /* Accessoires libres */
  const on = (id) => c.extras.includes(id)
  const around = (y, off, a, z, n = 40) => Array.from({ length: n }, (_, i) => {
    const t = lerp(a, z, i / (n - 1)) * DEG
    const dir = V(Math.sin(t), Math.cos(t), 0)
    const r = head.cast(0, 0.1, -0.02, dir.x, dir.y, 0, head.base)
    return V(dir.x * (r + off), 0.1 + dir.y * (r + off), y)
  })
  const phones = (neck) => {
    const shellM = plastic(c.frameColor)
    const pad = matte('#19191c', { roughness: 0.7 })
    const h = new THREE.Group()
    const hatK = c.hat !== 'none' ? 0.17 : c.hair === 'afro' ? 0.34 : c.hair === 'bigAfro' ? 0.5 : 0.13
    const band = around(-0.02, hatK, -82, 82)
    h.add(sweep(band, () => [0.065, 0.026], shellM, { up: (t, i) => V(band[i].x, band[i].y - 0.1, 0).normalize() }))
    h.add(sweep(band.slice(8, 32).map((p) => p.clone().multiplyScalar(0.985)), () => [0.055, 0.03], pad, { up: (t, i) => V(band[i + 8].x, band[i + 8].y - 0.1, 0).normalize() }))
    for (const d of [-1, 1]) {
      const p = V(d * (head.earX + 0.17), -0.03, 0.0)
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.255, 0.13, 40), shellM)
      cup.rotation.z = -d * Math.PI / 2
      cup.position.copy(p).add(V(d * 0.06, 0, 0))
      cup.castShadow = true
      const soft = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 16, 40), pad)
      soft.rotation.y = Math.PI / 2
      soft.position.copy(p).add(V(-d * 0.03, 0, 0))
      soft.castShadow = true
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.17, 40), matte('#ffffff', { map: texture(canvas(256, 256, (ctx) => {
        ctx.fillStyle = dark(c.frameColor, 0.25)
        ctx.fillRect(0, 0, 256, 256)
        const l = canvas(256, 256, (q) => drawLogo(q, 'as', light(c.frameColor, 0.75), 256))
        ctx.drawImage(l, 56, 56, 144, 144)
      })) }))
      disc.rotation.y = d * Math.PI / 2
      disc.position.copy(p).add(V(d * 0.127, 0, 0))
      h.add(cup, soft, disc)
    }
    if (neck) {
      h.position.set(0, -0.98, 0.1)
      h.rotation.x = 2.3
      h.scale.setScalar(0.82)
    }
    g.add(h)
  }
  if (on('headphones')) phones(false)
  if (on('neckphones')) phones(true)
  if (on('airpods')) for (const { at } of ears.userData.anchors) {
    const p = at(-0.04, -0.05, 0.05)
    add(new THREE.SphereGeometry(0.058, 20, 16), plastic('#ffffff'), p)
    const e = at(-0.075, -0.2, 0.075)
    g.add(sweep([p, p.clone().lerp(e, 0.5), e], 0.024, plastic('#ffffff')))
  }
  if (on('earpiece')) {
    const { at } = ears.userData.anchors[1]
    const p = at(-0.04, -0.04, 0.05)
    add(new THREE.SphereGeometry(0.045, 16, 12), matte('#111114'), p)
    const pts = []
    const s = spline([p, at(0.06, -0.25, 0.05), at(0.04, -0.42, 0), at(0.0, -0.75, -0.1)], 90)
    s.forEach((q, i) => pts.push(q.add(V(Math.cos(i * 0.75) * 0.022, 0, Math.sin(i * 0.75) * 0.022))))
    g.add(sweep(pts, 0.011, plastic('#e9e4da'), { seg: 6 }))
  }
  for (const [id, idx] of [['cigEar', 1], ['penEar', 0]]) {
    if (!on(id)) continue
    const { at } = ears.userData.anchors[idx]
    const a = at(-0.42, 0.2, 0.1)
    const b = at(0.24, 0.27, 0.02)
    const dir = b.clone().sub(a).normalize()
    const o = id === 'cigEar'
      ? roll(0.56, 0.036, 0.036, matte('#ffffff', { map: paperTex((ctx, w, h) => { ctx.fillStyle = '#d99a4e'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#fbfaf7'; ctx.fillRect(0, h * 0.3, w, h * 0.7) }) }))
      : roll(0.66, 0.032, 0.032, plastic('#f2b01e'), 6)
    o.position.copy(a)
    o.quaternion.copy(alignY(dir))
    g.add(o)
    if (id === 'penEar') {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 12), matte('#e6c08f'))
      tip.position.copy(a).addScaledVector(dir, -0.045)
      tip.quaternion.copy(alignY(dir.clone().negate()))
      g.add(tip)
    }
  }
  const neckRing = (rx, y0, drop, n) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    return V(Math.sin(a) * rx, y0 - drop * Math.max(0, Math.cos(a)) ** 2, Math.cos(a) * rx * 0.92 - 0.02)
  })
  if (on('chain')) {
    const pts = neckRing(0.62, -0.92, 0.28, 58)
    const link = new THREE.TorusGeometry(0.052, 0.017, 10, 22)
    const m = new THREE.InstancedMesh(link, mt, pts.length)
    pts.forEach((p, i) => {
      const t = pts[(i + 1) % pts.length].clone().sub(p).normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), t).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), i % 2 ? 0.55 : -0.95))
      m.setMatrixAt(i, new THREE.Matrix4().compose(p, q, V(1.25, 0.9, 1)))
    })
    m.castShadow = true
    m.frustumCulled = false
    g.add(m)
  }
  if (on('pearls')) {
    const pearl = new THREE.MeshPhysicalMaterial({ color: '#f8f1e7', roughness: 0.18, clearcoat: 1, sheen: 1 })
    const pts = neckRing(0.56, -0.92, 0.16, 38)
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 18, 14), pearl, pts.length)
    pts.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)))
    m.frustumCulled = false
    g.add(m)
  }
  if (on('flower')) {
    const p = V(head.earX * 0.86, 0.36, 0.3)
    const q = V(0.68, 0.25, 0.7).normalize()
    const f = new THREE.Group()
    const b = new Builder()
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      b.grid(11, 9, (u, v, o) => {
        const s = (u * 2 - 1) * 0.6 * Math.sin(Math.pow(v, 0.7) * Math.PI * 0.92 + 0.05)
        const r = v * 0.24
        o.set(Math.cos(a + s) * r, 0.05 * Math.sin(v * 3) + 0.02 * (1 - s * s), Math.sin(a + s) * r)
      }, { flip: true })
    }
    f.add(b.mesh(plastic('#ff4f9a', { roughness: 0.5, clearcoat: 0.2 })))
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), matte('#ffd23c'))
    core.position.y = 0.04
    f.add(core)
    f.position.copy(p).addScaledVector(q, 0.13)
    f.quaternion.copy(alignY(q))
    g.add(f)
  }
  const topY = head.skull.y + head.skull.ry
  if (on('halo')) {
    add(new THREE.TorusGeometry(0.46, 0.045, 18, 70), new THREE.MeshStandardMaterial({ color: '#ffe27a', emissive: '#ffc72e', emissiveIntensity: 1.1, roughness: 0.3 }), V(0, topY + 0.34, -0.1), [Math.PI / 2 - 0.12, 0, 0])
  }
  if (on('horns')) for (const d of [-1, 1]) {
    const a = head.scalp(d * 38 * DEG, 52 * DEG, -0.02)
    const pts = spline([a, a.clone().add(V(d * 0.14, 0.16, 0.05)), a.clone().add(V(d * 0.16, 0.36, 0.04)), a.clone().add(V(d * 0.04, 0.52, 0.02))], 22)
    g.add(sweep(pts, (t) => 0.105 * (1 - t * 0.93) * (1 + 0.05 * Math.sin(t * 50)), plastic('#b3121f', { roughness: 0.35 }), { seg: 18 }))
  }
  return g.children.length ? g : null
}

