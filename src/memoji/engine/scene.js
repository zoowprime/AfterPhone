import * as THREE from 'three'
import { normalizeMemoji } from '../catalog'
import { makeHead } from './head'
import { buildBrows, buildEars, buildEyes, buildMarks, buildMouth, buildPowder, buildSkin } from './face'
import { buildBeard, buildMustache, stubbleSampler } from './beard'
import { buildHair } from './hair'
import { buildHat } from './hats'
import { buildGlasses } from './glasses'
import { buildExtras, buildMask, buildSmoke } from './extras'
import { drawBackground } from './background'

/* =========================================
   STUDIO — lumière, caméra, assemblage et photo
   Un seul moteur WebGL pour toute l'app : l'aperçu, les vignettes et la
   photo finale passent par lui, puis sont copiés dans une image.
   ========================================= */

let studio = null

function makeEnvironment(renderer) {
  const s = new THREE.Scene()
  const panel = (color, power, w, h, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  s.background = new THREE.Color('#8d8a92').multiplyScalar(0.55)
  panel('#fff6ea', 7, 4, 3, [-4, 5, 5])
  panel('#eaf2ff', 3.2, 3, 4, [6, 1.5, 3])
  panel('#ffffff', 5, 1.4, 5, [-6, 0.5, -2.5])
  panel('#ffffff', 5, 1.4, 5, [6, 1, -3.5])
  panel('#ffe6da', 1.7, 8, 8, [0, -6, 1])
  panel('#ffffff', 2.4, 6, 6, [0, 7, -1])
  const pm = new THREE.PMREMGenerator(renderer)
  const env = pm.fromScene(s, 0.035).texture
  pm.dispose()
  return env
}

function getStudio() {
  if (studio) return studio
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.setPixelRatio(1)
  const scene = new THREE.Scene()
  scene.environment = makeEnvironment(renderer)
  scene.environmentIntensity = 0.95

  const key = new THREE.DirectionalLight('#fff1e2', 2.1)
  key.position.set(-2.4, 3.4, 4.4)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.radius = 5
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.018
  Object.assign(key.shadow.camera, { left: -2.1, right: 2.1, top: 2.1, bottom: -2.1, near: 1, far: 11 })
  const rim = new THREE.DirectionalLight('#dfe9ff', 1.5)
  rim.position.set(3.5, 2, -3)
  const rim2 = new THREE.DirectionalLight('#ffe4d2', 1)
  rim2.position.set(-3.5, 1, -2.5)
  scene.add(key, rim, rim2)

  const camera = new THREE.PerspectiveCamera(20, 1, 0.5, 30)
  studio = { renderer, scene, camera, key }
  renderer.domElement.addEventListener('webglcontextlost', () => { studio = null }, { once: true })
  return studio
}

/* ---------- Assemblage ---------- */

let lastHead = null
function headFor(c) {
  const k = JSON.stringify([c.face, c.nose, c.shape])
  if (lastHead?.k !== k) lastHead = { k, head: makeHead(c) }
  return lastHead.head
}

export function buildMemoji(input, { low = false } = {}) {
  const c = normalizeMemoji(input)
  const head = headFor(c)
  const opt = { low, size: low ? 1024 : 2048 }
  const g = new THREE.Group()
  const add = (o) => {
    if (o) g.add(o)
    return o
  }
  const hat = buildHat(c, head, opt)
  opt.hat = hat
  const mask = buildMask(c, head, opt)
  const hides = mask?.userData.hides || {}
  opt.stubbleMask = c.stubble !== 'none' ? stubbleSampler(c, head) : null
  add(buildSkin(c, head, opt))
  opt.ears = buildEars(c, head)
  if (!hides.ears && !hat?.hidesEars) add(opt.ears)
  add(buildEyes(c, head))
  if (!hides.brows) add(buildBrows(c, head, opt))
  if (!hides.mouth) add(buildMouth(c, head))
  if (!hides.beard) {
    add(buildBeard(c, head, opt))
    add(buildMustache(c, head, opt))
    add(buildPowder(c, head, opt))
  }
  add(buildMarks(c, head))
  if (!hides.hair && !hat?.hidesHair) add(buildHair(c, head, opt))
  add(hat?.object)
  add(mask)
  add(buildGlasses(c, head, opt))
  if (!hides.mouth) add(buildSmoke(c, head, opt))
  add(buildExtras(c, head, opt))
  g.userData.config = c
  // Cadrage : la tête et son chapeau remplissent le rond, les cheveux longs peuvent déborder
  const box = new THREE.Box3()
  g.traverse((o) => {
    // Les poils sont des instances : leur boîte ne veut rien dire
    if (o.isMesh && !o.isInstancedMesh) box.expandByObject(o)
  })
  const top = Math.min(box.max.y, 1.95)
  const bottom = Math.max(box.min.y, -1.32)
  g.userData.fit = { y: (top + bottom) / 2, zoom: 1.4 / Math.max(1.12, ((top - bottom) / 2) * 1.09) }
  g.userData.smokeTip = g.children.find((o) => o.userData.tip)?.userData
  return g
}

export function disposeMemoji(group) {
  group.traverse((o) => {
    if (!o.isMesh) return
    o.geometry.dispose()
    if (o.isInstancedMesh) o.dispose()
    for (const m of [].concat(o.material)) {
      // Les textures partagées (mèches, tissus) sont clonées ou gardées : seules les images uniques sont libérées
      for (const k of ['map', 'alphaMap']) if (m[k]?.isCanvasTexture && !m[k].userData.shared) m[k].dispose()
      m.dispose()
    }
  })
}

/* ---------- Photo ---------- */

// Cadrages des vignettes : [x, y, zoom] centrés sur la partie concernée
export const FRAMES = {
  full: [0, 0, 1],
  eyes: [0, 0.08, 2.1],
  brows: [0, 0.22, 2.0],
  nose: [0, -0.18, 2.4],
  mouth: [0, -0.48, 2.1],
  beard: [0, -0.5, 1.45],
  hair: [0, 0.2, 0.98],
  hat: [0, 0.32, 0.98],
  ear: [-0.8, -0.05, 2.1],
  cheek: [0, -0.1, 1.35],
}

export function renderMemoji(target, group, { size, frame = 'full', background = true, yaw = 0, pitch = 0, transparent = false } = {}) {
  const { renderer, scene, camera } = getStudio()
  const c = group.userData.config
  const fit = group.userData.fit
  const [fx, fy, fz] = frame === 'full' ? [0, fit.y, fit.zoom] : FRAMES[frame]
  const px = size || target.width
  if (renderer.domElement.width !== px) renderer.setSize(px, px, false)
  const pose = c.pose
  group.rotation.set(0, 0, 0)
  group.rotation.order = 'ZXY'
  group.rotation.y = ((pose.yaw + yaw) * Math.PI) / 180
  group.rotation.x = ((pose.pitch + pitch) * Math.PI) / 180
  group.rotation.z = (pose.roll * Math.PI) / 180
  const zoom = fz * (1 + (frame === 'full' ? pose.zoom * 0.35 : 0))
  // Zoom sans déformation : on resserre le champ plutôt que de rapprocher la caméra
  camera.position.set(fx, fy, 8.4)
  camera.lookAt(fx, fy, 0)
  camera.fov = 20 / zoom
  camera.updateProjectionMatrix()
  scene.add(group)
  renderer.setClearColor(0, 0)
  renderer.render(scene, camera)
  // Position à l'écran du bout de la cigarette (pour la fumée)
  const tip = group.userData.smokeTip
  let smoke = null
  if (tip?.smoke && c.smokeOn) {
    const v = tip.tip.clone().applyMatrix4(group.matrixWorld).project(camera)
    smoke = [(v.x * 0.5 + 0.5) * px, (0.5 - v.y * 0.5) * px, tip.smoke, zoom]
  }
  scene.remove(group)
  const ctx = target.getContext('2d')
  ctx.clearRect(0, 0, target.width, target.height)
  if (background && !transparent) drawBackground(ctx, c, target.width, target.height)
  ctx.drawImage(renderer.domElement, 0, 0, target.width, target.height)
  if (smoke) drawSmoke(ctx, smoke, target.width / px, px, c)
  return target
}

// Volutes de fumée dessinées par-dessus la photo
function drawSmoke(ctx, [x, y, power, zoom], k, px) {
  const layer = document.createElement('canvas')
  layer.width = layer.height = Math.round(px * k)
  const g = layer.getContext('2d')
  const u = px * k * 0.1 * zoom
  g.lineCap = 'round'
  const wisp = (seed, w, a, spread) => {
    g.beginPath()
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      const dx = Math.sin(t * 5.2 + seed) * u * 0.55 * t * spread + Math.sin(t * 11 + seed * 2) * u * 0.16 * t
      const py = y * k - t * u * 4.2
      if (i) g.lineTo(x * k + dx, py)
      else g.moveTo(x * k, py)
    }
    const grad = g.createLinearGradient(0, y * k, 0, y * k - u * 4.2)
    grad.addColorStop(0, `rgba(255,255,255,${a})`)
    grad.addColorStop(0.5, `rgba(248,248,252,${a * 0.55})`)
    grad.addColorStop(1, 'rgba(245,245,250,0)')
    g.strokeStyle = grad
    g.lineWidth = w * u
    g.stroke()
  }
  g.filter = `blur(${u * 0.13}px)`
  wisp(0.4, 0.34 * power, 0.32, 1.2)
  wisp(2.6, 0.26 * power, 0.28, 1)
  g.filter = `blur(${u * 0.035}px)`
  wisp(0.6, 0.07, 0.75, 1.1)
  wisp(2.3, 0.05, 0.6, 0.9)
  ctx.drawImage(layer, 0, 0)
}

export function memojiSupported() {
  try {
    getStudio()
    return true
  } catch {
    return false
  }
}

// Photo finale (JPEG léger, comme une photo de profil)
export function photoOf(config, size = 384) {
  const group = buildMemoji(config)
  const big = document.createElement('canvas')
  big.width = big.height = size * 2
  renderMemoji(big, group, { size: size * 2 })
  disposeMemoji(group)
  const out = document.createElement('canvas')
  out.width = out.height = size
  const ctx = out.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(big, 0, 0, size, size)
  return out.toDataURL('image/jpeg', 0.9)
}
