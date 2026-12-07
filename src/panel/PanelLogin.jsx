import { useState } from 'react'
import { loginWithDiscord, readLoginError } from '../system/api'
import { Icon } from './icons'
import AfterLogo from './AfterLogo'
import PanelBackdrop from './backdrop/PanelBackdrop'

/* =========================================
   CONNEXION AU PANEL
   Connexion Discord (la même que le téléphone) + rôle whitelist sur le serveur.
   ========================================= */

const DENIED = 'Tu dois être whitelisté sur le serveur Discord pour accéder au panel.'

// Raison d'un retour de connexion raté (?login=…) ; l'adresse est nettoyée
function readPanelLoginError() {
  const reason = new URLSearchParams(window.location.search).get('login')
  const message = readLoginError()
  return reason === 'not_whitelisted' ? DENIED : message
}

function PanelLogin({ status, onRetry, onSignOut }) {
  const [error] = useState(readPanelLoginError)
  const denied = status === 'denied' || (status === 'out' && error === DENIED)

  return (
    <div className="pn-root pn-login">
      <PanelBackdrop />
      <div className={`pn-login-card ${denied ? 'is-denied' : ''}`}>
        <span className="pn-brand-mark pn-brand-mark-lg" aria-hidden="true">
          <AfterLogo />
        </span>
        <h1>
          After <b>Story</b>
        </h1>

        {status === 'loading' && <p>Connexion au serveur…</p>}

        {status === 'offline' && (
          <>
            <p>Le serveur After Story ne répond pas. Réessaie dans un instant.</p>
            <button type="button" className="pn-button" onClick={onRetry}>
              <Icon name="refresh" size={18} />
              Réessayer
            </button>
          </>
        )}

        {denied && (
          <>
            <p className="pn-denied">
              <Icon name="ban" size={22} />
              <span>{DENIED}</span>
            </p>
            <p>Une fois whitelisté, reviens ici et reconnecte-toi.</p>
            <div className="pn-login-actions">
              {status === 'denied' ? (
                <>
                  <button type="button" className="pn-button" onClick={onRetry}>
                    <Icon name="refresh" size={18} />
                    Revérifier
                  </button>
                  <button type="button" className="pn-button pn-button-ghost" onClick={onSignOut}>
                    <Icon name="logout" size={18} />
                    Changer de compte
                  </button>
                </>
              ) : (
                <button type="button" className="pn-button" onClick={loginWithDiscord}>
                  <Icon name="user" size={18} />
                  Se reconnecter avec Discord
                </button>
              )}
            </div>
          </>
        )}

        {status === 'out' && !denied && (
          <>
            <p>Connecte-toi avec ton compte Discord pour retrouver ton personnage, ton inventaire et ton téléphone.</p>
            {error && <p className="pn-error">{error}</p>}
            <button type="button" className="pn-button" onClick={loginWithDiscord}>
              <Icon name="user" size={18} />
              Se connecter avec Discord
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default PanelLogin
