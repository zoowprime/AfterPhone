/* Messages : notes en haut, instantanés reçus, discussions privées et groupes */

import { useEffect, useState } from 'react'
import * as service from './snapmaticService'
import { Avatar, Media, PeoplePicker, timeAgo } from './SnapParts'
import { BoltIcon, CloseIcon, EditIcon, UsersIcon } from './SnapIcons'

export function convTitle(conv) {
  if (conv.type === 'group') return conv.name
  const other = conv.members.find((m) => m !== service.meId())
  return service.getUser(other)?.username || 'Inconnu'
}

export function ConvAvatar({ conv, size = 52 }) {
  const others = conv.members.filter((m) => m !== service.meId())
  if (conv.type === 'group') {
    return (
      <span className="sm-group-avatar" style={{ width: size, height: size }}>
        {others.slice(0, 2).map((id) => (
          <Avatar key={id} user={service.getUser(id)} size={size * 0.68} />
        ))}
        {others.length === 0 && <UsersIcon size={size * 0.5} />}
      </span>
    )
  }
  return <Avatar user={service.getUser(others[0])} size={size} />
}

function lastPreview(conv) {
  const last = conv.messages[conv.messages.length - 1]
  if (!last) return 'Nouvelle discussion'
  const who = last.authorId === service.meId() ? 'Toi : ' : ''
  if (last.storyRef) return `${who}a répondu à une story`
  if (last.postRef) return `${who}a partagé une publication`
  if (last.media) return `${who}${last.media.kind === 'video' ? 'Vidéo' : 'Photo'}`
  return `${who}${last.text}`
}

export default function Inbox({ onOpenChat, onNewChat, onEditNote, onOpenSnap, onSendSnap, onOpenUser }) {
  const me = service.getMe()
  const notes = service.getNotes()
  const myNote = notes.find((n) => n.userId === me.id)
  const otherNotes = notes.filter((n) => n.userId !== me.id)
  const snaps = service.getReceivedSnaps()
  const sent = service.getSentSnaps().slice(0, 3)
  const conversations = service.getConversations()

  return (
    <div className="sm-scroll">
      <div className="sm-topbar">
        <span />
        <strong className="sm-topbar-title">{me.username}</strong>
        <button type="button" className="sm-icon-btn" onClick={onNewChat} aria-label="Nouveau message">
          <EditIcon size={24} />
        </button>
      </div>

      {/* Notes : petite bulle de texte au-dessus de l'avatar, 24 h */}
      <div className="sm-notes-row">
        <button type="button" className="sm-note-item" onClick={onEditNote}>
          <span className={`sm-note-bubble ${myNote ? '' : 'is-empty'}`}>{myNote ? myNote.text : 'Une pensée ?'}</span>
          <Avatar user={me} size={62} />
          <small>Ta note</small>
        </button>
        {otherNotes.map((n) => {
          const user = service.getUser(n.userId)
          return (
            <button type="button" key={n.userId} className="sm-note-item" onClick={() => onOpenUser(n.userId)}>
              <span className="sm-note-bubble">{n.text}</span>
              <Avatar user={user} size={62} />
              <small>{user?.username}</small>
            </button>
          )
        })}
      </div>

      <div className="sm-section-head">
        <h3><BoltIcon size={16} /> Instantanés</h3>
        <span>
          <button type="button" className="sm-text-btn sm-test-btn" onClick={service.simulateIncomingSnap}>
            Simuler (test)
          </button>
          <button type="button" className="sm-text-btn" onClick={onSendSnap}>Envoyer</button>
        </span>
      </div>
      {snaps.length === 0 && sent.length === 0 && (
        <p className="sm-empty is-left">Aucun instantané. Ils ne s’affichent qu’aux personnes choisies, une seule fois.</p>
      )}
      {snaps.map((s) => {
        const from = service.getUser(s.fromId)
        const opened = s.openedBy.includes(me.id)
        return (
          <button
            type="button"
            key={s.id}
            className={`sm-snap-row ${opened ? 'is-opened' : ''}`}
            onClick={() => !opened && onOpenSnap(s.id)}
          >
            <Avatar user={from} size={44} />
            <span className="sm-person-names">
              <strong>{from?.username}</strong>
              <small>
                <span className="sm-snap-square" />
                {opened ? 'Ouvert' : 'Nouvel instantané · touche pour voir'} · {timeAgo(s.createdAt)}
              </small>
            </span>
          </button>
        )
      })}
      {sent.map((s) => (
        <div key={s.id} className="sm-snap-row is-sent">
          <span className="sm-snap-arrow">➤</span>
          <span className="sm-person-names">
            <strong>{s.toIds.map((id) => service.getUser(id)?.username).join(', ')}</strong>
            <small>Envoyé · {s.openedBy.length ? 'Ouvert' : 'Distribué'} · {timeAgo(s.createdAt)}</small>
          </span>
        </div>
      ))}

      <div className="sm-section-head">
        <h3>Messages</h3>
      </div>
      {conversations.length === 0 && <p className="sm-empty is-left">Aucune discussion.</p>}
      {conversations.map((c) => {
        const last = c.messages[c.messages.length - 1]
        return (
          <button type="button" key={c.id} className="sm-conv-row" onClick={() => onOpenChat(c.id)}>
            <ConvAvatar conv={c} />
            <span className="sm-person-names">
              <strong className={c.unread ? 'is-unread' : ''}>{convTitle(c)}</strong>
              <small className={c.unread ? 'is-unread' : ''}>
                {lastPreview(c)}
                {last ? ` · ${timeAgo(last.createdAt)}` : ''}
              </small>
            </span>
            {c.unread > 0 && <span className="sm-dot" />}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Écrire sa note ---------- */

export function NoteSheet({ close, notify }) {
  const current = service.getMyNote()
  const [text, setText] = useState(current?.text || '')
  return (
    <div className="sm-sheet-body is-short">
      <div className="sm-form-head">
        <button type="button" className="sm-text-btn is-plain" onClick={close}>Annuler</button>
        <strong>Nouvelle note</strong>
        <button
          type="button"
          className="sm-text-btn"
          disabled={!text.trim()}
          onClick={() => {
            service.setMyNote(text)
            notify('Note partagée pour 24 h')
            close()
          }}
        >
          Partager
        </button>
      </div>
      <div className="sm-note-editor">
        <span className="sm-note-bubble is-big">{text || 'Une pensée ?'}</span>
        <Avatar user={service.getMe()} size={80} />
        <input
          className="sm-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={service.NOTE_MAX}
          placeholder="Partage une pensée…"
          autoFocus
        />
        <small className="sm-hint">{text.length}/{service.NOTE_MAX} · visible par tout le monde pendant 24 h</small>
        {current && (
          <button
            type="button"
            className="sm-text-btn is-danger"
            onClick={() => {
              service.setMyNote('')
              notify('Note supprimée')
              close()
            }}
          >
            Supprimer la note
          </button>
        )}
      </div>
    </div>
  )
}

/* ---------- Nouvelle discussion (1 personne) ou groupe (2+) ---------- */

export function NewChatSheet({ close, onCreated, notify, addTo }) {
  const [selected, setSelected] = useState([])
  const [name, setName] = useState('')
  const existing = addTo ? service.getConversation(addTo) : null
  const isGroup = !existing && selected.length > 1

  const create = () => {
    try {
      if (existing) {
        service.addMembers(existing.id, selected)
        notify('Membres ajoutés')
        close()
        return
      }
      const conv = isGroup ? service.createGroup(selected, name) : service.openDirect(selected[0])
      close()
      onCreated(conv.id)
    } catch (err) {
      notify(err.message)
    }
  }

  return (
    <div className="sm-sheet-body">
      <div className="sm-form-head">
        <button type="button" className="sm-text-btn is-plain" onClick={close}>Annuler</button>
        <strong>{existing ? 'Ajouter des membres' : isGroup ? 'Nouveau groupe' : 'Nouveau message'}</strong>
        <button type="button" className="sm-text-btn" disabled={!selected.length} onClick={create}>
          {existing ? 'Ajouter' : 'Discuter'}
        </button>
      </div>
      {isGroup && (
        <input
          className="sm-input sm-group-name"
          placeholder="Nom du groupe"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
        />
      )}
      <div className="sm-sheet-scroll">
        <PeoplePicker selected={selected} onChange={setSelected} exclude={existing?.members || []} />
      </div>
    </div>
  )
}

/* ---------- Regarder un instantané (une seule fois) ---------- */

const SNAP_SECONDS = 10

export function SnapViewer({ snapId, onClose }) {
  const snap = service.getReceivedSnaps().find((s) => s.id === snapId)
  const [left, setLeft] = useState(SNAP_SECONDS)
  const from = service.getUser(snap?.fromId)
  const isVideo = snap?.media?.kind === 'video'

  // Quand on ferme, l'instantané est marqué « ouvert » et disparaît
  const finish = () => {
    if (snap) service.markSnapOpened(snap.id)
    onClose()
  }

  useEffect(() => {
    if (isVideo) return undefined
    if (left <= 0) {
      finish()
      return undefined
    }
    const id = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(id)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  if (!snap) return null
  return (
    <div className="sm-snap-viewer" onClick={finish}>
      <Media media={snap.media} loop={false} sound onEnded={finish} />
      <div className="sm-story-user is-snap">
        <Avatar user={from} size={32} />
        <strong>{from?.username}</strong>
        <small>{timeAgo(snap.createdAt)}</small>
        <span className="sm-flex" />
        {!isVideo && <span className="sm-snap-timer">{left}</span>}
        <CloseIcon size={24} />
      </div>
      {snap.caption && <p className="sm-story-caption">{snap.caption}</p>}
    </div>
  )
}
