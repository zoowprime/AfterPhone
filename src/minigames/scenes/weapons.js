import * as THREE from 'three'
import { box, cyl, extrude, group, lathe, mesh, tube } from '../engine/geo'
import * as M from '../engine/materials'

/* ARMES DE L'ÉTABLI — modèles d'ambiance (fictifs), un par classe.
   Profil dans le plan XY (canon vers +X, dessus vers +Y), épaisseur en Z.
   Unité : 10 cm. Chaque pièce porte l'objet demandé par la recette. */

const X90 = [0, 0, Math.PI / 2]
const bar = (r, l, m, x, y, z = 0, o = {}) => cyl(r, r, l, m, { at: [x, y, z], rot: X90, seg: 28, ...o })
const bore = (r, x, y) => mesh(new THREE.CircleGeometry(r, 24), M.matte('#020203'), { at: [x, y, 0], rot: [0, Math.PI / 2, 0], cast: false })
const ribs = (n, x, dx, y, h, d, mat = M.matte('#08090a')) => Array.from({ length: n }, (_, i) => box(0.022, h, d, mat, { at: [x + i * dx, y, 0], r: 0.004 }))
const rail = (x0, x1, y, w = 0.16) => {
  const n = Math.round((x1 - x0) / 0.1)
  return group(box(x1 - x0, 0.045, w, M.gun('#434951'), { at: [(x0 + x1) / 2, y, 0], r: 0.008 }), ...Array.from({ length: n }, (_, i) => box(0.052, 0.04, w * 1.12, M.gun('#434951'), { at: [x0 + 0.05 + i * 0.1, y + 0.035, 0], r: 0.006 })))
}
const pin = (x, y, z, r = 0.035) => cyl(r, r, 0.02, M.metal('#aab3ba', 0.3), { at: [x, y, z], rot: [Math.PI / 2, 0, 0], seg: 20 })

// Groupe de détente : platine, ressort, chien, goupilles
export function mechanism() {
  const spring = []
  for (let i = 0; i <= 90; i++) {
    const a = i * 0.62
    spring.push([-0.2 + i * 0.0031, 0.035 + Math.cos(a) * 0.04, 0.075 + Math.sin(a) * 0.04])
  }
  return group(
    extrude([[-0.27, -0.12, 0.03], [0.27, -0.12, 0.03], [0.27, 0.08, 0.03], [0.1, 0.13, 0.03], [-0.27, 0.13, 0.03]], 0.07, M.metal('#8d979f', 0.36), { bevel: 0.012 }),
    tube(spring, 0.0085, M.metal('#e6c37a', 0.25), { n: 220, seg: 6 }),
    extrude([[0.12, -0.02], [0.2, -0.06], [0.24, 0.04], [0.2, 0.15], [0.14, 0.14], [0.16, 0.04]], 0.06, M.metal('#cfd6db', 0.22), { bevel: 0.01, at: [0, 0, 0.06] }),
    pin(-0.21, -0.07, 0.045), pin(0.03, -0.075, 0.045), pin(0.18, 0.01, 0.1, 0.028),
  )
}

const sight = (x, y, h = 0.07) => box(0.09, h, 0.05, M.gun('#1a1c20'), { at: [x, y, 0], r: 0.012 })
const trigger = (x, y) => tube([[x, y, 0], [x + 0.03, y - 0.09, 0], [x + 0.07, y - 0.17, 0]], 0.022, M.metal('#7d868d', 0.35), { n: 14, seg: 8 })
const guard = (x, y, w = 0.42) => tube([[x, y, 0], [x + 0.02, y - 0.2, 0], [x + 0.12, y - 0.27, 0], [x + w - 0.1, y - 0.26, 0], [x + w, y - 0.17, 0], [x + w + 0.02, y, 0]], 0.028, M.polymer('#2b2e33'), { n: 30, seg: 8, scale: [1, 1, 1.7] })
const gripShape = (x, y, l = 0.95) => {
  const g = group(extrude([[x, y], [x + 0.4, y], [x + 0.3, y - 0.3, 0.1], [x + 0.13, y - l, 0.06], [x - 0.29, y - l + 0.02, 0.06], [x - 0.1, y - 0.3, 0.1]], 0.27, M.polymer('#34373c', 3), { bevel: 0.05 }))
  for (const z of [0.137, -0.137]) g.add(extrude([[x + 0.0, y - 0.24], [x + 0.24, y - 0.24], [x + 0.08, y - l + 0.12], [x - 0.2, y - l + 0.12]], 0.02, M.polymer('#202226', 9), { bevel: 0.006, at: [0, 0, z] }))
  return g
}
const casing = () => group(cyl(0.048, 0.048, 0.19, M.brass(), { seg: 20 }), cyl(0.052, 0.052, 0.02, M.brass(), { at: [0, -0.095, 0], seg: 20 }), mesh(new THREE.CircleGeometry(0.04, 16), M.matte('#1b1409'), { at: [0, 0.096, 0], rot: [-Math.PI / 2, 0, 0] }))
export { casing }

const KINDS = {
  pistol() {
    const frame = group(
      extrude([[-0.95, 0.1, 0.03], [0.92, 0.1, 0.03], [0.92, -0.08, 0.05], [0.3, -0.1], [0.12, -0.12], [-0.38, -0.12], [-0.9, -0.08, 0.05]], 0.27, M.polymer('#34373c', 3), { bevel: 0.03 }),
      gripShape(-0.72, -0.06, 1.12),
      guard(-0.28, -0.1), trigger(-0.08, -0.1),
      box(0.62, 0.05, 0.29, M.polymer('#141518'), { at: [-0.86, -1.17, 0], rot: [0, 0, -0.03], r: 0.02 }),
      ...[0.46, 0.56, 0.66].map((x) => box(0.045, 0.05, 0.2, M.matte('#08090a'), { at: [x, -0.095, 0], r: 0.006 })),
    )
    const slide = group(
      extrude([[-0.97, 0.1, 0.02], [0.98, 0.1, 0.02], [0.98, 0.33, 0.06], [0.9, 0.4, 0.05], [-0.93, 0.4, 0.05], [-0.97, 0.35, 0.03]], 0.255, M.gun('#666e79', 2), { bevel: 0.03 }),
      ...ribs(8, -0.88, 0.05, 0.25, 0.22, 0.262), ...ribs(4, 0.62, 0.05, 0.25, 0.18, 0.262),
      box(0.4, 0.12, 0.05, M.matte('#050506'), { at: [0.02, 0.33, 0.112], r: 0.01 }),
      box(0.36, 0.09, 0.05, M.metal('#b9c1c7', 0.28), { at: [0.02, 0.335, 0.1], r: 0.01 }),
      sight(-0.86, 0.43), sight(0.88, 0.43, 0.06),
      bar(0.062, 0.1, M.metal('#5e666d', 0.35), 0.985, 0.25), bore(0.045, 1.037, 0.25),
    )
    const barrel = group(slide)
    return {
      parts: [['carcasse_pistolet', frame, [0, -0.45], [2, 1.5]], ['canon_court', barrel, [0, 0.26], [2.05, 0.36]], ['mecanisme_arme', mechanism(), [-0.62, -0.02], [0.6, 0.3], 0.16]],
      slide: [slide, 0.42], hand: [-0.72, 0.3], eject: [0.05, 0.36], screws: [[-0.62, -0.42], [-0.72, -0.9], [0.62, 0.02]], z: 0.135, length: 2, height: 1.65, mid: -0.38,
    }
  },
  smg() {
    const frame = group(
      extrude([[-1.25, 0.32, 0.05], [1.1, 0.32, 0.05], [1.1, -0.02, 0.05], [0.62, -0.06], [0.58, -0.2], [0.2, -0.2], [0.16, -0.06], [-1.2, -0.06, 0.06]], 0.32, M.gun('#59606a', 2), { bevel: 0.035 }),
      gripShape(-0.86, -0.04, 0.92), guard(-0.4, -0.05), trigger(-0.2, -0.06),
      extrude([[0.22, -0.18], [0.56, -0.18], [0.52, -1.2, 0.03], [0.2, -1.2, 0.03]], 0.19, M.gun('#474d56', 2), { bevel: 0.02 }),
      box(0.42, 0.06, 0.24, M.polymer('#2b2e33'), { at: [0.36, -1.22, 0] }),
      tube([[-1.22, 0.2, 0.09], [-2.05, 0.2, 0.09], [-2.15, 0.1, 0.09], [-2.15, -0.5, 0.05]], 0.035, M.metal('#5a6269', 0.35), { n: 40 }),
      tube([[-1.22, 0.2, -0.09], [-2.05, 0.2, -0.09], [-2.15, 0.1, -0.09], [-2.15, -0.5, -0.05]], 0.035, M.metal('#5a6269', 0.35), { n: 40 }),
      box(0.09, 0.66, 0.26, M.rubber(), { at: [-2.18, -0.22, 0], r: 0.03 }),
      rail(-1.1, 1.0, 0.35),
      box(0.42, 0.13, 0.05, M.matte('#050506'), { at: [0.42, 0.17, 0.142], r: 0.01 }),
    )
    const handle = group(bar(0.035, 0.3, M.metal('#9aa3aa', 0.3), 0, 0), cyl(0.05, 0.06, 0.24, M.polymer('#2b2e33'), { at: [0, 0, 0.12], rot: [Math.PI / 2, 0, 0] }))
    handle.position.set(0.95, 0.2, 0.12)
    const barrel = group(
      bar(0.13, 0.95, M.gun('#525962', 2), 1.5, 0.12), ...[1.2, 1.4, 1.6, 1.8].flatMap((x) => [0.09, -0.09].map((z) => bar(0.045, 0.12, M.matte('#050506'), x, 0.16, z))),
      bar(0.06, 0.4, M.metal('#5e666d', 0.35), 2.1, 0.12), bar(0.08, 0.13, M.gun('#4c525b'), 2.26, 0.12), bore(0.04, 2.327, 0.12), sight(1.9, 0.29, 0.14),
    )
    const all = group(barrel)
    frame.add(handle)
    return {
      parts: [['carcasse_smg', frame, [-0.5, -0.35], [3.4, 1.8]], ['canon_court', all, [1.72, 0.13], [1.2, 0.36]], ['mecanisme_arme', mechanism(), [-0.75, 0.13], [0.6, 0.3], 0.19], ['mecanisme_arme', mechanism(), [-0.1, 0.13], [0.6, 0.3], 0.19]],
      slide: [handle, 0.55], hand: [0.95, 0.24], eject: [0.42, 0.2], screws: [[-1.08, 0.12], [0.86, 0.08], [1.25, 0.12]], z: 0.17, length: 4.5, height: 1.7, mid: -0.35,
    }
  },
  shotgun() {
    const w = M.wood('#8a5229', '#3d1f0d', 0.6, 0.6, 0.55)
    const frame = group(
      extrude([[-0.75, 0.2, 0.06], [0.75, 0.24, 0.04], [0.75, -0.22, 0.04], [-0.55, -0.24, 0.06]], 0.32, M.gun('#5c636d', 2), { bevel: 0.045 }),
      extrude([[-0.7, 0.15, 0.05], [-1.2, 0.02, 0.2], [-3.1, 0.0, 0.05], [-3.14, -0.98, 0.06], [-2.2, -0.62, 0.3], [-1.35, -0.42, 0.25], [-0.62, -0.2, 0.05]], 0.3, w, { bevel: 0.1 }),
      box(0.09, 1.02, 0.31, M.rubber(), { at: [-3.17, -0.48, 0], rot: [0, 0, 0.03], r: 0.035 }),
      guard(-0.45, -0.22, 0.5), trigger(-0.2, -0.22),
      box(0.5, 0.15, 0.05, M.matte('#050506'), { at: [0.25, 0.03, 0.142], r: 0.02 }), box(0.46, 0.11, 0.05, M.metal('#b9c1c7', 0.28), { at: [0.23, 0.03, 0.135], r: 0.02 }),
    )
    const pump = group(lathe([[0.11, -0.62], [0.17, -0.6], [0.185, -0.4], [0.185, 0.4], [0.17, 0.6], [0.11, 0.62]], w, { rot: X90, seg: 32 }), ...Array.from({ length: 9 }, (_, i) => mesh(new THREE.TorusGeometry(0.184, 0.009, 6, 32), M.matte('#2a1508'), { at: [-0.4 + i * 0.1, 0, 0], rot: [0, Math.PI / 2, 0] })))
    pump.position.set(2.0, -0.1, 0)
    const barrel = group(
      bar(0.095, 4.3, M.gun('#525962', 2), 2.9, 0.13), bore(0.075, 5.055, 0.13), bar(0.085, 3.1, M.gun('#5c636d', 2), 2.3, -0.1), bar(0.1, 0.1, M.gun('#4c525b'), 3.85, -0.1),
      box(0.12, 0.42, 0.14, M.gun('#4c525b'), { at: [3.7, 0.02, 0], r: 0.03 }), mesh(new THREE.SphereGeometry(0.035, 12, 8), M.brass(), { at: [4.95, 0.25, 0] }), pump,
    )
    return {
      parts: [['carcasse_pompe', frame, [-1.2, -0.35], [4, 1.25]], ['canon_lisse', barrel, [2.9, 0.02], [4.4, 0.45]], ['mecanisme_arme', mechanism(), [-0.3, 0.02], [0.6, 0.3], 0.19]],
      slide: [pump, 0.75], hand: [2.0, -0.1], under: true, eject: [0.25, 0.05], shell: true, screws: [[-0.62, 0.05], [0.62, -0.1], [3.7, 0.02]], z: 0.165, length: 8.4, height: 1.4, mid: -0.3,
    }
  },
  rifle() {
    const frame = group(
      extrude([[-0.95, 0.3, 0.05], [1.05, 0.3, 0.04], [1.05, -0.04, 0.05], [0.85, -0.12], [0.35, -0.16], [0.3, -0.08], [-0.95, -0.1, 0.08]], 0.32, M.gun('#59606a', 2), { bevel: 0.035 }),
      bar(0.09, 0.9, M.gun('#474d56'), -1.35, 0.12),
      extrude([[-1.35, 0.3, 0.06], [-2.55, 0.32, 0.05], [-2.6, -0.62, 0.06], [-2.42, -0.64, 0.05], [-1.95, -0.1, 0.2], [-1.35, -0.06, 0.06]], 0.26, M.polymer('#34373c', 3), { bevel: 0.05 }),
      box(0.08, 0.96, 0.27, M.rubber(), { at: [-2.62, -0.15, 0], r: 0.03 }),
      gripShape(-0.72, -0.06, 0.9), guard(-0.28, -0.08), trigger(-0.08, -0.1),
      extrude([[0.36, -0.14], [0.8, -0.14], [0.92, -0.65], [1.12, -1.18, 0.03], [0.72, -1.28, 0.03], [0.5, -0.7]], 0.2, M.gun('#474d56', 2), { bevel: 0.025 }),
      rail(-0.8, 0.98, 0.33),
      box(0.42, 0.13, 0.05, M.matte('#050506'), { at: [0.55, 0.14, 0.142], r: 0.012 }), box(0.38, 0.09, 0.05, M.metal('#b9c1c7', 0.28), { at: [0.55, 0.14, 0.135], r: 0.012 }),
    )
    const handle = group(box(0.2, 0.06, 0.34, M.gun('#4a5057'), { r: 0.02 }), box(0.07, 0.09, 0.42, M.gun('#4a5057'), { at: [-0.08, 0, 0], r: 0.02 }))
    handle.position.set(-0.9, 0.27, 0)
    frame.add(handle)
    const barrel = group(
      extrude([[1.08, 0.3, 0.04], [2.75, 0.3, 0.06], [2.75, -0.08, 0.08], [1.08, -0.1, 0.04]], 0.32, M.polymer('#3a3d43', 3), { bevel: 0.05 }),
      ...[1.35, 1.7, 2.05, 2.4].map((x) => box(0.2, 0.08, 0.34, M.matte('#060607'), { at: [x, 0.1, 0], r: 0.035 })),
      rail(1.1, 2.7, 0.33), bar(0.065, 1.7, M.gun('#525962'), 3.45, 0.1), bar(0.035, 0.7, M.metal('#5e666d', 0.4), 3.0, 0.24),
      box(0.2, 0.3, 0.17, M.gun('#4c525b'), { at: [3.25, 0.17, 0], r: 0.03 }), sight(3.25, 0.4, 0.2),
      bar(0.09, 0.32, M.gun('#666e79'), 4.4, 0.1), ...[4.3, 4.4, 4.5].map((x) => box(0.04, 0.05, 0.2, M.matte('#050506'), { at: [x, 0.13, 0], r: 0.01 })), bore(0.045, 4.563, 0.1),
    )
    return {
      parts: [['carcasse_fusil', frame, [-0.75, -0.3], [3.9, 1.75]], ['canon_long', barrel, [2.85, 0.13], [3.6, 0.5]], ['mecanisme_arme', mechanism(), [-0.55, 0.12], [0.6, 0.3], 0.19], ['mecanisme_arme', mechanism(), [0.1, 0.12], [0.6, 0.3], 0.19]],
      slide: [handle, 0.55], hand: [-0.95, 0.3], eject: [0.55, 0.16], screws: [[-0.85, 0.02], [0.95, 0.02], [1.2, 0.0]], z: 0.17, length: 7.3, height: 1.75, mid: -0.35,
    }
  },
  sniper() {
    const w = M.wood('#6f4a2a', '#2f1b0d', 0.6, 0.6, 0.6)
    const frame = group(
      extrude([[-3.0, 0.12, 0.06], [-1.55, 0.14, 0.15], [-0.95, 0.02, 0.1], [2.5, 0.02, 0.08], [2.5, -0.2, 0.1], [0.75, -0.3, 0.1], [-0.55, -0.3, 0.1], [-0.95, -0.72, 0.15], [-1.35, -0.68, 0.12], [-1.45, -0.42, 0.15], [-3.02, -0.82, 0.08]], 0.32, w, { bevel: 0.09 }),
      box(0.1, 1.0, 0.33, M.rubber(), { at: [-3.05, -0.34, 0], r: 0.035 }), box(0.9, 0.16, 0.3, M.polymer('#2b2e33'), { at: [-2.1, 0.2, 0], r: 0.06 }),
      bar(0.13, 1.9, M.gun('#5c636d', 2), 0.1, 0.14), guard(-0.5, -0.28, 0.5), trigger(-0.24, -0.28), box(0.5, 0.24, 0.2, M.gun('#4c525b'), { at: [0.4, -0.38, 0], r: 0.03 }),
      box(0.5, 0.1, 0.05, M.matte('#050506'), { at: [0.3, 0.18, 0.11], r: 0.012 }),
    )
    const bolt = group(bar(0.05, 0.62, M.metal('#c3cbd1', 0.2), 0, 0), tube([[-0.22, 0, 0], [-0.24, -0.06, 0.16], [-0.26, -0.18, 0.27]], 0.032, M.metal('#c3cbd1', 0.2), { n: 16 }), mesh(new THREE.SphereGeometry(0.075, 20, 14), M.polymer('#2b2e33'), { at: [-0.265, -0.21, 0.29] }))
    bolt.position.set(-0.75, 0.16, 0)
    frame.add(bolt)
    const barrel = group(
      cyl(0.075, 0.105, 4, M.gun('#525962', 2), { at: [3.0, 0.14, 0], rot: [0, 0, -Math.PI / 2] }), bar(0.115, 0.4, M.gun('#666e79'), 5.15, 0.14), ...[5.02, 5.15, 5.28].map((x) => box(0.055, 0.07, 0.24, M.matte('#050506'), { at: [x, 0.15, 0], r: 0.012 })), bore(0.05, 5.353, 0.14),
    )
    const lens = (x, r) => mesh(new THREE.SphereGeometry(r * 1.6, 28, 10, 0, 6.3, 0, 0.66), new THREE.MeshPhysicalMaterial({ color: '#1a3a66', metalness: 0.4, roughness: 0.04, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 }), { at: [x - (x > 0 ? 1 : -1) * r * 1.27, 0, 0], rot: [0, 0, (x > 0 ? -1 : 1) * Math.PI / 2] })
    const scope = group(
      lathe([[0.17, -1.05], [0.18, -1.02], [0.175, -0.72], [0.115, -0.5], [0.105, 0.42], [0.12, 0.55], [0.215, 0.92], [0.225, 1.2], [0.21, 1.22]], M.gun('#474d56', 2), { rot: [0, 0, -Math.PI / 2], seg: 40 }),
      cyl(0.075, 0.08, 0.14, M.gun('#4c525b'), { at: [0, 0.16, 0] }), cyl(0.075, 0.08, 0.14, M.gun('#4c525b'), { at: [0, 0, 0.15], rot: [Math.PI / 2, 0, 0] }), box(0.24, 0.2, 0.2, M.gun('#474d56', 2), { r: 0.05 }),
      ...[-0.32, 0.3].map((x) => group(mesh(new THREE.TorusGeometry(0.115, 0.03, 10, 28), M.gun('#4a5057'), { rot: [0, Math.PI / 2, 0], at: [x, 0, 0] }), box(0.1, 0.16, 0.12, M.gun('#4a5057'), { at: [x, -0.16, 0], r: 0.02 }))),
      lens(1.2, 0.19), lens(-1.02, 0.15),
    )
    const g = group(scope)
    scope.position.set(0.1, 0.5, 0)
    return {
      parts: [['carcasse_fusil', frame, [-0.3, -0.3], [5.7, 1.1]], ['canon_long', barrel, [3.2, 0.14], [4.4, 0.32]], ['lunette', g, [0.15, 0.5], [2.4, 0.46]], ['mecanisme_arme', mechanism(), [-0.1, 0.12], [0.6, 0.3], 0.17]],
      slide: [bolt, 0.6], hand: [-1.0, -0.04], eject: [0.3, 0.2], screws: [[-0.6, -0.12], [0.9, -0.12], [2.2, -0.08]], z: 0.17, length: 8.4, height: 1.7, mid: -0.05,
    }
  },
}

export function weapon(kind) {
  const w = (KINDS[kind] || KINDS.pistol)()
  // Chaque pièce est recentrée sur elle-même pour pouvoir être saisie et tournée
  w.parts = w.parts.map(([item, object, center, size, z = 0]) => {
    const isMech = z > 0
    if (!isMech) object.position.set(-center[0], -center[1], 0)
    const g = group(group(object))
    g.position.set(center[0], center[1], z)
    return { item, object: g, home: [center[0], center[1], z], size }
  })
  return w
}
