/* Détourage, à part de la page pour ne pas la figer.
   Reçoit { id, modelUrl, pixels } : une image carrée de 320 (RGBA). Renvoie { id, mask } (0 à 1),
   { id, error }, ou { progress } pendant le téléchargement du modèle. */
import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

const SIZE = 320
const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]

ort.env.wasm.numThreads = 1 // plusieurs fils demandent des en-têtes que le site n'a pas
ort.env.wasm.wasmPaths = { wasm: wasmUrl }

async function download(url) {
  const res = await fetch(url)
  // Fichier absent : l'hébergeur répond avec la page du site
  if (!res.ok || (res.headers.get('content-type') || '').includes('text/html')) throw new Error('download')
  const total = Number(res.headers.get('content-length')) || 0
  if (!res.body || !total) return new Uint8Array(await res.arrayBuffer())
  const parts = []
  const reader = res.body.getReader()
  let done = 0
  for (;;) {
    const part = await reader.read()
    if (part.done) break
    parts.push(part.value)
    done += part.value.length
    self.postMessage({ progress: Math.min(1, done / total) })
  }
  const data = new Uint8Array(done)
  let at = 0
  for (const part of parts) {
    data.set(part, at)
    at += part.length
  }
  return data
}

let session = null
const getSession = (url) => {
  session ||= download(url).then((data) => ort.InferenceSession.create(data))
  return session
}

self.onmessage = async ({ data: { id, modelUrl, pixels } }) => {
  try {
    const model = await getSession(modelUrl)
    const n = SIZE * SIZE
    let max = 1
    for (let i = 0; i < n * 4; i += 1) if (i % 4 !== 3 && pixels[i] > max) max = pixels[i]
    const input = new Float32Array(n * 3)
    for (let i = 0; i < n; i += 1) {
      for (let c = 0; c < 3; c += 1) input[c * n + i] = (pixels[i * 4 + c] / max - MEAN[c]) / STD[c]
    }
    const name = model.outputNames[0]
    const out = await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) }, [name])
    const mask = Float32Array.from(out[name].data)
    self.postMessage({ id, mask }, [mask.buffer])
  } catch (error) {
    session = null
    self.postMessage({ id, error: String(error?.message || error) })
  }
}
