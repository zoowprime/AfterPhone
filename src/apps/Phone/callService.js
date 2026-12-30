/* =========================================
   APPELS VOCAUX ENTRE JOUEURS (WebRTC)
   -----------------------------------------
   La voix passe directement d'un navigateur à l'autre. Le serveur
   AfterBot fait sonner l'autre téléphone et transmet les messages
   techniques (offre / réponse / ICE) via le temps réel (system/live.js).

   Déroulé :
   1. j'appelle → micro autorisé → POST /api/calls → « appel… »
   2. l'autre décroche → je crée l'offre WebRTC → il répond
   3. la voix passe → « 00:01 »… ; raccrocher prévient l'autre.

   Un seul appel à la fois. L'écran d'appel (CallOverlay) s'affiche
   par-dessus tout le téléphone, même verrouillé.
   ========================================= */

import { apiFetch } from '../../system/api'
import { onLive } from '../../system/live'
import { isQuiet } from '../../system/handset'
import { isSilent, notify } from '../../system/systemService'
import { getRingtone } from '../Settings/settingsService'
import { playRingtone } from '../Settings/ringtones'
import { contactName, findContactByNumber, loadRecents, loadServices } from './phoneService'

const EVENT = 'afterphone:call'

// État affiché : null, ou
// { id, number, direction: 'out' | 'in', status, muted, onHold, answeredAt, endedText }
// service : { number, name } quand l'appel arrive sur un numéro de service (police, médecins)
// status : 'dialing' | 'calling' | 'ringing' (entrant) | 'connecting' | 'active' | 'ended'
let call = null
let pc = null
let localStream = null
let remoteAudio = null
let pendingIce = []
let iceServers = null
let ringStop = null

const changed = () => window.dispatchEvent(new Event(EVENT))
const set = (change) => {
  call = call ? { ...call, ...change } : null
  changed()
}

export const getCall = () => call

export function subscribeCall(callback) {
  window.addEventListener(EVENT, callback)
  return () => window.removeEventListener(EVENT, callback)
}

const nameOf = (number) => {
  const contact = findContactByNumber(number)
  return contact ? contactName(contact) : number
}

/* ---------- Sonnerie ---------- */

function startRinging() {
  stopRinging()
  if (isQuiet()) return // l'autre appareil ouvert dans le panel sonne déjà
  if (isSilent()) {
    navigator.vibrate?.([400, 300, 400])
    return
  }
  let stop = playRingtone(getRingtone())
  const timer = setInterval(() => {
    stop()
    stop = playRingtone(getRingtone())
  }, 2600)
  ringStop = () => {
    clearInterval(timer)
    stop()
  }
}

function stopRinging() {
  ringStop?.()
  ringStop = null
}

/* ---------- WebRTC ---------- */

async function getIceServers() {
  if (iceServers) return iceServers
  try {
    iceServers = (await apiFetch('/calls/config')).iceServers
  } catch {
    iceServers = [{ urls: 'stun:stun.l.google.com:19302' }]
  }
  return iceServers
}

async function getMicrophone() {
  if (localStream) return localStream
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Ce navigateur ne permet pas les appels (micro indisponible).')
  }
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  } catch {
    throw new Error('Micro refusé : autorisez le micro pour appeler.')
  }
  return localStream
}

const signal = (data) =>
  call?.id && apiFetch(`/calls/${call.id}/signal`, { method: 'POST', body: { signal: data } }).catch(() => {})

async function createPeer() {
  closePeer()
  pc = new RTCPeerConnection({ iceServers: await getIceServers() })
  pendingIce = []
  for (const track of localStream.getTracks()) pc.addTrack(track, localStream)

  pc.onicecandidate = (e) => {
    if (e.candidate) signal({ type: 'ice', candidate: e.candidate.toJSON() })
  }
  pc.ontrack = (e) => {
    if (!remoteAudio) {
      remoteAudio = new Audio()
      remoteAudio.autoplay = true
    }
    remoteAudio.srcObject = e.streams[0]
    remoteAudio.play().catch(() => {})
  }
  pc.onconnectionstatechange = () => {
    if (!pc || !call) return
    if (pc.connectionState === 'connected' && call.status !== 'active') {
      set({ status: 'active', answeredAt: Date.now() })
    }
    if (pc.connectionState === 'failed') {
      hangUp('Connexion impossible')
    }
  }
  return pc
}

async function addRemoteIce() {
  for (const candidate of pendingIce.splice(0)) {
    await pc.addIceCandidate(candidate).catch(() => {})
  }
}

async function onSignal(data) {
  if (!pc && data.type !== 'offer') {
    if (data.type === 'ice') pendingIce.push(data.candidate)
    return
  }
  if (data.type === 'offer') {
    if (!pc) await createPeer()
    await pc.setRemoteDescription({ type: 'offer', sdp: data.sdp })
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    signal({ type: 'answer', sdp: answer.sdp })
    await addRemoteIce()
  } else if (data.type === 'answer') {
    await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp })
    await addRemoteIce()
  } else if (data.type === 'ice') {
    if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => {})
    else pendingIce.push(data.candidate)
  }
}

function closePeer() {
  if (pc) {
    pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = null
    pc.close()
  }
  pc = null
  pendingIce = []
}

function cleanup() {
  stopRinging()
  closePeer()
  localStream?.getTracks().forEach((t) => t.stop())
  localStream = null
  if (remoteAudio) remoteAudio.srcObject = null
}

// Affiche « Appel terminé » un court instant, puis l'écran se ferme
function showEnded(text) {
  cleanup()
  if (!call) return
  set({ status: 'ended', endedText: text })
  loadRecents().catch(() => {})
}

/* ---------- Actions de l'écran d'appel ---------- */

export async function startCall(number) {
  if (call && call.status !== 'ended') throw new Error('Un appel est déjà en cours')
  call = { key: Date.now(), id: null, number, direction: 'out', status: 'dialing', muted: false, onHold: false }
  changed()
  try {
    await getMicrophone()
    if (!call) return cleanup() // raccroché pendant la demande de micro
    const r = await apiFetch('/calls', { method: 'POST', body: { number } })
    if (!call) {
      if (r.callId) apiFetch(`/calls/${r.callId}/end`, { method: 'POST' }).catch(() => {})
      return cleanup()
    }
    set({ picture: r.avatar })
    if (r.status === 'unavailable') return showEnded('Injoignable')
    if (r.status === 'busy') return showEnded('Occupé')
    set({ id: r.callId, status: 'calling' })
  } catch (err) {
    showEnded(err.message)
  }
}

export async function answer() {
  if (!call || call.status !== 'ringing') return
  stopRinging()
  set({ status: 'connecting' })
  try {
    await getMicrophone()
    await createPeer()
    await apiFetch(`/calls/${call.id}/answer`, { method: 'POST' })
  } catch (err) {
    hangUp(err.message)
  }
}

export function hangUp(text = 'Appel terminé') {
  if (!call || call.status === 'ended') return
  if (call.id) apiFetch(`/calls/${call.id}/end`, { method: 'POST' }).catch(() => {})
  showEnded(call.direction === 'in' && call.status === 'ringing' ? 'Appel refusé' : text)
}

// L'écran d'appel a fini de se fermer
export function dismissCall() {
  if (call?.status === 'ended') {
    call = null
    changed()
  }
}

export function toggleMute() {
  if (!call) return
  const muted = !call.muted
  localStream?.getAudioTracks().forEach((t) => (t.enabled = !muted && !call.onHold))
  set({ muted })
}

// En attente : on ne s'entend plus dans les deux sens
export function toggleHold() {
  if (!call || call.status !== 'active') return
  const onHold = !call.onHold
  localStream?.getAudioTracks().forEach((t) => (t.enabled = !onHold && !call.muted))
  if (remoteAudio) remoteAudio.muted = onHold
  set({ onHold })
}

/* ---------- Évènements du serveur ---------- */

function incoming(callId, from, picture, service) {
  if (call && call.status !== 'ended') {
    // Déjà en ligne : l'autre entend « occupé »
    apiFetch(`/calls/${callId}/end`, { method: 'POST' }).catch(() => {})
    return
  }
  call = { key: Date.now(), id: callId, number: from, picture, service, direction: 'in', status: 'ringing', muted: false, onHold: false }
  changed()
  startRinging()
}

onLive('call', async (data) => {
  if (data.kind === 'incoming') return incoming(data.callId, data.from, data.avatar, data.service)
  if (data.kind === 'missed') {
    notify({ app: 'phone', title: 'Appel manqué', body: nameOf(data.from), avatar: data.avatar, from: data.from })
    return
  }
  if (!call || data.callId !== call.id) return
  // Répondu ou refusé sur mon autre appareil : celui-ci arrête de sonner
  if (data.kind === 'elsewhere') {
    if (call.status === 'ringing') {
      cleanup()
      call = null
      changed()
    }
    return
  }
  // Menotté ou mis en cellule : l'appel est coupé
  if (data.kind === 'dropped') return showEnded('Appel coupé')
  try {
    if (data.kind === 'answered' && call.direction === 'out') {
      set({ status: 'connecting' })
      await createPeer()
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      signal({ type: 'offer', sdp: offer.sdp })
    } else if (data.kind === 'signal') {
      await onSignal(data.signal || {})
    } else if (data.kind === 'ended') {
      const text = { declined: 'Appel refusé', missed: 'Pas de réponse', busy: 'Occupé', taken: 'Pris par un collègue' }[data.reason]
      // Numéro de service : l'appel manqué s'écrit dans la discussion de l'équipe
      if (call.direction === 'in' && call.status === 'ringing' && !call.service) {
        notify({ app: 'phone', title: 'Appel manqué', body: nameOf(call.number), avatar: call.picture, from: call.number })
      }
      showEnded(text || 'Appel terminé')
    }
  } catch {
    hangUp('Connexion impossible')
  }
})

// Téléphone rouvert pendant qu'on m'appelle : on affiche l'appel
onLive('reset', async () => {
  loadServices().catch(() => {})
  try {
    const r = await apiFetch('/calls/config')
    iceServers = r.iceServers
    if (r.ringing && !call) incoming(r.ringing.callId, r.ringing.from, r.ringing.avatar, r.ringing.service)
  } catch {
    // serveur injoignable : rien à faire
  }
})
