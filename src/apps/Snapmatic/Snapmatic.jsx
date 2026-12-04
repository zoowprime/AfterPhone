/* =========================================
   APP SNAPMATIC
   Réseau social façon « ville au coucher de soleil » :
   fil (tout le monde), stories, instantanés, notes, messages privés.
   Onglets en bas ; profils / publications / discussions glissent depuis
   la droite ; créer / commentaires / notes montent du bas.
   Les données passent par snapmaticService.js (serveur AfterBot, partagé entre joueurs).
   ========================================= */

import { useCallback, useEffect, useState } from 'react'
import './Snapmatic.css'
import * as service from './snapmaticService'
import { Avatar, Page, PeoplePicker, Sheet } from './SnapParts'
import { ChatIcon, HomeIcon, PlusIcon, SearchIcon, BoltIcon, BackIcon } from './SnapIcons'
import { CommentsSheet, PostCard, StoriesBar } from './Feed'
import { PostGrid, ProfileForm, UserProfile } from './Profile'
import Composer from './Composer'
import StoryViewer from './StoryViewer'
import Inbox, { NewChatSheet, NoteSheet, SnapViewer } from './Inbox'
import { ChatInfo, ChatView } from './Chat'

/* ---------- Explorer : chercher des comptes + toutes les publications ---------- */

function Explore({ onOpenUser, onOpenPost }) {
  const [query, setQuery] = useState('')
  const users = service.searchUsers(query)
  return (
    <div className="sm-scroll">
      <div className="sm-search-bar">
        <SearchIcon size={18} />
        <input placeholder="Rechercher un compte" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {query ? (
        users.map((u) => (
          <div key={u.id} className="sm-person-row">
            <Avatar user={u} size={44} onClick={() => onOpenUser(u.id)} />
            <button type="button" className="sm-person-names" onClick={() => onOpenUser(u.id)}>
              <strong>{u.username}</strong>
              <small>{u.displayName}</small>
            </button>
            <button
              type="button"
              className={`sm-btn is-small ${service.isFollowing(u.id) ? 'is-dark' : 'is-hot'}`}
              onClick={() => service.toggleFollow(u.id)}
            >
              {service.isFollowing(u.id) ? 'Abonné(e)' : 'Suivre'}
            </button>
          </div>
        ))
      ) : (
        <>
          <h4 className="sm-info-label">Comptes à découvrir</h4>
          <div className="sm-suggest-row">
            {users.map((u) => (
              <div key={u.id} className="sm-suggest-card">
                <Avatar user={u} size={58} onClick={() => onOpenUser(u.id)} />
                <strong>{u.username}</strong>
                <button
                  type="button"
                  className={`sm-btn is-small ${service.isFollowing(u.id) ? 'is-dark' : 'is-hot'}`}
                  onClick={() => service.toggleFollow(u.id)}
                >
                  {service.isFollowing(u.id) ? 'Abonné(e)' : 'Suivre'}
                </button>
              </div>
            ))}
          </div>
          <PostGrid posts={service.getFeed()} onOpenPost={onOpenPost} empty="Rien à explorer." />
        </>
      )}
      {query && !users.length && <p className="sm-empty">Aucun compte trouvé.</p>}
    </div>
  )
}

/* ---------- Partager une publication en message privé ---------- */

function ShareSheet({ post, close, notify }) {
  const [to, setTo] = useState([])
  return (
    <div className="sm-sheet-body">
      <div className="sm-form-head">
        <button type="button" className="sm-text-btn is-plain" onClick={close}>Annuler</button>
        <strong>Envoyer à…</strong>
        <button
          type="button"
          className="sm-text-btn"
          disabled={!to.length}
          onClick={async () => {
            close()
            try {
              for (const id of to) {
                const conv = await service.openDirect(id)
                await service.sendMessage(conv.id, { postRef: { postId: post.id } })
              }
              notify('Publication envoyée')
            } catch (err) {
              notify(err.message)
            }
          }}
        >
          Envoyer
        </button>
      </div>
      <div className="sm-sheet-scroll">
        <PeoplePicker selected={to} onChange={setTo} />
      </div>
    </div>
  )
}

/* ---------- Application ---------- */

function Snapmatic({ onStatusBarLight }) {
  const [, setVersion] = useState(0)
  const [tab, setTab] = useState('feed')
  const [pages, setPages] = useState([]) // [{ key, type, id, leaving }]
  const [sheet, setSheet] = useState(null)
  const [story, setStory] = useState(null) // { userIds, start }
  const [snapId, setSnapId] = useState(null)
  const [toast, setToast] = useState(null)

  // Relit l'écran à chaque changement (le serveur prévient en direct)
  useEffect(() => {
    const off = service.subscribe(() => setVersion((v) => v + 1))
    service.loadSnap().catch((err) => setToast({ text: err.message, id: Date.now() }))
    return off
  }, [])

  // Une app sombre : barre d'état en blanc
  useEffect(() => {
    onStatusBarLight?.(true)
    return () => onStatusBarLight?.(false)
  }, [onStatusBarLight])

  const notify = useCallback((text) => setToast({ text, id: Date.now() }), [])
  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(id)
  }, [toast])

  const me = service.getMe()

  /* ---------- Navigation ---------- */

  const push = (type, id) => setPages((p) => [...p, { key: `${Date.now()}${Math.random()}`, type, id }])
  const popTop = () =>
    setPages((p) => p.map((page, i) => (i === p.length - 1 ? { ...page, leaving: true } : page)))
  const removePage = (key) => setPages((p) => p.filter((page) => page.key !== key))

  const openUser = (id) => push('user', id)
  const openPost = (id) => push('post', id)
  const openChat = (id) => push('chat', id)
  const message = (userId) =>
    service.openDirect(userId).then(
      (conv) => openChat(conv.id),
      (err) => notify(err.message),
    )

  const switchTab = (next) => {
    setPages([])
    setTab(next)
  }

  const openStories = (startUserId) => {
    const userIds = service.getStoryGroups().map((g) => g.userId)
    if (userIds.includes(startUserId)) setStory({ userIds, start: startUserId })
  }

  const openComposer = (mode = 'post', to = []) => setSheet({ type: 'composer', mode, to })

  /* ---------- Premier lancement : créer son profil ---------- */

  if (!service.isLoaded()) {
    return (
      <div className="sm-app">
        <div className="sm-scroll sm-loading">Chargement…</div>
        {toast && <div key={toast.id} className="sm-toast">{toast.text}</div>}
      </div>
    )
  }

  if (!me) {
    return (
      <div className="sm-app">
        <div className="sm-scroll is-onboarding">
          <ProfileForm onDone={() => setVersion((v) => v + 1)} notify={notify} />
        </div>
        {toast && <div key={toast.id} className="sm-toast">{toast.text}</div>}
      </div>
    )
  }

  const unread = service.unreadCount()

  /* ---------- Rendu des pages empilées ---------- */

  const renderPage = (page) => {
    const back = popTop
    switch (page.type) {
      case 'user':
        return (
          <UserProfile
            userId={page.id}
            onBack={back}
            onOpenPost={openPost}
            onEdit={() => setSheet({ type: 'editProfile' })}
            onMessage={message}
            onOpenStories={openStories}
          />
        )
      case 'post': {
        const post = service.getPost(page.id)
        return (
          <div className="sm-scroll">
            <div className="sm-topbar">
              <button type="button" className="sm-icon-btn" onClick={back} aria-label="Retour">
                <BackIcon size={26} />
              </button>
              <strong className="sm-topbar-title">Publication</strong>
              <span />
            </div>
            {post ? (
              <PostCard
                post={post}
                onOpenUser={openUser}
                onOpenComments={(id) => setSheet({ type: 'comments', postId: id })}
                onShare={(p) => setSheet({ type: 'share', post: p })}
                notify={notify}
              />
            ) : (
              <p className="sm-empty">Publication supprimée.</p>
            )}
          </div>
        )
      }
      case 'chat':
        return (
          <ChatView
            convId={page.id}
            onBack={back}
            onInfo={() => push('chatInfo', page.id)}
            onOpenUser={openUser}
            onOpenPost={openPost}
            notify={notify}
          />
        )
      case 'chatInfo':
        return (
          <ChatInfo
            convId={page.id}
            onBack={back}
            onOpenUser={openUser}
            onAddMembers={() => setSheet({ type: 'newChat', addTo: page.id })}
            onLeft={() => setPages((p) => p.filter((x) => x.type !== 'chat' && x.type !== 'chatInfo'))}
            notify={notify}
          />
        )
      default:
        return null
    }
  }

  return (
    <div className="sm-app">
      <div className="sm-body">
        {tab === 'feed' && (
          <div className="sm-scroll">
            <div className="sm-topbar is-feed">
              <span className="sm-logo">Snapmatic</span>
              <span className="sm-flex" />
              <button type="button" className="sm-icon-btn" onClick={() => openComposer('snap')} aria-label="Envoyer un instantané">
                <BoltIcon size={24} />
              </button>
              <button type="button" className="sm-icon-btn sm-badge-host" onClick={() => switchTab('inbox')} aria-label="Messages">
                <ChatIcon size={24} />
                {unread > 0 && <span className="sm-badge">{unread}</span>}
              </button>
            </div>
            <StoriesBar onOpenStories={openStories} onCreateStory={() => openComposer('story')} />
            {service.getFeed().map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onOpenUser={openUser}
                onOpenComments={(id) => setSheet({ type: 'comments', postId: id })}
                onShare={(p) => setSheet({ type: 'share', post: p })}
                notify={notify}
              />
            ))}
            <p className="sm-empty">Tu es à jour ✨</p>
          </div>
        )}
        {tab === 'explore' && <Explore onOpenUser={openUser} onOpenPost={openPost} />}
        {tab === 'inbox' && (
          <Inbox
            onOpenChat={openChat}
            onNewChat={() => setSheet({ type: 'newChat' })}
            onEditNote={() => setSheet({ type: 'note' })}
            onOpenSnap={setSnapId}
            onSendSnap={() => openComposer('snap')}
            onOpenUser={openUser}
          />
        )}
        {tab === 'profile' && (
          <UserProfile
            userId={me.id}
            onOpenPost={openPost}
            onEdit={() => setSheet({ type: 'editProfile' })}
            onMessage={message}
            onOpenStories={openStories}
          />
        )}

        {pages.map((page) => (
          <Page key={page.key} leaving={page.leaving} onGone={() => removePage(page.key)}>
            {renderPage(page)}
          </Page>
        ))}
      </div>

      <nav className="sm-tabbar">
        <button type="button" className={tab === 'feed' ? 'is-on' : ''} onClick={() => switchTab('feed')} aria-label="Accueil">
          <HomeIcon size={26} />
        </button>
        <button type="button" className={tab === 'explore' ? 'is-on' : ''} onClick={() => switchTab('explore')} aria-label="Explorer">
          <SearchIcon size={26} />
        </button>
        <button type="button" className="sm-tab-create" onClick={() => openComposer('post')} aria-label="Créer">
          <PlusIcon size={24} strokeWidth="2.6" />
        </button>
        <button type="button" className={`sm-badge-host ${tab === 'inbox' ? 'is-on' : ''}`} onClick={() => switchTab('inbox')} aria-label="Messages">
          <ChatIcon size={26} />
          {unread > 0 && <span className="sm-badge">{unread}</span>}
        </button>
        <button type="button" className={`sm-tab-me ${tab === 'profile' ? 'is-on' : ''}`} onClick={() => switchTab('profile')} aria-label="Profil">
          <Avatar user={me} size={28} />
        </button>
      </nav>

      {sheet && (
        <Sheet key={sheet.type + (sheet.postId || '')} tall={sheet.type !== 'note'} onClosed={() => setSheet(null)}>
          {(close) => {
            if (sheet.type === 'composer') {
              return (
                <Composer
                  initialMode={sheet.mode}
                  initialTo={sheet.to}
                  close={close}
                  notify={notify}
                  onDone={(mode) => {
                    if (mode === 'post') switchTab('feed')
                    if (mode === 'snap') switchTab('inbox')
                  }}
                />
              )
            }
            if (sheet.type === 'comments') {
              return <CommentsSheet postId={sheet.postId} onOpenUser={openUser} close={close} />
            }
            if (sheet.type === 'note') return <NoteSheet close={close} notify={notify} />
            if (sheet.type === 'newChat') {
              return <NewChatSheet close={close} onCreated={openChat} notify={notify} addTo={sheet.addTo} />
            }
            if (sheet.type === 'share') return <ShareSheet post={sheet.post} close={close} notify={notify} />
            if (sheet.type === 'editProfile') {
              return (
                <div className="sm-sheet-scroll">
                  <ProfileForm onDone={() => { close(); notify('Profil mis à jour') }} onCancel={close} notify={notify} />
                </div>
              )
            }
            return null
          }}
        </Sheet>
      )}

      {story && (
        <StoryViewer
          userIds={story.userIds}
          startUserId={story.start}
          onClose={() => setStory(null)}
          onOpenUser={openUser}
          notify={notify}
        />
      )}

      {snapId && <SnapViewer snapId={snapId} onClose={() => setSnapId(null)} />}

      {toast && <div key={toast.id} className="sm-toast">{toast.text}</div>}
    </div>
  )
}

export default Snapmatic
