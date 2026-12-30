import { useEffect, useState } from 'react'
import { useNow } from '../system/clock'
import { formatMoney, getAccount, getTransactions, onBuckmeChange } from '../apps/Buckme/buckmeService'
import { getContacts } from '../apps/Phone/phoneService'
import { getConversations, subscribe } from '../apps/Messages/messagesService'
import { MsAvatar, contactFor, convTitle, listTime } from '../apps/Messages/MessagesParts'
import { appInfo } from '../system/homeApps'

/* =========================================
   WIDGETS DE L'ACCUEIL : horloge, Messages, Buckme
   Les mêmes données que les apps, à jour toutes seules.
   ========================================= */

function ClockWidget() {
  const now = useNow()
  const h = now.getHours() % 12
  const m = now.getMinutes()
  const s = now.getSeconds()
  const hand = (deg) => ({ transform: `rotate(${deg}deg)` })
  return (
    <div className="pad-widget pad-w-clock">
      <span className="pad-w-face" aria-hidden="true">
        {[12, 3, 6, 9].map((n) => <b key={n} className={`is-${n}`}>{n}</b>)}
        <i className="is-hour" style={hand(h * 30 + m / 2)} />
        <i className="is-minute" style={hand(m * 6 + s / 10)} />
        <i className="is-second" style={hand(s * 6)} />
      </span>
      <span className="pad-w-date">
        <small>{now.toLocaleDateString('fr-FR', { weekday: 'long' })}</small>
        <strong>{now.getDate()}</strong>
        <em>{now.toLocaleDateString('fr-FR', { month: 'long' })}</em>
      </span>
    </div>
  )
}

function MessagesWidget({ onOpen }) {
  const [conversations, setConversations] = useState(getConversations)
  useEffect(() => subscribe(() => setConversations(getConversations())), [])
  const contacts = getContacts()
  const shown = conversations.slice(0, 3)
  const unread = conversations.reduce((sum, c) => sum + (c.unread || 0), 0)
  return (
    <button type="button" className="pad-widget pad-w-messages" onClick={onOpen} aria-label="Ouvrir Messages">
      <span className="pad-w-head">
        <img src={appInfo('messages').icon} alt="" />
        Messages
        {unread > 0 && <b>{unread}</b>}
      </span>
      {shown.length === 0 && <span className="pad-w-empty">Tes discussions apparaîtront ici.</span>}
      {shown.map((c) => (
        <span className="pad-w-chat" key={c.id}>
          <MsAvatar conv={c} contact={c.type === 'direct' || c.side === 'team' ? contactFor(c.number, contacts) : null} size={34} />
          <span>
            <strong className={c.unread ? 'is-unread' : ''}>{convTitle(c, contacts)}</strong>
            <small>{c.messages.at(-1)?.text || 'Nouvelle discussion'}</small>
          </span>
          <em>{listTime(c.updatedAt)}</em>
        </span>
      ))}
    </button>
  )
}

function BuckmeWidget({ onOpen }) {
  const [account, setAccount] = useState(getAccount)
  useEffect(() => onBuckmeChange(() => setAccount(getAccount())), [])
  const last = getTransactions()[0]
  return (
    <button type="button" className="pad-widget pad-w-buckme" onClick={onOpen} aria-label="Ouvrir Buckme">
      <span className="pad-w-head">
        <img src={appInfo('buckme').icon} alt="" />
        Buckme
      </span>
      <small>Compte courant</small>
      <strong>{formatMoney(account.currentBalance)}</strong>
      {last && (
        <span className="pad-w-last">
          <span>{last.label || last.counterpart?.name}</span>
          <b className={last.amount > 0 ? 'is-in' : ''}>{formatMoney(last.amount, { sign: true })}</b>
        </span>
      )}
    </button>
  )
}

function PadWidgets({ buckme, onOpen }) {
  return (
    <div className={`pad-widgets ${buckme ? '' : 'is-two'}`}>
      <ClockWidget />
      <MessagesWidget onOpen={() => onOpen('messages')} />
      {buckme && <BuckmeWidget onOpen={() => onOpen('buckme')} />}
    </div>
  )
}

export default PadWidgets
