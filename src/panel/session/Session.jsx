import { useEffect, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import './Session.css'

/* =========================================
   POINTAGE « EN SESSION » (règles côté bot : src/session/presence.js)
   - SessionCard   : bandeau de l'accueil (Je suis en jeu / Je quitte)
   - NeedsGauges   : cercles faim (vert) et soif (bleu), dans le résumé de l'inventaire
   - NeedsNote     : avertissement quand une jauge est basse
   - SessionLock   : écran des onglets RP quand le joueur n'est pas en jeu
   - StillThere    : fenêtre « Toujours en jeu ? »
   ========================================= */

const clock = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

function since(ms, now) {
  const minutes = Math.max(0, Math.floor((now - ms) / 60000))
  const h = Math.floor(minutes / 60)
  return h ? `${h} h ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`
}

// Icônes dessinées dans les cercles : pilon de poulet (faim) et goutte d'eau (soif)
const NEED_ICONS = {
  hunger: (
    <path d="M14.6 3.2a6.2 6.2 0 0 1 3.4 11.3c-1.7 1.2-3.8 1.3-5.5.5l-3.3 3.4a2.1 2.1 0 1 1-2.9 2.5 2.1 2.1 0 1 1-2.5-2.9l3.4-3.3c-.8-1.7-.7-3.8.5-5.5a6.2 6.2 0 0 1 6.9-6z" />
  ),
  thirst: <path d="M12 2.5c3.6 4.5 6.2 8 6.2 11.2a6.2 6.2 0 0 1-12.4 0c0-3.2 2.6-6.7 6.2-11.2z" />,
}

// Cercle façon FiveM : l'anneau se vide avec la jauge ; un clic affiche le pourcentage exact
const RING_R = 26
const RING_LEN = 2 * Math.PI * RING_R

function NeedRing({ kind, label, value, low }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!shown) return undefined
    const timer = setTimeout(() => setShown(false), 3500)
    return () => clearTimeout(timer)
  }, [shown])
  const level = value <= 0 ? 'is-empty' : value < low ? 'is-low' : ''
  return (
    <button
      type="button"
      className={`pn-ring is-${kind} ${level} ${shown ? 'is-shown' : ''}`}
      onClick={() => setShown((s) => !s)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={`${label} : ${value} %`}
      title={`${label} : ${value} %`}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="pn-ring-disc" cx="32" cy="32" r="22" />
        <circle className="pn-ring-track" cx="32" cy="32" r={RING_R} />
        <circle
          className="pn-ring-bar"
          cx="32"
          cy="32"
          r={RING_R}
          strokeDasharray={RING_LEN}
          strokeDashoffset={RING_LEN * (1 - Math.max(0, Math.min(100, value)) / 100)}
        />
        <g className="pn-ring-icon" transform="translate(18.2 18.2) scale(1.15)">
          {NEED_ICONS[kind]}
        </g>
      </svg>
      <span className="pn-ring-value">
        {label} <strong>{value} %</strong>
      </span>
    </button>
  )
}

export function NeedsGauges({ session }) {
  if (!session) return null
  const { needs, rules } = session
  return (
    <div className="pn-rings">
      <NeedRing kind="hunger" label="Faim" value={needs.hunger} low={rules.low} />
      <NeedRing kind="thirst" label="Soif" value={needs.thirst} low={rules.low} />
    </div>
  )
}

// Message au-dessus de l'inventaire, seulement quand une jauge est basse
export function NeedsNote({ session }) {
  if (!session?.needs.weakened && !session?.needs.low) return null
  const { needs } = session
  return (
    <div className="pn-needs">
      {needs.weakened ? (
        <p className="pn-need-note is-danger">
          <Icon name="warning" size={16} />
          Ton personnage est <strong>affaibli</strong> : joue-le comme tel en RP. Mange ou bois vite (l’hôpital le voit).
        </p>
      ) : (
        <p className="pn-need-note">
          <Icon name="warning" size={16} />
          Ton personnage a faim ou soif : mange ou bois quelque chose depuis ton inventaire.
        </p>
      )}
    </div>
  )
}

export function SessionCard({ session, hasCharacter, onStart, onStop, busy }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!session?.active) return undefined
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [session?.active])
  if (!session) return null

  return (
    <section className={`pn-session ${session.active ? 'is-active' : ''}`} aria-label="Pointage en jeu">
      <div className="pn-session-head">
        <span className="pn-session-dot" aria-hidden="true" />
        <div className="pn-session-text">
          <strong>{session.active ? 'En jeu' : 'Pas en jeu'}</strong>
          <span>
            {session.active
              ? `Depuis ${since(session.since, now)}`
              : 'Tu es sur GTA ?'}
            {session.active && <em> · vérification vers {clock(session.promptAt)}</em>}
          </span>
        </div>
        {session.active ? (
          <button type="button" className="pn-ghost-button" onClick={onStop} disabled={busy}>
            Je quitte
          </button>
        ) : (
          <button type="button" className={`pn-button ${busy ? 'is-busy' : ''}`} onClick={onStart} disabled={busy || !hasCharacter}>
            <Icon name="gamepad" size={20} />
            Je suis en jeu
          </button>
        )}
      </div>
    </section>
  )
}

// Onglet RP fermé hors session
export function SessionLock({ title, icon, hasCharacter, onStart, busy }) {
  return (
    <section className="pn-page">
      <div className="pn-session-lock">
        <span className="pn-session-lock-icon">
          <Icon name="lock" size={34} />
        </span>
        <h1>
          {icon && <Icon name={icon} size={22} />}
          {title} verrouillé
        </h1>
        <p>
          {hasCharacter
            ? 'Le RP ne s’ouvre que quand tu es en jeu. Pointe ton arrivée pour débloquer ton inventaire, ton téléphone, les Métiers et les Actions.'
            : 'Crée d’abord ton personnage, puis pointe ton arrivée en jeu.'}
        </p>
        {hasCharacter && (
          <button type="button" className="pn-button" onClick={onStart} disabled={busy}>
            <Icon name="gamepad" size={20} />
            Je suis en jeu
          </button>
        )}
      </div>
    </section>
  )
}

// « Toujours en jeu ? » : Oui (compteur remis à zéro) ou Je quitte
export function StillThere({ session, onConfirm, onStop, busy }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const left = Math.max(0, Math.ceil((session.deadline - now) / 1000))
  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  return (
    <Dialog
      title="Toujours en jeu ?"
      icon="gamepad"
      onClose={onConfirm}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onStop} disabled={busy}>
            Non, je quitte
          </button>
          <button type="button" className="pn-button" onClick={onConfirm} disabled={busy}>
            Oui, je suis en jeu
          </button>
        </>
      }
    >
      <p>
        Confirme que tu joues toujours. Sans réponse dans <strong>{text}</strong>, tu seras dépointé et le RP se verrouillera.
      </p>
    </Dialog>
  )
}
