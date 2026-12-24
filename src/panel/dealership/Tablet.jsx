import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { reducedMotion, useExitFade } from '../common/motion'
import { dealerCatalogue, dealerWork } from '../panelApi'
import CatalogueApp from './CatalogueApp'
import { CashApp, OrdersApp, RegistryApp, SaleApp, StockApp, TeamApp } from './WorkApps'
import './Tablet.css'

/* =========================================
   LA TABLETTE DU CONCESSIONNAIRE (façon iPad : écran d'accueil, widgets, dock)
   Client  : elle s'ouvre sur le catalogue, sa seule app.
   Équipe  : catalogue, parc, commandes, vente, registre ; caisse pour la direction,
             équipe pour le patron.
   Les droits sont vérifiés par le serveur (AfterBot src/dealership/).
   ========================================= */

const EVERY_MS = 10000
const CLOSE_MS = 260

const APPS = [
  { id: 'catalogue', label: 'Catalogue', tone: 'is-night', client: true, icon: <path d="M5 4.5h5.5A2.5 2.5 0 0 1 13 7v13a2.5 2.5 0 0 0-2.5-2H5v-13.5zM21 4.5h-5.5A2.5 2.5 0 0 0 13 7v13a2.5 2.5 0 0 1 2.5-2H21v-13.5z" transform="translate(-1 0)" /> },
  { id: 'stock', label: 'Parc', tone: 'is-green', icon: <path d="M4 15.5v-2.2c0-.9.6-1.6 1.5-1.8l1.3-.3 1.7-3.4c.4-.8 1.1-1.3 2-1.3h4.2c.9 0 1.7.5 2.1 1.3l1.6 3.4 1.3.3c.8.2 1.3.9 1.3 1.7v2.3c0 .6-.4 1-1 1h-1.2a2 2 0 0 1-4 0H9.2a2 2 0 0 1-4 0H5c-.6 0-1-.4-1-1zM7.5 11h9" /> },
  { id: 'orders', label: 'Commandes', tone: 'is-orange', icon: <path d="M12 3.5 20 8v8.5l-8 4.5-8-4.5V8l8-4.5zM4.2 8.2 12 12.5l7.8-4.3M12 12.5V21M8 5.8l8 4.4" /> },
  { id: 'sale', label: 'Vente', tone: 'is-indigo', icon: <path d="M8.5 13.5a4.5 4.5 0 1 1 3.2-1.3L20 20.5M16.5 17l2-2M14 14.5l1.6-1.6M7.8 9h.1" /> },
  { id: 'registry', label: 'Registre', tone: 'is-grey', icon: <path d="M6 4h9.5L19 7.5V20H6V4zM9 9h6M9 12.5h7M9 16h4.5" /> },
  { id: 'cash', label: 'Caisse', tone: 'is-mint', lead: true, icon: <path d="M4 7.5h16v10H4v-10zM12 15a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 10v.1M17.5 15v.1" /> },
  { id: 'team', label: 'Équipe', tone: 'is-blue', boss: true, icon: <path d="M9 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM3.5 19c.3-3.2 2.5-5 5.5-5s5.2 1.8 5.5 5M15.5 5.5a3 3 0 0 1 0 5.7M17 14.2c2 .5 3.3 2.2 3.5 4.8" /> },
]
const DOCK = ['catalogue', 'sale', 'stock', 'orders']

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

function AppIcon({ app, badge, onOpen, bare = false }) {
  return (
    <button type="button" className="dt-app" onClick={(e) => onOpen(app.id, e.currentTarget.firstElementChild)} aria-label={app.label}>
      <span className={`dt-app-icon ${app.tone}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{app.icon}</svg>
        {badge > 0 && <b>{badge}</b>}
      </span>
      {!bare && <span className="dt-app-label">{app.label}</span>}
    </button>
  )
}

function StatusBar({ now }) {
  const date = new Date(now)
  return (
    <div className="dt-status" aria-hidden="true">
      <span>
        {date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
        <em>{date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</em>
      </span>
      <span>
        <svg viewBox="0 0 18 13" className="dt-wifi">
          <path d="M9 12.3 11.5 9.5a3.6 3.6 0 0 0-5 0L9 12.3zM3.7 6.6l1.5 1.6a5.5 5.5 0 0 1 7.6 0l1.5-1.6a7.7 7.7 0 0 0-10.6 0zM.8 3.7l1.5 1.6a9.7 9.7 0 0 1 13.4 0l1.5-1.6a11.9 11.9 0 0 0-16.4 0z" />
        </svg>
        100 %
        <i className="dt-battery" />
      </span>
    </div>
  )
}

export default function DealershipTablet({ companyId, client = false, onClose }) {
  const layer = useRef(null)
  const screen = useRef(null)
  useExitFade(layer)
  const now = useNow()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(client ? 'catalogue' : null)
  const [preset, setPreset] = useState(null) // véhicule choisi depuis une autre app
  const [closing, setClosing] = useState(false)
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)
  const working = useRef(false)

  const load = useCallback(() => {
    const call = client ? dealerCatalogue : dealerWork
    call(companyId)
      .then((d) => {
        if (working.current) return // une action vient de partir : sa réponse est plus récente
        setData({ ...d, offset: d.now ? d.now - Date.now() : 0 })
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [client, companyId])
  useEffect(() => {
    load()
    if (client) return undefined
    const t = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    return () => clearInterval(t)
  }, [load, client])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(t)
  }, [toast])

  // L'app grandit depuis son icône, et y retourne
  const show = (id, icon, model = null) => {
    if (icon && screen.current) {
      const from = icon.getBoundingClientRect()
      const to = screen.current.getBoundingClientRect()
      screen.current.style.setProperty('--from-x', `${from.left + from.width / 2 - to.left}px`)
      screen.current.style.setProperty('--from-y', `${from.top + from.height / 2 - to.top}px`)
    }
    setPreset(model)
    setClosing(false)
    setOpen(id)
  }
  const home = useCallback(() => {
    if (!open || closing) return
    if (client) return onClose()
    if (reducedMotion()) return setOpen(null)
    setClosing(true)
    setTimeout(() => {
      setClosing(false)
      setOpen(null)
    }, CLOSE_MS)
  }, [open, closing, client, onClose])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && (open ? home() : onClose())
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, home, onClose])

  // Lance une action serveur ; renvoie la réponse, ou null si elle est refusée
  const run = useCallback(async (fn) => {
    if (working.current) return null
    working.current = true
    setBusy(true)
    try {
      const out = await fn()
      setToast({ text: out.message, ok: true })
      if (out.view) setData({ ...out.view, offset: out.view.now - Date.now() })
      return out
    } catch (e) {
      setToast({ text: e.message, ok: false })
      return null
    } finally {
      working.current = false
      setBusy(false)
    }
  }, [])

  const me = data?.me
  const apps = client ? APPS.filter((a) => a.client) : APPS.filter((a) => (!a.lead || me?.isLead) && (!a.boss || me?.isBoss))
  const badges = me ? { sale: data.sales.filter((s) => s.status === 'pending').length, orders: data.orders.filter((o) => o.status === 'pending').length } : {}
  const serverNow = now + (data?.offset || 0)
  const next = me ? data.orders.filter((o) => o.status === 'pending').sort((a, b) => a.eta - b.eta)[0] : null
  const common = {
    data, companyId, run, now: serverNow, preset,
    onSell: (model) => show('sale', null, model),
    onOrder: (model) => show('orders', null, model),
  }

  return createPortal(
    <div ref={layer} className="dt-layer" role="presentation" onClick={onClose}>
      <div className="dt-device" role="dialog" aria-modal="true" aria-label="Tablette du concessionnaire" onClick={(e) => e.stopPropagation()}>
        <span className="dt-camera" aria-hidden="true" />
        <div ref={screen} className={`dt-screen ${open && !closing ? 'is-app' : ''}`}>
          <StatusBar now={now} />
          {!client && (
            <div className="dt-home" inert={Boolean(open)}>
              <div className="dt-widgets">
                <div className="dt-widget is-date">
                  <span>{new Date(now).toLocaleDateString('fr-FR', { weekday: 'long' })}</span>
                  <strong>{new Date(now).getDate()}</strong>
                  <small>{new Date(now).toLocaleDateString('fr-FR', { month: 'long' })}</small>
                </div>
                {me && (
                  <div className="dt-widget">
                    <span>{data.company.name}</span>
                    <strong>{data.parked}</strong>
                    <small>sur le parc{next ? `, prochaine livraison à ${new Date(next.eta - data.offset).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ', rien en route'}</small>
                  </div>
                )}
              </div>
              <div className="dt-grid">
                {me && apps.map((a) => <AppIcon key={a.id} app={a} badge={badges[a.id]} onOpen={show} />)}
              </div>
              {me && (
                <div className="dt-dock">
                  {DOCK.map((id) => <AppIcon key={id} app={APPS.find((a) => a.id === id)} badge={badges[id]} onOpen={show} bare />)}
                </div>
              )}
            </div>
          )}
          {error && !data && (
            <div className="dt-fail">
              <p>{error}</p>
              <button type="button" className="dt-button" onClick={load}>Réessayer</button>
            </div>
          )}
          {data && open && (
            <div className={`dt-view ${closing ? 'is-closing' : ''} ${client ? 'is-still' : ''}`}>
              <div key={open} className={`dt-scroll ${busy ? 'is-busy' : ''}`}>
                {open === 'catalogue' && <CatalogueApp {...common} />}
                {open === 'stock' && <StockApp {...common} />}
                {open === 'orders' && <OrdersApp key={preset} {...common} />}
                {open === 'sale' && <SaleApp key={preset} {...common} />}
                {open === 'registry' && <RegistryApp companyId={companyId} sales={data.sales} />}
                {open === 'cash' && me?.isLead && <CashApp {...common} />}
                {open === 'team' && me?.isBoss && <TeamApp {...common} />}
              </div>
            </div>
          )}
          {toast && <div className={`dt-toast ${toast.ok ? '' : 'is-error'}`} role="status">{toast.text}</div>}
          <button type="button" className="dt-bar" onClick={open ? home : onClose} aria-label={open && !client ? 'Accueil' : 'Fermer'} />
        </div>
      </div>
      <button type="button" className="dt-close" onClick={onClose}>
        {client ? 'Reposer la tablette' : 'Ranger la tablette'}
      </button>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}
