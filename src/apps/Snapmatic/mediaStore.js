/* =========================================
   SNAPMATIC — PHOTOS ET VIDÉOS
   -----------------------------------------
   Les photos et vidéos sont envoyées au serveur AfterBot (/api/media)
   pour que les autres joueurs les voient. Le reste (textes, likes…)
   est dans snapmaticService.js.

   Préparation des fichiers choisis dans la galerie / l'appareil photo :
   - photo : recadrée au format voulu (publication 4:5, story 9:16) et
     réduite à 1080 px de large, pour rester légère ;
   - vidéo : refusée si elle dure plus de 30 s ou pèse plus de 60 Mo ;
     elle n'est pas retouchée, l'affichage la recadre (CSS object-fit).
   ========================================= */

import { API_BASE } from '../../system/handset'

export const MAX_VIDEO_SECONDS = 30
const MAX_VIDEO_BYTES = 60 * 1024 * 1024

// Formats d'affichage (largeur / hauteur)
export const RATIOS = { post: 4 / 5, story: 9 / 16, snap: 9 / 16, free: null }

// Adresse d'un média rangé sur le serveur
export const mediaUrl = (id) => (id ? `${API_BASE}/media/${id}` : null)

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
    if (file.size > MAX_VIDEO_BYTES) throw new Error('Vidéo trop lourde (60 Mo maximum)')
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

const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']

// Prépare le fichier puis l'envoie au serveur. Renvoie { kind: 'image' | 'video', id }
export async function uploadFile(file, format = 'free') {
  const { kind } = await checkFile(file)
  const blob = kind === 'image' ? await processImage(file, RATIOS[format]) : file
  const type = kind === 'image' ? 'image/jpeg' : VIDEO_TYPES.includes(file.type) ? file.type : 'video/mp4'
  let response
  try {
    response = await fetch(`${API_BASE}/media`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': type },
      body: blob,
    })
  } catch {
    throw new Error('Envoi impossible : vérifiez la connexion.')
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Envoi impossible, réessayez.')
  return { kind: result.kind, id: result.id }
}
