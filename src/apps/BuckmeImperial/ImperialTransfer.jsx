/* =========================================
   BUCK ME IMPERIAL — VIREMENT (gratuit)
   Saisie → vérification → confirmation. Le serveur revérifie tout
   et débite/crédite en une seule opération.
   ========================================= */

import { useEffect, useState } from 'react'
import {
  checkTransfer,
  formatAccount,
  formatUSD,
  getAccount,
  lookupAccount,
  recentRecipients,
  sendTransfer,
} from './imperialService'
import { Icon, PageHeader } from './ImperialParts'
import { getProfile } from '../../system/api'

const KIND_LABEL = {
  player: 'Compte Buckme',
  company: 'Compte entreprise',
  imperial: 'Compte Imperial',
  imperial_company: 'Compte entreprise Imperial',
}

// « 1,250.50 » ou « 1250,5 » => 125050 centimes
function toCents(text) {
  let clean = String(text || '').replace(/\s/g, '')
  clean = clean.includes('.') ? clean.replace(/,/g, '') : clean.replace(',', '.')
  const value = Number(clean)
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0
}

// source (facultatif) : virement depuis un autre compte (entreprise)
//   { account: { number, balance }, fromLabel, recents, check(), send() }
export function TransferPage({ onDone, source }) {
  const account = source?.account || getAccount()
  const check = source?.check || checkTransfer
  const send = source?.send || sendTransfer
  // Mon compte Buckme classique en premier, puis les derniers destinataires
  const myBuckme = getProfile()?.accountNumber
  const recents = source?.recents || [
    ...(myBuckme ? [{ name: 'Mon compte Buckme', accountNumber: myBuckme }] : []),
    ...recentRecipients().filter((r) => r.accountNumber !== myBuckme),
  ]
  const [number, setNumber] = useState('')
  const [owner, setOwner] = useState(null) // { name, kind } | { error }
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [step, setStep] = useState('form') // form | review
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const digits = number.replace(/\D/g, '')
  const amountCents = toCents(amount)

  // 10 chiffres : on demande au serveur à qui est le compte
  useEffect(() => {
    if (digits.length !== 10) return undefined
    let cancelled = false
    lookupAccount(digits)
      .then((found) => !cancelled && setOwner(found))
      .catch((err) => !cancelled && setOwner({ error: err.message }))
    return () => {
      cancelled = true
    }
  }, [digits])

  const shownOwner = digits.length === 10 ? owner : null
  const problem =
    shownOwner?.error || check({ amountCents, toAccount: digits }) || (shownOwner ? null : ' ')

  const confirm = async () => {
    setSending(true)
    setError('')
    try {
      const tx = await send({ amountCents, toAccount: digits, note })
      onDone(tx)
    } catch (err) {
      setError(err.message)
      setSending(false)
    }
  }

  if (step === 'review') {
    return (
      <div className="bi-page-body">
        <PageHeader title="Vérification" onBack={() => setStep('form')} />
        <section className="bi-detail-head">
          <span className="bi-money bi-balance-amount">{formatUSD(amountCents)}</span>
          <p>à {shownOwner.name}</p>
        </section>
        <section className="bi-panel">
          <div className="bi-panel-row">
            <span>Bénéficiaire</span>
            <strong>{shownOwner.name}</strong>
          </div>
          <div className="bi-panel-row">
            <span>Compte</span>
            <strong className="bi-mono">{formatAccount(digits)}</strong>
          </div>
          <div className="bi-panel-row">
            <span>Type</span>
            <strong>{KIND_LABEL[shownOwner.kind] || 'Compte'}</strong>
          </div>
          {note.trim() && (
            <div className="bi-panel-row">
              <span>Motif</span>
              <strong>{note.trim()}</strong>
            </div>
          )}
          <div className="bi-panel-row">
            <span>Depuis</span>
            <strong>
              {source?.fromLabel || 'Compte Imperial'} · {formatAccount(account.number)}
            </strong>
          </div>
          <div className="bi-panel-row">
            <span>Frais</span>
            <strong className="bi-gold">Gratuit</strong>
          </div>
        </section>
        <p className="bi-form-error">{error || ' '}</p>
        <button type="button" className="bi-button is-wide is-solid" onClick={confirm} disabled={sending}>
          {sending ? 'Envoi…' : 'Confirmer le virement'}
        </button>
      </div>
    )
  }

  return (
    <div className="bi-page-body">
      <PageHeader title="Virement" />
      {account.balance !== undefined && (
        <p className="bi-available">
          Disponible : <strong>{formatUSD(account.balance)}</strong>
        </p>
      )}

      <label className="bi-field">
        <span>Montant (USD)</span>
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))}
          placeholder="0.00"
        />
      </label>

      <label className="bi-field">
        <span>Numéro de compte du bénéficiaire</span>
        <input
          inputMode="numeric"
          value={formatAccount(digits)}
          onChange={(e) => {
            setOwner(null)
            setNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
          }}
          placeholder="00 00 00 00 00"
          className="bi-mono"
        />
        {shownOwner && (
          <small className={shownOwner.error ? 'is-error' : 'is-ok'}>
            {shownOwner.error || `${shownOwner.name} · ${KIND_LABEL[shownOwner.kind] || 'Compte'}`}
          </small>
        )}
      </label>

      {recents.length > 0 && (
        <div className="bi-recents">
          <span>Récents</span>
          <div className="bi-chips">
            {recents.map((r) => (
              <button
                key={r.accountNumber}
                type="button"
                className={digits === r.accountNumber ? 'is-on' : ''}
                onClick={() => {
                  setOwner(null)
                  setNumber(r.accountNumber)
                }}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="bi-field">
        <span>Motif (facultatif)</span>
        <input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Loyer décembre" />
      </label>

      <p className="bi-form-error">{amount && digits.length === 10 && problem?.trim() ? problem : ' '}</p>
      <button
        type="button"
        className="bi-button is-wide is-solid"
        disabled={Boolean(problem)}
        onClick={() => setStep('review')}
      >
        Continuer
      </button>
      <p className="bi-fine">Les virements Buck Me Imperial sont gratuits.</p>
    </div>
  )
}

export function TransferDonePage({ tx, onFinish }) {
  return (
    <div className="bi-page-body bi-done">
      <span className="bi-done-mark">
        <Icon name="check" size={34} />
      </span>
      <h2>Virement effectué</h2>
      {tx && (
        <p>
          {formatUSD(-tx.amount)} envoyés à {tx.counterpart?.name}
        </p>
      )}
      <button type="button" className="bi-button is-wide" onClick={onFinish}>
        Terminé
      </button>
    </div>
  )
}
