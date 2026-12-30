/* =========================================
   LES APPS DE L'ÉCRAN D'ACCUEIL (AfterPhone et AfterPad)
   Celles de l'After Store sont dans apps/AfterStore/storeCatalog.js.
   ========================================= */

import { appById } from '../apps/AfterStore/storeCatalog'
import afterStoreIcon from '../apps/afterstore.png'
import buckmeAppIcon from '../apps/buckme.png'
import telephoneIcon from '../apps/telephone.png'
import messageIcon from '../apps/message.png'
import galerieIcon from '../apps/galerie.png'
import mailIcon from '../apps/mail.png'
import reglagesIcon from '../apps/reglages.png'
import snapmaticIcon from '../apps/snapmatic.png'

// Apps de base (non supprimables) : nom + icône, pour l'accueil et les notifications
const BASE_APPS = {
  phone: { name: 'Téléphone', icon: telephoneIcon },
  messages: { name: 'Messages', icon: messageIcon },
  buckme: { name: 'Buckme', icon: buckmeAppIcon },
  photos: { name: 'Photos', icon: galerieIcon, disabled: true },
  sante: { name: 'Santé', icon: appById('sante').icon },
  mail: { name: 'Mail', icon: mailIcon, disabled: true },
  snapmatic: { name: 'Snapmatic', icon: snapmaticIcon },
  settings: { name: 'Réglages', icon: reglagesIcon },
  afterstore: { name: 'After Store', icon: afterStoreIcon },
}
export const HOME_ORDER = ['phone', 'messages', 'buckme', 'photos', 'sante', 'mail', 'snapmatic', 'settings', 'afterstore']
export const DOCK = ['phone', 'messages', 'buckme', 'settings']

// Apps qui demandent Face ID avant de s'ouvrir
export const PROTECTED_APPS = new Set(['buckme', 'buckmepro', 'darkchat'])

export const appInfo = (id) => BASE_APPS[id] || appById(id) || null
