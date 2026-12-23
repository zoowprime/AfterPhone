/* =========================================
   RÉGLAGES — COUCHE DE DONNÉES
   -----------------------------------------
   Tous les choix du joueur (fonds d'écran, sonnerie, avatar) sont
   gardés par phoneStorage : ce navigateur et le serveur
   (src/system/phoneStorage.js).
   ========================================= */

import { phoneStorage } from '../../system/phoneStorage'

const KEYS = {
  wallpaper: 'afterphone.settings.wallpaper',
  ringtone: 'afterphone.settings.ringtone',
  avatar: 'afterphone.settings.avatar',
}

// Prévient l'écran du téléphone (App.jsx) qu'un réglage a changé
const EVENT = 'afterphone:settings'

const read = (key, fallback) => {
  try {
    const raw = phoneStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const write = (key, value) => {
  try {
    phoneStorage.setItem(key, JSON.stringify(value))
  } catch {
    console.warn('After Phone : stockage local plein')
  }
  window.dispatchEvent(new Event(EVENT))
}

// Appelle callback à chaque changement (aussi depuis un autre onglet)
export function onSettingsChange(callback) {
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

/* ---------- Fonds d'écran ---------- */

// { lock: id, home: id } — id d'un fond de wallpapers.js
export function getWallpaperChoice() {
  return { lock: 'after-story', home: 'after-story', ...read(KEYS.wallpaper, {}) }
}

// where : 'lock' | 'home' | 'both'
export function setWallpaper(where, id) {
  const current = getWallpaperChoice()
  const next =
    where === 'both' ? { lock: id, home: id } : { ...current, [where]: id }
  write(KEYS.wallpaper, next)
  return next
}

/* ---------- Fond d'écran perso (photo du joueur) ----------
   Une seule photo, déjà recadrée au format de l'écran (JPEG en data URL).
   Gardée en mémoire pour ne pas relire le stockage à chaque affichage. */

const CUSTOM_KEY = 'afterphone.settings.customWallpaper'
let customCache

export function getCustomWallpaper() {
  if (customCache === undefined) {
    try {
      customCache = phoneStorage.getItem(CUSTOM_KEY) || null
    } catch {
      customCache = null
    }
  }
  return customCache
}

// Renvoie false si le stockage du navigateur est plein
export function setCustomWallpaper(dataUrl) {
  try {
    if (dataUrl) phoneStorage.setItem(CUSTOM_KEY, dataUrl)
    else phoneStorage.removeItem(CUSTOM_KEY)
  } catch {
    return false
  }
  customCache = dataUrl || null
  window.dispatchEvent(new Event(EVENT))
  return true
}

// Changé depuis un autre onglet : on relira le stockage
window.addEventListener('storage', (e) => {
  if (e.key === CUSTOM_KEY || e.key === null) customCache = undefined
})

/* ---------- Sonnerie ---------- */

export function getRingtone() {
  return read(KEYS.ringtone, 'aurore')
}

export function setRingtone(id) {
  write(KEYS.ringtone, id)
}

/* ---------- Ancien avatar dessiné (remplacé par le Memoji, voir src/memoji/) ---------- */

export function getAvatarConfig() {
  return read(KEYS.avatar, null)
}
