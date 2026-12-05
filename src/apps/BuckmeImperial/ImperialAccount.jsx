/* =========================================
   BUCK ME IMPERIAL — MES COMPTES
   Opérations (recherche + filtres), relevés mensuels, RIB,
   et le détail d'une opération.
   ========================================= */

import { useMemo, useState } from 'react'
import {
  CATEGORIES,
  categoryOf,
  describe,
  formatAccount,
  formatUSD,
  getAccount,
  getClientInfo,
  getTransactions,
  monthStart,
  statements,
} from './imperialService'
import { Empty, Icon, Money, PageHeader, TxRow } from './ImperialParts'

const DAY = 86400000

const PERIODS = [
  { id: 'all', label: 'Tout' },
  { id: '30', label: '30 jours' },
  { id: 'month', label: 'Ce mois' },
  { id: 'last', label: 'Mois dernier' },
]

function periodRange(id) {
  const now = new Date()
  if (id === '30') return [Date.now() - 30 * DAY, Infinity]
  if (id === 'month') return [monthStart(now), Infinity]
  if (id === 'last') return [monthStart(new Date(now.getFullYear(), now.getMonth() - 1, 1)), monthStart(now)]
  return [0, Infinity]
}

const dayLabel = (ms) => new Date(ms).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const monthLabel = (ms) => new Date(ms).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })

// transactions / cards : par défaut le compte Imperial personnel (aussi utilisé pour l'entreprise)
export function Operations({ hidden, onOpenTx, transactions, cards }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [period, setPeriod] = useState('all')

  const all = transactions || getTransactions()
  const groups = useMemo(() => {
    const [from, to] = periodRange(period)
    const text = query.trim().toLowerCase()
    const list = all.filter((tx) => {
      if (tx.at < from || tx.at >= to) return false
      if (category !== 'all' && categoryOf(tx) !== category) return false
      if (!text) return true
      const info = describe(tx, cards)
      return [info.title, info.kind, tx.note, tx.counterpart?.accountNumber, formatUSD(tx.amount)]
        .join(' ')
        .toLowerCase()
        .includes(text)
    })
    const byDay = []
    for (const tx of list) {
      const label = dayLabel(tx.at)
      const last = byDay[byDay.length - 1]
      if (last?.label === label) last.items.push(tx)
      else byDay.push({ label, items: [tx] })
    }
    return byDay
  }, [all, query, category, period, cards])

  return (
    <>
      <label className="bi-search">
        <Icon name="search" size={16} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher une opération"
          aria-label="Rechercher une opération"
        />
      </label>
      <div className="bi-chips">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" className={category === c.id ? 'is-on' : ''} onClick={() => setCategory(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="bi-chips is-small">
        {PERIODS.map((p) => (
          <button key={p.id} type="button" className={period === p.id ? 'is-on' : ''} onClick={() => setPeriod(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      {groups.length ? (
        groups.map((group) => (
          <section key={group.label} className="bi-day">
            <h4>{group.label}</h4>
            <div className="bi-tx-list">
              {group.items.map((tx) => (
                <TxRow key={tx.id} tx={tx} hidden={hidden} onOpen={onOpenTx} cards={cards} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <Empty>Aucune opération ne correspond.</Empty>
      )}
    </>
  )
}

export function Statements({ hidden, onOpen, list = statements() }) {
  return (
    <div className="bi-tx-list">
      {list.map((s) => (
        <button key={s.from} type="button" className="bi-tx" onClick={() => onOpen(s)}>
          <span className="bi-tx-icon">
            <Icon name="doc" size={16} />
          </span>
          <span className="bi-tx-text">
            <strong className="bi-capitalize">{monthLabel(s.from)}</strong>
            <small>
              {s.transactions.length} opération{s.transactions.length > 1 ? 's' : ''}
            </small>
          </span>
          <Money cents={s.closing} hidden={hidden} />
        </button>
      ))}
    </div>
  )
}

function Rib() {
  const account = getAccount()
  const client = getClientInfo()
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(account.number).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <section className="bi-panel">
      <h3 className="bi-panel-title">Relevé d’identité bancaire</h3>
      <div className="bi-panel-row">
        <span>Titulaire</span>
        <strong>{client.holder}</strong>
      </div>
      <div className="bi-panel-row">
        <span>Banque</span>
        <strong>{account.bank}</strong>
      </div>
      <div className="bi-panel-row">
        <span>Type de compte</span>
        <strong>Compte Imperial</strong>
      </div>
      <div className="bi-panel-row">
        <span>Numéro de compte</span>
        <strong className="bi-mono">{formatAccount(account.number)}</strong>
      </div>
      <button type="button" className="bi-button is-wide" onClick={copy}>
        {copied ? 'Copié' : 'Copier le numéro'}
      </button>
    </section>
  )
}

export function AccountsPage({ hidden, section = 'ops', onSection, onOpenTx, onOpenStatement }) {
  const account = getAccount()
  return (
    <div className="bi-page-body">
      <PageHeader title="Mes comptes" />
      <section className="bi-account-card">
        <small>Compte Imperial</small>
        <Money cents={account.balance} hidden={hidden} className="bi-balance-amount" />
        <span className="bi-mono">{formatAccount(account.number)}</span>
      </section>
      <div className="bi-segment">
        {[
          ['ops', 'Opérations'],
          ['statements', 'Relevés'],
          ['rib', 'RIB'],
        ].map(([id, label]) => (
          <button key={id} type="button" className={section === id ? 'is-on' : ''} onClick={() => onSection(id)}>
            {label}
          </button>
        ))}
      </div>
      {section === 'ops' && <Operations hidden={hidden} onOpenTx={onOpenTx} />}
      {section === 'statements' && <Statements hidden={hidden} onOpen={onOpenStatement} />}
      {section === 'rib' && <Rib />}
    </div>
  )
}

export function TxDetailPage({ tx, hidden, onBack, cards }) {
  const info = describe(tx, cards)
  const rows = [
    ['Type', info.kind],
    ['Date', new Date(tx.at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })],
    tx.counterpart?.accountNumber && ['Compte', formatAccount(tx.counterpart.accountNumber)],
    tx.note && ['Motif', tx.note],
    tx.by?.name && tx.type.startsWith('staff') && ['Par', tx.by.name],
    ['Frais', formatUSD(0)],
    ['Solde après', hidden ? '••••••' : formatUSD(tx.balanceAfter)],
    ['Référence', `WB-${String(tx.id).padStart(8, '0')}`],
  ].filter(Boolean)
  return (
    <div className="bi-page-body">
      <PageHeader title="Opération" onBack={onBack} />
      <section className="bi-detail-head">
        <Money cents={tx.amount} hidden={hidden} sign className={`bi-balance-amount ${tx.amount > 0 ? 'is-in' : ''}`} />
        <p>{info.title}</p>
        <span className="bi-badge">
          <Icon name="check" size={14} /> Effectuée
        </span>
      </section>
      <section className="bi-panel">
        {rows.map(([label, value]) => (
          <div key={label} className="bi-panel-row">
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>
    </div>
  )
}

// Relevé du mois : consultation + téléchargement (fichier CSV)
// holder / accountNumber / cards / filePrefix : pour un autre compte (entreprise)
export function StatementPage({ statement: s, hidden, onBack, onOpenTx, holder, accountNumber, cards, filePrefix = 'releve-imperial' }) {
  const download = () => {
    const rows = [
      ['Banque', 'Winchester Bank'],
      ['Titulaire', holder || getClientInfo().holder],
      ['Compte', accountNumber || getAccount().number],
      ['Période', monthLabel(s.from)],
      ['Solde initial', (s.opening / 100).toFixed(2)],
      ['Solde final', (s.closing / 100).toFixed(2)],
      [],
      ['Date', 'Opération', 'Compte', 'Motif', 'Montant USD', 'Solde USD'],
      ...[...s.transactions].reverse().map((tx) => [
        new Date(tx.at).toLocaleString('fr-FR'),
        `${describe(tx, cards).kind} - ${describe(tx, cards).title}`,
        tx.counterpart?.accountNumber || '',
        tx.note || '',
        (tx.amount / 100).toFixed(2),
        (tx.balanceAfter / 100).toFixed(2),
      ]),
    ]
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    const d = new Date(s.from)
    link.href = url
    link.download = `${filePrefix}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="bi-page-body">
      <PageHeader title="Relevé" onBack={onBack} />
      <section className="bi-panel">
        <h3 className="bi-panel-title bi-capitalize">{monthLabel(s.from)}</h3>
        <div className="bi-panel-row">
          <span>Solde au début du mois</span>
          <Money cents={s.opening} hidden={hidden} />
        </div>
        <div className="bi-panel-row">
          <span>Entrées</span>
          <Money cents={s.incoming} hidden={hidden} className="is-in" />
        </div>
        <div className="bi-panel-row">
          <span>Sorties</span>
          <Money cents={s.outgoing} hidden={hidden} />
        </div>
        <div className="bi-panel-row">
          <span>Solde en fin de période</span>
          <Money cents={s.closing} hidden={hidden} />
        </div>
        <button type="button" className="bi-button is-wide" onClick={download}>
          Télécharger le relevé
        </button>
      </section>
      <section className="bi-section">
        {s.transactions.length ? (
          <div className="bi-tx-list">
            {s.transactions.map((tx) => (
              <TxRow key={tx.id} tx={tx} hidden={hidden} onOpen={onOpenTx} cards={cards} />
            ))}
          </div>
        ) : (
          <Empty>Aucune opération ce mois-ci.</Empty>
        )}
      </section>
    </div>
  )
}
