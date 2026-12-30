import { Suspense, lazy, useEffect, useState } from 'react'
import './InstalledApp.css'
import BuckmePro from '../BuckmePro/BuckmePro'
import Rydeme from '../Rydeme/Rydeme'
import Vitrine from '../Vitrine/Vitrine'
import BuckmeImperial from '../BuckmeImperial/BuckmeImperial'
import {
  hasCompany as hasBuckmeProCompany,
  isUnlocked as isBuckmeProUnlocked,
  loadPro,
  verifyAccessCode as verifyBuckmeProCode,
} from '../BuckmePro/buckmeProService'

// Jeux : chargés seulement à l'ouverture (le téléphone démarre plus vite)
const PiouPiou = lazy(() => import('../PiouPiou/PiouPiou'))
const TourBancale = lazy(() => import('../TourBancale/TourBancale'))
const CoursMado = lazy(() => import('../CoursMado/CoursMado'))
const ChaudDevant = lazy(() => import('../ChaudDevant/ChaudDevant'))

/* =========================================
   APP INSTALLÉE
   -----------------------------------------
   - Buckme Pro : vraie app, derrière l'écran du code d'accès.
     Le code est vérifié par le serveur AfterBot (créé par le banquier
     avec /banque pro-creer). Les membres de l'équipe entrent sans code.
   - Les autres (Santé, jeux, Dark Chat) seront construites plus tard :
     apps normales => « Bientôt disponible » ;
     apps à code (needsCode) => écran du code, qui refuse tout code.
   ========================================= */

// Apps déjà construites : écran de l'app + vérification de son code
const REAL_APPS = {
  buckmepro: {
    Screen: BuckmePro,
    load: loadPro,
    hasAccess: hasBuckmeProCompany,
    isUnlocked: isBuckmeProUnlocked,
    verify: verifyBuckmeProCode,
    noAccess: 'Aucun compte entreprise. Un banquier Buckme doit en créer un pour votre entreprise.',
  },
  // Buck Me Imperial gère lui-même son ouverture et son code (style banque privée)
  buckmeimperial: { Screen: BuckmeImperial, standalone: true },
  // Catalogues et commandes des entreprises : ouverte à tous
  vitrine: { Screen: Vitrine, standalone: true },
  // Taxis : commander une course, ouverte à tous
  rydeme: { Screen: Rydeme, standalone: true },
  // Jeux
  flappybird: { Screen: PiouPiou, standalone: true, game: true },
  trickytower: { Screen: TourBancale, standalone: true, game: true },
  coursmado: { Screen: CoursMado, standalone: true, game: true },
  chauddevant: { Screen: ChaudDevant, standalone: true, game: true },
}

const CODE_LENGTH = 6
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

export function AccessCode({ app, verify, onUnlock }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(false)
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)

  const press = (key) => {
    if (success) return
    if (key === 'del') {
      setCode((c) => c.slice(0, -1))
      return
    }
    setError(false)
    setCode((c) => (c.length < CODE_LENGTH ? c + key : c))
  }

  // 6 chiffres tapés : on vérifie (les apps sans vérification refusent tout)
  useEffect(() => {
    if (code.length !== CODE_LENGTH) return undefined
    let cancelled = false
    const t = setTimeout(async () => {
      let ok = false
      let reason = 'Code invalide'
      try {
        ok = Boolean(await verify?.(code))
      } catch (verifyError) {
        reason = verifyError.message
      }
      if (cancelled) return
      if (ok) {
        setSuccess(true)
        return
      }
      setMessage(reason)
      setError(true)
      setCode('')
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [code, verify])

  // Bon code : petite animation, puis l'app s'ouvre
  useEffect(() => {
    if (!success) return undefined
    const t = setTimeout(() => onUnlock?.(), 420)
    return () => clearTimeout(t)
  }, [success, onUnlock])

  return (
    <div
      className={`ia-app ia-locked ${success ? 'is-unlocking' : ''}`}
      style={{ '--ia-accent': app.accent }}
    >
      <img className="ia-lock-icon" src={app.icon} alt="" />
      <h2>{app.name}</h2>
      <p className="ia-lock-hint">Entrer le code d’accès</p>

      <div className={`ia-dots ${error ? 'is-error' : ''} ${success ? 'is-success' : ''}`}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span key={i} className={i < code.length ? 'is-filled' : ''} />
        ))}
      </div>
      <p className="ia-lock-error">{error ? message || 'Code invalide' : ' '}</p>

      <div className="ia-keypad">
        {KEYS.map((key, i) =>
          key === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              className={key === 'del' ? 'ia-key-del' : 'ia-key'}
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

function InstalledApp({ app, onStatusBarLight, onBack }) {
  const real = REAL_APPS[app.id]
  // 'loading' | 'none' (pas d'accès) | 'error' | 'ready'
  const [status, setStatus] = useState(real ? 'loading' : 'ready')
  const [loadError, setLoadError] = useState('')
  const [unlocked, setUnlocked] = useState(false)

  // Apps reliées au serveur : on demande d'abord si le joueur y a accès
  useEffect(() => {
    if (!real || real.standalone) return undefined
    let cancelled = false
    real
      .load()
      .then(() => {
        if (cancelled) return
        setUnlocked(real.isUnlocked())
        setStatus(real.hasAccess() ? 'ready' : 'none')
      })
      .catch((error) => {
        if (cancelled) return
        setLoadError(error.message)
        setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [real])

  // Écran de code sombre : barre d'état en blanc
  useEffect(() => {
    if (!app.needsCode) return undefined
    onStatusBarLight?.(true)
    return () => onStatusBarLight?.(false)
  }, [app.needsCode, onStatusBarLight])

  if (real?.game) {
    return (
      <Suspense fallback={<div className="ia-app ia-game-loading" />}>
        <real.Screen onBack={onBack} onStatusBarLight={onStatusBarLight} />
      </Suspense>
    )
  }
  if (real?.standalone) return <real.Screen onBack={onBack} onStatusBarLight={onStatusBarLight} />

  if (real) {
    if (status !== 'ready') {
      return (
        <div className="ia-app ia-soon">
          <img className="ia-soon-icon" src={app.icon} alt="" />
          <h2>{app.name}</h2>
          <p>
            {status === 'loading' && 'Connexion…'}
            {status === 'none' && real.noAccess}
            {status === 'error' && loadError}
          </p>
          <button type="button" className="ia-back-button" onClick={onBack}>
            Retour
          </button>
        </div>
      )
    }
    if (unlocked) {
      return <real.Screen onBack={onBack} onLock={() => setUnlocked(false)} />
    }
    return (
      <AccessCode
        app={app}
        verify={real.verify}
        onUnlock={() => setUnlocked(true)}
      />
    )
  }

  if (app.needsCode) return <AccessCode app={app} />

  return (
    <div className="ia-app ia-soon">
      <img className="ia-soon-icon" src={app.icon} alt="" />
      <h2>{app.name}</h2>
      <p>Bientôt disponible</p>
    </div>
  )
}

export default InstalledApp
