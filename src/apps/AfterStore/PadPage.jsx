import { useState } from 'react'
import './PadPage.css'
import { formatMoney } from '../Buckme/buckmeService'
import { PAD_OPEN, isPad, tellPanel } from '../../system/handset'
import { PAD_COLORS } from '../../system/tablet'

/* =========================================
   AFTERPAD dans l'After Store : la grande carte « Aujourd'hui » et la fiche d'achat
   ========================================= */

// La tablette, dessinée en CSS
export const PadPicture = ({ color = 'lilas' }) => (
  <span className={`as-pad is-${color}`} aria-hidden="true">
    <span className="as-pad-screen">
      <i className="as-pad-widget" /><i className="as-pad-widget" /><i className="as-pad-widget" />
      {Array.from({ length: 12 }, (_, n) => <i key={n} className="as-pad-app" />)}
      <i className="as-pad-dock" />
    </span>
  </span>
)

export function PadCard({ onShow }) {
  return (
    <button type="button" className="as-card as-card-pad is-wide" onClick={onShow}>
      <span className="as-card-kicker">Nouveau : AfterPad</span>
      <span className="as-card-title">Ton AfterPhone, en grand</span>
      <PadPicture />
    </button>
  )
}

const FACTS = [
  ['Tout est déjà dessus', 'Messages, contacts, apps, Buckme : les mêmes que sur ton AfterPhone, à jour en direct.'],
  ['Deux apps côte à côte', 'Réponds à un message en gardant ton compte sous les yeux.'],
  ['Même sans ton téléphone', 'Téléphone perdu ? L’AfterPad continue de marcher, appels compris.'],
  ['À garder sur toi', 'C’est un objet de ton inventaire : on peut te le voler. Tu peux le verrouiller à distance dans Réglages.'],
]

export default function PadPage({ pad, onAuthorize }) {
  const { offer } = pad
  const mine = offer.tablet
  const [color, setColor] = useState(mine?.color || 'lilas')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const price = offer.price * 100
  const choices = [
    { pay: 'buckme', label: 'Payer avec Buckme', have: offer.buckme, where: 'sur ton compte' },
    { pay: 'cash', label: 'Payer en liquide', have: offer.cash * 100, where: 'sur toi' },
  ]

  const buy = async (pay) => {
    setBusy(true)
    setError('')
    try {
      await pad.buy(color, pay)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="as-pad-page">
      <PadPicture color={mine?.held ? mine.color : color} />
      <h2>AfterPad</h2>
      <p className="as-pad-tag">Tout ton AfterPhone, sur un grand écran.</p>

      {mine?.held ? (
        <div className="as-pad-owned">
          <strong>Il est dans ton inventaire</strong>
          {mine.locked ? <p>Il est en mode perdu. Réactive-le dans Réglages, « Mon AfterPad ».</p> : <p>Couleur {PAD_COLORS[mine.color]}, synchronisé avec ton AfterPhone.</p>}
          {!isPad && !mine.locked && (
            <button type="button" className="as-get as-get-big" onClick={() => tellPanel(PAD_OPEN)}>Ouvrir</button>
          )}
        </div>
      ) : (
        <>
          <div className="as-pad-colors" role="radiogroup" aria-label="Couleur">
            {offer.colors.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={color === id} className={`is-${id} ${color === id ? 'is-on' : ''}`} onClick={() => setColor(id)}>
                <i />{PAD_COLORS[id]}
              </button>
            ))}
          </div>
          <p className="as-pad-price">{formatMoney(price)}</p>
          {mine && <p className="as-notice">Ton AfterPad n’est plus sur toi. Si tu en achètes un nouveau, l’ancien est bloqué pour toujours.</p>}
          <div className="as-pad-pay">
            {choices.map((c) => (
              <button key={c.pay} type="button" disabled={busy || c.have === null || c.have < price} onClick={() => (onAuthorize ? onAuthorize(() => buy(c.pay)) : buy(c.pay))}>
                {c.label}
                <small>{c.have === null ? 'Compte pas ouvert' : `${formatMoney(c.have)} ${c.where}`}</small>
              </button>
            ))}
          </div>
          {error && <p className="as-pad-error" role="alert">{error}</p>}
        </>
      )}

      <ul className="as-pad-facts">
        {FACTS.map(([title, text]) => <li key={title}><strong>{title}</strong>{text}</li>)}
      </ul>
    </div>
  )
}
