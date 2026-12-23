/* =========================================
   BUCK ME IMPERIAL — ESPACE ENTREPRISE
   Le compte de la société, séparé du compte personnel de ses dirigeants.
   Onglets (selon les permissions) : Accueil, Comptes, Cartes, Équipe, Virement.
   Pages : opération, relevé, contrats, documents, conseiller, carte, demande,
   collaborateur. Données : companyService.js (le serveur vérifie chaque droit).
   ========================================= */

import { useEffect, useRef, useState } from 'react'
import logo from '../../assets/buckmeimperial/buckmeimperial-logo.png'
import { can, companyTransactions, companyTransfer, contractOp, getCompany, markCompanyRead, sendCompanyMessage } from './companyService'
import { Operations, StatementPage, Statements, TxDetailPage } from './ImperialAccount'
import { CompanyCardPage, CompanyCardRequestPage, CompanyCardsPage, MemberPage, TeamPage } from './ImperialCompanyCards'
import { BalanceChart, Empty, Icon, Money, PageHeader, TxRow } from './ImperialParts'
import { balanceSeries, dollarsToCents, flows, formatAccount, formatUSD, monthStart, recentRecipients, statements } from './imperialService'
import { useAction } from './imperialShared'
import { TransferDonePage, TransferPage } from './ImperialTransfer'
import { ChatThread, ContractInfo, ContractOps, ContractRow } from './ImperialWealth'
import { getProfile } from '../../system/api'
import { phoneStorage } from '../../system/phoneStorage'

const HIDDEN_KEY = 'afterphone.imperial.hidden'
const day = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

function tabsFor() {
  return [
    { id: 'home', label: 'Accueil', icon: 'home', show: true },
    { id: 'accounts', label: 'Comptes', icon: 'accounts', show: Boolean(getCompany().transactions) },
    { id: 'cards', label: 'Cartes', icon: 'card', show: true },
    { id: 'team', label: 'Équipe', icon: 'users', show: getCompany().me.admin },
    { id: 'transfer', label: 'Virement', icon: 'transfer', show: can('transfers') },
  ].filter((t) => t.show)
}

const contractTotals = (list) => {
  const totals = { savings: 0, loan: 0, investment: 0 }
  for (const c of list || []) if (c.status === 'active') totals[c.kind] += c.balance
  return totals
}

/* ---------- Accueil ---------- */

function CompanyHome({ hidden, onToggleHidden, onExit, onLock, go, open, onOpenTx }) {
  const data = getCompany()
  const c = data.company
  const txs = data.transactions
  const showBalance = data.balance !== undefined
  const totals = contractTotals(data.contracts)
  const month = txs ? flows(monthStart(), Infinity, txs) : null
  const activeCards = data.cards.filter((k) => k.status !== 'disabled').length

  return (
    <div className="bi-home">
      <header className="bi-home-header">
        <button type="button" className="bi-icon-button" onClick={onExit} aria-label="Quitter l'espace entreprise">
          <Icon name="back" size={18} />
        </button>
        <div className="bi-home-title">
          <img src={logo} alt="" />
          <span>BUCK ME IMPERIAL</span>
        </div>
        <button type="button" className="bi-icon-button" onClick={onLock} aria-label="Verrouiller l'espace entreprise">
          <Icon name="lock" size={16} />
        </button>
      </header>

      <section className="bi-welcome">
        <p>Espace entreprise · {data.me.role}</p>
        <h2>{c.name}</h2>
      </section>

      <section className="bi-balance">
        <div className="bi-balance-top">
          <span>Compte professionnel · {formatAccount(c.accountNumber)}</span>
          <button type="button" className="bi-eye" onClick={onToggleHidden} aria-label={hidden ? 'Afficher les montants' : 'Masquer les montants'}>
            <Icon name={hidden ? 'eyeOff' : 'eye'} size={18} />
          </button>
        </div>
        <small>Trésorerie disponible</small>
        {showBalance ? (
          <Money cents={data.balance} hidden={hidden} className="bi-balance-amount" />
        ) : (
          <span className="bi-money bi-balance-amount bi-muted">Non autorisé</span>
        )}
        {showBalance && txs && <BalanceChart points={balanceSeries(30, txs, data.balance)} hidden={hidden} />}
        {month && (
          <div className="bi-balance-flows">
            <div>
              <small>Entrées ce mois</small>
              <Money cents={month.incoming} hidden={hidden} className="is-in" />
            </div>
            <div>
              <small>Sorties ce mois</small>
              <Money cents={month.outgoing} hidden={hidden} />
            </div>
          </div>
        )}
      </section>

      <section className="bi-actions">
        {can('transfers') ? (
          <button type="button" onClick={() => go('transfer')}>
            <Icon name="transfer" />
            <span>Virement</span>
          </button>
        ) : (
          <button type="button" onClick={() => go('cards')}>
            <Icon name="card" />
            <span>Cartes</span>
          </button>
        )}
        <button type="button" onClick={() => open({ page: 'wealth' })} disabled={!data.contracts}>
          <Icon name="chart" />
          <span>Contrats</span>
        </button>
        <button type="button" onClick={() => open({ page: 'documents' })}>
          <Icon name="doc" />
          <span>Documents</span>
        </button>
        <button type="button" onClick={() => open({ page: 'messages' })} className="bi-action-badge">
          <Icon name="mail" />
          <span>Conseiller</span>
          {data.unreadMessages > 0 && <em>{data.unreadMessages}</em>}
        </button>
      </section>

      <section className="bi-panel">
        <h3 className="bi-panel-title">Synthèse</h3>
        {data.contracts && (
          <>
            <button type="button" className="bi-panel-row bi-panel-link" onClick={() => open({ page: 'wealth' })}>
              <span>Épargne et placements</span>
              <Money cents={totals.savings + totals.investment} hidden={hidden} />
            </button>
            <button type="button" className="bi-panel-row bi-panel-link" onClick={() => open({ page: 'wealth' })}>
              <span>Financements (reste dû)</span>
              <Money cents={totals.loan} hidden={hidden} />
            </button>
          </>
        )}
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => go('cards')}>
          <span>Cartes IMPERIAL SOVEREIGN</span>
          <strong className={activeCards ? '' : 'bi-muted'}>
            {activeCards ? `${activeCards} carte${activeCards > 1 ? 's' : ''} ›` : 'Aucune ›'}
          </strong>
        </button>
        {data.spending && (
          <button type="button" className="bi-panel-row bi-panel-link" onClick={() => go('cards')}>
            <span>Dépenses par carte (30 j)</span>
            <Money cents={data.spending.total} hidden={hidden} />
          </button>
        )}
      </section>

      {txs && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Dernières opérations</h3>
            {txs.length > 0 && (
              <button type="button" onClick={() => go('accounts')}>
                Tout voir
              </button>
            )}
          </div>
          {txs.length ? (
            <div className="bi-tx-list">
              {txs.slice(0, 5).map((tx) => (
                <TxRow key={tx.id} tx={tx} hidden={hidden} cards={data.cards} onOpen={onOpenTx} />
              ))}
            </div>
          ) : (
            <Empty>Aucune opération pour le moment.</Empty>
          )}
        </section>
      )}

      <section className="bi-panel">
        <h3 className="bi-panel-title">Fiche de l’entreprise</h3>
        <div className="bi-panel-row">
          <span>Dénomination</span>
          <strong>{c.name}</strong>
        </div>
        {c.registration && (
          <div className="bi-panel-row">
            <span>Enregistrement</span>
            <strong>{c.registration}</strong>
          </div>
        )}
        <div className="bi-panel-row">
          <span>Représentant légal</span>
          <strong>{c.legalRep}</strong>
        </div>
        {c.sector && (
          <div className="bi-panel-row">
            <span>Secteur</span>
            <strong>{c.sector}</strong>
          </div>
        )}
        <div className="bi-panel-row">
          <span>Statut</span>
          <strong className="bi-gold">{c.statusLabel}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Conseiller</span>
          <strong>{c.advisor}</strong>
        </div>
      </section>
    </div>
  )
}

/* ---------- Comptes ---------- */

function CompanyAccounts({ hidden, section, onSection, onOpenTx, onOpenStatement }) {
  const data = getCompany()
  const c = data.company
  const sections = [can('history') && ['ops', 'Opérations'], can('statements') && ['statements', 'Relevés'], ['rib', 'RIB']].filter(Boolean)
  const current = sections.some(([id]) => id === section) ? section : sections[0][0]
  const [copied, setCopied] = useState(false)

  return (
    <div className="bi-page-body">
      <PageHeader title="Comptes" />
      <section className="bi-account-card">
        <small>Compte professionnel · {c.name}</small>
        {data.balance !== undefined ? <Money cents={data.balance} hidden={hidden} className="bi-balance-amount" /> : <span className="bi-muted">Solde non autorisé</span>}
        <span className="bi-mono">{formatAccount(c.accountNumber)}</span>
      </section>
      <div className="bi-segment">
        {sections.map(([id, label]) => (
          <button key={id} type="button" className={current === id ? 'is-on' : ''} onClick={() => onSection(id)}>
            {label}
          </button>
        ))}
      </div>
      {current === 'ops' && <Operations hidden={hidden} onOpenTx={onOpenTx} transactions={data.transactions} cards={data.cards} />}
      {current === 'statements' && <Statements hidden={hidden} onOpen={onOpenStatement} list={statements(data.transactions, c.activatedAt)} />}
      {current === 'rib' && (
        <section className="bi-panel">
          <h3 className="bi-panel-title">Relevé d’identité bancaire</h3>
          <div className="bi-panel-row">
            <span>Titulaire</span>
            <strong>{c.name}</strong>
          </div>
          <div className="bi-panel-row">
            <span>Banque</span>
            <strong>Winchester Bank</strong>
          </div>
          <div className="bi-panel-row">
            <span>Type de compte</span>
            <strong>Compte professionnel Imperial</strong>
          </div>
          <div className="bi-panel-row">
            <span>Numéro de compte</span>
            <strong className="bi-mono">{formatAccount(c.accountNumber)}</strong>
          </div>
          <button
            type="button"
            className="bi-button is-wide"
            onClick={() =>
              navigator.clipboard?.writeText(c.accountNumber).then(() => {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              })
            }
          >
            {copied ? 'Copié' : 'Copier le numéro'}
          </button>
        </section>
      )}
    </div>
  )
}

/* ---------- Virement ---------- */

function companySource() {
  const data = getCompany()
  const account = { number: data.company.accountNumber, balance: data.balance }
  // Mon compte personnel en premier : le virement sera noté « vers un compte personnel »
  const mine = getProfile()?.accountNumber
  const recents = [
    ...(mine ? [{ name: 'Mon compte Buckme (personnel)', accountNumber: mine }] : []),
    ...recentRecipients(6, companyTransactions()).filter((r) => r.accountNumber !== mine),
  ]
  return {
    account,
    fromLabel: data.company.name,
    recents,
    check: ({ amountCents, toAccount }) => {
      if (!amountCents || amountCents <= 0) return 'Saisissez un montant.'
      if (account.balance !== undefined && amountCents > account.balance) return 'Solde de l’entreprise insuffisant.'
      const clean = String(toAccount || '').replace(/\D/g, '')
      if (!/^\d{10}$/.test(clean)) return 'Le numéro de compte doit contenir 10 chiffres.'
      if (clean === account.number) return 'C’est le compte de l’entreprise.'
      return null
    },
    send: async (data) => {
      const next = await companyTransfer(data)
      return (next.transactions || []).find((tx) => tx.amount < 0) || null
    },
  }
}

/* ---------- Contrats ---------- */

function CompanyWealthPage({ hidden, onBack, onOpenContract, onMessages }) {
  const list = getCompany().contracts || []
  const active = list.filter((k) => k.status === 'active')
  const closed = list.filter((k) => k.status !== 'active')
  return (
    <div className="bi-page-body">
      <PageHeader title="Contrats" onBack={onBack} />
      <p className="bi-fine">Épargne, placements et financements de l’entreprise. Les conditions sont négociées avec la banque, contrat par contrat.</p>
      {active.length ? (
        <div className="bi-tx-list">
          {active.map((k) => (
            <ContractRow key={k.id} contract={k} hidden={hidden} onOpen={onOpenContract} />
          ))}
        </div>
      ) : (
        <Empty>Aucun contrat en cours.</Empty>
      )}
      <div className="bi-card-actions">
        <button type="button" onClick={onMessages}>
          Demander un financement ou un placement
        </button>
      </div>
      {closed.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Contrats clôturés</h3>
          </div>
          <div className="bi-tx-list">
            {closed.map((k) => (
              <ContractRow key={k.id} contract={k} hidden={hidden} onOpen={onOpenContract} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function CompanyContractPage({ contractId, hidden, onBack }) {
  const data = getCompany()
  const contract = (data.contracts || []).find((k) => k.id === contractId)
  const [amount, setAmount] = useState('')
  const [notice, setNotice] = useState('')
  const { busy, error, run } = useAction()
  if (!contract) return null
  const type = contract.kind === 'loan' ? 'repay' : 'deposit'
  const pay = contract.status === 'active' && can('payments')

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
      {pay && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>{type === 'repay' ? 'Rembourser' : 'Verser depuis le compte'}</h3>
          </div>
          {data.balance !== undefined && (
            <p className="bi-available">
              Disponible : <strong>{formatUSD(data.balance)}</strong>
            </p>
          )}
          <label className="bi-field">
            <span>Montant (USD)</span>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} placeholder="0.00" />
          </label>
          <p className="bi-form-error">{error || ' '}</p>
          <button type="button" className="bi-button is-wide is-solid" disabled={busy || !amount.trim()} onClick={() => run(submit)}>
            {type === 'repay' ? 'Rembourser' : 'Verser'}
          </button>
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

/* ---------- Documents ---------- */

function DocRow({ title, text, onOpen }) {
  const Tag = onOpen ? 'button' : 'div'
  return (
    <Tag type={onOpen ? 'button' : undefined} className={`bi-tx ${onOpen ? '' : 'is-static'}`} onClick={onOpen}>
      <span className="bi-tx-icon">
        <Icon name="doc" size={16} />
      </span>
      <span className="bi-tx-text">
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
      {onOpen && <span className="bi-chevron">›</span>}
    </Tag>
  )
}

function DocumentsPage({ onBack, onOpenContract, onOpenStatement, onOpenCard }) {
  const data = getCompany()
  const c = data.company
  const contracts = data.contracts || []
  const list = data.transactions && can('statements') ? statements(data.transactions, c.activatedAt) : []
  // Historique des modifications contractuelles : toutes les opérations des contrats
  const changes = contracts
    .flatMap((k) => k.ops.map((o) => ({ ...o, contract: k.title })))
    .sort((a, b) => b.at - a.at)
    .slice(0, 12)

  return (
    <div className="bi-page-body">
      <PageHeader title="Documents" onBack={onBack} />
      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Compte professionnel</h3>
        </div>
        <div className="bi-tx-list">
          <DocRow title="Convention de compte professionnel" text={`Ouvert le ${day(c.activatedAt)} par ${c.activatedBy} · n° ${formatAccount(c.accountNumber)}`} />
        </div>
      </section>
      {data.contracts && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Contrats d’épargne, de placement et de financement</h3>
          </div>
          {contracts.length ? (
            <div className="bi-tx-list">
              {contracts.map((k) => (
                <DocRow key={k.id} title={`${k.kindLabel} « ${k.title} »`} text={`Signé le ${day(k.openedAt)}${k.status === 'active' ? '' : ' · clôturé'}`} onOpen={() => onOpenContract(k.id)} />
              ))}
            </div>
          ) : (
            <Empty>Aucun contrat.</Empty>
          )}
        </section>
      )}
      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Cartes</h3>
        </div>
        {data.cards.length ? (
          <div className="bi-tx-list">
            {data.cards.map((k) => (
              <DocRow key={k.id} title={`IMPERIAL SOVEREIGN •••• ${k.last4}`} text={`${k.holder} · attribuée le ${day(k.createdAt)} · ${k.statusLabel}`} onOpen={() => onOpenCard(k.id)} />
            ))}
          </div>
        ) : (
          <Empty>Aucune carte.</Empty>
        )}
      </section>
      {list.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Relevés bancaires</h3>
          </div>
          <div className="bi-tx-list">
            {list.slice(0, 6).map((s) => (
              <DocRow
                key={s.from}
                title={`Relevé ${new Date(s.from).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`}
                text={`${s.transactions.length} opération${s.transactions.length > 1 ? 's' : ''}`}
                onOpen={() => onOpenStatement(s)}
              />
            ))}
          </div>
        </section>
      )}
      {changes.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Modifications contractuelles</h3>
          </div>
          <div className="bi-tx-list">
            {changes.map((o) => (
              <DocRow key={`${o.contract}-${o.id}`} title={`${o.label} · ${o.contract}`} text={`${day(o.at)} · ${o.by}${o.note ? ` · « ${o.note} »` : ''}`} />
            ))}
          </div>
        </section>
      )}
      <p className="bi-fine">Pour recevoir un autre document, écrivez à votre conseiller.</p>
    </div>
  )
}

/* ---------- Conseiller ---------- */

function CompanyMessagesPage({ onBack }) {
  const data = getCompany()
  const [, setTick] = useState(0)
  const count = data.messages.length

  useEffect(() => {
    markCompanyRead()
      .then(() => setTick((t) => t + 1))
      .catch(() => {})
  }, [count])

  return (
    <div className="bi-page-body">
      <PageHeader title="Conseiller" onBack={onBack} />
      <section className="bi-panel">
        <div className="bi-panel-row">
          <span>Votre conseiller</span>
          <strong>{data.company.advisor}</strong>
        </div>
        <p className="bi-fine">Rendez-vous, financement, placement, cartes, contrats : la banque vous répond ici. Tous les membres de l’entreprise voient cette conversation.</p>
      </section>
      <ChatThread
        messages={data.messages}
        mine={(m) => !m.fromBank}
        onSend={(text) => sendCompanyMessage(text).then(() => setTick((t) => t + 1))}
        placeholder="Écrire au conseiller"
      />
    </div>
  )
}

/* ---------- Espace entreprise ---------- */

export function CompanySpace({ onExit, onLock }) {
  const [tab, setTab] = useState('home')
  const [section, setSection] = useState('ops')
  const [transferKey, setTransferKey] = useState(0)
  const [stack, setStack] = useState([])
  const [notice, setNotice] = useState('')
  const [hidden, setHidden] = useState(() => phoneStorage.getItem(HIDDEN_KEY) === '1')
  const scrollRef = useRef(null)
  const data = getCompany()
  const top = stack[stack.length - 1]
  const tabs = tabsFor()
  const current = tabs.some((t) => t.id === tab) ? tab : 'home'

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [current, stack.length])

  const toggleHidden = () =>
    setHidden((h) => {
      phoneStorage.setItem(HIDDEN_KEY, h ? '0' : '1')
      return !h
    })

  const push = (page) => {
    setNotice('')
    setStack((s) => [...s, page])
  }
  const pop = () => setStack((s) => s.slice(0, -1))
  const done = (message) => {
    setStack((s) => s.slice(0, -1))
    setNotice(message)
  }
  const go = (id) => {
    setStack([])
    setNotice('')
    if (id === 'transfer') setTransferKey((k) => k + 1)
    setTab(id)
  }
  const openTx = (tx) => push({ page: 'tx', tx })
  const cards = data.cards

  let page
  if (top?.page === 'tx') page = <TxDetailPage tx={top.tx} hidden={hidden} cards={cards} onBack={pop} />
  else if (top?.page === 'statement')
    page = (
      <StatementPage
        statement={top.statement}
        hidden={hidden}
        onBack={pop}
        onOpenTx={openTx}
        holder={data.company.name}
        accountNumber={data.company.accountNumber}
        cards={cards}
        filePrefix="releve-entreprise-imperial"
      />
    )
  else if (top?.page === 'done') page = <TransferDonePage tx={top.tx} onFinish={() => go('home')} />
  else if (top?.page === 'wealth')
    page = (
      <CompanyWealthPage
        hidden={hidden}
        onBack={pop}
        onOpenContract={(contractId) => push({ page: 'contract', contractId })}
        onMessages={() => push({ page: 'messages' })}
      />
    )
  else if (top?.page === 'contract') page = <CompanyContractPage contractId={top.contractId} hidden={hidden} onBack={pop} />
  else if (top?.page === 'documents')
    page = (
      <DocumentsPage
        onBack={pop}
        onOpenContract={(contractId) => push({ page: 'contract', contractId })}
        onOpenStatement={(statement) => push({ page: 'statement', statement })}
        onOpenCard={(cardId) => push({ page: 'card', cardId })}
      />
    )
  else if (top?.page === 'messages') page = <CompanyMessagesPage onBack={pop} />
  else if (top?.page === 'card') page = <CompanyCardPage cardId={top.cardId} hidden={hidden} onBack={pop} onOpenTx={openTx} onDone={done} />
  else if (top?.page === 'cardRequest') page = <CompanyCardRequestPage onBack={pop} onDone={done} />
  else if (top?.page === 'member') page = <MemberPage key={top.id || 'new'} memberId={top.id} onBack={pop} onDone={done} />
  else if (current === 'accounts')
    page = (
      <CompanyAccounts
        hidden={hidden}
        section={section}
        onSection={setSection}
        onOpenTx={openTx}
        onOpenStatement={(statement) => push({ page: 'statement', statement })}
      />
    )
  else if (current === 'cards')
    page = (
      <CompanyCardsPage
        hidden={hidden}
        notice={notice}
        onOpenCard={(cardId) => push({ page: 'card', cardId })}
        onRequest={() => push({ page: 'cardRequest' })}
        onOpenTx={openTx}
      />
    )
  else if (current === 'team') page = <TeamPage notice={notice} onOpenMember={(id) => push({ page: 'member', id })} onAdd={() => push({ page: 'member' })} />
  else if (current === 'transfer') page = <TransferPage key={transferKey} source={companySource()} onDone={(tx) => push({ page: 'done', tx })} />
  else
    page = (
      <CompanyHome
        hidden={hidden}
        onToggleHidden={toggleHidden}
        onExit={onExit}
        onLock={onLock}
        go={go}
        open={push}
        onOpenTx={openTx}
      />
    )

  return (
    <div className="bi-space is-company">
      <div className="bi-space-scroll" ref={scrollRef}>
        <div key={`${current}-${stack.length}`} className="bi-space-page">
          {page}
        </div>
      </div>
      <nav className="bi-tabbar">
        {tabs.map((t) => (
          <button key={t.id} type="button" className={current === t.id && !top ? 'is-on' : ''} onClick={() => go(t.id)}>
            <Icon name={t.icon} size={21} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

// Liste des entreprises du joueur (écran d'accueil, écran de code, accueil personnel)
export function CompanyLinks({ companies, onOpen }) {
  if (!companies?.length) return null
  return (
    <div className="bi-company-links">
      {companies.map((c) => (
        <button key={c.id} type="button" className="bi-banker-entry" onClick={() => onOpen(c.id)}>
          <Icon name="bank" size={18} />
          <span>
            {c.name}
            <small>{c.status === 'active' ? `Espace entreprise · ${c.role}` : 'Accès entreprise suspendu'}</small>
          </span>
          <span className="bi-chevron">›</span>
        </button>
      ))}
    </div>
  )
}
