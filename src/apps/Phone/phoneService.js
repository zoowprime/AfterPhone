/* =========================================
   TÉLÉPHONE — COUCHE DE DONNÉES
   -----------------------------------------
   Tout ce que l'app Téléphone lit ou écrit passe par ce fichier.
   Aujourd'hui : stockage local du navigateur (localStorage).
   Plus tard : il suffira de remplacer le contenu de ces fonctions par
   des appels au serveur (AfterBot), sans toucher aux écrans.

   Le numéro du joueur vient du serveur AfterBot (commande /telephone).

   ⚠️ SIMULÉ pour l'instant (pas de serveur) :
   - les appels ne joignent personne (l'appel « décroche » tout seul) ;
   - AirDrop dépose la fiche dans une boîte aux lettres locale :
     seul ce navigateur peut la relever.
   ========================================= */

import { notify } from '../../system/systemService'
import { getProfile } from '../../system/api'

const KEYS = {
  myCard: 'afterphone.phone.myCard',
  contacts: 'afterphone.phone.contacts',
  recents: 'afterphone.phone.recents',
  voicemails: 'afterphone.phone.voicemails',
  airdrop: 'afterphone.phone.airdropMailbox',
}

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

// Affichage pendant la saisie au clavier :
// 4 chiffres => « 555-1234 » (préfixe implicite), 5 à 7 => « 555-12… »
export function formatTyping(digits) {
  if (digits.length === 4) return `555-${digits}`
  if (digits.length <= 3) return digits
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}`
}

function randomNumber() {
  return `555-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`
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
      phone: profile?.phone || card?.phone || randomNumber(),
    }
    write(KEYS.myCard, card)
  }
  return card
}

export function saveMyCard(changes) {
  // Le numéro ne se modifie pas depuis le téléphone
  const card = { ...getMyCard(), ...changes, phone: getMyCard().phone }
  write(KEYS.myCard, card)
  return card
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
  const normalized = normalizeNumber(number)
  if (!normalized) return null
  return getContacts().find((c) => c.phone === normalized) || null
}

export function contactName(contact) {
  if (!contact) return ''
  const name = `${contact.firstName || ''} ${contact.lastName || ''}`.trim()
  return name || contact.company || contact.phone || 'Sans nom'
}

/* ---------- Appels récents ---------- */

export function getRecents() {
  return read(KEYS.recents, [])
}

// direction : 'out' (sortant), 'in' (entrant), 'missed' (manqué)
export function addRecent({ number, direction, duration = 0 }) {
  const entry = { id: newId(), number, direction, duration, at: Date.now() }
  write(KEYS.recents, [entry, ...getRecents()].slice(0, 100))
  return entry
}

export function clearRecents() {
  write(KEYS.recents, [])
}

/* ---------- Messagerie vocale ---------- */

// SIMULÉ : vide tant qu'il n'y a pas de serveur pour déposer des messages
export function getVoicemails() {
  return read(KEYS.voicemails, [])
}

/* ---------- Appels ---------- */

// SIMULÉ : renvoie une « session d'appel ». Avec le serveur, on enverra
// l'appel au joueur qui possède ce numéro et on attendra qu'il décroche.
export function startCall(_number, { onAnswered }) {
  const timer = setTimeout(() => onAnswered?.(), 2500)
  return {
    hangUp: () => clearTimeout(timer),
  }
}

/* ---------- AirDrop ---------- */

// Envoie une fiche contact au joueur 555-XXXX.
// SIMULÉ : la fiche est déposée dans une boîte aux lettres locale.
export function airdropSend(toNumber, card) {
  const to = normalizeNumber(toNumber)
  if (!to) throw new Error('Numéro invalide')
  const mailbox = read(KEYS.airdrop, {})
  const item = {
    id: newId(),
    from: getMyCard().phone,
    fromName: contactName(getMyCard()),
    card: {
      firstName: card.firstName || '',
      lastName: card.lastName || '',
      company: card.company || '',
      address: card.address || '',
      email: card.email || '',
      phone: card.phone,
      photo: card.photo || null,
    },
    at: Date.now(),
  }
  mailbox[to] = [...(mailbox[to] || []), item]
  write(KEYS.airdrop, mailbox)
  return item
}

// Fiches reçues par mon numéro, en attente d'acceptation
export function airdropInbox() {
  return read(KEYS.airdrop, {})[getMyCard().phone] || []
}

export function airdropDismiss(id) {
  const mailbox = read(KEYS.airdrop, {})
  const mine = getMyCard().phone
  mailbox[mine] = (mailbox[mine] || []).filter((item) => item.id !== id)
  write(KEYS.airdrop, mailbox)
}

// TEST UNIQUEMENT : fait comme si un autre joueur m'envoyait sa fiche
export function airdropSimulateIncoming() {
  const names = [
    ['Jade', 'Moreau'], ['Lucas', 'Bernard'], ['Inès', 'Garcia'], ['Noah', 'Petit'],
  ]
  const [firstName, lastName] = names[Math.floor(Math.random() * names.length)]
  const from = randomNumber()
  const mailbox = read(KEYS.airdrop, {})
  const mine = getMyCard().phone
  mailbox[mine] = [
    ...(mailbox[mine] || []),
    {
      id: newId(),
      from,
      fromName: `${firstName} ${lastName}`,
      card: { firstName, lastName, company: '', email: '', phone: from, photo: null },
      at: Date.now(),
    },
  ]
  write(KEYS.airdrop, mailbox)
  notify({ app: 'phone', title: 'AirDrop', body: `${firstName} ${lastName} vous partage sa fiche contact.` })
}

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
