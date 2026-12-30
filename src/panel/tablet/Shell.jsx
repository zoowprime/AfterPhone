import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { reducedMotion, useExitFade } from '../common/motion'
import { jobColors } from '../jobs/jobStyles'
import './Tablet.css'

/* =========================================
   LA TABLETTE D'ENTREPRISE (façon iPad : écran d'accueil rangé, widgets, apps à gauche)
   Coquille commune à tous les secteurs. Le contenu vient de l'appelant :
     load      promesse des données (relues toutes les 10 s pour l'équipe)
     apps      data => [{ id, label, tone, icon, badge, group }]
     widget    (data, now) => { title, value, text }
     children  ({ open, data, run, now, preset, show }) => contenu de l'app ouverte
     start     id de l'app ouverte tout de suite ; theme : le métier, pour les couleurs du fond
     client    un seul écran, sans accueil : l'app « catalogue », ou celle dont on donne l'id
   run(fn) lance une action serveur { message, view } : view remplace les données.
   Utilisée par dealership/Tablet.jsx et TradeTablet.jsx.
   ========================================= */

// Rangement de l'écran d'accueil, le même dans tous les métiers
const GROUPS = ['Le métier', 'Commerce', 'Direction']
const EVERY_MS = 10000
const CLOSE_MS = 260

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

function AppIcon({ app, onOpen }) {
  return (
    <button type="button" className="dt-app" onClick={(e) => onOpen(app.id, e.currentTarget.firstElementChild)} aria-label={app.label}>
      <span className={`dt-app-icon ${app.tone}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{app.icon}</svg>
        {app.badge > 0 && <b>{app.badge}</b>}
      </span>
      <span className="dt-app-label">{app.label}</span>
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

export default function TabletShell({ label, load: read, apps: appsOf, widget, client = false, start = null, theme, onClose, children }) {
  const layer = useRef(null)
  const screen = useRef(null)
  useExitFade(layer)
  const now = useNow()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(client === true ? 'catalogue' : client || start)
  const [preset, setPreset] = useState(null) // produit choisi depuis une autre app
  const [closing, setClosing] = useState(false)
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)
  const working = useRef(false)
  const pending = useRef(start) // app demandée à l'ouverture : son accès n'est connu qu'avec les données

  const load = useCallback(() => {
    read()
      .then((d) => {
        if (working.current) return // une action vient de partir : sa réponse est plus récente
        setData({ ...d, offset: d.now ? d.now - Date.now() : 0 })
        setError('')
        if (pending.current && !appsOf(d).some((a) => a.id === pending.current)) setOpen(null)
        pending.current = null
      })
      .catch((e) => setError(e.message))
  }, [read, appsOf])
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

  const apps = data && !client ? appsOf(data) : []
  const serverNow = now + (data?.offset || 0)
  const info = data && !client ? widget(data, serverNow) : null

  return createPortal(
    <div ref={layer} className="dt-layer" style={jobColors(theme)} role="presentation" onClick={onClose}>
      <div className="dt-device" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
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
                {info && (
                  <div className="dt-widget">
                    <span>{info.title}</span>
                    <strong>{info.value}</strong>
                    <small>{info.text}</small>
                  </div>
                )}
              </div>
              <div className="dt-groups">
                {GROUPS.map((g) => ({ g, list: apps.filter((a) => (a.group || GROUPS[0]) === g) })).filter((x) => x.list.length).map(({ g, list }) => (
                  <section key={g} aria-label={g}>
                    <h2>{g}</h2>
                    <div className="dt-grid">
                      {list.map((a) => <AppIcon key={a.id} app={a} onOpen={show} />)}
                    </div>
                  </section>
                ))}
              </div>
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
              {!client && (
                <nav className="dt-rail" aria-label="Apps de la tablette">
                  {apps.map((a) => (
                    <button key={a.id} type="button" className={a.id === open ? 'is-on' : ''} aria-current={a.id === open ? 'page' : undefined} aria-label={a.label} title={a.label} onClick={() => show(a.id)}>
                      <span className={`dt-app-icon ${a.tone}`}>
                        <svg viewBox="0 0 24 24" aria-hidden="true">{a.icon}</svg>
                        {a.badge > 0 && <b>{a.badge}</b>}
                      </span>
                    </button>
                  ))}
                </nav>
              )}
              <div key={open} className={`dt-scroll ${busy ? 'is-busy' : ''}`}>
                {children({ open, data, run, now: serverNow, preset, show })}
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
