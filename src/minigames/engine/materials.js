import * as THREE from 'three'
import { once, repeated, tex } from './textures'

/* Matières partagées par toutes les scènes (créées une seule fois) */

const std = (o) => new THREE.MeshStandardMaterial(o)
const phy = (o) => new THREE.MeshPhysicalMaterial(o)
const n2 = (v) => new THREE.Vector2(v, v)
const keep = (key, make) => once(`mat|${key}`, () => Object.assign(make(), { userData: { shared: true } }))

export const steel = (color = '#c9d0d6', rough = 0.32, rep = 1) =>
  keep(`steel${color}${rough}${rep}`, () => std({ color, metalness: 1, roughness: rough, ...pick(repeated(tex('brushed'), rep), 'normalMap', 'roughnessMap'), normalScale: n2(0.35) }))
// Métal lisse (inox embouti) et plan de travail en inox
export const metal = (color = '#d9dfe3', rough = 0.22) => keep(`metal${color}${rough}`, () => std({ color, metalness: 1, roughness: rough }))
export const steelTop = (color = '#aeb8bd') => keep(`top${color}`, () => std({ color, metalness: 0.75, roughness: 0.55, ...pick(repeated(tex('brushed'), 3, 2), 'normalMap'), normalScale: n2(0.09) }))
export const chrome = () => keep('chrome', () => std({ color: '#eef2f5', metalness: 1, roughness: 0.08 }))
export const gun = (color = '#33373d', rep = 2) =>
  keep(`gun${color}${rep}`, () => std({ color, metalness: 0.92, roughness: 0.5, ...pick(repeated(tex('gunmetal'), rep), 'normalMap', 'roughnessMap'), normalScale: n2(0.4) }))
export const brass = () => keep('brass', () => std({ color: '#d9a441', metalness: 1, roughness: 0.24 }))
export const copper = () => keep('copper', () => std({ color: '#c9764a', metalness: 1, roughness: 0.28 }))
export const polymer = (color = '#1d1f22', rep = 3) =>
  keep(`poly${color}${rep}`, () => std({ color, roughness: 0.72, ...pick(repeated(tex('grain'), rep), 'normalMap'), normalScale: n2(0.55) }))
export const plastic = (color, rough = 0.38) => keep(`plastic${color}${rough}`, () => phy({ color, roughness: rough, clearcoat: 0.3, clearcoatRoughness: 0.4 }))
export const rubber = (color = '#17181a') => keep(`rubber${color}`, () => std({ color, roughness: 0.92 }))
export const porcelain = (color = '#f3efe8') => keep(`porc${color}`, () => phy({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }))
export const wood = (base = '#b98a55', dark = '#6d4524', rx = 1, ry = rx, rough = 1) =>
  keep(`wood${base}${dark}${rx}${ry}${rough}`, () => std({ roughness: rough, ...repeated(tex('wood', base, dark), rx, ry), normalScale: n2(0.7) }))
export const stone = (base = '#a9a7a2', dark = '#55534f', rep = 2) =>
  keep(`stone${base}${dark}${rep}`, () => std({ ...repeated(tex('stone', base, dark), rep), normalScale: n2(0.8) }))
export const soil = (base = '#5d4129', dark = '#20130a', rep = 2) =>
  keep(`soil${base}${dark}${rep}`, () => std({ ...repeated(tex('soil', base, dark), rep), normalScale: n2(1.3) }))
export const cloth = (base, dark, count = 64, rep = 4) =>
  keep(`cloth${base}${dark}${count}${rep}`, () => std({ ...repeated(tex('weave', base, dark, count), rep), side: THREE.DoubleSide, normalScale: n2(0.7) }))
export const leather = (base = '#a9743f', dark = '#5a3517', rep = 2) =>
  keep(`leather${base}${dark}${rep}`, () => std({ ...repeated(tex('leather', base, dark), rep), normalScale: n2(0.8) }))
export const brick = (rx = 1, ry = 1) => keep(`brick${rx}${ry}`, () => std({ ...repeated(tex('brick', '#a9573a', '#5f2c1c'), rx, ry), normalScale: n2(1) }))
export const matte = (color, o = {}) => keep(`matte${color}${JSON.stringify(o)}`, () => std({ color, roughness: 0.9, ...o }))
export const glow = (color, power = 2, o = {}) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o })

// Gant nitrile (labo, bloc), cuir (atelier, ferme)
export const nitrile = (color = '#2c62c9') =>
  keep(`nitrile${color}`, () => phy({ color, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#cfe0ff'), ...pick(repeated(tex('leather', '#ffffff', '#cccccc'), 1.6), 'normalMap'), normalScale: n2(0.22) }))

// Organique mouillé (tissus, viande)
export const wet = (color, rough = 0.35, o = {}) => phy({ color, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.14, ...o })

/* Verre : presque invisible de face, dense sur les bords, reflets toujours nets */
function edgeAlpha(m, edge) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float mgF = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.4);
       float mgS = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.33));
       diffuseColor.a = clamp(mix(diffuseColor.a, ${edge.toFixed(2)}, mgF) + mgS * 0.55, 0.0, 1.0);
       #include <opaque_fragment>`,
    )
  }
  m.customProgramCacheKey = () => `edge${edge}`
  return m
}
export const glass = (color = '#dff2f6', alpha = 0.07, edge = 0.5) =>
  keep(`glass${color}${alpha}${edge}`, () => edgeAlpha(phy({ color, roughness: 0.03, transparent: true, opacity: alpha, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 }), edge))
export const liquid = (color, alpha = 0.82) =>
  edgeAlpha(phy({ color, roughness: 0.06, transparent: true, opacity: alpha, clearcoat: 1, clearcoatRoughness: 0.03 }), 0.97)

function pick(o, ...keys) {
  const out = {}
  for (const k in o) {
    if (keys.includes(k)) out[k] = o[k]
    else o[k].dispose()
  }
  return out
}
