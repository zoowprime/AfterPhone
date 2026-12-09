/* =========================================
   BUCKME PRO — PETITS COMPOSANTS PARTAGÉS
   (mêmes rôles que BuckmeParts.jsx, au style noir et rouge)
   ========================================= */

import { formatAccountNumber, formatMoney } from '../Buckme/buckmeService'

export function BackChevron() {
  return (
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
  )
}

// En-tête des pages internes : chevron retour + titre
export function PageHeader({ title, onBack, right = null }) {
  return (
    <header className="bp-page-header">
      <button type="button" className="bp-back" onClick={onBack} aria-label="Retour">
        <BackChevron />
      </button>
      <h1>{title}</h1>
      {right && <div className="bp-header-right">{right}</div>}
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
    <section className="bp-keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map((key) => (
        <button
          type="button"
          key={key}
          className={`bp-key ${key === '⌫' ? 'bp-key-delete' : ''}`}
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
      className="bp-avatar"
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
  escrow_hold: '🔒',
  escrow_release: '🔓',
  escrow_refund: '↩',
  credit_line: '🏦',
  credit_line_repay: '↩',
  // ATM Buckme du panel (Actions)
  atm_deposit: '🏧',
  atm_withdrawal: '🏧',
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

// Liste d'opérations, avec l'auteur de chaque virement envoyé
export function TransactionList({ transactions, emptyTitle, emptyText }) {
  if (!transactions.length) {
    return (
      <div className="bp-empty">
        <div className="bp-empty-icon">▤</div>
        <h3>{emptyTitle}</h3>
        <p>{emptyText}</p>
      </div>
    )
  }

  return (
    <ul className="bp-tx-list">
      {transactions.map((tx) => (
        <li key={tx.id} className="bp-tx">
          <span className={`bp-tx-icon bp-tx-icon-${tx.type}`}>
            {TYPE_ICONS[tx.type] || '•'}
          </span>
          <div className="bp-tx-text">
            <strong>{tx.label}</strong>
            <span>
              {dateFormat.format(tx.at)}
              {tx.note ? ` · ${tx.note}` : ''}
              {tx.counterpart?.accountNumber && tx.counterpart?.name
                ? ` · ${formatAccountNumber(tx.counterpart.accountNumber)}`
                : ''}
            </span>
            {tx.by && <span className="bp-tx-by">par {tx.by.name}</span>}
          </div>
          <span className={`bp-tx-amount ${tx.amount > 0 ? 'bp-tx-plus' : ''}`}>
            {formatMoney(tx.amount, { sign: true })}
          </span>
        </li>
      ))}
    </ul>
  )
}

// Barre de plafond (compte entreprise)
export function CeilingBar({ balance, ceilingCents }) {
  const percent = Math.min((balance / ceilingCents) * 100, 100)
  return (
    <div className="bp-ceiling">
      <div className="bp-ceiling-text">
        <span>Plafond du compte</span>
        <span>{formatMoney(ceilingCents)}</span>
      </div>
      <div className="bp-ceiling-track">
        <div
          className={`bp-ceiling-fill ${percent >= 100 ? 'is-full' : ''}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      {percent >= 100 && <p>Plafond atteint : le compte ne peut plus recevoir d’argent.</p>}
    </div>
  )
}
