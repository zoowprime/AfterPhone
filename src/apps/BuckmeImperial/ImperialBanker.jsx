/* =========================================
   BUCK ME IMPERIAL — ESPACE BANQUIER WINCHESTER
   Onglets : Tableau, Clients, Demandes, Journal.
   Pages par-dessus : dossier client, nouveau client, dépôt/retrait,
   statut d'accès, carte, nouvelle carte, demande, opération.
   Chaque action demande un motif (facultatif sauf dépôt/retrait)
   et finit dans le journal d'audit côté serveur.
   ========================================= */

import { useEffect, useRef, useState } from 'react'
import logo from '../../assets/buckmeimperial/buckmeimperial-logo.png'
import {
  CARD_ACTIONS,
  STATUS_ACTIONS,
  activateClient,
  closeContract,
  closeCompanyContract,
  companyContractAction,
  contractAction,
  createCard,
  getCompanyFile,
  isMyCompany,
  loadCompanyThread,
  loadThread,
  openCompanyContract,
  openContract,
  sendBankerMessage,
  sendCompanyBankerMessage,
  getBanker,
  getFile,
  handleRequest,
  loadAudit,
  loadFile,
  moveMoney,
  newClientCode,
  setCardLimits,
  setCardStatus,
  setClientStatus,
} from './bankerService'
import { CardVisual, LimitBar } from './ImperialCards'
import { RELATIONS, readLimits, useAction } from './imperialShared'
import { AuditRow, CodeNotice, LimitInputs, NoteField, StatusPill } from './ImperialBankerParts'
import { TxDetailPage } from './ImperialAccount'
import { dollarsToCents, formatAccount, formatUSD } from './imperialService'
import { Empty, Icon, PageHeader, TxRow } from './ImperialParts'
import { BankerChatPage, BankerContractPage, MessagesTab, NewContractPage } from './ImperialBankerContracts'
import { ContractRow } from './ImperialWealth'
import {
  BankerSovereignCardPage,
  CompaniesList,
  CompanyAdminPage,
  CompanyFilePage,
  CompanyInfoPage,
  CompanyMemberPage,
  CompanyMovePage,
  CompanyRequestPage,
  CompanyRequestRow,
  CompanyStatusPage,
  NewCompanyPage,
  NewSovereignCardPage,
} from './ImperialBankerCompanies'

const TABS = [
  { id: 'home', label: 'Tableau', icon: 'home' },
  { id: 'clients', label: 'Clients', icon: 'users' },
  { id: 'requests', label: 'Demandes', icon: 'inbox' },
  { id: 'messages', label: 'Messages', icon: 'mail' },
  { id: 'audit', label: 'Journal', icon: 'list' },
]

const when = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const day = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

function requestDetails(r) {
  const p = r.payload || {}
  return [
    p.holderName && `Pour ${p.holderName} (${p.relation})`,
    p.cardId && `Carte #${p.cardId}`,
    p.replaces && `Remplace la carte perdue #${p.replaces}`,
    p.payLimit != null && `Paiement ${formatUSD(p.payLimit)}`,
    p.withdrawLimit != null && `Retrait ${formatUSD(p.withdrawLimit)}`,
  ].filter(Boolean)
}

function RequestRow({ request, onOpen }) {
  return (
    <button type="button" className="bi-tx" onClick={() => onOpen(request.id)}>
      <span className="bi-tx-icon is-in">
        <Icon name="inbox" size={16} />
      </span>
      <span className="bi-tx-text">
        <strong>{request.label}</strong>
        <small>
          {request.clientName} · {when.format(request.createdAt)}
        </small>
      </span>
      <span className="bi-chevron">›</span>
    </button>
  )
}

/* ---------- Onglets ---------- */

// Messages non lus : clients et entreprises
const unread = () => (getBanker().stats.unreadMessages || 0) + (getBanker().companyStats?.unreadMessages || 0)
const pendingCount = () => getBanker().requests.length + (getBanker().companyRequests?.length || 0)

// « company:3 » (journal d'audit) ouvre le dossier entreprise, sinon le dossier client
const fileOf = (id) => (String(id).startsWith('company:') ? { page: 'company', id: Number(String(id).slice(8)) } : { page: 'client', id })

function HomeTab({ onExit, onLock, go, push }) {
  const data = getBanker()
  const s = data.stats
  const cs = data.companyStats
  return (
    <div className="bi-home">
      <header className="bi-home-header">
        <button type="button" className="bi-icon-button" onClick={onExit} aria-label="Quitter l'espace banquier">
          <Icon name="back" size={18} />
        </button>
        <div className="bi-home-title">
          <img src={logo} alt="" />
          <span>ESPACE BANQUIER</span>
        </div>
        <button type="button" className="bi-icon-button" onClick={onLock} aria-label="Verrouiller l'espace banquier">
          <Icon name="lock" size={16} />
        </button>
      </header>

      <section className="bi-welcome">
        <p>Banque Winchester</p>
        <h2>{data.me.name}</h2>
      </section>

      <section className="bi-stats">
        <button type="button" onClick={() => go('clients')}>
          <small>Clients actifs</small>
          <strong>{s.active}</strong>
        </button>
        <div>
          <small>Encours des comptes</small>
          <strong className="bi-money">{formatUSD(s.deposits)}</strong>
        </div>
        <button type="button" onClick={() => go('requests')} className={s.pending ? 'is-alert' : ''}>
          <small>Demandes en attente</small>
          <strong>{s.pending}</strong>
        </button>
        <button type="button" onClick={() => go('clients')}>
          <small>Accès suspendus</small>
          <strong>{s.suspended}</strong>
        </button>
      </section>

      <section className="bi-panel">
        <h3 className="bi-panel-title">Contrats en cours</h3>
        <div className="bi-panel-row">
          <span>Épargne</span>
          <strong>{formatUSD(s.contracts.savings)}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Placements</span>
          <strong>{formatUSD(s.contracts.investment)}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Crédits (reste dû)</span>
          <strong>{formatUSD(s.contracts.loan)}</strong>
        </div>
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => go('messages')}>
          <span>Messages non lus</span>
          <strong className={unread() ? 'bi-gold' : 'bi-muted'}>{unread()} ›</strong>
        </button>
      </section>

      <section className="bi-panel">
        <h3 className="bi-panel-title">Entreprises</h3>
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => go('clients', 'companies')}>
          <span>Entreprises actives</span>
          <strong>
            {cs.active} / {cs.count} ›
          </strong>
        </button>
        <div className="bi-panel-row">
          <span>Encours des comptes pro</span>
          <strong>{formatUSD(cs.deposits)}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Contrats entreprises</span>
          <strong>{formatUSD(cs.contracts.savings + cs.contracts.investment + cs.contracts.loan)}</strong>
        </div>
      </section>

      <div className="bi-card-actions">
        <button type="button" onClick={() => push({ page: 'newClient' })}>
          Ouvrir un nouveau client
        </button>
        <button type="button" onClick={() => push({ page: 'newCompany' })}>
          Ouvrir une entreprise
        </button>
      </div>

      {data.companyRequests.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Demandes des entreprises</h3>
          </div>
          <div className="bi-tx-list">
            {data.companyRequests.slice(0, 3).map((r) => (
              <CompanyRequestRow key={r.id} request={r} onOpen={(id) => push({ page: 'companyRequest', id })} />
            ))}
          </div>
        </section>
      )}

      {data.requests.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>À traiter</h3>
            <button type="button" onClick={() => go('requests')}>
              Tout voir
            </button>
          </div>
          <div className="bi-tx-list">
            {data.requests.slice(0, 3).map((r) => (
              <RequestRow key={r.id} request={r} onOpen={(id) => push({ page: 'request', id })} />
            ))}
          </div>
        </section>
      )}

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Activité récente</h3>
          <button type="button" onClick={() => go('audit')}>
            Journal
          </button>
        </div>
        {data.audit.length ? (
          <div className="bi-tx-list">
            {data.audit.slice(0, 6).map((a) => (
              <AuditRow key={a.id} entry={a} onOpenClient={(id) => push(fileOf(id))} />
            ))}
          </div>
        ) : (
          <Empty>Aucune intervention pour le moment.</Empty>
        )}
      </section>
    </div>
  )
}

const FILTERS = [
  { id: 'all', label: 'Tous' },
  { id: 'active', label: 'Actifs' },
  { id: 'suspended', label: 'Suspendus' },
  { id: 'revoked', label: 'Révoqués' },
]

function ClientsTab({ push, initialKind = 'people' }) {
  const [kind, setKind] = useState(initialKind)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const words = search.trim().toLowerCase()
  const digits = search.replace(/\D/g, '')
  const list = getBanker().clients.filter(
    (c) =>
      (filter === 'all' || c.status === filter) &&
      (!words ||
        c.name.toLowerCase().includes(words) ||
        (digits && (c.phone.replace(/\D/g, '').includes(digits) || c.accountNumber.includes(digits)))),
  )

  return (
    <div className="bi-page-body">
      <PageHeader title="Clients" right={
        <button
          type="button"
          className="bi-icon-button"
          onClick={() => push({ page: kind === 'companies' ? 'newCompany' : 'newClient' })}
          aria-label={kind === 'companies' ? 'Nouvelle entreprise' : 'Nouveau client'}
        >
          <Icon name="plus" size={18} />
        </button>
      } />
      <label className="bi-search">
        <Icon name="search" size={16} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={kind === 'companies' ? 'Entreprise, administrateur ou compte' : 'Nom, téléphone ou compte'} />
      </label>
      <div className="bi-segment">
        <button type="button" className={kind === 'people' ? 'is-on' : ''} onClick={() => setKind('people')}>
          Particuliers
        </button>
        <button type="button" className={kind === 'companies' ? 'is-on' : ''} onClick={() => setKind('companies')}>
          Entreprises
        </button>
      </div>
      <div className="bi-chips">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className={filter === f.id ? 'is-on' : ''} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      {kind === 'companies' ? (
        <CompaniesList search={search} filter={filter} push={push} />
      ) : list.length ? (
        <div className="bi-tx-list">
          {list.map((c) => (
            <button key={c.id} type="button" className="bi-tx" onClick={() => push({ page: 'client', id: c.id })}>
              <span className="bi-tx-text">
                <strong>
                  {c.name}
                  {c.pending > 0 && <span className="bi-dot" aria-label="Demande en attente" />}
                </strong>
                <small>
                  {c.phone} · {formatAccount(c.accountNumber)}
                </small>
              </span>
              <span className="bi-client-side">
                <span className="bi-money">{formatUSD(c.balance)}</span>
                <StatusPill status={c.status} />
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Empty>{getBanker().clients.length ? 'Aucun client ne correspond.' : 'Aucun client Imperial pour le moment.'}</Empty>
      )}
    </div>
  )
}

function RequestsTab({ push }) {
  const list = getBanker().requests
  const companyList = getBanker().companyRequests || []
  return (
    <div className="bi-page-body">
      <PageHeader title="Demandes" />
      {companyList.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Entreprises</h3>
          </div>
          <div className="bi-tx-list">
            {companyList.map((r) => (
              <CompanyRequestRow key={r.id} request={r} onOpen={(id) => push({ page: 'companyRequest', id })} />
            ))}
          </div>
        </section>
      )}
      {companyList.length > 0 && list.length > 0 && <h3 className="bi-subtitle">Particuliers</h3>}
      {list.length ? (
        <div className="bi-tx-list">
          {list.map((r) => (
            <RequestRow key={r.id} request={r} onOpen={(id) => push({ page: 'request', id })} />
          ))}
        </div>
      ) : (
        !companyList.length && <Empty>Aucune demande en attente.</Empty>
      )}
    </div>
  )
}

function AuditTab({ push, clientId = '', version }) {
  const [entries, setEntries] = useState([])
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    loadAudit({ clientId })
      .then((r) => {
        if (cancelled) return
        setEntries(r.audit)
        setMore(r.more)
      })
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [clientId, version])

  const loadMore = () =>
    loadAudit({ clientId, before: entries[entries.length - 1]?.id })
      .then((r) => {
        setEntries((list) => [...list, ...r.audit])
        setMore(r.more)
      })
      .catch((err) => setError(err.message))

  return (
    <div className="bi-page-body">
      <PageHeader title="Journal d’audit" />
      <p className="bi-fine">Toutes les interventions des banquiers, conservées même après la clôture d’un dossier.</p>
      {error && <p className="bi-form-error">{error}</p>}
      {entries.length ? (
        <div className="bi-tx-list">
          {entries.map((a) => (
            <AuditRow key={a.id} entry={a} onOpenClient={(id) => push(fileOf(id))} />
          ))}
        </div>
      ) : (
        <Empty>Aucune intervention.</Empty>
      )}
      {more && (
        <button type="button" className="bi-button is-wide" onClick={loadMore}>
          Plus ancien
        </button>
      )}
    </div>
  )
}

/* ---------- Pages ---------- */

function ClientPage({ clientId, push, onBack, onOpenTx, notice, version }) {
  const [, setTick] = useState(0)
  const [error, setError] = useState('')
  const [codeResult, setCodeResult] = useState(null)
  const { busy, run } = useAction()
  const file = getFile(clientId)

  useEffect(() => {
    let cancelled = false
    loadFile(clientId)
      .then(() => !cancelled && setTick((t) => t + 1))
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [clientId, version])

  if (!file) {
    return (
      <div className="bi-page-body">
        <PageHeader title="Dossier" onBack={onBack} />
        {error ? <p className="bi-form-error">{error}</p> : <div className="bi-loader" />}
      </div>
    )
  }

  const c = file.client
  const isMe = getBanker().me.id === clientId
  const pending = file.requests.filter((r) => r.status === 'pending')
  const liveCards = file.cards.filter((k) => k.status !== 'lost' && k.status !== 'disabled')
  const oldCards = file.cards.filter((k) => k.status === 'lost' || k.status === 'disabled')
  const open = c.status !== 'revoked'

  const newCode = () =>
    run(async () => {
      const result = await newClientCode(clientId, '')
      setCodeResult({ code: result.code })
    })

  return (
    <div className="bi-page-body">
      <PageHeader title="Dossier client" onBack={onBack} />
      {notice && <p className="bi-notice">{notice}</p>}

      <section className="bi-file-head">
        <h2>{c.name}</h2>
        <StatusPill status={c.status} />
        <span className="bi-money bi-balance-amount">{formatUSD(c.balance)}</span>
        <small>
          Compte Imperial {formatAccount(c.accountNumber)} · {c.phone}
        </small>
      </section>

      {isMe ? (
        <p className="bi-fine">C’est votre propre dossier : un autre banquier doit intervenir.</p>
      ) : (
        open && (
          <div className="bi-banker-actions">
            <button type="button" onClick={() => push({ page: 'move', clientId, credit: true })}>
              <Icon name="in" size={18} />
              <span>Dépôt</span>
            </button>
            <button type="button" onClick={() => push({ page: 'move', clientId, credit: false })}>
              <Icon name="out" size={18} />
              <span>Retrait</span>
            </button>
            <button type="button" disabled={busy || c.status !== 'active'} onClick={newCode}>
              <Icon name="lock" size={18} />
              <span>Nouveau code</span>
            </button>
            <button type="button" onClick={() => push({ page: 'chat', id: clientId })}>
              <Icon name="mail" size={18} />
              <span>{file.unreadMessages ? `Messages (${file.unreadMessages})` : 'Messages'}</span>
            </button>
          </div>
        )
      )}
      <CodeNotice result={codeResult} />

      <section className="bi-panel">
        <div className="bi-panel-row">
          <span>Client depuis le</span>
          <strong>{day(c.activatedAt)}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Ouvert par</span>
          <strong>{c.advisor}</strong>
        </div>
      </section>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Contrats</h3>
          {!isMe && c.status === 'active' && (
            <button type="button" onClick={() => push({ page: 'newContract', clientId })}>
              Ouvrir
            </button>
          )}
        </div>
        {file.contracts.length ? (
          <div className="bi-tx-list">
            {file.contracts.map((k) => (
              <ContractRow key={k.id} contract={k} onOpen={(contractId) => push({ page: 'contract', clientId, contractId })} />
            ))}
          </div>
        ) : (
          <Empty>Aucun contrat. Épargne, crédit et placement s’ouvrent ici.</Empty>
        )}
      </section>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Cartes IMPERIAL NOIR</h3>
          {!isMe && open && (
            <button type="button" onClick={() => push({ page: 'newCard', clientId })}>
              Créer
            </button>
          )}
        </div>
        {liveCards.length ? (
          <div className="bi-tx-list">
            {liveCards.map((k) => (
              <button key={k.id} type="button" className="bi-tx" onClick={() => push({ page: 'card', clientId, cardId: k.id })}>
                <span className="bi-tx-icon is-out">
                  <Icon name="card" size={16} />
                </span>
                <span className="bi-tx-text">
                  <strong>•••• {k.last4} · {k.kind === 'primary' ? 'Principale' : 'Secondaire'}</strong>
                  <small>
                    {k.holder}
                    {k.relation ? ` (${k.relation})` : ''} · {k.statusLabel}
                  </small>
                </span>
                <span className="bi-chevron">›</span>
              </button>
            ))}
          </div>
        ) : (
          <Empty>Aucune carte active.</Empty>
        )}
        {oldCards.length > 0 && (
          <p className="bi-fine">
            Anciennes cartes : {oldCards.map((k) => `•••• ${k.last4} (${k.statusLabel})`).join(', ')}
          </p>
        )}
      </section>

      {pending.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Demandes en attente</h3>
          </div>
          <div className="bi-tx-list">
            {pending.map((r) => (
              <RequestRow key={r.id} request={r} onOpen={(id) => push({ page: 'request', id })} />
            ))}
          </div>
        </section>
      )}

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Dernières opérations</h3>
        </div>
        {file.transactions.length ? (
          <div className="bi-tx-list">
            {file.transactions.slice(0, 10).map((tx) => (
              <TxRow key={tx.id} tx={tx} cards={file.cards} onOpen={onOpenTx} />
            ))}
          </div>
        ) : (
          <Empty>Aucune opération.</Empty>
        )}
      </section>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Journal du dossier</h3>
        </div>
        {file.audit.length ? (
          <div className="bi-tx-list">
            {file.audit.map((a) => (
              <AuditRow key={a.id} entry={a} showClient={false} />
            ))}
          </div>
        ) : (
          <Empty>Aucune intervention.</Empty>
        )}
      </section>

      {!isMe && open && (
        <div className="bi-card-actions">
          {STATUS_ACTIONS[c.status].map((s) => (
            <button key={s.action} type="button" className={s.danger ? 'is-danger' : ''} onClick={() => push({ page: 'status', clientId, action: s.action })}>
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function NewClientPage({ onBack, onOpenClient }) {
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [result, setResult] = useState(null)
  const { busy, error, run } = useAction()

  if (result) {
    return (
      <div className="bi-page-body bi-done">
        <span className="bi-done-mark">
          <Icon name="check" size={34} />
        </span>
        <h2>Accès activé</h2>
        <p>Le compte Imperial est ouvert. Le client tape son code dans l’app.</p>
        <CodeNotice result={result} />
        <button type="button" className="bi-button is-wide is-solid" onClick={() => onOpenClient(result.clientId)}>
          Ouvrir le dossier
        </button>
      </div>
    )
  }

  const submit = async () => {
    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 7) throw new Error('Numéro au format 555-XXXX.')
    setResult(await activateClient(`${digits.slice(0, 3)}-${digits.slice(3)}`, note))
  }

  return (
    <div className="bi-page-body">
      <PageHeader title="Nouveau client" onBack={onBack} />
      <p className="bi-text">
        Le client reçoit un compte Imperial séparé de son compte Buckme, et un code personnel en message privé sur Discord.
      </p>
      <label className="bi-field">
        <span>Téléphone du client</span>
        <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="555-0000" />
      </label>
      <NoteField value={note} onChange={setNote} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(submit)}>
        Activer l’accès Imperial
      </button>
    </div>
  )
}

function MovePage({ clientId, credit, onBack, onDone }) {
  const file = getFile(clientId)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const { busy, error, run } = useAction()
  if (!file) return null

  const submit = async () => {
    const cents = dollarsToCents(amount)
    if (!cents || Number.isNaN(cents)) throw new Error('Montant invalide.')
    if (reason.trim().length < 3) throw new Error('Indiquez le motif de l’opération.')
    await moveMoney(clientId, { credit, amountCents: cents, reason: reason.trim() })
    onDone(`${credit ? 'Dépôt' : 'Retrait'} de ${formatUSD(cents)} enregistré.`)
  }

  return (
    <div className="bi-page-body">
      <PageHeader title={credit ? 'Dépôt' : 'Retrait'} onBack={onBack} />
      <p className="bi-available">
        {file.client.name} · Solde : <strong>{formatUSD(file.client.balance)}</strong>
      </p>
      <label className="bi-field">
        <span>Montant (USD)</span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} placeholder="0.00" />
      </label>
      <NoteField value={reason} onChange={setReason} required />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className={`bi-button is-wide ${credit ? 'is-solid' : 'is-danger'}`} disabled={busy} onClick={() => run(submit)}>
        {credit ? 'Créditer le compte' : 'Débiter le compte'}
      </button>
      <p className="bi-fine">L’opération apparaît dans l’historique du client et dans le journal d’audit.</p>
    </div>
  )
}

const STATUS_TEXT = {
  suspend: 'Le client ne peut plus ouvrir l’app ni faire de virement jusqu’à la réactivation. Ses cartes restent en l’état.',
  reactivate: 'Le client retrouve son accès avec son code actuel.',
  revoke: 'La révocation est définitive : le client perd l’accès et son compte ne peut plus recevoir de virement.',
}

function StatusPage({ clientId, action, onBack, onDone }) {
  const file = getFile(clientId)
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  const choice = Object.values(STATUS_ACTIONS).flat().find((s) => s.action === action)
  if (!file || !choice) return null
  return (
    <div className="bi-page-body">
      <PageHeader title={choice.label} onBack={onBack} />
      <p className="bi-text">
        <strong>{file.client.name}</strong>. {STATUS_TEXT[action]}
      </p>
      <NoteField value={note} onChange={setNote} />
      <p className="bi-form-error">{error || ' '}</p>
      <button
        type="button"
        className={`bi-button is-wide ${choice.danger ? 'is-danger' : 'is-solid'}`}
        disabled={busy}
        onClick={() => run(() => setClientStatus(clientId, action, note), () => onDone('Accès mis à jour.'))}
      >
        Confirmer
      </button>
    </div>
  )
}

function NewCardPage({ clientId, onBack, onDone }) {
  const file = getFile(clientId)
  const hasPrimary = file?.cards.some((k) => k.kind === 'primary' && k.status !== 'lost' && k.status !== 'disabled')
  const [kind, setKind] = useState(hasPrimary ? 'secondary' : 'primary')
  const [phone, setPhone] = useState('')
  const [relation, setRelation] = useState(RELATIONS[0])
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!file) return null

  const submit = async () => {
    const data = { ...readLimits(pay, withdraw), note }
    if (kind === 'secondary') {
      const digits = phone.replace(/\D/g, '')
      if (digits.length !== 7) throw new Error('Numéro au format 555-XXXX.')
      data.phone = `${digits.slice(0, 3)}-${digits.slice(3)}`
      data.relation = relation
    }
    await createCard(clientId, data)
    onDone('Carte IMPERIAL NOIR créée.')
  }

  return (
    <div className="bi-page-body">
      <PageHeader title="Nouvelle carte" onBack={onBack} />
      <p className="bi-available">{file.client.name}</p>
      <div className="bi-chips">
        <button type="button" className={kind === 'primary' ? 'is-on' : ''} disabled={hasPrimary} onClick={() => setKind('primary')}>
          Carte principale
        </button>
        <button type="button" className={kind === 'secondary' ? 'is-on' : ''} onClick={() => setKind('secondary')}>
          Carte secondaire
        </button>
      </div>
      {hasPrimary && <p className="bi-fine">Le client a déjà une carte principale active.</p>}
      {kind === 'secondary' && (
        <>
          <label className="bi-field">
            <span>Téléphone de la personne autorisée</span>
            <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="555-0000" />
          </label>
          <div className="bi-chips">
            {RELATIONS.map((r) => (
              <button key={r} type="button" className={relation === r ? 'is-on' : ''} onClick={() => setRelation(r)}>
                {r}
              </button>
            ))}
          </div>
        </>
      )}
      <LimitInputs pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} />
      <NoteField value={note} onChange={setNote} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(submit)}>
        Créer la carte
      </button>
    </div>
  )
}

function BankerCardPage({ clientId, cardId, onBack, onDone }) {
  const file = getFile(clientId)
  const card = file?.cards.find((k) => k.id === cardId)
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!card) return null
  const final = card.status === 'lost' || card.status === 'disabled'
  const isMe = getBanker().me.id === clientId

  return (
    <div className="bi-page-body">
      <PageHeader title={card.kind === 'primary' ? 'Carte principale' : 'Carte secondaire'} onBack={onBack} />
      <CardVisual card={card} />
      <section className="bi-panel">
        <div className="bi-panel-row">
          <span>Titulaire</span>
          <strong>
            {card.holder}
            {card.relation ? ` (${card.relation})` : ''}
          </strong>
        </div>
        <div className="bi-panel-row">
          <span>Statut</span>
          <strong>{card.statusLabel}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Expiration</span>
          <strong>{card.expires}</strong>
        </div>
      </section>
      {!final && (
        <section className="bi-panel">
          <LimitBar label="Paiements" used={card.paid30} limit={card.payLimit} />
          <LimitBar label="Retraits" used={card.withdrawn30} limit={card.withdrawLimit} />
        </section>
      )}
      {!final && !isMe && (
        <>
          <section className="bi-section">
            <div className="bi-section-head">
              <h3>Modifier les plafonds</h3>
            </div>
            <LimitInputs
              pay={pay}
              setPay={setPay}
              withdraw={withdraw}
              setWithdraw={setWithdraw}
              placeholders={[formatUSD(card.payLimit), formatUSD(card.withdrawLimit)]}
            />
          </section>
          <NoteField value={note} onChange={setNote} />
          <p className="bi-form-error">{error || ' '}</p>
          <button
            type="button"
            className="bi-button is-wide is-solid"
            disabled={busy || (!pay.trim() && !withdraw.trim())}
            onClick={() => run(() => setCardLimits(clientId, card.id, { ...readLimits(pay, withdraw), note }), () => onDone('Plafonds modifiés.'))}
          >
            Enregistrer les plafonds
          </button>
          <div className="bi-card-actions">
            {(CARD_ACTIONS[card.status] || []).map((s) => (
              <button
                key={s.action}
                type="button"
                className={s.danger ? 'is-danger' : ''}
                disabled={busy}
                onClick={() => run(() => setCardStatus(clientId, card.id, s.action, note), () => onDone('Statut de la carte modifié.'))}
              >
                {s.label}
              </button>
            ))}
          </div>
          {card.status === 'blocked' && <p className="bi-fine">Carte bloquée par le client lui-même : lui seul peut la débloquer.</p>}
        </>
      )}
    </div>
  )
}

function RequestPage({ id, onBack, onDone, onOpenClient }) {
  const request = getBanker().requests.find((r) => r.id === id)
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!request) {
    return (
      <div className="bi-page-body">
        <PageHeader title="Demande" onBack={onBack} />
        <Empty>Cette demande a déjà été traitée.</Empty>
      </div>
    )
  }
  const withLimits = request.kind !== 'disable_card'
  const isMe = getBanker().me.id === request.clientId

  const decide = (accept) =>
    run(
      () => handleRequest(request.id, { accept, ...(accept && withLimits ? readLimits(pay, withdraw) : {}), note }),
      () => onDone(accept ? 'Demande acceptée.' : 'Demande refusée.'),
    )

  return (
    <div className="bi-page-body">
      <PageHeader title="Demande" onBack={onBack} />
      <section className="bi-panel">
        <div className="bi-panel-row">
          <span>Demande</span>
          <strong>{request.label}</strong>
        </div>
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => onOpenClient(request.clientId)}>
          <span>Client</span>
          <strong>{request.clientName} ›</strong>
        </button>
        <div className="bi-panel-row">
          <span>Reçue le</span>
          <strong>{when.format(request.createdAt)}</strong>
        </div>
        {requestDetails(request).map((line) => (
          <div key={line} className="bi-panel-row">
            <span>Détail</span>
            <strong>{line}</strong>
          </div>
        ))}
      </section>
      {isMe ? (
        <p className="bi-fine">C’est votre propre demande : un autre banquier doit la traiter.</p>
      ) : (
        <>
          {withLimits && (
            <>
              <p className="bi-fine">Plafonds accordés : laissez vide pour garder ceux demandés (ou ceux par défaut).</p>
              <LimitInputs pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} />
            </>
          )}
          <NoteField value={note} onChange={setNote} />
          <p className="bi-form-error">{error || ' '}</p>
          <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => decide(true)}>
            Accepter
          </button>
          <button type="button" className="bi-button is-wide is-danger" disabled={busy} onClick={() => decide(false)}>
            Refuser
          </button>
        </>
      )}
    </div>
  )
}

/* ---------- Espace banquier ---------- */

export function BankerSpace({ onExit, onLock, version }) {
  const [tab, setTab] = useState('home')
  const [clientsKind, setClientsKind] = useState('people')
  const [stack, setStack] = useState([])
  const [notice, setNotice] = useState('')
  const scrollRef = useRef(null)
  const top = stack[stack.length - 1]

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [tab, stack.length])

  const push = (page) => {
    setNotice('')
    setStack((s) => [...s, page])
  }
  const pop = () => setStack((s) => s.slice(0, -1))
  // Action faite : on revient à la page d'avant avec un message
  const done = (message) => {
    setStack((s) => s.slice(0, -1))
    setNotice(message)
  }
  const go = (id, kind = 'people') => {
    setStack([])
    setNotice('')
    setTab(id)
    setClientsKind(kind)
  }
  const openClient = (id) => push(fileOf(id))
  const openCompany = (id) => push({ page: 'company', id })
  const replaceTop = (page) => setStack((s) => [...s.slice(0, -1), page])
  const me = getBanker().me.id
  const clientHolder = (id) => {
    const c = getFile(id)?.client
    return c ? { name: c.name, balance: c.balance } : { name: '', balance: 0 }
  }
  const companyHolder = (id) => {
    const c = getCompanyFile(id)?.company
    return c ? { name: c.name, balance: c.balance } : { name: '', balance: 0 }
  }

  let page
  if (top?.page === 'client')
    page = <ClientPage clientId={top.id} push={push} onBack={pop} onOpenTx={(tx) => push({ page: 'tx', tx, cards: getFile(top.id)?.cards })} notice={notice} version={version} />
  else if (top?.page === 'tx') page = <TxDetailPage tx={top.tx} cards={top.cards} onBack={pop} />
  else if (top?.page === 'newClient')
    page = <NewClientPage onBack={pop} onOpenClient={(id) => setStack((s) => [...s.slice(0, -1), { page: 'client', id }])} />
  else if (top?.page === 'move') page = <MovePage clientId={top.clientId} credit={top.credit} onBack={pop} onDone={done} />
  else if (top?.page === 'status') page = <StatusPage clientId={top.clientId} action={top.action} onBack={pop} onDone={done} />
  else if (top?.page === 'newCard') page = <NewCardPage clientId={top.clientId} onBack={pop} onDone={done} />
  else if (top?.page === 'card') page = <BankerCardPage clientId={top.clientId} cardId={top.cardId} onBack={pop} onDone={done} />
  else if (top?.page === 'request') page = <RequestPage id={top.id} onBack={pop} onDone={done} onOpenClient={openClient} />
  else if (top?.page === 'newContract')
    page = <NewContractPage holder={clientHolder(top.clientId)} onSubmit={(d) => openContract(top.clientId, d)} onBack={pop} onDone={done} />
  else if (top?.page === 'contract') {
    const contract = getFile(top.clientId)?.contracts.find((k) => k.id === top.contractId)
    page = contract ? (
      <BankerContractPage
        holder={clientHolder(top.clientId)}
        contract={contract}
        isMe={me === top.clientId}
        onOp={(op) => contractAction(top.clientId, contract.id, op)}
        onClose={(note) => closeContract(top.clientId, contract.id, note)}
        onBack={pop}
        onDone={done}
      />
    ) : null
  } else if (top?.page === 'chat')
    page = (
      <BankerChatPage
        load={() => loadThread(top.id)}
        send={(text) => sendBankerMessage(top.id, text)}
        isMe={me === top.id}
        version={version}
        onBack={pop}
        onOpenFile={() => openClient(top.id)}
      />
    )
  // Entreprises
  else if (top?.page === 'company')
    page = (
      <CompanyFilePage
        companyId={top.id}
        push={push}
        onBack={pop}
        onOpenTx={(tx) => push({ page: 'tx', tx, cards: getCompanyFile(top.id)?.cards })}
        notice={notice}
        version={version}
      />
    )
  else if (top?.page === 'newCompany') page = <NewCompanyPage onBack={pop} onOpenCompany={(id) => replaceTop({ page: 'company', id })} />
  else if (top?.page === 'companyMove') page = <CompanyMovePage companyId={top.companyId} credit={top.credit} onBack={pop} onDone={done} />
  else if (top?.page === 'companyStatus') page = <CompanyStatusPage companyId={top.companyId} action={top.action} onBack={pop} onDone={done} />
  else if (top?.page === 'companyInfo') page = <CompanyInfoPage companyId={top.companyId} onBack={pop} onDone={done} />
  else if (top?.page === 'companyAdmin') page = <CompanyAdminPage companyId={top.companyId} onBack={pop} onDone={done} />
  else if (top?.page === 'companyMember') page = <CompanyMemberPage companyId={top.companyId} memberId={top.memberId} onBack={pop} onDone={done} />
  else if (top?.page === 'companyNewCard') page = <NewSovereignCardPage companyId={top.companyId} onBack={pop} onDone={done} />
  else if (top?.page === 'companyCard')
    page = <BankerSovereignCardPage companyId={top.companyId} cardId={top.cardId} onBack={pop} onDone={done} />
  else if (top?.page === 'companyRequest') page = <CompanyRequestPage id={top.id} onBack={pop} onDone={done} onOpenCompany={openCompany} />
  else if (top?.page === 'companyNewContract')
    page = (
      <NewContractPage holder={companyHolder(top.companyId)} onSubmit={(d) => openCompanyContract(top.companyId, d)} onBack={pop} onDone={done} />
    )
  else if (top?.page === 'companyContract') {
    const file = getCompanyFile(top.companyId)
    const contract = file?.contracts.find((k) => k.id === top.contractId)
    page = contract ? (
      <BankerContractPage
        holder={companyHolder(top.companyId)}
        contract={contract}
        isMe={isMyCompany(file)}
        onOp={(op) => companyContractAction(top.companyId, contract.id, op)}
        onClose={(note) => closeCompanyContract(top.companyId, contract.id, note)}
        onBack={pop}
        onDone={done}
      />
    ) : null
  } else if (top?.page === 'companyChat')
    page = (
      <BankerChatPage
        load={() => loadCompanyThread(top.id)}
        send={(text) => sendCompanyBankerMessage(top.id, text)}
        isMe={Boolean(getCompanyFile(top.id) && isMyCompany(getCompanyFile(top.id)))}
        version={version}
        onBack={pop}
        onOpenFile={() => openCompany(top.id)}
      />
    )
  else if (tab === 'clients') page = <ClientsTab key={clientsKind} push={push} initialKind={clientsKind} />
  else if (tab === 'requests')
    page = (
      <>
        {notice && <p className="bi-notice bi-notice-top">{notice}</p>}
        <RequestsTab push={push} />
      </>
    )
  else if (tab === 'messages') page = (
      <MessagesTab version={version} onOpenChat={(id) => push({ page: 'chat', id })} onOpenCompanyChat={(id) => push({ page: 'companyChat', id })} />
    )
  else if (tab === 'audit') page = <AuditTab push={push} version={version} />
  else page = <HomeTab onExit={onExit} onLock={onLock} go={go} push={push} />

  return (
    <div className="bi-space is-banker">
      <div className="bi-space-scroll" ref={scrollRef}>
        <div key={`${tab}-${stack.length}`} className="bi-space-page">
          {page}
        </div>
      </div>
      <nav className="bi-tabbar">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={tab === t.id && !top ? 'is-on' : ''} onClick={() => go(t.id)}>
            <Icon name={t.icon} size={21} />
            <span>
              {t.label}
              {t.id === 'requests' && pendingCount() > 0 && <span className="bi-tab-count">{pendingCount()}</span>}
              {t.id === 'messages' && unread() > 0 && <span className="bi-tab-count">{unread()}</span>}
            </span>
          </button>
        ))}
      </nav>
    </div>
  )
}
