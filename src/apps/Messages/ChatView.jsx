/* Une discussion : en-tête, bulles sur fond doodle, barre de saisie */

import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeftIcon } from '../Phone/PhoneIcons'
import { chatWallpaper } from './chatWallpaper'
import { SendIcon, SpotIcon, TicksIcon } from './MessagesIcons'
import SpotCard from './SpotCard'
import {
  MsAvatar,
  clock,
  contactFor,
  convTitle,
  dayLabel,
  nameFor,
  sameDay,
  senderColor,
} from './MessagesParts'

function subtitle(conv, contacts) {
  if (conv.side === 'citizen') return `Numéro de service ${conv.number}`
  if (conv.side === 'team') return `Message au ${conv.service.number}, visible par toute l’équipe`
  if (conv.type === 'direct') {
    return contactFor(conv.number, contacts) ? conv.number : 'Toucher pour les infos'
  }
  const names = conv.members.map((n) => nameFor(n, contacts))
  return ['Vous', ...names].join(', ')
}

export default function ChatView({ conv, contacts, me, unreadElsewhere, onBack, onOpenInfo, onSend, onPickSpot, onOpenSpot }) {
  const [draft, setDraft] = useState('')
  const scrollRef = useRef(null)
  const inputRef = useRef(null)

  // Reste collé en bas quand un message arrive
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [conv.messages.length])

  const send = () => {
    if (!draft.trim()) return
    onSend(draft)
    setDraft('')
    inputRef.current?.focus()
  }

  const contact = conv.type === 'direct' || conv.side === 'team' ? contactFor(conv.number, contacts) : null
  const isGroup = conv.type === 'group'
  // Numéro de service, côté équipe : les réponses des collègues sont du même côté que les miennes, avec leur nom
  const team = conv.side === 'team'

  return (
    <div className="ms-chat">
      <header className="ms-chat-header">
        <button type="button" className="ms-back" onClick={onBack} aria-label="Retour aux discussions">
          <ChevronLeftIcon size={22} />
          {unreadElsewhere > 0 && <span className="ms-back-count">{unreadElsewhere}</span>}
        </button>
        <button type="button" className="ms-chat-header-who" onClick={onOpenInfo}>
          <MsAvatar conv={conv} contact={contact} size={36} />
          <span className="ms-chat-header-text">
            <span className="ms-chat-header-name">{convTitle(conv, contacts)}</span>
            <span className="ms-chat-header-sub">{subtitle(conv, contacts)}</span>
          </span>
        </button>
      </header>

      <div className="ms-chat-scroll" ref={scrollRef} style={{ backgroundImage: chatWallpaper }}>
        <div className="ms-chat-notice">
          {conv.type === 'service' ? `🔒 Toute l’équipe ${team ? '' : `de ${conv.service.name} `}lit cette discussion.` : '🔒 Messages privés entre joueurs d\'After Story.'}
        </div>

        {conv.messages.map((m, i) => {
          const prev = conv.messages[i - 1]
          const next = conv.messages[i + 1]
          const newDay = !prev || !sameDay(prev.at, m.at)
          const day = newDay && <div className="ms-day">{dayLabel(m.at)}</div>

          if (m.from === 'system') {
            return (
              <Fragment key={m.id}>
                {day}
                <div className="ms-system">{/* Le numéro est remplacé par le nom du contact s'il est enregistré */}
                  {m.number ? m.text.replace(m.number, nameFor(m.number, contacts)) : m.text}</div>
              </Fragment>
            )
          }

          const mine = team ? m.from !== conv.number : m.from === me
          // Une « queue » de bulle seulement sur le premier message d'une série
          const firstOfRun = newDay || !prev || prev.from !== m.from
          const lastOfRun = !next || next.from !== m.from || !sameDay(next.at, m.at)
          return (
            <Fragment key={m.id}>
              {day}
              <div className={`ms-bubble-row ${mine ? 'is-mine' : ''} ${lastOfRun ? 'is-last' : ''}`}>
                <div className={`ms-bubble ${firstOfRun ? 'has-tail' : ''} ${m.spot ? 'is-spot' : ''}`}>
                  {((isGroup && !mine) || (team && mine && m.from !== me)) && firstOfRun && (
                    <span className="ms-bubble-sender" style={{ color: senderColor(m.from) }}>
                      {nameFor(m.from, contacts)}
                    </span>
                  )}
                  {m.spot ? (
                    <SpotCard spot={m.spot} onOpen={() => onOpenSpot(m)} />
                  ) : (
                    <span className="ms-bubble-text">{m.text}</span>
                  )}
                  <span className="ms-bubble-meta">
                    {clock(m.at)}
                    {m.from === me && (
                      <span className={`ms-ticks ${m.status === 'read' ? 'is-delivered' : ''}`}>
                        <TicksIcon double={m.status !== 'sent'} />
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </Fragment>
          )
        })}
      </div>

      <form
        className="ms-composer"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <button type="button" className="ms-add-spot" onClick={onPickSpot} aria-label="Envoyer un point GPS" title="Envoyer un point GPS">
          <SpotIcon size={25} />
        </button>
        <input
          ref={inputRef}
          className="ms-composer-input"
          placeholder="Message"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
          enterKeyHint="send"
        />
        <button type="submit" className="ms-send" disabled={!draft.trim()} aria-label="Envoyer">
          <SendIcon size={19} />
        </button>
      </form>
    </div>
  )
}
