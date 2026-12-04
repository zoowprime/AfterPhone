/* =========================================
   BUCKME — MES CONTACTS (bénéficiaires)
   Un contact bancaire = un nom + un numéro de compte à 10 chiffres.
   On peut pré-remplir le nom depuis les contacts de l'app Téléphone.
   ========================================= */

import { useState } from 'react'
import {
  cleanAccountNumber,
  contactName,
  deleteBeneficiary,
  formatAccountNumber,
  getBeneficiaries,
  getPhoneContacts,
  isValidAccountNumber,
  saveBeneficiary,
} from './buckmeService'
import { Initials, PageHeader } from './BuckmeParts'

/* ---------- Liste ---------- */

export function ContactsPage({ onBack, onAdd, onOpen }) {
  const beneficiaries = getBeneficiaries()

  return (
    <>
      <PageHeader
        title="Mes contacts"
        onBack={onBack}
        right={
          <button
            type="button"
            className="buckme-header-action"
            onClick={onAdd}
            aria-label="Ajouter un contact"
          >
            +
          </button>
        }
      />

      {beneficiaries.length ? (
        <ul className="buckme-contact-list">
          {beneficiaries.map((beneficiary) => (
            <li key={beneficiary.id}>
              <button
                type="button"
                className="buckme-contact-row"
                onClick={() => onOpen(beneficiary)}
              >
                <Initials name={beneficiary.name} />
                <span className="buckme-contact-text">
                  <strong>{beneficiary.name}</strong>
                  <span>{formatAccountNumber(beneficiary.accountNumber)}</span>
                </span>
                <span className="buckme-recipient-arrow">›</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <section className="buckme-recipient-placeholder">
          <div className="buckme-empty-icon">♙</div>
          <h3>Aucun contact bancaire</h3>
          <p>
            Ajoutez les personnes à qui vous envoyez souvent de l’argent pour
            les retrouver en un geste.
          </p>
        </section>
      )}

      <button
        type="button"
        className="buckme-outline-button"
        onClick={onAdd}
      >
        + Ajouter un contact
      </button>
    </>
  )
}

/* ---------- Ajout ---------- */

export function AddContactPage({ onBack, onSaved }) {
  const phoneContacts = getPhoneContacts()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [accountInput, setAccountInput] = useState('')
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState('')

  const save = () => {
    if (!name.trim()) return setError('Indiquez un nom.')
    try {
      const beneficiary = saveBeneficiary({ name, accountNumber: accountInput, phone })
      onSaved(beneficiary)
    } catch (saveError) {
      setError(saveError.message)
    }
  }

  return (
    <>
      <PageHeader title="Nouveau contact" onBack={onBack} />

      <section className="buckme-recipient-input-card">
        <label htmlFor="contact-name">Nom</label>
        <input
          id="contact-name"
          type="text"
          autoComplete="off"
          placeholder="Prénom Nom"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setError('')
          }}
        />

        <label htmlFor="contact-account" className="buckme-label-spaced">
          Numéro de compte (10 chiffres)
        </label>
        <input
          id="contact-account"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="00 00 00 00 00"
          value={formatAccountNumber(accountInput)}
          onChange={(event) => {
            setAccountInput(cleanAccountNumber(event.target.value).slice(0, 10))
            setError('')
          }}
        />
        <p className="buckme-form-hint">
          Demandez-le à la personne : il est affiché dans son compte courant.
        </p>

        {error && <p className="buckme-form-error">{error}</p>}

        <button
          type="button"
          className="buckme-transfer-continue"
          disabled={!name.trim() || !isValidAccountNumber(accountInput)}
          onClick={save}
        >
          Enregistrer
        </button>
      </section>

      <button
        type="button"
        className="buckme-outline-button"
        onClick={() => setPicking(!picking)}
      >
        {picking ? 'Masquer mes contacts' : 'Choisir dans mes contacts du téléphone'}
      </button>

      {picking &&
        (phoneContacts.length ? (
          <ul className="buckme-contact-list">
            {phoneContacts.map((contact) => (
              <li key={contact.id}>
                <button
                  type="button"
                  className="buckme-contact-row"
                  onClick={() => {
                    setName(contactName(contact))
                    setPhone(contact.phone || '')
                    setPicking(false)
                  }}
                >
                  <Initials name={contactName(contact)} size={36} />
                  <span className="buckme-contact-text">
                    <strong>{contactName(contact)}</strong>
                    <span>{contact.phone}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="buckme-form-hint buckme-center">
            Aucun contact dans l’app Téléphone pour l’instant.
          </p>
        ))}
    </>
  )
}

/* ---------- Fiche ---------- */

export function ContactDetailPage({ beneficiary, onBack, onSend, onDeleted }) {
  const [confirming, setConfirming] = useState(false)
  if (!beneficiary) return null

  return (
    <>
      <PageHeader title="Contact" onBack={onBack} />

      <section className="buckme-contact-hero">
        <Initials name={beneficiary.name} size={72} />
        <h2>{beneficiary.name}</h2>
        <span>{formatAccountNumber(beneficiary.accountNumber)}</span>
        {beneficiary.phone && <small>Tél. {beneficiary.phone}</small>}
      </section>

      <button
        type="button"
        className="buckme-transfer-continue"
        onClick={() => onSend(beneficiary)}
      >
        ↗ Envoyer de l’argent
      </button>

      {confirming ? (
        <div className="buckme-confirm-delete">
          <p>Supprimer {beneficiary.name} de vos contacts ?</p>
          <div>
            <button type="button" onClick={() => setConfirming(false)}>
              Annuler
            </button>
            <button
              type="button"
              className="is-danger"
              onClick={() => {
                deleteBeneficiary(beneficiary.id)
                onDeleted()
              }}
            >
              Supprimer
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="buckme-text-danger"
          onClick={() => setConfirming(true)}
        >
          Supprimer le contact
        </button>
      )}
    </>
  )
}
