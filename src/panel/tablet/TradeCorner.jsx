import { useCallback, useEffect, useState } from 'react'
import { tradeWork } from '../panelApi'
import { StockApp, SuppliersApp } from './TradeDesk'
import { Empty } from './ui'

/* =========================================
   FOURNISSEURS ET STOCK DANS UNE AUTRE TABLETTE (concessionnaire)
   Ses données sont à part : la réponse du serveur ne remplace pas celles de la tablette hôte.
   ========================================= */

export default function TradeCorner({ app, companyId, run, now, preset, onBuy }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    tradeWork(companyId)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(() => {
    load()
    const t = setInterval(load, 10000)
    return () => clearInterval(t)
  }, [load])
  const runHere = useCallback(
    (fn) =>
      run(async () => {
        const { view, ...out } = await fn()
        if (view) setData(view)
        return out
      }),
    [run],
  )
  if (!data) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  const App = app === 'stock' ? StockApp : SuppliersApp
  return <App data={data} companyId={companyId} run={runHere} now={now} preset={preset} onBuy={onBuy} />
}
