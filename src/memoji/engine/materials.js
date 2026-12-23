import * as THREE from 'three'
import { rng } from './math'

/* Matières et petites textures partagées (créées une seule fois) */

const cache = new Map()
const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}

export function canvas(w, h, draw) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d', { willReadFrequently: false }), w, h)
  return el
}

export function texture(el, { srgb = true, repeat } = {}) {
  const t = new THREE.CanvasTexture(el)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...repeat)
  }
  return t
}

// Mèches : fines lignes dans le sens du cheveu (relief et couleur)
const strandCanvas = (contrast) =>
  canvas(256, 256, (ctx, w, h) => {
    const r = rng(7)
    ctx.fillStyle = 'rgb(236,236,236)'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 420; i++) {
      const x = r() * w
      const v = r() < 0.55 ? 20 : 255
      ctx.strokeStyle = `rgba(${v},${v},${v},${contrast * (0.3 + r() * 0.7)})`
      ctx.lineWidth = 0.6 + r() * 2.4
      for (const dx of [-w, 0, w]) {
        ctx.beginPath()
        ctx.moveTo(x + dx, -4)
        ctx.bezierCurveTo(x + dx + (r() - 0.5) * 8, h * 0.3, x + dx + (r() - 0.5) * 8, h * 0.7, x + dx, h + 4)
        ctx.stroke()
      }
    }
  })

const strands = () => once('strands', () => texture(strandCanvas(0.2), { repeat: [1, 1] }))
const strandBump = () => once('strandBump', () => texture(strandCanvas(0.4), { srgb: false, repeat: [1, 1] }))

// Tissu : 'knit' (tricot à côtes), 'weave' (toile)
const fabric = (kind) =>
  once(`fabric-${kind}`, () =>
    texture(
      canvas(128, 128, (ctx, w, h) => {
        ctx.fillStyle = '#808080'
        ctx.fillRect(0, 0, w, h)
        if (kind === 'knit') {
          for (let x = 0; x < w; x += 32) {
            const g = ctx.createLinearGradient(x, 0, x + 32, 0)
            g.addColorStop(0, '#202020')
            g.addColorStop(0.5, '#f0f0f0')
            g.addColorStop(1, '#202020')
            ctx.fillStyle = g
            ctx.fillRect(x, 0, 32, h)
            ctx.strokeStyle = 'rgba(0,0,0,.4)'
            ctx.lineWidth = 3
            for (let y = -16; y < h + 16; y += 16) {
              ctx.beginPath()
              ctx.moveTo(x, y)
              ctx.lineTo(x + 16, y + 10)
              ctx.lineTo(x + 32, y)
              ctx.stroke()
            }
          }
        } else {
          for (let i = 0; i < w; i += 8) {
            for (let j = 0; j < h; j += 8) {
              ctx.fillStyle = (i + j) % 16 ? '#a0a0a0' : '#606060'
              ctx.fillRect(i, j, 8, 8)
            }
          }
        }
      }),
      { srgb: false, repeat: [1, 1] },
    ),
  )

const withRepeat = (t, x, y) => {
  const c = t.clone()
  c.repeat.set(x, y)
  c.needsUpdate = true
  return c
}

export const hairMaterial = ({ vertex = true, color = '#ffffff', repeat = [1, 1], rough = 0.5 } = {}) =>
  new THREE.MeshPhysicalMaterial({
    color,
    vertexColors: vertex,
    map: repeat[0] === 1 && repeat[1] === 1 ? strands() : withRepeat(strands(), ...repeat),
    bumpMap: repeat[0] === 1 && repeat[1] === 1 ? strandBump() : withRepeat(strandBump(), ...repeat),
    bumpScale: 0.7,
    roughness: rough,
    sheen: 0.1,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color('#ffffff'),
    envMapIntensity: 0.62,
    side: THREE.DoubleSide,
  })

export const cloth = (color, kind = 'weave', repeat = [10, 10], bump = 1.2, extra = {}) =>
  new THREE.MeshPhysicalMaterial({
    color,
    bumpMap: withRepeat(fabric(kind), ...repeat),
    bumpScale: bump,
    roughness: 0.78,
    sheen: 0.5,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4),
    side: THREE.DoubleSide,
    ...extra,
  })

export const plastic = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide, ...extra })

export const matte = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, side: THREE.DoubleSide, ...extra })

export const metal = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.18, envMapIntensity: 1.5, side: THREE.DoubleSide, ...extra })

export const gem = (color = '#eaf6ff') =>
  new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.02, flatShading: true, envMapIntensity: 3, clearcoat: 1 })
