import { useEffect, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import './Session.css'

/* =========================================
   POINTAGE « EN SESSION » (règles côté bot : src/session/presence.js)
   - SessionCard   : carte de l'accueil (Je suis en jeu / Je quitte + jauges)
   - NeedsGauges   : jauges faim et soif (accueil et inventaire)
   - SessionLock   : écran des onglets RP quand le joueur n'est pas en jeu
   - StillThere    : fenêtre « Toujours en jeu ? »
   ========================================= */

const clock = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

function since(ms, now) {
  const minutes = Math.max(0, Math.floor((now - ms) / 60000))
  const h = Math.floor(minutes / 60)
  return h ? `${h} h ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`
}

function Gauge({ icon, label, value, low }) {
  const level = value <= 0 ? 'is-empty' : value < low ? 'is-low' : ''
  return (
    <div className={`pn-need ${level}`}>
      <span className="pn-need-label">
        <Icon name={icon} size={16} />
        {label}
        <strong>{value} %</strong>
      </span>
      <span
        className="pn-need-bar"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-label={label}
      >
        <span style={{ width: `${value}%` }} />
      </span>
    </div>
  )
}

export function NeedsGauges({ session }) {
  if (!session) return null
  const { needs, rules } = session
  return (
    <div className="pn-needs">
      <Gauge icon="food" label="Faim" value={needs.hunger} low={rules.low} />
      <Gauge icon="drop" label="Soif" value={needs.thirst} low={rules.low} />
      {needs.weakened ? (
        <p className="pn-need-note is-danger">
          <Icon name="warning" size={16} />
          Ton personnage est <strong>affaibli</strong> : joue-le comme tel en RP. Mange ou bois vite (l’hôpital le voit).
        </p>
      ) : needs.low ? (
        <p className="pn-need-note">
          <Icon name="warning" size={16} />
          Ton personnage a faim ou soif : mange ou bois quelque chose depuis ton inventaire.
        </p>
      ) : null}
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
  const { rules } = session

  return (
    <section className={`pn-session ${session.active ? 'is-active' : ''}`} aria-label="Pointage en jeu">
      <div className="pn-session-head">
        <span className="pn-session-dot" aria-hidden="true" />
        <div className="pn-session-text">
          <strong>{session.active ? 'Tu es en jeu' : 'Tu n’es pas en jeu'}</strong>
          <span>
            {session.active
              ? `Depuis ${since(session.since, now)} · prochaine vérification vers ${clock(session.promptAt)}`
              : 'Pointe quand tu arrives sur GTA : l’inventaire, le téléphone, les Métiers et les Actions s’ouvrent.'}
          </span>
        </div>
        {session.active ? (
          <button type="button" className="pn-ghost-button" onClick={onStop} disabled={busy}>
            <Icon name="logout" size={18} />
            Je quitte
          </button>
        ) : (
          <button type="button" className="pn-button" onClick={onStart} disabled={busy || !hasCharacter}>
            <Icon name="gamepad" size={20} />
            Je suis en jeu
          </button>
        )}
      </div>

      {hasCharacter && <NeedsGauges session={session} />}

      <p className="pn-session-rules">
        La faim et la soif baissent seulement quand tu es en jeu (−1 % toutes les {rules.hungerMinutesPerPoint} min pour la faim,
        toutes les {rules.thirstMinutesPerPoint} min pour la soif). Toutes les {rules.promptMinutes} min, le panel te demande si tu es
        toujours en jeu : sans réponse sous {rules.answerMinutes} min, tu es dépointé tout seul.
      </p>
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
