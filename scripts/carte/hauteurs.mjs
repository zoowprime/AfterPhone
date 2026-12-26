/* Lancé par plan.py : lit les morceaux du monde en 3D (glTF compressé) et écrit, pour chacun,
   la hauteur la plus haute de chaque carré de 1,5 m (256 × 256, nord en haut, en mètres).
     node hauteurs.mjs <dossier> <numéro du travailleur> <nombre de travailleurs>
   Les arbres sont à part dans ces fichiers (EXT_mesh_gpu_instancing) : on les laisse. */

import fs from 'node:fs'
import { MeshoptDecoder } from 'meshoptimizer'

const [folder, worker, workers] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])]
const SIDE = 256
const METRES = 1.5
const EMPTY = -999
await MeshoptDecoder.ready

function readTile(file) {
  const data = fs.readFileSync(file)
  const size = data.readUInt32LE(12)
  const json = JSON.parse(data.subarray(20, 20 + size))
  const binary = data.subarray(20 + size + 8)
  const view = (index) => {
    const { byteOffset = 0, byteLength, byteStride, extensions } = json.bufferViews[index]
    const packed = extensions?.EXT_meshopt_compression
    if (!packed) return { bytes: new Uint8Array(binary.subarray(byteOffset, byteOffset + byteLength)), stride: byteStride }
    const bytes = new Uint8Array(packed.count * packed.byteStride)
    const from = packed.byteOffset ?? 0
    MeshoptDecoder.decodeGltfBuffer(bytes, packed.count, packed.byteStride, binary.subarray(from, from + packed.byteLength), packed.mode, packed.filter)
    return { bytes, stride: packed.byteStride }
  }
  return { json, view }
}

const READERS = {
  5120: [1, (v, o) => v.getInt8(o), 127],
  5121: [1, (v, o) => v.getUint8(o), 255],
  5122: [2, (v, o) => v.getInt16(o, true), 32767],
  5123: [2, (v, o) => v.getUint16(o, true), 65535],
  5126: [4, (v, o) => v.getFloat32(o, true), 1],
}

function drawTriangle(top, a, b, c) {
  const area = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
  if (Math.abs(area) < 1e-6) return
  const first = (i) => Math.max(0, Math.ceil(Math.min(a[i], b[i], c[i]) - 0.5))
  const last = (i) => Math.min(SIDE - 1, Math.floor(Math.max(a[i], b[i], c[i]) - 0.5))
  for (let y = first(1); y <= last(1); y++) {
    for (let x = first(0); x <= last(0); x++) {
      const [dx, dy] = [x + 0.5 - c[0], y + 0.5 - c[1]]
      const u = ((b[1] - c[1]) * dx + (c[0] - b[0]) * dy) / area
      const v = ((c[1] - a[1]) * dx + (a[0] - c[0]) * dy) / area
      const w = 1 - u - v
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue
      const height = u * a[2] + v * b[2] + w * c[2]
      if (height > top[y * SIDE + x]) top[y * SIDE + x] = height
    }
  }
}

const wanted = JSON.parse(fs.readFileSync(`${folder}/monde.json`))
for (let n = worker; n < wanted.length; n += workers) {
  const { name, west, south } = wanted[n]
  const { json, view } = readTile(`${folder}/monde/${name}.glb`)
  const top = new Float32Array(SIDE * SIDE).fill(EMPTY)
  for (const node of json.nodes) {
    if (node.mesh == null || node.extensions?.EXT_mesh_gpu_instancing) continue
    const [scale, move] = [node.scale ?? [1, 1, 1], node.translation ?? [0, 0, 0]]
    for (const part of json.meshes[node.mesh].primitives) {
      const position = json.accessors[part.attributes.POSITION]
      const { bytes, stride } = view(position.bufferView)
      const [width, read, most] = READERS[position.componentType]
      const values = new DataView(bytes.buffer)
      const step = stride || width * 3
      const points = Array.from({ length: position.count }, (_, i) => {
        // glTF : y vers le haut, z vers le sud
        const [x, up, z] = [0, 1, 2].map((k) => {
          const value = read(values, (position.byteOffset ?? 0) + i * step + k * width)
          return (position.normalized ? Math.max(value / most, -1) : value) * scale[k] + move[k]
        })
        return [(x - west) / METRES, SIDE - (-z - south) / METRES, up]
      })
      const order = json.accessors[part.indices]
      const packed = view(order.bufferView).bytes.buffer
      const indices = new (order.componentType === 5125 ? Uint32Array : Uint16Array)(packed, order.byteOffset ?? 0, order.count)
      for (let i = 0; i < indices.length; i += 3) drawTriangle(top, points[indices[i]], points[indices[i + 1]], points[indices[i + 2]])
    }
  }
  fs.writeFileSync(`${folder}/monde/${name}.f32`, Buffer.from(top.buffer))
}
