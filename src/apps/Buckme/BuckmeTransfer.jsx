/* =========================================
   BUCKME — PARCOURS DE VIREMENT
   Montant => destinataire => récapitulatif => confirmation
   ========================================= */

import { useState } from 'react'
import {
  amountTextToCents,
  checkTransfer,
  cleanAccountNumber,
  findBeneficiaryByAccount,
  formatAccountNumber,
  formatMoney,
  getAccount,
  getBeneficiaries,
  isValidAccountNumber,
  lookupAccount,
  saveBeneficiary,
  sendTransfer,
  formatTypedAmount,
} from './buckmeService'
import {
  Initials,
  Keypad,
  PageHeader,
} from './BuckmeParts'

/* ---------- 1. Montant ---------- */

export function TransferAmountPage({ draft, setDraft, onBack, onContinue }) {
  const account = getAccount()
  const amountCents = amountTextToCents(draft.amountText)
  const error = amountCents > 0 ? checkTransfer({ amountCents }) : null

  return (
    <>
      <PageHeader title="Virement" onBack={onBack} />

      <section className="buckme-transfer-amount-section">
        <span className="buckme-transfer-label">
          {draft.recipient
            ? `Combien envoyer à ${draft.recipient.name} ?`
            : 'Quel montant souhaitez-vous envoyer ?'}
        </span>

        <div className="buckme-transfer-amount-display">
          <span className="buckme-transfer-amount">
            {formatTypedAmount(draft.amountText)}
          </span>
          <span className="buckme-transfer-currency">$</span>
        </div>

        <div className="buckme-transfer-source">
          <span className="buckme-transfer-source-icon">▤</span>
          <div>
            <strong>Depuis le compte courant</strong>
            <span>Solde : {formatMoney(account.currentBalance)}</span>
          </div>
        </div>

        {error && <p className="buckme-form-error">{error}</p>}
      </section>

      <Keypad
        value={draft.amountText}
        onChange={(amountText) => setDraft({ ...draft, amountText })}
      />

      <button
        type="button"
        className="buckme-transfer-continue"
        disabled={!amountCents || Boolean(error)}
        onClick={onContinue}
      >
        Continuer
        <span>›</span>
      </button>
    </>
  )
}

/* ---------- 2. Destinataire ---------- */

export function TransferRecipientPage({ draft, setDraft, onBack, onContinue }) {
  const beneficiaries = getBeneficiaries()
  const [mode, setMode] = useState(beneficiaries.length ? 'contacts' : 'account')
  const [accountInput, setAccountInput] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [saveAsContact, setSaveAsContact] = useState(true)
  const [error, setError] = useState('')

  const known = isValidAccountNumber(accountInput)
    ? findBeneficiaryByAccount(accountInput)
    : null

  const chooseBeneficiary = (beneficiary) => {
    setDraft({
      ...draft,
      recipient: { name: beneficiary.name, accountNumber: beneficiary.accountNumber },
    })
    onContinue()
  }

  const [checking, setChecking] = useState(false)
  const confirmAccount = async () => {
    const accountNumber = cleanAccountNumber(accountInput)
    const problem = checkTransfer({
      amountCents: amountTextToCents(draft.amountText),
      toAccount: accountNumber,
    })
    if (problem) return setError(problem)

    if (known) return chooseBeneficiary(known)

    // Le serveur confirme que le compte existe et donne le nom du titulaire
    let holder
    setChecking(true)
    try {
      holder = await lookupAccount(accountNumber)
    } catch (lookupError) {
      setChecking(false)
      return setError(lookupError.message)
    }
    setChecking(false)

    const name = nameInput.trim() || holder.name
    if (saveAsContact) {
      try {
        saveBeneficiary({ name, accountNumber })
      } catch (saveError) {
        return setError(saveError.message)
      }
    }
    setDraft({
      ...draft,
      recipient: { name: name || formatAccountNumber(accountNumber), accountNumber },
    })
    onContinue()
  }

  return (
    <>
      <PageHeader title="Destinataire" onBack={onBack} />

      <section className="buckme-recipient-intro">
        <h2>À qui envoyer {formatMoney(amountTextToCents(draft.amountText))} ?</h2>
        <p>Choisissez un contact ou saisissez un numéro de compte.</p>
      </section>

      <div className="buckme-segmented" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'contacts'}
          className={mode === 'contacts' ? 'is-active' : ''}
          onClick={() => setMode('contacts')}
        >
          Mes contacts
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'account'}
          className={mode === 'account' ? 'is-active' : ''}
          onClick={() => setMode('account')}
        >
          Numéro de compte
        </button>
      </div>

      {mode === 'contacts' &&
        (beneficiaries.length ? (
          <ul className="buckme-contact-list">
            {beneficiaries.map((beneficiary) => (
              <li key={beneficiary.id}>
                <button
                  type="button"
                  className="buckme-contact-row"
                  onClick={() => chooseBeneficiary(beneficiary)}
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
            <p>Saisissez un numéro de compte : vous pourrez l’enregistrer.</p>
          </section>
        ))}

      {mode === 'account' && (
        <section className="buckme-recipient-input-card">
          <label htmlFor="recipient-account">Numéro de compte (10 chiffres)</label>
          <input
            id="recipient-account"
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

          {known ? (
            <p className="buckme-form-hint">Contact reconnu : {known.name}</p>
          ) : (
            <>
              <label htmlFor="recipient-name" className="buckme-label-spaced">
                Nom du bénéficiaire
              </label>
              <input
                id="recipient-name"
                type="text"
                autoComplete="off"
                placeholder="Ex. : Jade Moreau"
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
              />
              <label className="buckme-checkbox">
                <input
                  type="checkbox"
                  checked={saveAsContact}
                  onChange={(event) => setSaveAsContact(event.target.checked)}
                />
                Enregistrer dans mes contacts
              </label>
            </>
          )}

          {error && <p className="buckme-form-error">{error}</p>}

          <button
            type="button"
            className="buckme-transfer-continue"
            disabled={!isValidAccountNumber(accountInput) || checking}
            onClick={confirmAccount}
          >
            Continuer
            <span>›</span>
          </button>
        </section>
      )}
    </>
  )
}

/* ---------- 3. Récapitulatif + confirmation ---------- */

export function TransferReviewPage({ draft, setDraft, onBack, onDone }) {
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const account = getAccount()
  const amountCents = amountTextToCents(draft.amountText)

  const confirm = async () => {
    setSending(true)
    setError('')
    try {
      const transaction = await sendTransfer({
        amountCents,
        toAccount: draft.recipient.accountNumber,
        toName: draft.recipient.name,
        note: draft.note,
      })
      onDone(transaction)
    } catch (sendError) {
      setError(sendError.message)
      setSending(false)
    }
  }

  return (
    <>
      <PageHeader title="Récapitulatif" onBack={sending ? () => {} : onBack} />

      <section className="buckme-review-amount">
        <span>Vous envoyez</span>
        <strong>{formatMoney(amountCents)}</strong>
      </section>

      <section className="buckme-review-card">
        <div className="buckme-review-row">
          <span>À</span>
          <div>
            <strong>{draft.recipient.name}</strong>
            <small>{formatAccountNumber(draft.recipient.accountNumber)}</small>
          </div>
        </div>
        <div className="buckme-review-row">
          <span>Depuis</span>
          <div>
            <strong>Compte courant</strong>
            <small>{formatAccountNumber(account.accountNumber)}</small>
          </div>
        </div>
        <div className="buckme-review-row">
          <span>Frais</span>
          <div>
            <strong>0 $</strong>
            <small>Inclus avec Premium</small>
          </div>
        </div>
        <div className="buckme-review-row">
          <span>Solde après</span>
          <div>
            <strong>{formatMoney(account.currentBalance - amountCents)}</strong>
          </div>
        </div>
      </section>

      <section className="buckme-recipient-input-card buckme-review-note">
        <label htmlFor="transfer-note">Motif (facultatif)</label>
        <input
          id="transfer-note"
          type="text"
          maxLength={40}
          placeholder="Ex. : Loyer, remboursement…"
          value={draft.note}
          disabled={sending}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
        />
      </section>

      {error && <p className="buckme-form-error">{error}</p>}

      <button
        type="button"
        className={`buckme-transfer-continue buckme-confirm ${sending ? 'is-sending' : ''}`}
        disabled={sending}
        onClick={confirm}
      >
        {sending ? (
          <>
            <span className="buckme-spinner" aria-hidden="true" />
            Envoi en cours…
          </>
        ) : (
          <>Confirmer le virement</>
        )}
      </button>
    </>
  )
}

/* ---------- 4. Virement effectué ---------- */

export function TransferDonePage({ transaction, onFinish }) {
  return (
    <section className="buckme-done">
      <div className="buckme-done-check" aria-hidden="true">
        <svg viewBox="0 0 52 52" width="52" height="52">
          <path
            d="M14 27l8 8 16-18"
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <h2>Virement envoyé</h2>
      <strong className="buckme-done-amount">
        {transaction ? formatMoney(-transaction.amount) : ''}
      </strong>
      <p>
        à {transaction?.counterpart?.name || transaction?.label}
        <br />
        {formatAccountNumber(transaction?.counterpart?.accountNumber)}
      </p>
      <button type="button" className="buckme-transfer-continue" onClick={onFinish}>
        Terminé
      </button>
    </section>
  )
}
