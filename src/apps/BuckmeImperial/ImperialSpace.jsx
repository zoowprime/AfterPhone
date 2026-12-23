/* =========================================
   BUCK ME IMPERIAL — ESPACE CLIENT
   Barre d'onglets (Accueil, Mes comptes, Cartes, Virement) + pile de pages
   par-dessus (opération, relevé, carte, demande, virement terminé).
   ========================================= */

import { useEffect, useRef, useState } from 'react'
import { AccountsPage, StatementPage, TxDetailPage } from './ImperialAccount'
import { CardDetailPage, CardRequestPage, CardsPage } from './ImperialCards'
import { HomePage } from './ImperialHome'
import { Icon } from './ImperialParts'
import { TransferDonePage, TransferPage } from './ImperialTransfer'
import { ContractPage, MessagesPage, WealthPage } from './ImperialWealth'
import { phoneStorage } from '../../system/phoneStorage'

const HIDDEN_KEY = 'afterphone.imperial.hidden'

const TABS = [
  { id: 'home', label: 'Accueil', icon: 'home' },
  { id: 'accounts', label: 'Mes comptes', icon: 'accounts' },
  { id: 'cards', label: 'Cartes', icon: 'card' },
  { id: 'transfer', label: 'Virement', icon: 'transfer' },
]

export function ClientSpace({ onBack, onLock, onBanker, companies, onCompany }) {
  const [tab, setTab] = useState('home')
  const [section, setSection] = useState('ops')
  const [transferKey, setTransferKey] = useState(0)
  const [stack, setStack] = useState([]) // pages ouvertes par-dessus l'onglet
  const [notice, setNotice] = useState('')
  const [hidden, setHidden] = useState(() => phoneStorage.getItem(HIDDEN_KEY) === '1')
  const scrollRef = useRef(null)

  const top = stack[stack.length - 1]

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [tab, stack.length])

  const toggleHidden = () => {
    setHidden((h) => {
      phoneStorage.setItem(HIDDEN_KEY, h ? '0' : '1')
      return !h
    })
  }

  const push = (page) => setStack((s) => [...s, page])
  const pop = () => setStack((s) => s.slice(0, -1))
  const openTx = (tx) => push({ page: 'tx', tx })

  const go = (id, params = {}) => {
    setStack([])
    setNotice('')
    if (id === 'accounts') setSection(params.section || 'ops')
    if (id === 'transfer') setTransferKey((k) => k + 1)
    setTab(id)
  }

  let page
  if (top?.page === 'tx') page = <TxDetailPage tx={top.tx} hidden={hidden} onBack={pop} />
  else if (top?.page === 'statement')
    page = <StatementPage statement={top.statement} hidden={hidden} onBack={pop} onOpenTx={openTx} />
  else if (top?.page === 'done') page = <TransferDonePage tx={top.tx} onFinish={() => go('home')} />
  else if (top?.page === 'card')
    page = (
      <CardDetailPage
        cardId={top.cardId}
        hidden={hidden}
        onBack={pop}
        onOpenTx={openTx}
        onDone={(message) => {
          setStack([])
          setNotice(message)
        }}
      />
    )
  else if (top?.page === 'cardRequest')
    page = (
      <CardRequestPage
        kind={top.kind}
        onBack={pop}
        onDone={(message) => {
          setStack([])
          setNotice(message)
        }}
      />
    )
  else if (top?.page === 'wealth')
    page = (
      <WealthPage
        hidden={hidden}
        onBack={pop}
        onOpenContract={(contractId) => push({ page: 'contract', contractId })}
        onMessages={() => push({ page: 'messages' })}
      />
    )
  else if (top?.page === 'contract') page = <ContractPage contractId={top.contractId} hidden={hidden} onBack={pop} />
  else if (top?.page === 'messages') page = <MessagesPage onBack={pop} />
  else if (tab === 'cards')
    page = (
      <CardsPage
        hidden={hidden}
        notice={notice}
        onOpenCard={(cardId) => {
          setNotice('')
          push({ page: 'card', cardId })
        }}
        onRequest={(kind) => {
          setNotice('')
          push({ page: 'cardRequest', kind })
        }}
      />
    )
  else if (tab === 'accounts')
    page = (
      <AccountsPage
        hidden={hidden}
        section={section}
        onSection={setSection}
        onOpenTx={openTx}
        onOpenStatement={(statement) => push({ page: 'statement', statement })}
      />
    )
  else if (tab === 'transfer')
    page = <TransferPage key={transferKey} onDone={(tx) => push({ page: 'done', tx })} />
  else
    page = (
      <HomePage
        hidden={hidden}
        onToggleHidden={toggleHidden}
        onLock={onLock}
        onBack={onBack}
        onBanker={onBanker}
        companies={companies}
        onCompany={onCompany}
        open={push}
        go={go}
        onOpenTx={openTx}
      />
    )

  return (
    <div className="bi-space">
      <div className="bi-space-scroll" ref={scrollRef}>
        <div key={`${tab}-${stack.length}`} className="bi-space-page">
          {page}
        </div>
      </div>
      <nav className="bi-tabbar">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={tab === t.id && !top ? 'is-on' : ''} onClick={() => go(t.id)}>
            <Icon name={t.icon} size={21} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
