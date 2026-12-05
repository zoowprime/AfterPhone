/* =========================================
   BUCK ME IMPERIAL — BANQUE PRIVÉE WINCHESTER
   -----------------------------------------
   L'app gère elle-même son ouverture (pas l'écran de code générique) :
   1. ouverture : logo + « BUCK ME IMPERIAL » pendant le chargement ;
   2. pas d'accès / suspendu / révoqué : message clair ;
   3. accès actif : code à 6 chiffres reçu du banquier ;
   4. espace client.
   Les banquiers Winchester ont en plus un « Espace banquier » (leur propre
   code) : clients, entreprises, cartes, demandes, dépôts et journal d'audit.
   Les dirigeants et collaborateurs d'une entreprise cliente ont un « Espace
   entreprise » (code de l'entreprise), séparé de leur espace personnel.
   Données : imperialService.js, companyService.js et bankerService.js.
   ========================================= */

import { useCallback, useEffect, useState } from 'react'
import './BuckmeImperial.css'
import logo from '../../assets/buckmeimperial/buckmeimperial-logo.png'
import { onLive } from '../../system/live'
import { ClientSpace } from './ImperialSpace'
import { BankerSpace } from './ImperialBanker'
import { CompanyLinks, CompanySpace } from './ImperialCompany'
import { forgetCompany, getCompany, loadCompany, lockCompany, unlockCompany } from './companyService'
import { getBanker, loadBanker, lockBanker, unlockBanker } from './bankerService'
import {
  CODE_LENGTH,
  getImperial,
  loadImperial,
  lockImperial,
  unlockImperial,
} from './imperialService'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

const STATUS_TEXT = {
  none: {
    title: 'Accès réservé',
    text: 'Buck Me Imperial est réservé aux clients de la Banque Winchester. Votre banquier active votre accès et vous transmet votre code personnel.',
  },
  suspended: {
    title: 'Accès suspendu',
    text: 'Votre accès a été suspendu temporairement par la Banque Winchester. Contactez votre banquier.',
  },
  revoked: {
    title: 'Accès clôturé',
    text: 'Votre accès Buck Me Imperial a été clôturé par la Banque Winchester.',
  },
}

function Brand({ small = false }) {
  return (
    <div className={`bi-brand ${small ? 'is-small' : ''}`}>
      <img className="bi-brand-logo" src={logo} alt="" draggable="false" />
      <h1 className="bi-brand-name">
        BUCK ME
        <br />
        IMPERIAL
      </h1>
      <div className="bi-rule" />
      <p className="bi-brand-bank">Winchester Bank</p>
    </div>
  )
}

function CodePad({ onUnlocked, unlock = unlockImperial, hint = 'Saisissez votre code d’accès', extra = null }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const press = (key) => {
    // 6 chiffres tapés : on attend la réponse du serveur
    if (success || code.length === CODE_LENGTH) return
    setError('')
    if (key === 'del') setCode((c) => c.slice(0, -1))
    else setCode((c) => (c.length < CODE_LENGTH ? c + key : c))
  }

  useEffect(() => {
    if (code.length !== CODE_LENGTH) return undefined
    let cancelled = false
    unlock(code)
      .then((ok) => {
        if (cancelled) return
        if (ok) {
          setSuccess(true)
          setTimeout(onUnlocked, 650)
        } else {
          setError('Code incorrect')
          setCode('')
        }
      })
      .catch((err) => {
        if (cancelled) return
        setError(err.message)
        setCode('')
      })
    return () => {
      cancelled = true
    }
  }, [code, onUnlocked, unlock])

  return (
    <div className="bi-lock">
      <Brand small />
      <p className="bi-lock-hint">{hint}</p>
      <div className={`bi-dots ${error ? 'is-error' : ''} ${success ? 'is-success' : ''}`}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span key={i} className={i < code.length || success ? 'is-filled' : ''} />
        ))}
      </div>
      <p className="bi-lock-error">{error || ' '}</p>
      <div className="bi-keypad">
        {KEYS.map((key, i) =>
          key === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              className={key === 'del' ? 'bi-key-del' : 'bi-key'}
              onClick={() => press(key)}
              aria-label={key === 'del' ? 'Effacer' : key}
            >
              {key === 'del' ? 'Effacer' : key}
            </button>
          ),
        )}
      </div>
      {extra}
    </div>
  )
}

function BankerLink({ onClick, label = 'Espace banquier' }) {
  return (
    <button type="button" className="bi-banker-link" onClick={onClick}>
      {label}
    </button>
  )
}

function BuckmeImperial({ onBack }) {
  // 'loading' | 'error' | 'ready'
  const [phase, setPhase] = useState('loading')
  const [errorText, setErrorText] = useState('')
  const [, setVersion] = useState(0)
  // 'client' | 'banker' (espace banquier, pour les banquiers nommés)
  const [mode, setMode] = useState('client')
  const [bankerPhase, setBankerPhase] = useState('loading') // loading | ready | error
  const [bankerVersion, setBankerVersion] = useState(0)
  // Espace entreprise ouvert : son id et son état
  const [companyId, setCompanyId] = useState(null)
  const [companyPhase, setCompanyPhase] = useState('loading') // loading | locked | ready | error
  const [companyError, setCompanyError] = useState('')
  const [, setCompanyVersion] = useState(0)

  const reload = useCallback(() => {
    return loadImperial()
      .then(() => {
        setPhase('ready')
        setVersion((v) => v + 1)
      })
      .catch((err) => {
        setErrorText(err.message)
        setPhase('error')
      })
  }, [])

  // Chargement + écran d'ouverture visible au moins un court instant
  useEffect(() => {
    const minimum = new Promise((resolve) => setTimeout(resolve, 900))
    Promise.all([loadImperial(), minimum])
      .then(() => setPhase('ready'))
      .catch((err) => {
        setErrorText(err.message)
        setPhase('error')
      })
  }, [])

  const reloadBanker = useCallback(() => {
    return loadBanker()
      .then(() => {
        setBankerPhase('ready')
        setBankerVersion((v) => v + 1)
      })
      .catch(() => setBankerPhase('error'))
  }, [])

  const openBanker = () => {
    setBankerPhase('loading')
    setMode('banker')
    reloadBanker()
  }

  const exitBanker = () => {
    setMode('client')
    reload()
  }

  const reloadCompany = useCallback(() => {
    if (!companyId) return Promise.resolve()
    return loadCompany(companyId)
      .then(() => {
        setCompanyPhase('ready')
        setCompanyVersion((v) => v + 1)
      })
      .catch((err) => {
        // Code pas encore tapé sur ce téléphone : on le demande
        if (/code de l.entreprise/.test(err.message)) setCompanyPhase('locked')
        else {
          setCompanyError(err.message)
          setCompanyPhase('error')
        }
      })
  }, [companyId])

  const openCompany = (id) => {
    const link = getImperial()?.companies?.find((c) => c.id === id)
    forgetCompany()
    setCompanyError('')
    setCompanyId(id)
    setMode('company')
    setCompanyPhase(link?.unlocked ? 'loading' : 'locked')
  }

  const exitCompany = () => {
    forgetCompany()
    setCompanyId(null)
    setMode('client')
    reload()
  }

  // Code déjà tapé : on charge l'espace entreprise
  useEffect(() => {
    if (mode === 'company' && companyPhase === 'loading') reloadCompany()
  }, [mode, companyPhase, reloadCompany])

  // Espace entreprise ouvert : un collègue ou la banque agit, on se met à jour
  useEffect(() => {
    if (mode !== 'company' || companyPhase !== 'ready') return undefined
    const off = onLive('imperial', reloadCompany)
    const offBank = onLive('bank', reloadCompany)
    return () => {
      off()
      offBank()
    }
  }, [mode, companyPhase, reloadCompany])
  // Espace banquier ouvert : un autre banquier ou un client agit, on se met à jour
  useEffect(() => {
    if (mode !== 'banker') return undefined
    const off = onLive('imperialBanker', reloadBanker)
    const offImperial = onLive('imperial', reloadBanker)
    return () => {
      off()
      offImperial()
    }
  }, [mode, reloadBanker])

  // Le banquier change l'accès (suspension, nouveau code…) : on recharge
  useEffect(() => {
    const offImperial = onLive('imperial', reload)
    const offReset = onLive('reset', reload)
    // Virement reçu sur le compte Imperial : le solde se met à jour
    const offBank = onLive('bank', reload)
    return () => {
      offImperial()
      offReset()
      offBank()
    }
  }, [reload])

  const state = getImperial()
  const bump = useCallback(() => setVersion((v) => v + 1), [])

  const lock = () => {
    lockImperial()
      .then(bump)
      .catch(() => {})
  }

  const banker = mode === 'banker' ? getBanker() : null
  const bankerEntry = state?.banker ? <BankerLink onClick={openBanker} /> : null
  const companyEntry = <CompanyLinks companies={state?.companies} onOpen={openCompany} />
  const company = mode === 'company' ? getCompany() : null
  const companyName = state?.companies?.find((c) => c.id === companyId)?.name || 'votre entreprise'

  let content
  if (mode === 'company') {
    if (companyPhase === 'locked') {
      content = (
        <CodePad
          unlock={(code) => unlockCompany(companyId, code)}
          hint={`Code de l’entreprise · ${companyName}`}
          onUnlocked={() => setCompanyPhase('ready')}
          extra={<BankerLink onClick={exitCompany} label="Retour" />}
        />
      )
    } else if (companyPhase === 'error') {
      content = (
        <div className="bi-message">
          <Brand small />
          <h2>Espace entreprise</h2>
          <p>{companyError}</p>
          <button type="button" className="bi-button" onClick={exitCompany}>
            Retour
          </button>
        </div>
      )
    } else if (companyPhase === 'loading' || !company) {
      content = (
        <div className="bi-splash">
          <Brand />
          <div className="bi-loader" />
        </div>
      )
    } else {
      content = (
        <CompanySpace
          onExit={exitCompany}
          onLock={() =>
            lockCompany()
              .then(() => setCompanyPhase('locked'))
              .catch(() => {})
          }
        />
      )
    }
  } else if (mode === 'banker') {
    if (bankerPhase === 'loading' || (bankerPhase === 'ready' && !banker)) {
      content = (
        <div className="bi-splash">
          <Brand />
          <div className="bi-loader" />
        </div>
      )
    } else if (bankerPhase === 'error' || !banker.banker) {
      content = (
        <div className="bi-message">
          <Brand small />
          <h2>Espace banquier</h2>
          <p>{bankerPhase === 'error' ? 'Connexion impossible. Réessayez.' : 'Cet espace est réservé aux banquiers de la Banque Winchester.'}</p>
          <button type="button" className="bi-button" onClick={exitBanker}>
            Retour
          </button>
        </div>
      )
    } else if (!banker.unlocked) {
      content = (
        <CodePad
          unlock={unlockBanker}
          hint="Code banquier Winchester"
          onUnlocked={reloadBanker}
          extra={<BankerLink onClick={exitBanker} label="Retour" />}
        />
      )
    } else {
      content = (
        <BankerSpace
          version={bankerVersion}
          onExit={exitBanker}
          onLock={() => lockBanker().then(() => setBankerVersion((v) => v + 1)).catch(() => {})}
        />
      )
    }
  } else if (phase === 'loading' || (phase === 'ready' && !state)) {
    content = (
      <div className="bi-splash">
        <Brand />
        <div className="bi-loader" />
      </div>
    )
  } else if (phase === 'error') {
    content = (
      <div className="bi-message">
        <Brand small />
        <h2>Connexion impossible</h2>
        <p>{errorText}</p>
        <button type="button" className="bi-button" onClick={() => { setPhase('loading'); reload() }}>
          Réessayer
        </button>
      </div>
    )
  } else if (state.status !== 'active') {
    const info = STATUS_TEXT[state.status] || STATUS_TEXT.none
    content = (
      <div className="bi-message">
        <Brand small />
        <h2>{info.title}</h2>
        <p>{info.text}</p>
        <button type="button" className="bi-button" onClick={onBack}>
          Retour
        </button>
        {companyEntry}
        {bankerEntry}
      </div>
    )
  } else if (!state.unlocked) {
    content = (
      <CodePad
        onUnlocked={bump}
        extra={
          <>
            {companyEntry}
            {bankerEntry}
          </>
        }
      />
    )
  } else {
    content = (
      <ClientSpace
        onBack={onBack}
        onLock={lock}
        onBanker={state.banker ? openBanker : null}
        companies={state.companies}
        onCompany={openCompany}
      />
    )
  }

  return <div className="bi-app-screen">{content}</div>
}

export default BuckmeImperial
