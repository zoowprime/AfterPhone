import { useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { cardsList, cardsPay, cardsWithdraw } from '../panelApi'

/* =========================================
   CARTE BANCAIRE (remplace l'ancienne commande /carte)
   - Mes cartes : d'où vient l'argent, plafonds et ce qu'il reste (30 jours)
   - Payer par carte vers un numéro de compte (commerce, entreprise, joueur)
   - Retirer du liquide avec la carte
   Les règles (plafonds, carte bloquée, solde) sont celles du bot.
   ========================================= */

// « ÉCLIPSE •••• 7570 » => « ÉCLIPSE » (le numéro est affiché à part)
const shortName = (c) => c.name.replace(/\s*•+\s*\d{4}\s*$/, '')

const TONE = { buckme: 'is-buckme', noir: 'is-noir', sovereign: 'is-sovereign' }

function Gauge({ left, limit }) {
  const pct = limit > 0 ? Math.max(0, Math.min(100, (left / limit) * 100)) : 0
  return (
    <div className="pn-company-gauge" aria-hidden="true">
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

export default function CardsPanel({ onCashChange }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    cardsList()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])

  const done = (out) => {
    setDialog(null)
    setData(out)
    setToast(out.message)
    onCashChange?.()
  }

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement de tes cartes…</p>

  return (
    <>
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name="card" size={28} />
          Carte bancaire
        </h1>
        <span className="pn-badge is-dim">Liquide sur toi : {formatMoney(data.cash * 100)}</span>
      </header>

      {data.cards.length === 0 ? (
        <section className="pn-staff-card">
          <p className="pn-muted pn-empty-line">Tu n’as aucune carte. Une carte se demande à un banquier de la Banque Winchester (Métiers).</p>
        </section>
      ) : (
        <div className="pn-cards-grid">
          {data.cards.map((c) => (
            <section key={c.key} className={`pn-bankcard ${TONE[c.family] || ''} ${c.usable ? '' : 'is-off'}`}>
              <header>
                <strong>{shortName(c)}</strong>
                <span className={`pn-badge ${c.usable ? '' : 'is-danger'}`}>{c.statusLabel}</span>
              </header>
              <p className="pn-bankcard-number">•••• •••• •••• {c.last4}</p>
              <p className="pn-muted">{c.source} · expire fin {c.expires}</p>
              <div className="pn-bankcard-limit">
                <span>Paiements (30 j)</span>
                <b>
                  {formatMoney(c.payLeft)} <small>/ {formatMoney(c.payLimit)}</small>
                </b>
              </div>
              <Gauge left={c.payLeft} limit={c.payLimit} />
              <div className="pn-bankcard-limit">
                <span>Retraits (30 j)</span>
                <b>
                  {formatMoney(c.withdrawLeft)} <small>/ {formatMoney(c.withdrawLimit)}</small>
                </b>
              </div>
              <Gauge left={c.withdrawLeft} limit={c.withdrawLimit} />
              <div className="pn-staff-buttons">
                <button type="button" className="pn-mini" disabled={!c.usable} onClick={() => setDialog({ kind: 'pay', c })}>
                  <Icon name="card" size={16} /> Payer
                </button>
                <button type="button" className="pn-mini" disabled={!c.usable} onClick={() => setDialog({ kind: 'withdraw', c })}>
                  <Icon name="cash" size={16} /> Retirer du liquide
                </button>
              </div>
            </section>
          ))}
        </div>
      )}

      {dialog?.kind === 'pay' && <PayDialog card={dialog.c} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'withdraw' && <WithdrawDialog card={dialog.c} onClose={() => setDialog(null)} onDone={done} />}

      {toast && (
        <div className="pn-toast" role="status">
          <Icon name="check" size={18} />
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fermer le message">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </>
  )
}

function PayDialog({ card, onClose, onDone }) {
  const [account, setAccount] = useState('')
  const [amount, setAmount] = useState('')
  const [motif, setMotif] = useState('')
  const digits = account.replace(/\D/g, '')
  return (
    <ConfirmDialog
      title={`Payer · ${shortName(card)} •••• ${card.last4}`}
      icon="card"
      confirmLabel="Payer"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={async () => {
        if (digits.length !== 10) throw new Error('Le numéro de compte a 10 chiffres.')
        onDone(await cardsPay({ key: card.key, toAccount: digits, amount, motif }))
      }}
      extra={
        <>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Numéro de compte du bénéficiaire (10 chiffres)</span>
            <input className="pn-input" inputMode="numeric" autoFocus value={account} maxLength={14} onChange={(e) => setAccount(e.target.value)} />
          </label>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Montant en $ (reste {formatMoney(card.payLeft)} sur 30 jours)</span>
            <input className="pn-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} />
          </label>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Motif (facultatif)</span>
            <input className="pn-input" maxLength={80} value={motif} placeholder="Ce que tu paies" onChange={(e) => setMotif(e.target.value)} />
          </label>
        </>
      }
    >
      <p className="pn-muted">L’argent part de : {card.source}.</p>
    </ConfirmDialog>
  )
}

function WithdrawDialog({ card, onClose, onDone }) {
  const [dollars, setDollars] = useState('')
  return (
    <ConfirmDialog
      title={`Retirer · ${shortName(card)} •••• ${card.last4}`}
      icon="cash"
      confirmLabel="Retirer"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={async () => onDone(await cardsWithdraw({ key: card.key, dollars: Number(dollars) }))}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Montant en $ (reste {formatMoney(card.withdrawLeft)} sur 30 jours)</span>
          <input className="pn-input" inputMode="numeric" autoFocus value={dollars} onChange={(e) => setDollars(e.target.value.replace(/[^\d]/g, ''))} />
        </label>
      }
    >
      <p className="pn-muted">Le liquide va dans ton inventaire. L’argent part de : {card.source}.</p>
    </ConfirmDialog>
  )
}
