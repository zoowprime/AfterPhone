import * as THREE from 'three'
import { box, cyl, group, lathe, mesh, rock, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { grains, smoke } from '../engine/fx'
import { shopSet, clandestinSet } from '../engine/props'
import { drawn } from '../engine/textures'
import { V, clamp, damp, dampV, noise, outBack, rng, smooth } from '../engine/util'
import { casing, weapon } from './weapons'

/* ÉTABLI — assemblage, vissage, essai de culasse, chargeur, presse */

export const worker = (o) => ({ glove: M.nitrile('#1c1f24'), sleeve: ['#4a4036', '#2a231c'], ...o })

// Établi en bois, tapis de coupe gradué, lampe chaude
function shop(rig, { mat = [8.6, 5.2], matAt = [0, 0, -0.5], cold = false } = {}) {
  rig.mood(cold ? 'clandestin' : 'shop', { intensity: 1.25, exposure: 1.08 })
  rig.worktop(box(30, 0.5, 14, cold ? M.steelTop() : M.wood('#8a5f38', '#472a14', 3, 1.6), { at: [0, -0.3, -1], r: 0.06 }))
  if (!mat) return
  const t = drawn(1024, 620, (c, w, h) => {
    c.fillStyle = '#1d4038'
    c.fillRect(0, 0, w, h)
    const r = rng(4)
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.05})`
      c.fillRect(r() * w, r() * h, 2, 2)
    }
    for (let k = 0; k <= 40; k++) {
      c.fillStyle = `rgba(205,235,215,${k % 5 ? 0.1 : 0.32})`
      c.fillRect(32 + k * 24, 32, k % 5 ? 1 : 2, h - 64)
      if (32 + k * 24 < h - 30) c.fillRect(32, 32 + k * 24, w - 64, k % 5 ? 1 : 2)
    }
    c.fillStyle = 'rgba(205,235,215,.55)'
    c.font = '600 15px Arial'
    for (let k = 0; k <= 8; k++) c.fillText(String(k * 5), 26 + k * 120, 24)
    // Traces d'huile et de lame
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = `rgba(0,0,0,${0.1 + r() * 0.16})`
      c.lineWidth = 1 + r()
      c.beginPath()
      const x = r() * w
      const y = r() * h
      c.moveTo(x, y)
      c.lineTo(x + (r() - 0.5) * 220, y + (r() - 0.5) * 120)
      c.stroke()
    }
  })
  rig.add(box(mat[0], 0.05, mat[1], M.rubber('#17332c'), { at: [matAt[0], -0.03, matAt[2]], r: 0.02 }))
  rig.add(mesh(new THREE.PlaneGeometry(mat[0] - 0.04, mat[1] - 0.04), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }), { rot: [-Math.PI / 2, 0, 0], at: [matAt[0], -0.002, matAt[2]], cast: false }))
}

// Contour lumineux d'une pièce manquante
const holo = () =>
  new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color('#9fd8ff') }, a: { value: 0.6 } },
    vertexShader: 'varying vec3 n; varying vec3 v; void main(){ n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 c; uniform float a; varying vec3 n; varying vec3 v; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c, a * (0.05 + pow(f, 1.6) * 0.9)); }',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

// Arme à plat sur l'établi (rot) ou debout, centrée et mise à l'échelle
function lay(kind, { fit, at, flat = true }) {
  const w = weapon(kind)
  const root = group(...w.parts.map((p) => p.object))
  const b = new THREE.Box3().setFromObject(root)
  const c = b.getCenter(V())
  const s = b.getSize(V())
  const k = Math.min(fit[0] / s.x, fit[1] / s.y)
  const holder = group(root)
  root.position.set(-c.x, -c.y, flat ? 0.17 : 0)
  holder.scale.setScalar(k)
  if (flat) holder.rotation.x = -Math.PI / 2
  holder.position.set(...at)
  holder.updateMatrixWorld(true)
  return { w, root, holder, k, center: c, world: (x, y, z = 0) => root.localToWorld(V(x, y, z)) }
}

/* ---------- 1. Assembler ---------- */

// order : ordre des pièces dans le bac (indices de weapon().parts)
export function assembleScene(kind, order) {
  return (rig) => {
    shop(rig)
    if (rig.tall) rig.aspect = 1.42
    rig.view([0, 9.6, 6.3], [0, 0, 0.42], 33)
    if (rig.tall) rig.backdrop((s) => shopSet(s, {}), { blur: 3 })
    rig.key({ color: '#ffe2ba', power: 3.4, at: [-4, 8, 2.5], span: 6 })
    rig.lamp('#8fb4ff', 16, [6, 4, -3], 18)
    const g = lay(kind, { fit: [6.4, 2.7], at: [0, 0, -0.95] })
    rig.add(g.holder)
    const n = g.w.parts.length
    rig.add(box(8.6, 0.12, 1.5, M.polymer('#24272b', 6), { at: [0, 0.0, 3.0], r: 0.06 }))
    const step = 8.2 / n
    const pieces = g.w.parts.map((p, i) => {
      const x = (order.indexOf(i) - (n - 1) / 2) * step
      const local = g.root.worldToLocal(V(x, 0.3, 2.95))
      const ghost = p.object.clone(true)
      const mat = holo()
      ghost.traverse((o) => {
        if (o.isMesh) {
          o.material = mat
          o.castShadow = o.receiveShadow = false
          o.renderOrder = 6
        }
      })
      g.root.add(ghost)
      if (order.indexOf(i)) rig.add(box(0.03, 0.12, 1.36, M.matte('#0d0e10'), { at: [x - step / 2, 0.03, 3.0] }))
      const fit = Math.min((step * 0.8) / (p.size[0] * g.k), 1.05 / (p.size[1] * g.k), 1.5)
      p.object.position.copy(local)
      p.object.scale.setScalar(fit)
      return { ...p, tray: local, fit, x, ghost, mat, placed: false, at: 0, bad: 0, vel: V() }
    })
    const arm = hold('pinch', group(), worker({ at: 0.1, roll: 0.75, tilt: 0.15, scale: 0.82 }))
    arm.position.set(4, 2, 4)
    rig.add(arm)
    // Outils posés autour
    rig.add(group(box(0.2, 0.09, 2.6, M.metal('#b9c1c7', 0.3), { r: 0.04 }), box(0.32, 0.2, 1.2, M.plastic('#b4261c'), { at: [0, 0.02, 1.2], r: 0.08 })).translateX(-5.3).translateY(0.1).translateZ(-1).rotateY(0.12))
    rig.add(group(cyl(0.45, 0.45, 0.6, M.plastic('#d98a16'), { at: [0, 0.3, 0] }), cyl(0.12, 0.3, 0.35, M.plastic('#22262b'), { at: [0, 0.75, 0] })).translateX(5.4).translateZ(-2.3))
    const spark = smoke(rig, 24)
    const T = V()
    return {
      pieces,
      // Pièce du bac sous le pointeur
      grab(x, y) {
        let best = -1
        let d = 1e9
        pieces.forEach((p, i) => {
          if (p.placed) return
          const q = rig.project(V(p.x, 0.2, 2.95))
          const e = Math.hypot(q.x - x, (q.y - y) * 1.3)
          if (e < d) {
            d = e
            best = i
          }
        })
        const edge = rig.project(V(step / 2, 0.2, 2.95)).x - rig.project(V(0, 0.2, 2.95)).x
        return d < edge * 1.1 ? best : -1
      },
      // Emplacement libre sous le pointeur : 1 bon, 0 mauvais, -1 hors de l'arme
      drop(i, x, y) {
        const q = g.root.worldToLocal(rig.ground(x, y, 0.2))
        const m = 0.25 / g.k
        const under = pieces.filter((p) => !p.placed && Math.abs(q.x - p.home[0]) < p.size[0] / 2 + m && Math.abs(q.y - p.home[1]) < p.size[1] / 2 + m)
        const good = under.find((p) => p.item === pieces[i].item)
        if (good) {
          // Deux pièces identiques : on échange leurs places si besoin
          const me = pieces[i]
          if (good !== me) {
            ;[good.home, me.home] = [me.home, good.home]
            ;[good.ghost, me.ghost] = [me.ghost, good.ghost]
            ;[good.mat, me.mat] = [me.mat, good.mat]
          }
          me.placed = true
          me.at = rig.time
          rig.shake(0.25)
          const p = g.world(...me.home)
          for (let k = 0; k < 6; k++) spark.emit({ at: [p.x + (Math.random() - 0.5), 0.25, p.z + (Math.random() - 0.5) * 0.5], vel: [(Math.random() - 0.5) * 0.8, 0.5, (Math.random() - 0.5) * 0.6], size: 0.5, alpha: 0.12, color: '#e8d6b8' })
          return 1
        }
        if (Math.abs(q.x - g.center.x) * g.k < 4.2 && Math.abs(q.y - g.center.y) * g.k < 2) {
          pieces[i].bad = rig.time
          return 0
        }
        return -1
      },
      label: (i) => rig.project(V(pieces[i].x, 0.05, 3.62)),
      update({ drag, pointer, done }, dt) {
        const k = 1 - Math.exp(-18 * dt)
        pieces.forEach((p, i) => {
          const o = p.object
          if (p.placed) {
            const t = clamp((rig.time - p.at) / 0.28)
            T.set(p.home[0], p.home[1], p.home[2] + (1 - smooth(t)) * 0.5)
            o.position.lerp(T, 1 - Math.exp(-26 * dt))
            o.scale.setScalar(damp(o.scale.x, 1, 20, dt))
            o.rotation.set(0, 0, damp(o.rotation.z, 0, 20, dt))
          } else if (drag === i) {
            g.root.worldToLocal(T.copy(rig.ground(pointer.x, pointer.y, 0.9)))
            const vx = T.x - o.position.x
            o.position.lerp(T, k)
            o.scale.setScalar(damp(o.scale.x, 1.02, 12, dt))
            o.rotation.set(noise(rig.time * 2) * 0.08, clamp(vx * 0.5, -0.4, 0.4), clamp(-vx * 0.25, -0.2, 0.2))
          } else {
            const b = rig.time - p.bad
            o.position.lerp(p.tray, 1 - Math.exp(-10 * dt))
            o.scale.setScalar(damp(o.scale.x, p.fit, 10, dt))
            o.rotation.set(0, 0, p.bad && b < 0.4 ? Math.sin(b * 45) * 0.12 * (1 - b / 0.4) : 0)
          }
          p.ghost.visible = !p.placed
          const hint = drag >= 0 && pieces[drag].item === p.item
          p.mat.uniforms.c.value.set(hint ? '#7dff8f' : '#9fd8ff')
          p.mat.uniforms.a.value = hint ? 1 + Math.sin(rig.time * 7) * 0.3 : 0.55
        })
        if (drag >= 0) arm.position.lerp(g.root.localToWorld(T.copy(pieces[drag].object.position)).add(V(0.1, 0.12, 0.1)), 1 - Math.exp(-26 * dt))
        else if (pointer) arm.position.lerp(rig.ground(pointer.x, pointer.y, 1).add(V(0.15, 0.25, 0.3)), k)
        if (done) arm.position.lerp(V(6, 3, 5), 1 - Math.exp(-3 * dt))
        spark.step(dt)
      },
    }
  }
}

/* ---------- 2. Visser ---------- */

export function screwScene(kind) {
  return (rig) => {
    shop(rig)
    rig.view([0.3, 6.6, 6.6], [0.15, 0.1, -0.15], 31)
    if (rig.tall) rig.backdrop((s) => shopSet(s, {}), { blur: 3 })
    rig.key({ color: '#ffe2ba', power: 3.4, at: [-4, 7, 2.5], span: 5 })
    rig.lamp('#8fb4ff', 14, [6, 3, -3], 18)
    const g = lay(kind, { fit: [6.6, 3], at: [0, 0, -0.2] })
    rig.add(g.holder)
    const screws = g.w.screws.map(([x, y]) => {
      const head = group(
        lathe([[0, 0.05], [0.1, 0.045], [0.135, 0.01], [0.135, -0.03], [0.06, -0.05], [0.05, -0.45], [0, -0.5]], M.metal('#d5dce1', 0.25), { seg: 32 }),
        box(0.18, 0.03, 0.035, M.matte('#0b0c0d'), { at: [0, 0.04, 0], r: 0.004 }),
        box(0.035, 0.03, 0.18, M.matte('#0b0c0d'), { at: [0, 0.04, 0], r: 0.004 }),
      )
      const at = g.world(x, y, g.w.z)
      rig.add(head)
      return { at, head }
    })
    const driver = group(
      cyl(0.045, 0.045, 1.25, M.metal('#d5dce1', 0.2), { at: [0, 0.65, 0] }),
      lathe([[0, 1.15], [0.1, 1.16], [0.14, 1.3], [0.12, 1.42], [0.19, 1.55], [0.22, 2.0], [0.19, 2.5], [0.12, 2.62], [0, 2.64]], M.plastic('#c22d1f', 0.3), { soft: 50, seg: 6 }),
      cyl(0.145, 0.145, 0.1, M.rubber(), { at: [0, 1.33, 0] }),
    )
    const spin = group(driver)
    const tool = hold('grip', spin, worker({ at: 2.0, roll: 2.85, scale: 0.85 }))
    tool.position.set(3, 2, 2)
    rig.add(tool)
    const chips = grains(rig, rock(3, 0.4, 0), M.metal('#d5dce1', 0.3), 60)
    const T = V()
    let turn = 0
    return {
      screws: screws.map((s) => s.at),
      point: (i) => rig.project(screws[i].at),
      update({ progress, active, pointer }, dt) {
        screws.forEach((s, i) => {
          s.head.position.set(s.at.x, s.at.y + (1 - smooth(progress[i])) * 0.34 + 0.02, s.at.z)
          s.head.rotation.y = -progress[i] * 22
        })
        let to = -1
        if (active !== null) to = active
        else if (pointer) {
          let d = 90
          screws.forEach((s, i) => {
            const q = rig.project(s.at)
            const e = Math.hypot(q.x - pointer.x, q.y - pointer.y)
            if (progress[i] < 1 && e < d) {
              d = e
              to = i
            }
          })
        }
        if (to >= 0) T.copy(screws[to].head.position).add(V(0, active !== null ? 0.04 : 0.32, 0))
        else if (pointer) T.copy(rig.ground(pointer.x, pointer.y, 0.9))
        dampV(tool.position, T, 20, dt)
        if (active !== null) {
          turn -= dt * 24
          if (Math.random() < dt * 14) chips.emit({ at: T.toArray(), vel: [(Math.random() - 0.5) * 1.6, 1 + Math.random(), (Math.random() - 0.5) * 1.6], size: 0.02, life: 0.6 })
        }
        spin.rotation.y = turn
        tool.rotation.set(0.12 + (active !== null ? Math.sin(rig.time * 24) * 0.012 : 0), 0, -0.12)
        chips.step(dt)
      },
    }
  }
}

/* ---------- 3. Tester la culasse ---------- */

export function boltScene(kind) {
  return (rig) => {
    shop(rig, { matAt: [0, 0, 0.6] })
    rig.view([0.7, 3.3, 9.4], [0, 1.75, 0], 32)
    rig.key({ color: '#ffe2ba', power: 3.4, at: [-3, 7, 5], look: [0, 1.5, 0], span: 5 })
    rig.lamp('#8fb4ff', 20, [5, 4, -3], 18)
    const g = lay(kind, { fit: [7, 2.9], at: [0, 2.15, 0], flat: false })
    rig.add(g.holder)
    // Berceau : deux fourches en bois garnies de caoutchouc
    const b = new THREE.Box3().setFromObject(g.holder)
    const pistol = kind === 'pistol'
    for (const f of pistol ? [0.86] : [0.2, 0.72]) {
      const x = b.min.x + (b.max.x - b.min.x) * f
      const ray = new THREE.Raycaster(V(x, -1, 0), V(0, 1, 0))
      const h = (ray.intersectObject(g.holder, true)[0]?.point.y ?? 1.6) - 0.02
      rig.add(box(0.34, Math.max(0.2, h - 0.12), 0.7, M.wood('#a8743f', '#5b371a', 0.6, 1), { at: [x, (h - 0.12) / 2, 0], r: 0.05 }), box(0.36, 0.14, 0.74, M.rubber(), { at: [x, h - 0.07, 0], r: 0.04 }))
      for (const z of [0.36, -0.36]) rig.add(box(0.34, 0.5, 0.09, M.wood('#a8743f', '#5b371a', 0.6, 1), { at: [x, h + 0.05, z], r: 0.03 }))
    }
    rig.add(box(5.6, 0.16, 1.3, M.wood('#a8743f', '#5b371a', 2, 0.5), { at: [0.2, 0.06, 0], r: 0.04 }))
    const [slide, throwBack] = g.w.slide
    const home = slide.position.x
    // Main droite si la pièce mobile est à droite, sinon la gauche : le bras ne cache pas l'arme
    const right = g.w.hand[0] > 0
    const arm = hold('pinch', group(), worker({ at: 0.02, roll: right ? 0.8 : -0.9, tilt: g.w.under ? 1.2 : 0.5, scale: 0.72, left: !right }))
    rig.add(arm)
    const shells = Array.from({ length: 6 }, () => {
      const c = casing()
      c.scale.setScalar(g.w.shell ? 2.1 : 1.35)
      c.visible = false
      rig.add(c)
      return { o: c, v: V(), w: V(), on: false }
    })
    const puff = smoke(rig, 30)
    let n = 0
    let at = -9
    let good = false
    rig.backdrop((s) => shopSet(s, {}), { blur: 3 })
    return {
      act(ok) {
        at = rig.time
        good = ok
        rig.shake(ok ? 0.6 : 0.25)
        if (!ok) return
        const p = g.world(g.w.eject[0], g.w.eject[1], 0.2)
        const s = shells[n++ % shells.length]
        s.on = s.o.visible = true
        s.o.position.copy(p)
        s.v.set(-1.2 - Math.random(), 3.4 + Math.random(), 2.4)
        s.w.set(9, 4, 13)
        for (let i = 0; i < 6; i++) puff.emit({ at: p.toArray(), vel: [(Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 0.5, 0.5], size: 0.35, grow: 2, alpha: 0.2, color: '#cfd3d6', life: 1.1 })
      },
      update(_, dt) {
        const t = rig.time - at
        // Recul franc, butée, retour claqué par le ressort
        const back = t < 0.16 ? smooth(t / 0.16) : t < 0.26 ? 1 : t < 0.34 ? 1 - smooth((t - 0.26) / 0.08) : 0
        const d = back * throwBack * (good ? 1 : 0.22)
        slide.position.x = home - d
        const p = g.world(g.w.hand[0] - d, g.w.hand[1], g.w.z)
        const away = t > 0.4 || t < 0 ? 0.12 : 0
        dampV(arm.position, V(p.x + away * 0.4, p.y + away, p.z + away), t < 0.4 ? 60 : 8, dt)
        g.holder.rotation.z = Math.sin(clamp(t / 0.35) * Math.PI) * (good ? 0.018 : 0.006)
        for (const s of shells) {
          if (!s.on) continue
          s.v.y -= 11 * dt
          s.o.position.addScaledVector(s.v, dt)
          s.o.rotation.x += s.w.x * dt
          s.o.rotation.z += s.w.z * dt
          if (s.o.position.y < 0.1) {
            s.o.position.y = 0.1
            if (Math.abs(s.v.y) < 0.9) {
              s.on = false
              s.o.rotation.set(Math.PI / 2, 0, s.o.rotation.z)
            }
            s.v.y *= -0.42
            s.v.x *= 0.6
            s.v.z *= 0.5
            s.w.multiplyScalar(0.6)
          }
        }
        puff.step(dt)
      },
    }
  }
}

/* ---------- Munitions : remplir le chargeur ---------- */

const bullet = (tip = M.copper()) => group(lathe([[0, 0], [0.105, 0], [0.105, 0.03], [0.09, 0.045], [0.1, 0.06], [0.1, 0.42], [0.094, 0.45], [0.094, 0.47]], M.brass(), { seg: 28 }), lathe([[0.092, 0.46], [0.09, 0.55], [0.07, 0.66], [0.035, 0.73], [0, 0.745]], tip, { seg: 28 }))

export function magazineScene(total = 15) {
  return (rig) => {
    shop(rig, { matAt: [0, 0, 0.3] })
    rig.view([0.6, 5.2, 7.4], [0.25, 1.45, 0], 31)
    rig.key({ color: '#ffe2ba', power: 3.3, at: [-3.5, 7, 4], look: [0, 1, 0], span: 5 })
    rig.lamp('#8fb4ff', 16, [5, 4, -3], 18)
    // Chargeur debout dans un étau ; fente latérale où l'on voit les cartouches
    const H = 2.9
    const y0 = 0.35
    const wall = M.gun('#2b2f35', 2)
    const mag = group(
      box(1.02, H, 0.05, wall, { at: [0, y0 + H / 2, -0.19], r: 0.015 }),
      box(0.06, H, 0.42, wall, { at: [-0.49, y0 + H / 2, 0], r: 0.015 }),
      box(0.06, H, 0.42, wall, { at: [0.49, y0 + H / 2, 0], r: 0.015 }),
      box(0.3, H, 0.05, wall, { at: [-0.36, y0 + H / 2, 0.19], r: 0.015 }),
      box(0.3, H, 0.05, wall, { at: [0.36, y0 + H / 2, 0.19], r: 0.015 }),
      box(0.5, 0.3, 0.05, wall, { at: [0, y0 + H - 0.13, 0.19], r: 0.015 }),
      box(1.16, 0.16, 0.54, M.polymer(), { at: [0, y0, 0], r: 0.05 }),
      ...[-0.17, 0.17].map((z) => box(0.62, 0.05, 0.09, wall, { at: [-0.18, y0 + H + 0.03, z], rot: [z > 0 ? 0.5 : -0.5, 0, 0], r: 0.015 })),
    )
    rig.add(mag)
    rig.add(box(1.9, 0.5, 0.5, M.gun('#4b535b', 2), { at: [0, 0.32, 0.55], r: 0.05 }), box(1.9, 0.5, 0.5, M.gun('#4b535b', 2), { at: [0, 0.32, -0.55], r: 0.05 }), box(2.3, 0.2, 1.9, M.gun('#2f363c', 2), { at: [0, 0.08, 0], r: 0.05 }))
    const follower = box(0.86, 0.12, 0.3, M.plastic('#d98a16'), { r: 0.04 })
    const spring = tube(Array.from({ length: 160 }, (_, i) => [Math.cos(i * 0.5) * 0.34, i / 159, Math.sin(i * 0.5) * 0.12]), 0.018, M.metal('#cfd6db', 0.3), { n: 320, seg: 6 })
    rig.add(follower, spring)
    const PITCH = 0.165
    const rounds = Array.from({ length: total }, () => {
      const b = bullet()
      b.rotation.z = -Math.PI / 2
      b.scale.setScalar(1.12)
      rig.add(b)
      return b
    })
    // Boîte de cartouches
    const boxAt = V(2.75, 0, 0.55)
    rig.add(box(2.1, 0.5, 1.5, M.matte('#8c6a3e'), { at: [boxAt.x, 0.25, boxAt.z], r: 0.02 }), box(1.95, 0.06, 1.35, M.matte('#1b1610'), { at: [boxAt.x, 0.49, boxAt.z] }))
    const stock = Array.from({ length: 28 }, (_, i) => {
      const b = bullet()
      b.position.set(boxAt.x - 0.81 + (i % 7) * 0.27, 0.3, boxAt.z - 0.42 + Math.floor(i / 7) * 0.28)
      rig.add(b)
      return b
    })
    const carried = bullet()
    carried.scale.setScalar(1.12)
    const tool = hold('pinch', group(carried), worker({ at: 0.2, roll: 1.25, tilt: 0.1, scale: 0.72 }))
    carried.position.y = -0.1
    rig.add(tool)
    let count = 0
    let push = -9
    let sink = 0
    rig.backdrop((s) => shopSet(s, {}), { blur: 3 })
    return {
      hit() {
        count = Math.min(total, count + 1)
        push = rig.time
        rig.shake(0.18)
      },
      update(_, dt) {
        sink = damp(sink, count, 26, dt)
        const top = y0 + H - 0.1
        rounds.forEach((b, i) => {
          // i = 0 : première entrée, donc tout au fond
          b.visible = i < count
          b.position.set(-0.41, top - (sink - 1 - i) * PITCH, (i % 2 ? 1 : -1) * 0.045)
        })
        const fy = top - sink * PITCH - 0.02
        follower.position.set(0, fy, 0)
        spring.position.y = y0 + 0.08
        spring.scale.y = Math.max(0.05, fy - y0 - 0.12)
        // La main : boîte → chargeur → pression du pouce
        const t = rig.time - push
        const done = count >= total
        const at = V(0.1, top + 0.55, 0.12)
        if (t < 0.09) at.set(0.02, top + 0.12, 0.06)
        else if (t < 0.2) at.copy(boxAt).add(V(0, 1.1, 0))
        if (done) at.set(4, 3, 3)
        carried.visible = !done && (t > 0.16 || t < 0.05)
        dampV(tool.position, at, t < 0.09 ? 60 : 22, dt)
        tool.rotation.z = -0.12
        carried.rotation.z = -Math.PI / 2 * smooth(1 - (tool.position.x - 0.1) / 1.6)
        stock.forEach((b, i) => { b.visible = i < 28 - count })
      },
    }
  }
}

/* ---------- Presse : sertir les munitions, mouler un pain (paste, powder) ou des comprimés (pills) ---------- */

export function pressScene(mode = 'ammo') {
  return (rig) => {
    const ammo = mode === 'ammo'
    shop(rig, { cold: !ammo, mat: ammo ? [8.6, 5.2] : null, matAt: [0, 0, 0.6] })
    rig.view([1.3, 4.0, 9.2], [0.35, 1.95, 0], 32)
    rig.key({ color: ammo ? '#ffe2ba' : '#e6fbff', power: 3.4, at: [-4, 8, 5], look: [0, 1.5, 0], span: 5 })
    rig.lamp(ammo ? '#8fb4ff' : '#8feaff', 18, [5, 4, -3], 18)
    const paint = new THREE.MeshPhysicalMaterial({ color: ammo ? '#a3231a' : '#1f5b8f', roughness: 0.4, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.25 })
    const X = ammo ? 0.62 : 1.45
    // Bâti
    rig.add(
      box(X * 2 + 1.4, 0.28, 1.9, paint, { at: [0, 0.14, 0], r: 0.08 }),
      box(X * 2 + 0.9, 0.5, 0.9, paint, { at: [0, 3.95, 0], r: 0.1 }),
      ...[-1, 1].map((k) => cyl(0.13, 0.13, 3.7, M.chrome(), { at: [k * X, 2.05, 0] })),
      ...[-1, 1].flatMap((k) => [0.32, 4.24].map((y) => cyl(0.2, 0.2, 0.14, M.metal('#aab3ba', 0.35), { at: [k * X, y, 0], seg: 6 }))),
      ...[-1, 1].flatMap((k) => [-1, 1].map((z) => cyl(0.11, 0.11, 0.08, M.metal('#aab3ba', 0.35), { at: [k * (X + 0.45), 0.31, z * 0.7], seg: 6 }))),
    )
    const ram = group()
    rig.add(ram)
    const pills = mode === 'pills'
    const colr = pills ? '#ff8cc3' : mode === 'paste' ? '#e9e1cd' : '#f5f4f1'
    const pw = new THREE.MeshStandardMaterial({ color: colr, roughness: 0.95 })
    let item
    let heap
    if (ammo) {
      // Matrice en haut, piston qui monte la cartouche
      rig.add(lathe([[0, 2.75], [0.2, 2.75], [0.24, 2.8], [0.24, 3.3], [0.34, 3.34], [0.34, 3.56], [0.26, 3.6], [0.26, 3.75]], M.metal('#c6ced4', 0.28), { seg: 48 }))
      rig.add(cyl(0.3, 0.3, 0.1, M.brass(), { at: [0, 3.42, 0], seg: 6 }))
      ram.add(cyl(0.2, 0.2, 1.6, M.chrome(), { at: [0, 0.5, 0] }), cyl(0.3, 0.3, 0.16, M.gun(), { at: [0, 1.36, 0] }))
      item = bullet()
      item.scale.setScalar(1.7)
      item.position.y = 1.44
      ram.add(item)
    } else {
      ram.add(cyl(0.34, 0.34, 1.6, M.chrome(), { at: [0, 3.2, 0] }), box(2.0, 0.2, 1.3, M.metal('#c6ced4', 0.3), { at: [0, 2.32, 0], r: 0.03 }), box(1.62, 0.3, 0.98, M.metal('#dfe5e9', 0.2), { at: [0, 2.12, 0], r: 0.03 }))
      const steel = M.metal('#bcc5cb', 0.32)
      rig.add(box(2.2, 0.14, 1.5, steel, { at: [0, 0.36, 0], r: 0.03 }), box(0.14, 0.62, 1.3, steel, { at: [-0.92, 0.72, 0], r: 0.02 }), box(0.14, 0.62, 1.3, steel, { at: [0.92, 0.72, 0], r: 0.02 }), box(1.8, 0.62, 0.12, steel, { at: [0, 0.72, -0.56], r: 0.02 }), box(1.8, 0.4, 0.12, steel, { at: [0, 0.6, 0.56], r: 0.02 }))
      heap = mesh(rock(6, 0.12, 4), pw, { at: [0, 0.62, 0], scale: [0.82, 0.55, 0.48] })
      item = pills
        ? group(...Array.from({ length: 12 }, (_, i) => cyl(0.17, 0.17, 0.16, pw, { at: [-0.6 + (i % 4) * 0.4, 0.56, -0.34 + Math.floor(i / 4) * 0.34], seg: 28 })))
        : box(1.66, 0.34, 1.0, pw, { at: [0, 0.6, 0], r: 0.04 })
      item.visible = false
      rig.add(heap, item)
    }
    // Manomètre
    const face = drawn(256, 256, (c) => {
      c.fillStyle = '#f6f4ec'
      c.fillRect(0, 0, 256, 256)
      c.strokeStyle = '#17191c'
      for (let i = 0; i <= 20; i++) {
        const a = Math.PI * (0.75 + (i / 20) * 1.5)
        c.strokeStyle = i > 15 ? '#c3271c' : '#17191c'
        c.lineWidth = i % 5 ? 3 : 7
        c.beginPath()
        c.moveTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104)
        c.lineTo(128 + Math.cos(a) * (i % 5 ? 90 : 80), 128 + Math.sin(a) * (i % 5 ? 90 : 80))
        c.stroke()
      }
      c.fillStyle = '#17191c'
      c.font = '700 24px Arial'
      c.textAlign = 'center'
      c.fillText('bar', 128, 196)
    })
    const needle = group(box(0.025, 0.24, 0.012, M.matte('#c3271c'), { at: [0, 0.09, 0], r: 0.004 }), cyl(0.03, 0.03, 0.02, M.matte('#17191c'), { rot: [Math.PI / 2, 0, 0] }))
    needle.position.set(0, 3.97, 0.56)
    rig.add(cyl(0.36, 0.36, 0.12, M.chrome(), { at: [0, 3.97, 0.48], rot: [Math.PI / 2, 0, 0] }), mesh(new THREE.CircleGeometry(0.32, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 }), { at: [0, 3.97, 0.546] }), needle)
    // Levier et main
    const pivot = V(X + 0.55, ammo ? 1.1 : 3.3, 0.35)
    const lever = group(cyl(0.06, 0.07, 2.4, M.chrome(), { at: [0, 1.2, 0] }), mesh(new THREE.SphereGeometry(0.2, 28, 20), M.plastic('#17191c', 0.2), { at: [0, 2.45, 0] }))
    const swing = group(hold('grip', lever, worker({ at: 1.95, roll: 2.6 })))
    swing.position.copy(pivot)
    rig.add(swing, cyl(0.2, 0.2, 0.5, M.gun(), { at: [pivot.x, pivot.y, 0.15], rot: [Math.PI / 2, 0, 0] }))
    // Pièces finies qui s'empilent
    const pile = Array.from({ length: 4 }, (_, i) => {
      const o = ammo ? bullet() : pills ? group(...Array.from({ length: 9 }, (_, k) => cyl(0.17, 0.17, 0.12, pw, { at: [Math.cos(k * 2.4) * 0.17 * Math.sqrt(k * 2), -0.1 + (k % 3 === 2 ? 0.1 : 0), Math.sin(k * 2.4) * 0.14 * Math.sqrt(k * 2)], rot: [k % 3 === 2 ? 0.25 : 0, 0, 0], seg: 28 }))) : group(box(1.5, 0.34, 0.95, pw, { r: 0.05 }), box(1.54, 0.37, 0.98, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, roughness: 0.08, clearcoat: 1 }), { r: 0.06, cast: false }), box(1.56, 0.385, 0.2, M.plastic('#8a6a3a', 0.35), { r: 0.03 }))
      if (ammo) {
        o.scale.setScalar(1.7)
        o.position.set(-2.1 - (i % 2) * 0.42, 0, 0.6 - Math.floor(i / 2) * 0.45)
      } else {
        o.position.set(-3.1 + (i === 2 ? 0.1 : 0), 0.17 + (i === 2 ? 0.36 : 0), i === 1 ? -0.6 : i === 2 ? 0.1 : 0.55)
        o.rotation.y = [0.1, -0.05, 0.3, 0][i]
      }
      o.visible = false
      rig.add(o)
      return o
    })
    const dust = smoke(rig, 40)
    const bits = grains(rig, rock(2, 0.4, 0), ammo ? M.brass() : pw, 90)
    let at = -9
    let good = false
    let n = 0
    let stored = 0
    rig.backdrop((s) => (ammo ? shopSet(s, {}) : clandestinSet(s, {})), { blur: 3 })
    return {
      act(ok) {
        at = rig.time
        good = ok
        if (ok) n++
      },
      update(_, dt) {
        const t = rig.time - at
        const reach = good ? 1 : 0.55
        const down = (t < 0.22 ? smooth(t / 0.22) : t < 0.42 ? 1 : 1 - smooth((t - 0.42) / 0.4)) * reach
        ram.position.y = ammo ? down * 1.02 : -down * 1.16
        swing.rotation.z = (ammo ? -0.25 : -0.75) - down * (ammo ? 1.15 : 1.1)
        swing.rotation.x = 0.12
        needle.rotation.z = 2.1 - down * 3.6 + noise(rig.time * 9) * 0.06
        if (t >= 0.2 && t - dt < 0.2 && at > 0) {
          rig.shake(good ? 0.9 : 0.35)
          const k = good ? 1 : 0.4
          for (let i = 0; i < 26 * k; i++) {
            const a = Math.random() * 6.28
            bits.emit({ at: ammo ? [Math.cos(a) * 0.2, 2.75, Math.sin(a) * 0.2] : [Math.cos(a) * 0.95, 0.95, Math.sin(a) * 0.6], vel: [Math.cos(a) * 1.7, 1.2 + Math.random() * 1.6, Math.sin(a) * 1.7], size: ammo ? 0.018 : 0.03, life: 0.9 })
          }
          for (let i = 0; i < 9 * k; i++) dust.emit({ at: [(Math.random() - 0.5) * (ammo ? 0.4 : 1.8), ammo ? 2.8 : 0.95, 0.4], vel: [(Math.random() - 0.5) * 1.1, 0.4, 0.6], size: 0.6, grow: 1.8, alpha: ammo ? 0.1 : 0.16, color: ammo ? '#cfc6b8' : colr })
        }
        if (good && t > 0.95 && stored < n) {
          pile[stored % pile.length].visible = true
          pile[stored % pile.length].userData.at = rig.time
          stored = n
        }
        for (const p of pile) if (p.visible) p.scale.setScalar((ammo ? 1.7 : 1) * Math.max(0.01, outBack((rig.time - p.userData.at) / 0.35)))
        if (ammo) item.visible = !(good && t > 0.9 && t < 1.1)
        else {
          const flat = good && t > 0.12 && t < 0.95
          item.visible = flat
          heap.visible = !flat && !(good && t < 1.15 && t > 0.9)
          heap.scale.y = 0.55 - (good ? 0 : down * 0.2)
        }
        dust.step(dt)
        bits.step(dt)
      },
    }
  }
}
