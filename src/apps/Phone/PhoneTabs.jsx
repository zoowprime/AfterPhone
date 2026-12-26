import { useMemo, useRef, useState } from 'react'
import { Avatar } from './ContactPages'
import {
  contactName,
  findContactByNumber,
  formatTyping,
  reachable,
  serviceContact,
} from './phoneService'
import {
  ChevronRightIcon,
  DeleteDigitIcon,
  InfoIcon,
  MessageIcon,
  OutgoingIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  VoicemailIcon,
} from './PhoneIcons'

/* ---------- Outils ---------- */

// Lettre de rangement : comme iOS, on range par nom de famille
const sortKey = (c) =>
  (c.lastName || c.firstName || c.company || c.phone || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()

const letterOf = (c) => {
  const first = sortKey(c).charAt(0)
  return first >= 'A' && first <= 'Z' ? first : '#'
}

const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#']

// « Prénom **Nom** » comme dans la liste iOS
function ContactRowName({ contact }) {
  if (contact.firstName || contact.lastName) {
    return (
      <>
        {contact.firstName} <strong>{contact.lastName}</strong>
      </>
    )
  }
  return <strong>{contactName(contact)}</strong>
}

function formatWhen(timestamp) {
  const date = new Date(timestamp)
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  if (sameDay) {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  }
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return 'Hier'
  if (now - date < 6 * 24 * 3600 * 1000) {
    return date.toLocaleDateString('fr-FR', { weekday: 'long' })
  }
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

/* =========================================
   FAVORIS
   ========================================= */

export function FavoritesTab({ contacts, onCall, onOpenContact, onAddFavorite }) {
  const favorites = contacts.filter((c) => c.favorite)

  return (
    <div className="ph-tab">
      <div className="ph-nav-row">
        <button type="button" className="ph-icon-button" onClick={onAddFavorite} aria-label="Ajouter un favori">
          <PlusIcon />
        </button>
      </div>
      <h1 className="ph-large-title">Favoris</h1>

      {favorites.length === 0 ? (
        <div className="ph-empty">
          <StarIcon size={44} />
          <p>Aucun favori</p>
          <span>Touchez + pour ajouter un contact à vos favoris.</span>
        </div>
      ) : (
        <ul className="ph-list ph-list-inset">
          {favorites.map((c) => (
            <li key={c.id} className="ph-row">
              <button type="button" className="ph-row-main" onClick={() => onCall(c.phone)}>
                <Avatar contact={c} size={40} />
                <span className="ph-row-text">
                  <span className="ph-row-title">{contactName(c)}</span>
                  <span className="ph-row-sub">
                    <PhoneIcon size={12} /> mobile
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="ph-info-button"
                onClick={() => onOpenContact(c.id)}
                aria-label={`Fiche de ${contactName(c)}`}
              >
                <InfoIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* =========================================
   RÉCENTS
   ========================================= */

export function RecentsTab({ recents, contacts, onCall, onOpenContact, onNewContact, onClear }) {
  const [filter, setFilter] = useState('all')
  const list = filter === 'missed' ? recents.filter((r) => r.direction === 'missed') : recents

  const contactFor = (number) => serviceContact(number) || contacts.find((c) => c.phone === number)

  return (
    <div className="ph-tab">
      <div className="ph-nav-row ph-nav-row-split">
        <div className="ph-segmented" role="tablist">
          <button
            type="button"
            className={filter === 'all' ? 'is-active' : ''}
            onClick={() => setFilter('all')}
          >
            Tous
          </button>
          <button
            type="button"
            className={filter === 'missed' ? 'is-active' : ''}
            onClick={() => setFilter('missed')}
          >
            Manqués
          </button>
        </div>
        {recents.length > 0 && (
          <button type="button" className="ph-text-button" onClick={onClear}>
            Effacer
          </button>
        )}
      </div>
      <h1 className="ph-large-title">Récents</h1>

      {list.length === 0 ? (
        <div className="ph-empty">
          <p>Aucun appel récent</p>
        </div>
      ) : (
        <ul className="ph-list">
          {list.map((r) => {
            const contact = contactFor(r.number)
            return (
              <li key={r.id} className="ph-row">
                <button type="button" className="ph-row-main" onClick={() => onCall(r.number)}>
                  <span className="ph-recent-dir">
                    {r.direction === 'out' && <OutgoingIcon />}
                  </span>
                  <Avatar contact={contact} picture={r.picture} size={40} />
                  <span className="ph-row-text">
                    <span className={`ph-row-title ${r.direction === 'missed' ? 'is-missed' : ''}`}>
                      {contact ? contactName(contact) : r.number}
                    </span>
                    <span className="ph-row-sub">
                      {r.direction === 'missed' ? 'Appel manqué' : contact?.service ? 'service' : contact ? 'mobile' : 'inconnu'}
                    </span>
                  </span>
                  <span className="ph-row-when">{formatWhen(r.at)}</span>
                </button>
                {!contact?.service && (
                  <button
                    type="button"
                    className="ph-info-button"
                    onClick={() => (contact ? onOpenContact(contact.id) : onNewContact(r.number))}
                    aria-label="Informations"
                  >
                    <InfoIcon />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/* =========================================
   CONTACTS
   ========================================= */

export function ContactsTab({ contacts, services, myCard, onOpenContact, onOpenMyCard, onNewContact, onCall, onMessage }) {
  const [query, setQuery] = useState('')
  const sectionRefs = useRef({})
  const rootRef = useRef(null)

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = contacts.filter((c) => {
      if (!q) return true
      return [c.firstName, c.lastName, c.company, c.phone]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
    const sorted = [...filtered].sort((a, b) => sortKey(a).localeCompare(sortKey(b), 'fr'))
    const groups = {}
    sorted.forEach((c) => {
      const letter = letterOf(c)
      ;(groups[letter] ||= []).push(c)
    })
    return ALPHABET.filter((l) => groups[l]).map((l) => ({ letter: l, items: groups[l] }))
  }, [contacts, query])

  // Index A–Z à droite : fait défiler jusqu'à la lettre touchée
  const jumpTo = (letter) => {
    const scroller = rootRef.current?.closest('.ph-scroll')
    const index = ALPHABET.indexOf(letter)
    // Si la lettre n'existe pas, on prend la suivante disponible
    const target = sections.find((s) => ALPHABET.indexOf(s.letter) >= index)
    const el = target && sectionRefs.current[target.letter]
    if (scroller && el) scroller.scrollTop = el.offsetTop - 2
  }

  const myName = contactName(myCard) === myCard.phone ? 'Ma fiche' : contactName(myCard)

  return (
    <div className="ph-tab ph-tab-grouped" ref={rootRef}>
      <div className="ph-nav-row">
        <span />
        <button type="button" className="ph-icon-button" onClick={() => onNewContact('')} aria-label="Nouveau contact">
          <PlusIcon />
        </button>
      </div>
      <h1 className="ph-large-title">Contacts</h1>

      <label className="ph-search">
        <SearchIcon />
        <input
          type="search"
          placeholder="Rechercher"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>

      {!query && (
        <button type="button" className="ph-mycard-row" onClick={onOpenMyCard}>
          <Avatar contact={myCard} size={50} />
          <span className="ph-row-text">
            <span className="ph-mycard-name">{myName}</span>
            <span className="ph-row-sub">Ma fiche · {myCard.phone}</span>
          </span>
          <span className="ph-chevron">
            <ChevronRightIcon />
          </span>
        </button>
      )}

      {!query && services.length > 0 && (
        <section className="ph-services">
          <h2 className="ph-section-letter">Services</h2>
          <ul className="ph-list ph-contacts-group">
            {services.map((s) => (
              <li key={s.id} className="ph-contact-row">
                <Avatar contact={serviceContact(s.number)} size={42} />
                <span className="ph-row-text">
                  <span className="ph-contact-name">
                    <strong>{s.label}</strong>
                  </span>
                  <span className="ph-row-sub">
                    {s.number} · {s.available ? s.text : 'Personne en service, écrivez un message'}
                  </span>
                </span>
                <span className="ph-service-actions">
                  <button type="button" className="ph-info-button" onClick={() => onMessage(s.number)} aria-label={`Écrire : ${s.label}`}>
                    <MessageIcon />
                  </button>
                  <button type="button" className="ph-info-button" onClick={() => onCall(s.number)} aria-label={`Appeler : ${s.label}`}>
                    <PhoneIcon size={22} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.length === 0 ? (
        <div className="ph-empty">
          <p>{query ? 'Aucun résultat' : 'Aucun contact'}</p>
          {!query && <span>Touchez + pour ajouter votre premier contact.</span>}
        </div>
      ) : (
        <div className="ph-contacts-list">
          {sections.map((section) => (
            <section
              key={section.letter}
              ref={(el) => {
                sectionRefs.current[section.letter] = el
              }}
            >
              <h2 className="ph-section-letter">{section.letter}</h2>
              <ul className="ph-list ph-contacts-group">
                {section.items.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="ph-contact-row" onClick={() => onOpenContact(c.id)}>
                      <Avatar contact={c} size={42} />
                      <span className="ph-row-text">
                        <span className="ph-contact-name">
                          <ContactRowName contact={c} />
                        </span>
                        <span className="ph-row-sub">{c.phone}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="ph-contacts-count">
            {contacts.length} contact{contacts.length > 1 ? 's' : ''}
          </p>
        </div>
      )}

      {!query && sections.length > 0 && (
        <nav className="ph-az-index" aria-label="Index alphabétique">
          {ALPHABET.map((l) => (
            <button key={l} type="button" onClick={() => jumpTo(l)}>
              {l}
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}

/* =========================================
   CLAVIER
   ========================================= */

const KEYS = [
  ['1', ''], ['2', 'ABC'], ['3', 'DEF'],
  ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
  ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'],
  ['*', ''], ['0', '+'], ['#', ''],
]

export function KeypadGrid({ onKey, dark = false }) {
  return (
    <div className={`ph-keypad-grid ${dark ? 'is-dark' : ''}`}>
      {KEYS.map(([digit, letters]) => (
        <button key={digit} type="button" className="ph-key" onClick={() => onKey(digit)}>
          <span className="ph-key-digit">{digit}</span>
          {letters && <span className="ph-key-letters">{letters}</span>}
        </button>
      ))}
    </div>
  )
}

export function KeypadTab({ onCall, onNewContact }) {
  const [digits, setDigits] = useState('')

  const press = (key) => {
    if (!/\d/.test(key)) return // * et # ne servent pas aux numéros 555
    setDigits((d) => (d.length >= 7 ? d : d + key))
  }

  const number = reachable(digits)
  const known = number && findContactByNumber(number)

  return (
    <div className="ph-tab ph-keypad-tab">
      <div className="ph-keypad-display">
        <span className="ph-keypad-number">{formatTyping(digits)}</span>
        {number && !known && (
          <button type="button" className="ph-text-button" onClick={() => onNewContact(number)}>
            Ajouter le numéro
          </button>
        )}
        {known && <span className="ph-keypad-known">{contactName(known)}</span>}
        {digits.length === 4 && (
          <span className="ph-keypad-hint">Préfixe 555 ajouté automatiquement</span>
        )}
      </div>

      <KeypadGrid onKey={press} />

      <div className="ph-keypad-actions">
        <span />
        <button
          type="button"
          className="ph-call-button"
          disabled={!number}
          onClick={() => {
            onCall(number)
            setDigits('')
          }}
          aria-label="Appeler"
        >
          <PhoneIcon size={34} />
        </button>
        {digits ? (
          <button
            type="button"
            className="ph-delete-digit"
            onClick={() => setDigits((d) => d.slice(0, -1))}
            aria-label="Effacer un chiffre"
          >
            <DeleteDigitIcon />
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  )
}

/* =========================================
   MESSAGERIE
   ========================================= */

export function VoicemailTab({ voicemails }) {
  return (
    <div className="ph-tab">
      <div className="ph-nav-row" />
      <h1 className="ph-large-title">Messagerie</h1>
      {voicemails.length === 0 && (
        <div className="ph-empty">
          <VoicemailIcon size={44} />
          <p>Aucun message vocal</p>
          <span>Les appels manqués s’affichent dans Récents.</span>
        </div>
      )}
    </div>
  )
}
