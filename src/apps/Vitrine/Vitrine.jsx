import { useCallback, useEffect, useRef, useState } from 'react'
import { onLive } from '../../system/live'
import './Vitrine.css'
import { cancelOrder, cancelWorkOrder, loadHome, loadWork, payOrder, plain, plural, sendOrder, sendWorkOrder } from './vitrineService'
import { Empty, Glyph, Search, SectorIcon } from './VitrineParts'
import { Boutique, SupplierShop } from './VitrineShop'
import { OrdersTab, WorkTab } from './VitrineOrders'

/* =========================================
   VITRINE — LES CATALOGUES DES ENTREPRISES DE LA VILLE
   Boutiques       toutes les entreprises qui vendent aux joueurs ; ouvertes, on entre.
   Commandes       ce que j'ai commandé, et payer quand c'est prêt.
   Mon entreprise  (si j'en ai une) se fournir chez les autres, comme sur la tablette.
   Règles et droits côté serveur : AfterBot src/vitrine/.
   ========================================= */

const EVERY_MS = 15000

export default function Vitrine() {
  const [home, setHome] = useState(null)
  const [work, setWork] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('shops')
  const [open, setOpen] = useState(null) // { shop: entreprise } ou { supplier: id }
  const [carts, setCarts] = useState({}) // paniers gardés tant que l'app est ouverte
  const [toast, setToast] = useState(null)
  const acting = useRef(0) // une action répond plus frais qu'une relecture partie avant elle

  const load = useCallback(() => {
    const turn = acting.current
    loadHome()
      .then(async (h) => {
        const w = h.works ? (await loadWork()).work : null
        if (turn !== acting.current) return
        setHome(h)
        setWork(w)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    load()
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    const off = onLive('vitrine', load)
    return () => {
      clearInterval(timer)
      off()
    }
  }, [load])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(t)
  }, [toast])

  // Lance une action serveur ; true si elle est acceptée
  const run = async (fn) => {
    acting.current += 1
    try {
      const out = await fn()
      acting.current += 1
      if (out.home) setHome(out.home)
      if (out.work) setWork(out.work)
      setToast({ text: out.message, ok: true })
      return true
    } catch (e) {
      setToast({ text: e.message, ok: false })
      return false
    }
  }
  const cartProps = (key, send) => ({
    cart: carts[key],
    onCart: (cart) => setCarts((c) => ({ ...c, [key]: cart })),
    onSend: async (body) => {
      const sent = await run(() => send(body))
      if (sent) {
        setCarts((c) => ({ ...c, [key]: {} }))
        setOpen(null)
        if (key.startsWith('shop')) setTab('orders')
      }
      return sent
    },
  })

  const works = Boolean(home?.works)
  const shown = tab === 'work' && !works ? 'shops' : tab
  const toPay = home?.orders.filter((o) => o.status === 'billed').length || 0
  const supplier = open?.supplier !== undefined && work?.suppliers.find((s) => s.id === open.supplier)
  const tabs = [{ id: 'shops', label: 'Boutiques' }, { id: 'orders', label: 'Commandes', badge: toPay }, ...(works ? [{ id: 'work', label: 'Mon entreprise' }] : [])]

  return (
    <div className="vt-app">
      <div className="vt-scroll" key={shown} inert={Boolean(open)}>
        {!home && (error ? (
          <Empty title="Vitrine ne répond pas">{error}<br /><button type="button" className="vt-pill" onClick={load}>Réessayer</button></Empty>
        ) : <p className="vt-note">Chargement…</p>)}
        {home && shown === 'shops' && <ShopsTab companies={home.companies} onOpen={(shop) => setOpen({ shop })} />}
        {home && shown === 'orders' && <OrdersTab home={home} act={(op, id) => run(() => (op === 'pay' ? payOrder : cancelOrder)(id))} />}
        {home && shown === 'work' && <WorkTab work={work} onOpen={(s) => setOpen({ supplier: s.id })} onCancel={(id) => run(() => cancelWorkOrder(id))} />}
      </div>

      <nav className="vt-tabbar" inert={Boolean(open)}>
        {tabs.map((t) => (
          <button key={t.id} type="button" className={shown === t.id ? 'is-on' : ''} aria-current={shown === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <Glyph name={t.id} />
            {t.badge > 0 && <b>{t.badge}</b>}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {open?.shop && <Boutique key={open.shop.id} company={open.shop} onBack={() => setOpen(null)} {...cartProps(`shop${open.shop.id}`, (body) => sendOrder(open.shop.id, body))} />}
      {supplier && <SupplierShop key={supplier.id} supplier={supplier} work={work} onBack={() => setOpen(null)} {...cartProps(`work${supplier.id}`, (body) => sendWorkOrder({ ...body, supplierId: supplier.id }))} />}
      {toast && <div className={`vt-toast ${toast.ok ? '' : 'is-error'}`} role="status">{toast.text}</div>}
    </div>
  )
}

function ShopsTab({ companies, onOpen }) {
  const [query, setQuery] = useState('')
  const words = plain(query.trim())
  const list = companies.filter((c) => !words || plain(`${c.name} ${c.trade} ${c.activity}`).includes(words))
  const doors = list.filter((c) => c.open || c.mine)
  const closed = list.filter((c) => !c.open && !c.mine)
  return (
    <>
      <h1 className="vt-large">Vitrine</h1>
      <p className="vt-sub">Les entreprises de Vice City</p>
      {companies.length > 4 && <Search value={query} onChange={setQuery} placeholder="Entreprise ou métier" />}
      {!companies.length && <Empty title="Aucune boutique">Aucune entreprise ne vend encore aux habitants.</Empty>}
      {companies.length > 0 && !list.length && <Empty title="Aucun résultat">Essaie un autre mot.</Empty>}
      <div className="vt-shops">
        {doors.map((c) => (
          <button key={c.id} type="button" className="vt-shop" onClick={() => onOpen(c)}>
            <SectorIcon company={c} size={52} />
            <span>
              <strong>{c.name}</strong>
              <small>{c.trade}</small>
              <em className={c.open ? 'is-open' : ''}>{c.open ? 'Ouvert' : 'Fermé, visible par ton équipe'}<i>{plural(c.count, vehicleWord(c))}</i></em>
            </span>
            <Glyph name="chevron" />
          </button>
        ))}
      </div>
      {closed.length > 0 && (
        <>
          <h2 className="vt-h2">Fermées en ce moment</h2>
          <div className="vt-list">
            {closed.map((c) => (
              <div key={c.id} className="vt-row is-closed">
                <SectorIcon company={c} size={34} />
                <span className="vt-row-text"><strong>{c.name}</strong><small>{c.trade}</small></span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

const vehicleWord = (c) => (c.sector === 'dealership' ? 'modèle' : c.sector === 'realestate' ? 'offre' : 'produit')
