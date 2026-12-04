/* Discussion privée / de groupe + page d'infos (renommer, membres, fond d'écran) */

import { useEffect, useRef, useState } from 'react'
import * as service from './snapmaticService'
import { ConvAvatar, convTitle } from './Inbox'
import { Avatar, Media, MediaPickButtons, useMediaUrl } from './SnapParts'
import { BackIcon, ImageIcon, InfoIcon, SendIcon } from './SnapIcons'

/* Fonds prédéfinis (dégradés originaux) */
export const WALLPAPERS = [
  { id: 'night', label: 'Nuit', css: 'linear-gradient(180deg, #120a24 0%, #0b0716 100%)' },
  { id: 'sunset', label: 'Couchant', css: 'linear-gradient(180deg, #2b1055 0%, #7a2864 45%, #d5546a 80%, #f39a5d 100%)' },
  { id: 'ocean', label: 'Océan', css: 'linear-gradient(180deg, #021b33 0%, #0a4a7a 60%, #1590b8 100%)' },
  { id: 'neon', label: 'Néon', css: 'radial-gradient(circle at 20% 20%, #7b2ff7 0%, transparent 45%), radial-gradient(circle at 80% 70%, #ff2e88 0%, transparent 45%), #0d0820' },
  { id: 'palms', label: 'Palmiers', css: 'linear-gradient(180deg, #ff8a3d 0%, #ff2e88 55%, #3a0ca3 100%)' },
  { id: 'mint', label: 'Menthe', css: 'linear-gradient(180deg, #0f2027 0%, #1f5a4a 60%, #2c9a78 100%)' },
]

function useWallpaperStyle(wallpaper) {
  const url = useMediaUrl(wallpaper?.media)
  if (wallpaper?.media && url) return { backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
  const preset = WALLPAPERS.find((w) => w.id === wallpaper?.preset) || WALLPAPERS[0]
  return { background: preset.css }
}

function SharedPost({ postRef, onOpenPost }) {
  const post = service.getPost(postRef.postId)
  if (!post) return <span className="sm-bubble-note">Publication supprimée</span>
  const author = service.getUser(post.authorId)
  return (
    <button type="button" className="sm-shared-post" onClick={() => onOpenPost(post.id)}>
      <span className="sm-shared-head">
        <Avatar user={author} size={22} /> <strong>{author?.username}</strong>
      </span>
      <Media media={post.media} autoPlay={false} />
      {post.caption && <small>{post.caption}</small>}
    </button>
  )
}

export function ChatView({ convId, onBack, onInfo, onOpenUser, onOpenPost, notify }) {
  const conv = service.getConversation(convId)
  const me = service.meId()
  const [text, setText] = useState('')
  const [attach, setAttach] = useState(false)
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)
  const wallStyle = useWallpaperStyle(conv?.wallpaper)
  const count = conv?.messages.length

  useEffect(() => {
    service.markRead(convId)
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [convId, count])

  if (!conv) return <p className="sm-empty">Discussion introuvable.</p>
  const others = conv.members.filter((m) => m !== me)

  const send = (e) => {
    e.preventDefault()
    service.sendMessage(convId, { text })
    setText('')
  }

  const sendFile = async (file) => {
    setAttach(false)
    setBusy(true)
    try {
      await service.sendMediaMessage(convId, file)
    } catch (err) {
      notify(err.message)
    }
    setBusy(false)
  }

  return (
    <div className="sm-chat" style={wallStyle}>
      <div className="sm-topbar is-chat">
        <button type="button" className="sm-icon-btn" onClick={onBack} aria-label="Retour">
          <BackIcon size={26} />
        </button>
        <button
          type="button"
          className="sm-chat-title"
          onClick={() => (conv.type === 'group' ? onInfo() : onOpenUser(others[0]))}
        >
          <ConvAvatar conv={conv} size={32} />
          <span>
            <strong>{convTitle(conv)}</strong>
            <small>{conv.type === 'group' ? `${conv.members.length} membres` : service.getUser(others[0])?.displayName}</small>
          </span>
        </button>
        <button type="button" className="sm-icon-btn" onClick={onInfo} aria-label="Infos">
          <InfoIcon size={24} />
        </button>
      </div>

      <div className="sm-chat-scroll">
        {conv.messages.length === 0 && <p className="sm-empty">Dis bonjour 👋</p>}
        {conv.messages.map((m, i) => {
          const mine = m.authorId === me
          const author = service.getUser(m.authorId)
          const showName = conv.type === 'group' && !mine && conv.messages[i - 1]?.authorId !== m.authorId
          return (
            <div key={m.id} className={`sm-msg ${mine ? 'is-mine' : ''}`}>
              {showName && <span className="sm-msg-name">{author?.username}</span>}
              {m.storyRef && (
                <div className="sm-story-ref">
                  <small>{mine ? 'Tu as répondu à sa story' : 'A répondu à ta story'}</small>
                  <Media media={m.storyRef.media} autoPlay={false} />
                </div>
              )}
              {m.postRef && <SharedPost postRef={m.postRef} onOpenPost={onOpenPost} />}
              {m.media && (
                <div className="sm-msg-media">
                  <Media media={m.media} autoPlay={false} />
                </div>
              )}
              {m.text && <span className="sm-bubble">{m.text}</span>}
            </div>
          )
        })}
        <div ref={endRef} />
      </div>

      {attach && (
        <div className="sm-attach">
          <MediaPickButtons onPick={sendFile} compact />
        </div>
      )}
      <form className="sm-chat-input" onSubmit={send}>
        <button
          type="button"
          className="sm-icon-btn sm-round-btn"
          onClick={() => setAttach(!attach)}
          aria-label="Joindre une photo ou une vidéo"
          disabled={busy}
        >
          <ImageIcon size={20} />
        </button>
        <input
          className="sm-input"
          placeholder={busy ? 'Envoi…' : 'Message…'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
        />
        <button type="submit" className="sm-icon-btn" disabled={!text.trim()} aria-label="Envoyer">
          <SendIcon size={22} />
        </button>
      </form>
    </div>
  )
}

export function ChatInfo({ convId, onBack, onOpenUser, onAddMembers, onLeft, notify }) {
  const conv = service.getConversation(convId)
  const [name, setName] = useState(conv?.name || '')
  const fileRef = useRef(null)
  if (!conv) return null
  const me = service.meId()
  const isGroup = conv.type === 'group'

  const pickWallpaper = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      await service.setWallpaper(convId, null, file)
      notify('Fond de discussion changé')
    } catch (err) {
      notify(err.message)
    }
  }

  return (
    <div className="sm-scroll">
      <div className="sm-topbar">
        <button type="button" className="sm-icon-btn" onClick={onBack} aria-label="Retour">
          <BackIcon size={26} />
        </button>
        <strong className="sm-topbar-title">Détails</strong>
        <span />
      </div>

      <div className="sm-info-head">
        <ConvAvatar conv={conv} size={84} />
        {isGroup ? (
          <form
            className="sm-rename"
            onSubmit={(e) => {
              e.preventDefault()
              service.renameGroup(convId, name)
              notify('Groupe renommé')
            }}
          >
            <input className="sm-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            <button type="submit" className="sm-text-btn" disabled={!name.trim() || name === conv.name}>
              Renommer
            </button>
          </form>
        ) : (
          <strong>{convTitle(conv)}</strong>
        )}
      </div>

      <h4 className="sm-info-label">Fond de discussion</h4>
      <div className="sm-wallpapers">
        {WALLPAPERS.map((w) => (
          <button
            type="button"
            key={w.id}
            className={`sm-wall-swatch ${(conv.wallpaper?.preset || (!conv.wallpaper && 'night')) === w.id ? 'is-on' : ''}`}
            style={{ background: w.css }}
            onClick={() => service.setWallpaper(convId, { preset: w.id })}
          >
            <span>{w.label}</span>
          </button>
        ))}
        <button
          type="button"
          className={`sm-wall-swatch is-photo ${conv.wallpaper?.media ? 'is-on' : ''}`}
          onClick={() => fileRef.current?.click()}
        >
          <ImageIcon size={22} />
          <span>Ma photo</span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickWallpaper} />
      </div>

      <h4 className="sm-info-label">Membres</h4>
      <div className="sm-card-list">
        {conv.members.map((id) => {
          const user = service.getUser(id)
          return (
            <button type="button" key={id} className="sm-person-row" onClick={() => id !== me && onOpenUser(id)}>
              <Avatar user={user} size={40} />
              <span className="sm-person-names">
                <strong>{id === me ? `${user?.username || 'Moi'} (toi)` : user?.username}</strong>
                <small>{user?.displayName}</small>
              </span>
            </button>
          )
        })}
        {isGroup && (
          <button type="button" className="sm-list-action" onClick={onAddMembers}>+ Ajouter des membres</button>
        )}
      </div>

      <div className="sm-card-list">
        <button
          type="button"
          className="sm-list-action is-test"
          onClick={() => {
            service.simulateReply(convId)
            notify('Réponse simulée reçue')
          }}
        >
          Simuler une réponse (test)
        </button>
        <button
          type="button"
          className="sm-list-action is-danger"
          onClick={() => {
            service.leaveConversation(convId)
            notify(isGroup ? 'Tu as quitté le groupe' : 'Discussion supprimée')
            onLeft()
          }}
        >
          {isGroup ? 'Quitter le groupe' : 'Supprimer la discussion'}
        </button>
      </div>
    </div>
  )
}
