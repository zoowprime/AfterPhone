/* =========================================
   TÉLÉPHONE — COUCHE DE DONNÉES
   -----------------------------------------
   Tout ce que l'app Téléphone lit ou écrit passe par ce fichier.
   - Ma fiche et mes contacts : gardés par phoneStorage (navigateur + serveur).
   - Le numéro du joueur vient du serveur AfterBot (commande /telephone).
   - Appels récents et AirDrop : sur le serveur, entre vrais joueurs.
   - Les appels eux-mêmes : voir callService.js (voix en direct, WebRTC).
   ========================================= */

import { notify } from '../../system/systemService'
import { apiFetch, getProfile } from '../../system/api'
import { onLive } from '../../system/live'
import { phoneStorage } from '../../system/phoneStorage'

const KEYS = {
  myCard: 'afterphone.phone.myCard',
  contacts: 'afterphone.phone.contacts',
}

// Données du serveur gardées en mémoire ; EVENT prévient les écrans
const EVENT = 'afterphone:phone'
let recents = []
let airdrops = []
const changed = () => window.dispatchEvent(new Event(EVENT))

export function subscribe(callback) {
  window.addEventListener(EVENT, callback)
  return () => window.removeEventListener(EVENT, callback)
}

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
    // Stockage plein (photos trop lourdes) : on ignore plutôt que de planter
    console.warn('After Phone : stockage local plein')
  }
}

const newId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/* ---------- Numéros 555-XXXX ---------- */

// Garde uniquement les chiffres. 4 chiffres => le préfixe 555 est implicite.
export function normalizeNumber(input) {
  const digits = String(input || '').replace(/\D/g, '')
  if (digits.length === 4) return `555-${digits}`
  if (digits.length === 7 && digits.startsWith('555')) {
    return `555-${digits.slice(3)}`
  }
  return null
}

/* ---------- Numéros de service (911, 912…) ----------
   Police et médecins : le premier qui décroche a l'appel, toute l'équipe lit les messages.
   { id, number, label, text, name, available } ; la liste vient d'AfterBot src/phone/services.js. */
let services = []
export const getServices = () => services
export async function loadServices() {
  services = (await apiFetch('/services')).services
  changed()
}
const serviceNumber = (input) => {
  const digits = String(input || '').replace(/\D/g, '')
  return services.some((s) => s.number === digits) ? digits : null
}
// Numéro qu'on peut appeler ou à qui on peut écrire : un service, sinon 555-XXXX
export const reachable = (input) => serviceNumber(input) || normalizeNumber(input)
// Le service se présente comme un contact (nom sur l'écran d'appel, dans Récents, dans Messages)
export function serviceContact(number) {
  const s = services.find((x) => x.number === number)
  return s ? { firstName: '', lastName: '', company: s.name, phone: s.number, service: s.id } : null
}

// Affichage pendant la saisie au clavier :
// 4 chiffres => « 555-1234 » (préfixe implicite), 5 à 7 => « 555-12… »
export function formatTyping(digits) {
  if (digits.length === 4) return `555-${digits}`
  if (digits.length <= 3) return digits
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}`
}

/* ---------- Ma fiche ---------- */

export function getMyCard() {
  let card = read(KEYS.myCard, null)
  // Le numéro et le nom viennent du serveur (commande /telephone sur Discord)
  const profile = getProfile()
  if (!card || (profile && card.phone !== profile.phone)) {
    card = {
      firstName: profile?.firstName || '',
      lastName: profile?.lastName || '',
      email: '',
      photo: null,
      ...(card && card.phone === profile?.phone ? card : {}),
      phone: profile?.phone || card?.phone || '',
    }
    write(KEYS.myCard, card)
  }
  return card
}

export function saveMyCard(changes) {
  // Le numéro ne se modifie pas depuis le téléphone
  const before = getMyCard()
  const card = { ...before, ...changes, phone: before.phone }
  // Nouvelle photo : les autres joueurs doivent la voir aussi
  if ((card.photo || null) !== (before.photo || null)) card.photoToSend = true
  write(KEYS.myCard, card)
  if (card.photoToSend) syncPicture().catch(() => {})
  return card
}

/* ---------- Mon image de profil (serveur) ----------
   Le serveur garde la photo de Ma fiche ou le Memoji (le dernier choisi) et la
   montre aux autres joueurs : notifications, Messages, appels. Ici on garde les
   deux côtés d'accord, aussi quand le Memoji est créé depuis le panel. */
export async function syncPicture() {
  const card = getMyCard()
  let server = await apiFetch('/picture')
  // Photo changée ici, ou déjà présente avant que le serveur les garde
  if (card.photoToSend || (!server.version && card.photo && !card.pictureVersion)) {
    server = await apiFetch('/picture', { method: 'POST', body: { photo: card.photo || null } })
  } else if (server.version === (card.pictureVersion || 0)) return
  write(KEYS.myCard, { ...getMyCard(), photo: server.image, pictureVersion: server.version, photoToSend: false })
  changed()
}

// Réglages de mon Memoji (null si je n'en ai pas) et enregistrement
export const loadMemoji = () => apiFetch('/memoji')
export async function saveMemoji(memoji) {
  await apiFetch('/memoji', { method: 'POST', body: memoji })
  await syncPicture()
}
export async function deleteMemoji() {
  await apiFetch('/memoji', { method: 'DELETE' })
  await syncPicture()
}

/* ---------- Contacts ---------- */

export function getContacts() {
  return read(KEYS.contacts, [])
}

export function saveContact(contact) {
  const contacts = getContacts()
  const clean = {
    firstName: '',
    lastName: '',
    company: '',
    address: '',
    email: '',
    notes: '',
    photo: null,
    favorite: false,
    ...contact,
    phone: normalizeNumber(contact.phone) || contact.phone || '',
  }
  if (clean.id) {
    write(KEYS.contacts, contacts.map((c) => (c.id === clean.id ? clean : c)))
  } else {
    clean.id = newId()
    clean.createdAt = Date.now()
    write(KEYS.contacts, [...contacts, clean])
  }
  return clean
}

export function deleteContact(id) {
  write(KEYS.contacts, getContacts().filter((c) => c.id !== id))
}

export function findContactByNumber(number) {
  const service = serviceContact(number)
  if (service) return service
  const normalized = normalizeNumber(number)
  if (!normalized) return null
  return getContacts().find((c) => c.phone === normalized) || null
}

export function contactName(contact) {
  if (!contact) return ''
  const name = `${contact.firstName || ''} ${contact.lastName || ''}`.trim()
  return name || contact.company || contact.phone || 'Sans nom'
}

/* ---------- Appels récents (serveur) ---------- */

export const getRecents = () => recents

export async function loadRecents() {
  recents = (await apiFetch('/calls/recents')).recents
  changed()
}

export async function clearRecents() {
  recents = []
  changed()
  await apiFetch('/calls/recents', { method: 'DELETE' })
}

/* ---------- Messagerie vocale ---------- */

// Pas de messagerie vocale dans After Story : la liste reste vide
export function getVoicemails() {
  return []
}

/* ---------- AirDrop (serveur) ---------- */

// Envoie une fiche contact au joueur 555-XXXX
export async function airdropSend(toNumber, card) {
  const to = normalizeNumber(toNumber)
  if (!to) throw new Error('Numéro invalide')
  if (to === getMyCard().phone) throw new Error('C’est votre propre numéro')
  await apiFetch('/airdrop', {
    method: 'POST',
    body: {
      to,
      card: {
        firstName: card.firstName || '',
        lastName: card.lastName || '',
        company: card.company || '',
        address: card.address || '',
        email: card.email || '',
        phone: card.phone,
        photo: card.photo || null,
      },
    },
  })
}

// Fiches reçues, en attente d'acceptation
export const airdropInbox = () => airdrops

export async function loadAirdrops() {
  airdrops = (await apiFetch('/airdrop')).inbox
  changed()
}

export async function airdropDismiss(id) {
  airdrops = airdrops.filter((item) => item.id !== id)
  changed()
  airdrops = (await apiFetch(`/airdrop/${id}`, { method: 'DELETE' })).inbox
  changed()
}

/* ---------- Évènements en direct ---------- */

onLive('reset', () => {
  syncPicture().catch(() => {})
  loadRecents().catch(() => {})
  loadAirdrops().catch(() => {})
})
onLive('picture', () => syncPicture().catch(() => {}))
onLive('recents', () => loadRecents().catch(() => {}))
onLive('airdrop', (data) => {
  loadAirdrops().catch(() => {})
  notify({ app: 'phone', title: 'AirDrop', body: `${data.fromName} vous partage une fiche contact.`, avatar: data.avatar })
})

/* ---------- Photos ---------- */

// Réduit la photo choisie (galerie, appareil photo ou PC) en carré 320 px,
// pour qu'elle reste légère dans le stockage.
export function imageFileToAvatar(file, size = 320) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        const side = Math.min(img.width, img.height)
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        canvas
          .getContext('2d')
          .drawImage(
            img,
            (img.width - side) / 2,
            (img.height - side) / 2,
            side,
            side,
            0,
            0,
            size,
            size,
          )
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}
