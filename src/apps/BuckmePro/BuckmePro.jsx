/* =========================================
   BUCKME PRO — APPLICATION DU COMPTE ENTREPRISE
   Écran d'accueil + navigation entre les pages (comme Buckme).
   Les données passent toutes par buckmeProService.js.
   L'écran du code d'accès est géré avant, par InstalledApp.
   ========================================= */

import { useEffect, useRef, useState } from 'react'
import './BuckmePro.css'
import companyCard from '../../assets/buckmepro/buckmepro-compte-entreprise.png'
import proLogo from '../../assets/buckmepro/buckmepro-logo.png'
import { formatMoney } from '../Buckme/buckmeService'
import { COMPANY_CEILING, getCompany, getMembers, getMyRole, loadPro } from './buckmeProService'
import { BackChevron } from './BuckmeProParts'
import { AccountPage } from './BuckmeProAccount'
import {
  TransferAmountPage,
  TransferDonePage,
  TransferRecipientPage,
  TransferReviewPage,
} from './BuckmeProTransfer'
import { MemberDetailPage, TeamAddPage, TeamPage } from './BuckmeProTeam'
import AtmPin from '../../system/AtmPin'

const emptyDraft = { amountText: '', recipient: null, note: '' }

function BuckmePro({ onBack, onLock }) {
  // Pile de navigation façon iOS : on empile en avançant, on dépile en reculant
  const [stack, setStack] = useState([{ page: 'home' }])
  const [navDirection, setNavDirection] = useState('none')
  const [draft, setDraft] = useState(emptyDraft)
  const [, setVersion] = useState(0)
  const screenRef = useRef(null)

  const current = stack[stack.length - 1]
  const refresh = () => setVersion((version) => version + 1)

  const push = (page, params = {}) => {
    setNavDirection('push')
    setStack((previous) => [...previous, { page, params }])
  }

  const pop = () => {
    setNavDirection('pop')
    setStack((previous) => (previous.length > 1 ? previous.slice(0, -1) : previous))
  }

  const popTo = (page) => {
    setNavDirection('pop')
    setStack((previous) => {
      const index = previous.map((entry) => entry.page).lastIndexOf(page)
      return index >= 0 ? previous.slice(0, index + 1) : [previous[0]]
    })
  }

  const startTransfer = () => {
    setDraft(emptyDraft)
    push('transferAmount')
  }

  // Données du serveur : rechargées toutes les 15 s (virements des membres…)
  useEffect(() => {
    const timer = setInterval(() => loadPro().then(refresh).catch(() => {}), 15000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (screenRef.current) screenRef.current.scrollTop = 0
  }, [stack.length, current.page])

  const company = getCompany()
  if (!company) return null
  const role = getMyRole()
  const members = getMembers()
  const ceilingPercent = Math.min((company.balance / (COMPANY_CEILING * 100)) * 100, 100)

  const renderPage = () => {
    switch (current.page) {
      case 'account':
        return (
          <AccountPage
            onBack={pop}
            onTransfer={startTransfer}
            onTeam={() => push('team')}
            onLock={onLock}
          />
        )
      case 'transferAmount':
        return (
          <TransferAmountPage
            draft={draft}
            setDraft={setDraft}
            onBack={pop}
            onContinue={() => push('transferRecipient')}
          />
        )
      case 'transferRecipient':
        return (
          <TransferRecipientPage
            draft={draft}
            setDraft={setDraft}
            onBack={pop}
            onContinue={() => push('transferReview')}
          />
        )
      case 'transferReview':
        return (
          <TransferReviewPage
            draft={draft}
            setDraft={setDraft}
            onBack={pop}
            onDone={(transaction) => push('transferDone', { transaction })}
          />
        )
      case 'transferDone':
        return (
          <TransferDonePage
            transaction={current.params.transaction}
            onFinish={() => popTo('account')}
          />
        )
      case 'team':
        return (
          <TeamPage
            onBack={pop}
            onAdd={() => push('teamAdd')}
            onOpen={(member) => push('member', { member })}
          />
        )
      case 'teamAdd':
        return <TeamAddPage onBack={pop} onAdded={pop} />
      case 'member':
        return <MemberDetailPage member={current.params.member} onBack={pop} onRemoved={pop} />
      default:
        return renderHome()
    }
  }

  const renderHome = () => (
    <>
      <header className="bp-home-header">
        <div className="bp-home-header-left">
          <button
            type="button"
            className="bp-home-back"
            onClick={onBack}
            aria-label="Retour à l'accueil du téléphone"
          >
            <BackChevron />
          </button>
          <img className="bp-logo" src={proLogo} alt="Buckme Pro" />
          <span className="bp-logo-text">
            buckme <small>PRO</small>
          </span>
        </div>
        <button type="button" className="bp-role-pill" onClick={() => push('team')}>
          {role === 'boss' ? 'Patron' : 'Membre'}
        </button>
      </header>

      <div className="bp-divider" />

      <button
        type="button"
        className="bp-home-card"
        onClick={() => push('account')}
        aria-label="Ouvrir le compte entreprise"
      >
        <img src={companyCard} alt="Carte Buckme Professionnel — Compte entreprise" />
      </button>

      <section className="bp-home-summary">
        <div>
          <span>{company.name}</span>
          <strong>{formatMoney(company.balance)}</strong>
        </div>
        <div className="bp-home-progress">
          <div className="bp-home-progress-fill" style={{ width: `${ceilingPercent}%` }} />
        </div>
        <small>Plafond {formatMoney(COMPANY_CEILING * 100)}</small>
      </section>

      <button type="button" className="bp-home-row bp-home-row-primary" onClick={startTransfer}>
        <span className="bp-home-row-icon">↗</span>
        <span>Faire un virement</span>
        <span className="bp-home-row-arrow">›</span>
      </button>

      <button type="button" className="bp-home-row" onClick={() => push('team')}>
        <span className="bp-home-row-icon">♙</span>
        <span>
          Équipe
          <small>
            {members.length
              ? `${members.length} membre${members.length > 1 ? 's' : ''} + le patron`
              : 'Seulement le patron'}
          </small>
        </span>
        <span className="bp-home-row-arrow">›</span>
      </button>

      <AtmPin theme="pro" />
    </>
  )

  return (
    <div className="bp-app-screen" ref={screenRef}>
      <div key={`${stack.length}-${current.page}`} className={`bp-page bp-page-${navDirection}`}>
        {renderPage()}
      </div>
    </div>
  )
}

export default BuckmePro
