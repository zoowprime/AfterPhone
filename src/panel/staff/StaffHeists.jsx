import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { staffHeistOp, staffHeists } from '../panelApi'
import { formatWhen } from './staffText'

/* =========================================
   STAFF → ILLÉGAL → BRAQUAGES, CAMBRIOLAGES, VÉHICULES VOLÉS
   En cours et récents, pour vérifier que l'équipe est sur place.
   Arrêter un braquage, rouvrir un lieu avant la fin du délai (droit « entreprises »).
   Les délais, les montants et le minimum de policiers sont dans les réglages.
   ========================================= */

export default function StaffHeists({ onOpen, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => {
    staffHeists()
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [load])
  const act = async (body) => {
    setBusy(true)
    try {
      const out = await staffHeistOp(body)
      setData((d) => ({ ...d, ...out }))
      onToast(out.message)
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }
  if (!data) return error ? <div className="pn-notice"><p>{error}</p></div> : null
  return (
    <section className="pn-staff-card">
      <header>
        <h3>
          <Icon name="target" size={20} /> Braquages et cambriolages
        </h3>
        <span className="pn-badge is-dim">{[...data.heists, ...data.cars].filter((h) => h.live).length} en cours</span>
      </header>
      <p className="pn-muted">Toute l’équipe doit être en jeu dans le lieu annoncé.</p>
      {data.heists.length === 0 && <p className="pn-muted pn-empty-line">Rien pour l’instant.</p>}
      <ul className="pn-staff-items pn-street-sales">
        {data.heists.map((h) => (
          <li key={h.id}>
            <span className="pn-player-names">
              <strong>
                {h.home && 'Cambriolage : '}
                {h.place} {h.live && <span className="pn-badge is-staff">En cours</span>}
              </strong>
              <small>
                {formatWhen(h.at)} · {formatMoney(h.cash * 100)}
                {h.jewels > 0 && `, ${h.jewels} bijoux`}
                {h.goods > 0 && `, ${h.goods} objets`}
              </small>
              <span className="pn-staff-buttons">
                {h.crew.map((c) => (
                  <button key={c.id} type="button" className="pn-link" onClick={() => onOpen(c.id)}>
                    {c.name}
                  </button>
                ))}
              </span>
            </span>
            {h.live && (
              <button type="button" className="pn-mini is-danger" disabled={busy} onClick={() => act({ stop: h.id })}>
                Arrêter
              </button>
            )}
          </li>
        ))}
      </ul>
      {data.cars.length > 0 && (
        <>
          <h4>
            <Icon name="car" size={18} /> Véhicules volés
          </h4>
          <ul className="pn-staff-items pn-street-sales">
            {data.cars.map((c) => (
              <li key={c.id}>
                <span className="pn-player-names">
                  <strong>
                    {c.car}, {c.plate} {c.live && <span className="pn-badge is-staff">En cours</span>}
                  </strong>
                  <small>
                    {formatWhen(c.at)} · {c.from} → {c.to}
                    {c.live ? '' : c.sold ? ` · vendu ${formatMoney(c.earned * 100)}` : ' · pas livré'}
                  </small>
                  <button type="button" className="pn-link" onClick={() => onOpen(c.by.id)}>
                    {c.by.name}
                  </button>
                </span>
                {c.live && (
                  <button type="button" className="pn-mini is-danger" disabled={busy} onClick={() => act({ stopCar: c.id })}>
                    Arrêter
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {data.closed.length > 0 && (
        <>
          <p className="pn-muted">Lieux fermés après un braquage. Touche un lieu pour le rouvrir tout de suite.</p>
          <div className="pn-staff-buttons">
            {data.closed.map((p) => (
              <button key={p.id} type="button" className="pn-chip" disabled={busy} onClick={() => act({ reopen: p.id })}>
                {p.name}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
