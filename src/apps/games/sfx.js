/* =========================================
   PETITS SONS DES JEUX (générés, aucun fichier audio)
   -----------------------------------------
   Le son se coupe/remet avec setMuted (mémorisé pour tous les jeux).
   ========================================= */

import { phoneStorage } from '../../system/phoneStorage'

const MUTE_KEY = 'afterphone.games.muted'
let audioCtx = null

export const isMuted = () => phoneStorage.getItem(MUTE_KEY) === '1'
export const setMuted = (muted) => phoneStorage.setItem(MUTE_KEY, muted ? '1' : '0')

function audio() {
  if (isMuted()) return null
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    audioCtx = new AudioCtx()
  }
  if (audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

/* Une note : fréquence de départ, glissando vers `to`, durée en secondes */
export function tone({ freq = 440, to, dur = 0.12, type = 'sine', vol = 0.12, delay = 0 }) {
  const ctx = audio()
  if (!ctx) return
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

/* Un bruit sourd (choc, chute) */
export function thud({ dur = 0.25, vol = 0.25, cutoff = 600 } = {}) {
  const ctx = audio()
  if (!ctx) return
  const t = ctx.currentTime
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  const gain = ctx.createGain()
  gain.gain.value = vol
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start(t)
}
