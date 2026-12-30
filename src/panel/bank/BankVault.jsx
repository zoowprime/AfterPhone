import { useEffect, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { bankVault, bankVaultCash } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { formatMoney } from './bankText'

/* =========================================
   COFFRE DE LA BANQUE : son argent à elle (50 millions au départ)
   Les crédits, intérêts et dépôts faits par un banquier en sortent ; les
   remboursements, abonnements et commissions y rentrent. Vide : la banque ne prête plus.
   Liquide : un banquier senior dépose, un Directeur sort (en jeu seulement).
   ========================================= */

export default function BankVault({ access, staff, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null) // 'in' | 'out'
  useEffect(() => {
    bankVault()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Ouverture du coffre…</p>
  const v = data.vault
  return (
    <div className="pn-bank-overview">
      <div className="pn-bank-total">
        <span>Dans le coffre</span>
        <strong>{formatMoney(v.balance)}</strong>
        <small>
          Sur 7 jours : {formatMoney(v.week.in)} encaissés · {formatMoney(v.week.out)} versés · capital de départ {formatMoney(v.start)}
        </small>
      </div>
      <p className="pn-muted pn-bank-hint">
        C’est l’argent de la banque, pas celui des clients. Il paie les crédits, les intérêts et les dépôts faits au guichet. Les
        remboursements, abonnements et commissions le remplissent.
      </p>
      {!staff && access.can.operate && (
        <div className="pn-staff-buttons">
          <button type="button" className="pn-mini" onClick={() => setDialog('in')}>
            <Icon name="plus" size={16} /> Déposer du liquide
          </button>
          {access.can.plans && (
            <button type="button" className="pn-mini" onClick={() => setDialog('out')}>
              <Icon name="minus" size={16} /> Sortir du liquide
            </button>
          )}
        </div>
      )}
      <div className="pn-staff-card">
        <header>
          <h3>
            <Icon name="history" size={20} /> Derniers mouvements
          </h3>
        </header>
        <ul className="pn-company-logs">
          {v.moves.map((m) => (
            <li key={m.id}>
              <span className="pn-company-log-when">{formatWhen(m.at)}</span>
              <span>
                <strong>
                  {m.amount > 0 ? '+' : '−'} {formatMoney(Math.abs(m.amount))} · {m.label}
                </strong>
                <small>
                  {m.by ? `par ${m.by} · ` : ''}coffre : {formatMoney(m.balanceAfter)}
                </small>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {dialog && (
        <CashDialog
          deposit={dialog === 'in'}
          cash={data.cash}
          onClose={() => setDialog(null)}
          onDone={(out) => {
            setDialog(null)
            setData(out)
            onToast(out.message)
          }}
        />
      )}
    </div>
  )
}

function CashDialog({ deposit, cash, onClose, onDone }) {
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async () => {
    setBusy(true)
    setError('')
    try {
      onDone(await bankVaultCash({ deposit, amount: Number(amount), note }))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  const ready = Number.isInteger(Number(amount)) && Number(amount) > 0 && (deposit || note.trim().length >= 3)
  return (
    <Dialog
      title={deposit ? 'Déposer du liquide au coffre' : 'Sortir du liquide du coffre'}
      icon={deposit ? 'plus' : 'minus'}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={send} disabled={busy || !ready}>
            {busy ? 'Un instant…' : deposit ? 'Déposer' : 'Sortir'}
          </button>
        </>
      }
    >
      <p>Tu as {formatMoney((cash || 0) * 100)} en liquide sur toi.</p>
      <label className="pn-input-label" htmlFor="pn-vault-amount">Montant ($)</label>
      <input id="pn-vault-amount" className="pn-input" type="number" inputMode="numeric" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label className="pn-input-label" htmlFor="pn-vault-note">{deposit ? 'Motif (facultatif)' : 'Motif'}</label>
      <input id="pn-vault-note" className="pn-input" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p className="pn-dialog-error" role="alert">{error}</p>}
    </Dialog>
  )
}
