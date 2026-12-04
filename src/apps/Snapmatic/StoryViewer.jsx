/* Lecteur de stories plein écran : barres de progression, toucher à gauche/droite,
   j'aime, réponse (envoyée en message privé), « vu par » sur mes stories. */

import { useEffect, useState } from 'react'
import * as service from './snapmaticService'
import { Avatar, Media, timeAgo } from './SnapParts'
import { CloseIcon, HeartIcon, SendIcon, TrashIcon } from './SnapIcons'

const IMAGE_SECONDS = 5

export default function StoryViewer({ userIds, startUserId, onClose, onOpenUser, notify }) {
  const [userIdx, setUserIdx] = useState(Math.max(0, userIds.indexOf(startUserId)))
  const [storyIdx, setStoryIdx] = useState(0)
  const [duration, setDuration] = useState(null)
  const [reply, setReply] = useState('')
  const [typing, setTyping] = useState(false)
  const [holding, setHolding] = useState(false)
  const [showViewers, setShowViewers] = useState(false)
  const [closing, setClosing] = useState(false)

  const me = service.meId()
  const userId = userIds[userIdx]
  const user = service.getUser(userId)
  const stories = service.getStoryGroups().find((g) => g.userId === userId)?.stories || []
  const story = stories[Math.min(storyIdx, stories.length - 1)]
  const mine = userId === me
  const paused = typing || holding || showViewers || duration === null

  const close = () => setClosing(true)

  useEffect(() => {
    if (story) service.markStorySeen(story.id)
  }, [story?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Si le média ne charge pas (effacé, illisible), on avance quand même
  useEffect(() => {
    if (duration !== null) return undefined
    const id = setTimeout(() => setDuration(IMAGE_SECONDS), 4000)
    return () => clearTimeout(id)
  }, [duration, story?.id])

  const goTo = (u, s) => {
    setUserIdx(u)
    setStoryIdx(s)
    setDuration(null)
    setShowViewers(false)
  }

  const next = () => {
    if (storyIdx < stories.length - 1) goTo(userIdx, storyIdx + 1)
    else if (userIdx < userIds.length - 1) goTo(userIdx + 1, 0)
    else close()
  }
  const prev = () => {
    if (storyIdx > 0) goTo(userIdx, storyIdx - 1)
    else if (userIdx > 0) goTo(userIdx - 1, 0)
  }

  if (!story && !closing) {
    // Plus de story (supprimée) : on referme
    setTimeout(onClose, 0)
    return null
  }

  const sendReply = (e) => {
    e.preventDefault()
    if (!reply.trim()) return
    service.replyToStory(story.id, reply)
    setReply('')
    setTyping(false)
    notify('Réponse envoyée en message privé')
  }

  const liked = story?.likes.includes(me)

  return (
    <div
      className={`sm-story-viewer ${closing ? 'is-closing' : ''}`}
      onAnimationEnd={(e) => e.target === e.currentTarget && closing && onClose()}
    >
      {story && (
        <>
          <div className="sm-story-media">
            <Media
              key={story.id}
              media={story.media}
              loop={false}
              sound
              onLoaded={(e) => {
                const d = story.media?.kind === 'video' ? e.currentTarget.duration : IMAGE_SECONDS
                setDuration(Number.isFinite(d) && d > 0 ? d : IMAGE_SECONDS)
              }}
            />
          </div>

          {/* Zones à toucher : gauche = précédente, droite = suivante, appui long = pause */}
          <div
            className="sm-story-tap is-left"
            onClick={prev}
            onPointerDown={() => setHolding(true)}
            onPointerUp={() => setHolding(false)}
            onPointerLeave={() => setHolding(false)}
          />
          <div
            className="sm-story-tap is-right"
            onClick={next}
            onPointerDown={() => setHolding(true)}
            onPointerUp={() => setHolding(false)}
            onPointerLeave={() => setHolding(false)}
          />

          <div className="sm-story-top">
            <div className="sm-story-bars">
              {stories.map((s, i) => (
                <span key={s.id} className="sm-story-bar">
                  <span
                    key={`${s.id}-${i === storyIdx ? duration : 'x'}`}
                    className={`sm-story-fill ${i < storyIdx ? 'is-done' : ''} ${i === storyIdx && duration ? 'is-running' : ''}`}
                    style={{
                      animationDuration: `${duration || IMAGE_SECONDS}s`,
                      animationPlayState: paused ? 'paused' : 'running',
                    }}
                    onAnimationEnd={i === storyIdx ? next : undefined}
                  />
                </span>
              ))}
            </div>
            <div className="sm-story-user">
              <Avatar
                user={user}
                size={32}
                onClick={() => {
                  onClose()
                  onOpenUser(userId)
                }}
              />
              <strong>{user?.username}</strong>
              <small>{timeAgo(story.createdAt)}</small>
              <span className="sm-flex" />
              <button type="button" className="sm-icon-btn" onClick={close} aria-label="Fermer">
                <CloseIcon size={26} />
              </button>
            </div>
          </div>

          {story.caption && <p className="sm-story-caption">{story.caption}</p>}

          <div className="sm-story-bottom">
            {mine ? (
              <>
                <button type="button" className="sm-story-seen" onClick={() => setShowViewers(!showViewers)}>
                  👁 Vu par {story.viewers.filter((v) => v !== me).length} · ♥ {story.likes.length}
                </button>
                <span className="sm-flex" />
                <button
                  type="button"
                  className="sm-icon-btn"
                  aria-label="Supprimer la story"
                  onClick={() => {
                    service.deleteStory(story.id)
                    notify('Story supprimée')
                    if (stories.length > 1) setStoryIdx(Math.max(0, storyIdx - 1))
                  }}
                >
                  <TrashIcon size={24} />
                </button>
              </>
            ) : (
              <form className="sm-story-reply" onSubmit={sendReply}>
                <input
                  className="sm-input is-glass"
                  placeholder={`Répondre à ${user?.username}…`}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onFocus={() => setTyping(true)}
                  onBlur={() => setTyping(false)}
                  maxLength={300}
                />
                {reply.trim() ? (
                  <button type="submit" className="sm-icon-btn" aria-label="Envoyer">
                    <SendIcon size={24} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`sm-icon-btn ${liked ? 'is-liked' : ''}`}
                    onClick={() => service.toggleStoryLike(story.id)}
                    aria-label="J'aime la story"
                  >
                    <HeartIcon size={26} filled={liked} />
                  </button>
                )}
              </form>
            )}
          </div>

          {showViewers && mine && (
            <div className="sm-viewers">
              <strong>Vues</strong>
              {story.viewers.filter((v) => v !== me).length === 0 && (
                <p className="sm-empty">Personne pour l’instant (les faux comptes ne regardent pas).</p>
              )}
              {story.viewers
                .filter((v) => v !== me)
                .map((id) => {
                  const viewer = service.getUser(id)
                  return (
                    <div key={id} className="sm-person-row">
                      <Avatar user={viewer} size={36} />
                      <span className="sm-person-names"><strong>{viewer?.username}</strong></span>
                      {story.likes.includes(id) && <span className="is-liked">♥</span>}
                    </div>
                  )
                })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
