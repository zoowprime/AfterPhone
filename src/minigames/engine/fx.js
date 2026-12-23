import * as THREE from 'three'
import { mesh, put } from './geo'
import { once } from './textures'
import { V } from './util'

/* Particules, fumée et liquides versés */

const COL = new THREE.Color()

// Grains solides (poudre, terre, copeaux) avec pesanteur, sol et rotation
export function grains(rig, geometry, material, max = 200, { gravity = 9, bounce = 0.25, cast = false } = {}) {
  const m = new THREE.InstancedMesh(geometry, material, max)
  m.frustumCulled = false
  m.castShadow = cast
  m.receiveShadow = true
  const list = Array.from({ length: max }, () => ({ life: 0 }))
  for (let i = 0; i < max; i++) {
    put(m, i, [0, -99, 0], [0, 0, 0], 0.0001)
    m.setColorAt(i, COL.set('#ffffff'))
  }
  let next = 0
  rig.add(m)
  return {
    mesh: m,
    // o : { at, vel, size, life, color, floor, stay } ; stay = reste posé jusqu'à la fin de vie
    emit(o) {
      const p = list[next]
      Object.assign(p, { life: o.life ?? 1.2, max: o.life ?? 1.2, x: o.at[0], y: o.at[1], z: o.at[2], vx: o.vel[0], vy: o.vel[1], vz: o.vel[2], size: o.size ?? 0.03, floor: o.floor ?? 0, hit: o.hit, shape: o.shape, g: o.gravity ?? gravity, drag: o.drag ?? 0.4, rx: Math.random() * 6, ry: Math.random() * 6, spin: (Math.random() - 0.5) * 12, rest: false })
      if (o.color) m.setColorAt(next, COL.set(o.color))
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      next = (next + 1) % max
    },
    step(dt) {
      for (let i = 0; i < max; i++) {
        const p = list[i]
        if (p.life <= 0) continue
        p.life -= dt
        if (p.life <= 0) {
          put(m, i, [0, -99, 0], [0, 0, 0], 0.0001)
          continue
        }
        if (!p.rest) {
          const d = Math.exp(-p.drag * dt)
          p.vy = (p.vy - p.g * dt) * d
          p.vx *= d
          p.vz *= d
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.z += p.vz * dt
          p.rx += p.spin * dt
          p.ry += p.spin * 0.7 * dt
          if (p.y < p.floor + p.size * 0.5) {
            p.y = p.floor + p.size * 0.5
            p.hit?.(p)
            if (Math.abs(p.vy) < 0.8 || !bounce) p.rest = true
            p.vy = -p.vy * bounce
            p.vx *= 0.4
            p.vz *= 0.4
          }
        }
        const s = p.size * Math.min(1, p.life * 5)
        const q = p.shape || [1, 1, 1]
        put(m, i, [p.x, p.y, p.z], [p.rx, p.ry, 0], [s * q[0], s * q[1], s * q[2]])
      }
    },
  }
}

const puffTexture = () =>
  once('puff', () => {
    const el = document.createElement('canvas')
    el.width = el.height = 128
    const c = el.getContext('2d')
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4
      const r = Math.sqrt(i / 26) * 30
      const x = 64 + Math.cos(a) * r
      const y = 64 + Math.sin(a) * r
      const g = c.createRadialGradient(x, y, 0, x, y, 32)
      g.addColorStop(0, 'rgba(255,255,255,0.13)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    }
    return new THREE.CanvasTexture(el)
  })

// Fumée, vapeur, poussière en suspension, flammes (additive)
export function smoke(rig, max = 60, { additive = false } = {}) {
  const g = new THREE.BufferGeometry()
  const pos = new Float32Array(max * 3)
  const dat = new Float32Array(max * 3) // taille, opacité, rotation
  const col = new Float32Array(max * 3)
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('dat', new THREE.BufferAttribute(dat, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: puffTexture() }, k: { value: 1 } },
    vertexShader: `attribute vec3 dat; attribute vec3 color; varying vec3 c; varying vec2 a; uniform float k;
      void main(){ c = color; a = dat.yz; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = dat.x * k / -p.z; }`,
    fragmentShader: `uniform sampler2D t; varying vec3 c; varying vec2 a;
      void main(){ if (a.x <= 0.001) discard; vec2 q = gl_PointCoord - 0.5; float s = sin(a.y), o = cos(a.y); q = mat2(o, -s, s, o) * q + 0.5;
        float v = texture2D(t, q).a; gl_FragColor = vec4(c, v * a.x); }`,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  })
  const pts = new THREE.Points(g, m)
  pts.frustumCulled = false
  pts.renderOrder = 5
  rig.add(pts)
  const list = Array.from({ length: max }, () => ({ life: 0 }))
  let next = 0
  return {
    emit(o) {
      const p = list[next]
      const life = o.life ?? 1.4
      Object.assign(p, { life, max: life, v: V(...(o.vel || [0, 0.4, 0])), size: o.size ?? 0.4, grow: o.grow ?? 1, alpha: o.alpha ?? 0.5, spin: (Math.random() - 0.5) * 1.6, rot: Math.random() * 6 })
      pos.set(o.at, next * 3)
      col.set(COL.set(o.color || '#ffffff').multiplyScalar(o.power ?? 1).toArray(), next * 3)
      next = (next + 1) % max
    },
    step(dt) {
      m.uniforms.k.value = rig.gl.domElement.height / Math.tan((rig.camera.fov * Math.PI) / 360) / 2
      for (let i = 0; i < max; i++) {
        const p = list[i]
        if (p.life <= 0) {
          dat[i * 3 + 1] = 0
          continue
        }
        p.life -= dt
        const k = 1 - Math.max(0, p.life) / p.max
        pos[i * 3] += p.v.x * dt
        pos[i * 3 + 1] += p.v.y * dt
        pos[i * 3 + 2] += p.v.z * dt
        p.v.x *= Math.exp(-0.8 * dt)
        p.v.z *= Math.exp(-0.8 * dt)
        dat[i * 3] = p.size * (1 + p.grow * k)
        dat[i * 3 + 1] = p.alpha * Math.min(1, k * 8) * (1 - k)
        dat[i * 3 + 2] = p.rot + p.spin * k * p.max
      }
      g.attributes.position.needsUpdate = g.attributes.dat.needsUpdate = g.attributes.color.needsUpdate = true
    },
  }
}

// Filet de liquide de a vers la hauteur « bas », en chute libre
export function pour(rig, material, { r = 0.05, n = 26, seg = 10 } = {}) {
  const g = new THREE.CylinderGeometry(1, 1, 1, seg, n, true)
  const m = mesh(g, material, { cast: false })
  m.frustumCulled = false
  m.visible = false
  rig.add(m)
  const uv = g.attributes.uv
  let flow = 0
  const tail = { v: 1 }
  return {
    mesh: m,
    // on : ça coule ; a : bec ; vx, vz : élan ; bottom : surface touchée
    update(on, a, vx, vz, bottom, time, dt) {
      flow += ((on ? 1 : 0) - flow) * Math.min(1, dt * 14)
      tail.v = on ? 0 : Math.min(1, tail.v + dt * 5)
      m.visible = flow > 0.03 && tail.v < 1
      const T = Math.sqrt(Math.max(0.01, (2 * (a.y - bottom)) / 14))
      const end = V(a.x + vx * T, bottom, a.z + vz * T)
      if (!m.visible) return end
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const k = tail.v + (1 - uv.getY(i)) * (1 - tail.v)
        const t = k * T
        const ang = uv.getX(i) * Math.PI * 2
        const wob = Math.sin(k * 16 - time * 26) * 0.12 * k + Math.sin(k * 7 - time * 17 + ang) * 0.1 * k
        const rad = r * Math.min(1, flow) * (1.25 - k * 0.55) * (1 + wob)
        p.setXYZ(i, a.x + vx * t + Math.cos(ang) * rad, a.y - 7 * t * t, a.z + vz * t + Math.sin(ang) * rad)
      }
      p.needsUpdate = true
      g.computeVertexNormals()
      return end
    },
  }
}

// Rideau de flammes : un plan toujours face à la caméra, animé dans le shader
export function flames(w, h, { power = 1 } = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: power } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t; uniform float k; varying vec2 u;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 p = vec2(u.x * ${(w / h).toFixed(2)} * 3.0, u.y * 2.6);
        float n = n2(p + vec2(0.0, -t * 2.6)) * 0.6 + n2(p * 2.3 + vec2(3.0, -t * 4.4)) * 0.4;
        float side = smoothstep(0.0, 0.18, u.x) * smoothstep(1.0, 0.82, u.x);
        float v = smoothstep(u.y * 1.25 - 0.1, u.y * 1.25 + 0.35, n * side * 1.1);
        vec3 c = mix(vec3(1.6, 0.22, 0.03), vec3(3.4, 2.1, 0.7), smoothstep(0.25, 0.95, v * (1.15 - u.y)));
        gl_FragColor = vec4(c * k, v * smoothstep(0.0, 0.05, u.y)); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
  const o = mesh(new THREE.PlaneGeometry(w, h), m, { cast: false, receive: false })
  o.renderOrder = 4
  o.userData.step = (time) => {
    m.uniforms.t.value = time
  }
  return o
}
