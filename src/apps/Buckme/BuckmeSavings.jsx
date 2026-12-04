/* =========================================
   BUCKME — COMPTE ÉPARGNE
   - Verrouillé tant qu'un banquier ne l'a pas ouvert (AfterBot).
   - Seul mouvement possible : compte courant => épargne.
   - L'épargne n'est JAMAIS transférable à un autre joueur.
   ========================================= */

import { useState } from 'react'
import {
  SAVINGS_TIERS,
  amountTextToCents,
  checkTransfer,
  depositToSavings,
  formatMoney,
  getAccount,
  getSavingsTierInfo,
  getTransactions,
  formatTypedAmount,
} from './buckmeService'
import {
  Keypad,
  PageHeader,
  TransactionList,
} from './BuckmeParts'

export function SavingsPage({ onBack, onDeposit }) {
  const account = getAccount()
  const { reached, next, progress } = getSavingsTierInfo(account.savingsBalance)
  const history = getTransactions().filter((tx) => tx.account === 'savings')

  return (
    <>
      <PageHeader title="Compte épargne" onBack={onBack} />

      <section className="buckme-savings-balance">
        <span className="buckme-savings-label">Montant épargné</span>
        <div className="buckme-savings-amount">
          {formatMoney(account.savingsBalance)}
        </div>
        <div className="buckme-savings-description">
          {account.savingsUnlocked
            ? 'Votre argent est placé en sécurité.'
            : '🔒 En attente d’ouverture par un banquier'}
        </div>
      </section>

      <section className="buckme-savings-progress-card">
        <div className="buckme-savings-progress-header">
          <span>{next ? 'Prochain palier' : 'Tous les paliers atteints'}</span>
          <span>{next ? formatMoney(next * 100) : '🏆'}</span>
        </div>
        <div className="buckme-savings-progress-track">
          <div
            className="buckme-savings-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
        <ol className="buckme-tiers">
          {SAVINGS_TIERS.map((tier) => {
            const done = reached.includes(tier)
            return (
              <li
                key={tier}
                className={`${done ? 'is-done' : ''} ${tier === next ? 'is-next' : ''}`}
              >
                <span className="buckme-tier-dot">{done ? '✓' : ''}</span>
                <span>{tier >= 1000000 ? `${tier / 1000000} M` : `${tier / 1000} k`} $</span>
              </li>
            )
          })}
        </ol>
      </section>

      {account.savingsUnlocked ? (
        <button
          type="button"
          className="buckme-transfer-continue buckme-savings-deposit"
          onClick={onDeposit}
        >
          Déposer depuis le compte courant
          <span>›</span>
        </button>
      ) : (
        <section className="buckme-savings-locked">
          <div className="buckme-savings-locked-icon">🔒</div>
          <div>
            <strong>Compte épargne verrouillé</strong>
            <p>
              Les dépôts seront possibles dès qu’un banquier aura déverrouillé
              votre compte épargne.
            </p>
          </div>
        </section>
      )}

      <section className="buckme-savings-security">
        <div className="buckme-savings-security-icon">🛡️</div>
        <h2>Une épargne protégée</h2>
        <p>
          L’argent placé sur votre compte épargne ne peut jamais être transféré
          à un autre joueur, ni retiré.
        </p>
      </section>

      <section className="buckme-transactions buckme-section-spaced">
        <div className="buckme-transactions-header">
          <h2>Historique de l’épargne</h2>
        </div>
        <TransactionList
          transactions={history}
          emptyTitle="Aucun dépôt"
          emptyText="Vos dépôts sur l’épargne apparaîtront ici."
        />
      </section>

    </>
  )
}

export function SavingsDepositPage({ onBack, onDone }) {
  const [amountText, setAmountText] = useState('')
  const [error, setError] = useState('')
  const account = getAccount()
  const amountCents = amountTextToCents(amountText)
  const problem = amountCents > 0 ? checkTransfer({ amountCents }) : null

  const [sending, setSending] = useState(false)
  const deposit = async () => {
    setSending(true)
    try {
      await depositToSavings(amountCents)
      onDone()
    } catch (depositError) {
      setError(depositError.message)
      setSending(false)
    }
  }

  return (
    <>
      <PageHeader title="Dépôt sur l’épargne" onBack={onBack} />

      <section className="buckme-transfer-amount-section">
        <span className="buckme-transfer-label">Combien voulez-vous épargner ?</span>
        <div className="buckme-transfer-amount-display">
          <span className="buckme-transfer-amount">{formatTypedAmount(amountText)}</span>
          <span className="buckme-transfer-currency">$</span>
        </div>
        <div className="buckme-transfer-source">
          <span className="buckme-transfer-source-icon">▤</span>
          <div>
            <strong>Depuis le compte courant</strong>
            <span>Solde : {formatMoney(account.currentBalance)}</span>
          </div>
        </div>
        {(problem || error) && <p className="buckme-form-error">{problem || error}</p>}
      </section>

      <Keypad
        value={amountText}
        onChange={(value) => {
          setAmountText(value)
          setError('')
        }}
      />

      <button
        type="button"
        className="buckme-transfer-continue"
        disabled={!amountCents || Boolean(problem) || sending}
        onClick={deposit}
      >
        Déposer {amountCents ? formatMoney(amountCents) : ''}
      </button>
    </>
  )
}

