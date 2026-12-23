/* =========================================
   AFTER STORE — COUCHE DE DONNÉES
   -----------------------------------------
   Retient quelles apps le joueur a installées (phoneStorage : ce
   navigateur et le serveur, voir src/system/phoneStorage.js).
   ========================================= */

import { CATALOG } from './storeCatalog'
import { phoneStorage } from '../../system/phoneStorage'

const KEY = 'afterphone.store.installed'
// Prévient l'écran d'accueil (App.jsx) qu'une app a été (dés)installée
const EVENT = 'afterphone:store'

const read = () => {
  try {
    const list = JSON.parse(phoneStorage.getItem(KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

const write = (list) => {
  try {
    phoneStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    console.warn('After Phone : stockage local plein')
  }
  window.dispatchEvent(new Event(EVENT))
}

// Ids des apps installées par le joueur, dans l'ordre d'installation
export function getInstalledApps() {
  const known = new Set(CATALOG.filter((a) => !a.preinstalled).map((a) => a.id))
  return read().filter((id) => known.has(id))
}

export function isInstalled(id) {
  const app = CATALOG.find((a) => a.id === id)
  return Boolean(app?.preinstalled) || getInstalledApps().includes(id)
}

export function installApp(id) {
  const list = getInstalledApps()
  if (!list.includes(id)) write([...list, id])
}

export function uninstallApp(id) {
  write(getInstalledApps().filter((x) => x !== id))
}

export function onStoreChange(callback) {
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}
