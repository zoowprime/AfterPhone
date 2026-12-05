/* =========================================
   BUCK ME IMPERIAL — BANQUIER : CONTRATS ET MESSAGERIE
   - ouvrir un contrat (épargne, crédit, placement) aux conditions négociées ;
   - le gérer (versements, intérêts, revalorisation, ajustements, clôture) ;
   - répondre aux clients dans la messagerie sécurisée.
   Chaque action demande un motif et finit dans le journal d'audit.
   Les mêmes pages servent aux particuliers et aux entreprises : le dossier
   (holder) et les actions serveur sont passés en props.
   ========================================= */

import { useEffect, useState } from 'react'
import { BANKER_OPS, loadConversations } from './bankerService'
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

// holder : { name, balance } ; onSubmit(data) ouvre le contrat sur le serveur
export function NewContractPage({ holder, onSubmit, onBack, onDone }) {
  const [kind, setKind] = useState('savings')
  const [title, setTitle] = useState('')
  const [conditions, setConditions] = useState('')
  const [endDate, setEndDate] = useState('')
  const [amount, setAmount] = useState('')
  const [due, setDue] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!holder) return null

  const submit = async () => {
    const amountCents = readCents(amount, { optional: kind === 'savings', label: kind === 'loan' ? 'Somme prêtée' : 'Montant' })
    const totalDueCents = kind === 'loan' ? readCents(due, { label: 'Total à rembourser' }) : undefined
    await onSubmit({ kind, title, conditions, endDate, amountCents, totalDueCents, note })
    onDone('Contrat ouvert.')
  }

  return (
    <div className="bi-page-body">
      <PageHeader title="Nouveau contrat" onBack={onBack} />
      <p className="bi-available">
        {holder.name} · Compte : <strong>{formatUSD(holder.balance)}</strong>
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

// holder : { name, balance } ; onOp({ type, amountCents, note }) ; onClose(note) ; isMe : son propre dossier
export function BankerContractPage({ holder, contract, isMe, onOp, onClose, onBack, onDone }) {
  const ops = contract ? BANKER_OPS[contract.kind] : []
  const [type, setType] = useState(ops[0]?.type)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [closing, setClosing] = useState(false)
  const { busy, error, run } = useAction()
  if (!contract || !holder) return null
  const open = contract.status === 'active'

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
            : `${formatUSD(back)} revient sur le compte Imperial du titulaire.`}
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
          onClick={() => run(() => onClose(note), () => onDone('Contrat clôturé.'))}
        >
          Confirmer la clôture
        </button>
      </div>
    )
  }

  const submit = async () => {
    const amountCents = readCents(amount)
    if (note.trim().length < 3) throw new Error('Indiquez le motif de l’opération.')
    await onOp({ type, amountCents, note: note.trim() })
    setAmount('')
    setNote('')
  }

  return (
    <div className="bi-page-body">
      <PageHeader title={`${contract.kindLabel} · ${holder.name}`} onBack={onBack} />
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
            Compte du titulaire : <strong>{formatUSD(holder.balance)}</strong>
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

function ConversationRow({ c, onOpen, company = false }) {
  return (
    <button type="button" className="bi-tx" onClick={onOpen}>
      <span className="bi-tx-text">
        <strong>
          {company ? '🏢 ' : ''}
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
  )
}

export function MessagesTab({ version, onOpenChat, onOpenCompanyChat }) {
  const [list, setList] = useState(null)
  const [companies, setCompanies] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    loadConversations()
      .then((r) => {
        if (cancelled) return
        setList(r.conversations)
        setCompanies(r.companies || [])
      })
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
      ) : list.length || companies.length ? (
        <>
          {companies.length > 0 && (
            <>
              <h4 className="bi-subtitle">Entreprises</h4>
              <div className="bi-tx-list">
                {companies.map((c) => (
                  <ConversationRow key={c.companyId} c={c} company onOpen={() => onOpenCompanyChat(c.companyId)} />
                ))}
              </div>
              {list.length > 0 && <h4 className="bi-subtitle">Particuliers</h4>}
            </>
          )}
          <div className="bi-tx-list">
            {list.map((c) => (
              <ConversationRow key={c.clientId} c={c} onOpen={() => onOpenChat(c.clientId)} />
            ))}
          </div>
        </>
      ) : (
        <Empty>Aucune conversation. Vous pouvez écrire à un client depuis son dossier.</Empty>
      )}
    </div>
  )
}

// load() / send(text) : conversation d'un client ou d'une entreprise ; isMe : son propre dossier
export function BankerChatPage({ load, send, isMe, version, onBack, onOpenFile }) {
  const [thread, setThread] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    load()
      .then((r) => !cancelled && setThread(r))
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
    // load change à chaque rendu : on ne recharge qu'au changement de version
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version])

  return (
    <div className="bi-page-body">
      <PageHeader title={thread?.name || 'Conversation'} onBack={onBack} />
      {error && <p className="bi-form-error">{error}</p>}
      {thread && (
        <>
          <button type="button" className="bi-banker-link" onClick={onOpenFile}>
            Ouvrir le dossier
          </button>
          {isMe && <p className="bi-fine">C’est votre propre dossier : un autre banquier doit répondre.</p>}
          <ChatThread
            messages={thread.messages}
            mine={(m) => m.fromBank}
            disabled={isMe || thread.status === 'revoked'}
            onSend={(text) => send(text).then(setThread)}
            placeholder={`Écrire à ${thread.name}`}
          />
        </>
      )}
    </div>
  )
}
