/* =========================================
   BUCKME PRO — COMPTE ENTREPRISE + HISTORIQUE
   ========================================= */

import { useState } from 'react'
import { formatAccountNumber, formatMoney } from '../Buckme/buckmeService'
import {
  COMPANY_CEILING,
  getCompany,
  getMyRole,
  getTransactions,
  lockApp,
} from './buckmeProService'
import { CeilingBar, PageHeader, TransactionList } from './BuckmeProParts'

export function AccountPage({ onBack, onTransfer, onTeam, onLock }) {
  const company = getCompany()
  const role = getMyRole()
  const [copied, setCopied] = useState(false)

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(company.accountNumber)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Presse-papiers indisponible : on ne fait rien
    }
  }

  return (
    <>
      <PageHeader title="Compte entreprise" onBack={onBack} />

      <section className="bp-balance-card">
        <span className="bp-balance-company">{company.name}</span>
        <span className="bp-balance-label">Solde disponible</span>
        <div className="bp-balance-amount">{formatMoney(company.balance)}</div>

        <button type="button" className="bp-account-number" onClick={copyNumber}>
          <span>{copied ? 'Copié ✓' : 'Numéro de compte · toucher pour copier'}</span>
          <strong>{formatAccountNumber(company.accountNumber)}</strong>
        </button>

        <CeilingBar balance={company.balance} ceilingCents={COMPANY_CEILING * 100} />
      </section>

      <section className="bp-actions">
        <button type="button" className="bp-action-primary" onClick={onTransfer}>
          <span>↗</span>
          <span>Faire un virement</span>
        </button>
        <button type="button" className="bp-action-secondary" onClick={onTeam}>
          <span>♙</span>
          <span>Équipe</span>
        </button>
      </section>

      <section className="bp-section">
        <h2 className="bp-section-title">Transactions</h2>
        <TransactionList
          transactions={getTransactions()}
          emptyTitle="Aucune transaction"
          emptyText="Les virements de l’entreprise apparaîtront ici, avec le nom de la personne qui les a faits."
        />
      </section>

      {role === 'boss' && (
        <button
          type="button"
          className="bp-lock-button"
          onClick={() => lockApp().catch(() => {}).finally(onLock)}
        >
          🔒 Verrouiller l’app (redemander le code)
        </button>
      )}
    </>
  )
}
