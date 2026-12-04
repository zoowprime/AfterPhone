/* Fil d'actualité : bulles de stories + publications de TOUS les comptes */

import { useRef, useState } from 'react'
import * as service from './snapmaticService'
import { Avatar, FeedMedia, timeAgo } from './SnapParts'
import { BookmarkIcon, CommentIcon, HeartIcon, MoreIcon, PlusIcon, SendIcon, TrashIcon } from './SnapIcons'

export function StoriesBar({ onOpenStories, onCreateStory }) {
  const me = service.getMe()
  const groups = service.getStoryGroups()
  const mine = groups.find((g) => g.userId === me.id)
  const others = groups.filter((g) => g.userId !== me.id)
  return (
    <div className="sm-stories-bar">
      <div className="sm-story-bubble">
        <span className="sm-story-me">
          <Avatar
            user={me}
            size={62}
            ring={mine ? (mine.seen ? 'seen' : 'new') : undefined}
            onClick={() => (mine ? onOpenStories(me.id) : onCreateStory())}
          />
          <button type="button" className="sm-story-add" onClick={onCreateStory} aria-label="Ajouter une story">
            <PlusIcon size={14} strokeWidth="3" />
          </button>
        </span>
        <span className="sm-story-name">Ta story</span>
      </div>
      {others.map((g) => {
        const user = service.getUser(g.userId)
        return (
          <div className="sm-story-bubble" key={g.userId}>
            <Avatar user={user} size={62} ring={g.seen ? 'seen' : 'new'} onClick={() => onOpenStories(g.userId)} />
            <span className="sm-story-name">{user?.username}</span>
          </div>
        )
      })}
    </div>
  )
}

export function PostCard({ post, onOpenUser, onOpenComments, onShare, notify }) {
  const me = service.meId()
  const author = service.getUser(post.authorId)
  const liked = post.likes.includes(me)
  const saved = post.saves.includes(me)
  const [burst, setBurst] = useState(0)
  const [menu, setMenu] = useState(false)
  const lastTap = useRef(0)

  // Double-tap sur la photo = j'aime
  const onMediaTap = () => {
    const t = Date.now()
    if (t - lastTap.current < 300) {
      if (!liked) service.toggleLike(post.id)
      setBurst((b) => b + 1)
    }
    lastTap.current = t
  }

  const likeNames = post.likes.slice(-1).map((id) => service.getUser(id)?.username).filter(Boolean)

  return (
    <article className="sm-post">
      <header className="sm-post-head">
        <Avatar user={author} size={34} onClick={() => onOpenUser(post.authorId)} />
        <button type="button" className="sm-post-author" onClick={() => onOpenUser(post.authorId)}>
          <strong>{author?.username}</strong>
          <small>{timeAgo(post.createdAt)}</small>
        </button>
        {post.authorId === me && (
          <button type="button" className="sm-icon-btn" onClick={() => setMenu(!menu)} aria-label="Options">
            <MoreIcon size={20} />
          </button>
        )}
        {menu && (
          <div className="sm-pop-menu">
            <button
              type="button"
              className="is-danger"
              onClick={() => {
                service.deletePost(post.id)
                notify('Publication supprimée')
              }}
            >
              <TrashIcon size={16} /> Supprimer
            </button>
          </div>
        )}
      </header>

      <div className="sm-post-media" onClick={onMediaTap}>
        <FeedMedia media={post.media} />
        {burst > 0 && (
          <span key={burst} className="sm-heart-burst">
            <HeartIcon size={96} filled />
          </span>
        )}
      </div>

      <div className="sm-post-actions">
        <button
          type="button"
          className={`sm-icon-btn ${liked ? 'is-liked' : ''}`}
          onClick={() => service.toggleLike(post.id)}
          aria-label="J'aime"
        >
          <HeartIcon size={26} filled={liked} />
        </button>
        <button type="button" className="sm-icon-btn" onClick={() => onOpenComments(post.id)} aria-label="Commenter">
          <CommentIcon size={25} />
        </button>
        <button type="button" className="sm-icon-btn" onClick={() => onShare(post)} aria-label="Envoyer">
          <SendIcon size={24} />
        </button>
        <span className="sm-flex" />
        <button
          type="button"
          className={`sm-icon-btn ${saved ? 'is-saved' : ''}`}
          onClick={() => {
            service.toggleSave(post.id)
            notify(saved ? 'Retiré des enregistrements' : 'Enregistré dans tes favoris')
          }}
          aria-label="Enregistrer"
        >
          <BookmarkIcon size={25} filled={saved} />
        </button>
      </div>

      <div className="sm-post-text">
        {post.likes.length > 0 && (
          <p className="sm-likes">
            {post.likes.length === 1 && likeNames[0]
              ? <>Aimé par <strong>{likeNames[0]}</strong></>
              : <><strong>{post.likes.length}</strong> mentions J’aime</>}
          </p>
        )}
        {post.caption && (
          <p>
            <button type="button" className="sm-inline-name" onClick={() => onOpenUser(post.authorId)}>
              {author?.username}
            </button>{' '}
            {post.caption}
          </p>
        )}
        {post.comments.length > 0 ? (
          <button type="button" className="sm-muted-link" onClick={() => onOpenComments(post.id)}>
            Voir {post.comments.length > 1 ? `les ${post.comments.length} commentaires` : 'le commentaire'}
          </button>
        ) : (
          <button type="button" className="sm-muted-link" onClick={() => onOpenComments(post.id)}>
            Ajouter un commentaire…
          </button>
        )}
      </div>
    </article>
  )
}

export function CommentsSheet({ postId, onOpenUser, close }) {
  const post = service.getPost(postId)
  const me = service.getMe()
  const [text, setText] = useState('')
  if (!post) return <p className="sm-empty">Publication supprimée.</p>
  const send = (e) => {
    e.preventDefault()
    service.addComment(postId, text)
    setText('')
  }
  return (
    <div className="sm-sheet-body">
      <h3 className="sm-sheet-title">Commentaires</h3>
      <div className="sm-sheet-scroll">
        {post.comments.length === 0 && <p className="sm-empty">Sois le premier à commenter ✨</p>}
        {post.comments.map((c) => {
          const author = service.getUser(c.authorId)
          return (
            <div className="sm-comment" key={c.id}>
              <Avatar
                user={author}
                size={32}
                onClick={() => {
                  close()
                  onOpenUser(c.authorId)
                }}
              />
              <p>
                <strong>{author?.username}</strong> <small>{timeAgo(c.createdAt)}</small>
                <br />
                {c.text}
              </p>
              {c.authorId === me.id && (
                <button
                  type="button"
                  className="sm-icon-btn is-small"
                  onClick={() => service.deleteComment(postId, c.id)}
                  aria-label="Supprimer le commentaire"
                >
                  <TrashIcon size={15} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <form className="sm-compose-row" onSubmit={send}>
        <Avatar user={me} size={32} />
        <input
          className="sm-input"
          placeholder={`Commenter en tant que ${me.username}…`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
        />
        <button type="submit" className="sm-text-btn" disabled={!text.trim()}>
          Publier
        </button>
      </form>
    </div>
  )
}
