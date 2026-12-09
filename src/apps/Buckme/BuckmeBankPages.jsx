/* =========================================
   BUCKME — COMPTES, CARTES, CRÉDITS, FACTURES
   Lot 7 de la banque : Buckme regroupe tout ce que la Banque Winchester
   suit pour le joueur. Les données viennent de buckmeBank.js.
   ========================================= */

import { useState } from 'react'
import { formatAccountNumber, formatMoney } from './buckmeService'
import { LOAN_HEALTH, dayText, payInvoice, repayLoan } from './buckmeBank'
import { PageHeader } from './BuckmeParts'

/* ---------- Sélecteur de comptes (accueil) ---------- */
export function AccountSwitcher({ bank, onPro, onImperial }) {
  const pro = bank?.accounts?.pro
  const imperial = bank?.accounts?.imperial
  if (!pro && !imperial) return null
  return (
    <nav className="buckme-switch" aria-label="Mes comptes">
      <span className="buckme-switch-chip is-active">Buck Me</span>
      {pro && (
        <button type="button" className="buckme-switch-chip is-pro" onClick={onPro}>
          Pro · {pro.name}
        </button>
      )}
      {imperial && (
        <button type="button" className="buckme-switch-chip is-imperial" onClick={onImperial}>
          Impérial
        </button>
      )}
    </nav>
  )
}

/* ---------- Raccourcis de l'accueil ---------- */
export function BankShortcuts({ bank, onCards, onLoans, onInvoices }) {
  if (!bank) return null
  const activeLoans = bank.loans.filter((l) => l.status === 'active')
  const next = activeLoans.map((l) => l.next).filter(Boolean).sort((a, b) => a.dueAt - b.dueAt)[0]
  const late = activeLoans.some((l) => l.health === 'late' || l.health === 'grace')
  const toPay = bank.invoices.length
  return (
    <div className="buckme-shortcuts">
      {(toPay > 0 || bank.escrows.length > 0) && (
        <button type="button" className={`buckme-benefits buckme-shortcut ${toPay ? 'is-alert' : ''}`} onClick={onInvoices}>
          <span className="buckme-benefits-icon">🧾</span>
          <span>
            {toPay ? 'Factures à payer' : 'Ventes sous séquestre'}
            <small>{toPay ? formatMoney(bank.invoices.reduce((s, i) => s + i.amount, 0)) : `${bank.escrows.length} en cours`}</small>
          </span>
          {toPay > 0 ? <span className="buckme-shortcut-badge">{toPay}</span> : <span className="buckme-benefits-arrow">›</span>}
        </button>
      )}
      <button type="button" className="buckme-benefits buckme-shortcut" onClick={onCards}>
        <span className="buckme-benefits-icon">💳</span>
        <span>
          Mes cartes
          <small>{bank.cards.filter((c) => c.usable).length} carte(s) active(s)</small>
        </span>
        <span className="buckme-benefits-arrow">›</span>
      </button>
      <button type="button" className={`buckme-benefits buckme-shortcut ${late ? 'is-alert' : ''}`} onClick={onLoans}>
        <span className="buckme-benefits-icon">🤝</span>
        <span>
          Crédits et Score Buck
          <small>
            {late
              ? 'Une échéance est dépassée'
              : next
                ? `Prochaine échéance ${dayText(next.dueAt)} · ${formatMoney(next.left)}`
                : `Score Buck ${bank.score.value} · ${bank.score.grade.letter}`}
          </small>
        </span>
        <span className="buckme-benefits-arrow">›</span>
      </button>
    </div>
  )
}

/* ---------- Mes cartes ---------- */
export function CardsPage({ bank, onBack }) {
  const cards = bank?.cards || []
  return (
    <>
      <PageHeader title="Mes cartes" onBack={onBack} />
      {cards.length === 0 && (
        <p className="buckme-empty">Aucune carte. Votre banquier peut vous en émettre une selon votre formule.</p>
      )}
      <ul className="buckme-cards">
        {cards.map((c) => (
          <li key={c.key} className={c.usable ? '' : 'is-off'}>
            <div className={`buckme-plastic is-${c.tone}`}>
              <span className="buckme-plastic-bank">WINCHESTER</span>
              <span className="buckme-plastic-chip" />
              <span className="buckme-plastic-number">•••• {c.last4}</span>
              <span className="buckme-plastic-name">{c.typeName}</span>
              <span className="buckme-plastic-exp">{c.expires}</span>
            </div>
            <div className="buckme-card-info">
              <strong>
                {c.typeName} {c.secondary ? '· secondaire' : ''}
              </strong>
              <span>
                {c.account} · porteur {c.holderName}
              </span>
              <span className={`buckme-tag ${c.status === 'active' ? 'is-ok' : 'is-warn'}`}>{c.statusLabel}</span>
              {c.usable && (
                <span>
                  Paiements : reste {formatMoney(c.payLeft)} sur {formatMoney(c.payLimit)} · Retraits : reste {formatMoney(c.withdrawLeft)} sur{' '}
                  {formatMoney(c.withdrawLimit)} (30 jours)
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="buckme-hint">Payer et retirer : panel After Story, Actions → Carte bancaire. Une carte perdue se déclare auprès de votre banquier.</p>
    </>
  )
}

/* ---------- Crédits et Score Buck ---------- */
export function LoansPage({ bank, onBack, onOpen }) {
  const loans = bank?.loans || []
  const score = bank?.score
  return (
    <>
      <PageHeader title="Crédits" onBack={onBack} />
      {score && (
        <section className="buckme-score">
          <div>
            <span>Score Buck</span>
            <strong>{score.value}</strong>
            <small>
              {score.grade.letter} · {score.grade.label}
            </small>
          </div>
          <div className="buckme-score-track">
            <span style={{ width: `${score.value / 10}%` }} />
          </div>
          <p>Calculé par la banque : ponctualité de vos remboursements, solde moyen, ancienneté, activité et incidents.</p>
        </section>
      )}
      {loans.length === 0 && <p className="buckme-empty">Aucun crédit. Un banquier Winchester peut vous en proposer un.</p>}
      <ul className="buckme-loans">
        {loans.map((l) => {
          const h = LOAN_HEALTH[l.health] || LOAN_HEALTH.ok
          return (
            <li key={l.id}>
              <button type="button" onClick={() => onOpen(l.id)}>
                <span>
                  <strong>{l.title}</strong>
                  <small>
                    {l.productLabel} · {formatMoney(l.principal)}
                  </small>
                </span>
                <span>
                  <strong>{formatMoney(l.remaining)}</strong>
                  <span className={`buckme-tag ${h.tone}`}>{h.label}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

export function LoanPage({ bank, loanId, onBack }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const l = bank?.loans.find((x) => x.id === loanId)
  if (!l) return <PageHeader title="Crédit" onBack={onBack} />
  const h = LOAN_HEALTH[l.health] || LOAN_HEALTH.ok
  const toPay = l.dueNow || l.next?.left || 0

  const pay = async () => {
    setBusy(true)
    setError('')
    try {
      await repayLoan(l.id, toPay)
      setMessage(`${formatMoney(toPay)} payés.`)
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  return (
    <>
      <PageHeader title={l.title} onBack={onBack} />
      <section className="buckme-loan-summary">
        <span className={`buckme-tag ${h.tone}`}>
          {h.label}
          {l.lateDays ? ` · ${l.lateDays} jour(s)` : ''}
        </span>
        <strong>{formatMoney(l.remaining)}</strong>
        <small>
          reste à rembourser sur {formatMoney(l.totalDue + l.penalties)}
          {l.penalties ? ` (dont ${formatMoney(l.penalties)} de pénalités)` : ''}
        </small>
        <small>
          {l.productLabel} · compte {formatAccountNumber(l.accountNumber)}
          {l.collateral ? ` · gage : ${l.collateral}` : ''}
        </small>
      </section>
      <ol className="buckme-schedule">
        {l.installments.map((i) => (
          <li key={i.id} className={`is-${i.state}`}>
            <span>Échéance {i.n}</span>
            <span>{dayText(i.dueAt)}</span>
            <strong>{i.state === 'paid' ? 'Payée' : formatMoney(i.amount - i.paid)}</strong>
          </li>
        ))}
      </ol>
      {l.status === 'active' && toPay > 0 && (
        <button type="button" className="buckme-primary-button" disabled={busy} onClick={pay}>
          {busy ? 'Paiement…' : `Payer ${formatMoney(toPay)} maintenant`}
        </button>
      )}
      {message && <p className="buckme-ok">{message}</p>}
      {error && <p className="buckme-error">{error}</p>}
      {l.status === 'active' && (
        <p className="buckme-hint">
          Sans paiement, la banque prélève l’échéance au rituel du dimanche. Après 24 h de retard : 2 % de pénalité par jour.
        </p>
      )}
    </>
  )
}

/* ---------- Factures à payer ---------- */
export function InvoicesPage({ bank, onBack }) {
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const invoices = bank?.invoices || []
  const escrows = bank?.escrows || []

  const pay = async (i) => {
    setBusy(i.id)
    setError('')
    setMessage('')
    try {
      await payInvoice(i.id)
      setMessage(`Facture n°${i.id} payée à ${i.issuerName}.`)
    } catch (e) {
      setError(e.message)
    }
    setBusy(0)
  }

  return (
    <>
      <PageHeader title="Factures" onBack={onBack} />
      {invoices.length === 0 && <p className="buckme-empty">Aucune facture à payer.</p>}
      <ul className="buckme-invoices">
        {invoices.map((i) => (
          <li key={i.id} className={i.late ? 'is-late' : ''}>
            <div>
              <strong>{i.issuerName}</strong>
              <small>
                n°{i.id} · {i.motif || 'Facture'} · à payer avant le {dayText(i.dueAt)}
                {i.late ? ' · en retard' : ''}
              </small>
              <small>Depuis le compte {formatAccountNumber(i.payerAccount)}</small>
            </div>
            <div>
              <strong>{formatMoney(i.amount)}</strong>
              <button type="button" className="buckme-pay-button" disabled={busy === i.id} onClick={() => pay(i)}>
                {busy === i.id ? '…' : 'Payer'}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {message && <p className="buckme-ok">{message}</p>}
      {error && <p className="buckme-error">{error}</p>}
      {escrows.length > 0 && (
        <>
          <h2 className="buckme-section-title">Ventes sous séquestre</h2>
          <ul className="buckme-invoices">
            {escrows.map((e) => (
              <li key={e.id}>
                <div>
                  <strong>{e.object}</strong>
                  <small>
                    {e.buyerName} → {e.sellerName} · fonds bloqués par la banque
                  </small>
                </div>
                <div>
                  <strong>{formatMoney(e.amount)}</strong>
                </div>
              </li>
            ))}
          </ul>
          <p className="buckme-hint">Le banquier libère l’argent au vendeur une fois la vente faite en RP.</p>
        </>
      )}
    </>
  )
}
