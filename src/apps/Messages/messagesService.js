/* =========================================
   MESSAGES — COUCHE DE DONNÉES
   -----------------------------------------
   Les discussions sont sur le serveur AfterBot (/api/messages) : elles
   partent vraiment vers les autres joueurs, à deux ou en groupe.
   Ce fichier garde une copie en mémoire pour l'affichage, mise à jour
   en direct (system/live.js) quand un message arrive.

   Les contacts et le numéro du joueur viennent de l'app Téléphone
   (phoneService.js) : rien n'est dupliqué ici.
   ========================================= */

import { contactName, findContactByNumber, getMyCard, normalizeNumber, reachable } from '../Phone/phoneService'
import { notify } from '../../system/systemService'
import { apiFetch } from '../../system/api'
import { onLive } from '../../system/live'

const EVENT = 'afterphone:messages'

let conversations = [] // telles que renvoyées par le serveur
let loaded = false

export const myNumber = () => getMyCard().phone

const changed = () => window.dispatchEvent(new Event(EVENT))

// Appelle callback à chaque changement
export function subscribe(callback) {
  window.addEventListener(EVENT, callback)
  return () => window.removeEventListener(EVENT, callback)
}

export const isLoaded = () => loaded

// Discussion à ouvrir dès que l'app Messages s'affiche (bouton « message » d'un contact)
let pendingNumber = null
export const openChatWith = (number) => {
  pendingNumber = number
}
export function takePendingNumber() {
  const number = pendingNumber
  pendingNumber = null
  return number
}

// Point GPS choisi sur la carte du panel : l'app Messages demande à qui l'envoyer.
// Il attend ici que le téléphone soit ouvert et déverrouillé (App.jsx écoute onShareSpot).
const SHARE_EVENT = 'afterphone:share-spot'
let pendingSpot = null
export function askShareSpot(spot) {
  pendingSpot = spot
  window.dispatchEvent(new Event(SHARE_EVENT))
}
export const hasPendingSpot = () => Boolean(pendingSpot)
export function takePendingSpot() {
  const spot = pendingSpot
  pendingSpot = null
  return spot
}
export function onShareSpot(callback) {
  window.addEventListener(SHARE_EVENT, callback)
  return () => window.removeEventListener(SHARE_EVENT, callback)
}

function store(conv) {
  if (!conv) return null
  conversations = [conv, ...conversations.filter((c) => c.id !== conv.id)]
  changed()
  return conv
}

const drop = (id) => {
  conversations = conversations.filter((c) => c.id !== id)
  changed()
}

/* ---------- Chargement depuis le serveur ---------- */

export async function loadConversations() {
  const r = await apiFetch('/messages')
  conversations = r.conversations
  loaded = true
  changed()
}

async function reloadOne(id) {
  try {
    store((await apiFetch(`/messages/${id}`)).conversation)
  } catch {
    drop(id) // retiré du groupe, ou discussion supprimée
  }
}

const nameOf = (number) => {
  const contact = findContactByNumber(number)
  return contact ? contactName(contact) : number
}

// Évènements en direct
onLive('reset', () => loadConversations().catch(() => {}))
onLive('messages', (data) => {
  reloadOne(data.chatId)
  if (!data.kind || data.from === myNumber()) return
  const sender = nameOf(data.from)
  if (data.kind === 'message') {
    notify({
      app: 'messages',
      title: data.group || sender,
      body: data.group ? `${sender} : ${data.text}` : data.text,
      avatar: data.avatar,
      from: data.from,
    })
  } else if (data.kind === 'group_added') {
    notify({ app: 'messages', title: data.group, body: `${sender} vous a ajouté au groupe`, avatar: data.avatar, from: data.from })
  }
})

/* ---------- Lecture (forme utilisée par les écrans) ----------
   Service (police, médecins) : type 'service', side 'citizen' (j'écris au service, number = 911) ou
     'team' (j'en fais partie, number = la personne qui écrit), service: { id, number, name }
   Conversation : { id, type: 'direct' | 'group', number (direct), name (groupe),
     members: ['555-1234', …] (groupe, sans moi), messages, unread, createdAt, updatedAt }
   Message : { id, from: '555-XXXX' | 'system', text, at, status: 'sent' | 'delivered' | 'read',
     spot: { x, y, name } (point GPS sur la carte de Leonida) } */

// Texte d'un message système, vu par moi (« Vous avez… » / « Léa a… »)
function systemText(event) {
  const me = myNumber()
  const actor = event.actor === me ? 'Vous' : nameOf(event.actor)
  const target = event.target === me ? 'vous' : nameOf(event.target)
  const you = event.actor === me
  switch (event.action) {
    case 'create':
      return you ? 'Vous avez créé ce groupe' : `${actor} a créé ce groupe`
    case 'rename':
      return `${actor} ${you ? 'avez' : 'a'} renommé le groupe « ${event.name} »`
    case 'add':
      return event.target === me ? `${actor} vous a ajouté` : `${actor} ${you ? 'avez' : 'a'} ajouté ${target}`
    case 'remove':
      return event.target === me ? `${actor} vous a retiré` : `${actor} ${you ? 'avez' : 'a'} retiré ${target}`
    case 'leave':
      return `${actor} ${you ? 'avez' : 'a'} quitté le groupe`
    case 'missed_call':
      return you ? 'Votre appel n’a pas eu de réponse' : `Appel manqué de ${actor}`
    default:
      return ''
  }
}

const present = (conv) => ({
  ...conv,
  messages: conv.messages.map((m) => (m.from === 'system' ? { ...m, text: systemText(m.event || {}) } : m)),
})

// Les plus récentes en premier
export function getConversations() {
  return [...conversations].sort((a, b) => b.updatedAt - a.updatedAt).map(present)
}

export function getConversation(id) {
  const conv = conversations.find((c) => c.id === id)
  return conv ? present(conv) : null
}

/* ---------- Actions (envoyées au serveur) ---------- */

// Ouvre (ou crée) la discussion avec un numéro. 4 chiffres => 555-XXXX.
export async function openDirect(input) {
  const number = reachable(input)
  if (!number) throw new Error('Numéro invalide')
  if (number === myNumber()) throw new Error('Vous ne pouvez pas vous écrire à vous-même')
  const existing = conversations.find((c) => (c.type === 'direct' || c.side === 'citizen') && c.number === number)
  if (existing) return existing
  return store((await apiFetch('/messages/direct', { method: 'POST', body: { number } })).conversation)
}

export async function createGroup(name, memberNumbers) {
  const numbers = [...new Set(memberNumbers.map(normalizeNumber).filter((n) => n && n !== myNumber()))]
  if (!numbers.length) throw new Error('Ajoutez au moins un participant')
  return store((await apiFetch('/messages/groups', { method: 'POST', body: { name, numbers } })).conversation)
}

export async function renameGroup(id, name) {
  if (!name.trim()) return
  store((await apiFetch(`/messages/${id}/rename`, { method: 'POST', body: { name } })).conversation)
}

export async function addMembers(id, numbers) {
  const clean = numbers.map(normalizeNumber).filter(Boolean)
  store((await apiFetch(`/messages/${id}/members`, { method: 'POST', body: { numbers: clean } })).conversation)
}

export async function removeMember(id, number) {
  store((await apiFetch(`/messages/${id}/members/${encodeURIComponent(number)}`, { method: 'DELETE' })).conversation)
}

// Discussion à deux : effacée de mon téléphone ; groupe : je le quitte
export async function deleteConversation(id) {
  await apiFetch(`/messages/${id}`, { method: 'DELETE' })
  drop(id)
}

export function markRead(id) {
  const conv = conversations.find((c) => c.id === id)
  if (!conv?.unread) return
  conversations = conversations.map((c) => (c.id === id ? { ...c, unread: 0 } : c))
  changed()
  apiFetch(`/messages/${id}/read`, { method: 'POST' }).catch(() => {})
}

// Le message s'affiche tout de suite (✓), puis ✓✓ quand le serveur l'a distribué
export async function sendMessage(id, text, spot) {
  const clean = text.trim()
  if (!clean) return
  const temp = { id: `tmp-${Date.now()}`, from: myNumber(), text: clean, spot, at: Date.now(), status: 'sent' }
  conversations = conversations.map((c) =>
    c.id === id ? { ...c, messages: [...c.messages, temp], updatedAt: temp.at } : c,
  )
  changed()
  try {
    store((await apiFetch(`/messages/${id}/send`, { method: 'POST', body: { text: clean, spot } })).conversation)
  } catch (err) {
    conversations = conversations.map((c) =>
      c.id === id ? { ...c, messages: c.messages.filter((m) => m.id !== temp.id) } : c,
    )
    changed()
    throw err
  }
}

// Point GPS. Le texte sert aux aperçus (et à un bot pas encore à jour, qui ne connaît pas spot).
export const sendSpot = (id, spot) => sendMessage(id, `📍 ${spot.name}`, spot)
