import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'

/* =========================================
   BOUTON MUSIQUE (barre du haut)
   Toujours visible. Un clic ouvre un petit panneau néon :
   couper / remettre le son + réglage du volume.
   Fichier de musique introuvable : bouton grisé « Aucune musique ».
   (Pendant le chargement, le panneau s'ouvre déjà : le volume se règle.)
   ========================================= */

function MusicControl({ music }) {
  const { missing, muted, setMuted, volume, setVolume, audible } = music
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  // Fermeture : clic ailleurs ou Échap
  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const icon = missing || !audible ? 'mute' : volume < 50 ? 'soundLow' : 'sound'
  const label = missing ? 'Aucune musique' : 'Musique'

  return (
    <div className="pn-music-wrap" ref={rootRef}>
      <button
        type="button"
        className={`pn-music ${!audible || missing ? 'is-muted' : ''}`}
        onClick={() => setOpen((current) => !current)}
        disabled={missing}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        title={label}
      >
        <Icon name={icon} size={20} />
      </button>

      {open && !missing && (
        <div className="pn-music-pop" role="dialog" aria-label="Réglages de la musique">
          <div className="pn-music-pop-head">
            <span>Musique</span>
            <strong>{audible ? `${volume} %` : 'Coupée'}</strong>
          </div>
          <div className="pn-music-pop-row">
            <button
              type="button"
              className={`pn-music-mute ${audible ? '' : 'is-muted'}`}
              onClick={() => (audible ? setMuted(true) : volume > 0 ? setMuted(false) : setVolume(35))}
              aria-label={audible ? 'Couper la musique' : 'Remettre la musique'}
              title={audible ? 'Couper la musique' : 'Remettre la musique'}
            >
              <Icon name={audible ? (volume < 50 ? 'soundLow' : 'sound') : 'mute'} size={20} />
            </button>
            <input
              type="range"
              className="pn-music-range"
              min="0"
              max="100"
              step="1"
              value={muted ? 0 : volume}
              onChange={(event) => setVolume(event.target.value)}
              aria-label="Volume de la musique"
              style={{ '--pn-range': `${muted ? 0 : volume}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default MusicControl
