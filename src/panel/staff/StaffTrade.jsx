import { useCallback, useEffect, useState } from 'react'
import { staffTrade, staffTradePrices, staffTradeSettings } from '../panelApi'
import NumbersCard from './NumbersCard'
import { sectorIcon } from './sectors'

/* =========================================
   STAFF → COMMERCE
   Livraisons entre entreprises, et prix conseillés de chaque secteur (fermes et
   métallurgies ont leur propre onglet). Lecture : Modérateur ; modification : Resp. staff et +.
   Règles : AfterBot src/trade/trade.js (SETTINGS), produits : src/trade/market.js.
   ========================================= */

export default function StaffTrade({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    staffTrade()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const common = { can: can.company, onToast, onSaved: load }

  return (
    <>
      <NumbersCard {...common} theme="trade" icon="briefcase" title="Livraisons entre entreprises" text="S’applique tout de suite à toutes les commandes suivantes." list={data.settings.map((s) => ({ ...s, id: s.key }))} send={staffTradeSettings} />
      {data.sectors.map((s) => (
        <NumbersCard
          key={s.id}
          {...common}
          icon={sectorIcon(s.id)}
          title={`Prix conseillés : ${s.name}`}
          text="Prix du catalogue tant que la direction de l’entreprise n’a pas fixé le sien."
          list={s.prices.map((p) => ({ id: p.itemId, label: `${p.emoji} ${p.name} ($)`, value: p.price, min: 1, default: p.default }))}
          send={(values) => staffTradePrices(s.id, values)}
          searchable={s.prices.length > 12}
        />
      ))}
    </>
  )
}
