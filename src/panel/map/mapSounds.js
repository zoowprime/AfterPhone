/* =========================================
   CARTE : LES SONS DE NAVIGATION (générés, aucun fichier audio)
   De petits clics secs, réglés sur la durée et la hauteur de ceux de la vidéo du jeu.
   Le choix « sans son » est gardé d'une visite à l'autre.
   ========================================= */

const KEY = 'pn-map-muted'
let muted = false
try {
  muted = localStorage.getItem(KEY) === '1'
} catch {
  // Navigation privée : le son est allumé
}

export const mapMuted = () => muted
export function setMapMuted(next) {
  muted = next
  try {
    localStorage.setItem(KEY, next ? '1' : '0')
  } catch {
    // Le choix ne sera pas gardé
  }
}

let context = null
function audio() {
  // Avant le premier geste du joueur, le navigateur refuse tout son
  if (muted || navigator.userActivation?.hasBeenActive === false) return null
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return null
  context ??= new Context()
  if (context.state === 'suspended') context.resume()
  return context
}

// [hauteur, hauteur à la fin, durée, volume, départ, forme]
const SOUNDS = {
  icon: [[1590, 1480, 0.028, 0.09, 0, 'triangle'], [2110, 2110, 0.018, 0.035, 0, 'sine']],
  zone: [[620, 560, 0.05, 0.05, 0, 'sine'], [1055, 1030, 0.03, 0.03, 0.004, 'sine']],
  zoom: [[880, 940, 0.016, 0.028, 0, 'sine']],
  open: [[667, 667, 0.05, 0.08, 0, 'triangle'], [1055, 1055, 0.11, 0.07, 0.045, 'triangle']],
  close: [[882, 882, 0.045, 0.06, 0, 'triangle'], [581, 581, 0.09, 0.05, 0.04, 'triangle']],
  on: [[1055, 1055, 0.03, 0.07, 0, 'triangle'], [1590, 1590, 0.06, 0.06, 0.03, 'triangle']],
  off: [[1055, 1055, 0.03, 0.06, 0, 'triangle'], [753, 753, 0.06, 0.05, 0.03, 'triangle']],
  mark: [[516, 1033, 0.09, 0.1, 0, 'triangle'], [1590, 1590, 0.13, 0.05, 0.08, 'sine']],
}

const last = {}
export function playMap(name) {
  const now = performance.now()
  // Un quartier traversé très vite ne crépite pas
  if (now - (last[name] || 0) < 55) return
  const ctx = audio()
  if (!ctx) return
  last[name] = now
  for (const [from, to, length, volume, delay, type] of SOUNDS[name]) {
    const start = ctx.currentTime + delay
    const voice = ctx.createOscillator()
    const level = ctx.createGain()
    voice.type = type
    voice.frequency.setValueAtTime(from, start)
    voice.frequency.exponentialRampToValueAtTime(to, start + length)
    level.gain.setValueAtTime(0.0001, start)
    level.gain.exponentialRampToValueAtTime(volume, start + 0.003)
    level.gain.exponentialRampToValueAtTime(0.0001, start + length)
    voice.connect(level).connect(ctx.destination)
    voice.start(start)
    voice.stop(start + length + 0.02)
  }
}
