/* =========================================
   BUCKME — PETITS COMPOSANTS PARTAGÉS
   ========================================= */

import { formatAccountNumber, formatMoney } from './buckmeService'

// En-tête des pages internes : chevron retour + titre
export function PageHeader({ title, onBack, right = null }) {
  return (
    <header className="buckme-account-header">
      <button
        type="button"
        className="buckme-account-back"
        onClick={onBack}
        aria-label="Retour"
      >
        <svg width="11" height="19" viewBox="0 0 11 19" aria-hidden="true">
          <path
            d="M9.5 1.5 2 9.5l7.5 8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <h1>{title}</h1>
      {right && <div className="buckme-header-right">{right}</div>}
    </header>
  )
}

// Pavé numérique : modifie un texte du type « 1250.5 »
export function Keypad({ value, onChange }) {
  const press = (key) => {
    if (key === '⌫') return onChange(value.slice(0, -1))
    if (key === '.') {
      if (value.includes('.')) return
      return onChange(value === '' ? '0.' : `${value}.`)
    }
    // 2 décimales maximum, 9 chiffres avant la virgule
    const [whole, decimals] = value.split('.')
    if (decimals !== undefined && decimals.length >= 2) return
    if (decimals === undefined && whole.length >= 9) return
    onChange(value === '0' ? key : value + key)
  }

  return (
    <section className="buckme-transfer-keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map((key) => (
        <button
          type="button"
          key={key}
          className={`buckme-key ${key === '⌫' ? 'buckme-key-delete' : ''}`}
          onClick={() => press(key)}
          aria-label={key === '⌫' ? 'Effacer' : key === '.' ? 'Virgule' : key}
        >
          {key === '.' ? ',' : key}
        </button>
      ))}
    </section>
  )
}

export function Initials({ name, size = 42 }) {
  const letters = String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
  return (
    <span
      className="buckme-avatar"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {letters || '#'}
    </span>
  )
}

const TYPE_ICONS = {
  transfer_out: '↗',
  transfer_in: '↙',
  savings_deposit: '🐷',
  staff_credit: '＋',
  staff_debit: '−',
  // Crédits de la banque (versement, remboursement)
  loan_out: '🤝',
  loan_repay: '↩',
  // Rituel du dimanche : abonnement prélevé, intérêts du livret
  bank_fee: '🏦',
  savings_interest: '✨',
  // Services aux entreprises : paie, factures, séquestre, ligne de trésorerie
  payroll_in: '💼',
  payroll_out: '💼',
  invoice_in: '🧾',
  invoice_out: '🧾',
  // Hôpital : caisse, salaire, facture médicale
  hospital: '🏥',
  escrow_hold: '🔒',
  escrow_release: '🔓',
  escrow_refund: '↩',
  credit_line: '🏦',
  credit_line_repay: '↩',
  // ATM Buckme du panel (Actions)
  atm_deposit: '🏧',
  atm_withdrawal: '🏧',
  // Entre un compte entreprise Imperial et le compte personnel d'un dirigeant
  company_to_personal: '⇄',
  personal_to_company: '⇄',
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

// Liste d'opérations, avec un état vide
export function TransactionList({ transactions, emptyTitle, emptyText }) {
  if (!transactions.length) {
    return (
      <div className="buckme-empty-transactions">
        <div className="buckme-empty-icon">▤</div>
        <h3>{emptyTitle}</h3>
        <p>{emptyText}</p>
      </div>
    )
  }

  return (
    <ul className="buckme-tx-list">
      {transactions.map((tx) => (
        <li key={tx.id} className="buckme-tx">
          <span className={`buckme-tx-icon buckme-tx-icon-${tx.type}`}>
            {TYPE_ICONS[tx.type] || '•'}
          </span>
          <div className="buckme-tx-text">
            <strong>{tx.label}</strong>
            <span>
              {dateFormat.format(tx.at)}
              {tx.note ? ` · ${tx.note}` : ''}
              {tx.type === 'transfer_out' && tx.counterpart?.name
                ? ` · ${formatAccountNumber(tx.counterpart.accountNumber)}`
                : ''}
            </span>
          </div>
          <span
            className={`buckme-tx-amount ${tx.amount > 0 ? 'buckme-tx-plus' : ''}`}
          >
            {formatMoney(tx.amount, { sign: true })}
          </span>
        </li>
      ))}
    </ul>
  )
}
