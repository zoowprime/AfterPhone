import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../icons'
import { staffFarm, staffFarmAnimals, staffFarmPrices, staffFarmSettings } from '../panelApi'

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
  const [herd, setHerd] = useState({ companyId: '', species: 'poule', count: '2' })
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

  const giveAnimals = async (sign) => {
    setBusy(true)
    try {
      const out = await staffFarmAnimals({ companyId: Number(herd.companyId), species: herd.species, count: sign * Number(herd.count) })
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
          <Icon name="leaf" size={20} /> Troupeaux des fermes
        </h3>
      </header>
      <p className="pn-muted">Le staff donne le premier troupeau (bêtes adultes) ; ensuite les fermes font naître leurs petits. Retirer sert à corriger une erreur.</p>
      {data.farms.length === 0 ? (
        <p className="pn-muted pn-empty-line">Aucune ferme pour l’instant.</p>
      ) : (
        <ul className="pn-farm-recent">
          {data.farms.map((f) => (
            <li key={f.id}>
              <span>{f.name}</span>
              <b>{data.species.map((sp) => `${sp.emoji} ${f.herd[sp.id]}`).join('  ')}</b>
            </li>
          ))}
        </ul>
      )}
      {can.company && data.farms.length > 0 && (
        <div className="pn-farm-herd-form">
          <select className="pn-input" value={herd.companyId} onChange={(e) => setHerd((h) => ({ ...h, companyId: e.target.value }))} aria-label="Ferme">
            <option value="">Choisir une ferme…</option>
            {data.farms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <select className="pn-input" value={herd.species} onChange={(e) => setHerd((h) => ({ ...h, species: e.target.value }))} aria-label="Espèce">
            {data.species.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.emoji} {sp.name}
              </option>
            ))}
          </select>
          <input className="pn-input" type="number" min={1} max={200} value={herd.count} onChange={(e) => setHerd((h) => ({ ...h, count: e.target.value }))} aria-label="Nombre" />
          <button type="button" className="pn-mini is-primary" disabled={busy || !herd.companyId || !(Number(herd.count) >= 1)} onClick={() => giveAnimals(1)}>
            Donner
          </button>
          <button type="button" className="pn-mini" disabled={busy || !herd.companyId || !(Number(herd.count) >= 1)} onClick={() => giveAnimals(-1)}>
            Retirer
          </button>
        </div>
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
