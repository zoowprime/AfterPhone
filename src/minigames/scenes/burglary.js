import * as THREE from 'three'
import { box, cyl, extrude, group, mesh, rope, scatter, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains, smoke } from '../engine/fx'
import { drawn } from '../engine/textures'
import { V, clamp, damp, dampV, outBack, rng, smooth } from '../engine/util'
import { crack, necklace, rand, ringJewel, room, smashTool, sparkler, thief, wads, watch, GEMS } from './heist'

/* CAMBRIOLAGE ET VOL DE VÉHICULE : serrure, porte au pied-de-biche, tiroirs à la lampe,
   vitre de voiture et fils de contact. Mêmes lumières de nuit que les braquages. */

const X90 = Math.PI / 2
const PAINT = { noir: '#1b1c22', blanc: '#eef0f4', gris: '#8b919c', rouge: '#b3122c', bleu: '#1f4fc4', jaune: '#f0b51e', vert: '#17804e', orange: '#e8621a', rose: '#ef5fae', violet: '#6a35c9' }
const paint = (color) => M.plastic(PAINT[color] || PAINT.violet, 0.16)

/* ---------- Crocheter : la serrure en coupe ---------- */

export const PINS = 4
const LOCK = { rest: 2.05, shear: 3.25, travel: 0.95, x: (i) => -2.1 + i * 1.4 }
// zones : hauteur juste de chaque goupille, de 0 à 1 ; car : { color } pour une portière
export function lockScene(zones, car) {
  return (rig) => {
    rig.aspect = rig.tall ? 1.3 : undefined
    rig.view([1.1, 4, 11.4], [0.45, 3.05, 0], 33)
    const light = room(rig, { at: [0, 3, 0], wall: null, span: 6 })
    rig.add(box(34, 20, 0.5, car ? paint(car) : M.plastic('#17868c', 0.5), { at: [0, 3, -1], r: 0.1 }))
    if (car) rig.add(box(34, 0.14, 0.2, M.chrome(), { at: [0, 6.6, -0.7] }))
    else for (const y of [-1.9, 7.9]) rig.add(box(34, 0.3, 0.3, M.plastic('#25a5aa', 0.5), { at: [0, y, -0.7], r: 0.1 }))
    const brass = M.steel('#d2a552', 0.36, 2)
    const plug = M.steel('#b7bfca', 0.34, 2)
    const dark = M.matte('#0b0a10')
    // Barillet ouvert en deux : le haut fixe, le bas qui tournera
    rig.add(
      box(6.7, 1.95, 1, brass, { at: [0, LOCK.shear + 1, 0], r: 0.14 }), box(6.7, 2.25, 1, plug, { at: [0, LOCK.shear - 1.15, 0], r: 0.14 }),
      box(6.8, 0.42, 0.12, dark, { at: [0, 1.72, 0.47], r: 0.02 }),
    )
    const line = new THREE.MeshBasicMaterial({ color: '#7ee36b' })
    const seam = mesh(new THREE.BoxGeometry(6.7, 0.045, 0.06), line, { at: [0, LOCK.shear, 0.52], cast: false })
    rig.add(seam)
    const copper = M.steel('#ff9b5a', 0.3)
    const chrome = M.chrome()
    const pins = zones.map((z, i) => {
      const x = LOCK.x(i)
      const len = LOCK.shear - LOCK.rest - z * LOCK.travel // sa jointure atteint la ligne quand elle est à la bonne hauteur
      rig.add(box(0.72, 3, 0.1, dark, { at: [x, 3.35, 0.49], r: 0.02 }))
      const low = group(cyl(0.27, 0.27, len - 0.12, copper, { at: [0, len / 2 + 0.06, 0] }), mesh(new THREE.ConeGeometry(0.27, 0.14, 32), copper, { at: [0, 0.06, 0], rot: [Math.PI, 0, 0] }))
      const high = cyl(0.27, 0.27, 0.62, chrome, { at: [0, len + 0.34, 0] })
      const coil = tube(Array.from({ length: 50 }, (_, k) => [Math.cos(k * 0.75) * 0.2, k / 49, Math.sin(k * 0.75) * 0.2]), 0.028, chrome, { n: 200, seg: 6 })
      const g = group(low, high)
      g.position.set(x, LOCK.rest, 0.66)
      coil.position.set(x, 0, 0.66)
      rig.add(g, coil)
      return { x, g, coil, top: len + 0.65, y: 0 }
    })
    const shaft = group(tube([[0.14, -0.02, 0], [0.02, 0.05, 0], [0, 0.25, 0], [0, 4.2, 0]], 0.055, chrome), box(0.3, 1.5, 0.12, M.polymer('#7a2f8f'), { at: [0, 4.5, 0], r: 0.05 }))
    const right = hold('pen', shaft, thief({ at: 4.2, roll: 0.5, scale: 1 }))
    right.rotation.z = -X90
    const tool = group(right)
    tool.position.set(LOCK.x(0), 1.8, 0.66)
    rig.add(tool)
    const spark = sparkler(rig, 60)
    let end = 0
    return {
      pin: (i) => rig.project(V(LOCK.x(i), LOCK.shear, 0.95)),
      click(i) {
        spark.burst(V(LOCK.x(i), LOCK.shear, 0.9), 10, 0.4)
        rig.shake(0.15)
      },
      // lifts : hauteur de chaque goupille (0 à 1) ; at : celle qu'on travaille
      update({ lifts, at, over, ok, alarm }, dt) {
        light.step(alarm)
        pins.forEach((p, i) => {
          p.y = damp(p.y, lifts[i] * LOCK.travel, 26, dt)
          p.g.position.y = LOCK.rest + p.y
          const foot = LOCK.rest + p.y + p.top
          p.coil.position.y = foot
          p.coil.scale.y = Math.max(0.12, LOCK.shear + 1.85 - foot)
        })
        if (over) end = Math.min(1, end + dt / 1.2)
        line.color.set(over && !ok ? '#ff5a6a' : '#7ee36b').multiplyScalar(over && ok ? 1 + end * 3 : 1)
        const p = pins[Math.min(at, PINS - 1)]
        tool.position.x = damp(tool.position.x, over ? 6 : p.x, over ? 4 : 9, dt)
        tool.position.y = damp(tool.position.y, 1.78 + (over ? 0 : p.y), 26, dt)
        tool.rotation.z = Math.sin(rig.time * 1.4) * 0.006 + (over ? 0 : p.y * 0.05)
        spark.step(dt)
      },
    }
  }
}

/* ---------- Pied-de-biche dans la porte d'entrée ---------- */

export function crowbarScene() {
  return (rig) => {
    rig.aspect = rig.tall ? 1.25 : undefined
    rig.view([3.6, 6, 11.5], [1.1, 5, 0], 33)
    const light = room(rig, { at: [1, 5, 0], wall: null, span: 8 })
    const wall = M.stone('#e9a7bd', '#b3748c', 4)
    const frame = M.plastic('#f4eee6', 0.55)
    // Mur percé d'une porte de 6,4 sur 12
    rig.add(box(14, 22, 1.2, wall, { at: [10.6, 7, -0.6] }), box(14, 22, 1.2, wall, { at: [-10.4, 7, -0.6] }), box(8, 8, 1.2, wall, { at: [0, 16.2, -0.6] }))
    rig.add(box(0.5, 12.4, 1.5, frame, { at: [3.45, 6.1, -0.5], r: 0.06 }), box(0.5, 12.4, 1.5, frame, { at: [-3.45, 6.1, -0.5], r: 0.06 }))
    // Le couloir, dans le noir
    rig.add(box(8, 13, 0.2, M.matte('#2a2140'), { at: [0, 6, -9] }), box(8, 0.2, 9, M.wood('#7a4d2c', '#3d2212', 2, 2, 0.5), { at: [0, 0, -5] }), box(2.6, 1.8, 0.1, M.matte('#ff9a62'), { at: [0.6, 7, -8.8] }), box(3, 2.2, 0.08, M.brass(), { at: [0.6, 7, -8.86] }))
    const hall = rig.lamp('#ffb56b', 0, [0, 9, -5], 16)
    const lamp = group(box(0.5, 1.5, 0.5, M.gun('#23252b'), { r: 0.08 }), box(0.7, 1, 0.7, M.glow('#ffcf8a', 2.4), { at: [0, 0.1, 0.2], r: 0.1 }))
    lamp.position.set(5.6, 8.6, 0.3)
    rig.add(lamp)
    rig.lamp('#ffcf8a', 26, [5.4, 8.4, 2], 12)
    const teal = M.plastic('#17868c', 0.5)
    const face = group(
      box(6.35, 12, 0.5, teal, { r: 0.05 }),
      ...[[-1.35, 3], [1.35, 3], [-1.35, -3.2], [1.35, -3.2]].map(([x, y]) => box(2.1, 4.6, 0.16, M.plastic('#25a5aa', 0.5), { at: [x, y, 0.24], r: 0.12 })),
      cyl(0.34, 0.38, 0.18, M.brass(), { at: [2.7, 0.35, 0.33], rot: [X90, 0, 0] }), box(0.1, 0.26, 0.06, M.matte('#050506'), { at: [2.7, 0.35, 0.44], r: 0.01 }),
      box(0.42, 1.5, 0.12, M.brass(), { at: [2.7, -1, 0.3], r: 0.06 }), box(1.25, 0.2, 0.24, M.brass(), { at: [2.25, -0.85, 0.62], r: 0.09 }),
    )
    face.position.set(3.18, 0, 0)
    const door = group(face)
    door.position.set(-3.18, 6.05, -0.3)
    rig.add(door)
    // Barre rouge, pince aplatie à l'origine, manche vers +Y
    const red = M.plastic('#c4252b', 0.3)
    const bar = group(
      extrude([[-0.3, -0.1], [0.3, -0.1], [0.16, 0.9], [-0.16, 0.9]], 0.12, M.steel('#c2cad1', 0.3), { bevel: 0.03 }),
      cyl(0.15, 0.15, 5.4, red, { at: [0, 3.4, 0], seg: 6 }),
      tube([[0, 6, 0], [0, 6.6, 0], [0.35, 7, 0], [0.8, 6.8, 0], [0.95, 6.4, 0]], 0.15, red, { seg: 6 }),
    )
    const low = hold('grip', bar, thief({ at: 4.6, roll: 2, scale: 1.05 }))
    const high = hold('grip', null, thief({ at: 0, roll: 2, scale: 1.05, left: true }))
    high.position.set(0, 3, 0)
    const tool = group(low, high)
    tool.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.42, 0.02, 0.9).normalize())
    const pivot = group(tool)
    const lock = V(3.12, 5.7, 0.1)
    pivot.position.copy(lock)
    rig.add(pivot)
    const chips = grains(rig, new THREE.BoxGeometry(1, 0.25, 0.2), M.matte('#d9b37a'), 140, { bounce: 0.3 })
    const dust = smoke(rig, 30)
    let push = 0
    let slip = 0
    let give = 0
    let end = 0
    return {
      lock: () => rig.project(lock),
      hit(good) {
        if (!good) {
          slip = 1
          return
        }
        push = 1
        give += 0.03
        rig.shake(0.6)
        for (let i = 0; i < 24; i++) chips.emit({ at: [lock.x + rand(0.3), lock.y + rand(1.4), 0.3], vel: [rand(3), rand(3) + 1, 1 + Math.random() * 3], size: 0.05 + Math.random() * 0.12, life: 2.4 })
        dust.emit({ at: [lock.x, lock.y, 0.4], vel: [0, 0.4, 0.5], size: 0.8, grow: 1.6, alpha: 0.16, color: '#e8d9c0' })
      },
      update({ wobble, over, failed, alarm }, dt) {
        light.step(alarm)
        push = Math.max(0, push - dt * 2.4)
        slip = Math.max(0, slip - dt * 2.6)
        if (over) end = Math.min(1, end + dt / 1.3)
        const gone = over ? smooth(end * 1.5) : 0
        pivot.rotation.set(0, wobble * 0.1 + push * 0.42 - slip * 0.12, 0)
        pivot.position.set(lock.x + slip * 0.3 + gone * 4, lock.y - gone * 2, lock.z + slip * 0.6 + gone * 5)
        door.rotation.y = over && !failed ? outBack(clamp(end * 1.3)) * 1.25 : give + push * 0.02
        hall.intensity = over && !failed ? end * 40 : 0
        chips.step(dt)
        dust.step(dt)
      },
    }
  }
}

/* ---------- Fouiller un tiroir à la lampe ---------- */

const DRAWER = { w: 8.6, d: 5.2, y: 1.5 }
function gamepad() {
  const white = M.plastic('#e9ebf0', 0.4)
  return group(
    extrude([[-0.95, -0.5, 0.3], [-0.55, -0.62, 0.2], [-0.3, -0.2, 0.2], [0.3, -0.2, 0.2], [0.55, -0.62, 0.2], [0.95, -0.5, 0.3], [0.75, 0.55, 0.35], [-0.75, 0.55, 0.35]], 0.34, white, { at: [0, 0.2, 0], rot: [-X90, 0, 0], bevel: 0.1 }),
    ...[-0.32, 0.32].map((x) => cyl(0.14, 0.17, 0.16, M.rubber(), { at: [x, 0.43, 0.02] })),
    ...[[0.55, -0.3, '#35c6b0'], [0.7, -0.15, '#e0489f'], [0.4, -0.15, '#5a7dff'], [0.55, 0, '#ffb02e']].map(([x, z, c]) => cyl(0.06, 0.06, 0.1, M.plastic(c), { at: [x, 0.4, z], seg: 14 })),
  )
}
function screenItem(w, d, hue) {
  const face = drawn(128, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 128, 128)
    g.addColorStop(0, hue)
    g.addColorStop(1, '#2a1670')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = 'rgba(255,255,255,0.75)'
    for (let i = 0; i < 9; i++) c.fillRect(16 + (i % 3) * 36, 20 + Math.floor(i / 3) * 34, 22, 22)
  })
  return group(box(w, 0.14, d, M.polymer('#15161a'), { at: [0, 0.1, 0], r: 0.06 }), mesh(new THREE.PlaneGeometry(w - 0.16, d - 0.16), new THREE.MeshStandardMaterial({ map: face, roughness: 0.15, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.12 }), { at: [0, 0.175, 0], rot: [-X90, 0, 0], cast: false }))
}
function speaker() {
  return group(cyl(0.42, 0.42, 1.3, M.cloth('#e0489f', '#8a2360', 48, 4), { at: [0, 0.42, 0], rot: [0, 0, X90] }), ...[-0.68, 0.68].map((x) => cyl(0.42, 0.42, 0.1, M.rubber(), { at: [x, 0.42, 0], rot: [0, 0, X90] })))
}
const roll = () => wads(2, (i) => ({ at: [0, 0.16 + i * 0.3, 0], rot: [0, i * 0.2, 0], scale: 0.9 }))
const FINDS = {
  living: () => [gamepad(), screenItem(1.7, 1.2, '#ff6ec7'), speaker(), roll(), screenItem(0.7, 1.35, '#35d6e8'), gamepad(), watch(), roll()],
  bedroom: () => [necklace('#ff3d6e'), watch(), ringJewel(GEMS[0]), roll(), ringJewel(GEMS[2]), necklace('#5a7dff'), ringJewel(GEMS[5]), roll()],
}
export function rummageScene(kind) {
  return (rig) => {
    rig.aspect = rig.tall ? 1.35 : undefined
    rig.view([0, 11, 6.4], [0, 1.4, 0.15], 33)
    rig.mood('clandestin', { intensity: 0.07, exposure: 1.1 })
    rig.key({ color: '#8f7bff', power: 0.22, at: [-5, 9, 3], look: [0, 1, 0], span: 7 })
    const beacon = rig.lamp('#ff2036', 0, [0, 8, 5], 30)
    const wood = M.wood('#8a5a34', '#40230f', 2, 1, 0.6)
    rig.add(box(DRAWER.w, 0.2, DRAWER.d, M.cloth('#4b3a63', '#2e2142', 64, 6), { at: [0, DRAWER.y - 0.1, 0] }))
    for (const z of [-1, 1]) rig.add(box(DRAWER.w + 0.5, 1.5, 0.28, wood, { at: [0, DRAWER.y + 0.4, (z * DRAWER.d) / 2], r: 0.05 }))
    for (const x of [-1, 1]) rig.add(box(0.28, 1.5, DRAWER.d, wood, { at: [(x * DRAWER.w) / 2, DRAWER.y + 0.4, 0], r: 0.05 }))
    rig.add(box(30, 0.3, 20, M.wood('#5a3a24', '#29170b', 4, 3, 0.7), { at: [0, -0.4, 0] }), box(3, 0.22, 0.3, M.brass(), { at: [0, DRAWER.y + 0.5, DRAWER.d / 2 + 0.3], r: 0.1 }))
    // Fouillis : linge plié, livres, chaussettes
    const r = rng(kind === 'living' ? 5 : 17)
    const tones = kind === 'living' ? ['#3f4a63', '#7a4a3a', '#54603f', '#6a5a7a', '#2f5a63'] : ['#7a4766', '#4a5a86', '#8a7a68', '#5a4780', '#3f6a68']
    for (let i = 0; i < 26; i++) {
      const flat = r() > 0.45
      const at = [(r() - 0.5) * (DRAWER.w - 1.8), DRAWER.y + 0.1 + r() * 0.14, (r() - 0.5) * (DRAWER.d - 1.5)]
      const c = tones[Math.floor(r() * tones.length)]
      rig.add(flat ? box(1.1 + r() * 0.9, 0.24, 0.9 + r() * 0.6, M.cloth(c, '#1d1628', 48, 3), { at, rot: [(r() - 0.5) * 0.12, r() * 3, (r() - 0.5) * 0.12], r: 0.1 }) : box(0.8, 0.2, 1.1, M.matte(c), { at, rot: [0, r() * 3, 0], r: 0.03 }))
    }
    const finds = FINDS[kind]().map((o, i) => {
      const g = group(o)
      const at = V(((i % 4) - 1.5) * 1.95 + (Math.random() - 0.5) * 0.7, DRAWER.y + 0.36, (i < 4 ? -1.15 : 1.1) + (Math.random() - 0.5) * 0.7)
      g.position.copy(at)
      g.rotation.y = Math.random() * 6
      rig.add(g)
      return { g, at, k: 0 }
    })
    const floor = mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ visible: false }), { at: [0, DRAWER.y + 0.3, 0], rot: [-X90, 0, 0], cast: false, receive: false })
    rig.add(floor)
    // La lampe de poche éclaire vraiment : ce qui n'est pas dans le faisceau reste dans le noir
    const spot = new THREE.SpotLight('#ffe9c4', 420, 30, 0.21, 0.55, 1.7)
    spot.position.set(2.2, 8.4, 4.2)
    spot.castShadow = true
    spot.shadow.mapSize.setScalar(1024)
    spot.shadow.bias = -0.0006
    rig.add(spot, spot.target)
    const aim = V(0, DRAWER.y, 0)
    const want = aim.clone()
    const bag = V(-6.4, 3.4, 6)
    return {
      count: finds.length,
      aim(x, y) {
        const hit = rig.pick(x, y, [floor])
        if (hit) want.set(clamp(hit.point.x, -5, 5), DRAWER.y + 0.2, clamp(hit.point.z, -3.4, 3.4))
      },
      at: (i) => rig.project(finds[i].at.clone().add(V(0, 0.2, 0))),
      lit: (i) => finds[i].at.distanceTo(aim) < 1.35,
      take(i) {
        finds[i].k = 0.001
      },
      update({ alarm }, dt) {
        beacon.intensity = alarm ? 30 + 30 * Math.sin(rig.time * 3.2) : 0
        dampV(aim, want, 13, dt)
        spot.target.position.copy(aim)
        for (const f of finds) {
          if (!f.k || f.k >= 1) continue
          f.k = Math.min(1, f.k + dt * 1.7)
          const q = smooth(f.k)
          f.g.position.lerpVectors(f.at, bag, q)
          f.g.position.y += Math.sin(q * Math.PI) * 2
          f.g.rotation.y += dt * 5
          f.g.visible = f.k < 1
        }
      },
    }
  }
}

/* ---------- Casser la vitre d'une voiture ---------- */

const PANE = { w: 7.4, h: 3.1, y: 6.15 }
export function glassScene(tool, color) {
  return (rig) => {
    rig.aspect = rig.tall ? 1 : undefined
    rig.view([1.6, 7, 13.2], [0.2, 5.1, 0], 33)
    const light = room(rig, { at: [0, 5, 0], wall: null, span: 8 })
    const body = paint(color)
    const black = M.polymer('#121318')
    // Portière : tôle, montants, joint, poignée, rétroviseur
    rig.add(
      extrude([[-9, 0.4], [9, 0.4], [9, 9.4], [-6, 9.4, 1.2], [-9, 5.2, 0.6]], 0.7, body, {
        at: [0, 0, 0], bevel: 0.12, holes: [[[-4.9, 4.5, 0.25], [3.95, 4.5, 0.25], [3.95, 7.8, 0.4], [-3.2, 7.8, 0.7]]],
      }),
      box(18, 0.12, 0.14, M.chrome(), { at: [0, 4.38, 0.36], r: 0.04 }), box(18, 0.5, 0.12, body, { at: [0, 2.6, 0.36], r: 0.05 }),
      box(0.05, 4.2, 0.08, black, { at: [5.2, 2.3, 0.36] }), box(0.05, 4.2, 0.08, black, { at: [-6.1, 2.3, 0.36] }),
      box(1.7, 0.36, 0.3, M.chrome(), { at: [3.7, 3.55, 0.5], r: 0.14 }), box(2, 0.7, 0.1, black, { at: [3.7, 3.55, 0.36], r: 0.2 }),
      box(1.5, 1.1, 0.9, body, { at: [-5.2, 5.1, 1], r: 0.32 }), box(0.5, 0.3, 0.8, black, { at: [-4.7, 4.65, 0.55], r: 0.08 }),
    )
    // Habitacle : siège, volant, tableau de bord allumé
    rig.add(
      box(18, 0.3, 7, M.matte('#17151d'), { at: [0, 1, -4] }), box(18, 9, 0.2, M.matte('#1c1926'), { at: [0, 5, -7.4] }),
      box(2.6, 1, 2.8, M.leather('#5a2b34', '#2a1016', 2), { at: [1.2, 3.2, -2.6], r: 0.35 }), box(0.9, 4.4, 2.8, M.leather('#5a2b34', '#2a1016', 2), { at: [2.9, 5.2, -2.6], rot: [0, 0, -0.18], r: 0.35 }),
      mesh(new THREE.TorusGeometry(1.15, 0.13, 14, 40), M.rubber('#1a1a1e'), { at: [-2, 5, -2.5], rot: [0, X90 - 0.35, 0] }), box(1.4, 1.5, 6, black, { at: [-4, 4.3, -3], r: 0.4 }),
    )
    rig.lamp('#35d6e8', 7, [-2.6, 5.6, -2], 6)
    rig.lamp('#ffd9a8', 9, [1, 7.4, -1.5], 8)
    const cracks = drawn(1024, 430, () => {})
    const hole = new THREE.Shape([[-4.9, 4.5], [3.95, 4.5], [3.95, 7.8], [-3.2, 7.8]].map(([x, y]) => new THREE.Vector2(x, y)))
    const geo = new THREE.ShapeGeometry(hole)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (geo.attributes.position.getX(i) + 4.9) / 8.85, (geo.attributes.position.getY(i) - 4.5) / 3.3)
    const pane = mesh(geo, M.glass('#bfe6ea', 0.16, 0.6), { cast: false, receive: false })
    const lines = mesh(geo, new THREE.MeshBasicMaterial({ map: cracks, transparent: true, depthWrite: false }), { at: [0, 0, 0.02], cast: false, receive: false })
    rig.add(pane, lines)
    const shards = grains(rig, new THREE.BoxGeometry(1, 1, 0.35), M.glass('#d5f3f5', 0.5, 0.9), 260, { bounce: 0.3 })
    const arm = smashTool(tool)
    arm.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.5, -0.36, 0.79).normalize())
    const lean = group(arm)
    rig.add(lean)
    const point = (p) => V(p.x * PANE.w * 0.42, PANE.y + p.y * PANE.h * 0.3, 0.1)
    const aim = point({ x: 0.3, y: 0 })
    lean.position.copy(aim).add(V(1, -0.2, 3))
    let swing = 0
    let queue = null
    let broken = false
    return {
      spot: (p) => rig.project(point(p)),
      hit(p, last) {
        aim.copy(point(p))
        swing = 1
        queue = { p: aim.clone(), last }
      },
      update({ alarm }, dt) {
        light.step(alarm)
        swing = Math.max(0, swing - dt * 3.2)
        const down = swing > 0.55
        dampV(lean.position, down ? aim : broken ? V(6, 2, 7) : aim.clone().add(V(0.7, -0.2, 2.3)), down ? 34 : 8, dt)
        if (queue && swing < 0.72) {
          const { p, last } = queue
          queue = null
          rig.shake(last ? 0.9 : 0.5)
          crack(cracks.userData.ctx, ((p.x + 4.9) / 8.85) * 1024, (1 - (p.y - 4.5) / 3.3) * 430)
          cracks.needsUpdate = true
          for (let i = 0; i < (last ? 220 : 14); i++) shards.emit({ at: [last ? -4 + Math.random() * 7.8 : p.x + rand(0.4), last ? 4.6 + Math.random() * 3 : p.y + rand(0.4), 0.1], vel: [rand(2.4), rand(2), last ? rand(4) : 1 + Math.random() * 2], size: 0.05 + Math.random() * (last ? 0.12 : 0.05), life: last ? 5 : 1.4 })
          if (last) {
            broken = true
            pane.visible = lines.visible = false
          }
        }
        shards.step(dt)
      },
    }
  }
}

/* ---------- Brancher les fils sous le volant ---------- */

export const WIRES = [['#ff4a5a', 'A'], ['#ffc530', 'B'], ['#35d6e8', 'C'], ['#c77dff', 'D']]
const row = (i) => 5.1 - i * 1.05
// order[i] : rangée de droite où attend le fil i
export function wiresScene(order) {
  return (rig) => {
    rig.aspect = rig.tall ? 0.95 : undefined
    rig.view([0, 5, 12.6], [0, 4.5, 0], 34)
    const light = room(rig, { at: [0, 4, 0], wall: null, span: 7, power: 1.9 })
    const dark = M.polymer('#24232c')
    // Dessous du tableau de bord, cache démonté
    rig.add(
      box(30, 18, 0.5, M.matte('#15131c'), { at: [0, 4, -1.8] }), box(30, 3.6, 2.4, dark, { at: [0, 8.6, -0.6], r: 0.4 }), box(8, 5, 2.4, dark, { at: [-9, 4, -0.6], r: 0.4 }), box(8, 5, 2.4, dark, { at: [9, 4, -0.6], r: 0.4 }), box(30, 4, 2.4, dark, { at: [0, -0.7, -0.6], r: 0.4 }),
      mesh(new THREE.TorusGeometry(4.6, 0.34, 18, 80), M.leather('#2a2530', '#0f0d13', 3), { at: [0, 11.9, 2.6], rot: [0.5, 0, 0] }),
      ...[-1, 1].map((s) => box(1, 4.9, 0.9, M.gun('#4a505b', 2), { at: [s * 4.3, 3.55, -0.7], r: 0.1 })),
      scatter(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 12), M.chrome(), 4, (i) => ({ at: [(i % 2 ? 1 : -1) * 4.3, i > 1 ? 5.75 : 1.35, -0.2], rot: [X90, 0, 0] })),
    )
    // Compteurs : s'allument quand le moteur prend
    const dial = drawn(512, 160, (c, w, h) => {
      c.clearRect(0, 0, w, h)
      for (const x of [130, 382]) {
        c.strokeStyle = '#ffffff'
        c.lineWidth = 5
        c.beginPath()
        c.arc(x, 110, 84, Math.PI * 0.95, Math.PI * 2.05)
        c.stroke()
        for (let i = 0; i <= 8; i++) {
          const a = Math.PI * (1 + i / 8)
          c.beginPath()
          c.moveTo(x + Math.cos(a) * 80, 110 + Math.sin(a) * 80)
          c.lineTo(x + Math.cos(a) * 64, 110 + Math.sin(a) * 64)
          c.stroke()
        }
      }
    })
    const lit = new THREE.MeshBasicMaterial({ map: dial, transparent: true, color: '#1c1428' })
    rig.add(box(7.6, 2.3, 0.6, M.polymer('#0d0c12'), { at: [0, 7.35, 0.7], r: 0.5 }), mesh(new THREE.PlaneGeometry(5.8, 1.81), lit, { at: [0, 7.3, 1.02], cast: false }))
    const needles = [-1.43, 1.43].map((x) => {
      const n = group(box(0.05, 0.75, 0.03, M.glow('#ff4fb4', 3), { at: [0, 0.37, 0] }))
      n.position.set(x, 6.95, 1.06)
      n.rotation.z = 1.4
      rig.add(n)
      return n
    })
    const glow = rig.lamp('#ff6ec7', 0, [0, 7.6, 3], 12)
    const bare = M.copper()
    const strands = WIRES.map(([color], i) => {
      const mat = M.plastic(color, 0.3)
      const wire = rope(26, 0.1, mat, 10)
      const tip = cyl(0.055, 0.055, 0.42, bare, { rot: [0, 0, X90] })
      const stub = row(order[i])
      rig.add(wire, tip, box(0.5, 0.42, 0.42, mat, { at: [-3.72, row(i), -0.45], r: 0.06 }), box(0.5, 0.42, 0.42, mat, { at: [3.72, stub, -0.45], r: 0.06 }))
      rig.add(tube([[3.6, stub, -0.45], [3, stub + 0.08, 0.05], [2.3, stub, 0.3]], 0.1, mat), cyl(0.055, 0.055, 0.42, bare, { at: [2.1, stub, 0.3], rot: [0, 0, X90] }))
      const home = V(-1.9, row(i), 0.45)
      return { wire, tip, home, end: home.clone(), goal: V(2.05, stub, 0.36), on: false }
    })
    const plane = mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ visible: false }), { at: [0, 4, 0.7], cast: false, receive: false })
    rig.add(plane)
    const grab = hold('pinch', null, thief({ at: 0, scale: 0.95 })).userData.arm
    grab.position.set(0, 0, 0)
    grab.rotation.set(-0.35, 0.2, 0.25)
    const hand = group(grab)
    hand.position.set(4, -1, 4)
    rig.add(hand)
    const spark = sparkler(rig, 160)
    const drag = V()
    return {
      from: (i) => rig.project(strands[i].home),
      to: (i) => rig.project(strands[i].goal),
      connect(i) {
        strands[i].on = true
        spark.burst(strands[i].goal, 22, 0.6)
        rig.shake(0.2)
      },
      zap(i) {
        spark.burst(strands[i].goal, 34, 0.9)
        rig.shake(0.5)
      },
      // held : fil tenu (-1 : aucun), p : pointeur ; crank : démarrage de 0 à 1
      update({ held, p, crank, over, ok, alarm }, dt) {
        light.step(alarm)
        const hit = held >= 0 && p ? rig.pick(p.x, p.y, [plane]) : null
        if (hit) drag.set(clamp(hit.point.x, -3, 3), clamp(hit.point.y, 1, 6), 0.75)
        strands.forEach((s, i) => {
          dampV(s.end, s.on ? s.goal : hit && i === held ? drag : s.home, 18, dt)
          const e = s.end
          const sag = 0.12 + Math.max(0, e.x + 2) * 0.09
          s.wire.userData.set([V(-3.6, s.home.y, -0.45), V(-3, s.home.y + 0.06, 0.1), V((e.x - 2.6) / 2, (s.home.y + e.y) / 2 - sag, 0.5 + i * 0.05), V(e.x - 0.2, e.y, e.z)])
          s.tip.position.set(e.x, e.y, e.z)
        })
        dampV(hand.position, hit ? drag.clone().add(V(0.3, -1.1, 0.95)) : V(3.6, -2.2, 4), hit ? 20 : 6, dt)
        const run = over && ok ? 1 : crank
        if (crank > 0 && !over && Math.random() < dt * 14) spark.burst(strands[Math.floor(Math.random() * 4)].goal, 3, 0.4)
        if (run > 0) rig.shake(dt * run * (over ? 0.5 : 1.6))
        lit.color.set('#1c1428').lerp(new THREE.Color('#ffd9f2').multiplyScalar(1.6), smooth(run))
        glow.intensity = run * 16
        needles.forEach((n, i) => {
          n.rotation.z = damp(n.rotation.z, 1.4 - run * (i ? 0.35 : 0.9) - (run > 0 && !over ? Math.sin(rig.time * 19) * 0.12 : 0), 7, dt)
        })
        spark.step(dt)
      },
    }
  }
}
