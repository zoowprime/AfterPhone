/* =========================================
   BUCKME PRO — ÉQUIPE
   - Le patron ajoute des membres depuis ses contacts (app Téléphone).
   - Lui seul peut retirer l'accès d'un membre.
   - Les membres voient l'équipe mais ne peuvent rien modifier.
   ========================================= */

import { useState } from 'react'
import { contactName, getContacts } from '../Phone/phoneService'
import {
  addMember,
  getCompany,
  getMembers,
  isBoss,
  isMemberPhone,
  removeMember,
} from './buckmeProService'
import { Initials, PageHeader } from './BuckmeProParts'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })

/* ---------- Liste de l'équipe ---------- */

export function TeamPage({ onBack, onAdd, onOpen }) {
  const company = getCompany()
  const members = getMembers()
  const boss = isBoss()

  return (
    <>
      <PageHeader
        title="Équipe"
        onBack={onBack}
        right={
          boss && (
            <button
              type="button"
              className="bp-header-action"
              onClick={onAdd}
              aria-label="Ajouter un membre"
            >
              +
            </button>
          )
        }
      />

      <section className="bp-intro">
        <h2>{company.name}</h2>
        <p>
          Les membres peuvent faire des virements depuis le compte entreprise.
          {boss ? '' : ' Seul le patron peut gérer l’équipe.'}
        </p>
      </section>

      <ul className="bp-list">
        <li>
          <div className="bp-row bp-row-static">
            <Initials name={company.owner?.name} />
            <span className="bp-row-text">
              <strong>{company.owner?.name}</strong>
              <span>{company.owner?.phone}</span>
            </span>
            <span className="bp-badge">Patron</span>
          </div>
        </li>
        {members.map((member) => (
          <li key={member.id}>
            <button type="button" className="bp-row" onClick={() => onOpen(member)}>
              <Initials name={member.name} />
              <span className="bp-row-text">
                <strong>{member.name}</strong>
                <span>{member.phone}</span>
              </span>
              <span className="bp-row-arrow">›</span>
            </button>
          </li>
        ))}
      </ul>

      {!members.length && (
        <p className="bp-form-hint bp-center">Aucun membre pour l’instant.</p>
      )}

      {boss && (
        <button type="button" className="bp-outline-button" onClick={onAdd}>
          + Ajouter depuis mes contacts
        </button>
      )}
    </>
  )
}

/* ---------- Ajout depuis les contacts Téléphone ---------- */

export function TeamAddPage({ onBack, onAdded }) {
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const query = search.trim().toLowerCase()
  const contacts = getContacts()
    .filter((contact) => contact.phone)
    .sort((a, b) => contactName(a).localeCompare(contactName(b), 'fr'))
    .filter(
      (contact) =>
        !query ||
        contactName(contact).toLowerCase().includes(query) ||
        contact.phone.includes(query),
    )

  const [busy, setBusy] = useState(false)
  const add = async (contact) => {
    setBusy(true)
    setError('')
    try {
      await addMember({ phone: contact.phone })
      onAdded()
    } catch (addError) {
      setError(addError.message)
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Ajouter un membre" onBack={onBack} />

      <section className="bp-card bp-form">
        <input
          type="search"
          autoComplete="off"
          placeholder="Rechercher un contact"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Rechercher un contact"
        />
      </section>

      {error && <p className="bp-form-error">{error}</p>}

      {contacts.length ? (
        <ul className="bp-list bp-section">
          {contacts.map((contact) => {
            const already = isMemberPhone(contact.phone)
            return (
              <li key={contact.id}>
                <button
                  type="button"
                  className="bp-row"
                  disabled={already || busy}
                  onClick={() => add(contact)}
                >
                  <Initials name={contactName(contact)} />
                  <span className="bp-row-text">
                    <strong>{contactName(contact)}</strong>
                    <span>{contact.phone}</span>
                  </span>
                  {already ? (
                    <span className="bp-badge bp-badge-muted">Membre</span>
                  ) : (
                    <span className="bp-row-add">Ajouter</span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <section className="bp-empty">
          <div className="bp-empty-icon">♙</div>
          <h3>{query ? 'Aucun résultat' : 'Aucun contact'}</h3>
          <p>Ajoutez d’abord la personne dans l’app Téléphone.</p>
        </section>
      )}
    </>
  )
}

/* ---------- Fiche d'un membre ---------- */

export function MemberDetailPage({ member, onBack, onRemoved }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const boss = isBoss()
  if (!member) return null

  const remove = async () => {
    try {
      await removeMember(member.id)
      onRemoved()
    } catch (removeError) {
      setError(removeError.message)
    }
  }

  return (
    <>
      <PageHeader title="Membre" onBack={onBack} />

      <section className="bp-hero">
        <Initials name={member.name} size={72} />
        <h2>{member.name}</h2>
        <span>{member.phone}</span>
        <small>Membre depuis le {dateFormat.format(member.addedAt)}</small>
      </section>

      <section className="bp-card bp-rights">
        <div>✓ Voir le solde et l’historique</div>
        <div>✓ Faire des virements depuis le compte</div>
        <div className="is-off">✕ Gérer l’équipe</div>
      </section>

      {error && <p className="bp-form-error">{error}</p>}

      {boss &&
        (confirming ? (
          <div className="bp-confirm-delete">
            <p>Retirer l’accès de {member.name} au compte entreprise ?</p>
            <div>
              <button type="button" onClick={() => setConfirming(false)}>
                Annuler
              </button>
              <button type="button" className="is-danger" onClick={remove}>
                Retirer
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="bp-text-danger" onClick={() => setConfirming(true)}>
            Retirer l’accès
          </button>
        ))}
    </>
  )
}
