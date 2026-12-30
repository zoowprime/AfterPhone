import { Icon } from '../icons'
import { clockText, useSecondsLeft } from '../live/usePanelLive'
import './Coma.css'

/* =========================================
   DANS LE COMA (règles côté bot : src/hospital/coma.js)
   Le panel reste lisible, mais le serveur refuse les actions et le téléphone.
   ========================================= */

export function ComaBanner({ coma, now }) {
  const left = useSecondsLeft(coma.expiresAt, now)
  return (
    <section className="pn-coma" role="status">
      <Icon name="bed" size={34} />
      <div>
        <strong>Tu es dans le coma</strong>
        <p>
          {coma.taken
            ? 'Un membre de l’hôpital arrive. Reste sur place, sans bouger.'
            : coma.medics
              ? 'Les médecins sont prévenus. Reste sur place, sans bouger.'
              : 'Aucun médecin n’est en jeu pour l’instant. Reste sur place, sans bouger.'}{' '}
          Ton téléphone et tes actions sont bloqués.
        </p>
      </div>
      <span className="pn-coma-clock" role="timer">{clockText(left)}</span>
    </section>
  )
}
