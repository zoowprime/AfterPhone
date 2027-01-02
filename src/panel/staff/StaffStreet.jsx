import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { staffStreet, staffStreetCells, staffStreetEvent } from '../panelApi'
import { formatWhen } from './staffText'

/* =========================================
   STAFF → ILLÉGAL → VENTE DE DROGUE
   - Ventes en cours et récentes (tout le staff) : pour vérifier sur place
   - Secteurs (Resp. staff et +) : prix, demande, clients restants,
     opération de police ou événement RP pour un temps donné
   Les joueurs ne voient jamais ces chiffres.
   ========================================= */

const STATUS = { searching: 'Cherche un client', deal: 'Échange en cours', none: 'Aucun client', cancelled: 'Annulée', done: 'Vendue' }
const PRESETS = {
  police: { label: 'Opération de police', pricePct: 0, demand: -2, minutes: 60 },
  event: { label: 'Événement RP', pricePct: 15, demand: 1, minutes: 60 },
}

function Sector({ sector, drugs, onSave, onEvent, busy }) {
  const [cells, setCells] = useState({})
  const [event, setEvent] = useState(null)
  const values = sector.cells.map((c) => ({ itemId: c.itemId, price: c.price, demand: c.demand, ...cells[c.itemId] }))
  const change = (itemId, key, value) => setCells((all) => ({ ...all, [itemId]: { ...all[itemId], [key]: value } }))
  return (
    <>
      {sector.event ? (
        <p className="pn-street-event">
          <strong>{sector.event.label}</strong> jusqu’au {formatWhen(sector.event.endsAt)} : prix {sector.event.pricePct} %, demande {sector.event.demand}.
          <button type="button" className="pn-mini is-danger" disabled={busy} onClick={() => onEvent({ sector: sector.id, end: true })}>
            Arrêter
          </button>
        </p>
      ) : (
        <div className="pn-staff-buttons">
          {Object.entries(PRESETS).map(([kind, preset]) => (
            <button key={kind} type="button" className="pn-mini" onClick={() => setEvent({ kind, ...preset })}>
              {preset.label}
            </button>
          ))}
        </div>
      )}
      {event && !sector.event && (
        <form
          className="pn-illegal-settings"
          onSubmit={(e) => {
            e.preventDefault()
            onEvent({ sector: sector.id, ...event, pricePct: Number(event.pricePct), demand: Number(event.demand), minutes: Number(event.minutes) }).then((ok) => ok && setEvent(null))
          }}
        >
          <label>
            <span>Nom</span>
            <input value={event.label} maxLength={60} onChange={(e) => setEvent({ ...event, label: e.target.value })} />
          </label>
          {[
            ['pricePct', 'Prix (%)', -70, 200],
            ['demand', 'Demande (de -5 à 5)', -5, 5],
            ['minutes', 'Durée (minutes)', 1, 10080],
          ].map(([key, label, min, max]) => (
            <label key={key}>
              <span>{label}</span>
              <input type="number" min={min} max={max} value={event[key]} onChange={(e) => setEvent({ ...event, [key]: e.target.value })} />
            </label>
          ))}
          <span className="pn-staff-buttons">
            <button type="submit" className="pn-mini" disabled={busy}>
              Lancer
            </button>
            <button type="button" className="pn-mini" onClick={() => setEvent(null)}>
              Annuler
            </button>
          </span>
        </form>
      )}
      <div className="pn-street-table">
        <table>
          <thead>
            <tr>
              <th>Produit</th>
              <th>Prix de base ($)</th>
              <th>Demande (1 à 5)</th>
              <th>Prix actuel</th>
              <th>Clients</th>
              <th>Groupes</th>
            </tr>
          </thead>
          <tbody>
            {sector.cells.map((c, i) => (
              <tr key={c.itemId}>
                <th>{drugs.find((d) => d.id === c.itemId)?.name}</th>
                <td>
                  <input type="number" min={1} value={values[i].price} aria-label="Prix de base" onChange={(e) => change(c.itemId, 'price', e.target.value)} />
                </td>
                <td>
                  <input type="number" min={1} max={5} value={values[i].demand} aria-label="Demande" onChange={(e) => change(c.itemId, 'demand', e.target.value)} />
                </td>
                <td>{formatMoney(c.now * 100)}</td>
                <td>
                  {c.clients} / {c.full}
                </td>
                <td>{c.groups}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        className="pn-mini"
        disabled={busy}
        onClick={() => onSave({ sector: sector.id, cells: values.map((v) => ({ ...v, price: Number(v.price), demand: Number(v.demand) })) }).then((ok) => ok && setCells({}))}
      >
        Enregistrer {sector.name}
      </button>
    </>
  )
}

// view : 'sales' (tout le staff) ou 'sectors' (Resp. staff et +)
export default function StaffStreet({ view, onOpen, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    staffStreet()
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

  const act = async (fn) => {
    setBusy(true)
    try {
      const out = await fn()
      setData((d) => ({ ...d, sectors: out.sectors }))
      onToast(out.message)
      return true
    } catch (e) {
      onToast(e.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  if (!data) return error ? <div className="pn-notice"><p>{error}</p></div> : null
  const sector = data.sectors?.find((s) => s.id === open)

  return (
    <>
      {view === 'sales' && <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="pin" size={20} /> Ventes de drogue
          </h3>
          <span className="pn-badge is-dim">{data.sales.filter((s) => s.live).length} en cours</span>
        </header>
        <p className="pn-muted">Le vendeur doit être en jeu dans le secteur annoncé et ne pas bouger.</p>
        {data.sales.length === 0 && <p className="pn-muted pn-empty-line">Aucune vente pour l’instant.</p>}
        <ul className="pn-staff-items pn-street-sales">
          {data.sales.map((s) => (
            <li key={s.id}>
              <span className="pn-player-names">
                <strong>
                  {s.player} · {s.sector} {s.live && <span className="pn-badge is-staff">En cours</span>}
                </strong>
                <small>
                  {formatWhen(s.at)} · {s.item} · {STATUS[s.status]}
                  {s.price ? ` ${formatMoney(s.price * 100)}` : ''}
                </small>
              </span>
              <button type="button" className="pn-mini" onClick={() => onOpen(s.playerId)}>
                Fiche
              </button>
            </li>
          ))}
        </ul>
      </section>}

      {view === 'sectors' && data.sectors && (
        <section className="pn-staff-card pn-street-economy">
          <header>
            <h3>
              <Icon name="cash" size={20} /> Quartiers
            </h3>
          </header>
          <p className="pn-muted">Les joueurs ne voient jamais ces chiffres. Une opération de police rend les clients rares, un événement RP peut aussi changer les prix.</p>
          <div className="pn-staff-buttons">
            {data.sectors.map((s) => (
              <button key={s.id} type="button" className="pn-chip" aria-pressed={open === s.id} onClick={() => setOpen(open === s.id ? '' : s.id)}>
                {s.name}
                {s.event ? ' ●' : ''}
              </button>
            ))}
          </div>
          {sector && <Sector key={sector.id} sector={sector} drugs={data.drugs} busy={busy} onSave={(body) => act(() => staffStreetCells(body))} onEvent={(body) => act(() => staffStreetEvent(body))} />}
        </section>
      )}
    </>
  )
}
