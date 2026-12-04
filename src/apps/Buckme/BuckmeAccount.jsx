/* =========================================
   BUCKME — COMPTE COURANT + HISTORIQUE
   ========================================= */

import { useState } from 'react'
import {
  CURRENT_CEILING,
  formatAccountNumber,
  formatMoney,
  getAccount,
  getTransactions,
} from './buckmeService'
import { PageHeader, TransactionList } from './BuckmeParts'

// Un dépôt sur l'épargne fait SORTIR l'argent du compte courant
function asCurrentAccountLine(tx) {
  if (tx.type !== 'savings_deposit') return tx
  return { ...tx, amount: -tx.amount, label: 'Virement vers l’épargne' }
}

export function AccountPage({ onBack, onTransfer, onContacts }) {
  const account = getAccount()
  const [copied, setCopied] = useState(false)
  const ceilingCents = CURRENT_CEILING * 100
  const ceilingPercent = Math.min((account.currentBalance / ceilingCents) * 100, 100)
  const transactions = getTransactions().map(asCurrentAccountLine)

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(account.accountNumber)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Presse-papiers indisponible : on ne fait rien
    }
  }

  return (
    <>
      <PageHeader title="Compte courant" onBack={onBack} />

      <section className="buckme-current-balance">
        <span className="buckme-balance-label">Solde disponible</span>
        <div className="buckme-balance-amount">{formatMoney(account.currentBalance)}</div>

        <button type="button" className="buckme-account-number" onClick={copyNumber}>
          <span>{copied ? 'Copié ✓' : 'Numéro de compte · toucher pour copier'}</span>
          <strong>{formatAccountNumber(account.accountNumber)}</strong>
        </button>

        <div className="buckme-ceiling">
          <div className="buckme-ceiling-text">
            <span>Plafond du compte</span>
            <span>{formatMoney(ceilingCents)}</span>
          </div>
          <div className="buckme-ceiling-track">
            <div
              className={`buckme-ceiling-fill ${ceilingPercent >= 100 ? 'is-full' : ''}`}
              style={{ width: `${ceilingPercent}%` }}
            />
          </div>
          {ceilingPercent >= 100 && (
            <p>Plafond atteint : ce compte ne peut plus recevoir d’argent.</p>
          )}
        </div>
      </section>

      <section className="buckme-account-actions">
        <button type="button" className="buckme-transfer-button" onClick={onTransfer}>
          <span>↗</span>
          <span>Faire un virement</span>
        </button>
        <button type="button" className="buckme-contacts-button" onClick={onContacts}>
          <span>♙</span>
          <span>Mes contacts</span>
        </button>
      </section>

      <section className="buckme-transactions">
        <div className="buckme-transactions-header">
          <h2>Transactions</h2>
        </div>
        <TransactionList
          transactions={transactions}
          emptyTitle="Aucune transaction"
          emptyText="Vos transactions apparaîtront ici lorsque votre compte commencera à être utilisé."
        />
      </section>

    </>
  )
}
