import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { illegalOfferOp, illegalOverview } from '../panelApi'
import Tablet from './Tablet'

/* =========================================
   MÉTIERS → ILLÉGAL
   - Offres de tablette reçues (accepter = payer en liquide au gérant).
   - « Ouvrir la tablette » si j'ai une tablette sur moi, ou si je suis gérant illégal.
   ========================================= */

const usd = (dollars) => formatMoney(Number(dollars) * 100)

export default function IllegalSection({ onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    illegalOverview()
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  // Les livraisons arrivent en temps réel : on recharge de temps en temps tablette ouverte
  useEffect(() => {
    if (!open) return undefined
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [open, load])

  const answer = async (offer, op) => {
    setBusy(true)
    try {
      const out = await illegalOfferOp(offer.id, op)
      onToast(out.message)
      setData(out)
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }

  const canOpen = data && (data.manager || data.tablets > 0)

  return (
    <section className="pn-staff-card pn-job-illegal-on">
      <header>
        <h3>
          <Icon name="ban" size={20} /> Illégal
        </h3>
        {data?.manager && <span className="pn-badge is-staff">Gérant illégal</span>}
      </header>
      {error && <p className="pn-muted">{error}</p>}
      {!data && !error && <p className="pn-muted">Chargement…</p>}
      {data && (
        <>
          {data.offers.length > 0 && (
            <ul className="pn-staff-items">
              {data.offers.map((o) => (
                <li key={o.id}>
                  <span className="pn-staff-thumb">
                    <Icon name="phone" size={18} />
                  </span>
                  <span className="pn-player-names">
                    <strong>{o.seller} te propose une tablette</strong>
                    <small>
                      {usd(o.price)} en liquide · expire à {new Date(o.expiresAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </small>
                  </span>
                  <span className="pn-staff-card-actions">
                    <button type="button" className="pn-mini" disabled={busy} onClick={() => answer(o, 'accept')}>
                      Acheter
                    </button>
                    <button type="button" className="pn-mini is-danger" disabled={busy} onClick={() => answer(o, 'decline')}>
                      Refuser
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {canOpen ? (
            <button type="button" className="pn-job-tablet" onClick={() => { load(); setOpen(true) }}>
              <span className="pn-job-tablet-art" aria-hidden="true" />
              <span>
                <strong>Ouvrir la tablette</strong>
                <small>
                  {data.manager
                    ? 'Demandes des groupes, imports et ventes'
                    : data.faction ? `${data.faction.name} : fabriquer, commander, membres` : 'Rejoins un groupe, ou crée le tien.'}
                </small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          ) : (
            data.offers.length === 0 && (
              <p className="pn-empty">
                <Icon name="lock" size={18} />
                <span>
                  <strong>Pas de tablette sur toi.</strong> Il en faut une pour accéder au monde illégal : seul le gérant illégal en vend.
                </span>
              </p>
            )
          )}
        </>
      )}
      {open && data && <Tablet data={data} onClose={() => { setOpen(false); load() }} onChanged={(out) => (out?.manager !== undefined ? setData(out) : load())} />}
    </section>
  )
}
