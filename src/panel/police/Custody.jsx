import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import JailHelp from '../justice/JailHelp'
import './Custody.css'

/* =========================================
   EN CELLULE OU MENOTTÉ (règles côté bot : src/police/custody.js)
   JailScreen   : remplace toutes les pages du panel jusqu'à la fin du temps choisi par l'agent
   CuffedBanner : le panel reste lisible, mais le serveur refuse les actions
   ========================================= */

// Secondes restantes, à l'heure du serveur ; onEnd une seule fois, quand le temps est écoulé
function useSentence(jail, onEnd) {
  const offset = useRef(jail.now - Date.now())
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    offset.current = jail.now - Date.now()
  }, [jail.now])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [])
  const left = Math.max(0, Math.ceil((jail.endsAt - now - offset.current) / 1000))
  const over = left === 0
  useEffect(() => {
    if (!over) return undefined
    const t = setTimeout(onEnd, 800)
    return () => clearTimeout(t)
  }, [over, onEnd, jail.now])
  return left
}

const two = (n) => String(n).padStart(2, '0')
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`)

export function JailScreen({ jail, onEnd }) {
  const left = useSentence(jail, onEnd)
  const whole = Math.max(1, (jail.endsAt - jail.startedAt) / 1000)
  return (
    <section className="pn-page pn-jail" aria-label="En cellule">
      <div className="pn-jail-card">
        <div className="pn-jail-bars" aria-hidden="true" />
        <div className="pn-jail-text">
          <h1>En cellule</h1>
          <strong className="pn-jail-clock" role="timer">{clock(left)}</strong>
          <div className="pn-jail-track" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (1 - left / whole) * 100)}%` }} />
          </div>
          <dl>
            <dt>Motif</dt>
            <dd>{jail.reason}</dd>
            <dt>Placé par</dt>
            <dd>{jail.agent}</dd>
          </dl>
          <JailHelp key={jail.startedAt} onFree={onEnd} />
          <p>Ton panel et ton téléphone sont bloqués jusqu’à ta libération. Le temps continue même si tu fermes la page.</p>
        </div>
      </div>
    </section>
  )
}

export function CuffedBanner() {
  return (
    <p className="pn-cuffed" role="status">
      <Icon name="lock" size={20} />
      <span>
        <strong>Tu es menotté.</strong> Ton téléphone et tes actions sont bloqués tant qu’un agent ne t’a pas libéré.
      </span>
    </p>
  )
}
