/* =========================================
   SNAPMATIC — STOCKAGE DES PHOTOS ET VIDÉOS
   -----------------------------------------
   Les photos et vidéos sont trop lourdes pour localStorage :
   elles sont rangées dans IndexedDB (la « base de données » du navigateur).
   Le reste (textes, likes, abonnements…) est dans snapmaticService.js.

   Préparation des fichiers choisis dans la galerie / l'appareil photo :
   - photo : recadrée au format voulu (publication 4:5, story 9:16) et
     réduite à 1080 px de large, pour rester légère ;
   - vidéo : refusée si elle dure plus de 30 s ; elle n'est pas
     retouchée, l'affichage la recadre tout seul (CSS object-fit).
   ========================================= */

const DB_NAME = 'afterphone-snapmatic'
const STORE = 'media'

export const MAX_VIDEO_SECONDS = 30
const MAX_VIDEO_BYTES = 200 * 1024 * 1024

// Formats d'affichage (largeur / hauteur)
export const RATIOS = { post: 4 / 5, story: 9 / 16, snap: 9 / 16, free: null }

let dbPromise = null

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  return dbPromise
}

async function run(mode, action) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const request = action(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(request?.result)
    tx.onerror = () => reject(tx.error)
  })
}

const urlCache = new Map()

export const putMedia = (id, blob) => run('readwrite', (store) => store.put(blob, id))

export async function deleteMedia(id) {
  const url = urlCache.get(id)
  if (url) URL.revokeObjectURL(url)
  urlCache.delete(id)
  try {
    await run('readwrite', (store) => store.delete(id))
  } catch {
    // déjà supprimé : rien à faire
  }
}

export const cachedMediaUrl = (id) => urlCache.get(id) || null

// Adresse affichable (blob:) d'un média rangé ; null s'il n'existe plus
export async function mediaUrl(id) {
  if (urlCache.has(id)) return urlCache.get(id)
  const blob = await run('readonly', (store) => store.get(id))
  if (!blob) return null
  const url = URL.createObjectURL(blob)
  urlCache.set(id, url)
  return url
}

/* ---------- Préparation d'un fichier choisi ---------- */

export const isVideoFile = (file) => file?.type?.startsWith('video/')

// Durée d'une vidéo en secondes (lue par le navigateur, sans l'envoyer nulle part)
export function videoDuration(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      // Certains navigateurs donnent Infinity au début : on force la lecture de la fin
      if (video.duration === Infinity) {
        video.currentTime = 1e9
        video.ontimeupdate = () => {
          video.ontimeupdate = null
          URL.revokeObjectURL(url)
          resolve(video.duration)
        }
        return
      }
      URL.revokeObjectURL(url)
      resolve(video.duration)
    }
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Vidéo illisible sur cet appareil'))
    }
    video.src = url
  })
}

// Vérifie un fichier dès qu'il est choisi. Lance une erreur lisible si refusé.
export async function checkFile(file) {
  if (!file) throw new Error('Aucun fichier')
  if (isVideoFile(file)) {
    if (file.size > MAX_VIDEO_BYTES) throw new Error('Vidéo trop lourde')
    const duration = await videoDuration(file)
    if (duration > MAX_VIDEO_SECONDS + 0.5) {
      throw new Error(`Vidéo trop longue (${Math.round(duration)} s) : ${MAX_VIDEO_SECONDS} s maximum`)
    }
    return { kind: 'video', duration }
  }
  if (!file.type.startsWith('image/')) throw new Error('Choisis une photo ou une vidéo')
  return { kind: 'image' }
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Photo illisible sur cet appareil'))
    }
    img.src = url
  })
}

// Recadre (au centre) et réduit une photo. ratio null = format d'origine.
async function processImage(file, ratio, maxWidth = 1080) {
  const img = await loadImage(file)
  let sw = img.width
  let sh = img.height
  if (ratio) {
    if (sw / sh > ratio) sw = sh * ratio
    else sh = sw / ratio
  }
  const sx = (img.width - sw) / 2
  const sy = (img.height - sh) / 2
  const scale = Math.min(1, maxWidth / sw)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(sw * scale)
  canvas.height = Math.round(sh * scale)
  canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86))
}

// Range le fichier dans IndexedDB et renvoie la description du média
// { kind: 'image' | 'video', id }
export async function storeFile(file, format = 'free', newId) {
  const { kind } = await checkFile(file)
  const blob = kind === 'image' ? await processImage(file, RATIOS[format]) : file
  const id = newId()
  await putMedia(id, blob)
  return { kind, id }
}
