import { useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { clockText, useSecondsLeft } from '../live/usePanelLive'
import { emergencyTake, emergencyWake } from '../panelApi'
import { openMap } from '../panelNav'
import { useEmergencies } from './emergencyFeed'
import './Emergencies.css'

/* =========================================
   URGENCES : les joueurs dans le coma (premier onglet de l'hôpital)
   1. L'alerte arrive en direct, avec le lieu et le temps restant (15 minutes au plus).
   2. « Je m'en occupe » : elle quitte la carte de toute l'équipe, et le nom du patient s'affiche.
   3. « Réveiller » : le geste part dans le chat RP en mentionnant le patient, et les indices s'affichent.
   La raison du coma n'est jamais envoyée ici : seulement les indices tirés d'elle.
   ========================================= */

const SCRIPT_MAX = 240
const CLUES = {
  body: { icon: 'medical', label: 'Sur le corps' },
  detail: { icon: 'search', label: 'En regardant de près' },
  scene: { icon: 'eye', label: 'Autour du patient' },
  says: { icon: 'chat', label: 'Le patient' },
}
const hour = (at) => new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

function Clues({ clues }) {
  return (
    <ul className="pn-clues">
      {clues.map((c) => (
        <li key={c.text}>
          <Icon name={CLUES[c.kind].icon} size={26} />
          <span>
            <small>{CLUES[c.kind].label}</small>
            {c.text}
          </span>
        </li>
      ))}
    </ul>
  )
}

function Emergency({ e, now, canWake, busy, onTake, onWake }) {
  const left = useSecondsLeft(e.expiresAt, now)
  return (
    <li className={`pn-emergency ${e.takenBy ? 'is-taken' : ''}`}>
      <i className="pn-emergency-dot" aria-hidden="true" />
      <div className="pn-emergency-text">
        <strong>{e.name || 'Personne inconsciente'}</strong>
        <p>
          {e.place}. Signalé à {hour(e.at)}.{e.takenBy && ` Pris en charge par ${e.takenBy}.`}
        </p>
      </div>
      <span className={`pn-emergency-clock ${left < 180 ? 'is-short' : ''}`} role="timer" aria-label="Temps restant">
        {clockText(left)}
      </span>
      <div className="pn-emergency-buttons">
        {!e.takenBy && (
          <button type="button" className="pn-button" disabled={busy} onClick={() => onTake(e)}>
            Je m’en occupe
          </button>
        )}
        {e.takenBy && canWake && (
          <button type="button" className="pn-button" disabled={busy} onClick={() => onWake(e)}>
            Réveiller
          </button>
        )}
        <button type="button" className="pn-ghost-button" onClick={() => openMap(e.takenBy ? { spot: { x: e.x, y: e.y, name: e.place } } : { alertId: `coma-${e.id}` })}>
          <Icon name="map" size={17} /> Voir sur la carte
        </button>
      </div>
    </li>
  )
}

function WakeDialog({ e, script, onClose, onToast }) {
  const [text, setText] = useState(script)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [woken, setWoken] = useState(null)

  const wake = async () => {
    setBusy(true)
    setError('')
    try {
      const out = await emergencyWake(e.id, text)
      setWoken(out.woken)
      onToast?.(out.message)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  if (woken) {
    return (
      <Dialog title={`${woken.name} se réveille`} icon="medical" onClose={onClose} footer={<button type="button" className="pn-button" onClick={onClose}>Continuer la scène</button>}>
        <p>Voici ce que ton personnage remarque. Sers-t’en pour jouer les soins et trouver ce qui s’est passé.</p>
        <Clues clues={woken.clues} />
        <p className="pn-muted">Le patient a oublié les 15 minutes avant son coma. Ces indices restent dans l’onglet Urgences.</p>
      </Dialog>
    )
  }
  return (
    <Dialog
      title={`Réveiller ${e.name}`}
      icon="medical"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={wake} disabled={busy || text.trim().length < 10}>
            {busy ? 'Un instant…' : 'Réveiller'}
          </button>
        </>
      }
    >
      <p>Fais-le une fois sur place, à côté de la personne. Ton geste s’affiche dans les actions RP et mentionne {e.name}.</p>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Ce que fait ton personnage</span>
        <textarea className="pn-input" rows={4} maxLength={SCRIPT_MAX} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

export default function Emergencies({ onToast }) {
  const { list, woken, canWake, script, now } = useEmergencies()
  const [busy, setBusy] = useState(false)
  const [waking, setWaking] = useState(null)

  const take = async (e) => {
    setBusy(true)
    try {
      onToast?.((await emergencyTake(e.id)).message)
    } catch (failure) {
      onToast?.(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="warning" size={20} /> Urgences en cours
          </h3>
          {list.length > 0 && <span className="pn-badge is-good">{list.length}</span>}
        </header>
        {list.length === 0 ? (
          <p className="pn-muted pn-empty-line">Personne n’est dans le coma. Une alerte s’affiche ici et en vert sur la carte dès que ça arrive.</p>
        ) : (
          <ul className="pn-emergencies">
            {list.map((e) => (
              <Emergency key={e.id} e={e} now={now} canWake={canWake} busy={busy} onTake={take} onWake={setWaking} />
            ))}
          </ul>
        )}
        {list.length > 0 && !canWake && <p className="pn-muted pn-staff-hint">Seuls les médecins, infirmiers et ambulanciers peuvent réveiller un patient.</p>}
      </section>

      {woken.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="search" size={20} /> Indices des derniers réveils
            </h3>
          </header>
          {woken.map((w, i) => (
            <details key={w.id} className="pn-woken" open={i === 0}>
              <summary>
                <strong>{w.name}</strong>
                <small>
                  {w.place}, à {hour(w.at)}, par {w.by}
                </small>
              </summary>
              <Clues clues={w.clues} />
            </details>
          ))}
        </section>
      )}

      {waking && <WakeDialog e={waking} script={script} onClose={() => setWaking(null)} onToast={onToast} />}
    </>
  )
}
