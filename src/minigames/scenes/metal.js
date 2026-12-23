import * as THREE from 'three'
import { box, cyl, extrude, group, lathe, mesh, put, rock, scatter, surface, tube } from '../engine/geo'
import * as M from '../engine/materials'
import { hold } from '../engine/hand'
import { flames, grains, pour, smoke } from '../engine/fx'
import { V, clamp, damp, dampV, fbm, lerp, noise, outBack, rng, smooth } from '../engine/util'

/* MÉTALLURGIE — mine, bain de traitement, creuset, moules et enclume */

const smith = (o) => ({ glove: M.leather('#a9682f', '#4a2811', 1.5), sleeve: ['#3a3f46', '#1f2227'], ...o })
const rand = (k) => (Math.random() - 0.5) * k
const rockMat = () => new THREE.MeshStandardMaterial({ roughness: 0.95 })

// Couleurs de chaque matière : [gangue, éclat, métal chaud]
export const ORES = {
  fer: { rock: ['#6d5c55', '#57483f', '#7d6a60'], shine: '#d8743a', bar: '#aab3bc', tint: [1, 1, 1] },
  cuivre: { rock: ['#5f6a66', '#4a5450', '#6f7a73'], shine: '#3fbf9a', bar: '#c9764a', tint: [1.05, 0.82, 0.75] },
  charbon: { rock: ['#2b2d31', '#1f2124', '#3a3d42'], shine: '#8a94a3', bar: '#33363b', tint: [1, 1, 1] },
}

const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float flow(vec2 p, float t){ return n2(p + vec2(t * 0.25, -t * 0.12)) * 0.6 + n2(p * 2.3 + vec2(-t * 0.3, t * 0.2)) * 0.4; }
  vec3 hot(float n, float k){ vec3 c = mix(vec3(0.75, 0.06, 0.01), vec3(2.3, 0.62, 0.07), smoothstep(0.15, 0.6, n)); return mix(c, vec3(3.6, 2.0, 0.62), smoothstep(0.55, 0.9, n) * k); }`

// Métal en fusion : surface qui coule doucement ; k = chaleur (0 à 1)
function molten({ sx = 3, sy = 3, tint = [1, 1, 1] } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 }, tint: { value: V(...tint) } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t; uniform float k; uniform vec3 tint; varying vec2 u; ${NOISE}
      void main(){ float n = flow(u * vec2(${sx.toFixed(1)}, ${sy.toFixed(1)}), t); gl_FragColor = vec4(hot(n, k) * tint * (0.25 + k * 0.75), 1.0); }`,
  })
}

/* Pièce coulée : l'icône de l'objet en relief. fill : remplissage du moule (bas → haut),
   heat : 1 = en fusion, 0 = couleurs normales de l'objet. */
function castPiece(url, size, layers = 6) {
  const share = { map: { value: null }, has: { value: 0 }, heat: { value: 1 }, fill: { value: 1 }, t: { value: 0 } }
  if (url) {
    new THREE.TextureLoader().load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      tex.userData.own = true
      share.map.value = tex
      share.has.value = 1
    }, undefined, () => {})
  }
  const g = group()
  for (let i = 0; i < layers; i++) {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...share, shade: { value: lerp(0.35, 1, i / (layers - 1 || 1)) } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform float has, heat, fill, t, shade; varying vec2 u; ${NOISE}
        void main(){
          vec4 c = texture2D(map, u);
          if (has < 0.5) { vec2 q = abs(u - 0.5) - vec2(0.34, 0.16); c = vec4(vec3(0.32), step(max(q.x, q.y), 0.0)); }
          if (c.a < 0.45 || u.y > fill + n2(vec2(u.x * 7.0, t * 2.0)) * 0.05 * step(fill, 0.995)) discard;
          float l = dot(c.rgb, vec3(0.3, 0.6, 0.1));
          vec3 m = hot(flow(u * 5.0, t) * 0.65 + 0.2 + l * 0.25, heat) * (0.35 + heat * 0.65);
          gl_FragColor = vec4(mix(c.rgb * shade * 1.15, m * mix(shade, 1.0, 0.5), smoothstep(0.0, 0.55, heat)), 1.0); }`,
    })
    g.add(mesh(new THREE.PlaneGeometry(size, size), m, { rot: [-Math.PI / 2, 0, 0], at: [0, i * 0.022, 0], cast: false, receive: false }))
  }
  g.userData.set = (o) => {
    for (const k in o) share[k].value = o[k]
  }
  return g
}

// Mur du fond d'un atelier sombre, éclairé par la forge
function forgeRoom(rig, { z = -4.2 } = {}) {
  rig.mood('shop', { intensity: 0.85, exposure: 1.05 })
  const dim = M.brick(9, 5).clone()
  dim.color.set('#7d6a62')
  const wall = box(34, 18, 0.5, dim, { at: [0, 5, z] })
  rig.add(wall, mesh(new THREE.PlaneGeometry(40, 30), M.stone('#6f675d', '#37322c', 8), { at: [0, -0.01, 6], rot: [-Math.PI / 2, 0, 0], cast: false }))
}
// Braises qui montent
const embers = (rig) => {
  const s = smoke(rig, 70, { additive: true })
  return {
    emit: (at, k = 1) => s.emit({ at, vel: [rand(1.2), 0.9 + Math.random() * 1.6, rand(0.8)], size: 0.05 + Math.random() * 0.06, grow: 0, alpha: 1, life: 1.1 + Math.random(), color: '#ff9a3a', power: 3 * k }),
    step: s.step,
  }
}
// Gerbe d'étincelles
function sparkler(rig, max = 160) {
  const g = grains(rig, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), max, { gravity: 8, bounce: 0.35 })
  g.mesh.receiveShadow = false
  const colors = ['#fff0b8', '#ffc25a', '#ff8a2a'].map((c) => new THREE.Color(c).multiplyScalar(3))
  return {
    burst(at, n = 26, k = 1, up = 1) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283
        const s = (1.5 + Math.random() * 4) * k
        g.emit({ at: [at.x, at.y, at.z], vel: [Math.cos(a) * s, (0.8 + Math.random() * 3.4) * k * up, Math.sin(a) * s * 0.8 + 0.6], size: 0.014 + Math.random() * 0.018, shape: [1, 1, 4], life: 0.35 + Math.random() * 0.6, color: colors[i % 3] })
      }
    },
    step: g.step,
  }
}

/* ---------- Récolte : le filon ---------- */

export function mineScene(vein, sparks) {
  const ore = ORES[vein] || ORES.fer
  return (rig) => {
    rig.aspect = rig.tall ? 1.15 : undefined
    rig.view([0, 3.1, 10.2], [0, 2.55, 0], 32)
    rig.mood('shop', { intensity: 0.55, exposure: 1.1 })
    rig.key({ color: '#ffd9a0', power: 2.5, at: [-4.5, 6.5, 6], look: [0, 2, 0], span: 7 })
    const zAt = (x, y) => (fbm(x * 0.55 + 9, y * 0.55 + 3, 2) - 0.45) * 2.4 + (fbm(x * 1.9, y * 1.9, 7) - 0.45) * 0.75 - 0.5
    const wall = surface(150, 90, (u, v) => {
      const x = (u - 0.5) * 20
      const y = 8.5 - v * 10
      return [x, y, zAt(x, y)]
    }, M.stone(ore.rock[0], '#2c2522', 4))
    rig.add(wall)
    rig.add(mesh(new THREE.PlaneGeometry(26, 14), M.soil('#5d4a3a', '#241a12', 5), { at: [0, -0.35, 5], rot: [-Math.PI / 2, 0, 0], cast: false }))
    const r = rng(31)
    // Minerai pris dans la roche, en traînée
    const shine = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.75 })
    rig.add(scatter(rock(5, 0.3, 1, true), shine, 210, (i) => {
      const x = (r() - 0.5) * 11
      const y = 2.6 + Math.sin(x * 0.7) * 0.9 + (r() - 0.5) * (i % 3 ? 1.5 : 4.4)
      const s = 0.06 + r() * r() * 0.26
      return { at: [x, y, zAt(x, y) + 0.02], rot: [r() * 6, r() * 6, r() * 6], scale: [s, s * 0.8, s], color: i % 4 ? ore.shine : ore.rock[2] }
    }))
    rig.add(scatter(rock(8, 0.3, 1, true), rockMat(), 90, (i) => ({ at: [(r() - 0.5) * 14, -0.25, 0.4 + r() * 3], rot: [r() * 6, r() * 6, 0], scale: 0.08 + r() * 0.24, color: ore.rock[i % 3] })))
    // Boisage de la galerie et lanterne
    const timber = M.wood('#7d5834', '#3a2413', 1, 3)
    for (const x of [-5.6, 5.6]) rig.add(box(0.62, 9, 0.62, timber, { at: [x, 3, 1.5], rot: [0, 0, x * 0.006], r: 0.07 }))
    rig.add(box(12.6, 0.66, 0.7, M.wood('#7d5834', '#3a2413', 4, 1), { at: [0, 6.5, 1.5], r: 0.07 }))
    const lantern = group(cyl(0.2, 0.24, 0.1, M.gun(), { at: [0, -0.3, 0] }), cyl(0.17, 0.17, 0.46, M.glass('#ffe2a8', 0.25, 0.5), { cast: false }), mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5, 1.8) }), { cast: false }), cyl(0.08, 0.22, 0.16, M.gun(), { at: [0, 0.31, 0] }), tube([[0, 0.38, 0], [0, 0.9, 0]], 0.018, M.gun()))
    lantern.position.set(-4.3, 5.2, 1.9)
    rig.add(lantern)
    const lamp = rig.lamp('#ffb765', 26, [-4.2, 5, 2.6], 14)
    rig.lamp('#7fa8ff', 5, [6, 4, 5], 14)
    // Wagonnet au premier plan : il se remplit pendant la récolte
    const rust = M.gun('#7a5a48', 3)
    const cart = group(
      surface(40, 6, (u, v) => {
        const a = u * Math.PI * 2 + Math.PI / 4
        const sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
        const k = lerp(1.25, 0.95, v)
        return [Math.cos(a) * k * sq * 1.15, lerp(1.35, 0.35, v), -Math.sin(a) * k * sq * 0.7]
      }, Object.assign(rust.clone(), { side: THREE.DoubleSide })),
      box(2.9, 0.12, 0.12, rust, { at: [0, 1.36, 0.88] }), box(2.9, 0.12, 0.12, rust, { at: [0, 1.36, -0.88] }), box(0.12, 0.12, 1.8, rust, { at: [-1.44, 1.36, 0] }), box(0.12, 0.12, 1.8, rust, { at: [1.44, 1.36, 0] }),
      ...[-0.75, 0.75].map((x) => cyl(0.32, 0.32, 0.14, M.steel('#8d8580', 0.5), { at: [x, 0.28, 0.72], rot: [Math.PI / 2, 0, 0] })),
    )
    const lumps = Array.from({ length: 46 }, (_, i) => ({ x: (r() - 0.5) * 2.3, z: (r() - 0.5) * 1.3, y: 0.55 + (i / 46) * 0.95 + r() * 0.1, s: 0.15 + r() * 0.16, a: r() * 6 }))
    const load = scatter(rock(4, 0.3, 1, true), rockMat(), 46, (i) => ({ color: i % 3 ? ore.rock[i % 3] : ore.shine }))
    cart.add(load)
    cart.position.set(rig.tall ? 1.9 : 4.15, rig.tall ? -0.35 : 0, 2.2)
    cart.rotation.y = -0.22
    rig.add(cart)

    // Pioche tenue à deux mains : pivot aux mains, le fer frappe la cible
    const iron = M.steel('#9aa2aa', 0.35)
    const head = group(
      extrude([[-1.15, -0.34], [-0.55, 0.02], [0, 0.13], [0.55, 0.02], [1.15, -0.34], [0.6, 0.2], [0, 0.34], [-0.6, 0.2]], 0.2, iron, { bevel: 0.03, rot: [0, Math.PI / 2, 0] }),
      box(0.3, 0.42, 0.4, iron, { at: [0, 0.18, 0] }),
    )
    head.rotation.x = Math.PI
    const L = 3.1
    const pick = group(head, cyl(0.075, 0.095, 3.9, M.wood('#b98a55', '#6d4524', 0.5, 2), { at: [0, 1.7, 0], seg: 20 }))
    const tool = hold('grip', pick, smith({ at: L, roll: 0.5, scale: 1.05 }))
    tool.add(hold('grip', group(), smith({ at: L - 0.95, roll: 0.9, scale: 1.05, left: true, flip: true })))
    const pivot = group(tool)
    const d = V(0.42, -0.72, 0.56).normalize()
    tool.quaternion.setFromUnitVectors(V(0, 1, 0), d)
    tool.position.copy(d).multiplyScalar(-L)
    rig.add(pivot)

    // Éclats brillants à cliquer
    const spots = sparks.map((s) => {
      const x = (s.x - 0.5) * (rig.tall ? 5.6 : 7.4)
      const y = 4.75 - s.y * 3.4
      const at = V(x, y, zAt(x, y) + 0.16)
      const gem = mesh(rock(s.id + 2, 0.3, 1, true), new THREE.MeshStandardMaterial({ color: ore.shine, roughness: 0.18, metalness: 0.85, emissive: new THREE.Color(ore.shine), emissiveIntensity: 0.5 }), { at: at.toArray(), scale: 0.001 })
      const halo = mesh(new THREE.PlaneGeometry(1, 1), haloMat('#ffe2a0'), { at: [at.x, at.y, at.z + 0.35], cast: false, receive: false })
      rig.add(gem, halo)
      return { at, gem, halo, gone: 0, out: V() }
    })
    const chips = grains(rig, rock(3, 0.4, 0), rockMat(), 160, { bounce: 0.2 })
    const spark = sparkler(rig, 90)
    const dust = smoke(rig, 40)
    const target = V(0.4, 2.6, 0)
    let swing = 0
    let aim = V(0.4, 2.6, 0)
    const strike = (at, big) => {
      rig.shake(big ? 0.5 : 0.22)
      spark.burst(at.clone().setZ(at.z + 0.2), big ? 22 : 8, 0.7)
      for (let i = 0; i < (big ? 26 : 12); i++) chips.emit({ at: [at.x + rand(0.3), at.y + rand(0.3), at.z + 0.2], vel: [rand(2.6), 0.6 + Math.random() * 2, 1 + Math.random() * 2], size: 0.035 + Math.random() * 0.08, floor: -0.35, life: 1.6, color: i % 4 ? ore.rock[i % 3] : ore.shine })
      dust.emit({ at: [at.x, at.y, at.z + 0.5], vel: [rand(0.4), 0.3, 0.7], size: 0.9, grow: 1.8, alpha: 0.2, color: '#b7a28c' })
    }
    return {
      spot: (i) => rig.project(spots[i].at),
      // Éclat ramassé : la pioche y va, le morceau saute dans le wagonnet
      take(i) {
        aim = spots[i].at.clone()
        target.copy(aim)
        swing = 0.42
        spots[i].gone = 0.0001
        strike(aim, true)
      },
      update({ t, progress, idle, alive }, dt) {
        const beat = 0.95
        const before = swing
        if (!idle) swing += dt / beat
        // 0 → 0,6 : la pioche monte ; 0,6 → 0,78 : elle tombe ; puis elle rebondit
        const k = swing % 1
        const up = idle ? 0.5 : k < 0.6 ? smooth(k / 0.6) : k < 0.78 ? 1 - smooth((k - 0.6) / 0.18) : 0
        if (!idle && before % 1 < 0.78 && k >= 0.78) {
          strike(aim, false)
          const a = noise(rig.time * 3, 4) * 6.283
          aim = V(Math.cos(a) * 1.7, 2.5 + Math.sin(a) * 0.9, 0)
          aim.z = zAt(aim.x, aim.y)
        }
        dampV(target, aim, k < 0.5 ? 5 : 1, dt)
        pivot.position.copy(target).addScaledVector(d, L).add(V(0, 0.35, 1.15))
        pivot.rotation.set(up * 0.95, 0, -up * 0.12)
        spots.forEach((s, i) => {
          const on = alive[i]
          if (s.gone) {
            s.gone = Math.min(1, s.gone + dt * 1.5)
            const q = smooth(s.gone)
            s.gem.position.set(lerp(s.at.x, cart.position.x, q), lerp(s.at.y, 1.4, q) + Math.sin(q * Math.PI) * 1.6, lerp(s.at.z, 3, q))
            s.gem.rotation.x += dt * 9
            s.gem.scale.setScalar(s.gone >= 1 ? 0.001 : 0.3)
            s.halo.material.uniforms.a.value = 0
            return
          }
          const g = damp(s.gem.scale.x, on ? 0.3 : 0.001, 9, dt)
          s.gem.scale.setScalar(g)
          s.gem.rotation.y = rig.time * 1.4
          s.gem.material.emissiveIntensity = 0.7 + Math.sin(rig.time * 9) * 0.4
          s.halo.material.uniforms.a.value = damp(s.halo.material.uniforms.a.value, on ? 0.9 : 0, 9, dt)
          s.halo.scale.setScalar(1.9 + Math.sin(rig.time * 7) * 0.25)
          s.halo.rotation.z = rig.time * 0.7
        })
        lumps.forEach((l, i) => put(load, i, [l.x, l.y, l.z], [l.a, l.a * 2, 0], l.s * clamp(progress * 46 - i + 0.4)))
        lamp.intensity = 26 + noise(rig.time * 7, 2) * 7
        lantern.rotation.z = Math.sin(t / 900) * 0.05
        chips.step(dt)
        spark.step(dt)
        dust.step(dt)
      },
    }
  }
}

// Éclat en étoile, additif
function haloMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color).multiplyScalar(1.5) }, a: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 c; uniform float a; varying vec2 u;
      void main(){ float r = length(u) * 2.0; float s = 0.012 / (abs(u.x) + 0.012) + 0.012 / (abs(u.y) + 0.012);
        float v = (exp(-r * 4.5) * 0.9 + s * 0.35 * smoothstep(1.0, 0.0, r)) * smoothstep(1.0, 0.7, r); gl_FragColor = vec4(c, v * a); }`,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  })
}

/* ---------- Traitement : le bain, dont on retire les scories ---------- */

export function refineScene(kind, sparks) {
  const ore = ORES[kind] || ORES.fer
  return (rig) => {
    rig.aspect = rig.tall ? 1.2 : undefined
    rig.view([0, 7.7, 7.7], [0, 1.05, -0.75], 34)
    forgeRoom(rig, { z: -5 })
    rig.key({ color: '#ffe0b8', power: 1.7, at: [-4, 8, 5], look: [0, 0.5, 0], span: 7 })
    const W = 7
    const D = 3.3
    const Y = 1
    const fire = M.brick(5, 0.7)
    const side = M.brick(2.6, 0.7)
    rig.add(
      box(W + 0.9, 1.3, 0.45, fire, { at: [0, 0.65, D / 2 + 0.22], r: 0.07 }), box(W + 0.9, 1.3, 0.45, fire, { at: [0, 0.65, -D / 2 - 0.22], r: 0.07 }),
      box(0.45, 1.3, D + 0.6, side, { at: [-W / 2 - 0.22, 0.65, 0], r: 0.07 }), box(0.45, 1.3, D + 0.6, side, { at: [W / 2 + 0.22, 0.65, 0], r: 0.07 }),
    )
    for (const x of [-2.6, 0, 2.6]) rig.add(box(0.16, 1.34, 0.06, M.gun('#4a4540'), { at: [x, 0.66, D / 2 + 0.47] }))
    rig.add(box(W + 1, 0.12, 0.08, M.gun('#4a4540'), { at: [0, 0.95, D / 2 + 0.48] }))
    const bath = molten({ sx: 7, sy: 3.4, tint: ore.tint })
    rig.add(mesh(new THREE.PlaneGeometry(W, D), bath, { at: [0, Y, 0], rot: [-Math.PI / 2, 0, 0], cast: false, receive: false }))
    const glow = [rig.lamp('#ff7a2a', 14, [-2, 2.2, 0.4], 9), rig.lamp('#ff8a3a', 14, [2, 2.2, 0.4], 9)]
    // Goulotte d'où tombe le minerai
    const chute = group(box(1.5, 0.1, 2.6, M.steel('#8b9299', 0.5)), box(0.1, 0.42, 2.6, M.steel('#8b9299', 0.5), { at: [-0.75, 0.18, 0] }), box(0.1, 0.42, 2.6, M.steel('#8b9299', 0.5), { at: [0.75, 0.18, 0] }))
    chute.position.set(-2.5, 2.7, -2.5)
    chute.rotation.x = 0.55
    rig.add(chute)
    const lumps = grains(rig, rock(4, 0.3, 1, true), rockMat(), 60, { bounce: 0 })
    // Lingots qui s'alignent sur le râtelier au fond
    rig.add(box(5.6, 0.16, 1.5, M.steelTop('#70777d'), { at: [1.7, 1.55, -3.1] }), ...[-0.8, 4.2].map((x) => box(0.16, 1.5, 1.3, M.gun(), { at: [x, 0.75, -3.1] })))
    const barGeo = barShape()
    const bars = Array.from({ length: 10 }, (_, i) => {
      const m = mesh(barGeo, new THREE.MeshStandardMaterial({ color: ore.bar, metalness: 0.9, roughness: 0.38, emissive: '#ff5a14', emissiveIntensity: 0 }), { at: [-0.55 + (i % 5) * 1.08, 1.64 + Math.floor(i / 5) * 0.34, -3.1] })
      m.visible = false
      rig.add(m)
      return m
    })
    // Scories : croûtes sombres qui remontent à la surface
    const spots = sparks.map((s) => {
      const at = V((s.x - 0.5) * 6.1, Y + 0.02, (s.y - 0.5) * 2.5)
      const crust = mesh(rock(s.id + 11, 0.32, 2, true), new THREE.MeshStandardMaterial({ color: '#2b2321', roughness: 1, emissive: '#ff4a10', emissiveIntensity: 0.05 }), { at: at.toArray(), scale: 0.001 })
      rig.add(crust)
      return { at, crust, k: 0, gone: 0 }
    })
    // Écumoire à long manche
    const steel = M.steel('#aeb6bd', 0.4)
    const skim = group(lathe([[0, 0.02], [0.42, 0.05], [0.55, 0.17], [0.52, 0.18], [0.4, 0.09], [0, 0.06]], steel, { seg: 40 }), cyl(0.045, 0.045, 4.6, steel, { at: [0, 2.35, 0], seg: 16 }))
    const tool = hold('grip', skim, smith({ at: 3.4, roll: 2.5, scale: 1 }))
    tool.rotation.set(0.86, 0, -0.35)
    rig.add(tool)
    const spark = sparkler(rig, 90)
    const steam = smoke(rig, 40)
    const ember = embers(rig)
    const to = V(1, Y, 0.8)
    let dip = 0
    return {
      spot: (i) => rig.project(spots[i].at),
      take(i) {
        spots[i].gone = 0.0001
        dip = 1
        spark.burst(spots[i].at.clone().setY(Y + 0.1), 24, 0.6, 1.3)
        rig.shake(0.15)
      },
      update({ progress, idle, alive, pointer }, dt) {
        bath.uniforms.t.value = rig.time
        bath.uniforms.k.value = 0.75 + Math.sin(rig.time * 1.3) * 0.08
        glow.forEach((l, i) => (l.intensity = 13 + noise(rig.time * 5, i * 9) * 6))
        if (pointer) to.copy(rig.ground(pointer.x, pointer.y, Y))
        to.set(clamp(to.x, -3.2, 3.2), Y, clamp(to.z, -1.4, 1.4))
        dip = damp(dip, 0, 5, dt)
        dampV(tool.position, V(to.x, Y + 0.12 + (idle ? 0.7 : 0) + dip * 0.35, to.z), 16, dt)
        spots.forEach((s, i) => {
          if (s.gone) {
            // La croûte part avec l'écumoire, puis disparaît
            s.gone = Math.min(1, s.gone + dt * 1.8)
            s.crust.position.set(tool.position.x, tool.position.y + 0.14 + s.gone * 0.5, tool.position.z)
            s.crust.scale.setScalar(0.3 * (1 - smooth(s.gone)) + 0.001)
            return
          }
          s.k = damp(s.k, alive[i] ? 1 : 0, 7, dt)
          s.crust.scale.set(0.56 * s.k + 0.001, 0.17 * s.k + 0.001, 0.46 * s.k + 0.001)
          s.crust.position.y = Y + Math.sin(rig.time * 3 + i) * 0.02
          s.crust.rotation.y = i + rig.time * 0.2
        })
        bars.forEach((b, i) => {
          const k = clamp(progress * 10.4 - i - 0.4)
          b.visible = k > 0
          b.position.y = 1.64 + Math.floor(i / 5) * 0.34 + (1 - outBack(k)) * 0.8
          const age = clamp((progress * 10.4 - i - 0.4) / 3)
          b.material.emissiveIntensity = (1 - age) * 2.6
        })
        if (!idle && progress < 0.93) {
          if (Math.random() < dt * 5) lumps.emit({ at: [-2.5 + rand(0.9), 3.3, -3.3], vel: [0, -0.4, 2.4], size: 0.12 + Math.random() * 0.12, floor: Y - 0.3, life: 0.95, color: ore.rock[Math.floor(Math.random() * 3)], hit: (p) => { p.life = 0.02; spark.burst(V(p.x, Y + 0.1, p.z), 5, 0.4) } })
        }
        if (Math.random() < dt * 14) ember.emit([rand(6.4), Y + 0.1, rand(2.8)])
        if (Math.random() < dt * 5) steam.emit({ at: [rand(6), Y + 0.4, rand(2)], vel: [0.1, 0.8, -0.2], size: 1.2, grow: 1.8, alpha: 0.07, life: 2.2, color: '#ffc9a0' })
        lumps.step(dt)
        spark.step(dt)
        steam.step(dt)
        ember.step(dt)
      },
    }
  }
}

// Lingot trapézoïdal
function barShape() {
  const g = new THREE.CylinderGeometry(0.62, 0.72, 0.3, 4, 1)
  g.rotateY(Math.PI / 4)
  g.scale(0.9, 1, 1.25)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}

/* ---------- Fonte 1 : chauffer le creuset ---------- */

const clay = () => M.stone('#6b5a50', '#2f2620', 1.6)
function crucible(material) {
  return lathe([[0, 0], [0.62, 0], [0.74, 0.12], [0.96, 1.2], [1.0, 1.72], [0.86, 1.72], [0.82, 1.2], [0.6, 0.2], [0, 0.18]], material, { seg: 56 })
}

export function heatScene() {
  return (rig) => {
    rig.aspect = rig.tall ? 1.15 : undefined
    rig.view([0.5, 4.9, 8.6], [0.1, 2, 0], 32)
    forgeRoom(rig)
    rig.key({ color: '#ffdcb0', power: 1.4, at: [-5, 8, 6], look: [0, 1.5, 0], span: 7 })
    // Foyer en briques et hotte
    rig.add(box(6.4, 1.2, 4, M.brick(3, 0.7), { at: [0, 0.6, -0.6], r: 0.05 }), box(6.7, 0.16, 0.34, M.stone('#8d8272', '#4b4239', 3), { at: [0, 1.24, 1.26] }), box(0.34, 0.16, 4, M.stone('#8d8272', '#4b4239', 3), { at: [-3.18, 1.24, -0.6] }), box(0.34, 0.16, 4, M.stone('#8d8272', '#4b4239', 3), { at: [3.18, 1.24, -0.6] }))
    rig.add(surface(4, 6, (u, v) => {
      const a = u * Math.PI * 2 + Math.PI / 4
      const k = lerp(1.1, 3.7, v)
      return [Math.cos(a) * k * 1.25, lerp(9, 5.1, v), -Math.sin(a) * k * 0.75 - 1]
    }, Object.assign(M.gun('#4d4a48', 3).clone(), { side: THREE.DoubleSide, flatShading: true })))
    const r = rng(6)
    const coalMat = new THREE.MeshStandardMaterial({ color: '#2a2422', roughness: 0.95, emissive: '#ff4208', emissiveIntensity: 1 })
    // Chaque braise a sa propre lueur
    coalMat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * vColor.rgb;')
    }
    const coals = scatter(rock(7, 0.35, 1, true), coalMat, 230, () => {
      const a = r() * 6.283
      const q = 0.85 + r() * 1.75
      const hot = r()
      return { color: new THREE.Color(0.05, 0.05, 0.05).lerp(new THREE.Color(1, 1, 1), hot * hot), at: [Math.cos(a) * q * 1.05, 1.28 + (2.6 - q) * 0.13 + r() * 0.1, Math.sin(a) * q * 0.62 - 0.3], rot: [r() * 6, r() * 6, 0], scale: 0.13 + r() * 0.17 }
    })
    rig.add(coals)
    const fires = [flames(4.6, 3, { power: 0.6 }), flames(3.4, 2.4, { power: 0.5 })]
    fires[0].position.set(0, 2.6, -1.5)
    fires[1].position.set(0, 2.1, 0.75)
    rig.add(...fires)
    const pot = clay().clone()
    pot.emissive = new THREE.Color('#ff3a08')
    const melt = molten({ sx: 2.4, sy: 2.4 })
    const top = mesh(new THREE.CircleGeometry(0.84, 48), melt, { rot: [-Math.PI / 2, 0, 0], cast: false, receive: false })
    const barGeo = barShape()
    const bars = [[-0.22, 0.12, 0.5], [0.28, 0.3, -0.3], [0.02, 0.55, 0.1]].map(([x, y, a]) => {
      const m = mesh(barGeo, new THREE.MeshStandardMaterial({ color: '#aab3bc', metalness: 0.9, roughness: 0.4, emissive: '#ff4a10', emissiveIntensity: 0 }), { rot: [a, a * 2, 1.2 + a], scale: 0.72 })
      m.userData.base = [x, y]
      return m
    })
    const vat = group(crucible(pot), top, ...bars)
    vat.position.set(0, 1.42, -0.3)
    rig.add(vat)
    const light = rig.lamp('#ff7426', 20, [0, 3.2, 1.2], 12)
    // Soufflet : deux joues en bois, cuir plissé, tuyère vers le foyer
    const cheek = () => extrude([[-1.5, -0.12, 0.05], [-0.9, -0.62, 0.3], [0.2, -0.62, 0.3], [0.62, 0, 0.3], [0.2, 0.62, 0.3], [-0.9, 0.62, 0.3], [-1.5, 0.12, 0.05]], 0.12, M.wood('#9c6b3c', '#4f2f16', 1.4), { bevel: 0.02, rot: [-Math.PI / 2, 0, 0] })
    const topCheek = group(cheek(), cyl(0.08, 0.08, 1.3, M.wood('#9c6b3c', '#4f2f16', 0.5), { at: [0.72, 0.05, 0], rot: [Math.PI / 2, 0, 0] }))
    topCheek.children[0].position.x = 0
    const lung = Array.from({ length: 5 }, (_, i) => mesh(topCheek.children[0].geometry, M.leather('#7a4a26', '#3a2110', 1.4), { rot: [-Math.PI / 2, 0, 0], scale: [0.94 - (i % 2) * 0.05, 0.94 - (i % 2) * 0.05, 0.9] }))
    const grip = hold('grip', null, smith({ at: 0, roll: 2.85, scale: 0.95 }))
    grip.rotation.x = Math.PI / 2
    grip.position.set(0.72, 0.05, 0.1)
    topCheek.add(grip)
    const hinge = group(topCheek)
    const bellows = group(cheek(), ...lung, hinge, cyl(0.09, 0.16, 0.9, M.gun(), { at: [-1.75, 0.12, 0], rot: [0, 0, Math.PI / 2] }))
    hinge.position.set(-1.4, 0.12, 0)
    topCheek.position.set(1.4, 0, 0)
    bellows.position.set(3.35, 1.62, 2)
    bellows.rotation.y = -0.62
    rig.add(bellows, box(1.8, 1.4, 1.2, M.wood('#6d4a2b', '#38220f', 1), { at: [3.6, 0.75, 2.1] }))
    const ember = embers(rig)
    let squeeze = 0
    return {
      pot: () => rig.project(V(0, 2.5, 0.6)),
      update({ value, holding, melt: m, idle }, dt) {
        squeeze = damp(squeeze, holding ? 0.5 + Math.sin(rig.time * 11) * 0.5 : 0, holding ? 14 : 5, dt)
        hinge.rotation.z = 0.52 - squeeze * 0.46
        lung.forEach((l, i) => {
          const k = (i + 1) / 6
          l.position.y = 0.06 + k * 0.32 * (0.35 + (1 - squeeze) * 0.9)
          l.rotation.set(-Math.PI / 2, -hinge.rotation.z * k, 0)
        })
        const blow = holding && !idle ? 1 : 0
        fires.forEach((f, i) => {
          f.userData.step(rig.time * (1 + blow * 0.4) + i * 5)
          f.material.uniforms.k.value = damp(f.material.uniforms.k.value, 0.22 + value * 0.6 + blow * 0.25, 6, dt)
          f.scale.y = damp(f.scale.y, 0.65 + value * 0.5 + blow * 0.2, 6, dt)
        })
        coalMat.emissiveIntensity = 0.7 + value * 2.6 + blow * 0.6 + noise(rig.time * 4) * 0.3
        pot.emissiveIntensity = value ** 2 * 1.1
        light.intensity = 8 + value * 32 + noise(rig.time * 8) * 6
        melt.uniforms.t.value = rig.time
        melt.uniforms.k.value = 0.3 + value * 0.7
        top.position.y = 0.35 + m * 1.12
        top.visible = m > 0.03
        top.scale.setScalar(0.76 + m * 0.24)
        bars.forEach((b, i) => {
          const [x, y] = b.userData.base
          const k = clamp(m * 3.2 - i * 0.7)
          b.position.set(x, 1.05 + y - k * 1.1, 0)
          b.material.emissiveIntensity = 0.2 + value * 1.4 + k
          b.visible = k < 0.98
        })
        if (Math.random() < dt * (6 + value * 16 + blow * 22)) ember.emit([rand(3), 1.6, rand(1.4) - 0.2])
        ember.step(dt)
      },
    }
  }
}

/* ---------- Fonte 2 : couler dans trois moules ---------- */

export function pourScene(count, iconUrl) {
  return (rig) => {
    rig.aspect = rig.tall ? 1.2 : undefined
    rig.view([0, 7.1, 7], [0, 0.75, -0.25], 33)
    forgeRoom(rig, { z: -5 })
    rig.key({ color: '#ffe6c8', power: 2.1, at: [-4, 9, 4], look: [0, 0.4, 0], span: 7 })
    rig.worktop(box(14, 0.4, 6, M.wood('#7b5734', '#3b2413', 3, 1.4), { at: [0, -0.2, 0], r: 0.05 }))
    const X = (i) => (i - (count - 1) / 2) * 2.75
    const sand = M.soil('#a98b66', '#5e4830', 1.6)
    const frame = M.wood('#a67846', '#5c3a1c', 1.2, 0.4)
    const parts = Array.from({ length: count }, (_, i) => {
      const x = X(i)
      rig.add(box(2.16, 0.5, 2.16, sand, { at: [x, 0.25, 0.35], r: 0.03 }))
      for (const s of [-1, 1]) rig.add(box(2.5, 0.62, 0.16, frame, { at: [x, 0.31, 0.35 + s * 1.17], r: 0.03 }), box(0.16, 0.62, 2.4, frame, { at: [x + s * 1.17, 0.31, 0.35], r: 0.03 }))
      // Empreinte sombre dans le sable, puis la pièce qui se remplit
      const hollow = castPiece(iconUrl, 1.86, 1)
      const m = hollow.children[0].material
      m.fragmentShader = m.fragmentShader.replace(/gl_FragColor = .*;/, 'gl_FragColor = vec4(vec3(0.075, 0.05, 0.032), 1.0);')
      hollow.position.set(x, 0.512, 0.35)
      const piece = castPiece(iconUrl, 1.86, 3)
      piece.position.set(x, 0.516, 0.35)
      rig.add(hollow, piece)
      return { piece, heat: 1 }
    })
    // Creuset dans sa pince
    const pot = clay().clone()
    pot.emissive = new THREE.Color('#ff3a08')
    pot.emissiveIntensity = 0.9
    const melt = molten({ sx: 2, sy: 2 })
    const steel = M.gun('#5a5f66')
    const vat = group(crucible(pot), mesh(new THREE.CircleGeometry(0.84, 40), melt, { rot: [-Math.PI / 2, 0, 0], at: [0, 1.52, 0], cast: false, receive: false }), mesh(new THREE.TorusGeometry(0.99, 0.06, 10, 48), steel, { rot: [Math.PI / 2, 0, 0], at: [0, 1.05, 0] }), cyl(0.06, 0.06, 3.6, steel, { at: [0, 1.05, -2.7], rot: [Math.PI / 2, 0, 0] }))
    const gloveHand = hold('grip', null, smith({ at: 0, roll: 0.4, scale: 1.05 }))
    gloveHand.rotation.x = Math.PI / 2
    gloveHand.position.set(0, 1.05, -2.6)
    vat.add(gloveHand)
    vat.scale.setScalar(0.72)
    // Pivot au bec, pour que le filet parte toujours du même endroit
    vat.position.set(0, -1.72 * 0.72, -1 * 0.72)
    const lip = group(vat)
    lip.position.set(X(0), 2.55, 0.1)
    rig.add(lip)
    const stream = pour(rig, new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 1.7, 0.35) }), { r: 0.085 })
    const light = rig.lamp('#ff8a3a', 6, [0, 2, 1.4], 8)
    const spark = sparkler(rig, 140)
    const steam = smoke(rig, 50)
    let tilt = 0.12
    return {
      mould: (i) => ({ top: rig.project(V(X(i), 0.55, -0.85)), bottom: rig.project(V(X(i), 0.55, 1.75)), half: rig.project(V(X(i) + 1.1, 0.55, 1.75)).x - rig.project(V(X(i), 0.55, 1.75)).x }),
      spill(i) {
        rig.shake(0.5)
        spark.burst(V(X(i), 0.7, 0.4), 50, 1)
      },
      update({ index, holding, fills, idle }, dt) {
        const i = Math.min(index, count - 1)
        lip.position.x = damp(lip.position.x, X(i), 7, dt)
        const near = Math.abs(lip.position.x - X(i)) < 0.5
        tilt = damp(tilt, holding ? 1.02 : idle ? 0.05 : 0.3, holding ? 16 : 10, dt)
        lip.rotation.x = tilt
        lip.position.y = damp(lip.position.y, index >= count ? 3.3 : 2.55, 4, dt)
        melt.uniforms.t.value = rig.time
        const a = V(lip.position.x, lip.position.y - 0.04, lip.position.z + 0.06)
        const end = stream.update(holding && near, a, 0, 0.5, 0.56, rig.time, dt)
        light.position.x = lip.position.x
        light.intensity = 6 + (holding ? 16 : 0) + noise(rig.time * 9) * 3
        if (holding && near) {
          if (Math.random() < dt * 26) spark.burst(end, 3, 0.45)
          if (Math.random() < dt * 9) steam.emit({ at: [end.x, 0.8, end.z], vel: [rand(0.4), 0.9, 0], size: 0.7, grow: 2, alpha: 0.12, color: '#ffd9b8' })
        }
        parts.forEach((q, k) => {
          const f = fills[k]
          if (k < index) q.heat = damp(q.heat, 0.42, 0.55, dt)
          q.piece.visible = f > 0.01
          // Le trait des règles (1) correspond au moule plein
          q.piece.userData.set({ fill: Math.min(1.1, f * 0.94 + 0.06), heat: q.heat, t: rig.time })
        })
        spark.step(dt)
        steam.step(dt)
      },
    }
  }
}

/* ---------- Fonte 3 : frapper la pièce sur l'enclume ---------- */

export function strikeScene(iconUrl) {
  return (rig) => {
    rig.aspect = rig.tall ? 1.1 : undefined
    rig.view([0, 5.7, 6.4], [0, 1.95, 0], 32)
    forgeRoom(rig)
    rig.key({ color: '#ffe0b8', power: 2.2, at: [-4, 8, 5], look: [0, 1.5, 0], span: 6 })
    const fire = flames(3.4, 1.7, { power: 0.4 })
    fire.position.set(-5.2, 2.2, -3.4)
    rig.add(fire, box(5, 1.5, 1.6, M.brick(2.4, 0.7), { at: [-5.2, 0.75, -3.4] }))
    const back = rig.lamp('#ff7a30', 18, [-4.6, 3, -2], 12)
    // Enclume : table, bigorne, taille et socle en bois
    const iron = M.steel('#a7afb8', 0.42, 2)
    const dark = M.gun('#3f444b')
    const Y = 1.95
    rig.add(
      box(3.5, 0.62, 1.7, iron, { at: [0.15, Y - 0.31, 0], r: 0.06 }),
      mesh(new THREE.ConeGeometry(0.62, 2, 40), iron, { at: [-2.5, Y - 0.36, 0], rot: [0, 0, Math.PI / 2], scale: [0.85, 1, 1.15] }),
      box(1.5, 0.9, 1.15, dark, { at: [0, Y - 1, 0], r: 0.2 }), box(2.6, 0.4, 1.7, dark, { at: [0, Y - 1.5, 0], r: 0.1 }),
      cyl(1.75, 1.85, 0.9, M.wood('#7a5532', '#37210f', 3, 1), { at: [0, -0.05, 0], seg: 48 }),
    )
    const piece = castPiece(iconUrl, 2.05, 7)
    piece.position.set(0.1, Y + 0.01, 0)
    rig.add(piece)
    const light = rig.lamp('#ff8a3a', 10, [0.1, Y + 1, 0.8], 6)
    // Marteau
    const steel = M.steel('#b3bbc3', 0.3)
    const hammer = group(cyl(0.3, 0.3, 0.5, steel, { at: [0, 0.25, 0], seg: 32 }), box(0.46, 0.36, 0.46, steel, { at: [0, 0.62, 0] }), cyl(0.28, 0.2, 0.4, steel, { at: [0, 0.96, 0], seg: 32 }))
    const handle = cyl(0.075, 0.09, 3, M.wood('#b98a55', '#6d4524', 0.5, 2), { at: [1.4, 0.62, 0.35], rot: [0, -0.25, Math.PI / 2] })
    const grip = hold('grip', null, smith({ at: 0, roll: 1.3, scale: 1 }))
    grip.position.set(2.2, 0.62, 0.55)
    grip.rotation.set(0, -0.25, -Math.PI / 2)
    const arm = group(hammer, handle, grip)
    arm.position.set(-2.6, -0.62, -0.6)
    const pivot = group(arm)
    pivot.position.set(2.7, Y + 0.72, 0.6)
    rig.add(pivot)
    const spark = sparkler(rig, 220)
    const steam = smoke(rig, 60)
    let lift = 0.75
    let hit = 0
    let heat = 1
    let end = 0
    return {
      center: () => rig.project(V(0.1, Y + 0.05, 0)),
      radius: () => rig.project(V(1.5, Y + 0.05, 0)).x - rig.project(V(0.1, Y + 0.05, 0)).x,
      hit(points) {
        hit = 1
        rig.shake(0.35 + points * 0.5)
        spark.burst(V(0.1, Y + 0.15, 0.1), 16 + Math.round(points * 46), 0.7 + points * 0.5)
      },
      update({ cool, over, soon }, dt) {
        hit = Math.max(0, hit - dt * 7)
        // Le marteau remonte, puis se prépare à l'approche du battement
        lift = hit > 0 ? damp(lift, 0, 60, dt) : damp(lift, over ? 1.25 : 0.62 + soon * 0.18, 10, dt)
        pivot.rotation.z = -lift
        heat = damp(heat, over ? 0 : 1 - cool * 0.55, over ? 1.6 : 4, dt)
        end = damp(end, over ? 1 : 0, 2.2, dt)
        piece.position.y = Y + 0.01 + end * 0.75
        piece.rotation.x = end * 0.62
        piece.scale.setScalar(1 + end * 0.12)
        piece.userData.set({ heat, t: rig.time })
        light.intensity = 3 + heat * 10 + hit * 26
        back.intensity = 16 + noise(rig.time * 7) * 6
        fire.userData.step(rig.time)
        if (over && heat > 0.12 && Math.random() < dt * 30) steam.emit({ at: [0.1 + rand(1.8), Y + 0.3, rand(1)], vel: [rand(0.5), 1.3, 0.2], size: 0.8, grow: 2.2, alpha: 0.22, color: '#eef4f8' })
        spark.step(dt)
        steam.step(dt)
      },
    }
  }
}
