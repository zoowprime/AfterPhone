import { useCallback, useEffect, useRef, useState } from 'react'

/* =========================================
   MUSIQUE DU PANEL
   - Fichier : public/panel-music.mp3 (remplaçable, pas dans git).
     S'il manque, rien ne se passe (le bouton son est caché).
   - Les navigateurs bloquent la lecture automatique : la musique démarre
     au premier clic ou à la première touche dans le panel.
   - En boucle, volume modéré, petit fondu à l'entrée et à la sortie.
   - Coupée tant que le téléphone est ouvert ou que l'onglet est caché.
   - Le choix « son coupé » est retenu dans ce navigateur.
   ========================================= */

const SRC = '/panel-music.mp3'
const STORAGE_KEY = 'afterstory.panel.music.muted'
const VOLUME = 0.35
const FADE_IN_MS = 1500
const FADE_OUT_MS = 350

function readMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function usePanelMusic({ paused = false } = {}) {
  const audioRef = useRef(null)
  const fadeRef = useRef(null)
  const [available, setAvailable] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const [hidden, setHidden] = useState(() => document.visibilityState === 'hidden')
  const [muted, setMuted] = useState(readMuted)

  /* ---------- Chargement du fichier ---------- */
  useEffect(() => {
    const audio = new Audio()
    audio.loop = true
    audio.preload = 'auto'
    audio.volume = 0
    const onReady = () => setAvailable(true)
    // Fichier absent (ou pas un son) : la fonction reste inactive
    const onError = () => setAvailable(false)
    audio.addEventListener('loadedmetadata', onReady)
    audio.addEventListener('error', onError)
    audio.src = SRC
    audioRef.current = audio
    return () => {
      clearInterval(fadeRef.current)
      audio.removeEventListener('loadedmetadata', onReady)
      audio.removeEventListener('error', onError)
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
  const shouldPlay = available && interacted && !muted && !paused && !hidden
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
        .then(() => fadeTo(VOLUME, FADE_IN_MS))
        .catch((error) => {
          // Lecture refusée par le navigateur : on réessaiera au prochain geste
          // (une lecture simplement interrompue par une pause n'est pas un refus)
          if (error?.name === 'NotAllowedError') setInteracted(false)
        })
    } else if (!audio.paused) {
      fadeTo(0, FADE_OUT_MS, () => audio.pause())
    }
  }, [shouldPlay, available])

  const toggleMuted = useCallback(() => {
    setMuted((current) => {
      const next = !current
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
      } catch {
        // stockage indisponible : le choix vaut pour cette visite
      }
      return next
    })
  }, [])

  return { available, muted, toggleMuted }
}
