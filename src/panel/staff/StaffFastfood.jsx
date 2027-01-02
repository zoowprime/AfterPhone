import { useCallback, useEffect, useState } from 'react'
import { staffFastfood, staffFastfoodSettings } from '../panelApi'
import NumbersCard from './NumbersCard'

/* =========================================
   STAFF → FAST-FOODS
   Pause entre deux cuissons et tailles des fournées. Lecture : Modérateur ;
   modification : Resp. staff et +. Les prix conseillés sont dans l'onglet Commerce.
   Règles : AfterBot src/fastfood/fastfood.js (SETTINGS).
   ========================================= */

export default function StaffFastfood({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    staffFastfood()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const settings = data.settings.map((s) => ({ ...s, id: s.key }))
  return <NumbersCard theme="fastfood" icon="food" title="Réglages des fast-foods" text="Ils s’appliquent à toutes les cuisines tout de suite." list={settings} can={can.company} send={staffFastfoodSettings} onToast={onToast} onSaved={load} />
}
