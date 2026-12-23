import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../icons'
import { staffMetal, staffMetalPrices, staffMetalSettings } from '../panelApi'

/* =========================================
   STAFF → MÉTALLURGIES
   Réglages des entreprises de métallurgie : temps d'attente, quantités, prix
   conseillés. Lecture : Modérateur ; modification : Resp. staff et +.
   Règles : AfterBot src/metal/metal.js (SETTINGS).
   ========================================= */

export default function StaffMetal({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    staffMetal()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const settings = data.settings.map((s) => ({ ...s, id: s.key }))
  const prices = data.prices.map((p) => ({ id: p.itemId, label: `${p.emoji} ${p.name} ($)`, value: p.price, min: 1, default: p.default }))

  return (
    <>
      <NumbersCard icon="anvil" title="Réglages des métallurgies" text="Ils s’appliquent à toutes les métallurgies tout de suite." list={settings} can={can.company} send={staffMetalSettings} onToast={onToast} onSaved={load} />
      <NumbersCard icon="cash" title="Prix conseillés" text="Repris dans les factures tant que la direction d’une entreprise n’a pas fixé son propre prix." list={prices} can={can.company} send={staffMetalPrices} onToast={onToast} onSaved={load} />
    </>
  )
}

function NumbersCard({ icon, title, text, list, can, send, onToast, onSaved }) {
  const [values, setValues] = useState(() => Object.fromEntries(list.map((s) => [s.id, String(s.value)])))
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      onToast((await send(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)])))).message)
      onSaved()
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="pn-staff-card">
      <header>
        <h3>
          <Icon name={icon} size={20} /> {title}
        </h3>
      </header>
      <p className="pn-muted">{text}</p>
      <div className="pn-illegal-settings">
        {list.map((s) => (
          <label key={s.id}>
            <span>{s.label}</span>
            <input type="number" min={s.min} max={s.max} value={values[s.id]} disabled={!can} onChange={(e) => setValues((v) => ({ ...v, [s.id]: e.target.value }))} />
            <small>Par défaut : {s.default}</small>
          </label>
        ))}
      </div>
      {can ? (
        <button type="button" className="pn-mini" disabled={busy} onClick={save}>
          Enregistrer
        </button>
      ) : (
        <p className="pn-muted pn-staff-hint">Seul un Resp. staff ou un Admin peut changer ces valeurs.</p>
      )}
    </section>
  )
}
