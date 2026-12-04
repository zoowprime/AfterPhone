/* =========================================
   SNAPMATIC — COUCHE DE DONNÉES
   -----------------------------------------
   Tout ce que l'app Snapmatic lit ou écrit passe par ce fichier.
   Aujourd'hui :
   - textes, profils, likes, abonnements, discussions → localStorage ;
   - photos et vidéos → IndexedDB (voir mediaStore.js).
   Plus tard : il suffira de remplacer le contenu de ces fonctions par
   des appels au serveur (AfterBot), sans toucher aux écrans.

   L'identité du joueur vient de l'app Téléphone (phoneService.js) :
   son compte Snapmatic est lié à son numéro 555-XXXX.

   ⚠️ SIMULÉ pour l'instant (pas de serveur) :
   - les autres comptes (sunset.riley, palmnights…) sont des faux comptes
     de démonstration (seed.js) ; leurs stories et notes ne vieillissent pas ;
   - ce que tu publies n'est visible que dans ce navigateur ;
   - les messages et instantanés envoyés ne partent vers personne ;
   - les réponses n'arrivent que via les boutons de test « Simuler… ».
   ========================================= */

import { getMyCard } from '../Phone/phoneService'
import { art, buildSeed } from './seed'
import { deleteMedia, storeFile } from './mediaStore'
import { notify } from '../../system/systemService'

const KEY = 'afterphone.snapmatic.v1'
const EVENT = 'afterphone:snapmatic'
const DAY = 24 * 3600 * 1000
export const NOTE_MAX = 60
export const BIO_MAX = 150

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export const meId = () => `u${getMyCard().phone}`

/* ---------- Lecture / écriture ---------- */

let cache = null

function load() {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    cache = raw ? JSON.parse(raw) : null
  } catch {
    cache = null
  }
  if (!cache) {
    cache = buildSeed(meId())
    persist()
  }
  return cache
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    console.warn('After Phone : stockage local plein')
  }
  window.dispatchEvent(new Event(EVENT))
}

// Modifie une copie des données puis l'enregistre
function mutate(change) {
  const data = structuredClone(load())
  const result = change(data)
  cache = data
  persist()
  return result
}

// Appelle callback à chaque changement (aussi depuis un autre onglet)
export function subscribe(callback) {
  const onStorage = (event) => {
    if (event.key !== KEY) return
    cache = null
    callback()
  }
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', onStorage)
  }
}

const toggleIn = (list, value) =>
  list.includes(value) ? list.filter((x) => x !== value) : [...list, value]

const now = () => Date.now()

// Âge fixe des stories / notes de démo
const withAge = (item) => (item?.ageMin != null ? { ...item, createdAt: now() - item.ageMin * 60000 } : item)

/* ---------- Profils ---------- */

export const USERNAME_RULE = /^[a-z0-9._]{3,20}$/

export function getMe() {
  return load().users[meId()] || null
}

export const getUser = (id) => load().users[id] || null

export const getUsers = () => Object.values(load().users)

export function usernameError(username, exceptId = meId()) {
  if (!USERNAME_RULE.test(username)) {
    return '3 à 20 caractères : lettres minuscules, chiffres, point ou _'
  }
  const taken = getUsers().some((u) => u.username === username && u.id !== exceptId)
  return taken ? 'Ce nom d’utilisateur est déjà pris' : null
}

export function saveProfile({ username, displayName, bio, avatar }) {
  const error = usernameError(username)
  if (error) throw new Error(error)
  return mutate((data) => {
    const id = meId()
    const existing = data.users[id]
    data.users[id] = {
      id,
      createdAt: now(),
      ...existing,
      username,
      displayName: displayName.trim(),
      bio: bio.trim().slice(0, BIO_MAX),
      avatar: avatar || null,
      phone: getMyCard().phone,
    }
    if (!data.following[id]) data.following[id] = []
    return data.users[id]
  })
}

export function searchUsers(query) {
  const q = query.trim().toLowerCase()
  return getUsers()
    .filter((u) => u.id !== meId())
    .filter((u) => !q || u.username.includes(q) || u.displayName.toLowerCase().includes(q))
}

/* ---------- Abonnements ---------- */

export const getFollowing = (id = meId()) => load().following[id] || []

export const getFollowers = (id) =>
  Object.entries(load().following)
    .filter(([, list]) => list.includes(id))
    .map(([followerId]) => followerId)

export const isFollowing = (id) => getFollowing().includes(id)

export function toggleFollow(id) {
  mutate((data) => {
    data.following[meId()] = toggleIn(data.following[meId()] || [], id)
  })
}

/* ---------- Publications ---------- */

// Le fil montre TOUT le monde (abonné ou non), du plus récent au plus ancien
export const getFeed = () => [...load().posts].sort((a, b) => b.createdAt - a.createdAt)

export const getPost = (id) => load().posts.find((p) => p.id === id) || null

export const getUserPosts = (userId) => getFeed().filter((p) => p.authorId === userId)

export const getSavedPosts = () => getFeed().filter((p) => p.saves.includes(meId()))

export async function createPost(file, caption) {
  const media = await storeFile(file, 'post', newId)
  return mutate((data) => {
    const post = {
      id: newId(),
      authorId: meId(),
      media,
      caption: caption.trim(),
      createdAt: now(),
      likes: [],
      saves: [],
      comments: [],
    }
    data.posts.push(post)
    return post
  })
}

const updatePost = (postId, change) =>
  mutate((data) => {
    const post = data.posts.find((p) => p.id === postId)
    if (post) change(post)
  })

export const toggleLike = (postId) => updatePost(postId, (p) => { p.likes = toggleIn(p.likes, meId()) })

export const toggleSave = (postId) => updatePost(postId, (p) => { p.saves = toggleIn(p.saves, meId()) })

export function addComment(postId, text) {
  const clean = text.trim()
  if (!clean) return
  updatePost(postId, (p) => {
    p.comments.push({ id: newId(), authorId: meId(), text: clean, createdAt: now() })
  })
}

export const deleteComment = (postId, commentId) =>
  updatePost(postId, (p) => { p.comments = p.comments.filter((c) => c.id !== commentId) })

export function deletePost(postId) {
  const post = getPost(postId)
  if (post?.media?.id) deleteMedia(post.media.id)
  mutate((data) => { data.posts = data.posts.filter((p) => p.id !== postId) })
}

/* ---------- Stories (24 h) ---------- */

const activeStories = () =>
  load().stories.map(withAge).filter((s) => now() - s.createdAt < DAY)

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
      seen: stories.every((s) => s.viewers.includes(me)),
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
  const media = await storeFile(file, 'story', newId)
  return mutate((data) => {
    const story = {
      id: newId(),
      authorId: meId(),
      media,
      caption: caption.trim(),
      createdAt: now(),
      likes: [],
      viewers: [],
    }
    data.stories.push(story)
    return story
  })
}

const updateStory = (storyId, change) =>
  mutate((data) => {
    const story = data.stories.find((s) => s.id === storyId)
    if (story) change(story)
  })

export function markStorySeen(storyId) {
  const story = load().stories.find((s) => s.id === storyId)
  if (!story || story.viewers.includes(meId())) return
  updateStory(storyId, (s) => { s.viewers.push(meId()) })
}

export const toggleStoryLike = (storyId) =>
  updateStory(storyId, (s) => { s.likes = toggleIn(s.likes, meId()) })

export function deleteStory(storyId) {
  const story = load().stories.find((s) => s.id === storyId)
  if (story?.media?.id) deleteMedia(story.media.id)
  mutate((data) => { data.stories = data.stories.filter((s) => s.id !== storyId) })
}

// Répondre à une story = un message privé à son auteur, avec un rappel de la story
export function replyToStory(storyId, text) {
  const story = load().stories.find((s) => s.id === storyId)
  if (!story || !text.trim()) return null
  const conv = openDirect(story.authorId)
  sendMessage(conv.id, { text, storyRef: { storyId, authorId: story.authorId, media: story.media } })
  return conv
}

/* ---------- Instantanés (éphémères, seulement aux personnes choisies) ---------- */

// Instantanés reçus (jamais dans le fil public)
export function getReceivedSnaps() {
  const me = meId()
  return load()
    .snaps.filter((s) => s.toIds.includes(me))
    .sort((a, b) => b.createdAt - a.createdAt)
}

export function getSentSnaps() {
  return load()
    .snaps.filter((s) => s.fromId === meId())
    .sort((a, b) => b.createdAt - a.createdAt)
}

export async function sendSnap(file, caption, toIds) {
  if (!toIds.length) throw new Error('Choisis au moins une personne')
  const media = await storeFile(file, 'snap', newId)
  return mutate((data) => {
    const snap = { id: newId(), fromId: meId(), toIds, media, caption: caption.trim(), createdAt: now(), openedBy: [] }
    data.snaps.push(snap)
    return snap
  })
}

// Un instantané ne se regarde qu'une fois : après, la photo/vidéo est effacée
export function markSnapOpened(snapId) {
  const snap = load().snaps.find((s) => s.id === snapId)
  if (!snap || snap.openedBy.includes(meId())) return
  const everyoneOpened = snap.toIds.every((id) => id === meId() || snap.openedBy.includes(id))
  if (everyoneOpened && snap.media?.id) deleteMedia(snap.media.id)
  mutate((data) => {
    const s = data.snaps.find((x) => x.id === snapId)
    s.openedBy.push(meId())
    if (everyoneOpened) s.media = null
  })
}

/* ---------- Notes (style « note » au-dessus de l'avatar, 24 h) ---------- */

export function getNotes() {
  const me = meId()
  return Object.entries(load().notes)
    .map(([userId, note]) => ({ userId, ...withAge(note) }))
    .filter((n) => now() - n.createdAt < DAY)
    .sort((a, b) => (a.userId === me ? -1 : b.userId === me ? 1 : b.createdAt - a.createdAt))
}

export const getMyNote = () => getNotes().find((n) => n.userId === meId()) || null

export function setMyNote(text) {
  const clean = text.trim().slice(0, NOTE_MAX)
  mutate((data) => {
    if (clean) data.notes[meId()] = { text: clean, createdAt: now() }
    else delete data.notes[meId()]
  })
}

/* ---------- Messages privés et groupes ---------- */

export function getConversations() {
  const me = meId()
  return load()
    .conversations.filter((c) => c.members.includes(me))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export const getConversation = (id) => load().conversations.find((c) => c.id === id) || null

export const unreadCount = () =>
  getConversations().reduce((sum, c) => sum + (c.unread || 0), 0) +
  getReceivedSnaps().filter((s) => !s.openedBy.includes(meId())).length

export function openDirect(userId) {
  const me = meId()
  const existing = getConversations().find(
    (c) => c.type === 'direct' && c.members.includes(userId),
  )
  if (existing) return existing
  return mutate((data) => {
    const conv = {
      id: newId(),
      type: 'direct',
      members: [me, userId],
      name: '',
      wallpaper: null,
      messages: [],
      unread: 0,
      createdAt: now(),
      updatedAt: now(),
    }
    data.conversations.push(conv)
    return conv
  })
}

export function createGroup(memberIds, name) {
  if (memberIds.length < 2) throw new Error('Un groupe, c’est au moins 2 personnes')
  return mutate((data) => {
    const conv = {
      id: newId(),
      type: 'group',
      members: [meId(), ...memberIds],
      name: name.trim() || 'Nouveau groupe',
      wallpaper: null,
      messages: [],
      unread: 0,
      createdAt: now(),
      updatedAt: now(),
    }
    data.conversations.push(conv)
    return conv
  })
}

const updateConv = (convId, change) =>
  mutate((data) => {
    const conv = data.conversations.find((c) => c.id === convId)
    if (conv) change(conv)
    return conv
  })

export function sendMessage(convId, { text = '', media = null, storyRef = null, postRef = null }) {
  const clean = text.trim()
  if (!clean && !media && !postRef) return
  updateConv(convId, (c) => {
    c.messages.push({ id: newId(), authorId: meId(), text: clean, media, storyRef, postRef, createdAt: now() })
    c.updatedAt = now()
  })
}

export async function sendMediaMessage(convId, file) {
  const media = await storeFile(file, 'free', newId)
  sendMessage(convId, { media })
}

export const markRead = (convId) => {
  if (getConversation(convId)?.unread) updateConv(convId, (c) => { c.unread = 0 })
}

export const renameGroup = (convId, name) =>
  updateConv(convId, (c) => { c.name = name.trim() || c.name })

export function addMembers(convId, userIds) {
  updateConv(convId, (c) => {
    c.members = [...new Set([...c.members, ...userIds])]
  })
}

// Fond de discussion : { preset: 'id' } ou { media: {kind, id} } (photo perso) ou null
export async function setWallpaper(convId, wallpaper, file) {
  const old = getConversation(convId)?.wallpaper
  let value = wallpaper
  if (file) value = { media: await storeFile(file, 'story', newId) }
  if (old?.media?.id) deleteMedia(old.media.id)
  updateConv(convId, (c) => { c.wallpaper = value })
}

export function leaveConversation(convId) {
  mutate((data) => {
    const conv = data.conversations.find((c) => c.id === convId)
    if (!conv) return
    if (conv.type === 'group') conv.members = conv.members.filter((m) => m !== meId())
    else data.conversations = data.conversations.filter((c) => c.id !== convId)
  })
}

/* ---------- TEST UNIQUEMENT : faire « réagir » les faux comptes ---------- */

const REPLIES = ['Grave 😂', 'Trop bien !', 'On se capte ce soir ?', '🔥🔥🔥', 'Je regarde ça', 'Haha carrément', 'Envoie la suite !']
const pick = (list) => list[Math.floor(Math.random() * list.length)]

export function simulateReply(convId) {
  const conv = getConversation(convId)
  if (!conv) return
  const others = conv.members.filter((m) => m !== meId())
  if (!others.length) return
  const authorId = pick(others)
  const text = pick(REPLIES)
  updateConv(convId, (c) => {
    c.messages.push({ id: newId(), authorId, text, createdAt: now() })
    c.updatedAt = now()
  })
  notify({ app: 'snapmatic', title: getUser(authorId)?.username || 'Snapmatic', body: text })
}

export function simulateIncomingSnap() {
  const sender = pick(getUsers().filter((u) => u.seed))
  mutate((data) => {
    data.snaps.push({
      id: newId(),
      fromId: sender.id,
      toIds: [meId()],
      media: art(Math.floor(Math.random() * 24), 'snap'),
      caption: pick(['Regarde 👀', 'Ce soir !', 'Vue de ma fenêtre', '']),
      createdAt: now(),
      openedBy: [],
    })
  })
  notify({ app: 'snapmatic', title: sender.username, body: 'Vous a envoyé un instantané' })
}
