import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../icons'
import { staffFarm, staffFarmPrices, staffFarmSettings } from '../panelApi'

/* =========================================
   STAFF → FERMES
   Réglages des fermes (secteur Ferme) : valeurs PROVISOIRES, l'économie est
   encore en discussion avec le staff. Lecture : Modérateur ; modification :
   Resp. staff et +. Règles : AfterBot src/farm/farm.js (SETTINGS).
   ========================================= */

export default function StaffFarm({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [values, setValues] = useState({})
  const [prices, setPrices] = useState({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    staffFarm()
      .then((d) => {
        setData(d)
        setValues(Object.fromEntries(d.settings.map((s) => [s.key, String(s.value)])))
        setPrices(Object.fromEntries(d.prices.map((p) => [p.itemId, String(p.price)])))
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const save = async () => {
    setBusy(true)
    try {
      const out = await staffFarmSettings(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)])))
      onToast(out.message)
      load()
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }

  const savePrices = async () => {
    setBusy(true)
    try {
      const out = await staffFarmPrices(Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, Number(v)])))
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
          <Icon name="leaf" size={20} /> Réglages des fermes
        </h3>
      </header>
      <p className="pn-muted">Valeurs provisoires, à ajuster avec l’équipe pendant la mise au point de l’économie. Elles s’appliquent à toutes les fermes tout de suite.</p>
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
          <Icon name="cash" size={20} /> Prix conseillés des factures
        </h3>
      </header>
      <p className="pn-muted">Prix à l’unité proposés au fermier quand il fait une facture (il peut les changer). Provisoires, comme les réglages.</p>
      <div className="pn-illegal-settings">
        {data.prices.map((p) => (
          <label key={p.itemId}>
            <span>
              {p.emoji} {p.name} ($)
            </span>
            <input type="number" min={1} value={prices[p.itemId] ?? ''} disabled={!can.company} onChange={(e) => setPrices((v) => ({ ...v, [p.itemId]: e.target.value }))} />
            <small>Par défaut : {p.default} $</small>
          </label>
        ))}
      </div>
      {can.company && (
        <button type="button" className="pn-mini" disabled={busy} onClick={savePrices}>
          Enregistrer les prix
        </button>
      )}
    </section>
    </>
  )
}
