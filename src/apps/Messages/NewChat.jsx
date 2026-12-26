/* Feuilles « Nouvelle discussion », « Nouveau groupe », « Ajouter des participants »
   et « Envoyer à » (point GPS venu de la carte du panel) */

import { useState } from 'react'
import { contactName, getServices, normalizeNumber, serviceContact } from '../Phone/phoneService'
import { ChevronLeftIcon } from '../Phone/PhoneIcons'
import { CheckCircleIcon, CloseSmallIcon, DialIcon, GroupIcon } from './MessagesIcons'
import { MsAvatar, contactFor, convTitle, nameFor } from './MessagesParts'

// Contacts qui ont un numéro valide, triés par nom, sans moi
const usableContacts = (contacts, me) =>
  contacts
    .filter((c) => normalizeNumber(c.phone) && c.phone !== me)
    .sort((a, b) => contactName(a).localeCompare(contactName(b), 'fr'))

/* Champ « 555- » : 4 chiffres suffisent, le préfixe 555 est ajouté tout seul */
function NumberField({ value, onChange, onSubmit, actionLabel }) {
  const number = normalizeNumber(value)
  return (
    <form
      className="ms-number-field"
      onSubmit={(e) => {
        e.preventDefault()
        if (number) onSubmit(number)
      }}
    >
      <DialIcon size={18} />
      <span className="ms-number-prefix">555-</span>
      <input
        inputMode="numeric"
        placeholder="1234"
        value={value}
        maxLength={8}
        onChange={(e) => onChange(e.target.value.replace(/[^\d-]/g, ''))}
        aria-label="Numéro de téléphone (4 chiffres)"
      />
      <button type="submit" className="ms-text-button is-bold" disabled={!number}>
        {actionLabel}
      </button>
    </form>
  )
}

// Police et médecins, dans « Nouvelle discussion » et « Envoyer à »
function ServiceRows({ hidden = new Set(), disabled = false, onPick }) {
  const list = getServices().filter((s) => !hidden.has(s.number))
  if (!list.length) return null
  return (
    <>
      <p className="ms-section-label">Services</p>
      <ul className="ms-list ms-list-inset">
        {list.map((s) => (
          <li key={s.id}>
            <button type="button" className="ms-pick-row" disabled={disabled} onClick={() => onPick(s.number)}>
              <MsAvatar contact={serviceContact(s.number)} size={38} />
              <span className="ms-pick-text">
                <span>{s.label}</span>
                <small>
                  {s.number} · {s.text}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function SheetHeader({ left, title, right }) {
  return (
    <div className="ms-sheet-header">
      <span>{left}</span>
      <span className="ms-sheet-title">{title}</span>
      <span>{right}</span>
    </div>
  )
}

/* ---------- Choix des participants (groupe ou ajout) ---------- */

function ParticipantPicker({ contacts, me, exclude = [], selected, setSelected, onNotify }) {
  const [typed, setTyped] = useState('')
  const list = usableContacts(contacts, me).filter((c) => !exclude.includes(c.phone))
  const toggle = (number) =>
    setSelected(selected.includes(number) ? selected.filter((n) => n !== number) : [...selected, number])

  const addNumber = (number) => {
    if (number === me) return onNotify('Vous faites déjà partie du groupe')
    if (exclude.includes(number)) return onNotify('Déjà dans le groupe')
    if (!selected.includes(number)) setSelected([...selected, number])
    setTyped('')
  }

  return (
    <>
      {selected.length > 0 && (
        <div className="ms-chips">
          {selected.map((n) => (
            <button key={n} type="button" className="ms-chip" onClick={() => toggle(n)}>
              <MsAvatar contact={contactFor(n, contacts)} size={22} />
              {nameFor(n, contacts)}
              <CloseSmallIcon size={10} />
            </button>
          ))}
        </div>
      )}

      <p className="ms-section-label">Numéro non enregistré</p>
      <NumberField value={typed} onChange={setTyped} onSubmit={addNumber} actionLabel="Ajouter" />

      <p className="ms-section-label">Contacts</p>
      {list.length === 0 ? (
        <p className="ms-hint">Aucun contact avec un numéro. Ajoutez-en dans l'app Téléphone.</p>
      ) : (
        <ul className="ms-list ms-list-inset">
          {list.map((c) => (
            <li key={c.id}>
              <button type="button" className="ms-pick-row" onClick={() => toggle(c.phone)}>
                <span className="ms-check">
                  <CheckCircleIcon checked={selected.includes(c.phone)} />
                </span>
                <MsAvatar contact={c} size={38} />
                <span className="ms-pick-text">
                  <span>{contactName(c)}</span>
                  <small>{c.phone}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/* ---------- Nouvelle discussion ---------- */

export function NewChatSheet({ contacts, me, onCancel, onPickNumber, onCreateGroup, onNotify }) {
  // 'start' → 'members' → 'name'
  const [step, setStep] = useState('start')
  const [typed, setTyped] = useState('')
  const [selected, setSelected] = useState([])
  const [groupName, setGroupName] = useState('')

  if (step === 'members') {
    return (
      <div className="ms-sheet-body">
        <SheetHeader
          left={
            <button type="button" className="ms-text-button" onClick={() => setStep('start')}>
              <ChevronLeftIcon size={18} /> Retour
            </button>
          }
          title="Participants"
          right={
            <button
              type="button"
              className="ms-text-button is-bold"
              disabled={!selected.length}
              onClick={() => setStep('name')}
            >
              Suivant
            </button>
          }
        />
        <div className="ms-sheet-scroll">
          <ParticipantPicker
            contacts={contacts}
            me={me}
            selected={selected}
            setSelected={setSelected}
            onNotify={onNotify}
          />
        </div>
      </div>
    )
  }

  if (step === 'name') {
    return (
      <div className="ms-sheet-body">
        <SheetHeader
          left={
            <button type="button" className="ms-text-button" onClick={() => setStep('members')}>
              <ChevronLeftIcon size={18} /> Retour
            </button>
          }
          title="Nouveau groupe"
          right={
            <button
              type="button"
              className="ms-text-button is-bold"
              disabled={!groupName.trim()}
              onClick={() => onCreateGroup(groupName, selected)}
            >
              Créer
            </button>
          }
        />
        <div className="ms-sheet-scroll">
          <div className="ms-group-name">
            <span className="ms-group-name-icon">
              <GroupIcon size={30} />
            </span>
            <input
              autoFocus
              placeholder="Nom du groupe"
              value={groupName}
              maxLength={40}
              onChange={(e) => setGroupName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && groupName.trim()) onCreateGroup(groupName, selected)
              }}
            />
          </div>
          <p className="ms-section-label">Participants : {selected.length + 1}</p>
          <ul className="ms-list ms-list-inset">
            <li className="ms-pick-row is-static">
              <MsAvatar size={38} />
              <span className="ms-pick-text">
                <span>Vous</span>
                <small>{me}</small>
              </span>
            </li>
            {selected.map((n) => (
              <li key={n} className="ms-pick-row is-static">
                <MsAvatar contact={contactFor(n, contacts)} size={38} />
                <span className="ms-pick-text">
                  <span>{nameFor(n, contacts)}</span>
                  {contactFor(n, contacts) && <small>{n}</small>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    )
  }

  const list = usableContacts(contacts, me)
  return (
    <div className="ms-sheet-body">
      <SheetHeader
        left={
          <button type="button" className="ms-text-button" onClick={onCancel}>
            Annuler
          </button>
        }
        title="Nouvelle discussion"
        right={null}
      />
      <div className="ms-sheet-scroll">
        <ul className="ms-list ms-list-inset">
          <li>
            <button type="button" className="ms-pick-row" onClick={() => setStep('members')}>
              <span className="ms-round-icon">
                <GroupIcon size={20} />
              </span>
              <span className="ms-pick-text">
                <span className="is-accent">Nouveau groupe</span>
              </span>
            </button>
          </li>
        </ul>

        <p className="ms-section-label">Écrire à un numéro</p>
        <NumberField value={typed} onChange={setTyped} onSubmit={onPickNumber} actionLabel="Écrire" />

        <ServiceRows onPick={onPickNumber} />

        <p className="ms-section-label">Contacts</p>
        {list.length === 0 ? (
          <p className="ms-hint">Aucun contact avec un numéro. Ajoutez-en dans l'app Téléphone.</p>
        ) : (
          <ul className="ms-list ms-list-inset">
            {list.map((c) => (
              <li key={c.id}>
                <button type="button" className="ms-pick-row" onClick={() => onPickNumber(c.phone)}>
                  <MsAvatar contact={c} size={38} />
                  <span className="ms-pick-text">
                    <span>{contactName(c)}</span>
                    <small>{c.phone}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/* ---------- Ajouter des participants à un groupe existant ---------- */

export function AddMembersSheet({ contacts, me, exclude, onCancel, onAdd, onNotify }) {
  const [selected, setSelected] = useState([])
  return (
    <div className="ms-sheet-body">
      <SheetHeader
        left={
          <button type="button" className="ms-text-button" onClick={onCancel}>
            Annuler
          </button>
        }
        title="Ajouter"
        right={
          <button
            type="button"
            className="ms-text-button is-bold"
            disabled={!selected.length}
            onClick={() => onAdd(selected)}
          >
            OK
          </button>
        }
      />
      <div className="ms-sheet-scroll">
        <ParticipantPicker
          contacts={contacts}
          me={me}
          exclude={exclude}
          selected={selected}
          setSelected={setSelected}
          onNotify={onNotify}
        />
      </div>
    </div>
  )
}

/* ---------- Envoyer un point GPS à quelqu'un ---------- */

export function ShareSpotSheet({ spot, conversations, contacts, me, onCancel, onPickChat, onPickNumber }) {
  const [typed, setTyped] = useState('')
  // Un seul envoi, même si on touche deux fois
  const [busy, setBusy] = useState(false)
  const pick = async (send) => {
    if (busy) return
    setBusy(true)
    await send()
    setBusy(false)
  }
  const known = new Set(conversations.filter((c) => c.side !== 'team').map((c) => c.number))
  const others = usableContacts(contacts, me).filter((c) => !known.has(normalizeNumber(c.phone)))
  return (
    <div className="ms-sheet-body">
      <SheetHeader
        left={
          <button type="button" className="ms-text-button" onClick={onCancel}>
            Annuler
          </button>
        }
        title="Envoyer à…"
        right={null}
      />
      <div className="ms-sheet-scroll">
        <p className="ms-share-spot">📍 {spot.name}</p>
        <ServiceRows hidden={known} disabled={busy} onPick={(number) => pick(() => onPickNumber(number))} />
        {conversations.length > 0 && (
          <>
            <p className="ms-section-label">Discussions</p>
            <ul className="ms-list ms-list-inset">
              {conversations.map((c) => (
                <li key={c.id}>
                  <button type="button" className="ms-pick-row" disabled={busy} onClick={() => pick(() => onPickChat(c.id))}>
                    <MsAvatar conv={c} contact={c.type === 'group' ? null : contactFor(c.number, contacts)} size={38} />
                    <span className="ms-pick-text">
                      <span>{convTitle(c, contacts)}</span>
                      <small>{c.type === 'group' ? `Groupe, ${c.members.length + 1} participants` : c.number}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {others.length > 0 && (
          <>
            <p className="ms-section-label">Contacts</p>
            <ul className="ms-list ms-list-inset">
              {others.map((c) => (
                <li key={c.id}>
                  <button type="button" className="ms-pick-row" disabled={busy} onClick={() => pick(() => onPickNumber(c.phone))}>
                    <MsAvatar contact={c} size={38} />
                    <span className="ms-pick-text">
                      <span>{contactName(c)}</span>
                      <small>{c.phone}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="ms-section-label">Envoyer à un numéro</p>
        <NumberField value={typed} onChange={setTyped} onSubmit={(number) => pick(() => onPickNumber(number))} actionLabel="Envoyer" />
      </div>
    </div>
  )
}
