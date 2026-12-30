/* =========================================
   CHAUD DEVANT ! — RÈGLES ET MOUVEMENT
   -----------------------------------------
   Tino avance vers -z sur trois voies ; s = distance parcourue.
   Score en dollars : billets ramassés, livraisons (plus la pizza est chaude,
   plus le pourboire est gros) et voitures frôlées. Trois pizzas : chaque choc
   en fait tomber une, chaque livraison en rend une. Plus de pizza : fini.
   ========================================= */

import * as THREE from 'three'
import { clamp, createBits, createMusic, createSky, createStage, createWater, damp, lerp, pick, rand } from '../games/runner3d'
import { thud, tone } from '../games/sfx'
import { CHUNK, buildChunk, buildKit, buildRider } from './livreurModels'

const LANE = 2.5
const GRAVITY = 25
const JUMP = 9.2
const RAMP_JUMP = 14.5
const DUCK = 0.78
const VIEW = 125
const CHUNKS = 5

// Le jour avance avec la distance : matin, coucher de soleil, nuit au néon
const HOURS = [
  { at: 0, fog: '#c9ecf0', top: '#4aa9dc', sun: '#fff1d6', power: 2.4, hemi: 1.7, glass: '#5f8fa8', neon: 0.75 },
  { at: 700, fog: '#ffbe9c', top: '#7d6fc4', sun: '#ffb27a', power: 2.1, hemi: 1.5, glass: '#c98a72', neon: 0.9 },
  { at: 1400, fog: '#4a2f6e', top: '#17143c', sun: '#a9a6ff', power: 1.1, hemi: 1.25, glass: '#ffcf7d', neon: 1 },
  { at: 2300, fog: '#4a2f6e', top: '#17143c', sun: '#a9a6ff', power: 1.1, hemi: 1.25, glass: '#ffcf7d', neon: 1 },
  { at: 3000, fog: '#c9ecf0', top: '#4aa9dc', sun: '#fff1d6', power: 2.4, hemi: 1.7, glass: '#5f8fa8', neon: 0.75 },
]

const HINTS = {
  car: 'Glisse sur le côté pour changer de voie',
  barrier: 'Glisse vers le haut pour sauter',
  board: 'Glisse vers le bas pour te baisser',
  ramp: 'Prends le tremplin !',
  drop: 'Roule sur la zone jaune pour livrer',
  rush: 'Voiture à contresens, change de voie !',
}

export function createLivreurGame(canvas, { onHud, onToast, onOver }) {
  const stage = createStage(canvas, { background: HOURS[0].fog, fogNear: 45, fogFar: 120 })
  const { scene, camera, hemi, sun } = stage
  const sky = createSky(stage, { top: HOURS[0].top, bottom: HOURS[0].fog, cloud: '#ffffff', amount: 0.55 })
  const sea = createWater(stage, { deep: '#1d8fa8', light: '#6fd6d0' })
  sea.mesh.position.set(-149, -0.3, 0)
  const glass = new THREE.MeshBasicMaterial({ vertexColors: true })
  const neonMat = new THREE.MeshBasicMaterial({ vertexColors: true })
  const kit = buildKit(stage)
  const clients = [kit.client('#ff7f6b', '#a86a45'), kit.client('#4fc3b8', '#e0ab84'), kit.client('#f6c945', '#6f4530'), kit.client('#d9548a', '#c98d63')]
  const bits = createBits(stage, 70)
  const tino = buildRider(stage)
  scene.add(tino.root)

  const chunks = Array.from({ length: CHUNKS }, () => {
    const g = buildChunk(stage, glass, neonMat)
    scene.add(g)
    return g
  })
  const zoneGeo = new THREE.PlaneGeometry(2.3, 7).rotateX(-Math.PI / 2)
  const zoneMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.65, depthWrite: false })
  const arrowGeo = new THREE.ConeGeometry(0.45, 0.8, 4).rotateX(Math.PI)
  const arrowMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' })

  const music = createMusic({
    bpm: 124,
    root: 87.3,
    bass: [0, null, 7, 0, null, 9, 7, null, 5, null, 0, 5, null, 7, 4, 2],
    lead: [7, null, 9, 12, null, 9, null, 4, 5, 9, null, 12, 14, null, 11, null],
    leadType: 'square',
  })

  const S = {
    phase: 'ready', time: 0, s: 0, x: 0, lane: 0, y: 0, vy: 0, air: false, duck: 0, speed: 12, cash: 0,
    lives: 3, heat: 1, safe: 0, shake: 0, overT: 0, moved: 9, next: 0, nextDrop: 0, hud: 0, seen: {}, last: '',
  }
  let items = []
  const flying = [] // pizzas lancées et voitures bousculées

  /* ---------- Rue ---------- */

  function add(type, s, lane, mesh, extra = {}) {
    mesh.position.set(lane * LANE, extra.y || 0, -s)
    scene.add(mesh)
    const item = { type, s, lane, mesh, done: false, ...extra }
    items.push(item)
    return item
  }
  const car = (s, lane) => {
    const make = pick(kit.cars)
    return add('car', s, lane, make(), { half: make.half, top: make.top })
  }
  const bills = (s, lane, n = 5, arc = 0) => {
    for (let i = 0; i < n; i += 1) add('bill', s + i * 1.9, lane, kit.bill(), { y: 0.85 + Math.sin((i / (n - 1)) * Math.PI) * arc })
  }

  function fillStreet() {
    while (S.next < S.s + VIEW) {
      const at = S.next
      const space = Math.max(17, S.speed * 1.35)
      const hard = clamp(S.s / 1500, 0, 1)
      if (at > S.nextDrop) {
        // Livraison : zone jaune sur la voie de gauche ou de droite, client en face
        const lane = pick([-1, 1])
        const zone = new THREE.Group()
        const floor = new THREE.Mesh(zoneGeo, zoneMat)
        floor.position.y = 0.04
        const arrow = new THREE.Mesh(arrowGeo, arrowMat)
        arrow.position.y = 2.6
        zone.add(floor, arrow)
        const client = pick(clients)()
        client.position.set(lane * 2.5, 0.14, 0)
        client.rotation.y = -lane * 0.9
        zone.add(client)
        add('drop', at + 4, lane, zone, { arrow, client })
        car(at + 4, -lane)
        S.nextDrop = at + rand(150, 200)
        S.next += space + 6
        continue
      }
      const kinds = ['cars', 'cars', 'barrier', 'board', 'ramp', ...(hard > 0.15 ? ['rush', 'cars'] : [])].filter((k) => k === 'cars' || k !== S.last)
      const kind = pick(kinds)
      S.last = kind
      if (kind === 'cars') {
        const free = pick([-1, 0, 1])
        const lanes = [-1, 0, 1].filter((l) => l !== free)
        if (Math.random() > 0.45 + hard * 0.4) lanes.splice(Math.floor(Math.random() * 2), 1)
        lanes.forEach((l) => car(at + rand(-1, 1), l))
        bills(at - 4, free)
        S.next += space
      } else if (kind === 'ramp') {
        const lane = pick([-1, 0, 1])
        add('ramp', at, lane, kit.ramp())
        const fly = S.speed * ((2 * RAMP_JUMP) / GRAVITY)
        car(at + fly * 0.45, lane)
        bills(at + fly * 0.16, lane, 6, 3.2)
        S.next += fly + space * 0.75
      } else if (kind === 'rush') {
        // Le contresens a son tronçon à lui : aucune autre voiture au même endroit
        const lane = S.lane
        const make = pick(kit.cars)
        const mesh = make()
        mesh.rotation.y = Math.PI
        add('car', at + 62, lane, mesh, { half: make.half, top: make.top, rush: 9, wait: at + 4 })
        S.next += 62 + space * 0.6
      } else {
        add(kind, at, 0, kit[kind]())
        if (kind === 'barrier') bills(at - 3.8, pick([-1, 0, 1]), 5, 1.3)
        S.next += space
      }
    }
  }

  function clearStreet() {
    items.forEach((i) => scene.remove(i.mesh))
    items = []
    flying.splice(0).forEach((f) => scene.remove(f.mesh))
  }

  function reset(phase) {
    stage.makeRoom(phase === 'ready')
    clearStreet()
    Object.assign(S, {
      phase, s: 0, x: 0, lane: 0, y: 0, vy: 0, air: false, duck: 0, speed: 12, cash: 0, lives: 3, heat: 1,
      safe: 0, shake: 0, overT: 0, moved: 9, next: phase === 'ready' ? 60 : 38, nextDrop: 95, hud: 0, last: '',
    })
    chunks.forEach((c, i) => c.position.set(0, 0, CHUNK * (0.5 - i)))
    fillStreet()
    tino.lean.rotation.set(0, 0, 0)
    tino.root.visible = true
  }

  /* ---------- Règles ---------- */

  const pos = new THREE.Vector3()
  const hint = (key) => {
    if ((S.seen[key] || 0) >= 2) return
    S.seen[key] = (S.seen[key] || 0) + 1
    onToast(HINTS[key])
  }
  const throwAway = (mesh, vx, vy, vz, life = 1.4) => flying.push({ mesh, v: new THREE.Vector3(vx, vy, vz), spin: rand(3, 6), life })

  function crash(item, text) {
    if (S.safe > 0) return
    S.lives -= 1
    S.safe = 1.9
    S.shake = 0.55
    S.speed *= 0.62
    thud({ dur: 0.35, vol: 0.38, cutoff: 900 })
    tone({ freq: 380, to: 90, dur: 0.3, type: 'sawtooth', vol: 0.06 })
    bits.burst(pos.set(S.x, 0.9 + S.y, -S.s - 0.8), { n: 18, colors: ['#e2402f', '#ffd23f', '#fff3d9', '#3f9b4b'], speed: 4, up: 6, size: 0.17 })
    const box = kit.pizza()
    box.position.set(S.x, 1.3, -S.s)
    scene.add(box)
    throwAway(box, rand(-3, 3), 7, -S.speed)
    if (item.type === 'car' || item.type === 'barrier') {
      item.gone = true
      throwAway(item.mesh, (item.lane || pick([-1, 1])) * 5, 8, -S.speed - 5)
    }
    if (S.lives <= 0) {
      S.phase = 'dying'
      S.overT = 0
      music.stop()
    } else onToast(text, 'bad')
  }

  function deliver(item) {
    const tip = S.heat > 0.6 ? 25 : S.heat > 0.3 ? 15 : 8
    S.cash += tip
    onToast(`${S.heat > 0.6 ? 'Bien chaude' : S.heat > 0.3 ? 'Tiède' : 'Froide'} : +${tip} $`, 'good')
    S.heat = 1
    S.lives = Math.min(3, S.lives + 1)
    const box = kit.pizza()
    box.position.set(S.x, 1.4, -S.s)
    scene.add(box)
    const dx = item.lane * LANE * 2 - S.x
    throwAway(box, dx / 0.5, 4.5, -S.speed * 0.45, 0.5)
    item.happy = true
    ;[0, 4, 7].forEach((n, i) => tone({ freq: 523 * 2 ** (n / 12), dur: 0.16, type: 'triangle', vol: 0.1, delay: i * 0.07 }))
  }

  function collide(item, before) {
    const dx = Math.abs(S.x - item.lane * LANE)
    if (item.type === 'bill') {
      if (Math.abs(item.s - S.s) < 1.1 && dx < 1.1 && Math.abs(item.mesh.position.y - S.y - 0.85) < 1.2) {
        item.done = true
        item.mesh.visible = false
        S.cash += 1
        tone({ freq: 880, to: 1320, dur: 0.07, type: 'square', vol: 0.03 })
      }
      return
    }
    if (item.type === 'car') {
      if (Math.abs(item.s - S.s) < item.half + 0.75) {
        if (dx < 1.45 && S.y < item.top - 0.25) {
          item.done = true
          crash(item, 'Une pizza par terre !')
        } else if (S.moved < 0.5 && dx < 3 && !item.near && S.y < 0.5 && item.s - S.s > 0.5) {
          item.near = true
          S.cash += 3
          onToast('Frôlé ! +3 $', 'good')
          tone({ freq: 600, to: 1200, dur: 0.12, type: 'triangle', vol: 0.09 })
        }
      }
      return
    }
    if (item.type === 'drop') {
      if (Math.abs(item.s - S.s) < 3.6 && dx < 1.2 && S.y < 2) {
        item.done = true
        deliver(item)
      } else if (S.s > item.s + 4) {
        item.done = true
        S.heat = Math.max(0, S.heat - 0.35)
        onToast('Client raté, la pizza refroidit', 'bad')
      }
      return
    }
    if (before > item.s || S.s < item.s) return
    item.done = true
    if (item.type === 'ramp') {
      if (dx < 1.2 && S.y < 0.5) {
        S.air = true
        S.duck = 0
        S.vy = RAMP_JUMP
        onToast('Ça décolle !', 'good')
        tone({ freq: 220, to: 900, dur: 0.4, type: 'triangle', vol: 0.1 })
      }
    } else if (item.type === 'barrier' && S.y < 0.62) crash(item, 'Une pizza par terre !')
    else if (item.type === 'board' && S.duck <= 0 && S.y < 1.9) crash(item, 'Baisse-toi, Tino !')
  }

  function play(dt) {
    S.speed = damp(S.speed, lerp(12, 23, clamp(S.s / 3200, 0, 1)), 1.6, dt)
    const before = S.s
    S.s += S.speed * dt
    S.x = damp(S.x, S.lane * LANE, 12, dt)
    S.duck = Math.max(0, S.duck - dt)
    S.safe = Math.max(0, S.safe - dt)
    S.moved += dt
    S.heat = Math.max(0, S.heat - dt * 0.055)
    if (S.air) {
      S.vy -= GRAVITY * dt
      S.y += S.vy * dt
      if (S.y <= 0) {
        S.y = 0
        S.air = false
        S.vy = 0
        thud({ dur: 0.1, vol: 0.12 })
      }
    }
    for (const item of items) {
      if (item.rush && S.s > item.wait && !item.gone) {
        if (!item.told) {
          item.told = true
          hint('rush')
          tone({ freq: 415, dur: 0.18, type: 'square', vol: 0.05 })
          tone({ freq: 415, dur: 0.3, type: 'square', vol: 0.05, delay: 0.25 })
        }
        item.s -= item.rush * dt
        item.mesh.position.z = -item.s
      }
      if (item.done || S.phase !== 'play') continue
      const ahead = item.s - S.s
      if (!item.told && !item.rush && item.type !== 'bill' && ahead > 0 && ahead < S.speed * (item.type === 'drop' ? 2 : 1.4)) {
        item.told = true
        if (item.type !== 'car' || item.lane === S.lane) hint(item.type)
      }
      if (ahead < 6) collide(item, before)
    }
    fillStreet()
    items = items.filter((i) => {
      if (i.s > S.s - 14) return true
      if (!i.gone) scene.remove(i.mesh)
      return false
    })
  }

  /* ---------- Animation ---------- */

  const camPos = new THREE.Vector3()
  const look = new THREE.Vector3()
  const wantPos = new THREE.Vector3()
  const wantLook = new THREE.Vector3()
  const a = new THREE.Color()
  const b = new THREE.Color()
  let snap = true

  function daylight() {
    const d = S.phase === 'ready' ? 0 : S.s % 3000
    let i = 0
    while (i < HOURS.length - 2 && HOURS[i + 1].at <= d) i += 1
    const from = HOURS[i]
    const to = HOURS[i + 1]
    const k = clamp((d - from.at) / (to.at - from.at), 0, 1)
    const mix = (key) => a.set(from[key]).lerp(b.set(to[key]), k)
    scene.fog.color.copy(mix('fog'))
    scene.background.copy(a)
    sky.uniforms.bottom.value.copy(a)
    sky.uniforms.top.value.copy(mix('top'))
    sun.color.copy(mix('sun'))
    glass.color.copy(mix('glass'))
    sun.intensity = lerp(from.power, to.power, k)
    hemi.intensity = lerp(from.hemi, to.hemi, k)
    neonMat.color.setScalar(lerp(from.neon, to.neon, k))
    sky.uniforms.cloud.value.copy(scene.fog.color).lerp(b.set('#ffffff'), 0.75 - clamp((lerp(from.neon, to.neon, k) - 0.75) * 4, 0, 1) * 0.65)
    sea.uniforms.deep.value.set('#1d8fa8').lerp(b.set('#1b1c55'), clamp((from.neon + (to.neon - from.neon) * k - 0.75) * 4, 0, 1))
    sea.uniforms.light.value.set('#6fd6d0').lerp(b.set('#7a5fc0'), clamp((from.neon + (to.neon - from.neon) * k - 0.75) * 4, 0, 1))
  }

  function animate(dt) {
    const t = tino
    t.root.position.set(S.x, S.y, -S.s)
    const turning = S.lane * LANE - S.x
    const upright = S.phase === 'ready' || S.phase === 'play'
    if (upright) t.lean.rotation.z = damp(t.lean.rotation.z, clamp(-turning * 0.24, -0.5, 0.5), 12, dt)
    if (upright) t.lean.rotation.y = damp(t.lean.rotation.y, clamp(-turning * 0.13, -0.3, 0.3), 12, dt)
    t.lean.rotation.x = damp(t.lean.rotation.x, S.air ? clamp(S.vy * 0.035, -0.3, 0.45) : 0, 10, dt)
    const low = S.duck > 0
    t.rider.rotation.x = damp(t.rider.rotation.x, low ? -1.05 : -0.1, 16, dt)
    t.rider.position.y = damp(t.rider.position.y, low ? 0.62 : 0.76 + (S.air ? 0.1 : Math.sin(S.time * 26) * 0.008), 16, dt)
    t.head.rotation.x = damp(t.head.rotation.x, low ? 0.8 : 0.1, 14, dt)
    t.wheels.forEach((w) => (w.rotation.x -= (S.phase === 'ready' ? 0 : S.speed) * dt * 3))
    t.root.visible = !(S.safe > 0 && S.phase === 'play' && Math.sin(S.time * 38) > 0.5)

    if (S.phase === 'dying') {
      S.overT += dt
      S.speed = damp(S.speed, 0, 3, dt)
      S.s += S.speed * dt
      S.y = Math.max(0, S.y - 8 * dt)
      t.lean.rotation.z = Math.min(1.35, S.overT * 4)
      t.lean.rotation.y = S.overT * 2.4 * Math.exp(-S.overT)
      if (S.overT > 1.5) {
        S.phase = 'over'
        onOver(S.cash, 'Plus une seule pizza !')
      }
    }

    chunks.forEach((c) => {
      while (c.position.z > -S.s + CHUNK) c.position.z -= CHUNK * CHUNKS
      while (c.position.z < -S.s + CHUNK - CHUNK * CHUNKS) c.position.z += CHUNK * CHUNKS
    })
    items.forEach((i) => {
      if (i.type === 'bill') i.mesh.rotation.y = S.time * 3 + i.s * 0.4
      if (i.type === 'drop') {
        i.arrow.position.y = 2.6 + Math.sin(S.time * 5) * 0.25
        i.arrow.rotation.y = S.time * 2
        i.arrow.visible = !i.done
        i.client.position.y = 0.14 + Math.abs(Math.sin(S.time * (i.happy ? 11 : 5))) * (i.happy ? 0.5 : 0.12)
      }
    })
    for (let i = flying.length - 1; i >= 0; i -= 1) {
      const f = flying[i]
      f.life -= dt
      f.v.y -= 16 * dt
      f.mesh.position.addScaledVector(f.v, dt)
      f.mesh.rotation.x += f.spin * dt
      f.mesh.rotation.z += f.spin * 0.6 * dt
      if (f.life <= 0) {
        scene.remove(f.mesh)
        flying.splice(i, 1)
      }
    }

    if (S.phase === 'ready') {
      const swing = Math.sin(S.time * 0.4) * 0.5
      wantPos.set(1.9 + swing, 1.65, -4.6)
      wantLook.set(0, 0.72, -0.1)
    } else {
      wantPos.set(S.x * 0.72, 3.9 + S.y * 0.45, -S.s + 6.6)
      wantLook.set(S.x * 0.72, 1 + S.y * 0.4, -S.s - 6)
    }
    if (snap) {
      camPos.copy(wantPos)
      look.copy(wantLook)
      snap = false
    } else {
      const k = 1 - Math.exp(-11 * dt)
      camPos.x = lerp(camPos.x, wantPos.x, k)
      camPos.y = lerp(camPos.y, wantPos.y, k)
      camPos.z = wantPos.z
      look.x = lerp(look.x, wantLook.x, k)
      look.y = lerp(look.y, wantLook.y, k)
      look.z = wantLook.z
    }
    S.shake = Math.max(0, S.shake - dt)
    camera.position.set(camPos.x + Math.sin(S.time * 63) * S.shake * 0.25, camPos.y + Math.sin(S.time * 71) * S.shake * 0.25, camPos.z)
    camera.lookAt(look)

    daylight()
    sky.uniforms.time.value = S.time
    sky.mesh.position.copy(camera.position)
    sea.uniforms.time.value = S.time
    sea.mesh.position.z = -S.s
    stage.lightAt(S.x * 0.3, -S.s - 6, -9, 17, 7)
    bits.update(dt)
  }

  reset('ready')

  return {
    state: S,
    get items() {
      return items
    },
    start() {
      reset('play')
      snap = true
      music.start()
      tone({ freq: 120, to: 420, dur: 0.4, type: 'sawtooth', vol: 0.05 })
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
        S.duck = 0
        S.vy = JUMP
        tone({ freq: 240, to: 520, dur: 0.16, type: 'sine', vol: 0.09 })
      } else if (dir === 'down') {
        if (S.air) S.vy = Math.min(S.vy, -14)
        S.duck = DUCK
        tone({ freq: 400, to: 190, dur: 0.15, type: 'sine', vol: 0.07 })
      } else {
        const lane = clamp(S.lane + (dir === 'left' ? -1 : 1), -1, 1)
        if (lane === S.lane) return
        S.lane = lane
        S.moved = 0
        tone({ freq: 300, to: 380, dur: 0.07, type: 'triangle', vol: 0.05 })
      }
    },
    step(dt) {
      S.time += dt
      if (S.phase === 'play') play(dt)
      animate(dt)
      S.hud -= dt
      if (S.hud <= 0 && S.phase !== 'ready') {
        S.hud = 0.1
        onHud({ score: S.cash, lives: S.lives, heat: S.heat })
      }
    },
    render: stage.render,
    dispose() {
      music.stop()
      clearStreet()
      ;[zoneGeo, zoneMat, arrowGeo, arrowMat].forEach((x) => x.dispose())
      stage.dispose()
    },
  }
}
