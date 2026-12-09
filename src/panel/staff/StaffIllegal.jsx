import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { staffIllegal, staffIllegalSettings } from '../panelApi'
import { formatWhen } from './staffText'

/* =========================================
   STAFF → ILLÉGAL
   - Gérants illégaux (nommés depuis la fiche joueur, onglet Entreprise)
   - Réglages : prix et délai des tablettes, plafonds (Resp. staff et +)
   - Journal : commandes, livraisons, ventes, offres, réglages
   ========================================= */

const usd = (dollars) => formatMoney(Number(dollars) * 100)

export default function StaffIllegal({ can, onOpen, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [values, setValues] = useState({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    staffIllegal()
      .then((d) => {
        setData(d)
        setValues(Object.fromEntries(d.settings.map((s) => [s.key, String(s.value)])))
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const save = async () => {
    setBusy(true)
    try {
      const out = await staffIllegalSettings(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)])))
      onToast(out.message)
      load()
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>

  return (
    <>
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="ban" size={20} /> Gérants illégaux
          </h3>
          <span className="pn-badge is-dim">{data.managers.length}</span>
        </header>
        {data.managers.length === 0 ? (
          <p className="pn-muted">Aucun gérant. Nomme-le depuis la fiche du joueur, onglet Entreprise.</p>
        ) : (
          <ul className="pn-staff-items">
            {data.managers.map((m) => (
              <li key={m.id}>
                <span className="pn-player-names">
                  <strong>{m.name}</strong>
                  <small>Nommé le {formatWhen(m.namedAt)}</small>
                </span>
                <button type="button" className="pn-mini" onClick={() => onOpen(m.id)}>
                  Fiche
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="wrench" size={20} /> Réglages
          </h3>
        </header>
        <div className="pn-illegal-settings">
          {data.settings.map((s) => (
            <label key={s.key}>
              <span>{s.label}</span>
              <input
                type="number"
                min={s.min}
                max={s.max}
                value={values[s.key] ?? ''}
                disabled={!can.company}
                onChange={(e) => setValues((v) => ({ ...v, [s.key]: e.target.value }))}
              />
              <small>Par défaut : {s.default}</small>
            </label>
          ))}
        </div>
        {can.company ? (
          <button type="button" className="pn-mini" disabled={busy} onClick={save}>
            Enregistrer
          </button>
        ) : (
          <p className="pn-muted pn-staff-hint">Seul un Resp. staff ou un Admin peut changer ces réglages.</p>
        )}
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="history" size={20} /> Journal de l’illégal
          </h3>
        </header>
        {data.log.length === 0 && <p className="pn-muted">Rien pour l’instant.</p>}
        <ul className="pn-staff-items">
          {data.log.map((l) => (
            <li key={l.id}>
              <span className="pn-player-names">
                <strong>
                  {l.label}
                  {l.quantity ? ` · ${l.quantity} × ${l.item}` : ''}
                  {l.amount ? ` · ${usd(l.amount)}` : ''}
                </strong>
                <small>
                  {formatWhen(l.at)}
                  {l.actor ? ` · ${l.actor}` : ''}
                  {l.target ? ` → ${l.target}` : ''}
                  {l.note ? ` · ${l.note}` : ''}
                </small>
              </span>
              {l.actorId && (
                <button type="button" className="pn-mini" onClick={() => onOpen(l.actorId)}>
                  Fiche
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
