/* Profil : création (premier lancement), modification, page d'un compte */

import { useRef, useState } from 'react'
import { getMyCard, imageFileToAvatar } from '../Phone/phoneService'
import { getAvatarConfig } from '../Settings/settingsService'
import { avatarToPng } from '../Settings/avatar'
import * as service from './snapmaticService'
import { Avatar, Media, storyRing } from './SnapParts'
import { BackIcon, BookmarkIcon, GridIcon, PlayIcon } from './SnapIcons'

/* ---------- Formulaire de profil (création ou modification) ---------- */

export function ProfileForm({ onDone, onCancel, notify }) {
  const existing = service.getMe()
  const card = getMyCard()
  const suggested = (card.firstName || '').toLowerCase().replace(/[^a-z0-9._]/g, '')
  const [username, setUsername] = useState(existing?.username || suggested)
  const [displayName, setDisplayName] = useState(
    existing?.displayName || `${card.firstName || ''} ${card.lastName || ''}`.trim(),
  )
  const [bio, setBio] = useState(existing?.bio || '')
  const [avatar, setAvatar] = useState(existing?.avatar || card.photo || null)
  const [photoMenu, setPhotoMenu] = useState(false)
  const fileRef = useRef(null)
  const error = username ? service.usernameError(username) : null

  const pickFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      setAvatar(await imageFileToAvatar(file))
    } catch {
      notify('Photo illisible')
    }
  }

  // Avatar dessiné dans Réglages (ou photo de « Ma fiche » dans Téléphone)
  const useSettingsAvatar = async () => {
    setPhotoMenu(false)
    const config = getAvatarConfig()
    if (config) setAvatar(await avatarToPng(config))
    else if (card.photo) setAvatar(card.photo)
    else notify('Crée d’abord ton avatar dans Réglages')
  }

  const save = (e) => {
    e.preventDefault()
    try {
      service.saveProfile({ username, displayName, bio, avatar })
      onDone()
    } catch (err) {
      notify(err.message)
    }
  }

  return (
    <form className="sm-profile-form" onSubmit={save}>
      <div className="sm-form-head">
        {onCancel ? (
          <button type="button" className="sm-text-btn is-plain" onClick={onCancel}>Annuler</button>
        ) : <span />}
        <strong>{existing ? 'Modifier le profil' : 'Crée ton profil'}</strong>
        <button type="submit" className="sm-text-btn" disabled={!username || Boolean(error)}>
          {existing ? 'OK' : 'Go'}
        </button>
      </div>

      {!existing && (
        <div className="sm-welcome">
          <span className="sm-logo is-big">Snapmatic</span>
          <p>Partage tes meilleurs moments avec toute la ville.</p>
        </div>
      )}

      <div className="sm-form-photo">
        <Avatar user={{ username: username || '?', avatar }} size={96} />
        <button type="button" className="sm-text-btn" onClick={() => setPhotoMenu(!photoMenu)}>
          Changer la photo
        </button>
        {photoMenu && (
          <div className="sm-photo-menu">
            <button type="button" onClick={() => { setPhotoMenu(false); fileRef.current?.click() }}>
              Photo de la galerie / appareil
            </button>
            <button type="button" onClick={useSettingsAvatar}>Mon avatar (Réglages)</button>
            {avatar && (
              <button type="button" className="is-danger" onClick={() => { setAvatar(null); setPhotoMenu(false) }}>
                Supprimer la photo
              </button>
            )}
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
      </div>

      <label className="sm-field">
        <span>Nom d’utilisateur</span>
        <input
          className="sm-input"
          value={username}
          onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))}
          placeholder="ex. vice.runner"
          maxLength={20}
          autoCapitalize="off"
        />
        {username && error && <small className="sm-field-error">{error}</small>}
      </label>
      <label className="sm-field">
        <span>Nom</span>
        <input
          className="sm-input"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Ton nom affiché"
          maxLength={40}
        />
      </label>
      <label className="sm-field">
        <span>Bio</span>
        <textarea
          className="sm-input"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Parle un peu de toi…"
          maxLength={service.BIO_MAX}
          rows={3}
        />
        <small className="sm-field-count">{bio.length}/{service.BIO_MAX}</small>
      </label>
      <p className="sm-hint">Ton compte est lié à ton numéro {card.phone}.</p>
    </form>
  )
}

/* ---------- Grille de publications ---------- */

export function PostGrid({ posts, onOpenPost, empty }) {
  if (!posts.length) return <p className="sm-empty">{empty}</p>
  return (
    <div className="sm-grid">
      {posts.map((p) => (
        <button type="button" key={p.id} className="sm-grid-cell" onClick={() => onOpenPost(p.id)}>
          <Media media={p.media} autoPlay={false} />
          {p.media?.kind === 'video' && <PlayIcon size={18} className="sm-grid-badge" />}
        </button>
      ))}
    </div>
  )
}

/* ---------- Page d'un profil ---------- */

export function UserProfile({ userId, onBack, onOpenPost, onEdit, onMessage, onOpenStories }) {
  const me = service.meId()
  const user = service.getUser(userId)
  const [tab, setTab] = useState('posts')
  if (!user) return <p className="sm-empty">Compte introuvable.</p>
  const mine = userId === me
  const posts = tab === 'saved' && mine ? service.getSavedPosts() : service.getUserPosts(userId)
  const followers = service.getFollowers(userId).length
  const following = service.getFollowing(userId).length
  const iFollow = service.isFollowing(userId)
  const ring = storyRing(userId)

  return (
    <div className="sm-scroll">
      <div className="sm-topbar">
        {onBack ? (
          <button type="button" className="sm-icon-btn" onClick={onBack} aria-label="Retour">
            <BackIcon size={26} />
          </button>
        ) : <span />}
        <strong className="sm-topbar-title">{user.username}</strong>
        <span />
      </div>

      <section className="sm-profile-head">
        <Avatar user={user} size={86} ring={ring} onClick={ring ? () => onOpenStories(userId) : undefined} />
        <div className="sm-profile-stats">
          <span><strong>{service.getUserPosts(userId).length}</strong>publications</span>
          <span><strong>{followers}</strong>abonnés</span>
          <span><strong>{following}</strong>abonnements</span>
        </div>
      </section>
      <section className="sm-profile-bio">
        <strong>{user.displayName}</strong>
        {user.bio && <p>{user.bio}</p>}
        {user.seed && <small className="sm-demo-tag">Compte de démonstration</small>}
      </section>

      <div className="sm-profile-actions">
        {mine ? (
          <button type="button" className="sm-btn is-dark" onClick={onEdit}>Modifier le profil</button>
        ) : (
          <>
            <button
              type="button"
              className={`sm-btn ${iFollow ? 'is-dark' : 'is-hot'}`}
              onClick={() => service.toggleFollow(userId)}
            >
              {iFollow ? 'Abonné(e)' : 'Suivre'}
            </button>
            <button type="button" className="sm-btn is-dark" onClick={() => onMessage(userId)}>Message</button>
          </>
        )}
      </div>

      <div className="sm-profile-tabs">
        <button type="button" className={tab === 'posts' ? 'is-on' : ''} onClick={() => setTab('posts')} aria-label="Publications">
          <GridIcon size={22} />
        </button>
        {mine && (
          <button type="button" className={tab === 'saved' ? 'is-on' : ''} onClick={() => setTab('saved')} aria-label="Enregistrés">
            <BookmarkIcon size={22} />
          </button>
        )}
      </div>
      <PostGrid
        posts={posts}
        onOpenPost={onOpenPost}
        empty={tab === 'saved' ? 'Rien d’enregistré pour l’instant.' : 'Aucune publication.'}
      />
    </div>
  )
}
