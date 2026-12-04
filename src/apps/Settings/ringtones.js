/* =========================================
   SONNERIES — jouées par le navigateur (Web Audio), sans fichier son
   ⚠️ Un site ne peut faire du son QUE pendant que la page est ouverte
   (et après un premier toucher de l'écran). Page fermée = silence.
   ========================================= */

// Chaque note : [fréquence en Hz, début en s, durée en s]
export const RINGTONES = [
  { id: 'aurore', name: 'Aurore', wave: 'sine', notes: [[659, 0, 0.18], [784, 0.2, 0.18], [988, 0.4, 0.3], [784, 0.8, 0.18], [988, 1, 0.4]] },
  { id: 'carillon', name: 'Carillon', wave: 'triangle', notes: [[1047, 0, 0.5], [784, 0.35, 0.5], [880, 0.7, 0.5], [523, 1.05, 0.7]] },
  { id: 'classique', name: 'Classique', wave: 'square', notes: [[880, 0, 0.06], [880, 0.1, 0.06], [880, 0.2, 0.06], [880, 0.3, 0.06], [880, 0.4, 0.06], [880, 0.5, 0.06], [880, 0.6, 0.06], [880, 0.7, 0.06]] },
  { id: 'nuage', name: 'Nuage', wave: 'sine', notes: [[523, 0, 0.6], [659, 0.3, 0.6], [784, 0.6, 0.8]] },
  { id: 'pulse', name: 'Pulse', wave: 'sawtooth', notes: [[392, 0, 0.12], [392, 0.18, 0.12], [587, 0.5, 0.12], [587, 0.68, 0.12], [523, 1, 0.3]] },
  { id: 'silence', name: 'Aucune (vibreur)', wave: 'sine', notes: [] },
]

let ctx = null

// Joue la sonnerie une fois. Renvoie une fonction pour l'arrêter.
export function playRingtone(id) {
  const tone = RINGTONES.find((r) => r.id === id) || RINGTONES[0]
  if (!tone.notes.length) {
    navigator.vibrate?.([200, 100, 200])
    return () => {}
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return () => {}
  ctx = ctx || new AudioCtx()
  ctx.resume?.()

  const master = ctx.createGain()
  master.gain.value = tone.wave === 'sine' ? 0.35 : 0.12
  master.connect(ctx.destination)
  const start = ctx.currentTime + 0.02

  tone.notes.forEach(([freq, at, duration]) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = tone.wave
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, start + at)
    gain.gain.linearRampToValueAtTime(1, start + at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, start + at + duration)
    osc.connect(gain).connect(master)
    osc.start(start + at)
    osc.stop(start + at + duration + 0.05)
  })

  return () => {
    try {
      master.disconnect()
    } catch {
      // déjà arrêtée
    }
  }
}
