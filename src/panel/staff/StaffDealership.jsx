import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../icons'
import { staffDealership, staffDealershipPrices, staffDealershipRegistry, staffDealershipSettings } from '../panelApi'
import { Plate } from '../vehicles/VehiclesPanel'
import NumbersCard from './NumbersCard'

/* =========================================
   STAFF → CONCESSIONNAIRES
   Registre de tous les véhicules vendus, réglages et prix conseillés.
   Lecture : Modérateur ; modification : Resp. staff et +.
   Règles : AfterBot src/dealership/dealership.js (SETTINGS), modèles : vehicles.json.
   ========================================= */

const usd = (n) => `${n.toLocaleString('fr-FR')} $`

export default function StaffDealership({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    staffDealership()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const settings = data.settings.map((s) => ({ ...s, id: s.key }))
  const prices = data.prices.map((p) => ({ id: p.id, label: `${p.name} ($)`, value: p.price, min: 1, default: p.default }))

  return (
    <>
      <Registry />
      <NumbersCard theme="dealership" icon="car" title="Réglages des concessionnaires" text="Ils s’appliquent à tous les concessionnaires tout de suite." list={settings} can={can.company} send={staffDealershipSettings} onToast={onToast} onSaved={load} />
      <NumbersCard icon="cash" title="Prix conseillés" text="Prix du catalogue tant que la direction n’a pas fixé le sien. Le prix d’achat du concessionnaire en dépend." list={prices} can={can.company} send={staffDealershipPrices} onToast={onToast} onSaved={load} searchable />
    </>
  )
}

function Registry() {
  const [query, setQuery] = useState('')
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      staffDealershipRegistry(query.trim())
        .then((d) => {
          if (cancelled) return
          setList(d.vehicles)
          setError('')
        })
        .catch((e) => !cancelled && setError(e.message))
    }, query ? 300 : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])
  return (
    <section className="pn-staff-card">
      <header>
        <h3>
          <Icon name="idcard" size={20} /> Registre des véhicules
        </h3>
      </header>
      <label className="pn-search">
        <Icon name="search" size={18} />
        <input className="pn-input" type="search" value={query} placeholder="Plaque, propriétaire ou modèle" onChange={(e) => setQuery(e.target.value)} />
      </label>
      {error && <p className="pn-dialog-error">{error}</p>}
      {list?.length === 0 && <p className="pn-muted">Aucun véhicule.</p>}
      <ul className="pn-staff-items pn-registry">
        {(list || []).map((v) => (
          <li key={v.id}>
            <Plate>{v.plate}</Plate>
            <span className="pn-player-names">
              <strong>{v.owner}</strong>
              <small>
                {v.label}, {v.color}. {usd(v.price)} chez {v.company} le {new Date(v.soldAt).toLocaleDateString('fr-FR')}
              </small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
