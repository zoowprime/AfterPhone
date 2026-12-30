import { useEffect, useState } from 'react'
import { getContacts } from '../apps/Phone/phoneService'
import { getConversations } from '../apps/Messages/messagesService'
import { getInstalledApps } from '../apps/AfterStore/storeService'
import { getProfile } from '../system/api'
import { phoneStorage } from '../system/phoneStorage'

/* Premier allumage de l'AfterPad : son nom en grand, puis il reprend tout de l'AfterPhone. */

const KEY = 'afterphone.pad.setup'
export const isPadReady = () => phoneStorage.getItem(KEY) === 'true'

const STEP_MS = 750
const count = (n, one, many) => (n ? `${n} ${n > 1 ? many : one}` : 'Rien pour l’instant')

// step : 'hello' | 'sync'
function PadWelcome({ step, onStep, onDone }) {
  const [done, setDone] = useState(0)
  const items = [
    ['Ton numéro', getProfile()?.phone],
    ['Contacts', count(getContacts().length, 'contact', 'contacts')],
    ['Messages', count(getConversations().length, 'discussion', 'discussions')],
    ['Apps de l’After Store', count(getInstalledApps().length, 'app', 'apps')],
    ['Fond d’écran, code et réglages', 'Les mêmes'],
  ]
  const ready = done >= items.length
  useEffect(() => {
    if (step !== 'sync' || ready) return undefined
    const t = setTimeout(() => setDone((n) => n + 1), STEP_MS)
    return () => clearTimeout(t)
  }, [step, done, ready])

  const finish = () => {
    phoneStorage.setItem(KEY, 'true')
    onDone()
  }

  if (step === 'hello') {
    return (
      <button type="button" className="onboarding pad-hello" onClick={() => onStep('sync')}>
        <span className="ob-glow" aria-hidden="true" />
        <strong>AfterPad</strong>
        <span className="ob-tap">Touche l’écran pour commencer</span>
      </button>
    )
  }
  return (
    <div className="onboarding pad-sync">
      <span className={`pad-link ${ready ? 'is-ready' : ''}`} aria-hidden="true">
        <i className="is-phone" />
        <i className="is-wave" />
        <i className="is-pad" />
      </span>
      <h1>{ready ? 'Ton AfterPad est prêt' : 'Connexion à ton AfterPhone'}</h1>
      <p>Tout reste identique sur les deux : ce que tu fais ici apparaît sur ton téléphone, et l’inverse.</p>
      <ul>
        {items.map(([label, value], i) => (
          <li key={label} className={i < done ? 'is-done' : i === done ? 'is-now' : ''}>
            <span>{label}</span>
            <small>{i < done ? value : ''}</small>
            <b aria-hidden="true">{i < done ? '✓' : ''}</b>
          </li>
        ))}
      </ul>
      <button type="button" className="ob-primary" onClick={finish} disabled={!ready}>
        Commencer
      </button>
    </div>
  )
}

export default PadWelcome
