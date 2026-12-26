import { useSyncExternalStore } from 'react'
import { apiFetch } from '../../system/api'
import { policeRadio, policeRadioOp } from '../panelApi'

/* =========================================
   RADIO DU VDPD (voix en direct entre agents)
   - Le serveur dit qui est sur quel canal et transmet les messages techniques (AfterBot src/police/radio.js).
   - La voix passe directement d'un navigateur à l'autre (WebRTC) : chaque agent est relié à tous ceux de son
     canal. De chaque paire, c'est la session la plus « petite » qui propose la liaison.
   - Le micro n'est envoyé que pendant qu'on appuie pour parler.
   Un seul état pour toute la page : le bouton de la barre du haut (RadioDock.jsx) et la tablette le partagent.
   ========================================= */

const SESSION = crypto.randomUUID?.() || `${Date.now()}${Math.random()}`
const STUN = [{ urls: 'stun:stun.l.google.com:19302' }]

let state = { channel: '', channels: [], log: [], me: '', talking: false, joining: false, micError: '', failed: '', heard: 0 }
const listeners = new Set()
const set = (change) => {
  state = { ...state, ...change }
  listeners.forEach((fn) => fn())
}
const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const useRadio = () => useSyncExternalStore(subscribe, () => state)

/* ---------- Petits sons (début, fin, alerte) ---------- */

let audio = null
function beep(...notes) {
  try {
    audio ||= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
    notes.forEach((hz, i) => {
      const at = audio.currentTime + i * 0.09
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.type = 'square'
      osc.frequency.value = hz
      gain.gain.setValueAtTime(0.045, at)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.08)
      osc.connect(gain).connect(audio.destination)
      osc.start(at)
      osc.stop(at + 0.09)
    })
  } catch {
    // Son interdit par le navigateur : la radio marche quand même
  }
}

/* ---------- Liaisons ---------- */

const peers = new Map() // session de l'autre → { pc, audio, id, ice }
let mic = null
let iceServers = null

async function servers() {
  if (!iceServers) iceServers = await apiFetch('/calls/config').then((r) => r.iceServers, () => STUN)
  return iceServers
}
const send = (id, data) => policeRadioOp('signal', { to: id, data }).catch(() => {})
const track = () => mic?.getAudioTracks()[0] || null

function closePeer(session) {
  const peer = peers.get(session)
  if (!peer) return
  peers.delete(session)
  peer.pc.onicecandidate = peer.pc.ontrack = peer.pc.onconnectionstatechange = null
  peer.pc.close()
  peer.audio.srcObject = null
}
const closeAll = () => [...peers.keys()].forEach(closePeer)

function openPeer(session, id, ice) {
  closePeer(session)
  const pc = new RTCPeerConnection({ iceServers: ice })
  const peer = { pc, id, audio: new Audio(), ice: [] }
  peer.audio.autoplay = true
  peers.set(session, peer)
  pc.onicecandidate = (e) => e.candidate && send(id, { type: 'ice', candidate: e.candidate.toJSON() })
  pc.ontrack = (e) => {
    peer.audio.srcObject = new MediaStream([e.track])
    peer.audio.play().catch(() => {})
  }
  // Liaison perdue : on l'oublie, celui qui propose la refera à la prochaine nouvelle
  pc.onconnectionstatechange = () => {
    if (pc.connectionState !== 'failed') return
    closePeer(session)
    version = 0
    restart()
  }
  return peer
}

async function offer(member, ice) {
  const { pc } = openPeer(member.session, member.id, ice)
  pc.addTransceiver(track() || 'audio', { direction: 'sendrecv' })
  await pc.setLocalDescription(await pc.createOffer())
  await send(member.id, { type: 'offer', sdp: pc.localDescription.sdp })
}

async function receive({ from, session, data }, ice) {
  if (data?.type === 'offer') {
    const peer = openPeer(session, from, ice)
    await peer.pc.setRemoteDescription({ type: 'offer', sdp: data.sdp })
    const [line] = peer.pc.getTransceivers()
    line.direction = 'sendrecv'
    if (track()) await line.sender.replaceTrack(track())
    await peer.pc.setLocalDescription(await peer.pc.createAnswer())
    await send(from, { type: 'answer', sdp: peer.pc.localDescription.sdp })
    return
  }
  const peer = peers.get(session)
  if (!peer) return
  if (data?.type === 'answer') await peer.pc.setRemoteDescription({ type: 'answer', sdp: data.sdp })
  else if (data?.type === 'ice') peer.ice.push(data.candidate)
}

async function flushIce(peer) {
  if (!peer.pc.remoteDescription) return
  for (const candidate of peer.ice.splice(0)) await peer.pc.addIceCandidate(candidate).catch(() => {})
}

async function follow(view) {
  const mates = view.channels.find((c) => c.id === view.channel)?.members.filter((m) => m.session !== SESSION) || []
  const present = new Set(mates.map((m) => m.session))
  for (const session of [...peers.keys()]) if (!present.has(session)) closePeer(session)
  if (!mates.length) return
  const ice = await servers()
  for (const m of mates) if (!peers.has(m.session) && SESSION < m.session) await offer(m, ice).catch(() => closePeer(m.session))
  for (const s of view.signals) if (present.has(s.session)) await receive(s, ice).catch(() => closePeer(s.session))
  for (const peer of peers.values()) await flushIce(peer)
}

/* ---------- Boucle d'écoute (tant que le bouton Radio est à l'écran) ---------- */

let version = 0
let after = 0
let lastLog = 0
let running = 0
let waiting = null
const restart = () => waiting?.abort()

async function listen(turn) {
  let failures = 0
  while (running === turn) {
    waiting = new AbortController()
    try {
      const view = await policeRadio({ session: SESSION, after, known: version }, waiting.signal)
      if (running !== turn) return
      failures = 0
      version = view.version
      after = view.last
      const news = view.log.filter((l) => l.id > lastLog && l.agentId !== view.me)
      if (lastLog && news.length) beep(...(news.some((l) => l.urgent) ? [1200, 700, 1200, 700, 1200] : [900]))
      lastLog = Math.max(1, lastLog, ...view.log.map((l) => l.id))
      set({ channel: view.channel, channels: view.channels, log: view.log, me: view.me, failed: '', ...(view.channel ? {} : { talking: false }) })
      if (!view.channel) releaseMic()
      await follow(view)
    } catch (error) {
      if (running !== turn) return
      if (waiting.signal.aborted) continue
      failures += 1
      set({ failed: error.message })
      await new Promise((r) => setTimeout(r, Math.min(15000, 1000 * 2 ** failures)))
    }
  }
}

export function startRadio() {
  const turn = Date.now() + Math.random()
  running = turn
  version = 0
  listen(turn)
  return () => {
    if (running !== turn) return
    running = 0
    restart()
    if (state.channel) policeRadioOp('leave', { session: SESSION }).catch(() => {})
    closeAll()
    releaseMic()
    set({ channel: '', talking: false })
  }
}

/* ---------- Actions ---------- */

function releaseMic() {
  mic?.getTracks().forEach((t) => t.stop())
  mic = null
}

async function openMic() {
  if (mic) return
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    track().enabled = false
    set({ micError: '' })
  } catch {
    set({ micError: 'Micro refusé : tu entends les autres, mais tu ne peux pas parler. Autorise le micro puis rejoins le canal.' })
  }
}

export async function joinChannel(channel) {
  set({ joining: true })
  try {
    await openMic()
    closeAll()
    await policeRadioOp('join', { channel, session: SESSION })
    set({ channel, talking: false })
    beep(700, 1000)
    version = 0
    restart()
  } finally {
    set({ joining: false })
  }
}

export async function leaveChannel() {
  await policeRadioOp('leave', { session: SESSION })
  closeAll()
  releaseMic()
  set({ channel: '', talking: false })
  beep(1000, 700)
}

export function talk(on) {
  if (state.talking === on || !state.channel || !track()) return
  track().enabled = on
  set({ talking: on })
  beep(on ? 1100 : 800)
  policeRadioOp('talk', { on }).catch(() => {})
}

export const say = (body) => policeRadioOp('say', body)
