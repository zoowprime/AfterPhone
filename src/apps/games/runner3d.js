/* =========================================
   OUTILS 3D DES JEUX DE COURSE (Cours, Mado ! et Chaud devant !)
   -----------------------------------------
   - createStage : rendu, taille de l'écran (téléphone ou tablette), qualité
     qui baisse toute seule si l'appareil a du mal.
   - Petites formes colorées assemblées en un seul objet (peu de travail
     pour la carte graphique).
   - createMusic : petite boucle musicale générée, sans fichier audio.
   ========================================= */

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { isMuted, tone } from './sfx'

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
// Rapproche a de b, à la même vitesse quel que soit le nombre d'images par seconde
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))
export const rand = (a, b) => a + Math.random() * (b - a)
export const pick = (list) => list[Math.floor(Math.random() * list.length)]

/* ---------- Formes ---------- */

const place = (geo, color, [x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] = []) => {
  const g = geo.index ? geo.toNonIndexed() : geo
  if (g !== geo) geo.dispose()
  g.deleteAttribute('uv')
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1),
    ),
  )
  const c = new THREE.Color(color)
  const n = g.attributes.position.count
  const colors = new Float32Array(n * 3)
  for (let i = 0; i < n; i += 1) colors.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

// Chaque forme : tailles, couleur, puis position [x, y, z, rotX, rotY, rotZ]
export const box = (w, h, d, color, at) => place(new THREE.BoxGeometry(w, h, d), color, at)
export const soft = (w, h, d, r, color, at) => place(new RoundedBoxGeometry(w, h, d, 2, r), color, at)
export const tube = (top, bottom, h, color, at, sides = 12) =>
  place(new THREE.CylinderGeometry(top, bottom, h, sides), color, at)
export const ball = (r, color, at, [sx = 1, sy = 1, sz = 1] = []) =>
  place(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz), color, at)
export const ring = (r, thick, color, at) => place(new THREE.TorusGeometry(r, thick, 8, 24), color, at)
export const merge = (parts) => {
  const geo = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return geo
}

/* ---------- Scène ---------- */

export function createStage(canvas, { background, fogNear, fogFar }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(background)
  scene.fog = new THREE.Fog(background, fogNear, fogFar)
  const camera = new THREE.PerspectiveCamera(66, 0.46, 0.1, 400)

  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 })
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true })

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7f78, 1.6)
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.05
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 26, bottom: -12, near: 1, far: 70 })
  scene.add(hemi, sun, sun.target)

  let aside = false
  let ratio = Math.min(window.devicePixelRatio || 1, 2)
  const resize = () => {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // Écran étroit : on ouvre l'angle pour garder les trois voies visibles
    camera.fov = clamp(80 - camera.aspect * 32, 46, 68)
    // Écran large (tablette) : le héros passe à droite, les textes à gauche
    if (aside && w >= 600) camera.setViewOffset(w, h, -w * 0.2, 0, w, h)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)

  // Trop lent pendant 2 secondes : image moins fine, puis sans ombres
  let slow = 0
  let level = 0
  const watch = (dt) => {
    slow = dt > 0.026 ? slow + dt : Math.max(0, slow - dt * 2)
    if (slow < 2 || level > 1) return
    slow = 0
    level += 1
    if (level === 1) ratio = Math.min(ratio, 1.25)
    else sun.castShadow = false
    resize()
  }

  // Objet fait de formes mates et, au besoin, de formes lumineuses
  const model = (parts, lights) => {
    const geos = [merge(parts), lights?.length ? merge(lights) : null]
    return () => {
      const group = new THREE.Group()
      const body = new THREE.Mesh(geos[0], solid)
      body.castShadow = true
      body.receiveShadow = true
      group.add(body)
      if (geos[1]) group.add(new THREE.Mesh(geos[1], glow))
      return group
    }
  }

  return {
    renderer, scene, camera, solid, glow, hemi, sun, model,
    render(dt) {
      watch(dt)
      renderer.render(scene, camera)
    },
    // Écran d'accueil du jeu : laisse la place aux textes sur tablette
    makeRoom(on) {
      aside = on
      resize()
    },
    // Le soleil suit le joueur, pour garder des ombres nettes autour de lui
    lightAt(x, z, dx = 7, dy = 16, dz = 6) {
      sun.target.position.set(x, 0, z)
      sun.position.set(x + dx, dy, z + dz)
    },
    dispose() {
      observer.disconnect()
      const seen = new Set()
      scene.traverse((o) => {
        for (const thing of [o.geometry, ...[].concat(o.material || [])]) {
          if (thing && !seen.has(thing)) {
            seen.add(thing)
            thing.dispose()
          }
        }
        if (o.isInstancedMesh) o.dispose()
      })
      renderer.dispose()
    },
  }
}

/* Ciel en dégradé avec de gros nuages ; le bas se fond dans le brouillard */
export function createSky(stage, { top, bottom, cloud, amount }) {
  const uniforms = {
    top: { value: new THREE.Color(top) },
    bottom: { value: new THREE.Color(bottom) },
    cloud: { value: new THREE.Color(cloud) },
    amount: { value: amount },
    time: { value: 0 },
  }
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(300, 24, 16),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `
        varying vec3 d; uniform vec3 top, bottom, cloud; uniform float amount, time;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 v = normalize(d);
          vec3 c = mix(bottom, top, smoothstep(.02, .55, v.y));
          vec2 p = v.xz / (v.y + .18) * 1.6 + time * .02;
          float m = n(p) * .55 + n(p * 2.1) * .3 + n(p * 4.3) * .15;
          c = mix(c, cloud, smoothstep(.45, .75, m) * smoothstep(.04, .22, v.y) * amount);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.renderOrder = -1
  mesh.frustumCulled = false
  stage.scene.add(mesh)
  return { mesh, uniforms }
}

/* Eau animée, avec des reflets, qui disparaît dans le brouillard */
export function createWater(stage, { deep, light, size = 260 }) {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    { deep: { value: new THREE.Color(deep) }, light: { value: new THREE.Color(light) }, time: { value: 0 } },
  ])
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      fog: true,
      vertexShader: `varying vec2 w; varying float vFogDepth;
        void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xz; vec4 m = viewMatrix * p; vFogDepth = -m.z; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 w; varying float vFogDepth; uniform vec3 deep, light, fogColor; uniform float time, fogNear, fogFar;
        void main(){
          float a = sin(w.x*1.1 + time*1.3 + sin(w.y*.7 + time)*1.4) * sin(w.y*1.7 - time*1.1 + sin(w.x*.5)*1.8);
          float b = sin(w.x*.31 - time*.5) * sin(w.y*.27 + time*.4);
          vec3 c = mix(deep, light, .28 + b*.18);
          c = mix(c, light * 1.35, smoothstep(.72, .95, a) * .7);
          c = mix(c, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  stage.scene.add(mesh)
  return { mesh, uniforms }
}

/* Petits éclats (planches, eau, étincelles…) */
export function createBits(stage, count = 60) {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial(),
    count,
  )
  mesh.frustumCulled = false
  const bits = Array.from({ length: count }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), size: 0, max: 1 }))
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  let next = 0
  for (let i = 0; i < count; i += 1) mesh.setColorAt(i, color)
  stage.scene.add(mesh)
  return {
    burst(pos, { n = 12, colors = ['#ffffff'], speed = 4, size = 0.12, life = 0.7, up = 3 } = {}) {
      for (let i = 0; i < n; i += 1) {
        const b = bits[next]
        b.p.copy(pos)
        b.v.set(rand(-1, 1) * speed, rand(0.3, 1) * up, rand(-1, 1) * speed)
        b.life = life * rand(0.6, 1)
        b.max = b.life
        b.size = size * rand(0.6, 1.4)
        mesh.setColorAt(next, color.set(pick(colors)))
        next = (next + 1) % count
      }
      mesh.instanceColor.needsUpdate = true
    },
    update(dt) {
      bits.forEach((b, i) => {
        if (b.life > 0) {
          b.life -= dt
          b.v.y -= 11 * dt
          b.p.addScaledVector(b.v, dt)
        }
        dummy.position.copy(b.p)
        dummy.rotation.set(b.life * 9, b.life * 7, 0)
        dummy.scale.setScalar(b.life > 0 ? (b.size * b.life) / b.max + 0.001 : 0.0001)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}

/* ---------- Musique ----------
   Une boucle de demi-tons par rapport à `root` ; null = silence. */
export function createMusic({ bpm, root, bass, lead, leadType = 'triangle' }) {
  const step = 60 / bpm / 2
  const hz = (n) => root * 2 ** (n / 12)
  let timer = 0
  let i = 0
  const play = () => {
    if (!isMuted()) {
      const low = bass[i % bass.length]
      const high = lead[i % lead.length]
      if (low !== null) tone({ freq: hz(low), dur: step * 1.5, type: 'triangle', vol: 0.09 })
      if (high !== null) tone({ freq: hz(high + 24), dur: step * 0.9, type: leadType, vol: 0.022 })
      if (i % 4 === 2) tone({ freq: 5200, to: 3000, dur: 0.03, type: 'square', vol: 0.006 })
    }
    i += 1
  }
  return {
    start() {
      if (!timer) timer = setInterval(play, step * 1000)
    },
    stop() {
      clearInterval(timer)
      timer = 0
    },
  }
}
