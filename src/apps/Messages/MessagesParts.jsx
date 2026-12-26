/* Petits morceaux partagés par les écrans de Messages :
   noms affichés, avatars, dates. */

import { contactName, serviceContact } from '../Phone/phoneService'
import { ServiceIcon } from '../Phone/PhoneIcons'
import { GroupIcon } from './MessagesIcons'

export const contactFor = (number, contacts) => contacts.find((c) => c.phone === number) || null

// Nom d'un numéro : le contact enregistré, sinon le numéro lui-même
export const nameFor = (number, contacts) => {
  const contact = serviceContact(number) || contactFor(number, contacts)
  return contact ? contactName(contact) : number
}

export const convTitle = (conv, contacts) =>
  conv.type === 'group' ? conv.name : conv.side === 'citizen' ? conv.service.name : nameFor(conv.number, contacts)

// Couleur stable pour chaque membre d'un groupe (nom au-dessus des bulles)
const SENDER_COLORS = ['#d9480f', '#1c7ed6', '#ae3ec9', '#2b8a3e', '#c2255c', '#5f3dc4', '#e67700', '#0b7285']
export const senderColor = (number) => {
  let hash = 0
  for (const ch of number) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return SENDER_COLORS[hash % SENDER_COLORS.length]
}

// picture : photo de profil ou Memoji envoyé par le serveur (passe avant celle du contact)
export function MsAvatar({ conv, contact, picture = conv?.pictures?.[conv.number], size = 50 }) {
  const photo = picture || contact?.photo
  const style = { width: size, height: size, fontSize: size * 0.4 }
  if (conv?.type === 'group') {
    return (
      <span className="ms-avatar is-group" style={style}>
        <GroupIcon size={size * 0.55} />
      </span>
    )
  }
  const service = conv?.side === 'citizen' ? conv.service.id : contact?.service
  if (service) {
    return (
      <span className={`ms-avatar is-${service}`} style={style}>
        <ServiceIcon service={service} size={size * 0.58} />
      </span>
    )
  }
  const initials = `${contact?.firstName?.[0] || ''}${contact?.lastName?.[0] || ''}`.toUpperCase()
  return (
    <span className="ms-avatar" style={style}>
      {photo ? (
        <img src={photo} alt="" />
      ) : initials ? (
        initials
      ) : (
        <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} aria-hidden="true">
          <circle cx="12" cy="8.5" r="4.5" fill="currentColor" />
          <path d="M3.5 22c1-4.6 4.4-7 8.5-7s7.5 2.4 8.5 7Z" fill="currentColor" />
        </svg>
      )}
    </span>
  )
}

/* ---------- Dates ---------- */

const startOfDay = (t) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
const DAY = 86400000

export const clock = (t) =>
  new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// Liste des discussions : « 14:32 », « Hier », « mardi », « 21/11/2026 »
export function listTime(t) {
  const diff = (startOfDay(Date.now()) - startOfDay(t)) / DAY
  if (diff < 1) return clock(t)
  if (diff < 2) return 'Hier'
  if (diff < 7) return new Date(t).toLocaleDateString('fr-FR', { weekday: 'long' })
  return new Date(t).toLocaleDateString('fr-FR')
}

// Séparateur de jour dans une discussion
export function dayLabel(t) {
  const diff = (startOfDay(Date.now()) - startOfDay(t)) / DAY
  if (diff < 1) return "Aujourd'hui"
  if (diff < 2) return 'Hier'
  return new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

export const sameDay = (a, b) => startOfDay(a) === startOfDay(b)
