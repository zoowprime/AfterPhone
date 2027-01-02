import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useExitFade } from '../common/motion'
import { jobColors } from '../jobs/jobStyles'
import { useFirstName } from '../playerName'
import { TabletHome } from './Home'
import Tour, { tourSeen } from './Tour'
import { Segments, TabIcon } from './ui'
import './Tablet.css'

/* =========================================
   LA TABLETTE (tous les métiers, et l'illégal)
   TabletFrame : ce qu'on voit. À gauche (en bas sur téléphone) les rubriques, avec leur nom ;
   à droite l'accueil, ou la rubrique ouverte avec son explication et ses écrans.
     sections  [{ id, label, icon, text, steps, apps: [{ id, label, badge }], badge }] : voir layout.jsx
     home      { todo, want, facts } : voir Home.jsx. Absent pour un client.
     children  ({ open, show, data, run, now, preset }) => contenu de l'écran ouvert
     start     écran ouvert tout de suite ; client : un seul écran, sans rubriques
     extra     bouton en plus à côté de « Aide »
   show(id, preset) ouvre un écran, avec au besoin ce qu'on y a déjà choisi.
   TabletShell : la même, qui lit ses données (load) et les relit toutes les 10 s.
   useRunner : lance une action serveur { message, view } et affiche son message.
   ========================================= */

const EVERY_MS = 10000
const HOME = <path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z" />

export function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

// run(fn) renvoie la réponse du serveur, ou null si elle est refusée
export function useRunner(onDone) {
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)
  const working = useRef(false)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(t)
  }, [toast])
  const run = useCallback(async (fn) => {
    if (working.current) return null
    working.current = true
    setBusy(true)
    try {
      const out = await fn()
      setToast({ text: out.message, ok: true })
      done.current(out)
      return out
    } catch (e) {
      setToast({ text: e.message, ok: false })
      return null
    } finally {
      working.current = false
      setBusy(false)
    }
  }, [])
  return { run, busy, toast, working }
}

export function TabletFrame({ label, name, role, icon, theme, colors, tour = 'job', data, error, onRetry, sections = [], home, client = false, start = null, extra, runner, now, onClose, children }) {
  const layer = useRef(null)
  const screen = useRef(null)
  const page = useRef(null)
  useExitFade(layer)
  const first = useFirstName()
  const [asked, setAsked] = useState(client === true ? 'catalogue' : client || start)
  const [preset, setPreset] = useState(null)
  const [help, setHelp] = useState(false)
  const [touring, setTouring] = useState(() => !client && !tourSeen(tour))

  // Un écran qui n'existe pas (ou plus) pour ce joueur : l'accueil
  const section = sections.find((s) => s.apps.some((a) => a.id === asked))
  const open = client || section ? asked : null

  const show = useCallback((id, model = null) => {
    setPreset(model)
    setHelp(false)
    setAsked(id)
  }, [])
  const goHome = useCallback(() => show(null), [show])
  useEffect(() => {
    page.current?.scrollTo(0, 0)
  }, [open, preset])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (open && !client) goHome()
      else onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, client, goHome, onClose])

  const tab = (id, text, glyph, badge, on, go) => (
    <button key={id} type="button" className={`dt-tab ${on ? 'is-on' : ''}`} aria-current={on ? 'page' : undefined} onClick={go}>
      <TabIcon>{glyph}</TabIcon>
      <span>{text}</span>
      {badge > 0 && <b>{badge}</b>}
    </button>
  )

  return createPortal(
    <div ref={layer} className="dt-layer" style={colors || jobColors(theme)} role="presentation" onClick={onClose}>
      <div className="dt-device" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div ref={screen} className="dt-screen">
          <div className={`dt-frame ${client ? 'is-client' : ''}`}>
            {!client && (
              <aside className="dt-menu">
                <div className="dt-who">
                  <span className="dt-logo"><TabIcon>{icon}</TabIcon></span>
                  <span>
                    <strong>{name || 'Tablette'}</strong>
                    <small>{role}</small>
                  </span>
                </div>
                <nav className="dt-tabs" data-tour="tabs" aria-label="Rubriques">
                  {tab('home', 'Accueil', HOME, 0, !open, goHome)}
                  {sections.map((s) => tab(s.id, s.label, s.icon, s.badge, s === section, () => show(s.apps[0].id)))}
                </nav>
                <div className="dt-foot">
                  {extra}
                  <button type="button" data-tour="help" onClick={() => { goHome(); setTouring(true) }}>Aide</button>
                  <button type="button" onClick={onClose}>Ranger</button>
                </div>
              </aside>
            )}
            <div ref={page} key={open || 'home'} className={`dt-page ${runner.busy ? 'is-busy' : ''}`}>
              {!data && (error ? (
                <div className="dt-fail">
                  <p>{error}</p>
                  <button type="button" className="dt-button" onClick={onRetry}>Réessayer</button>
                </div>
              ) : <p className="dt-note">Chargement…</p>)}
              {data && !open && home && <TabletHome {...home({ show })} first={first} />}
              {data && section && (
                <>
                  <header className="dt-title-bar">
                    <div>
                      <h1>{section.label}</h1>
                      <p>{section.text}</p>
                    </div>
                    <button type="button" className="dt-how" aria-expanded={help} aria-label={help ? 'Fermer l’aide' : 'Comment ça marche ?'} onClick={() => setHelp(!help)}>
                      <span>{help ? 'Fermer l’aide' : 'Comment ça marche ?'}</span>
                    </button>
                  </header>
                  {help && (
                    <ol className="dt-steps">
                      {section.steps.map(([title, text]) => <li key={title}><b>{title}</b>{text}</li>)}
                    </ol>
                  )}
                  {section.apps.length > 1 && (
                    <div className="dt-screens">
                      <Segments value={open} onChange={(id) => show(id)} options={section.apps.map((a) => ({ id: a.id, label: a.label, count: a.badge }))} />
                    </div>
                  )}
                </>
              )}
              {data && open && children({ open, show, data, run: runner.run, now, preset })}
            </div>
          </div>
          {runner.toast && <div className={`dt-toast ${runner.toast.ok ? '' : 'is-error'}`} role="status">{runner.toast.text}</div>}
          {touring && data && !open && <Tour id={tour} screen={screen} page={page} onEnd={() => setTouring(false)} />}
        </div>
      </div>
      {client && <button type="button" className="dt-close" onClick={onClose}>Reposer la tablette</button>}
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}

// sections(data) et home({ data, run, now, show }) viennent du métier
export default function TabletShell({ load: read, sections: sectionsOf, home, client = false, children, ...frame }) {
  const now = useNow()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  // view remplace les données ; ce qu'elle ne contient pas (lu à part par le métier) reste
  const runner = useRunner((out) => out.view && setData((old) => ({ ...old, ...out.view, offset: out.view.now - Date.now() })))
  const { working, run } = runner

  const load = useCallback(() => {
    read()
      .then((d) => {
        if (working.current) return // une action vient de partir : sa réponse est plus récente
        setData({ ...d, offset: d.now ? d.now - Date.now() : 0 })
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [read, working])
  useEffect(() => {
    load()
    if (client) return undefined
    const t = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    return () => clearInterval(t)
  }, [load, client])

  const serverNow = now + (data?.offset || 0)
  const me = data?.me
  return (
    <TabletFrame {...frame} client={client} runner={runner} now={serverNow} data={data} error={error} onRetry={load}
      name={data?.company?.name} role={me ? (me.isBoss ? 'Patron' : me.isLead ? 'Direction' : 'Équipe') : ''}
      sections={data && !client ? sectionsOf(data) : []}
      home={client ? null : ({ show }) => home({ data, run, show, now: serverNow })}>
      {children}
    </TabletFrame>
  )
}
