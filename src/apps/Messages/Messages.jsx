/* =========================================
   APP MESSAGES
   Liste des discussions → discussion → infos (pages qui glissent),
   feuilles qui montent du bas pour « Nouvelle discussion » et « Ajouter ».
   Les données passent par messagesService.js ; les contacts par phoneService.js.
   ========================================= */

import { useCallback, useEffect, useRef, useState } from 'react'
import './Messages.css'
import { getContacts, saveContact } from '../Phone/phoneService'
import * as service from './messagesService'
import ChatList from './ChatList'
import ChatView from './ChatView'
import ChatInfo from './ChatInfo'
import { AddMembersSheet, NewChatSheet } from './NewChat'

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
  const [sheet, setSheet] = useState(null) // 'new' | 'addMembers'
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

  // Relit les données régulièrement (et quand un autre onglet écrit).
  // Avec le serveur, ce sera remplacé par une connexion en direct.
  useEffect(() => {
    const id = setInterval(refresh, 2000)
    window.addEventListener('storage', refresh)
    return () => {
      clearInterval(id)
      window.removeEventListener('storage', refresh)
    }
  }, [refresh])

  const conv = conversations.find((c) => c.id === chatId) || null

  /* ---------- Navigation ---------- */

  const openChat = (id) => {
    openChatRef.current = id
    service.markRead(id)
    setConversations(service.getConversations())
    setChatLeaving(false)
    setInfoOpen(false)
    setChatId(id)
  }

  const leaveChat = () => {
    openChatRef.current = null
    setChatLeaving(true)
  }

  const openNumber = (number) => {
    try {
      const c = service.openDirect(number)
      refresh()
      openChat(c.id)
      return true
    } catch (err) {
      notify(err.message)
      return false
    }
  }

  const closeAll = () => {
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
              onSend={(text) => {
                service.sendMessage(conv.id, text, refresh)
                refresh()
              }}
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
              onRename={(name) => {
                service.renameGroup(conv.id, name)
                refresh()
              }}
              onAddMembers={() => setSheet('addMembers')}
              onRemoveMember={(n) => {
                service.removeMember(conv.id, n)
                refresh()
              }}
              onSaveContact={(fullName) => {
                const [firstName, ...rest] = fullName.trim().split(/\s+/)
                saveContact({ firstName, lastName: rest.join(' '), phone: conv.number })
                refresh()
                notify('Contact enregistré')
              }}
              onSimulate={() => {
                service.simulateIncoming(conv.id)
                refresh()
                setInfoLeaving(true)
              }}
              onDelete={() => {
                service.deleteConversation(conv.id)
                closeAll()
                refresh()
              }}
            />
          </Page>
        )}
      </div>

      {sheet && (
        <Sheet key={sheet} onClosed={() => setSheet(null)}>
          {(close) =>
            sheet === 'new' ? (
              <NewChatSheet
                contacts={contacts}
                me={me}
                onNotify={notify}
                onCancel={close}
                onPickNumber={(number) => {
                  if (openNumber(number)) close()
                }}
                onCreateGroup={(name, numbers) => {
                  try {
                    const group = service.createGroup(name, numbers)
                    refresh()
                    openChat(group.id)
                    close()
                  } catch (err) {
                    notify(err.message)
                  }
                }}
              />
            ) : (
              conv && (
                <AddMembersSheet
                  contacts={contacts}
                  me={me}
                  exclude={conv.members}
                  onNotify={notify}
                  onCancel={close}
                  onAdd={(numbers) => {
                    service.addMembers(conv.id, numbers)
                    refresh()
                    close()
                  }}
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
