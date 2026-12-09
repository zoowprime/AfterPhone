import { useState } from 'react'
import { loginWithDiscord, readLoginError } from './api'

/* =========================================
   CONNEXION
   Le joueur se connecte avec son compte Discord. Il doit avoir tapé
   son personnage sur le panel (rôle whitelist) : le téléphone est activé à ce moment-là.
   ========================================= */

function LoginScreen({ status, onRetry }) {
  const [error] = useState(readLoginError)

  return (
    <div className="onboarding ob-step-login">
      <div className="ob-panel">
        <span className="ob-logo" aria-hidden="true">
          <span>A</span>
        </span>
        <h1>After Phone</h1>

        {status === 'loading' && <p>Connexion au serveur…</p>}

        {status === 'offline' && (
          <>
            <p>Le serveur After Story ne répond pas. Réessayez dans un instant.</p>
            <button type="button" className="ob-primary" onClick={onRetry}>
              Réessayer
            </button>
          </>
        )}

        {status === 'out' && (
          <>
            <p>
              Connectez-vous avec votre compte Discord pour retrouver votre numéro et
              votre compte Buckme.
            </p>
            {error && <p className="login-error">{error}</p>}
            <button type="button" className="ob-primary" onClick={loginWithDiscord}>
              Se connecter avec Discord
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default LoginScreen
