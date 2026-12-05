/* =========================================
   BUCK ME IMPERIAL — BANQUIER : CONTRATS ET MESSAGERIE
   - ouvrir un contrat (épargne, crédit, placement) aux conditions négociées ;
   - le gérer (versements, intérêts, revalorisation, ajustements, clôture) ;
   - répondre aux clients dans la messagerie sécurisée.
   Chaque action demande un motif et finit dans le journal d'audit.
   ========================================= */

import { useEffect, useState } from 'react'
import {
  BANKER_OPS,
  closeContract,
  contractAction,
  getBanker,
  getFile,
  loadConversations,
  loadThread,
  openContract,
  sendBankerMessage,
} from './bankerService'
import { dollarsToCents, formatUSD } from './imperialService'
import { Empty, PageHeader } from './ImperialParts'
import { useAction } from './imperialShared'
import { ChatThread, ContractInfo, ContractOps } from './ImperialWealth'

const KINDS = [
  { id: 'savings', label: 'Épargne' },
  { id: 'loan', label: 'Crédit' },
  { id: 'investment', label: 'Placement' },
]

const AMOUNT_LABEL = {
  savings: 'Premier versement depuis le compte (facultatif, USD)',
  loan: 'Somme prêtée, versée sur le compte (USD)',
  investment: 'Somme investie, prise sur le compte (USD)',
}

const when = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function readCents(text, { optional = false, label = 'Montant' } = {}) {
  const cents = dollarsToCents(text)
  if (cents === null && optional) return 0
  if (!cents || Number.isNaN(cents)) throw new Error(`${label} invalide.`)
  return cents
}

export function NewContractPage({ clientId, onBack, onDone }) {
  const file = getFile(clientId)
  const [kind, setKind] = useState('savings')
  const [title, setTitle] = useState('')
  const [conditions, setConditions] = useState('')
  const [endDate, setEndDate] = useState('')
  const [amount, setAmount] = useState('')
  const [due, setDue] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!file) return null

  const submit = async () => {
    const amountCents = readCents(amount, { optional: kind === 'savings', label: kind === 'loan' ? 'Somme prêtée' : 'Montant' })
    const totalDueCents = kind === 'loan' ? readCents(due, { label: 'Total à rembourser' }) : undefined
    await openContract(clientId, { kind, title, conditions, endDate, amountCents, totalDueCents, note })
    onDone('Contrat ouvert.')
  }

  return (
    <div className="bi-page-body">
      <PageHeader title="Nouveau contrat" onBack={onBack} />
      <p className="bi-available">
        {file.client.name} · Compte : <strong>{formatUSD(file.client.balance)}</strong>
      </p>
      <div className="bi-chips">
        {KINDS.map((k) => (
          <button key={k.id} type="button" className={kind === k.id ? 'is-on' : ''} onClick={() => setKind(k.id)}>
            {k.label}
          </button>
        ))}
      </div>
      <label className="bi-field">
        <span>Nom du contrat</span>
        <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'loan' ? 'Ex. Acquisition villa' : 'Ex. Réserve de trésorerie'} />
      </label>
      <label className="bi-field">
        <span>Conditions négociées avec le client</span>
        <textarea
          value={conditions}
          maxLength={600}
          onChange={(e) => setConditions(e.target.value)}
          placeholder="Ce que vous avez convenu ensemble : rémunération, durée, échéances, garanties…"
        />
      </label>
      <label className="bi-field">
        <span>{AMOUNT_LABEL[kind]}</span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
      </label>
      {kind === 'loan' && (
        <label className="bi-field">
          <span>Total à rembourser, coût du crédit compris (USD)</span>
          <input inputMode="decimal" value={due} onChange={(e) => setDue(e.target.value)} placeholder="0.00" />
        </label>
      )}
      <label className="bi-field">
        <span>Échéance (facultatif)</span>
        <input value={endDate} maxLength={30} onChange={(e) => setEndDate(e.target.value)} placeholder="Ex. Décembre 2027" />
      </label>
      <label className="bi-field">
        <span>Motif (facultatif, gardé dans le journal)</span>
        <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Rendez-vous du 5 décembre" />
      </label>
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(submit)}>
        Ouvrir le contrat
      </button>
      <p className="bi-fine">Aucun taux n’est affiché au client : il voit les conditions écrites ci-dessus.</p>
    </div>
  )
}

export function BankerContractPage({ clientId, contractId, onBack, onDone }) {
  const file = getFile(clientId)
  const contract = file?.contracts.find((c) => c.id === contractId)
  const ops = contract ? BANKER_OPS[contract.kind] : []
  const [type, setType] = useState(ops[0]?.type)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [closing, setClosing] = useState(false)
  const { busy, error, run } = useAction()
  if (!contract) return null
  const open = contract.status === 'active'
  const isMe = getBanker().me.id === clientId

  if (closing) {
    const back = contract.kind === 'loan' ? 0 : contract.balance
    return (
      <div className="bi-page-body">
        <PageHeader title="Clôturer le contrat" onBack={() => setClosing(false)} />
        <p className="bi-text">
          <strong>
            {contract.kindLabel} « {contract.title} »
          </strong>
          .{' '}
          {contract.kind === 'loan'
            ? contract.balance > 0
              ? `Il reste ${formatUSD(contract.balance)} à rembourser : la clôture vaut remise de cette somme. Le motif est obligatoire.`
              : 'Le crédit est entièrement remboursé.'
            : `${formatUSD(back)} revient sur le compte Imperial du client.`}
        </p>
        <label className="bi-field">
          <span>{contract.kind === 'loan' && contract.balance > 0 ? 'Motif (obligatoire)' : 'Motif (facultatif)'}</span>
          <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Fin du contrat" />
        </label>
        <p className="bi-form-error">{error || ' '}</p>
        <button
          type="button"
          className="bi-button is-wide is-danger"
          disabled={busy}
          onClick={() => run(() => closeContract(clientId, contract.id, note), () => onDone('Contrat clôturé.'))}
        >
          Confirmer la clôture
        </button>
      </div>
    )
  }

  const submit = async () => {
    const amountCents = readCents(amount)
    if (note.trim().length < 3) throw new Error('Indiquez le motif de l’opération.')
    await contractAction(clientId, contract.id, { type, amountCents, note: note.trim() })
    setAmount('')
    setNote('')
  }

  return (
    <div className="bi-page-body">
      <PageHeader title={`${contract.kindLabel} · ${file.client.name}`} onBack={onBack} />
      <ContractInfo contract={contract} />

      {open && !isMe && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Opération</h3>
          </div>
          <div className="bi-chips">
            {ops.map((o) => (
              <button key={o.type} type="button" className={type === o.type ? 'is-on' : ''} onClick={() => setType(o.type)}>
                {o.label}
              </button>
            ))}
          </div>
          <p className="bi-available">
            Compte du client : <strong>{formatUSD(file.client.balance)}</strong>
          </p>
          <label className="bi-field">
            <span>Montant (USD)</span>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
          </label>
          <label className="bi-field">
            <span>Motif (obligatoire)</span>
            <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Intérêts du trimestre" />
          </label>
          <p className="bi-form-error">{error || ' '}</p>
          <button type="button" className="bi-button is-wide is-solid" disabled={busy || !amount.trim()} onClick={() => run(submit)}>
            Enregistrer
          </button>
          <div className="bi-card-actions">
            <button type="button" className="is-danger" onClick={() => setClosing(true)}>
              Clôturer le contrat
            </button>
          </div>
        </section>
      )}

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Historique du contrat</h3>
        </div>
        <ContractOps contract={contract} />
      </section>
    </div>
  )
}

export function MessagesTab({ version, onOpenChat }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    loadConversations()
      .then((r) => !cancelled && setList(r.conversations))
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [version])

  return (
    <div className="bi-page-body">
      <PageHeader title="Messages" />
      {error && <p className="bi-form-error">{error}</p>}
      {list === null ? (
        !error && <div className="bi-loader" />
      ) : list.length ? (
        <div className="bi-tx-list">
          {list.map((c) => (
            <button key={c.clientId} type="button" className="bi-tx" onClick={() => onOpenChat(c.clientId)}>
              <span className="bi-tx-text">
                <strong>
                  {c.name}
                  {c.unread > 0 && <span className="bi-dot" aria-label="Non lu" />}
                </strong>
                <small>
                  {c.lastFromBank ? 'Vous : ' : ''}
                  {c.last}
                </small>
              </span>
              <small className="bi-muted">{when.format(c.lastAt)}</small>
            </button>
          ))}
        </div>
      ) : (
        <Empty>Aucune conversation. Vous pouvez écrire à un client depuis son dossier.</Empty>
      )}
    </div>
  )
}

export function BankerChatPage({ clientId, version, onBack, onOpenClient }) {
  const [thread, setThread] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    loadThread(clientId)
      .then((r) => !cancelled && setThread(r))
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [clientId, version])

  const isMe = getBanker().me.id === clientId

  return (
    <div className="bi-page-body">
      <PageHeader title={thread?.name || 'Conversation'} onBack={onBack} />
      {error && <p className="bi-form-error">{error}</p>}
      {thread && (
        <>
          <button type="button" className="bi-banker-link" onClick={() => onOpenClient(clientId)}>
            Ouvrir le dossier
          </button>
          {isMe && <p className="bi-fine">C’est votre propre dossier : un autre banquier doit répondre.</p>}
          <ChatThread
            messages={thread.messages}
            mine={(m) => m.fromBank}
            disabled={isMe || thread.status === 'revoked'}
            onSend={(text) => sendBankerMessage(clientId, text).then(setThread)}
            placeholder={`Écrire à ${thread.name}`}
          />
        </>
      )}
    </div>
  )
}
