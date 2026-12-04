/* =========================================
   MESSAGES — COUCHE DE DONNÉES
   -----------------------------------------
   Tout ce que l'app Messages lit ou écrit passe par ce fichier.
   Aujourd'hui : stockage local du navigateur (localStorage).
   Plus tard : il suffira de remplacer le contenu de ces fonctions par
   des appels au serveur (AfterBot), sans toucher aux écrans.

   Les contacts et le numéro du joueur viennent de l'app Téléphone
   (phoneService.js) : rien n'est dupliqué ici.

   ⚠️ SIMULÉ pour l'instant (pas de serveur) :
   - les messages ne partent vers personne : ils restent dans ce navigateur ;
   - « Distribué » (✓✓) s'affiche tout seul après une seconde ;
   - les réponses n'arrivent que via le bouton de test « Simuler une réponse ».
   ========================================= */

import { contactName, findContactByNumber, getMyCard, normalizeNumber } from '../Phone/phoneService'
import { notify } from '../../system/systemService'

const KEY = 'afterphone.messages.conversations'

const read = () => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

const write = (conversations) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(conversations))
  } catch {
    console.warn('After Phone : stockage local plein')
  }
}

const newId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

const update = (id, change) => {
  let result = null
  write(
    read().map((c) => {
      if (c.id !== id) return c
      result = { ...c, ...change(c) }
      return result
    }),
  )
  return result
}

export const myNumber = () => getMyCard().phone

/* ---------- Conversations ----------
   Forme d'une conversation :
   { id, type: 'direct' | 'group', number (direct), name (groupe),
     members: ['555-1234', …] (groupe, sans moi), messages: [...],
     unread, createdAt, updatedAt }
   Forme d'un message :
   { id, from: '555-XXXX' | 'system', text, at, status: 'sent' | 'delivered' } */

// Les plus récentes en premier
export function getConversations() {
  return read().sort((a, b) => b.updatedAt - a.updatedAt)
}

export function getConversation(id) {
  return read().find((c) => c.id === id) || null
}

// Ouvre (ou crée) la discussion avec un numéro. 4 chiffres => 555-XXXX.
export function openDirect(input) {
  const number = normalizeNumber(input)
  if (!number) throw new Error('Numéro invalide')
  if (number === myNumber()) throw new Error('Vous ne pouvez pas vous écrire à vous-même')
  const existing = read().find((c) => c.type === 'direct' && c.number === number)
  if (existing) return existing
  const now = Date.now()
  const conv = { id: newId(), type: 'direct', number, messages: [], unread: 0, createdAt: now, updatedAt: now }
  write([...read(), conv])
  return conv
}

const systemMessage = (text) => ({ id: newId(), from: 'system', text, at: Date.now() })

export function createGroup(name, memberNumbers) {
  const mine = myNumber()
  const members = [...new Set(memberNumbers.map(normalizeNumber).filter((n) => n && n !== mine))]
  if (!members.length) throw new Error('Ajoutez au moins un participant')
  const now = Date.now()
  const conv = {
    id: newId(),
    type: 'group',
    name: name.trim() || 'Nouveau groupe',
    members,
    messages: [systemMessage('Vous avez créé ce groupe')],
    unread: 0,
    createdAt: now,
    updatedAt: now,
  }
  write([...read(), conv])
  return conv
}

export function renameGroup(id, name) {
  const clean = name.trim()
  if (!clean) return getConversation(id)
  return update(id, (c) => ({
    name: clean,
    messages: [...c.messages, systemMessage(`Vous avez renommé le groupe « ${clean} »`)],
  }))
}

export function addMembers(id, numbers) {
  return update(id, (c) => {
    const added = numbers
      .map(normalizeNumber)
      .filter((n) => n && n !== myNumber() && !c.members.includes(n))
    if (!added.length) return {}
    return {
      members: [...c.members, ...added],
      messages: [...c.messages, ...added.map((n) => ({ ...systemMessage(`Vous avez ajouté ${n}`), number: n }))],
    }
  })
}

export function removeMember(id, number) {
  return update(id, (c) => ({
    members: c.members.filter((n) => n !== number),
    messages: [...c.messages, { ...systemMessage(`Vous avez retiré ${number}`), number }],
  }))
}

export function deleteConversation(id) {
  write(read().filter((c) => c.id !== id))
}

export function markRead(id) {
  const conv = getConversation(id)
  if (conv?.unread) update(id, () => ({ unread: 0 }))
}

/* ---------- Envoi / réception ---------- */

// SIMULÉ : avec le serveur, on enverra le message aux joueurs concernés
// et on passera « Distribué » quand leur téléphone l'aura reçu.
export function sendMessage(id, text, onDelivered) {
  const clean = text.trim()
  if (!clean) return null
  const message = { id: newId(), from: myNumber(), text: clean, at: Date.now(), status: 'sent' }
  update(id, (c) => ({ messages: [...c.messages, message], updatedAt: message.at }))
  setTimeout(() => {
    update(id, (c) => ({
      messages: c.messages.map((m) => (m.id === message.id ? { ...m, status: 'delivered' } : m)),
    }))
    onDelivered?.()
  }, 1000)
  return message
}

const FAKE_REPLIES = [
  'Ça marche 👍',
  'Je suis en route',
  'T’es où ?',
  'Ok, on se voit plus tard',
  'Haha 😂',
  'Tu peux m’appeler ?',
  'Bien reçu',
  'Je te redis ça',
]

// TEST UNIQUEMENT : fait comme si l'autre (ou un membre du groupe) répondait
export function simulateIncoming(id) {
  const conv = getConversation(id)
  if (!conv) return null
  const from =
    conv.type === 'group'
      ? conv.members[Math.floor(Math.random() * conv.members.length)]
      : conv.number
  if (!from) return null
  const message = {
    id: newId(),
    from,
    text: FAKE_REPLIES[Math.floor(Math.random() * FAKE_REPLIES.length)],
    at: Date.now(),
  }
  const sender = findContactByNumber(from)
  const senderName = sender ? contactName(sender) : from
  notify({
    app: 'messages',
    title: conv.type === 'group' ? conv.name : senderName,
    body: conv.type === 'group' ? `${senderName} : ${message.text}` : message.text,
  })
  return update(id, (c) => ({
    messages: [...c.messages, message],
    updatedAt: message.at,
    unread: (c.unread || 0) + 1,
  }))
}
