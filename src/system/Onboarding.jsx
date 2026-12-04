import { useCallback, useState } from 'react'
import PasscodePad from './PasscodePad'
import { setPasscode } from './systemService'

/* =========================================
   PREMIER LANCEMENT
   1. « Bienvenue sur After Phone » animé → toucher pour continuer
   2. Choix du thème clair / sombre
   3. Code de déverrouillage (facultatif), saisi deux fois
   4. « Tout est prêt »
   Une fois terminé, il n'apparaît plus (systemService.finishSetup).
   ========================================= */

const WELCOME = 'Bienvenue sur After Phone'

function ThemeChoice({ id, label, current, onPick }) {
  return (
    <button
      type="button"
      className={`ob-theme ${current === id ? 'is-active' : ''}`}
      onClick={() => onPick(id)}
    >
      <span className={`ob-theme-preview ob-theme-${id}`}>
        <span className="ob-theme-time">9:41</span>
        <span className="ob-theme-row"><i /><i /><i /><i /></span>
        <span className="ob-theme-row"><i /><i /><i /><i /></span>
        <span className="ob-theme-dock" />
      </span>
      <span className="ob-theme-label">{label}</span>
      <span className="ob-theme-radio" aria-hidden="true" />
    </button>
  )
}

function Onboarding({ theme, onTheme, onFinish }) {
  const [step, setStep] = useState('welcome')
  const [firstCode, setFirstCode] = useState('')
  const [mismatch, setMismatch] = useState(false)

  const onNewCode = useCallback((code) => {
    setFirstCode(code)
    setMismatch(false)
    setStep('confirm')
    return true
  }, [])

  const onConfirmCode = useCallback(
    (code) => {
      if (code !== firstCode) {
        setMismatch(true)
        setFirstCode('')
        setStep('create')
        return false
      }
      setPasscode(code)
      setStep('done')
      return true
    },
    [firstCode],
  )

  return (
    <div className={`onboarding ob-step-${step}`}>
      {step === 'welcome' && (
        <button type="button" className="ob-welcome" onClick={() => setStep('theme')}>
          <span className="ob-glow" aria-hidden="true" />
          <span className="ob-logo" aria-hidden="true">
            <span>A</span>
          </span>
          <span className="ob-hello" aria-label={WELCOME}>
            {WELCOME.split(' ').map((word, w) => (
              <span key={w} className="ob-word" style={{ animationDelay: `${0.5 + w * 0.18}s` }}>
                {word}
              </span>
            ))}
          </span>
          <span className="ob-tap">Touchez pour continuer</span>
        </button>
      )}

      {step === 'theme' && (
        <div className="ob-panel" key="theme">
          <h1>Apparence</h1>
          <p>Choisissez l’apparence d’After Phone. Vous pourrez la changer à tout moment dans le Centre de contrôle.</p>
          <div className="ob-themes">
            <ThemeChoice id="light" label="Clair" current={theme} onPick={onTheme} />
            <ThemeChoice id="dark" label="Sombre" current={theme} onPick={onTheme} />
          </div>
          <button type="button" className="ob-primary" onClick={() => setStep('passcode')}>
            Continuer
          </button>
        </div>
      )}

      {step === 'passcode' && (
        <div className="ob-panel" key="passcode">
          <span className="ob-lock-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M7 10.5V8a5 5 0 0 1 10 0v2.5M5.5 10.5h13a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z" /></svg>
          </span>
          <h1>Code de verrouillage</h1>
          <p>Un code à 4 chiffres protège votre After Phone quand il est verrouillé. C’est facultatif.</p>
          <button type="button" className="ob-primary" onClick={() => setStep('create')}>
            Créer un code
          </button>
          <button type="button" className="ob-secondary" onClick={() => setStep('done')}>
            Plus tard
          </button>
        </div>
      )}

      {step === 'create' && (
        <div className="ob-panel ob-pad" key={`create-${mismatch}`}>
          <PasscodePad
            title="Créez un code"
            subtitle={mismatch ? 'Les codes ne correspondent pas. Réessayez.' : ''}
            onComplete={onNewCode}
            onCancel={() => setStep('passcode')}
            cancelLabel="Retour"
          />
        </div>
      )}

      {step === 'confirm' && (
        <div className="ob-panel ob-pad" key="confirm">
          <PasscodePad
            title="Confirmez le code"
            onComplete={onConfirmCode}
            onCancel={() => setStep('create')}
            cancelLabel="Retour"
          />
        </div>
      )}

      {step === 'done' && (
        <div className="ob-panel" key="done">
          <span className="ob-check" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg>
          </span>
          <h1>Tout est prêt</h1>
          <p>Votre After Phone est configuré. Bon jeu !</p>
          <button type="button" className="ob-primary" onClick={onFinish}>
            Commencer
          </button>
        </div>
      )}
    </div>
  )
}

export default Onboarding
