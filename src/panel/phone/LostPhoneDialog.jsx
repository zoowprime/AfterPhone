import { useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { loadPhoneOffer, replacePhone } from '../panelApi'
import './LostPhoneDialog.css'

/* =========================================
   TÉLÉPHONE PERDU OU VOLÉ
   L'onglet Téléphone est verrouillé tant que le joueur n'a pas le sien sur lui.
   Un nouvel appareil retrouve tout et bloque l'ancien.
   ========================================= */

function LostPhoneDialog({ onClose, onBought }) {
  const [offer, setOffer] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    loadPhoneOffer()
      .then(setOffer)
      .catch((e) => setError(e.message))
  }, [])

  const buy = async (pay) => {
    setBusy(true)
    setError('')
    try {
      onBought(await replacePhone(pay))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  const price = offer ? offer.price * 100 : 0
  const choices = offer
    ? [
        { pay: 'cash', icon: 'cash', label: 'Payer en liquide', have: offer.cash * 100, text: 'sur toi' },
        { pay: 'buckme', icon: 'card', label: 'Payer avec Buckme', have: offer.buckme, text: 'sur ton compte' },
      ]
    : []

  return (
    <Dialog title="Tu n’as plus ton AfterPhone" icon="lock" onClose={onClose} busy={busy}>
      <p>
        Il a été volé, donné, jeté ou rangé ailleurs. <strong>Récupère-le</strong>, ou prends-en un nouveau.
      </p>
      <ul className="pn-lost-facts">
        <li>
          <Icon name="check" size={18} />
          Tu retrouves ton numéro, tes messages, tes contacts, tes apps et tes comptes.
        </li>
        <li>
          <Icon name="lock" size={18} />
          L’ancien téléphone est bloqué : celui qui l’a ne peut plus l’ouvrir.
        </li>
      </ul>
      {offer && (
        <>
          <p className="pn-lost-price">
            Nouvel AfterPhone <strong>{formatMoney(price)}</strong>
          </p>
          <div className="pn-lost-pay">
            {choices.map((c) => (
              <button
                key={c.pay}
                type="button"
                className="pn-action"
                onClick={() => buy(c.pay)}
                disabled={busy || c.have === null || c.have < price}
              >
                <Icon name={c.icon} size={20} />
                <span>
                  {c.label}
                  <small>{c.have === null ? 'Compte Buckme pas ouvert' : `${formatMoney(c.have)} ${c.text}`}</small>
                </span>
              </button>
            ))}
          </div>
          {choices.every((c) => c.have === null || c.have < price) && (
            <p className="pn-muted">Pas assez d’argent ? Le staff peut aussi te donner un nouveau téléphone.</p>
          )}
        </>
      )}
      {error && (
        <p className="pn-lost-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

export default LostPhoneDialog
