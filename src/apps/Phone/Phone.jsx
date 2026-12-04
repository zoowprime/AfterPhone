import { useCallback, useEffect, useState } from 'react'
import './Phone.css'
import * as service from './phoneService'
import CallScreen from './CallScreen'
import {
  AirDropSender,
  Avatar,
  ContactDetail,
  ContactEditor,
  ContactPicker,
} from './ContactPages'
import { ContactsTab, FavoritesTab, KeypadTab, RecentsTab, VoicemailTab } from './PhoneTabs'
import {
  AirDropIcon,
  ClockIcon,
  KeypadIcon,
  PersonCircleIcon,
  StarIcon,
  VoicemailIcon,
} from './PhoneIcons'

const TABS = [
  { id: 'favorites', label: 'Favoris', Icon: StarIcon },
  { id: 'recents', label: 'Récents', Icon: ClockIcon },
  { id: 'contacts', label: 'Contacts', Icon: PersonCircleIcon },
  { id: 'keypad', label: 'Clavier', Icon: KeypadIcon },
  { id: 'voicemail', label: 'Messagerie', Icon: VoicemailIcon },
]

/* Feuille qui monte du bas (édition, nouveau contact, AirDrop…).
   children reçoit close() : la feuille redescend, puis onClosed est appelé. */
function Sheet({ onClosed, children }) {
  const [closing, setClosing] = useState(false)
  const close = () => setClosing(true)
  return (
    <div className={`ph-sheet-layer ${closing ? 'is-closing' : ''}`}>
      <div className="ph-sheet-backdrop" onClick={close} />
      <div
        className="ph-sheet"
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && closing) onClosed()
        }}
      >
        {children(close)}
      </div>
    </div>
  )
}

function Phone({ onStatusBarLight }) {
  const [tab, setTab] = useState('contacts')
  const [contacts, setContacts] = useState(service.getContacts)
  const [myCard, setMyCard] = useState(service.getMyCard)
  const [recents, setRecents] = useState(service.getRecents)
  const [voicemails] = useState(service.getVoicemails)
  // Page empilée par-dessus l'onglet : { type: 'contact', id } ou { type: 'me' }
  const [page, setPage] = useState(null)
  const [pageLeaving, setPageLeaving] = useState(false)
  // Feuille ouverte : { type: 'new' | 'edit' | 'editMe' | 'airdrop' | 'pickFavorite', ... }
  const [sheet, setSheet] = useState(null)
  const [callNumber, setCallNumber] = useState(null)
  const [inbox, setInbox] = useState(service.airdropInbox)
  const [toast, setToast] = useState(null)

  const refresh = useCallback(() => {
    setContacts(service.getContacts())
    setMyCard(service.getMyCard())
    setRecents(service.getRecents())
    setInbox(service.airdropInbox())
  }, [])

  const notify = useCallback((text) => {
    setToast({ text, id: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(id)
  }, [toast])

  // Relève la boîte AirDrop régulièrement (et quand un autre onglet écrit)
  useEffect(() => {
    const check = () => setInbox(service.airdropInbox())
    const id = setInterval(check, 2000)
    window.addEventListener('storage', check)
    return () => {
      clearInterval(id)
      window.removeEventListener('storage', check)
    }
  }, [])

  // L'écran d'appel est sombre : barre d'état en blanc
  useEffect(() => {
    onStatusBarLight?.(Boolean(callNumber))
    return () => onStatusBarLight?.(false)
  }, [callNumber, onStatusBarLight])

  /* ---------- Navigation ---------- */

  const openContact = (id) => {
    setPageLeaving(false)
    setPage({ type: 'contact', id })
  }
  const openMyCard = () => {
    setPageLeaving(false)
    setPage({ type: 'me' })
  }
  const closePage = () => setPageLeaving(true)

  const switchTab = (id) => {
    setTab(id)
    setPage(null)
    setPageLeaving(false)
  }

  const call = (number) => {
    const normalized = service.normalizeNumber(number)
    if (!normalized) return notify('Numéro invalide')
    if (normalized === myCard.phone) return notify("Vous ne pouvez pas vous appeler vous-même")
    setCallNumber(normalized)
  }

  /* ---------- Actions ---------- */

  const toggleFavorite = (contact) => {
    service.saveContact({ ...contact, favorite: !contact.favorite })
    refresh()
  }

  const sendAirDrop = (to, card) => {
    service.airdropSend(to, card)
    refresh()
    notify(`Fiche envoyée à ${to}`)
  }

  const acceptAirDrop = (item) => {
    const existing = service.findContactByNumber(item.card.phone)
    const saved = service.saveContact(
      existing ? { ...existing, ...item.card, photo: item.card.photo || existing.photo } : item.card,
    )
    service.airdropDismiss(item.id)
    refresh()
    setTab('contacts')
    openContact(saved.id)
  }

  const declineAirDrop = (item) => {
    service.airdropDismiss(item.id)
    refresh()
  }

  /* ---------- Rendu ---------- */

  const pageContact =
    page?.type === 'contact' ? contacts.find((c) => c.id === page.id) : page?.type === 'me' ? myCard : null
  const backLabel = TABS.find((t) => t.id === tab)?.label || 'Retour'
  const incoming = inbox[0]

  return (
    <div className="ph-app">
      <div className="ph-body">
        <div className={`ph-scroll ${tab === 'contacts' ? 'is-grouped' : ''}`} key={tab}>
          {tab === 'favorites' && (
            <FavoritesTab
              contacts={contacts}
              onCall={call}
              onOpenContact={openContact}
              onAddFavorite={() => setSheet({ type: 'pickFavorite' })}
            />
          )}
          {tab === 'recents' && (
            <RecentsTab
              recents={recents}
              contacts={contacts}
              onCall={call}
              onOpenContact={openContact}
              onNewContact={(phone) => setSheet({ type: 'new', preset: { phone } })}
              onClear={() => {
                service.clearRecents()
                refresh()
              }}
            />
          )}
          {tab === 'contacts' && (
            <ContactsTab
              contacts={contacts}
              myCard={myCard}
              onOpenContact={openContact}
              onOpenMyCard={openMyCard}
              onNewContact={(phone) => setSheet({ type: 'new', preset: { phone } })}
            />
          )}
          {tab === 'keypad' && (
            <KeypadTab
              onCall={call}
              onNewContact={(phone) => setSheet({ type: 'new', preset: { phone } })}
            />
          )}
          {tab === 'voicemail' && <VoicemailTab voicemails={voicemails} />}
        </div>

        {page && pageContact && (
          <div
            className={`ph-page ph-scroll ${pageLeaving ? 'is-leaving' : ''}`}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget && pageLeaving) {
                setPage(null)
                setPageLeaving(false)
              }
            }}
          >
            <ContactDetail
              contact={pageContact}
              isMe={page.type === 'me'}
              backLabel={backLabel}
              onBack={closePage}
              onEdit={() =>
                setSheet(page.type === 'me' ? { type: 'editMe' } : { type: 'edit', contact: pageContact })
              }
              onCall={call}
              onToggleFavorite={() => toggleFavorite(pageContact)}
              onAirDrop={() => setSheet({ type: 'airdrop', card: pageContact, isMyCard: page.type === 'me' })}
              onNotify={notify}
            />
          </div>
        )}
      </div>

      <nav className="ph-tabbar">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`ph-tabbar-item ${tab === id ? 'is-active' : ''}`}
            onClick={() => switchTab(id)}
          >
            <Icon size={25} filled={tab === id} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {sheet && (
        <Sheet key={sheet.type} onClosed={() => setSheet(null)}>
          {(close) => {
            if (sheet.type === 'new' || sheet.type === 'edit') {
              return (
                <ContactEditor
                  initial={sheet.type === 'edit' ? sheet.contact : sheet.preset}
                  isNew={sheet.type === 'new'}
                  onCancel={close}
                  onSave={(data) => {
                    const saved = service.saveContact(data)
                    refresh()
                    close()
                    if (sheet.type === 'new') {
                      setTab('contacts')
                      openContact(saved.id)
                    }
                  }}
                  onDelete={
                    sheet.type === 'edit'
                      ? () => {
                          service.deleteContact(sheet.contact.id)
                          refresh()
                          close()
                          setPage(null)
                        }
                      : undefined
                  }
                />
              )
            }
            if (sheet.type === 'editMe') {
              return (
                <ContactEditor
                  initial={myCard}
                  isMe
                  onCancel={close}
                  onSave={(data) => {
                    service.saveMyCard(data)
                    refresh()
                    close()
                  }}
                />
              )
            }
            if (sheet.type === 'airdrop') {
              return (
                <AirDropSender
                  card={sheet.card}
                  isMyCard={sheet.isMyCard}
                  onCancel={close}
                  onSend={(to) => {
                    sendAirDrop(to, sheet.card)
                    close()
                  }}
                  onSimulateIncoming={() => {
                    service.airdropSimulateIncoming()
                    refresh()
                    close()
                  }}
                />
              )
            }
            if (sheet.type === 'pickFavorite') {
              return (
                <ContactPicker
                  contacts={contacts}
                  onCancel={close}
                  onPick={(c) => {
                    toggleFavorite(c)
                    close()
                  }}
                />
              )
            }
            return null
          }}
        </Sheet>
      )}

      {/* Fiche reçue par AirDrop */}
      {incoming && !sheet && !callNumber && (
        <div className="ph-alert-layer">
          <div className="ph-alert" key={incoming.id}>
            <span className="ph-alert-badge">
              <AirDropIcon size={16} /> AirDrop
            </span>
            <Avatar contact={incoming.card} size={64} />
            <p className="ph-alert-title">{incoming.fromName || incoming.from}</p>
            <p className="ph-alert-text">
              souhaite partager une fiche contact
              <br />({incoming.card.phone})
            </p>
            <div className="ph-alert-buttons">
              <button type="button" onClick={() => declineAirDrop(incoming)}>
                Refuser
              </button>
              <button type="button" className="is-bold" onClick={() => acceptAirDrop(incoming)}>
                Accepter
              </button>
            </div>
          </div>
        </div>
      )}

      {callNumber && (
        <CallScreen
          key={callNumber}
          number={callNumber}
          onNotify={notify}
          onEnded={() => {
            setCallNumber(null)
            refresh()
          }}
        />
      )}

      {toast && (
        <div className="ph-toast" key={toast.id}>
          {toast.text}
        </div>
      )}
    </div>
  )
}

export default Phone
