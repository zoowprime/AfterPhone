/* =========================================
   BUCKME — APPLICATION BANCAIRE
   Ce fichier gère l'écran d'accueil et la navigation entre les pages.
   Les données passent toutes par buckmeService.js.
   ========================================= */

import { useEffect, useRef, useState } from 'react'
import './Buckme.css'
import buckmeCard from '../../assets/buckme/buckme-compte-courant.png'
import buckmeSavings from '../../assets/buckme/buckme-compte-epargne.png'
import buckmeLogo from '../../assets/buckme/buckme-icon.png'
import {
  getAccount,
  getSavingsTierInfo,
  formatAccountNumber,
  isLoaded,
  loadBuckme,
  onBuckmeChange,
} from './buckmeService'
import { AccountPage } from './BuckmeAccount'
import {
  TransferAmountPage,
  TransferDonePage,
  TransferRecipientPage,
  TransferReviewPage,
} from './BuckmeTransfer'
import { AddContactPage, ContactDetailPage, ContactsPage } from './BuckmeContacts'
import { SavingsDepositPage, SavingsPage } from './BuckmeSavings'
import { PremiumPage } from './BuckmePremium'
import AtmPin from '../../system/AtmPin'
import BuckmePro from '../BuckmePro/BuckmePro'
import BuckmeImperial from '../BuckmeImperial/BuckmeImperial'
import { isUnlocked as isProUnlocked, loadPro, verifyAccessCode as verifyProCode } from '../BuckmePro/buckmeProService'
import { AccessCode } from '../AfterStore/InstalledApp'
import buckmeProIcon from '../buckmepro.png'
import { getBank, loadBank, onBankChange } from './buckmeBank'
import { AccountSwitcher, BankShortcuts, CardsPage, InvoicesPage, LoanPage, LoansPage } from './BuckmeBankPages'

// Buckme Pro ouvert depuis Buckme : même code d'accès que l'app Buckme Pro
function ProSpace({ onBack }) {
  const [state, setState] = useState('loading')
  useEffect(() => {
    loadPro()
      .then(() => setState(isProUnlocked() ? 'open' : 'code'))
      .catch(() => setState('code'))
  }, [])
  if (state === 'loading') return <div className="ia-app ia-soon"><p>Connexion…</p></div>
  if (state === 'open') return <BuckmePro onBack={onBack} onLock={() => setState('code')} />
  return (
    <div className="buckme-embedded-code">
      <button type="button" className="buckme-embedded-back" onClick={onBack} aria-label="Retour à Buckme">
        ‹ Buckme
      </button>
      <AccessCode app={{ name: 'Buckme Pro', icon: buckmeProIcon, accent: '#e0142d' }} verify={verifyProCode} onUnlock={() => setState('open')} />
    </div>
  )
}

const emptyDraft = { amountText: '', recipient: null, note: '' }

function Buckme({ onBack }) {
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

  // Revient à une page déjà ouverte (ou à l'accueil Buckme)
  const popTo = (page) => {
    setNavDirection('pop')
    setStack((previous) => {
      const index = previous.map((entry) => entry.page).lastIndexOf(page)
      return index >= 0 ? previous.slice(0, index + 1) : [previous[0]]
    })
  }

  const startTransfer = (recipient = null) => {
    setDraft({ ...emptyDraft, recipient })
    push('transferAmount')
  }

  // Données du serveur : chargées à l'ouverture, puis toutes les 15 s
  const [loadError, setLoadError] = useState('')
  useEffect(() => {
    const unsubscribe = onBuckmeChange(() => {
      setLoadError('')
      refresh()
    })
    const offBank = onBankChange(refresh)
    const load = () => {
      loadBank().catch(() => {})
      return loadBuckme().catch((error) => setLoadError(error.message))
    }
    load()
    const timer = setInterval(load, 15000)
    return () => {
      unsubscribe()
      offBank()
      clearInterval(timer)
    }
  }, [])

  // Chaque nouvelle page repart du haut
  useEffect(() => {
    if (screenRef.current) screenRef.current.scrollTop = 0
  }, [stack.length, current.page])

  const account = getAccount()
  const bank = getBank()
  const { progress } = getSavingsTierInfo(account.savingsBalance)

  const renderPage = () => {
    // Pas encore de réponse du serveur, ou compte pas encore ouvert
    if (!isLoaded() || !account.unlocked) return renderGate()
    switch (current.page) {
      case 'account':
        return (
          <AccountPage
            onBack={pop}
            onTransfer={() => startTransfer()}
            onContacts={() => push('contacts')}
          />
        )
      case 'transferAmount':
        return (
          <TransferAmountPage
            draft={draft}
            setDraft={setDraft}
            onBack={pop}
            onContinue={() =>
              push(draft.recipient ? 'transferReview' : 'transferRecipient')
            }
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
      case 'contacts':
        return (
          <ContactsPage
            onBack={pop}
            onAdd={() => push('contactAdd')}
            onOpen={(beneficiary) => push('contactDetail', { beneficiary })}
          />
        )
      case 'contactAdd':
        return <AddContactPage onBack={pop} onSaved={pop} />
      case 'contactDetail':
        return (
          <ContactDetailPage
            beneficiary={current.params.beneficiary}
            onBack={pop}
            onSend={(beneficiary) =>
              startTransfer({
                name: beneficiary.name,
                accountNumber: beneficiary.accountNumber,
              })
            }
            onDeleted={pop}
          />
        )
      case 'savings':
        return (
          <SavingsPage
            onBack={pop}
            onDeposit={() => push('savingsDeposit')}
          />
        )
      case 'savingsDeposit':
        return <SavingsDepositPage onBack={pop} onDone={pop} />
      case 'premium':
        return <PremiumPage onBack={pop} />
      case 'cards':
        return <CardsPage bank={bank} onBack={pop} />
      case 'loans':
        return <LoansPage bank={bank} onBack={pop} onOpen={(loanId) => push('loan', { loanId })} />
      case 'loan':
        return <LoanPage bank={bank} loanId={current.params.loanId} onBack={pop} />
      case 'invoices':
        return <InvoicesPage bank={bank} onBack={pop} />
      default:
        return renderHome()
    }
  }

  const renderGate = () => (
    <>
      <header className="buckme-header">
        <div className="buckme-header-left">
          <button
            type="button"
            className="buckme-home-back"
            onClick={onBack}
            aria-label="Retour à l'accueil du téléphone"
          >
            <svg width="11" height="19" viewBox="0 0 11 19" aria-hidden="true">
              <path
                d="M9.5 1.5 2 9.5l7.5 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <img className="buckme-logo-image" src={buckmeLogo} alt="Buckme" />
        </div>
      </header>
      <div className="buckme-divider" />
      <section className="buckme-savings-locked buckme-gate">
        {!isLoaded() ? (
          <>
            <div className="buckme-savings-locked-icon">{loadError ? '⚠️' : '⏳'}</div>
            <h2>{loadError ? 'Connexion impossible' : 'Connexion à Buckme…'}</h2>
            {loadError && <p>{loadError}</p>}
          </>
        ) : (
          <>
            <div className="buckme-savings-locked-icon">🔒</div>
            <h2>Compte pas encore ouvert</h2>
            <p>
              Rendez-vous chez un banquier Buckme pour ouvrir votre compte. Votre numéro
              de compte est déjà réservé :
            </p>
            <strong>{formatAccountNumber(account.accountNumber)}</strong>
          </>
        )}
      </section>
    </>
  )

  const renderHome = () => (
    <>
      <header className="buckme-header">
        <div className="buckme-header-left">
          <button
            type="button"
            className="buckme-home-back"
            onClick={onBack}
            aria-label="Retour à l'accueil du téléphone"
          >
            <svg width="11" height="19" viewBox="0 0 11 19" aria-hidden="true">
              <path
                d="M9.5 1.5 2 9.5l7.5 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <img className="buckme-logo-image" src={buckmeLogo} alt="Buckme" />
        </div>
        <button
          type="button"
          className="buckme-premium"
          onClick={() => push('premium')}
        >
          Premium
        </button>
      </header>

      <div className="buckme-divider" />

      <AccountSwitcher bank={bank} onPro={() => push('pro')} onImperial={() => push('imperial')} />

      <button
        type="button"
        className="buckme-home-visual buckme-home-card-image"
        onClick={() => push('account')}
        aria-label="Ouvrir le compte courant"
      >
        <img src={buckmeCard} alt="Carte Buckme Premium — Compte courant" />
      </button>

      <button
        type="button"
        className="buckme-home-visual buckme-home-savings-image"
        onClick={() => push('savings')}
        aria-label="Ouvrir le compte épargne"
      >
        <img src={buckmeSavings} alt="Illustration Buckme du compte épargne" />
        {!account.savingsUnlocked && (
          <span className="buckme-lock-badge">🔒 Verrouillé</span>
        )}
      </button>

      <div className="buckme-home-progress">
        <div className="buckme-savings-progress-track">
          <div
            className="buckme-savings-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <BankShortcuts
        bank={bank}
        onCards={() => push('cards')}
        onLoans={() => push('loans')}
        onInvoices={() => push('invoices')}
      />

      <button
        type="button"
        className="buckme-family-account"
        onClick={() => push('savings')}
      >
        <span className="buckme-piggy">♧</span>
        <span>Compte épargne familial</span>
      </button>

      <button
        type="button"
        className="buckme-benefits"
        onClick={() => push('premium')}
      >
        <span className="buckme-benefits-icon">♛</span>
        <span>Avantages</span>
        <span className="buckme-benefits-arrow">›</span>
      </button>

      <AtmPin theme="buckme" />
    </>
  )

  // Autres comptes : leur propre app, en plein écran, ouverte depuis Buckme
  if (current.page === 'pro') return <ProSpace onBack={pop} />
  if (current.page === 'imperial') {
    return (
      <div className="buckme-embedded-code is-imperial">
        <button type="button" className="buckme-embedded-back" onClick={pop} aria-label="Retour à Buckme">
          ‹ Buckme
        </button>
        <BuckmeImperial onBack={pop} />
      </div>
    )
  }

  return (
    <div className="buckme-app-screen" ref={screenRef}>
      <div
        key={`${stack.length}-${current.page}`}
        className={`buckme-page buckme-page-${navDirection}`}
      >
        {renderPage()}
      </div>
    </div>
  )
}

export default Buckme
