/* =========================================
   COURS, MADO ! — RÈGLES ET MOUVEMENT
   -----------------------------------------
   Le parcours est une suite de pontons droits. Chaque ponton a son repère :
   s = distance parcourue dessus, x = écart à gauche ou à droite du milieu.
   Au bout, un virage : gauche, droite ou au choix. Prendre un virage, c'est
   passer dans le repère du ponton suivant.
   ========================================= */

import * as THREE from 'three'
import { clamp, createBits, createMusic, createSky, createStage, createWater, damp, lerp, pick, rand } from '../games/runner3d'
import { thud, tone } from '../games/sfx'
import { buildKit, buildMado, buildTwister, reedGeometry, treeGeometry } from './madoModels'

const LANE = 1.35
const DECK = 4.5 // largeur du ponton
const CORNER = 3 // demi-largeur de la plateforme de virage
const TURN_ZONE = 13 // distance avant le virage où le glissement fait tourner
const GRAVITY = 25
const JUMP = 9
const SLIDE = 0.72
const JARS = 12 // bocaux pour remplir la lanterne
const FOG = '#e0b093'

const HINTS = {
  gap: 'Glisse vers le haut pour sauter',
  log: 'Glisse vers le haut pour sauter',
  beam: 'Glisse vers le bas pour te baisser',
  crates: 'Glisse sur le côté pour éviter',
  bolt: 'La foudre va tomber : change de côté',
  left: 'Glisse à gauche pour tourner',
  right: 'Glisse à droite pour tourner',
  both: 'Gauche ou droite, à toi de choisir',
}

export function createMadoGame(canvas, { onHud, onToast, onOver }) {
  const stage = createStage(canvas, { background: FOG, fogNear: 22, fogFar: 62 })
  const { scene, camera, solid, hemi, sun } = stage
  hemi.color.set('#ffe9d6')
  hemi.groundColor.set('#48696f')
  sun.color.set('#ffd0a0')
  const sky = createSky(stage, { top: '#35506e', bottom: FOG, cloud: '#4c5670', amount: 0.85 })
  const water = createWater(stage, { deep: '#1f5f68', light: '#5aa39a' })
  water.mesh.position.y = -1.15
  const kit = buildKit(stage)
  const bits = createBits(stage, 70)
  const twister = buildTwister(stage)
  const mado = buildMado(stage)
  scene.add(mado.root)
  const signs = { left: kit.sign('left'), right: kit.sign('right'), both: kit.sign('both') }

  const plankGeo = new THREE.BoxGeometry(DECK, 0.12, 0.43)
  const plankMat = new THREE.MeshStandardMaterial({ roughness: 0.85 })
  const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.7, 8)
  const postMat = new THREE.MeshStandardMaterial({ color: '#5d4032', roughness: 0.9 })
  const ropeGeo = new THREE.CylinderGeometry(0.025, 0.025, 4, 5).rotateX(Math.PI / 2)
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#d9bd8b', roughness: 0.9 })
  const treeGeo = treeGeometry()
  const reedGeo = reedGeometry()

  // Pluie
  const DROPS = 220
  const rainPos = new Float32Array(DROPS * 6)
  const drops = Array.from({ length: DROPS }, () => [rand(-9, 9), rand(-1, 11), rand(-16, 6)])
  const rainGeo = new THREE.BufferGeometry()
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
  const rainMat = new THREE.LineBasicMaterial({ color: '#e8f4f5', transparent: true, opacity: 0.35, fog: false })
  const rain = new THREE.LineSegments(rainGeo, rainMat)
  rain.frustumCulled = false
  scene.add(rain)

  // Éclair
  const boltMat = new THREE.MeshBasicMaterial({ color: '#f4fdff', fog: false })
  const bolt = new THREE.Group()
  ;[[0.25, 0], [-0.3, 2.2], [0.35, 4.4], [-0.25, 6.6], [0.2, 8.8]].forEach(([tilt, y]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 2.4, 5), boltMat)
    m.position.set(tilt * 0.6, y + 1.1, 0)
    m.rotation.z = tilt
    bolt.add(m)
  })
  bolt.visible = false
  scene.add(bolt)
  const markGeo = new THREE.RingGeometry(0.45, 0.62, 28).rotateX(-Math.PI / 2)

  const music = createMusic({
    bpm: 138,
    root: 73.4,
    bass: [0, null, 0, 7, 3, null, 3, 10, 5, null, 5, 0, -2, null, 2, null],
    lead: [12, 15, null, 14, null, 10, 7, null, 17, null, 15, 14, 10, null, 14, null],
  })

  const S = {
    phase: 'ready', time: 0, seg: null, s: 0, x: 0, lane: 0, y: 0, vy: 0, air: false, slide: 0,
    speed: 9, dist: 0, jars: 0, charge: 0, storm: 0.12, stumble: 0, safe: 0, turn: null, run: 0,
    flash: 0, boltT: 0, shake: 0, overT: 0, reason: '', yaw: 0, hud: 0, seen: {}, count: 0,
  }

  /* ---------- Fabrication d'un ponton ---------- */

  const dummy = new THREE.Object3D()
  const tint = new THREE.Color()
  const instances = (geo, mat, list, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length))
    mesh.count = list.length
    list.forEach(([x, y, z, ry = 0, scale = 1, color], i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, ry, 0)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      if (color) mesh.setColorAt(i, tint.set(color))
    })
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    return mesh
  }

  const WOODS = ['#a5775a', '#96694e', '#b58666', '#8b6149', '#ab8067']

  function makeSegment(origin, yaw, index) {
    const len = index === 0 ? 62 : Math.round(rand(50, 78))
    const corner = index < 2 ? pick(['left', 'right']) : pick(['left', 'right', 'left', 'right', 'both'])
    const group = new THREE.Group()
    group.position.copy(origin)
    group.rotation.y = yaw
    const seg = { group, yaw, len, corner, index, items: [], next: {} }

    const add = (type, s, lane, extra = {}) => {
      const item = { type, s, lane, done: false, ...extra }
      if (kit[type]) {
        item.mesh = kit[type]()
        item.mesh.position.set(lane * LANE, extra.y || 0, -s)
        group.add(item.mesh)
      }
      seg.items.push(item)
      return item
    }

    /* Obstacles : jamais trop près d'un virage, espacés selon la vitesse */
    const speed = S.speed
    const space = Math.max(12, speed * 1.3)
    const hard = clamp(S.dist / 900, 0, 1)
    const jarsAt = (s, lane, n = 4, arc = false) => {
      for (let i = 0; i < n; i += 1) {
        const k = n > 1 ? i / (n - 1) : 0.5
        add('jar', s + i * 1.5, lane, { y: 0.75 + (arc ? Math.sin(k * Math.PI) * 1.1 : 0) })
      }
    }
    const gaps = []
    let last = null
    for (let s = index === 0 ? 24 : 13; s < len - TURN_ZONE - 5; s += space * rand(1, 1.2)) {
      const options = ['gap', 'log', 'beam', 'crates', ...(hard > 0.12 ? ['bolt', 'crates'] : [])].filter((o) => o !== last)
      const type = pick(options)
      last = type
      if (type === 'gap') {
        const size = lerp(1.9, 2.9, hard)
        gaps.push([s, s + size])
        add('gap', s, 0, { size })
        jarsAt(s - 1.3, 0, 4, true)
      } else if (type === 'log') {
        add('log', s, 0)
        if (Math.random() < 0.5) jarsAt(s - 2.2, pick([-1, 0, 1]), 4, true)
      } else if (type === 'beam') {
        add('beam', s, 0)
      } else if (type === 'crates') {
        const free = pick([-1, 0, 1])
        const lanes = [-1, 0, 1].filter((l) => l !== free)
        if (Math.random() > 0.35 + hard * 0.5) lanes.splice(Math.floor(Math.random() * 2), 1)
        lanes.forEach((l) => add('crates', s, l))
        jarsAt(s - 2.2, free, 4)
      } else {
        const lane = pick([-1, 0, 1])
        const item = add('bolt', s, lane)
        item.mesh = kit.rod()
        item.mesh.position.set(lane * LANE, 0, -s)
        item.mark = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: 0, depthWrite: false }))
        item.mark.position.set(lane * LANE, 0.09, -s)
        group.add(item.mesh, item.mark)
      }
    }

    /* Planches (sauf dans les trous), pieux et cordes */
    const planks = []
    const inGap = (s) => gaps.some(([a, b]) => s > a && s < b)
    for (let s = CORNER + 0.2; s < len - CORNER; s += 0.48) {
      if (!inGap(s)) planks.push([rand(-0.05, 0.05), -0.06 + rand(-0.012, 0.012), -s, rand(-0.012, 0.012), 1, pick(WOODS)])
    }
    for (let s = -CORNER * 0.75; s <= CORNER * 0.76; s += 0.48) {
      planks.push([-CORNER / 2 + 0.7, -0.06, -len - s, 0, 1, pick(WOODS)], [CORNER / 2 - 0.7, -0.07, -len - s, 0, 1, pick(WOODS)])
    }
    if (index === 0) for (let s = CORNER; s > -9; s -= 0.48) planks.push([0, -0.06, -s, 0, 1, pick(WOODS)])
    group.add(instances(plankGeo, plankMat, planks))
    const posts = []
    const ropes = []
    for (let s = 5; s < len - CORNER - 0.5; s += 4) {
      for (const side of [-1, 1]) {
        posts.push([side * (DECK / 2 + 0.06), -0.75, -s])
        if (s + 4 < len - CORNER) ropes.push([side * (DECK / 2 + 0.06), 0.42, -s - 2])
      }
    }
    group.add(instances(postGeo, postMat, posts), instances(ropeGeo, ropeMat, ropes, false))

    const sign = signs[corner]()
    sign.position.set(0, 0, -len - CORNER - 0.1)
    group.add(sign)

    /* Décor de chaque côté, sans jamais gêner les autres pontons */
    const trees = []
    const reeds = []
    for (let s = 7; s < len + 34; s += rand(2.2, 3.6)) {
      if (Math.abs(s - len) < 8) continue
      const side = pick([-1, 1])
      trees.push([side * rand(5.4, 20), -1.3, -s, rand(0, 6), rand(0.75, 1.35)])
      reeds.push([-side * rand(3.2, 5), -1.2, -s, rand(0, 6), rand(0.8, 1.3)])
    }
    const forest = instances(treeGeo, solid, trees)
    forest.frustumCulled = false
    group.add(forest, instances(reedGeo, solid, reeds, false))
    if (Math.random() < 0.7) {
      const shack = kit.shack()
      const side = pick([-1, 1])
      shack.position.set(side * rand(7, 9), -1.2, -rand(16, len - 14))
      shack.rotation.y = rand(-0.3, 0.3)
      group.add(shack)
    }
    scene.add(group)
    group.updateMatrixWorld()
    return seg
  }

  const dropSegment = (seg) => {
    scene.remove(seg.group)
    seg.group.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
    })
    seg.items.forEach((i) => i.mark?.material.dispose())
  }

  const ways = (seg) => (seg.corner === 'both' ? ['left', 'right'] : [seg.corner])
  function growFrom(seg) {
    const end = seg.group.localToWorld(new THREE.Vector3(0, 0, -seg.len))
    ways(seg).forEach((way) => {
      if (!seg.next[way]) seg.next[way] = makeSegment(end, seg.yaw + (way === 'left' ? Math.PI / 2 : -Math.PI / 2), seg.index + 1)
    })
  }

  let old = [] // pontons quittés, retirés un peu plus tard
  function clearWorld() {
    if (S.seg) {
      Object.values(S.seg.next).forEach(dropSegment)
      dropSegment(S.seg)
    }
    old.forEach((o) => dropSegment(o.seg))
    old = []
  }

  function reset(phase) {
    stage.makeRoom(phase === 'ready')
    clearWorld()
    Object.assign(S, {
      phase, s: 0, x: 0, lane: 0, y: 0, vy: 0, air: false, slide: 0, speed: 9, dist: 0, jars: 0, charge: 0,
      storm: 0.12, stumble: 0, safe: 0, turn: null, flash: 0, boltT: 0, shake: 0, overT: 0, yaw: 0, hud: 0, count: 0,
    })
    S.seg = makeSegment(new THREE.Vector3(), 0, 0)
    growFrom(S.seg)
    twister.root.visible = false
    mado.body.rotation.set(0, 0, 0)
    mado.root.visible = true
  }

  /* ---------- Règles ---------- */

  const world = new THREE.Vector3()
  const at = (s, x, y) => S.seg.group.localToWorld(world.set(x, y, -s))
  const hint = (key) => {
    if ((S.seen[key] || 0) >= 2) return
    S.seen[key] = (S.seen[key] || 0) + 1
    onToast(HINTS[key])
  }

  function end(reason, how) {
    S.phase = 'dying'
    S.how = how
    S.reason = reason
    S.overT = 0
    music.stop()
    if (how === 'water') {
      thud({ dur: 0.5, vol: 0.3, cutoff: 900 })
      tone({ freq: 300, to: 60, dur: 0.6, type: 'sine', vol: 0.12 })
    } else {
      twister.root.visible = true
      tone({ freq: 90, to: 420, dur: 1.4, type: 'sawtooth', vol: 0.06 })
    }
  }

  // Vrai si la lanterne pleine a absorbé le coup
  function shielded() {
    if (S.safe > 0) return true
    if (S.charge < JARS) return false
    S.charge = 0
    S.safe = 1.5
    S.flash = 1
    S.storm = Math.max(0.08, S.storm - 0.3)
    onToast('La lanterne t’a sauvée !', 'good')
    tone({ freq: 500, to: 1500, dur: 0.35, type: 'triangle', vol: 0.12 })
    return true
  }

  function hurt(text) {
    if (shielded()) return
    S.storm += 0.5
    S.stumble = 0.7
    S.safe = 1.1
    S.shake = 0.5
    thud({ dur: 0.25, vol: 0.3 })
    bits.burst(at(S.s + 0.6, S.x, 0.5), { n: 12, colors: ['#8a6248', '#d9694a', '#ffd166'] })
    if (S.storm >= 1) end('L’ouragan t’a rattrapée', 'storm')
    else onToast(text, 'bad')
  }

  function takeTurn(way) {
    const over = S.s - S.seg.len
    const from = S.seg
    const to = from.next[way]
    ways(from).filter((w) => w !== way).forEach((w) => {
      old.push({ seg: from.next[w], t: 1.2 })
    })
    from.next = {}
    old.push({ seg: from, t: 1.6 })
    // Dans le nouveau repère, l'écart de côté devient de l'avance, et l'avance un écart
    const sign = way === 'right' ? 1 : -1
    S.s = S.x * sign
    S.x = -over * sign
    S.lane = 0
    S.seg = to
    S.turn = null
    S.count += 1
    growFrom(to)
    tone({ freq: 240, to: 480, dur: 0.12, type: 'triangle', vol: 0.06 })
  }

  function collide(item, before) {
    const near = Math.abs(S.x - item.lane * LANE) < 0.82
    const crossed = before <= item.s && S.s > item.s
    if (item.type === 'jar') {
      if (Math.abs(item.s - S.s) < 0.8 && near && Math.abs(item.mesh.position.y - S.y - 0.75) < 0.95) {
        item.done = true
        item.mesh.visible = false
        S.jars += 1
        if (S.charge < JARS) {
          S.charge += 1
          if (S.charge === JARS) {
            onToast('Lanterne chargée : un choc pardonné', 'good')
            tone({ freq: 660, to: 1320, dur: 0.3, type: 'triangle', vol: 0.1 })
          }
        }
        tone({ freq: 720 + (S.jars % 6) * 70, to: 1080 + (S.jars % 6) * 70, dur: 0.09, type: 'sine', vol: 0.07 })
      } else if (item.s < S.s - 2) item.done = true
      return
    }
    if (item.type === 'gap') {
      if (S.s > item.s + 0.35 && S.s < item.s + item.size - 0.35 && S.y <= 0.02) {
        item.done = true
        if (shielded()) {
          S.vy = JUMP
          S.air = true
        } else end('Plouf ! Mado est à l’eau', 'water')
      } else if (S.s > item.s + item.size) item.done = true
      return
    }
    if (item.type === 'bolt') {
      if (S.s > item.s - 0.9) {
        item.done = true
        item.mark.visible = false
        S.flash = 1
        S.boltT = 0.16
        bolt.position.copy(at(item.s, item.lane * LANE, 0))
        thud({ dur: 0.7, vol: 0.4, cutoff: 1800 })
        bits.burst(at(item.s, item.lane * LANE, 0.2), { n: 14, colors: ['#fff27a', '#ffffff', '#8ff5ff'], speed: 5 })
        if (near) hurt('Aïe, la foudre !')
        else S.shake = Math.max(S.shake, 0.25)
      }
      return
    }
    if (!crossed) return
    item.done = true
    if (item.type === 'log' && S.y < 0.42) hurt('Attention, ça glisse !')
    if (item.type === 'beam' && S.slide <= 0 && S.y < 1.6) hurt('Baisse la tête, Mado !')
    if (item.type === 'crates' && near && S.y < 1.3) {
      item.mesh.visible = false
      hurt('Mes casiers !')
    }
  }

  function play(dt) {
    S.dist += S.speed * dt
    const target = lerp(9, 17, clamp(S.dist / 2600, 0, 1))
    S.speed = damp(S.speed, S.stumble > 0 ? target * 0.72 : target, 4, dt)
    S.stumble = Math.max(0, S.stumble - dt)
    S.safe = Math.max(0, S.safe - dt)
    S.storm = Math.max(0.12, S.storm - 0.045 * dt)

    const before = S.s
    S.s += S.speed * dt
    S.x = damp(S.x, S.lane * LANE, 13, dt)
    S.slide = Math.max(0, S.slide - dt)
    if (S.air) {
      S.vy -= GRAVITY * dt
      S.y += S.vy * dt
      if (S.y <= 0) {
        S.y = 0
        S.vy = 0
        S.air = false
        tone({ freq: 150, to: 90, dur: 0.07, type: 'sine', vol: 0.09 })
      }
    }

    for (const item of S.seg.items) {
      if (item.done || S.phase !== 'play') continue
      const ahead = item.s - S.s
      if (item.type !== 'jar' && ahead > 0 && ahead < S.speed * 1.15 && !item.told) {
        item.told = true
        hint(item.type)
        if (item.type === 'bolt') tone({ freq: 1500, to: 2100, dur: 0.18, type: 'square', vol: 0.025 })
      }
      if (ahead < 4) collide(item, before)
    }
    if (S.phase !== 'play') return

    const left = S.seg.len - S.s
    if (left < TURN_ZONE + 2 && !S.seg.told) {
      S.seg.told = true
      hint(S.seg.corner)
    }
    if (left <= 0 && S.turn) takeTurn(S.turn)
    else if (left < -CORNER + 0.5) {
      if (S.charge >= JARS && shielded()) takeTurn(ways(S.seg)[0])
      else end('Virage raté : plouf !', 'water')
    }
  }

  /* ---------- Animation ---------- */

  const camPos = new THREE.Vector3(0, 3, 6)
  const camLook = new THREE.Vector3()
  const wantPos = new THREE.Vector3()
  const wantLook = new THREE.Vector3()
  const side = new THREE.Vector3()
  const fwd = new THREE.Vector3()
  let snap = true

  function animate(dt) {
    const running = S.phase === 'play' || S.phase === 'ready'
    S.run += dt * (S.phase === 'ready' ? 7 : S.speed * 1.15)
    const swing = Math.sin(S.run)
    const slide = S.slide > 0 ? 1 : 0
    const m = mado
    const base = at(S.s, S.x, S.y)
    if (S.phase !== 'dying' && S.phase !== 'over') m.root.position.copy(base)
    S.yaw = snap ? S.seg.yaw : damp(S.yaw, S.seg.yaw, 9, dt)
    m.root.rotation.y = S.yaw

    if (running) {
      const amp = S.air ? 0.35 : 0.95
      m.legs[0].rotation.x = damp(m.legs[0].rotation.x, slide ? 1.35 : swing * amp, 24, dt)
      m.legs[1].rotation.x = damp(m.legs[1].rotation.x, slide ? 1.2 : -swing * amp, 24, dt)
      m.arms[0].rotation.x = damp(m.arms[0].rotation.x, S.air ? 2.5 : slide ? 2.2 : -swing * 1.1, 20, dt)
      m.arms[1].rotation.x = damp(m.arms[1].rotation.x, S.air ? 2.5 : slide ? 2.2 : swing * 1.1, 20, dt)
      m.body.rotation.x = damp(m.body.rotation.x, slide ? 1.15 : -0.13, 16, dt)
      m.body.rotation.z = damp(m.body.rotation.z, clamp((S.x - S.lane * LANE) * 0.22, -0.35, 0.35) + (S.stumble > 0 ? Math.sin(S.time * 30) * 0.14 : 0), 14, dt)
      m.body.position.y = damp(m.body.position.y, slide ? 0.16 : S.air ? 0 : Math.abs(Math.cos(S.run)) * 0.09, 20, dt)
      m.head.rotation.z = swing * 0.05
      m.root.visible = !(S.safe > 0 && S.phase === 'play' && Math.sin(S.time * 38) > 0.55)
    }
    const full = S.charge >= JARS
    m.lampMat.color.set('#24545c').lerp(tint.set('#b8fbff'), S.charge / JARS)
    m.halo.material.opacity = damp(m.halo.material.opacity, full ? 0.16 + Math.sin(S.time * 6) * 0.05 : 0, 8, dt)

    if (S.phase === 'dying') {
      S.overT += dt
      const p = m.root.position
      if (S.how === 'water') {
        p.y -= dt * (2 + S.overT * 9)
        p.addScaledVector(fwd, dt * 3)
        m.body.rotation.x -= dt * 2
        if (!S.splash && p.y < -1.1) {
          S.splash = true
          bits.burst(p.clone().setY(-1), { n: 32, colors: ['#dff4f2', '#8fd0c8', '#ffffff'], speed: 4, up: 8, size: 0.2, life: 1.1 })
        }
      } else {
        const k = clamp(S.overT / 0.9, 0, 1)
        twister.root.position.copy(p).setY(-1).addScaledVector(fwd, -(1 - k) * 16)
        if (k >= 1) {
          p.y += dt * 5
          m.root.rotation.y = S.overT * 11
          m.body.rotation.z = Math.sin(S.overT * 5) * 0.8
        }
      }
      if (S.overT > (S.how === 'water' ? 1.3 : 2.1)) {
        S.phase = 'over'
        onOver(Math.floor(S.dist + S.jars * 5), S.reason)
      }
    } else S.splash = false

    /* Objets du ponton */
    S.seg.items.forEach((item) => {
      if (item.type === 'jar' && !item.done) item.mesh.rotation.y = S.time * 2.6 + item.s
      if (item.mark && !item.done) {
        const near = clamp(1 - (item.s - S.s) / (S.speed * 1.6), 0, 1)
        item.mark.material.opacity = near * (0.6 + Math.sin(S.time * 24) * 0.4)
        item.mark.scale.setScalar(2.1 - near)
      }
    })
    Object.values(S.seg.next).forEach((seg) => seg.items.forEach((i) => i.type === 'jar' && (i.mesh.rotation.y = S.time * 2.6 + i.s)))

    /* Caméra : derrière Mado en course, devant elle sur l'accueil */
    fwd.set(-Math.sin(S.yaw), 0, -Math.cos(S.yaw))
    side.set(Math.cos(S.yaw), 0, -Math.sin(S.yaw))
    const focus = m.root.position
    if (S.phase === 'ready') {
      const a = Math.sin(S.time * 0.35) * 0.35
      wantPos.copy(focus).addScaledVector(fwd, 5.6).addScaledVector(side, Math.sin(a) * 3 + 0.5).setY(1.6)
      wantLook.copy(focus).setY(0.78)
    } else {
      const mid = at(S.s, S.x * 0.72, 0)
      const back = S.how === 'storm' && S.phase !== 'play' ? 9 : 5.6
      wantPos.copy(mid).addScaledVector(fwd, -back).setY(3.5 + (S.phase === 'play' ? S.y * 0.35 : 0.6))
      wantLook.copy(mid).addScaledVector(fwd, 5).setY(1.55 + (S.phase === 'play' ? S.y * 0.25 : S.how === 'storm' ? 2.2 : 0))
    }
    if (snap) {
      camPos.copy(wantPos)
      camLook.copy(wantLook)
      snap = false
    } else {
      camPos.lerp(wantPos, 1 - Math.exp(-13 * dt))
      camLook.lerp(wantLook, 1 - Math.exp(-13 * dt))
    }
    S.shake = Math.max(0, S.shake - dt)
    camera.position.copy(camPos)
    camera.position.x += Math.sin(S.time * 61) * S.shake * 0.22
    camera.position.y += Math.sin(S.time * 73) * S.shake * 0.22
    camera.lookAt(camLook)

    /* Temps : pluie, foudre, ciel qui s'assombrit quand l'ouragan approche */
    const danger = S.phase === 'ready' ? 0.25 : clamp(S.storm, 0, 1)
    S.flash = Math.max(0, S.flash - dt * 3.2)
    S.boltT -= dt
    bolt.visible = S.boltT > 0
    hemi.intensity = lerp(1.75, 1.1, danger) + S.flash * 3
    sun.intensity = lerp(2.4, 0.9, danger)
    tint.set(FOG).lerp(new THREE.Color('#6f7889'), danger * 0.75).lerp(new THREE.Color('#ffffff'), S.flash * 0.35)
    scene.fog.color.copy(tint)
    scene.background.copy(tint)
    sky.uniforms.bottom.value.copy(tint)
    sky.uniforms.time.value = S.time
    sky.mesh.position.copy(camera.position)
    water.uniforms.time.value = S.time
    water.mesh.position.x = focus.x
    water.mesh.position.z = focus.z
    stage.lightAt(focus.x, focus.z)

    rain.position.copy(camera.position).setY(0)
    rain.rotation.y = S.yaw
    rainMat.opacity = 0.16 + danger * 0.4
    const fall = 17 * dt
    const wind = running ? S.speed * 0.75 * dt : 0
    drops.forEach((d, i) => {
      d[1] -= fall
      d[2] += wind
      if (d[1] < -1) d[1] += 12
      if (d[2] > 6) d[2] -= 22
      rainPos.set([d[0], d[1], d[2], d[0] + 0.02, d[1] + 0.42, d[2] - 0.12], i * 6)
    })
    rainGeo.attributes.position.needsUpdate = true
    twister.update(S.time)
    bits.update(dt)
    old = old.filter((o) => {
      o.t -= dt
      if (o.t > 0) return true
      dropSegment(o.seg)
      return false
    })
  }

  reset('ready')

  return {
    state: S,
    start() {
      reset('play')
      snap = true
      music.start()
      tone({ freq: 330, to: 660, dur: 0.18, type: 'triangle', vol: 0.09 })
    },
    hold(paused) {
      if (paused) music.stop()
      else music.start()
    },
    input(dir) {
      if (S.phase !== 'play') return
      if (dir === 'up') {
        if (S.air) return
        S.air = true
        S.slide = 0
        S.vy = JUMP
        tone({ freq: 260, to: 560, dur: 0.16, type: 'sine', vol: 0.09 })
      } else if (dir === 'down') {
        if (S.air) S.vy = -14
        S.slide = SLIDE
        tone({ freq: 420, to: 180, dur: 0.16, type: 'sine', vol: 0.07 })
      } else {
        const zone = S.seg.len - S.s < TURN_ZONE
        if (zone && ways(S.seg).includes(dir)) {
          S.turn = dir
          return
        }
        if (zone) return
        S.lane = clamp(S.lane + (dir === 'left' ? -1 : 1), -1, 1)
      }
    },
    step(dt) {
      S.time += dt
      if (S.phase === 'play') play(dt)
      animate(dt)
      S.hud -= dt
      if (S.hud <= 0 && S.phase !== 'ready') {
        S.hud = 0.1
        onHud({ score: Math.floor(S.dist + S.jars * 5), charge: S.charge / JARS, storm: clamp(S.storm, 0, 1) })
      }
    },
    render: stage.render,
    dispose() {
      music.stop()
      clearWorld()
      ;[plankGeo, plankMat, postGeo, postMat, ropeGeo, ropeMat, treeGeo, reedGeo, markGeo].forEach((x) => x.dispose())
      stage.dispose()
    },
  }
}
