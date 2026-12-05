/* =========================================
   BUCK ME IMPERIAL — PATRIMOINE ET MESSAGERIE (client)
   - Patrimoine : épargne, crédits, placements ouverts par le banquier ;
   - Contrat : conditions négociées (jamais de taux affiché), historique,
     versement ou remboursement depuis le compte Imperial ;
   - Messagerie sécurisée avec la Banque Winchester.
   ========================================= */

import { useEffect, useRef, useState } from 'react'
import {
  contractOp,
  contractTotals,
  dollarsToCents,
  formatUSD,
  getAccount,
  getContracts,
  getMessages,
  markMessagesRead,
  sendMessage,
} from './imperialService'
import { Empty, Icon, Money, PageHeader } from './ImperialParts'
import { useAction } from './imperialShared'

const GROUPS = [
  { kind: 'savings', title: 'Épargne', empty: 'Aucun contrat d’épargne.' },
  { kind: 'investment', title: 'Placements', empty: 'Aucun placement.' },
  { kind: 'loan', title: 'Crédits', empty: 'Aucun crédit en cours.' },
]

const BALANCE_LABEL = { savings: 'Épargne disponible', investment: 'Valeur actuelle', loan: 'Reste à rembourser' }

const when = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const day = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function ContractRow({ contract, hidden, onOpen }) {
  const closed = contract.status !== 'active'
  return (
    <button type="button" className="bi-tx" onClick={() => onOpen(contract.id)}>
      <span className={`bi-tx-icon ${contract.kind === 'loan' ? 'is-out' : 'is-in'}`}>
        <Icon name={contract.kind === 'loan' ? 'bank' : contract.kind === 'investment' ? 'chart' : 'vault'} size={16} />
      </span>
      <span className="bi-tx-text">
        <strong>{contract.title}</strong>
        <small>
          {contract.kindLabel}
          {closed ? ' · Clôturé' : ` · ${BALANCE_LABEL[contract.kind]}`}
        </small>
      </span>
      {!closed && <Money cents={contract.balance} hidden={hidden} className={contract.kind === 'loan' ? '' : 'is-in'} />}
    </button>
  )
}

export function WealthPage({ hidden, onBack, onOpenContract, onMessages }) {
  const all = getContracts()
  const totals = contractTotals()
  const net = getAccount().balance + totals.savings + totals.investment - totals.loan

  return (
    <div className="bi-page-body">
      <PageHeader title="Patrimoine" onBack={onBack} />
      <section className="bi-detail-head">
        <small className="bi-muted">Patrimoine net chez Winchester</small>
        <Money cents={net} hidden={hidden} className="bi-balance-amount" />
        <p>Compte, épargne et placements, moins les crédits en cours.</p>
      </section>

      {GROUPS.map((g) => {
        const list = all.filter((c) => c.kind === g.kind && c.status === 'active')
        return (
          <section key={g.kind} className="bi-section">
            <div className="bi-section-head">
              <h3>{g.title}</h3>
              {list.length > 0 && <Money cents={totals[g.kind]} hidden={hidden} />}
            </div>
            {list.length ? (
              <div className="bi-tx-list">
                {list.map((c) => (
                  <ContractRow key={c.id} contract={c} hidden={hidden} onOpen={onOpenContract} />
                ))}
              </div>
            ) : (
              <Empty>{g.empty}</Empty>
            )}
          </section>
        )
      })}

      <div className="bi-card-actions">
        <button type="button" onClick={onMessages}>
          Parler d’un nouveau contrat à mon banquier
        </button>
      </div>
      <p className="bi-fine">Chaque contrat est négocié avec votre banquier : ses conditions sont propres à votre dossier.</p>

      {all.some((c) => c.status !== 'active') && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Contrats clôturés</h3>
          </div>
          <div className="bi-tx-list">
            {all
              .filter((c) => c.status !== 'active')
              .map((c) => (
                <ContractRow key={c.id} contract={c} hidden={hidden} onOpen={onOpenContract} />
              ))}
          </div>
        </section>
      )}
    </div>
  )
}

// Historique d'un contrat (partagé avec l'espace banquier)
export function ContractOps({ contract, hidden }) {
  if (!contract.ops.length) return <Empty>Aucune opération.</Empty>
  return (
    <div className="bi-tx-list">
      {contract.ops.map((o) => (
        <div key={o.id} className="bi-tx is-static">
          <span className="bi-tx-text">
            <strong>{o.label}</strong>
            <small>
              {when.format(o.at)}
              {o.by ? ` · ${o.by}` : ''}
              {o.note ? ` · ${o.note}` : ''}
            </small>
          </span>
          <span className="bi-client-side">
            <Money cents={o.amount} hidden={hidden} sign />
            <small className="bi-muted">
              <Money cents={o.balanceAfter} hidden={hidden} />
            </small>
          </span>
        </div>
      ))}
    </div>
  )
}

export function ContractInfo({ contract, hidden }) {
  return (
    <>
      <section className="bi-detail-head">
        <small className="bi-muted">{BALANCE_LABEL[contract.kind]}</small>
        <Money cents={contract.balance} hidden={hidden} className="bi-balance-amount" />
        <p>
          {contract.kindLabel} · {contract.title}
        </p>
        {contract.status !== 'active' && <span className="bi-pill is-revoked">Clôturé</span>}
      </section>
      <section className="bi-panel">
        <h3 className="bi-panel-title">Conditions négociées</h3>
        <p className="bi-conditions">{contract.conditions}</p>
      </section>
      <section className="bi-panel">
        {contract.kind === 'loan' && (
          <div className="bi-panel-row">
            <span>Somme prêtée</span>
            <Money cents={contract.principal} hidden={hidden} />
          </div>
        )}
        {contract.kind === 'investment' && (
          <div className="bi-panel-row">
            <span>Montant investi au départ</span>
            <Money cents={contract.principal} hidden={hidden} />
          </div>
        )}
        <div className="bi-panel-row">
          <span>Ouvert le</span>
          <strong>{day(contract.openedAt)}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Par</span>
          <strong>{contract.openedBy}</strong>
        </div>
        {contract.endDate && (
          <div className="bi-panel-row">
            <span>Échéance</span>
            <strong>{contract.endDate}</strong>
          </div>
        )}
        {contract.closedAt && (
          <div className="bi-panel-row">
            <span>Clôturé le</span>
            <strong>{day(contract.closedAt)}</strong>
          </div>
        )}
      </section>
    </>
  )
}

export function ContractPage({ contractId, hidden, onBack }) {
  const contract = getContracts().find((c) => c.id === contractId)
  const [amount, setAmount] = useState('')
  const [notice, setNotice] = useState('')
  const { busy, error, run } = useAction()
  if (!contract) return null
  const open = contract.status === 'active'
  const type = contract.kind === 'loan' ? 'repay' : 'deposit'

  const submit = async () => {
    const cents = dollarsToCents(amount)
    if (!cents || Number.isNaN(cents)) throw new Error('Montant invalide.')
    await contractOp(contract.id, type, cents)
    setAmount('')
    setNotice(`${type === 'repay' ? 'Remboursement' : 'Versement'} de ${formatUSD(cents)} effectué.`)
  }

  return (
    <div className="bi-page-body">
      <PageHeader title={contract.kindLabel} onBack={onBack} />
      {notice && <p className="bi-notice">{notice}</p>}
      <ContractInfo contract={contract} hidden={hidden} />

      {open && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>{type === 'repay' ? 'Rembourser' : 'Verser depuis mon compte'}</h3>
          </div>
          <p className="bi-available">
            Disponible sur le compte : <strong>{formatUSD(getAccount().balance)}</strong>
          </p>
          <label className="bi-field">
            <span>Montant (USD)</span>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} placeholder="0.00" />
          </label>
          <p className="bi-form-error">{error || ' '}</p>
          <button type="button" className="bi-button is-wide is-solid" disabled={busy || !amount.trim()} onClick={() => run(submit)}>
            {type === 'repay' ? 'Rembourser' : 'Verser'}
          </button>
          {contract.kind === 'savings' && (
            <p className="bi-fine">Pour retirer de l’épargne, adressez-vous à votre banquier (selon les conditions du contrat).</p>
          )}
        </section>
      )}

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Historique du contrat</h3>
        </div>
        <ContractOps contract={contract} hidden={hidden} />
      </section>
    </div>
  )
}

// Fil de discussion (client et banquier). mine(m) = message envoyé par celui qui regarde
export function ChatThread({ messages, mine, onSend, placeholder = 'Votre message', disabled = false }) {
  const [text, setText] = useState('')
  const { busy, error, run } = useAction()
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const send = () =>
    run(async () => {
      await onSend(text)
      setText('')
    })

  return (
    <div className="bi-chat">
      <div className="bi-chat-list">
        {messages.length ? (
          messages.map((m) => (
            <div key={m.id} className={`bi-bubble ${mine(m) ? 'is-mine' : ''}`}>
              {!mine(m) && <small className="bi-bubble-author">{m.author}</small>}
              <p>{m.body}</p>
              <small>{when.format(m.at)}</small>
            </div>
          ))
        ) : (
          <Empty>Aucun message pour le moment.</Empty>
        )}
        <div ref={endRef} />
      </div>
      {!disabled && (
        <div className="bi-composer">
          <textarea value={text} maxLength={1000} rows={2} onChange={(e) => setText(e.target.value)} placeholder={placeholder} />
          <button type="button" className="bi-button is-solid" disabled={busy || !text.trim()} onClick={send}>
            Envoyer
          </button>
        </div>
      )}
      {error && <p className="bi-form-error">{error}</p>}
    </div>
  )
}

export function MessagesPage({ onBack }) {
  const messages = getMessages()
  const [, setTick] = useState(0)

  // Ouvrir la conversation = messages de la banque lus
  useEffect(() => {
    markMessagesRead()
      .then(() => setTick((t) => t + 1))
      .catch(() => {})
  }, [messages.length])

  return (
    <div className="bi-page-body">
      <PageHeader title="Messagerie" onBack={onBack} />
      <p className="bi-fine">Messagerie sécurisée avec la Banque Winchester. Un banquier vous répond ici.</p>
      <ChatThread
        messages={messages}
        mine={(m) => !m.fromBank}
        onSend={(text) => sendMessage(text).then(() => setTick((t) => t + 1))}
        placeholder="Écrire à votre banquier"
      />
    </div>
  )
}
