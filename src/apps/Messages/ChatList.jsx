/* Liste des discussions (écran d'accueil de Messages) */

import { useState } from 'react'
import { SearchIcon } from '../Phone/PhoneIcons'
import { ComposeIcon, TicksIcon } from './MessagesIcons'
import { MsAvatar, contactFor, convTitle, listTime, nameFor } from './MessagesParts'

function preview(conv, contacts, me) {
  const last = conv.messages[conv.messages.length - 1]
  if (!last) return { text: conv.type === 'group' ? 'Groupe créé' : 'Nouvelle discussion' }
  if (last.from === 'system') return { text: last.text }
  if (last.from === me) return { text: last.text, mine: true, status: last.status }
  if (conv.type === 'group' || (conv.side === 'team' && last.from !== conv.number)) {
    return { text: `${nameFor(last.from, contacts)} : ${last.text}` }
  }
  return { text: last.text }
}

export default function ChatList({ conversations, contacts, me, onOpen, onCompose }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = q
    ? conversations.filter((c) => {
        const title = convTitle(c, contacts).toLowerCase()
        return title.includes(q) || (c.number || '').includes(q) || c.messages.some((m) => m.text.toLowerCase().includes(q))
      })
    : conversations

  return (
    <div className="ms-tab">
      <div className="ms-nav-row">
        <span />
        <button type="button" className="ms-icon-button" onClick={onCompose} aria-label="Nouvelle discussion">
          <ComposeIcon size={24} />
        </button>
      </div>
      <h1 className="ms-large-title">Discussions</h1>

      <label className="ms-search">
        <SearchIcon size={16} />
        <input
          type="search"
          placeholder="Rechercher"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>

      {conversations.length === 0 ? (
        <div className="ms-empty">
          <p>Aucune discussion</p>
          <span>Touchez le crayon pour écrire à un contact, à un numéro 555 ou créer un groupe.</span>
          <button type="button" className="ms-pill-button" onClick={onCompose}>
            Nouvelle discussion
          </button>
        </div>
      ) : shown.length === 0 ? (
        <div className="ms-empty">
          <p>Aucun résultat</p>
        </div>
      ) : (
        <ul className="ms-list">
          {shown.map((conv) => {
            const last = preview(conv, contacts, me)
            const contact = conv.type === 'direct' || conv.side === 'team' ? contactFor(conv.number, contacts) : null
            return (
              <li key={conv.id}>
                <button type="button" className="ms-chat-row" onClick={() => onOpen(conv.id)}>
                  <MsAvatar conv={conv} contact={contact} size={52} />
                  <span className="ms-chat-row-text">
                    <span className="ms-chat-row-top">
                      <span className="ms-chat-row-name">
                        {convTitle(conv, contacts)}
                        {conv.side === 'team' && ` (${conv.service.name})`}
                      </span>
                      <span className={`ms-chat-row-time ${conv.unread ? 'is-unread' : ''}`}>
                        {listTime(conv.updatedAt)}
                      </span>
                    </span>
                    <span className="ms-chat-row-bottom">
                      <span className="ms-chat-row-preview">
                        {last.mine && (
                          <span className={`ms-ticks ${last.status === 'read' ? 'is-delivered' : ''}`}>
                            <TicksIcon double={last.status !== 'sent'} />
                          </span>
                        )}
                        {last.text}
                      </span>
                      {conv.unread > 0 && <span className="ms-badge">{conv.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
