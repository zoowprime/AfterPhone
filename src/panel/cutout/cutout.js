/* =========================================
   DÉTOURAGE D'UN PERSONNAGE, dans le navigateur du joueur : la photo d'origine n'est envoyée
   nulle part, seul le personnage détouré est enregistré par le bot.
   Deux passages : le premier trouve le personnage, le second le détoure de près (bords plus fins).
   ========================================= */

const MODEL_URL = '/detourage/silueta-1.onnx'
const SIZE = 320
const PHOTO_MAX = 1800
const OUT_HEIGHT = 900
const OUT_WIDTH = 760
const OUT_MAX = 390_000 // le bot refuse au-delà de 400 000 caractères
const NOT_FOUND = 'Je ne trouve pas de personnage sur cette photo. Essaie avec une photo où il est seul et bien visible.'

const canvasOf = (width, height) => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('image/')) return reject(new Error('Choisis une image (PNG, JPG ou WebP).'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, PHOTO_MAX / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = canvasOf(img.naturalWidth * scale, img.naturalHeight * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Cette image ne peut pas être ouverte.'))
    }
    img.src = url
  })
}

/* ---------- Modèle (gardé tant que la fenêtre est ouverte) ---------- */

export function createCutter() {
  const worker = new Worker(new URL('./cutout.worker.js', import.meta.url), { type: 'module' })
  const waiting = new Map()
  let nextId = 1
  let onProgress = null
  const failAll = (error) => {
    for (const { reject } of waiting.values()) reject(error)
    waiting.clear()
  }
  worker.onmessage = ({ data }) => {
    if (data.progress !== undefined) return onProgress?.(data.progress)
    const job = waiting.get(data.id)
    waiting.delete(data.id)
    if (data.error) {
      console.error('Détourage :', data.error)
      job?.reject(new Error('Le détourage n’a pas marché. Vérifie ta connexion et réessaie.'))
    } else job?.resolve(data.mask)
  }
  worker.onerror = () => failAll(new Error('Ton navigateur ne peut pas détourer la photo. Essaie avec un navigateur à jour.'))

  const maskOf = (canvas, box) => {
    const small = canvasOf(SIZE, SIZE)
    const ctx = small.getContext('2d')
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(canvas, box.x, box.y, box.width, box.height, 0, 0, SIZE, SIZE)
    const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data
    return new Promise((resolve, reject) => {
      const id = nextId++
      waiting.set(id, { resolve, reject })
      worker.postMessage({ id, modelUrl: MODEL_URL, pixels })
    })
  }

  return {
    // onStep({ text, progress? }) : où on en est
    async cut(file, onStep = () => {}) {
      const photo = await readPhoto(file)
      onProgress = (progress) => onStep({ text: 'Préparation du détourage…', progress })
      onStep({ text: 'Préparation du détourage…' })
      const whole = { x: 0, y: 0, width: photo.width, height: photo.height }
      const found = mainSubject(await maskOf(photo, whole))
      if (!found) throw new Error(NOT_FOUND)
      onStep({ text: 'Je détoure ton personnage…' })
      const close = around(found.bounds, whole)
      const fine = mainSubject(await maskOf(photo, close))
      if (!fine) throw new Error(NOT_FOUND)
      return compress(cutOut(photo, close, fine))
    },
    close() {
      worker.terminate()
      waiting.clear()
    },
  }
}

/* ---------- Masque ---------- */

// Ne garde que le plus grand morceau d'un seul tenant : pas de passant ni de reflet à côté.
// Renvoie { alpha (0 à 255), bounds (0 à 1) } ou null si rien n'est net.
export function mainSubject(mask) {
  const n = SIZE * SIZE
  const group = new Int32Array(n)
  const stack = new Int32Array(n)
  let best = null
  for (let start = 0, id = 0; start < n; start += 1) {
    if (group[start] || mask[start] < 0.5) continue
    id += 1
    const piece = { id, area: 0, left: SIZE, top: SIZE, right: 0, bottom: 0 }
    let top = 0
    stack[top++] = start
    group[start] = id
    const visit = (at) => {
      if (group[at] || mask[at] < 0.5) return
      group[at] = id
      stack[top++] = at
    }
    while (top) {
      const at = stack[--top]
      const x = at % SIZE
      const y = (at - x) / SIZE
      piece.area += 1
      piece.left = Math.min(piece.left, x)
      piece.right = Math.max(piece.right, x + 1)
      piece.top = Math.min(piece.top, y)
      piece.bottom = Math.max(piece.bottom, y + 1)
      if (x > 0) visit(at - 1)
      if (x < SIZE - 1) visit(at + 1)
      if (y > 0) visit(at - SIZE)
      if (y < SIZE - 1) visit(at + SIZE)
    }
    if (!best || piece.area > best.area) best = piece
  }
  if (!best || best.area < n * 0.008) return null

  // Le bord du morceau garde son dégradé (2 points autour), le reste disparaît
  const near = (x, y) => {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const [px, py] = [x + dx, y + dy]
        if (px >= 0 && py >= 0 && px < SIZE && py < SIZE && group[py * SIZE + px] === best.id) return true
      }
    }
    return false
  }
  const alpha = new Uint8ClampedArray(n)
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const at = y * SIZE + x
      if (mask[at] < 0.3 || !near(x, y)) continue
      const t = Math.min(1, (mask[at] - 0.3) / 0.5)
      alpha[at] = 255 * t * t * (3 - 2 * t)
    }
  }
  return {
    alpha,
    bounds: { left: best.left / SIZE, top: best.top / SIZE, right: best.right / SIZE, bottom: best.bottom / SIZE },
  }
}

// Le personnage avec un peu de marge, sans sortir de la photo
function around({ left, top, right, bottom }, whole) {
  const mx = (right - left) * 0.12 + 0.01
  const my = (bottom - top) * 0.08 + 0.01
  const x = Math.max(0, left - mx) * whole.width
  const y = Math.max(0, top - my) * whole.height
  return { x, y, width: Math.min(1, right + mx) * whole.width - x, height: Math.min(1, bottom + my) * whole.height - y }
}

/* ---------- Image finale ---------- */

function cutOut(photo, box, { alpha, bounds }) {
  const mask = canvasOf(SIZE, SIZE)
  const maskCtx = mask.getContext('2d')
  const image = maskCtx.createImageData(SIZE, SIZE)
  for (let i = 0; i < alpha.length; i += 1) image.data[i * 4 + 3] = alpha[i]
  maskCtx.putImageData(image, 0, 0)

  // On coupe au plus près du personnage
  const pad = 2 / SIZE
  const left = Math.max(0, bounds.left - pad)
  const top = Math.max(0, bounds.top - pad)
  const width = Math.min(1, bounds.right + pad) - left
  const height = Math.min(1, bounds.bottom + pad) - top
  const scale = Math.min(1, OUT_HEIGHT / (height * box.height), OUT_WIDTH / (width * box.width))
  const out = canvasOf(width * box.width * scale, height * box.height * scale)
  const ctx = out.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(photo, box.x + left * box.width, box.y + top * box.height, width * box.width, height * box.height, 0, 0, out.width, out.height)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(mask, left * SIZE, top * SIZE, width * SIZE, height * SIZE, 0, 0, out.width, out.height)
  return out
}

// WebP, ou PNG sur les navigateurs qui ne savent pas l'écrire (Safari), plus petit tant que c'est trop lourd
function compress(canvas) {
  for (let scale = 1; scale > 0.15; scale *= 0.85) {
    const small = scale === 1 ? canvas : canvasOf(canvas.width * scale, canvas.height * scale)
    if (small !== canvas) {
      const ctx = small.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(canvas, 0, 0, small.width, small.height)
    }
    const url = small.toDataURL('image/webp', 0.86)
    if (url.length <= OUT_MAX) return url
  }
  throw new Error('Cette photo est trop lourde. Essaie avec une autre.')
}
