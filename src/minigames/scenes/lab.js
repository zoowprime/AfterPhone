import * as THREE from 'three'
import { box, cyl, group, lathe, mesh, put, rock, scatter } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains, pour, smoke } from '../engine/fx'
import { beaker, bottle, graduations, labSet, labelTexture, mortar, pestle, powderBed, ringPool, wrap } from '../engine/props'
import { V, clamp, damp, lerp, noise, rng, smooth } from '../engine/util'
import { drawn } from '../engine/textures'

/* LABORATOIRE DE L'HÔPITAL — broyage, dosage, mélange */

const mixC = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t)

function bench(rig) {
  rig.mood('lab', { intensity: 0.75 })
  rig.worktop(box(26, 0.4, 9, M.plastic('#2a3136', 0.28), { at: [0, -0.2, -0.8], r: 0.08 }))
  rig.lamp('#bfe6ff', 14, [5, 4, -3], 16)
}

/* ---------- 1. Broyage ---------- */

export function grindScene(colors, { style = 'lab', name = 'Principe actif' } = {}) {
  return (rig) => {
    const leaves = style === 'coca'
    const coca = leaves || style === 'rocks' // labo clandestin
    if (coca) {
      rig.mood('clandestin', { intensity: 0.7 })
      rig.worktop(box(26, 0.4, 9, M.steelTop(), { at: [0, -0.2, -0.8], r: 0.08 }))
    } else bench(rig)
    rig.view([0, 5.1, 7.4], [0, 0.95, 0], 31)
    rig.key({ color: coca ? '#e6fbff' : '#fffaf2', power: 3.2, at: [-4, 8, 4.5], span: 5 })
    const glove = M.nitrile(coca ? '#1c1f24' : '#2c62c9')
    const body = coca ? M.stone('#8d9194', '#3d4144', 2) : M.porcelain()
    rig.add(mortar(body, { r: 1.15 }))

    // Contenu : morceaux qui se cassent, poudre qui monte
    const powderMat = new THREE.MeshStandardMaterial({ color: colors[0], roughness: 0.95 })
    const bed = powderBed(0.94, powderMat, 0.05, 3)
    rig.add(bed)
    const r = rng(12)
    const N = leaves ? 110 : 64
    const seeds = Array.from({ length: N }, (_, i) => {
      const a = i * 2.399
      const d = Math.sqrt((i + 0.5) / N) * 0.74
      return { a, d, y: r() * 0.12, rot: [r() * 6, r() * 6, r() * 6], s: 0.07 + r() * 0.075, brk: r() * 0.85, kick: 0 }
    })
    const leafGeo = () => {
      const s = new THREE.Shape()
      s.moveTo(0, -1.5)
      s.bezierCurveTo(1, -0.8, 0.9, 0.7, 0, 1.6)
      s.bezierCurveTo(-0.9, 0.7, -1, -0.8, 0, -1.5)
      const g = new THREE.ShapeGeometry(s, 8)
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.45 + p.getY(i) ** 2 * 0.12)
      g.computeVertexNormals()
      return g
    }
    const chunkMat = leaves ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, side: THREE.DoubleSide }) : new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.4, clearcoat: 0.4 })
    const chunks = scatter(leaves ? leafGeo() : rock(4, 0.4, 1, true), chunkMat, N, (i) => ({ color: leaves ? ['#5f7f34', '#7f9a48', '#4a6a2a'][i % 3] : `#${mixC(colors[1], colors[0], (i % 5) / 5).getHexString()}` }))
    rig.add(chunks)

    // Pilon tenu par la main droite
    const tool = hold('grip', pestle(coca ? M.stone('#8d9194', '#3d4144', 2) : M.porcelain()), { at: 1.3, roll: 2.5, glove, sleeve: coca ? ['#3a4046', '#1e2226'] : undefined })
    rig.add(tool)

    // Autour : flacon, spatule, balance de paillasse
    if (!coca) {
      const b = bottle({ r: 0.55, h: 1.7, label: labelTexture(name, 'Usage hospitalier') })
      b.position.set(-3, 0, -1.4)
      b.rotation.y = 0.25
      rig.add(b)
      rig.add(group(box(0.16, 0.03, 1.6, M.metal()), mesh(new THREE.SphereGeometry(0.16, 20, 10), M.metal(), { scale: [1, 0.25, 1.7], at: [0, 0.02, 0.9] })).translateX(-2.2).translateY(0.05).translateZ(1.5).rotateY(0.7))
      rig.add(cyl(0.8, 0.8, 0.06, M.metal('#e3e8ea', 0.3), { at: [3.1, 0.05, -1.3] }))
      rig.add(scatter(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 20), M.plastic('#f6f3ec', 0.5), 14, (i) => ({ at: [3.1 + Math.cos(i * 2.4) * 0.12 * Math.sqrt(i), 0.12 + (i % 3) * 0.05, -1.3 + Math.sin(i * 2.4) * 0.12 * Math.sqrt(i)], rot: [i % 4 ? 0 : 0.4, 0, i % 3 ? 0 : 0.3], color: colors[0] })))
    } else {
      if (leaves) rig.add(scatter(leafGeo(), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), 46, (i) => ({ at: [-3 + (r() - 0.5) * 2.1, 0.05 + r() * 0.35, -0.6 + (r() - 0.5) * 2], rot: [-1.5 + (r() - 0.5), r(), r() * 6], scale: 0.17, color: ['#5f7f34', '#7f9a48', '#4a6a2a'][i % 3] })))
      const can = bottle({ r: 0.6, h: 1.8, glass: M.plastic('#e9ecee'), cap: '#b4261c' })
      can.position.set(3.1, 0, -1.5)
      rig.add(can)
    }
    rig.backdrop((s) => labSet(s, coca ? { wall: '#3a4a50', shelf: '#6f7a7e' } : {}), { blur: 3 })

    const dust = smoke(rig, 40)
    const bits = grains(rig, rock(2, 0.4, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), 120)
    const setRings = ringPool(rig, 6, 1.2, 0.018)
    let fine = 0
    let lift = 0
    const tip = V(0.05, 0.62, 0.05)
    const powder = leaves ? '#a9b27a' : colors[0]
    return {
      // Un coup : poussière, éclats, recul
      hit(power) {
        rig.shake(0.35 * power)
        for (const s of seeds) s.kick = r() * power
        for (let i = 0; i < 12 * power; i++) {
          const a = r() * 6.28
          bits.emit({ at: [Math.cos(a) * 0.3, 0.75, Math.sin(a) * 0.3], vel: [Math.cos(a) * (0.6 + r()), 1.6 + r() * 1.8, Math.sin(a) * (0.6 + r())], size: 0.018 + r() * 0.03, color: powder, life: 0.9 })
        }
        for (let i = 0; i < 4; i++) dust.emit({ at: [(r() - 0.5) * 0.8, 0.95, (r() - 0.5) * 0.6], vel: [(r() - 0.5) * 0.4, 0.45 + r() * 0.3, (r() - 0.5) * 0.3], size: 0.7, grow: 1.4, alpha: 0.3 * power, color: powder })
      },
      update({ progress, hitAge, idle, rings }, dt) {
        fine = damp(fine, progress, 4, dt)
        bed.position.y = 0.42 + fine * 0.2
        bed.scale.setScalar(0.72 + fine * 0.2)
        powderMat.color.copy(mixC(mixC(powder, '#6b5a48', 0.45).getStyle(), powder, 0.25 + fine * 0.75))
        seeds.forEach((s, i) => {
          s.kick = damp(s.kick, 0, 9, dt)
          const left = clamp((s.brk + 0.18 - fine) * 5)
          const y = 0.5 + s.d * s.d * 0.42 + s.y + fine * 0.1 + s.kick * 0.16
          const k = s.s * left * (leaves ? 1.25 : 1)
          put(chunks, i, [Math.cos(s.a) * s.d, y, Math.sin(s.a) * s.d], [s.rot[0] + s.kick, s.rot[1], s.rot[2]], Math.max(0.0001, k))
        })
        // Descente nette au coup, remontée souple, puis cercles d'écrasement
        const down = hitAge < 70 ? smooth(hitAge / 70) : 1 - smooth((hitAge - 170) / 330)
        lift = damp(lift, idle ? 0.35 : 1, 6, dt)
        const swirl = rig.time * 5
        const press = hitAge < 260 && hitAge > 60 ? 0.1 : 0.03
        tool.position.set(tip.x + Math.cos(swirl) * press, tip.y + (1 - down) * 0.85 * lift, tip.z + Math.sin(swirl) * press)
        tool.rotation.set(0.2 + noise(rig.time * 0.8) * 0.06, 0, -0.26 + (1 - down) * 0.07)
        setRings(rings.map((o) => ({ ...o, at: [0, 1.21, 0] })))
        dust.step(dt)
        bits.step(dt)
      },
    }
  }
}

/* ---------- 2. Dosage ---------- */

export function doseScene(colors, { name = 'Solution' } = {}) {
  return (rig) => {
    bench(rig)
    rig.view([0.65, 3.3, 10], [0.6, 2.35, 0], 31)
    rig.key({ color: '#fffaf2', power: 3, at: [-4, 7, 5], span: 5 })
    const X = -1.35
    const R = 0.42
    const Y0 = 0.32
    const TH = 3
    const tube = group(
      lathe([[0, 0], [0.86, 0], [0.88, 0.05], [0.8, 0.12], [0.3, 0.2], [0, 0.2]], M.glass('#cfe9ef', 0.3, 0.8)),
      beaker(R, TH + 0.55, { lip: 0.07 }).translateY(0.18),
      graduations(R + 0.006, TH, Y0 + TH / 2, { turn: -0.75 }),
    )
    tube.position.x = X
    rig.add(tube)
    const liq = M.liquid(colors[1], 0.95)
    const column = cyl(R - 0.05, R - 0.05, 1, liq, { at: [X, Y0, 0], cast: false })
    column.renderOrder = 2
    const top = mesh(new THREE.CircleGeometry(R - 0.05, 40), new THREE.MeshPhysicalMaterial({ color: colors[0], roughness: 0.08, clearcoat: 1 }), { rot: [-Math.PI / 2, 0, 0], cast: false })
    top.renderOrder = 3
    rig.add(column, top)

    // Zone visée : bague lumineuse autour du verre
    const zoneMat = M.glow('#3fe0c5', 0.9, { side: THREE.DoubleSide, opacity: 0.35 })
    const zone = cyl(R + 0.03, R + 0.03, 1, zoneMat, { at: [X, 1, 0], open: true, cast: false })
    zone.renderOrder = 7
    const edges = [0, 1].map(() => mesh(new THREE.TorusGeometry(R + 0.035, 0.014, 10, 64), M.glow('#3fe0c5', 2.2), { rot: [Math.PI / 2, 0, 0], cast: false }))
    rig.add(zone, ...edges)

    // Flacon versé à la main : le pivot est le bec
    const flask = bottle({ r: 0.62, h: 2, cap: null, label: labelTexture(name, 'Solution mère', '#8a3b12') })
    flask.position.set(0, -2, 0)
    flask.rotation.y = 2.5
    const palm = hold('cup', null, { glove: M.nitrile(), at: 0 })
    palm.scale.setScalar(1.12)
    palm.position.set(-0.75, -1.35, 0.78)
    palm.rotation.set(0.1, 0, -1.3)
    const pouring = group(flask, palm)
    const lipAt = V(X + 0.34, 4.12, 0)
    rig.add(pouring)
    const stream = pour(rig, M.liquid(colors[1], 0.9), { r: 0.055 })
    const drops = grains(rig, new THREE.SphereGeometry(1, 10, 8), M.liquid(colors[1], 0.95), 60)
    const bubbles = scatter(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.45 }), 24, () => ({}), { cast: false })
    bubbles.renderOrder = 5
    rig.add(bubbles)
    const bub = Array.from({ length: 24 }, (_, i) => ({ y: 0, a: i * 2.4, d: (i % 5) / 6, s: 0, v: 0.6 + (i % 7) * 0.12 }))
    let nb = 0

    // Autour
    rig.add(group(box(1.7, 0.06, 1.2, M.metal('#dfe5e8', 0.3), { at: [2.6, 0.03, -1.6] })))
    const b2 = bottle({ r: 0.42, h: 1.2, glass: M.glass('#dff2f6', 0.16, 0.7), fill: colors[0], cap: '#2c62c9' })
    b2.position.set(3.4, 0, -1.7)
    rig.add(b2)
    rig.backdrop((s) => labSet(s), { blur: 3 })
    let tilt = 0.55
    let level = 0
    return {
      tube: { x: X, y0: Y0, h: TH, r: R },
      update({ g, zone: z, width, holding, inside, idle }, dt) {
        level = lerp(level, g, 1 - Math.exp(-30 * dt))
        const h = Math.max(0.004, level * TH)
        column.scale.y = h
        column.position.y = Y0 + h / 2
        top.position.set(X, Y0 + h + 0.002 + (holding ? Math.sin(rig.time * 30) * 0.006 : 0), 0)
        const zh = width * TH
        zone.visible = edges[0].visible = edges[1].visible = !idle
        zone.scale.y = zh
        zone.position.y = Y0 + z * TH
        edges[0].position.set(X, Y0 + z * TH + zh / 2, 0)
        edges[1].position.set(X, Y0 + z * TH - zh / 2, 0)
        zoneMat.opacity = inside ? 0.42 : 0.2
        zoneMat.color.set(inside ? '#3fe0c5' : '#9fe8dc')
        tilt = damp(tilt, holding ? 1.82 : 1.18, 13, dt)
        pouring.position.copy(lipAt).add(V(0.12 - (tilt - 1.18) * 0.18, 0.12 - (tilt - 1.18) * 0.06, 0))
        pouring.rotation.z = tilt + noise(rig.time * 1.1) * 0.03
        const lip = V(-0.2, -0.02, 0).applyEuler(pouring.rotation).add(pouring.position)
        const bottom = Y0 + h
        const end = stream.update(holding, lip, -0.32, 0, bottom, rig.time, dt)
        if (holding) {
          if (Math.random() < dt * 26) drops.emit({ at: [end.x, bottom + 0.03, 0], vel: [(Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 0.7], size: 0.02 + Math.random() * 0.018, life: 0.32, floor: bottom })
          if (Math.random() < dt * 24) {
            const b = bub[nb++ % bub.length]
            b.y = Math.max(Y0, bottom - 0.5 - Math.random() * 0.5)
            b.s = 0.02 + Math.random() * 0.03
          }
        }
        bub.forEach((b, i) => {
          if (b.s > 0) b.y += b.v * dt
          if (b.y > bottom - 0.03) b.s = 0
          put(bubbles, i, [X + Math.cos(b.a) * b.d * R, b.y, Math.sin(b.a) * b.d * R], [0, 0, 0], b.s || 0.0001)
        })
        drops.step(dt)
      },
    }
  }
}

/* ---------- 3. Mélange (bécher sur agitateur, ou bol de l'établi) ---------- */

export function stirScene(colors, { style = 'lab', name = '', note = 'Phase aqueuse' } = {}) {
  return (rig) => {
    const shop = style === 'bowl'
    if (shop) {
      rig.mood('clandestin', { intensity: 0.75 })
      rig.worktop(box(26, 0.4, 12, M.steelTop(), { at: [0, -0.2, -1], r: 0.08 }))
    } else {
      bench(rig)
      rig.worktop(box(26, 0.4, 5, M.plastic('#2a3136', 0.28), { at: [0, -0.21, 4], r: 0.08 }))
    }
    const X = shop ? 0 : 1.1
    rig.view([X, 7.6, 5.4], [X + 0.05, 0.75, 0.1], 31)
    rig.key({ color: '#fffaf2', power: 3.1, at: [-4, 8, 2.5], span: 5 })
    const R = 1.5
    const Y = shop ? 1.02 : 1.62
    if (shop) {
      rig.add(lathe([[0, 0], [0.8, 0], [0.86, 0.05], [1.2, 0.4], [1.62, 1.05], [1.8, 1.5], [1.86, 1.52], [1.84, 1.56], [1.74, 1.54], [1.56, 1.08], [1.14, 0.46], [0.7, 0.14], [0, 0.12]], M.metal(), { soft: 80 }))
      rig.add(group(cyl(0.34, 0.4, 0.9, M.plastic('#eef0f1'), { at: [3, 0.45, -1.4] }), wrap(0.375, 0.5, 0.45, labelTexture('COUPE', 'Poudre neutre', '#5b6468'), 2.4, 0.2).translateX(3).translateZ(-1.4)))
      rig.add(scatter(new THREE.BoxGeometry(0.7, 0.02, 0.9), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.4, roughness: 0.1, clearcoat: 1 }), 7, (i) => ({ at: [-3.1 + i * 0.05, 0.03 + i * 0.03, -0.9 + i * 0.05], rot: [0, i * 0.4, 0] })))
    } else {
      // Agitateur : boîtier, plaque céramique, molette et écran
      rig.add(box(4.3, 0.62, 4.6, M.plastic('#e6eaeb', 0.35), { at: [0, 0.31, 0.25], r: 0.16 }))
      rig.add(cyl(1.85, 1.85, 0.12, M.porcelain('#f7f7f4'), { at: [0, 0.68, 0], seg: 72 }))
      rig.add(cyl(0.3, 0.34, 0.2, M.plastic('#22282c'), { at: [1.45, 0.72, 2.05] }))
      const lcd = drawn(256, 96, (c) => {
        c.fillStyle = '#0b2a22'
        c.fillRect(0, 0, 256, 96)
        c.fillStyle = '#6dffd6'
        c.font = '700 52px monospace'
        c.fillText('42.0°C', 26, 66)
      })
      rig.add(mesh(new THREE.PlaneGeometry(1.1, 0.42), new THREE.MeshBasicMaterial({ map: lcd }), { rot: [-Math.PI / 2, 0, 0], at: [-1.2, 0.63, 2.1], cast: false }))
      const glassB = beaker(R + 0.08, 1.75, { lip: 0.1, wall: 0.07 })
      glassB.position.y = 0.74
      rig.add(glassB)
      const v = bottle({ r: 0.5, h: 1.5, label: labelTexture(name || 'Solvant', note) })
      v.position.set(-3.3, 0, -1.3)
      rig.add(v)
    }

    // Surface : creux du tourbillon, traînées de couleur qui se fondent
    const NR = 40
    const NA = 128
    const g = new THREE.PlaneGeometry(1, 1, NA, NR)
    const pos = g.attributes.position
    const col = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3)
    g.setAttribute('color', col)
    const polar = []
    for (let i = 0; i < pos.count; i++) polar.push([(0.5 - pos.getX(i)) * Math.PI * 2, (0.5 - pos.getY(i)) * (shop ? 1.52 : R)])
    const surfMat = shop ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }) : new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })
    const surf = mesh(g, surfMat, { at: [0, Y, 0], cast: false })
    surf.frustumCulled = false
    rig.add(surf)
    if (!shop) rig.add(cyl(R, R, 0.86, M.liquid(colors[1], 0.92), { at: [0, Y - 0.45, 0], open: true, cast: false }))
    const lumps = shop ? scatter(rock(3, 0.3, 1), new THREE.MeshStandardMaterial({ roughness: 0.95 }), 90, (i) => ({ color: colors[i % 2] })) : null
    if (lumps) rig.add(lumps)
    const foam = shop ? null : scatter(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, roughness: 0.05 }), 70, () => ({}), { cast: false })
    if (foam) rig.add(foam)

    const rod = shop
      ? group(cyl(0.075, 0.09, 2.5, M.wood(), { at: [0, 1.5, 0] }), mesh(new THREE.SphereGeometry(0.34, 24, 14), M.wood(), { scale: [0.8, 1.15, 0.3], at: [0, 0.25, 0] }))
      : group(cyl(0.065, 0.065, 3.6, M.glass('#e8fbff', 0.4, 0.9), { at: [0, 1.8, 0], seg: 20 }), mesh(new THREE.SphereGeometry(0.075, 14, 10), M.glass('#e8fbff', 0.4, 0.9)))
    const tool = hold('pen', rod, { at: shop ? 1.9 : 2.2, roll: 0.5, glove: M.nitrile(shop ? '#1c1f24' : '#2c62c9'), sleeve: shop ? ['#3a4046', '#1e2226'] : undefined })
    rig.add(tool)
    rig.backdrop((s) => (shop ? labSet(s, { wall: '#3a4a50', shelf: '#6f7a7e' }) : labSet(s)), { blur: 3 })
    const splash = grains(rig, new THREE.SphereGeometry(1, 8, 6), shop ? new THREE.MeshStandardMaterial({ color: colors[0], roughness: 0.95 }) : M.liquid(colors[1], 0.95), 50)
    const setRings = ringPool(rig, 1, Y + 0.05, 0.012)
    const target = V(0.9, Y, 0)
    const cA = new THREE.Color(colors[0])
    const cB = new THREE.Color(colors[1])
    const c = new THREE.Color()
    let spin = 0
    let turbo = 0
    return {
      height: Y,
      update({ pointer, speed, progress, guide }, dt) {
        turbo = damp(turbo, clamp(Math.abs(speed), 0, 1.6), 4, dt)
        spin += Math.sign(speed || 1) * turbo * 4.6 * dt
        const s = Math.sign(speed || 1)
        const streak = (1 - progress) * 0.95
        const mid = cA.clone().lerp(cB, shop ? 0.35 : 0.5)
        for (let i = 0; i < pos.count; i++) {
          const [a, d] = polar[i]
          const q = d / R
          const wave = Math.sin(a * 2 - spin * 2 + d * 3) * 0.02 * turbo * q
          const y = shop
            ? (noise(Math.cos(a - spin * 0.7) * d * 4 + 9, Math.sin(a - spin * 0.7) * d * 4 + 9, 2) - 0.5) * 0.16 * (1 - progress * 0.6) + (1 - q * q) * 0.12 - turbo * 0.1 / (1 + (d / 0.4) ** 2)
            : -turbo * 0.42 / (1 + (d / 0.36) ** 2) + turbo * 0.07 * q * q + wave
          pos.setXYZ(i, Math.cos(a) * d, y, Math.sin(a) * d)
          const arm = Math.sin(a * 3 + s * Math.log(d + 0.12) * 4.6 - spin * 3 + noise(d * 5, a * 1.6, 1) * 2.2)
          const k = clamp(0.5 + arm * 1.3) * streak + 0.5 * (1 - streak)
          c.copy(cA).lerp(cB, k)
          if (progress > 0) c.lerp(mid, progress * 0.6)
          const depth = shop ? 1 : 1 - (turbo * 0.45) / (1 + (d / 0.3) ** 2)
          col.setXYZ(i, c.r * depth, c.g * depth, c.b * depth)
        }
        pos.needsUpdate = col.needsUpdate = true
        g.computeVertexNormals()
        if (lumps) for (let i = 0; i < 90; i++) {
          const d = 0.25 + ((i * 37) % 100) / 90
          const a = i * 2.4 + spin * (1.2 - d * 0.35)
          put(lumps, i, [Math.cos(a) * d, Y + 0.05 + (1 - d) * 0.05, Math.sin(a) * d], [i, i * 2 + spin, 0], (0.05 + (i % 4) * 0.022) * (1 - progress * 0.85))
        }
        if (foam) for (let i = 0; i < 70; i++) {
          const d = 0.35 + (((i * 53) % 100) / 100) ** 0.6 * 1.1
          const a = i * 2.4 + spin * (1.5 - d * 0.5)
          put(foam, i, [Math.cos(a) * d, Y + 0.012 - (turbo * 0.42) / (1 + (d / 0.36) ** 2), Math.sin(a) * d], [0, 0, 0], (0.018 + (i % 5) * 0.009) * clamp(turbo * 1.3))
        }
        if (pointer) {
          const a = Math.atan2(pointer.z, pointer.x)
          const d = clamp(Math.hypot(pointer.x, pointer.z), 0.45, 1.12)
          target.set(Math.cos(a) * d, Y - 0.55, Math.sin(a) * d)
        }
        tool.position.lerp(target.setY(Y - (shop ? 0.32 : 0.6)), 1 - Math.exp(-22 * dt))
        tool.rotation.set(0.22 - tool.position.z * 0.08, 0, -0.2 - tool.position.x * 0.1)
        if (turbo > 0.9 && Math.random() < dt * 14) splash.emit({ at: [tool.position.x, Y + 0.05, tool.position.z], vel: [(Math.random() - 0.5) * 1.2, 1.4 + Math.random(), (Math.random() - 0.5) * 1.2], size: 0.025, life: 0.45, floor: Y })
        splash.step(dt)
        setRings(guide ? [{ r: 0.98, color: guide, alpha: 0.5, at: [0, Y + 0.1, 0] }] : [])
      },
    }
  }
}
