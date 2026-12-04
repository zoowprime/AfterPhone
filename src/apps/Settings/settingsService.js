/* =========================================
   RÉGLAGES — COUCHE DE DONNÉES
   -----------------------------------------
   Tous les choix du joueur (fonds d'écran, sonnerie, avatar) sont
   gardés dans ce navigateur (localStorage). Plus tard, on pourra
   les envoyer au serveur en ne changeant que ce fichier.
   ========================================= */

const KEYS = {
  wallpaper: 'afterphone.settings.wallpaper',
  ringtone: 'afterphone.settings.ringtone',
  avatar: 'afterphone.settings.avatar',
}

// Prévient l'écran du téléphone (App.jsx) qu'un réglage a changé
const EVENT = 'afterphone:settings'

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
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

/* ---------- Sonnerie ---------- */

export function getRingtone() {
  return read(KEYS.ringtone, 'aurore')
}

export function setRingtone(id) {
  write(KEYS.ringtone, id)
}

/* ---------- Avatar ---------- */

export function getAvatarConfig() {
  return read(KEYS.avatar, null)
}

export function saveAvatarConfig(config) {
  write(KEYS.avatar, config)
}
