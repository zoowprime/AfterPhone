import { useEffect, useState } from 'react'
import { Icon } from '../icons'
import AfterLogo from '../AfterLogo'
import './Boot.css'

/* =========================================
   DÉMARRAGE DU PANEL (plein écran)
   - BootScreen state="loading" : le logo respire, sa barre se remplit de liquide
   - BootScreen state="offline" : le néon du logo grésille ; le panel réessaie tout seul (Panel.jsx)
   - BootDoors : connecté ! Une ligne de néon fend l'écran au milieu du logo,
     les deux moitiés s'écartent et découvrent le panel
   index.html affiche déjà le même logo, au même endroit, avant que le code soit chargé.
   ========================================= */

const SLOW_MS = 7000

function Logo() {
  return (
    <span className="pn-boot-logo" aria-hidden="true">
      <AfterLogo />
      <span className="pn-boot-tube">
        <i />
      </span>
    </span>
  )
}

export function BootScreen({ state, onRetry }) {
  const offline = state === 'offline'
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])
  // « Réessayer » : le bouton tourne un instant, même si la réponse est immédiate
  const [trying, setTrying] = useState(false)
  useEffect(() => {
    if (!trying) return undefined
    const timer = setTimeout(() => setTrying(false), 1200)
    return () => clearTimeout(timer)
  }, [trying])

  return (
    <div className={`pn-boot is-${state}`} role="status">
      <Logo />
      <div className="pn-boot-text">
        <p className="pn-boot-name">
          After <b>Story</b>
        </p>
        {offline ? (
          <div key="offline" className="pn-boot-note">
            <strong>Le serveur est hors ligne</strong>
            <p>Reste ici : on réessaie tout seul, et le panel s’ouvrira dès son retour.</p>
            <button
              type="button"
              className="pn-button"
              disabled={trying}
              onClick={() => {
                setTrying(true)
                onRetry()
              }}
            >
              <Icon name="refresh" size={18} className={trying ? 'pn-spin' : ''} />
              Réessayer
            </button>
          </div>
        ) : (
          <div key="loading" className="pn-boot-note">
            <span className="pn-boot-line" />
            <p>{slow ? 'Le serveur met un peu de temps à répondre…' : 'Connexion à la ville…'}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export function BootDoors() {
  return (
    <div className="pn-doors" aria-hidden="true">
      {['left', 'right'].map((side) => (
        <div key={side} className={`pn-door is-${side}`}>
          <div className="pn-boot is-opening">
            <Logo />
          </div>
        </div>
      ))}
      <span className="pn-doors-line" />
    </div>
  )
}
