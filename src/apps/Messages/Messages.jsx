/* =========================================
   APP MESSAGES
   Liste des discussions → discussion → infos (pages qui glissent),
   feuilles qui montent du bas pour « Nouvelle discussion » et « Ajouter ».
   Points GPS : SpotMap (choisir un endroit, ou voir celui qu'on a reçu).
   Les données passent par messagesService.js ; les contacts par phoneService.js.
   ========================================= */

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import './Messages.css'
import { getContacts, loadServices, saveContact } from '../Phone/phoneService'
import * as service from './messagesService'
import { nameFor } from './MessagesParts'
import ChatList from './ChatList'
import ChatView from './ChatView'
import ChatInfo from './ChatInfo'
import { AddMembersSheet, NewChatSheet, ShareSpotSheet } from './NewChat'

// La carte est lourde : chargée seulement quand on l'ouvre
const SpotMap = lazy(() => import('./SpotMap').catch(() => ({ default: SpotMapFailed })))
function SpotMapFailed({ onBack }) {
  return (
    <div className="ms-map-failed">
      <p>La carte ne se charge pas. Rechargez la page.</p>
      <button type="button" className="ms-pill-button" onClick={onBack}>
        Retour
      </button>
    </div>
  )
}

/* Page qui glisse depuis la droite ; leaving = elle repart, puis onGone() */
function Page({ leaving, onGone, className = '', children }) {
  return (
    <div
      className={`ms-page ${className} ${leaving ? 'is-leaving' : ''}`}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && leaving) onGone()
      }}
    >
      {children}
    </div>
  )
}

/* Feuille qui monte du bas. children reçoit close(). */
function Sheet({ onClosed, children }) {
  const [closing, setClosing] = useState(false)
  const close = () => setClosing(true)
  return (
    <div className={`ms-sheet-layer ${closing ? 'is-closing' : ''}`}>
      <div className="ms-sheet-backdrop" onClick={close} />
      <div
        className="ms-sheet"
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && closing) onClosed()
        }}
      >
        {children(close)}
      </div>
    </div>
  )
}

function Messages() {
  const me = service.myNumber()
  const [conversations, setConversations] = useState(service.getConversations)
  const [contacts, setContacts] = useState(getContacts)
  const [chatId, setChatId] = useState(null)
  const [chatLeaving, setChatLeaving] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [infoLeaving, setInfoLeaving] = useState(false)
  const [sheet, setSheet] = useState(null) // 'new' | 'addMembers' | 'share'
  const [shared, setShared] = useState(null) // point GPS venu de la carte du panel
  const [spotMap, setSpotMap] = useState(null) // { mode: 'pick' } ou { mode: 'view', spot, from }
  const [mapLeaving, setMapLeaving] = useState(false)
  const [toast, setToast] = useState(null)

  // Discussion affichée à l'écran : ses nouveaux messages sont lus directement
  const openChatRef = useRef(null)

  const refresh = useCallback(() => {
    if (openChatRef.current) service.markRead(openChatRef.current)
    setContacts(getContacts())
    setConversations(service.getConversations())
  }, [])

  const notify = useCallback((text) => setToast({ text, id: Date.now() }), [])

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(id)
  }, [toast])

  // Se met à jour dès qu'un message arrive (serveur en direct)
  useEffect(() => {
    const off = service.subscribe(refresh)
    service.loadConversations().catch((err) => notify(err.message))
    loadServices().catch(() => {})
    return off
  }, [refresh, notify])

  // Action envoyée au serveur : en cas d'erreur, petit message en bas
  const run = (promise, then) =>
    promise.then(
      (result) => {
        refresh()
        then?.(result)
      },
      (err) => notify(err.message),
    )

  const conv = conversations.find((c) => c.id === chatId) || null

  /* ---------- Navigation ---------- */

  const openChat = (id) => {
    openChatRef.current = id
    service.markRead(id)
    setConversations(service.getConversations())
    setChatLeaving(false)
    setInfoOpen(false)
    setSpotMap(null)
    setChatId(id)
  }

  const leaveChat = () => {
    openChatRef.current = null
    setChatLeaving(true)
  }

  const openNumber = async (number) => {
    try {
      const c = await service.openDirect(number)
      refresh()
      openChat(c.id)
      return true
    } catch (err) {
      notify(err.message)
      return false
    }
  }

  // Ouvert depuis la fiche d'un contact : on va directement dans la discussion
  useEffect(() => {
    const number = service.takePendingNumber()
    if (number) openNumber(number)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Point choisi sur la carte du panel : à qui l'envoyer ?
  useEffect(() => {
    const take = () => {
      const spot = service.takePendingSpot()
      if (!spot) return
      setShared(spot)
      setSheet('share')
    }
    take()
    return service.onShareSpot(take)
  }, [])

  const openMap = (next) => {
    setMapLeaving(false)
    setSpotMap(next)
  }

  // Envoie le point puis montre la discussion ; false si ça n'est pas parti
  const shareTo = async (id) => {
    try {
      await service.sendSpot(id, shared)
      refresh()
      openChat(id)
      return true
    } catch (err) {
      notify(err.message)
      return false
    }
  }

  const closeAll = () => {
    setSpotMap(null)
    openChatRef.current = null
    setChatId(null)
    setChatLeaving(false)
    setInfoOpen(false)
    setInfoLeaving(false)
  }

  const unreadElsewhere = conversations
    .filter((c) => c.id !== chatId)
    .reduce((sum, c) => sum + (c.unread || 0), 0)

  return (
    <div className="ms-app">
      <div className="ms-body">
        <div className="ms-scroll">
          <ChatList
            conversations={conversations}
            contacts={contacts}
            me={me}
            onOpen={openChat}
            onCompose={() => setSheet('new')}
          />
        </div>

        {conv && (
          <Page leaving={chatLeaving} onGone={closeAll}>
            <ChatView
              key={conv.id}
              conv={conv}
              contacts={contacts}
              me={me}
              unreadElsewhere={unreadElsewhere}
              onBack={leaveChat}
              onOpenInfo={() => {
                setInfoLeaving(false)
                setInfoOpen(true)
              }}
              onSend={(text) => run(service.sendMessage(conv.id, text))}
              onPickSpot={() => openMap({ mode: 'pick' })}
              onOpenSpot={(m) => openMap({ mode: 'view', spot: m.spot, from: m.from })}
            />
          </Page>
        )}

        {conv && infoOpen && (
          <Page
            className="ms-scroll is-grouped"
            leaving={infoLeaving}
            onGone={() => {
              setInfoOpen(false)
              setInfoLeaving(false)
            }}
          >
            <ChatInfo
              key={conv.id}
              conv={conv}
              contacts={contacts}
              me={me}
              onBack={() => setInfoLeaving(true)}
              onRename={(name) => run(service.renameGroup(conv.id, name))}
              onAddMembers={() => setSheet('addMembers')}
              onRemoveMember={(n) => run(service.removeMember(conv.id, n))}
              onSaveContact={(fullName) => {
                const [firstName, ...rest] = fullName.trim().split(/\s+/)
                saveContact({ firstName, lastName: rest.join(' '), phone: conv.number })
                refresh()
                notify('Contact enregistré')
              }}
              onDelete={() => run(service.deleteConversation(conv.id), closeAll)}
            />
          </Page>
        )}

        {conv && spotMap && (
          <Page className="is-map" leaving={mapLeaving} onGone={() => setSpotMap(null)}>
            <Suspense fallback={<p className="ms-map-wait">Ouverture de la carte…</p>}>
              <SpotMap
                mode={spotMap.mode}
                spot={spotMap.spot}
                sender={spotMap.mode === 'view' ? (spotMap.from === me ? 'Envoyé par vous' : `Envoyé par ${nameFor(spotMap.from, contacts)}`) : ''}
                onBack={() => setMapLeaving(true)}
                onSend={(spot) => {
                  setMapLeaving(true)
                  run(service.sendSpot(conv.id, spot))
                }}
              />
            </Suspense>
          </Page>
        )}
      </div>

      {sheet && (
        <Sheet key={sheet} onClosed={() => setSheet(null)}>
          {(close) =>
            sheet === 'share' ? (
              <ShareSpotSheet
                spot={shared}
                conversations={conversations}
                contacts={contacts}
                me={me}
                onCancel={close}
                onPickChat={async (id) => {
                  if (await shareTo(id)) close()
                }}
                onPickNumber={async (number) => {
                  try {
                    const c = await service.openDirect(number)
                    if (await shareTo(c.id)) close()
                  } catch (err) {
                    notify(err.message)
                  }
                }}
              />
            ) : sheet === 'new' ? (
              <NewChatSheet
                contacts={contacts}
                me={me}
                onNotify={notify}
                onCancel={close}
                onPickNumber={async (number) => {
                  if (await openNumber(number)) close()
                }}
                onCreateGroup={(name, numbers) =>
                  run(service.createGroup(name, numbers), (group) => {
                    openChat(group.id)
                    close()
                  })
                }
              />
            ) : (
              conv && (
                <AddMembersSheet
                  contacts={contacts}
                  me={me}
                  exclude={conv.members}
                  onNotify={notify}
                  onCancel={close}
                  onAdd={(numbers) => run(service.addMembers(conv.id, numbers), close)}
                />
              )
            )
          }
        </Sheet>
      )}

      {toast && (
        <div className="ms-toast" key={toast.id}>
          {toast.text}
        </div>
      )}
    </div>
  )
}

export default Messages
