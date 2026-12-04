/* =========================================
   BUCK ME IMPERIAL — BANQUE PRIVÉE WINCHESTER
   -----------------------------------------
   L'app gère elle-même son ouverture (pas l'écran de code générique) :
   1. ouverture : logo + « BUCK ME IMPERIAL » pendant le chargement ;
   2. pas d'accès / suspendu / révoqué : message clair ;
   3. accès actif : code à 6 chiffres reçu du banquier ;
   4. espace client.
   Données : imperialService.js (serveur AfterBot).
   ========================================= */

import { useCallback, useEffect, useState } from 'react'
import './BuckmeImperial.css'
import logo from '../../assets/buckmeimperial/buckmeimperial-logo.png'
import { onLive } from '../../system/live'
import { ClientSpace } from './ImperialSpace'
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

function CodePad({ onUnlocked }) {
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
    unlockImperial(code)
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
  }, [code, onUnlocked])

  return (
    <div className="bi-lock">
      <Brand small />
      <p className="bi-lock-hint">Saisissez votre code d’accès</p>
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
    </div>
  )
}

function BuckmeImperial({ onBack }) {
  // 'loading' | 'error' | 'ready'
  const [phase, setPhase] = useState('loading')
  const [errorText, setErrorText] = useState('')
  const [, setVersion] = useState(0)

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

  let content
  if (phase === 'loading' || (phase === 'ready' && !state)) {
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
      </div>
    )
  } else if (!state.unlocked) {
    content = <CodePad onUnlocked={bump} />
  } else {
    content = <ClientSpace onBack={onBack} onLock={lock} />
  }

  return <div className="bi-app-screen">{content}</div>
}

export default BuckmeImperial
