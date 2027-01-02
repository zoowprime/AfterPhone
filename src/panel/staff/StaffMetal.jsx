import { useCallback, useEffect, useState } from 'react'
import { staffMetal, staffMetalPrices, staffMetalSettings } from '../panelApi'
import NumbersCard from './NumbersCard'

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
      <NumbersCard theme="metal" icon="anvil" title="Réglages des métallurgies" text="Ils s’appliquent à toutes les métallurgies tout de suite." list={settings} can={can.company} send={staffMetalSettings} onToast={onToast} onSaved={load} />
      <NumbersCard icon="cash" title="Prix conseillés" text="Repris dans les factures tant que la direction d’une entreprise n’a pas fixé son propre prix." list={prices} can={can.company} send={staffMetalPrices} onToast={onToast} onSaved={load} />
    </>
  )
}
