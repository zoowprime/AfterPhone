import { useCallback, useEffect, useState } from 'react'
import TabGlider from '../common/TabGlider'
import Sales from '../farm/Sales'
import { Icon } from '../icons'
import { metalOverview } from '../panelApi'
import Assembly from './Assembly'
import Lead from './Lead'
import Workshop from './Workshop'
import './Metal.css'

/* =========================================
   ATELIER DE MÉTALLURGIE (entreprise du secteur Métallurgie)
   - Production  récolte, traitement, fonte de l'objet choisi (Workshop.jsx)
   - Assemblage  kits et caisses (Assembly.jsx)
   - Ventes      factures et caisse, comme la ferme (farm/Sales.jsx)
   - Direction   classement, prix, coffre, co-patrons (Lead.jsx)
   Trois entrées, mêmes props { companyId, onToast, onStockChange } :
     MetalSpace   tout l'atelier (onglet Atelier dans Métiers)
     MetalWork    les gestes seulement : production et assemblage
     MetalManage  la gestion seulement : ventes et direction
   Tout ce qui est produit va dans le stockage de l'entreprise (onglet Stock).
   Les règles sont vérifiées par le bot (src/metal/).
   ========================================= */

const WORK = ['work', 'packs']
const MANAGE = ['sales', 'lead']

export default function MetalSpace(props) {
  return <Board {...props} views={[...WORK, ...MANAGE]} />
}
export function MetalWork(props) {
  return <Board {...props} views={WORK} />
}
export function MetalManage(props) {
  return <Board {...props} views={MANAGE} />
}

function Board({ companyId, onToast, onStockChange, views }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(views[0])

  const load = useCallback(() => {
    metalOverview(companyId)
      .then((d) => {
        setData({ ...d, loadedAt: Date.now() })
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Ouverture de l’atelier…</p>

  const tabs = [
    { id: 'work', label: 'Production', icon: 'anvil' },
    { id: 'packs', label: 'Assemblage', icon: 'bag' },
    { id: 'sales', label: 'Ventes', icon: 'cash' },
    { id: 'lead', label: 'Direction', icon: 'shield' },
  ].filter((t) => views.includes(t.id) && (t.id !== 'lead' || data.me.isLead))
  const current = tabs.some((t) => t.id === tab) ? tab : tabs[0].id
  const changed = () => {
    load()
    onStockChange?.()
  }

  return (
    <div className="pn-metal">
      {tabs.length > 1 && (
        <nav className="pn-metal-tabs" aria-label="Atelier">
          <TabGlider animateBelow />
          {tabs.map((t) => (
            <button key={t.id} type="button" className={current === t.id ? 'is-active' : ''} aria-current={current === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} size={17} /> {t.label}
            </button>
          ))}
        </nav>
      )}
      {current === 'work' && <Workshop companyId={companyId} data={data} onToast={onToast} onChange={changed} />}
      {current === 'packs' && <Assembly companyId={companyId} data={data} onToast={onToast} onChange={changed} />}
      {current === 'sales' && <Sales trade="metal" companyId={companyId} isBoss={data.me.isBoss} onToast={onToast} />}
      {current === 'lead' && <Lead companyId={companyId} data={data} onToast={onToast} onChange={changed} />}
    </div>
  )
}
