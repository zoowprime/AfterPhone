import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../icons'
import { staffFarm, staffFarmAnimals, staffFarmPrices, staffFarmSettings } from '../panelApi'
import NumbersCard from './NumbersCard'

/* =========================================
   STAFF → FERMES
   Réglages, troupeaux et prix conseillés (secteur Ferme). Lecture : Modérateur ; modification :
   Resp. staff et +. Règles : AfterBot src/farm/farm.js (SETTINGS).
   ========================================= */

export default function StaffFarm({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [herd, setHerd] = useState({ companyId: '', species: 'poule', count: '2' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    staffFarm()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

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
    <NumbersCard theme="farm" icon="wrench" title="Réglages des fermes" text="Ils s’appliquent à toutes les fermes tout de suite." list={data.settings.map((s) => ({ ...s, id: s.key }))}
      can={can.company} send={staffFarmSettings} onToast={onToast} onSaved={load} />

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

    <NumbersCard icon="cash" title="Prix conseillés des factures" text="Prix à l’unité proposés au fermier quand il fait une facture. Il peut les changer."
      list={data.prices.map((p) => ({ id: p.itemId, label: `${p.emoji} ${p.name} ($)`, value: p.price, min: 1, default: p.default }))}
      can={can.company} send={staffFarmPrices} onToast={onToast} onSaved={load} />
    </>
  )
}
