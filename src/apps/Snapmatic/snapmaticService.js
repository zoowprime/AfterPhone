/* =========================================
   SNAPMATIC — COUCHE DE DONNÉES
   -----------------------------------------
   Tout est sur le serveur AfterBot (/api/snap) et partagé entre les
   joueurs : profils, publications, likes, commentaires, stories,
   notes, instantanés, messages privés et groupes.
   Photos et vidéos : envoyées au serveur (mediaStore.js → /api/media).

   Ce fichier garde en mémoire ce que le joueur a le droit de voir
   (GET /api/snap) et le relit quand le serveur prévient qu'il y a du
   nouveau (system/live.js). Les écrans lisent ces données sans attendre.

   Les comptes PNJ (sunset.riley, palmnights…) vivent sur le serveur :
   ils aiment et commentent les publications des joueurs.
   ========================================= */

import { notify } from '../../system/systemService'
import { apiFetch } from '../../system/api'
import { onLive } from '../../system/live'
import { avatarDataUrl } from '../Settings/avatar'
import { uploadFile } from './mediaStore'

const EVENT = 'afterphone:snapmatic'
const DAY = 24 * 3600 * 1000
export const NOTE_MAX = 60
export const BIO_MAX = 150

const EMPTY = { me: null, users: {}, following: {}, posts: [], stories: [], snaps: [], notes: {}, conversations: [] }
let data = EMPTY
let loaded = false

const changed = () => window.dispatchEvent(new Event(EVENT))
const now = () => Date.now()

export const meId = () => data.me
export const isLoaded = () => loaded

// Appelle callback à chaque changement
export function subscribe(callback) {
  window.addEventListener(EVENT, callback)
  return () => window.removeEventListener(EVENT, callback)
}

/* ---------- Chargement et temps réel ---------- */

let loading = null
export function loadSnap() {
  if (!loading) {
    loading = apiFetch('/snap')
      .then((next) => {
        // Les PNJ ont un avatar dessiné : on le transforme en image ici
        for (const u of Object.values(next.users)) {
          if (!u.avatar && u.avatarCfg) u.avatar = avatarDataUrl(u.avatarCfg)
        }
        data = next
        loaded = true
        changed()
      })
      .finally(() => {
        loading = null
      })
  }
  return loading
}

// Plusieurs évènements à la suite : un seul rechargement
let reloadTimer = null
const reloadSoon = () => {
  clearTimeout(reloadTimer)
  reloadTimer = setTimeout(() => loadSnap().catch(() => {}), 250)
}

onLive('reset', () => {
  if (loaded) reloadSoon()
})
onLive('snap', (event) => {
  if (loaded) reloadSoon()
  if (event?.notify) {
    const { title, body, avatar, avatarCfg } = event.notify
    notify({ app: 'snapmatic', title, body, avatar: avatar || (avatarCfg ? avatarDataUrl(avatarCfg) : null) })
  }
})

// Modifie la copie en mémoire tout de suite (le serveur confirme ensuite)
function local(change) {
  data = structuredClone(data)
  change(data)
  changed()
}

// Envoie une action au serveur puis relit tout ; en cas d'erreur, on relit aussi
async function send(path, options) {
  try {
    const result = await apiFetch(path, options)
    await loadSnap()
    return result
  } catch (err) {
    loadSnap().catch(() => {})
    throw err
  }
}

const post = (path, body) => send(path, { method: 'POST', body: body || {} })
const del = (path) => send(path, { method: 'DELETE' })
const quiet = (promise) => promise.catch(() => {})

const toggleIn = (list, value) =>
  list.includes(value) ? list.filter((x) => x !== value) : [...list, value]

/* ---------- Profils ---------- */

export const USERNAME_RULE = /^[a-z0-9._]{3,20}$/

export const getMe = () => data.users[data.me] || null

export const getUser = (id) => data.users[id] || null

export const getUsers = () => Object.values(data.users)

export function usernameError(username, exceptId = meId()) {
  if (!USERNAME_RULE.test(username)) {
    return '3 à 20 caractères : lettres minuscules, chiffres, point ou _'
  }
  const taken = getUsers().some((u) => u.username === username && u.id !== exceptId)
  return taken ? 'Ce nom d’utilisateur est déjà pris' : null
}

export async function saveProfile({ username, displayName, bio, avatar }) {
  const error = usernameError(username)
  if (error) throw new Error(error)
  await post('/snap/profile', { username, displayName, bio: bio.slice(0, BIO_MAX), avatar: avatar || null })
  return getMe()
}

export function searchUsers(query) {
  const q = query.trim().toLowerCase()
  return getUsers()
    .filter((u) => u.id !== meId())
    .filter((u) => !q || u.username.includes(q) || (u.displayName || '').toLowerCase().includes(q))
}

/* ---------- Abonnements ---------- */

export const getFollowing = (id = meId()) => data.following[id] || []

export const getFollowers = (id) =>
  Object.entries(data.following)
    .filter(([, list]) => list.includes(id))
    .map(([followerId]) => followerId)

export const isFollowing = (id) => getFollowing().includes(id)

export function toggleFollow(id) {
  local((d) => {
    d.following[d.me] = toggleIn(d.following[d.me] || [], id)
  })
  quiet(post(`/snap/follow/${id}`))
}

/* ---------- Publications ---------- */

// Le fil montre TOUT le monde (abonné ou non), du plus récent au plus ancien
export const getFeed = () => [...data.posts].sort((a, b) => b.createdAt - a.createdAt)

export const getPost = (id) => data.posts.find((p) => p.id === id) || null

export const getUserPosts = (userId) => getFeed().filter((p) => p.authorId === userId)

export const getSavedPosts = () => getFeed().filter((p) => p.saves.includes(meId()))

export async function createPost(file, caption) {
  const media = await uploadFile(file, 'post')
  await post('/snap/posts', { media, caption: caption.trim() })
}

const editPost = (postId, change) =>
  local((d) => {
    const p = d.posts.find((x) => x.id === postId)
    if (p) change(p, d.me)
  })

export function toggleLike(postId) {
  editPost(postId, (p, me) => {
    p.likes = toggleIn(p.likes, me)
  })
  quiet(post(`/snap/posts/${postId}/like`))
}

export function toggleSave(postId) {
  editPost(postId, (p, me) => {
    p.saves = toggleIn(p.saves, me)
  })
  quiet(post(`/snap/posts/${postId}/save`))
}

export function addComment(postId, text) {
  const clean = text.trim()
  if (!clean) return
  editPost(postId, (p, me) => {
    p.comments.push({ id: `tmp-${now()}`, authorId: me, text: clean, createdAt: now() })
  })
  quiet(post(`/snap/posts/${postId}/comments`, { text: clean }))
}

export function deleteComment(postId, commentId) {
  editPost(postId, (p) => {
    p.comments = p.comments.filter((c) => c.id !== commentId)
  })
  quiet(del(`/snap/comments/${commentId}`))
}

export function deletePost(postId) {
  local((d) => {
    d.posts = d.posts.filter((p) => p.id !== postId)
  })
  quiet(del(`/snap/posts/${postId}`))
}

/* ---------- Stories (24 h) ---------- */

const activeStories = () => data.stories.filter((s) => now() - s.createdAt < DAY)

// Une « bulle » par personne qui a une story : moi d'abord, puis non vues, puis vues
export function getStoryGroups() {
  const me = meId()
  const groups = new Map()
  for (const story of activeStories().sort((a, b) => a.createdAt - b.createdAt)) {
    if (!groups.has(story.authorId)) groups.set(story.authorId, [])
    groups.get(story.authorId).push(story)
  }
  return [...groups.entries()]
    .map(([userId, stories]) => ({
      userId,
      stories,
      seen: stories.every((s) => s.authorId === me || s.viewers.includes(me)),
      last: stories[stories.length - 1].createdAt,
    }))
    .sort((a, b) => {
      if (a.userId === me) return -1
      if (b.userId === me) return 1
      if (a.seen !== b.seen) return a.seen ? 1 : -1
      return b.last - a.last
    })
}

export const hasActiveStory = (userId) => activeStories().some((s) => s.authorId === userId)

export async function createStory(file, caption) {
  const media = await uploadFile(file, 'story')
  await post('/snap/stories', { media, caption: caption.trim() })
}

const editStory = (storyId, change) =>
  local((d) => {
    const s = d.stories.find((x) => x.id === storyId)
    if (s) change(s, d.me)
  })

export function markStorySeen(storyId) {
  const story = data.stories.find((s) => s.id === storyId)
  if (!story || story.authorId === meId() || story.viewers.includes(meId())) return
  editStory(storyId, (s, me) => s.viewers.push(me))
  quiet(apiFetch(`/snap/stories/${storyId}/seen`, { method: 'POST' }))
}

export function toggleStoryLike(storyId) {
  editStory(storyId, (s, me) => {
    s.likes = toggleIn(s.likes, me)
  })
  quiet(post(`/snap/stories/${storyId}/like`))
}

export function deleteStory(storyId) {
  local((d) => {
    d.stories = d.stories.filter((s) => s.id !== storyId)
  })
  quiet(del(`/snap/stories/${storyId}`))
}

// Répondre à une story = un message privé à son auteur, avec un rappel de la story
export async function replyToStory(storyId, text) {
  const story = data.stories.find((s) => s.id === storyId)
  if (!story || !text.trim()) return null
  const conv = await openDirect(story.authorId)
  await sendMessage(conv.id, { text, storyRef: { storyId } })
  return conv
}

/* ---------- Instantanés (éphémères, seulement aux personnes choisies) ---------- */

// Instantanés reçus (jamais dans le fil public)
export function getReceivedSnaps() {
  const me = meId()
  return data.snaps.filter((s) => s.fromId !== me && s.toIds.includes(me)).sort((a, b) => b.createdAt - a.createdAt)
}

export function getSentSnaps() {
  return data.snaps.filter((s) => s.fromId === meId()).sort((a, b) => b.createdAt - a.createdAt)
}

export async function sendSnap(file, caption, toIds) {
  if (!toIds.length) throw new Error('Choisis au moins une personne')
  const media = await uploadFile(file, 'snap')
  await post('/snap/snaps', { media, caption: caption.trim(), toIds })
}

// Un instantané ne se regarde qu'une fois : après, il n'est plus visible
export function markSnapOpened(snapId) {
  const snap = data.snaps.find((s) => s.id === snapId)
  if (!snap || snap.openedBy.includes(meId())) return
  local((d) => {
    const s = d.snaps.find((x) => x.id === snapId)
    s.openedBy.push(d.me)
    s.media = null
  })
  quiet(post(`/snap/snaps/${snapId}/open`))
}

/* ---------- Notes (style « note » au-dessus de l'avatar, 24 h) ---------- */

export function getNotes() {
  const me = meId()
  return Object.entries(data.notes)
    .map(([userId, note]) => ({ userId, ...note }))
    .filter((n) => now() - n.createdAt < DAY)
    .sort((a, b) => (a.userId === me ? -1 : b.userId === me ? 1 : b.createdAt - a.createdAt))
}

export const getMyNote = () => getNotes().find((n) => n.userId === meId()) || null

export function setMyNote(text) {
  const clean = text.trim().slice(0, NOTE_MAX)
  local((d) => {
    if (clean) d.notes[d.me] = { text: clean, createdAt: now() }
    else delete d.notes[d.me]
  })
  quiet(post('/snap/note', { text: clean }))
}

/* ---------- Messages privés et groupes ---------- */

export function getConversations() {
  return [...data.conversations].sort((a, b) => b.updatedAt - a.updatedAt)
}

export const getConversation = (id) => data.conversations.find((c) => c.id === id) || null

export const unreadCount = () =>
  data.conversations.reduce((sum, c) => sum + (c.unread || 0), 0) +
  getReceivedSnaps().filter((s) => !s.openedBy.includes(meId())).length

export async function openDirect(userId) {
  const existing = data.conversations.find((c) => c.type === 'direct' && c.members.includes(userId))
  if (existing) return existing
  const { id } = await post('/snap/chats/direct', { userId })
  return getConversation(id) || { id }
}

export async function createGroup(memberIds, name) {
  if (memberIds.length < 2) throw new Error('Un groupe, c’est au moins 2 personnes')
  const { id } = await post('/snap/chats/groups', { memberIds, name: name.trim() })
  return getConversation(id) || { id }
}

export async function sendMessage(convId, { text = '', media = null, storyRef = null, postRef = null }) {
  const clean = text.trim()
  if (!clean && !media && !postRef && !storyRef) return
  local((d) => {
    const c = d.conversations.find((x) => x.id === convId)
    if (!c) return
    c.messages.push({ id: `tmp-${now()}`, authorId: d.me, text: clean, media, postRef, createdAt: now() })
    c.updatedAt = now()
  })
  await post(`/snap/chats/${convId}/messages`, { text: clean, media, storyRef, postRef })
}

export async function sendMediaMessage(convId, file) {
  const media = await uploadFile(file, 'free')
  await sendMessage(convId, { media })
}

export function markRead(convId) {
  if (!getConversation(convId)?.unread) return
  local((d) => {
    d.conversations.find((c) => c.id === convId).unread = 0
  })
  quiet(apiFetch(`/snap/chats/${convId}/read`, { method: 'POST' }))
}

export function renameGroup(convId, name) {
  quiet(post(`/snap/chats/${convId}/rename`, { name: name.trim() }))
}

export function addMembers(convId, userIds) {
  quiet(post(`/snap/chats/${convId}/members`, { userIds }))
}

// Fond de discussion : { preset: 'id' } ou { media: {kind, id} } (photo perso) ou null
export async function setWallpaper(convId, wallpaper, file) {
  const body = file ? { media: await uploadFile(file, 'story') } : wallpaper || {}
  local((d) => {
    const c = d.conversations.find((x) => x.id === convId)
    if (c) c.wallpaper = file ? body : wallpaper
  })
  await post(`/snap/chats/${convId}/wallpaper`, body)
}

export function leaveConversation(convId) {
  local((d) => {
    d.conversations = d.conversations.filter((c) => c.id !== convId)
  })
  quiet(del(`/snap/chats/${convId}`))
}
