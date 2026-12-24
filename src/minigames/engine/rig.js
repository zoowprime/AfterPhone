import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { once } from './textures'
import { V, damp, noise, smooth } from './util'

/* =========================================
   PLATEAU DE TOURNAGE
   Un seul moteur WebGL pour tous les mini-jeux, prêté à la scène affichée :
   lumière d'ambiance, caméra portée à la main, arrière-plan flou, halo, et
   qualité qui baisse toute seule si l'appareil n'arrive pas à suivre.
   ========================================= */

let renderer = null
function getRenderer() {
  if (renderer) return renderer
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.domElement.className = 'mg-gl'
  renderer.domElement.addEventListener('webglcontextlost', () => { renderer = null }, { once: true })
  return renderer
}

/* ---------- Ambiances : panneaux lumineux reflétés par les matières ---------- */

const MOODS = {
  lab: { bg: '#8fa3ac', power: 0.7, panels: [['#ffffff', 9, 7, 2.2, [0, 6, 1]], ['#dff1ff', 5, 2, 5, [-7, 2, 2]], ['#ffe9d0', 2.2, 3, 4, [7, 2, 3]], ['#bfe4ff', 3, 9, 2, [0, 2, -8]]] },
  theatre: { bg: '#8b9fa8', power: 0.8, panels: [['#fff8ec', 13, 3.4, 3.4, [1, 7, 1]], ['#fff8ec', 8, 2, 2, [-4, 6, 3]], ['#cfe9ff', 2.4, 3, 5, [-8, 2, 0]], ['#9fd6e8', 1.6, 8, 3, [0, 2, -8]]] },
  shop: { bg: '#6b5c4e', power: 0.55, panels: [['#ffd8a4', 12, 4, 1.6, [-1, 6, 0]], ['#ffc07a', 3, 2, 4, [-7, 2, 2]], ['#8fb2e8', 3.4, 2, 5, [7, 3, -3]], ['#ffe6c4', 4, 9, 2.2, [-1, 5, 8]], ['#ffcf98', 2.5, 1.2, 5, [3, 1, 9]]] },
  grow: { bg: '#8a7a90', power: 0.6, panels: [['#ffc4ee', 9, 6, 3, [0, 6, 0]], ['#c4b2ff', 4, 2, 5, [-7, 2, 1]], ['#ffd9f4', 3, 4, 4, [6, 3, 5]], ['#fff2e0', 2.2, 5, 2, [0, 2, 8]]] },
  clandestin: { bg: '#6d8088', power: 0.55, panels: [['#e4fbff', 11, 6, 1, [0, 6, 0]], ['#8feaff', 3.5, 1, 5, [-7, 2, 0]], ['#ffd6a6', 2.4, 2, 4, [7, 2, 3]], ['#ffffff', 4.5, 9, 2.2, [-1, 5, 8]], ['#c9f3ff', 2.5, 1.2, 5, [3, 1, 9]]] },
  kitchen: { bg: '#8d8f90', power: 0.6, panels: [['#fff1dc', 10, 8, 1.6, [0, 6, 0]], ['#ffffff', 5, 9, 2, [0, 5, 7]], ['#ffd2a0', 3, 2, 5, [-7, 2, 2]], ['#dcecff', 2.6, 2, 5, [7, 3, 1]]] },
  farm: { bg: '#a9b6bb', power: 0.75, panels: [['#ffdca0', 16, 3, 3, [-7, 4, 3]], ['#a8cdf2', 2.2, 14, 14, [0, 9, 0]], ['#8a6a3c', 0.8, 16, 16, [0, -8, 0]], ['#ffe9c8', 2, 5, 5, [7, 3, 4]]] },
}
const environment = (gl, mood) =>
  once(`env|${mood}|${gl.domElement.dataset.id || (gl.domElement.dataset.id = String(Math.random()))}`, () => {
    const m = MOODS[mood]
    const s = new THREE.Scene()
    s.background = new THREE.Color(m.bg).multiplyScalar(m.power)
    for (const [color, power, w, h, at] of m.panels) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
      p.position.set(...at)
      p.lookAt(0, 0, 0)
      s.add(p)
    }
    const pm = new THREE.PMREMGenerator(gl)
    const t = pm.fromScene(s, 0.03).texture
    pm.dispose()
    return t
  })

// Flou gaussien en deux passes (profondeur de champ de l'arrière-plan)
function blurTarget(gl, src, passes, radius) {
  const other = src.clone()
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 u;
      void main(){ vec4 c = vec4(0.0); float w = 0.0;
        for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) / 14.0); c += min(texture2D(t, u + d * float(i)), vec4(6.0)) * k; w += k; }
        gl_FragColor = vec4(c.rgb / w, 1.0); }`,
    depthTest: false,
  })
  const quad = new FullScreenQuad(mat)
  let a = src
  let b = other
  for (let i = 0; i < passes * 2; i++) {
    mat.uniforms.t.value = a.texture
    const s = radius * (1 + Math.floor(i / 2) * 0.6)
    mat.uniforms.d.value.set(i % 2 ? 0 : s / src.width, i % 2 ? s / src.height : 0)
    gl.setRenderTarget(b)
    quad.render(gl)
    ;[a, b] = [b, a]
  }
  gl.setRenderTarget(null)
  mat.dispose()
  quad.dispose()
  b.dispose()
  return a
}

/* Qualité retenue pour les parties suivantes (2 : tout, 1 : allégée, 0 : minimum) */
let quality = 2

export function createRig(host, W, H) {
  const gl = getRenderer()
  host.prepend(gl.domElement)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200)
  const base = { at: V(0, 5, 10), look: V(), fov: 30 }
  const cur = { at: V(0, 5, 10), look: V(), fov: 30 }
  const ray = new THREE.Raycaster()
  const owned = []
  let shakeAmt = 0
  let time = 0
  let intro = 0
  let size = [0, 0]
  let composer = null
  let bloom = null
  const slow = { n: 0, sum: 0 }

  const rig = {
    scene,
    camera,
    gl,
    W,
    H,
    sway: 1,
    bloom: 0.22,
    time: 0,
    add: (...o) => {
      scene.add(...o.filter(Boolean))
      return o[0]
    },
    // Écran en hauteur : le plan de travail se prolonge vers le joueur (et au fond si besoin)
    tall: W / H < 1.2,
    worktop(m, back = 0) {
      if (rig.tall) {
        const d = m.geometry.parameters?.depth || new THREE.Box3().setFromObject(m).getSize(V()).z
        m.scale.z *= (d + 9 + back) / d
        m.position.z += (9 - back) / 2
      }
      scene.add(m)
      return m
    },
    mood(name, { intensity = 0.8, exposure = 1 } = {}) {
      scene.environment = environment(gl, name)
      scene.environmentIntensity = intensity
      gl.toneMappingExposure = exposure
    },
    // Lumière principale avec ombre portée ; span = demi-largeur éclairée
    key({ color = '#ffffff', power = 3, at = [-3, 7, 4], look = [0, 0, 0], span = 5, soft = 5 } = {}) {
      const l = new THREE.DirectionalLight(color, power)
      l.position.set(...at)
      l.target.position.set(...look)
      l.castShadow = true
      const far = V(...at).distanceTo(V(...look)) + span * 2.5
      Object.assign(l.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far })
      l.shadow.mapSize.setScalar(quality === 2 ? 2048 : 1024)
      l.shadow.radius = soft
      l.shadow.bias = -0.0004
      l.shadow.normalBias = span * 0.004
      scene.add(l, l.target)
      return l
    },
    lamp(color, power, at, distance = 0) {
      const l = new THREE.PointLight(color, power, distance)
      l.position.set(...at)
      scene.add(l)
      return l
    },
    view(at, look, fov = 30, cut = false) {
      base.at.set(...at)
      base.look.set(...look)
      base.fov = fov
      if (cut || !time) {
        cur.at.copy(base.at)
        cur.look.copy(base.look)
        cur.fov = fov
        place()
      }
    },
    shake(a) {
      shakeAmt = Math.min(1.5, shakeAmt + a)
    },
    // Décor lointain : rendu une fois, flouté, puis posé au fond
    backdrop(build, { distance = 24, blur = 3, passes = 3, light = 1, fog } = {}) {
      const s = new THREE.Scene()
      s.environment = scene.environment
      s.environmentIntensity = scene.environmentIntensity
      build(s)
      if (fog) s.fog = fog
      const cam = camera.clone()
      // Couvre tout l'écran, même en hauteur sur un téléphone
      const k = 1.22
      const wide = Math.tan((base.fov * Math.PI) / 360) * k
      const tall = Math.max(wide, Math.tan((camera.fov * Math.PI) / 360) * k)
      cam.fov = 2 * Math.atan(tall) * (180 / Math.PI)
      cam.aspect = Math.max(W / H, (1.78 * wide) / tall)
      cam.updateProjectionMatrix()
      const h = Math.round(540 * Math.min(2.4, tall / wide))
      const rt = new THREE.WebGLRenderTarget(Math.round(h * cam.aspect), h, { type: THREE.HalfFloatType, samples: 4 })
      gl.setRenderTarget(rt)
      gl.clear()
      gl.render(s, cam)
      const out = blurTarget(gl, rt, passes, blur)
      disposeTree(s)
      const ph = 2 * distance * Math.tan((cam.fov * Math.PI) / 360)
      const p = new THREE.Mesh(new THREE.PlaneGeometry(ph * cam.aspect, ph), new THREE.MeshBasicMaterial({ map: out.texture, color: new THREE.Color(light, light, light), fog: false, depthWrite: false }))
      p.renderOrder = -10
      const dir = V()
      camera.getWorldDirection(dir)
      p.position.copy(camera.position).addScaledVector(dir, distance)
      p.quaternion.copy(camera.quaternion)
      scene.add(p)
      owned.push(out)
      return p
    },
    // Point 3D → repère de l'interface (W × H)
    project(v) {
      const q = v.clone().project(camera)
      return { x: (q.x * 0.5 + 0.5) * rig.W, y: (0.5 - q.y * 0.5) * rig.H }
    },
    // Point de l'interface → point 3D sur un plan horizontal (ou un plan donné)
    ground(x, y, height = 0) {
      return rig.onPlane(x, y, new THREE.Plane(V(0, 1, 0), -height))
    },
    onPlane(x, y, plane) {
      ray.setFromCamera(new THREE.Vector2((x / rig.W) * 2 - 1, 1 - (y / rig.H) * 2), camera)
      return ray.ray.intersectPlane(plane, V()) || V(0, 0, 0)
    },
    pick(x, y, objects) {
      ray.setFromCamera(new THREE.Vector2((x / rig.W) * 2 - 1, 1 - (y / rig.H) * 2), camera)
      return ray.intersectObjects(objects, true)[0] || null
    },
    render,
    dispose() {
      disposeTree(scene)
      owned.forEach((o) => o.dispose())
      composer?.dispose()
      bloom?.dispose()
      gl.domElement.remove()
    },
  }

  function place() {
    const zoom = 1 + (1 - smooth(intro)) * 0.1
    const s = rig.sway * 0.012 * cur.at.distanceTo(cur.look)
    const j = shakeAmt * 0.02 * cur.at.distanceTo(cur.look)
    const n = (o, f) => noise(time * f, o, 0) - 0.5
    camera.position.set(
      cur.look.x + (cur.at.x - cur.look.x) * zoom + n(1, 0.45) * s + n(5, 26) * j,
      cur.look.y + (cur.at.y - cur.look.y) * zoom + n(2, 0.5) * s + n(6, 26) * j,
      cur.look.z + (cur.at.z - cur.look.z) * zoom,
    )
    camera.lookAt(cur.look.x + n(3, 0.4) * s * 0.5, cur.look.y + n(4, 0.4) * s * 0.5, cur.look.z)
    // Écran plus étroit que prévu : on élargit pour ne rien couper sur les côtés
    const aspect = rig.W / rig.H
    const want = rig.aspect || 16 / 9
    const t = Math.tan((cur.fov * Math.PI) / 360) * Math.max(1, want / aspect)
    camera.fov = (2 * Math.atan(t) * 180) / Math.PI
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  function resize() {
    const w = host.clientWidth
    const h = host.clientHeight
    const dpr = Math.min(window.devicePixelRatio || 1, [1, 1.25, 2][quality])
    if (!w || !h || (size[0] === w && size[1] === h && size[2] === dpr)) return
    size = [w, h, dpr]
    gl.setPixelRatio(dpr)
    gl.setSize(w, h, false)
    composer?.setPixelRatio(dpr)
    composer?.setSize(w, h)
  }

  function render(dt) {
    time += dt
    rig.time = time
    intro = Math.min(1, intro + dt / 1.4)
    const k = 1 - Math.exp(-3.5 * dt)
    cur.at.lerp(base.at, k)
    cur.look.lerp(base.look, k)
    cur.fov = damp(cur.fov, base.fov, 3.5, dt)
    shakeAmt = damp(shakeAmt, 0, 9, dt)
    place()
    if (quality > 0 && !composer) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
      composer = new EffectComposer(gl, rt)
      composer.addPass(new RenderPass(scene, camera))
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), rig.bloom, 0.5, 1.6)
      composer.addPass(bloom)
      composer.addPass(new OutputPass())
      size = [0, 0]
    }
    resize()
    if (quality > 0) {
      bloom.strength = rig.bloom
      composer.render(dt)
    } else gl.render(scene, camera)
    // Trop lent pendant une seconde et demie : on allège
    slow.n++
    slow.sum += dt
    if (slow.n >= 45) {
      if (slow.sum / slow.n > 0.034 && quality > 0) {
        quality--
        scene.traverse((o) => {
          if (o.isDirectionalLight && o.castShadow) {
            o.shadow.mapSize.setScalar(1024)
            o.shadow.map?.dispose()
            o.shadow.map = null
          }
        })
      }
      slow.n = 0
      slow.sum = 0
    }
  }
  return rig
}

export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose()
    if (o.isInstancedMesh) o.dispose()
    if (o.isDirectionalLight) o.shadow.map?.dispose()
    for (const m of [].concat(o.material || [])) {
      if (m.userData.shared) continue
      if (m.map?.userData?.own) m.map.dispose()
      m.dispose()
    }
  })
}
