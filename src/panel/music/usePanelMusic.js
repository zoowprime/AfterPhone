import { useCallback, useEffect, useRef, useState } from 'react'

/* =========================================
   MUSIQUE DU PANEL
   - Fichier : public/panel-music.mp3 (remplaçable).
     S'il manque, rien ne joue (le bouton son reste, grisé).
   - Les navigateurs bloquent la lecture automatique : la musique démarre
     au premier clic ou à la première touche dans le panel.
   - En boucle, petit fondu à l'entrée et à la sortie.
   - Coupée tant que le téléphone est ouvert ou que l'onglet est caché.
   - Son coupé et volume (0 à 100) retenus dans ce navigateur.
   ========================================= */

const SRC = '/panel-music.mp3'
const MUTED_KEY = 'afterstory.panel.music.muted'
const VOLUME_KEY = 'afterstory.panel.music.volume'
const DEFAULT_VOLUME = 35
const FADE_IN_MS = 1500
const FADE_OUT_MS = 350

function readMuted() {
  try {
    return localStorage.getItem(MUTED_KEY) === '1'
  } catch {
    return false
  }
}

function readVolume() {
  try {
    const saved = localStorage.getItem(VOLUME_KEY)
    if (saved === null) return DEFAULT_VOLUME
    const value = Number(saved)
    return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : DEFAULT_VOLUME
  } catch {
    return DEFAULT_VOLUME
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // stockage indisponible : le choix vaut pour cette visite
  }
}

export function usePanelMusic({ paused = false } = {}) {
  const audioRef = useRef(null)
  const fadeRef = useRef(null)
  const [available, setAvailable] = useState(false) // fichier prêt à jouer
  const [missing, setMissing] = useState(false) // fichier introuvable (vérifié)
  const [interacted, setInteracted] = useState(false)
  const [hidden, setHidden] = useState(() => document.visibilityState === 'hidden')
  const [muted, setMutedState] = useState(readMuted)
  const [volume, setVolumeState] = useState(readVolume)
  const volumeRef = useRef(volume)
  useEffect(() => {
    volumeRef.current = volume
  }, [volume])

  /* ---------- Chargement du fichier ---------- */
  useEffect(() => {
    const audio = new Audio()
    audio.loop = true
    audio.preload = 'auto'
    audio.volume = 0
    const onReady = () => {
      setAvailable(true)
      setMissing(false)
    }
    // Fichier absent (ou pas un son) : rien ne joue
    const onError = () => {
      setAvailable(false)
      setMissing(true)
    }
    // Fichier ajouté entre-temps : on réessaie quand on revient sur la page
    const onFocus = () => {
      if (audio.error) audio.load()
    }
    window.addEventListener('focus', onFocus)
    audio.addEventListener('loadedmetadata', onReady)
    audio.addEventListener('error', onError)
    audio.src = SRC
    audioRef.current = audio
    return () => {
      clearInterval(fadeRef.current)
      audio.removeEventListener('loadedmetadata', onReady)
      audio.removeEventListener('error', onError)
      window.removeEventListener('focus', onFocus)
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      audioRef.current = null
    }
  }, [])

  /* ---------- Premier geste du joueur (déblocage du son) ---------- */
  useEffect(() => {
    if (interacted) return undefined
    const unlock = () => setInteracted(true)
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('keydown', unlock, true)
    return () => {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
  }, [interacted])

  /* ---------- Onglet caché ---------- */
  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  /* ---------- Lecture / arrêt avec fondu ---------- */
  const audible = !muted && volume > 0
  const shouldPlay = available && interacted && audible && !paused && !hidden
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !available) return

    const fadeTo = (target, duration, onDone) => {
      clearInterval(fadeRef.current)
      const from = audio.volume
      const start = performance.now()
      fadeRef.current = setInterval(() => {
        const t = Math.min(1, (performance.now() - start) / duration)
        audio.volume = Math.max(0, Math.min(1, from + (target - from) * t))
        if (t >= 1) {
          clearInterval(fadeRef.current)
          onDone?.()
        }
      }, 30)
    }

    if (shouldPlay) {
      audio
        .play()
        .then(() => fadeTo(volumeRef.current / 100, FADE_IN_MS))
        .catch((error) => {
          // Lecture refusée par le navigateur : on réessaiera au prochain geste
          // (une lecture simplement interrompue par une pause n'est pas un refus)
          if (error?.name === 'NotAllowedError') setInteracted(false)
        })
    } else if (!audio.paused) {
      fadeTo(0, FADE_OUT_MS, () => audio.pause())
    }
  }, [shouldPlay, available])

  // Volume changé pendant la lecture : appliqué tout de suite
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || audio.paused || !shouldPlay) return
    clearInterval(fadeRef.current)
    audio.volume = volume / 100
  }, [volume, shouldPlay])

  const setMuted = useCallback((next) => {
    setMutedState(next)
    save(MUTED_KEY, next ? '1' : '0')
  }, [])

  const setVolume = useCallback((next) => {
    const value = Math.min(100, Math.max(0, Math.round(Number(next) || 0)))
    setVolumeState(value)
    save(VOLUME_KEY, value)
    // Remonter le volume enlève le « son coupé »
    if (value > 0) {
      setMutedState(false)
      save(MUTED_KEY, '0')
    }
  }, [])

  return { available, missing, muted, setMuted, volume, setVolume, audible }
}
