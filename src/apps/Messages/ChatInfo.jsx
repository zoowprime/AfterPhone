/* Infos d'une discussion : contact ou groupe (nom, participants), test, suppression */

import { useState } from 'react'
import { ChevronLeftIcon, PlusIcon } from '../Phone/PhoneIcons'
import { TrashIcon } from './MessagesIcons'
import { MsAvatar, contactFor, convTitle, nameFor } from './MessagesParts'

export default function ChatInfo({
  conv,
  contacts,
  me,
  onBack,
  onRename,
  onAddMembers,
  onRemoveMember,
  onSaveContact,
  onSimulate,
  onDelete,
}) {
  const isGroup = conv.type === 'group'
  const contact = isGroup ? null : contactFor(conv.number, contacts)
  const [name, setName] = useState(isGroup ? conv.name : '')
  const [newContactName, setNewContactName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const commitRename = () => {
    if (name.trim() && name.trim() !== conv.name) onRename(name)
    else setName(conv.name)
  }

  return (
    <div className="ms-info">
      <div className="ms-nav-row">
        <button type="button" className="ms-text-button" onClick={onBack}>
          <ChevronLeftIcon size={20} /> Retour
        </button>
      </div>

      <div className="ms-info-hero">
        <MsAvatar conv={conv} contact={contact} size={96} />
        {isGroup ? (
          <input
            className="ms-info-name-input"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label="Nom du groupe"
          />
        ) : (
          <h2 className="ms-info-name">{convTitle(conv, contacts)}</h2>
        )}
        <p className="ms-info-sub">
          {isGroup ? `Groupe · ${conv.members.length + 1} participants` : conv.number}
        </p>
        {isGroup && <p className="ms-hint">Touchez le nom pour le modifier</p>}
      </div>

      {!isGroup && !contact && (
        <>
          <p className="ms-section-label">Numéro non enregistré</p>
          <form
            className="ms-inline-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (newContactName.trim()) onSaveContact(newContactName)
            }}
          >
            <input
              placeholder="Prénom Nom"
              value={newContactName}
              onChange={(e) => setNewContactName(e.target.value)}
            />
            <button type="submit" className="ms-text-button is-bold" disabled={!newContactName.trim()}>
              Ajouter aux contacts
            </button>
          </form>
        </>
      )}

      {isGroup && (
        <>
          <p className="ms-section-label">{conv.members.length + 1} participants</p>
          <ul className="ms-list ms-list-inset">
            <li>
              <button type="button" className="ms-pick-row" onClick={onAddMembers}>
                <span className="ms-round-icon">
                  <PlusIcon size={20} />
                </span>
                <span className="ms-pick-text">
                  <span className="is-accent">Ajouter des participants</span>
                </span>
              </button>
            </li>
            <li className="ms-pick-row is-static">
              <MsAvatar size={38} />
              <span className="ms-pick-text">
                <span>Vous</span>
                <small>{me}</small>
              </span>
            </li>
            {conv.members.map((n) => (
              <li key={n} className="ms-pick-row is-static">
                <MsAvatar contact={contactFor(n, contacts)} size={38} />
                <span className="ms-pick-text">
                  <span>{nameFor(n, contacts)}</span>
                  {contactFor(n, contacts) && <small>{n}</small>}
                </span>
                <button type="button" className="ms-text-button is-small is-danger" onClick={() => onRemoveMember(n)}>
                  Retirer
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="ms-section-label">Test (en attendant le serveur)</p>
      <ul className="ms-list ms-list-inset">
        <li>
          <button
            type="button"
            className="ms-pick-row"
            onClick={onSimulate}
            disabled={isGroup && conv.members.length === 0}
          >
            <span className="ms-pick-text">
              <span className="is-accent">Simuler une réponse</span>
              <small>Fait comme si {isGroup ? 'un participant' : "l'autre joueur"} répondait</small>
            </span>
          </button>
        </li>
      </ul>

      <ul className="ms-list ms-list-inset ms-danger-list">
        <li>
          {confirmDelete ? (
            <div className="ms-confirm">
              <span>Supprimer toute la discussion ?</span>
              <button type="button" className="ms-text-button" onClick={() => setConfirmDelete(false)}>
                Annuler
              </button>
              <button type="button" className="ms-text-button is-bold is-danger" onClick={onDelete}>
                Supprimer
              </button>
            </div>
          ) : (
            <button type="button" className="ms-pick-row is-danger" onClick={() => setConfirmDelete(true)}>
              <TrashIcon size={20} />
              <span className="ms-pick-text">
                <span>{isGroup ? 'Quitter et supprimer le groupe' : 'Supprimer la discussion'}</span>
              </span>
            </button>
          )}
        </li>
      </ul>
    </div>
  )
}
