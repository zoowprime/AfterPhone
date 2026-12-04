/* Petits morceaux partagés par les écrans de Snapmatic :
   avatar, photo/vidéo, dates, pages qui glissent, feuilles du bas. */

import { useEffect, useRef, useState } from 'react'
import { cachedMediaUrl, mediaUrl } from './mediaStore'
import * as service from './snapmaticService'
import { artUrl } from './seed'
import { CameraIcon, ImageIcon, SoundIcon } from './SnapIcons'

/* ---------- Dates ---------- */

export function timeAgo(at) {
  const s = Math.max(0, (Date.now() - at) / 1000)
  if (s < 60) return 'à l’instant'
  if (s < 3600) return `${Math.floor(s / 60)} min`
  if (s < 86400) return `${Math.floor(s / 3600)} h`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} j`
  return new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/* ---------- Avatar ---------- */

// ring : 'new' (story pas vue), 'seen' (story vue) ou rien
export function Avatar({ user, size = 40, ring, onClick }) {
  const initial = (user?.username || '?')[0].toUpperCase()
  const content = (
    <span className="sm-avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {user?.avatar ? <img src={user.avatar} alt="" /> : initial}
    </span>
  )
  const wrapped = ring ? <span className={`sm-ring is-${ring}`}>{content}</span> : content
  if (!onClick) return wrapped
  return (
    <button type="button" className="sm-avatar-button" onClick={onClick} aria-label={`Profil de ${user?.username}`}>
      {wrapped}
    </button>
  )
}

export function storyRing(userId) {
  const group = service.getStoryGroups().find((g) => g.userId === userId)
  if (!group) return undefined
  return group.seen ? 'seen' : 'new'
}

/* ---------- Photo ou vidéo ---------- */

// Adresse affichable d'un média (image de démo directe, ou fichier rangé dans IndexedDB)
export function useMediaUrl(media) {
  const id = media?.art || media?.src ? null : media?.id
  const [loaded, setLoaded] = useState({ id: null, url: null })
  useEffect(() => {
    if (!id || cachedMediaUrl(id)) return undefined
    let alive = true
    mediaUrl(id).then((url) => alive && setLoaded({ id, url }))
    return () => {
      alive = false
    }
  }, [id])
  if (!media) return null
  if (media.art) return artUrl(media.art)
  if (media.src) return media.src
  return cachedMediaUrl(id) || (loaded.id === id ? loaded.url : null)
}

export function Media({ media, className = '', autoPlay = true, sound = false, loop = true, onEnded, onLoaded, videoRef }) {
  const url = useMediaUrl(media)
  if (!media) return <div className={`sm-media sm-media-gone ${className}`}>Média expiré</div>
  if (!url) return <div className={`sm-media sm-media-loading ${className}`} />
  if (media.kind === 'video') {
    return (
      <video
        ref={videoRef}
        className={`sm-media ${className}`}
        src={url}
        autoPlay={autoPlay}
        muted={!sound}
        loop={loop}
        playsInline
        onEnded={onEnded}
        onLoadedMetadata={onLoaded}
      />
    )
  }
  return <img className={`sm-media ${className}`} src={url} alt="" onLoad={onLoaded} draggable="false" />
}

// Vidéo du fil : coupée par défaut, toucher le haut-parleur pour le son
export function FeedMedia({ media, className }) {
  const [sound, setSound] = useState(false)
  return (
    <>
      <Media media={media} className={className} sound={sound} />
      {media?.kind === 'video' && (
        <button
          type="button"
          className="sm-sound-button"
          onClick={(e) => {
            e.stopPropagation()
            setSound(!sound)
          }}
          aria-label={sound ? 'Couper le son' : 'Activer le son'}
        >
          <SoundIcon size={16} muted={!sound} />
        </button>
      )}
    </>
  )
}

/* ---------- Choisir une photo/vidéo (galerie, appareil photo ou PC) ---------- */

export function MediaPickButtons({ onPick, accept = 'image/*,video/*', compact = false }) {
  const galleryRef = useRef(null)
  const cameraRef = useRef(null)
  const handle = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onPick(file)
  }
  return (
    <div className={`sm-pick ${compact ? 'is-compact' : ''}`}>
      <button type="button" className="sm-pick-button" onClick={() => galleryRef.current?.click()}>
        <ImageIcon size={compact ? 18 : 22} />
        <span>Galerie</span>
      </button>
      <button type="button" className="sm-pick-button" onClick={() => cameraRef.current?.click()}>
        <CameraIcon size={compact ? 18 : 22} />
        <span>Appareil photo</span>
      </button>
      <input ref={galleryRef} type="file" accept={accept} hidden onChange={handle} />
      {/* Sur téléphone, « capture » ouvre directement l'appareil photo */}
      <input ref={cameraRef} type="file" accept={accept} capture="environment" hidden onChange={handle} />
    </div>
  )
}

/* ---------- Page qui glisse depuis la droite ---------- */

export function Page({ leaving, onGone, className = '', children }) {
  return (
    <div
      className={`sm-page ${className} ${leaving ? 'is-leaving' : ''}`}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && leaving) onGone()
      }}
    >
      {children}
    </div>
  )
}

/* ---------- Feuille qui monte du bas. children reçoit close(). ---------- */

export function Sheet({ onClosed, tall = false, children }) {
  const [closing, setClosing] = useState(false)
  const close = () => setClosing(true)
  return (
    <div className={`sm-sheet-layer ${closing ? 'is-closing' : ''}`}>
      <div className="sm-sheet-backdrop" onClick={close} />
      <div
        className={`sm-sheet ${tall ? 'is-tall' : ''}`}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && closing) onClosed()
        }}
      >
        <span className="sm-sheet-grip" />
        {children(close)}
      </div>
    </div>
  )
}

/* ---------- Liste de personnes à cocher ---------- */

export function PeoplePicker({ selected, onChange, exclude = [] }) {
  const [query, setQuery] = useState('')
  const following = service.getFollowing()
  const people = service
    .searchUsers(query)
    .filter((u) => !exclude.includes(u.id))
    .sort((a, b) => Number(following.includes(b.id)) - Number(following.includes(a.id)))
  const toggle = (id) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  return (
    <div className="sm-people">
      <input
        className="sm-input"
        placeholder="Rechercher"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {people.map((u) => (
        <button type="button" key={u.id} className="sm-person-row" onClick={() => toggle(u.id)}>
          <Avatar user={u} size={42} />
          <span className="sm-person-names">
            <strong>{u.username}</strong>
            <small>{u.displayName}</small>
          </span>
          <span className={`sm-check ${selected.includes(u.id) ? 'is-on' : ''}`} />
        </button>
      ))}
      {!people.length && <p className="sm-empty">Personne trouvé.</p>}
    </div>
  )
}
