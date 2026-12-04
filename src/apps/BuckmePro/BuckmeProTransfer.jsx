/* =========================================
   BUCKME PRO — PARCOURS DE VIREMENT
   Montant => destinataire => récapitulatif => confirmation
   Toujours depuis le compte entreprise (patron ou membre).
   ========================================= */

import { useState } from 'react'
import {
  amountTextToCents,
  cleanAccountNumber,
  formatAccountNumber,
  formatMoney,
  formatTypedAmount,
  getHolderName,
  isValidAccountNumber,
} from '../Buckme/buckmeService'
import {
  checkTransfer,
  findBeneficiaryByAccount,
  getBeneficiaries,
  getCompany,
  getMyRole,
  saveBeneficiary,
  sendTransfer,
} from './buckmeProService'
import { lookupAccount } from '../Buckme/buckmeService'
import { Initials, Keypad, PageHeader } from './BuckmeProParts'

/* ---------- 1. Montant ---------- */

export function TransferAmountPage({ draft, setDraft, onBack, onContinue }) {
  const company = getCompany()
  const amountCents = amountTextToCents(draft.amountText)
  const error = amountCents > 0 ? checkTransfer({ amountCents }) : null

  return (
    <>
      <PageHeader title="Virement" onBack={onBack} />

      <section className="bp-amount-section">
        <span className="bp-amount-label">
          {draft.recipient
            ? `Combien envoyer à ${draft.recipient.name} ?`
            : 'Quel montant souhaitez-vous envoyer ?'}
        </span>

        <div className="bp-amount-display">
          <span className="bp-amount">{formatTypedAmount(draft.amountText)}</span>
          <span className="bp-amount-currency">$</span>
        </div>

        <div className="bp-source">
          <span className="bp-source-icon">▤</span>
          <div>
            <strong>Depuis le compte entreprise</strong>
            <span>Solde : {formatMoney(company.balance)}</span>
          </div>
        </div>

        {error && <p className="bp-form-error">{error}</p>}
      </section>

      <Keypad
        value={draft.amountText}
        onChange={(amountText) => setDraft({ ...draft, amountText })}
      />

      <button
        type="button"
        className="bp-button"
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
  const amountCents = amountTextToCents(draft.amountText)

  const known = isValidAccountNumber(accountInput)
    ? findBeneficiaryByAccount(accountInput)
    : null

  const choose = (recipient) => {
    const problem = checkTransfer({ amountCents, toAccount: recipient.accountNumber })
    if (problem) return setError(problem)
    setDraft({ ...draft, recipient })
    onContinue()
  }

  const [checking, setChecking] = useState(false)
  const confirmAccount = async () => {
    const accountNumber = cleanAccountNumber(accountInput)
    if (known) return choose({ name: known.name, accountNumber })
    const problem = checkTransfer({ amountCents, toAccount: accountNumber })
    if (problem) return setError(problem)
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
    if (saveAsContact) saveBeneficiary({ name, accountNumber })
    choose({ name: name || formatAccountNumber(accountNumber), accountNumber })
  }

  return (
    <>
      <PageHeader title="Destinataire" onBack={onBack} />

      <section className="bp-intro">
        <h2>À qui envoyer {formatMoney(amountCents)} ?</h2>
        <p>N’importe quel compte Buckme ou Buckme Pro (10 chiffres).</p>
      </section>

      <div className="bp-segmented" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'contacts'}
          className={mode === 'contacts' ? 'is-active' : ''}
          onClick={() => setMode('contacts')}
        >
          Bénéficiaires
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
          <ul className="bp-list">
            {beneficiaries.map((beneficiary) => (
              <li key={beneficiary.id}>
                <button
                  type="button"
                  className="bp-row"
                  onClick={() =>
                    choose({ name: beneficiary.name, accountNumber: beneficiary.accountNumber })
                  }
                >
                  <Initials name={beneficiary.name} />
                  <span className="bp-row-text">
                    <strong>{beneficiary.name}</strong>
                    <span>{formatAccountNumber(beneficiary.accountNumber)}</span>
                  </span>
                  <span className="bp-row-arrow">›</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <section className="bp-empty">
            <div className="bp-empty-icon">♙</div>
            <h3>Aucun bénéficiaire</h3>
            <p>Saisissez un numéro de compte : il sera enregistré pour l’équipe.</p>
          </section>
        ))}

      {mode === 'account' && (
        <section className="bp-card bp-form">
          <label htmlFor="bp-recipient-account">Numéro de compte (10 chiffres)</label>
          <input
            id="bp-recipient-account"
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
            <p className="bp-form-hint">Bénéficiaire reconnu : {known.name}</p>
          ) : (
            <>
              <label htmlFor="bp-recipient-name" className="bp-label-spaced">
                Nom du bénéficiaire
              </label>
              <input
                id="bp-recipient-name"
                type="text"
                autoComplete="off"
                placeholder="Ex. : Garage Moreau"
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
              />
              <label className="bp-checkbox">
                <input
                  type="checkbox"
                  checked={saveAsContact}
                  onChange={(event) => setSaveAsContact(event.target.checked)}
                />
                Enregistrer comme bénéficiaire
              </label>
            </>
          )}

          <button
            type="button"
            className="bp-button"
            disabled={!isValidAccountNumber(accountInput) || checking}
            onClick={confirmAccount}
          >
            Continuer
            <span>›</span>
          </button>
        </section>
      )}

      {error && <p className="bp-form-error">{error}</p>}
    </>
  )
}

/* ---------- 3. Récapitulatif + confirmation ---------- */

export function TransferReviewPage({ draft, setDraft, onBack, onDone }) {
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const company = getCompany()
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

      <section className="bp-review-amount">
        <span>L’entreprise envoie</span>
        <strong>{formatMoney(amountCents)}</strong>
      </section>

      <section className="bp-card bp-review">
        <div className="bp-review-row">
          <span>À</span>
          <div>
            <strong>{draft.recipient.name}</strong>
            <small>{formatAccountNumber(draft.recipient.accountNumber)}</small>
          </div>
        </div>
        <div className="bp-review-row">
          <span>Depuis</span>
          <div>
            <strong>{company.name}</strong>
            <small>{formatAccountNumber(company.accountNumber)}</small>
          </div>
        </div>
        <div className="bp-review-row">
          <span>Par</span>
          <div>
            <strong>{getHolderName()}</strong>
            <small>{getMyRole() === 'boss' ? 'Patron' : 'Membre de l’équipe'}</small>
          </div>
        </div>
        <div className="bp-review-row">
          <span>Solde après</span>
          <div>
            <strong>{formatMoney(company.balance - amountCents)}</strong>
          </div>
        </div>
      </section>

      <section className="bp-card bp-form bp-review-note">
        <label htmlFor="bp-transfer-note">Motif (facultatif)</label>
        <input
          id="bp-transfer-note"
          type="text"
          maxLength={40}
          placeholder="Ex. : Facture, salaire, fournisseur…"
          value={draft.note}
          disabled={sending}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
        />
      </section>

      {error && <p className="bp-form-error">{error}</p>}

      <button
        type="button"
        className={`bp-button bp-confirm ${sending ? 'is-sending' : ''}`}
        disabled={sending}
        onClick={confirm}
      >
        {sending ? (
          <>
            <span className="bp-spinner" aria-hidden="true" />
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
    <section className="bp-done">
      <div className="bp-done-check" aria-hidden="true">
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
      <strong className="bp-done-amount">
        {transaction ? formatMoney(-transaction.amount) : ''}
      </strong>
      <p>
        à {transaction?.counterpart?.name || transaction?.label}
        <br />
        {formatAccountNumber(transaction?.counterpart?.accountNumber)}
      </p>
      <button type="button" className="bp-button" onClick={onFinish}>
        Terminé
      </button>
    </section>
  )
}
