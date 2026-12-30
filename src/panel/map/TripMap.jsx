import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { loadMap } from '../panelApi'
import { pinSvg } from './categories'
import { createLeonida } from './leonida'
import { loadMapFiles } from './mapFiles'
import { NAME_ZOOM, searchMap, spotName } from './mapSearch'
import './TripMap.css'

/* =========================================
   CARTE D'UNE COURSE (tablette et téléphone Rydeme)
   trip : { from, to, line }  points { x, y, name } ou null, et le trajet par la route
   pick : 'from' | 'to' | null. En plaçant un point, l'épingle reste au centre et on
          déplace la carte dessous ; onPick({ x, y, name }) valide, onCancel abandonne.
   pick 'spot' : un seul endroit à indiquer (vente de rue), sans trajet ; near = nom du quartier où ouvrir la carte.
   pick 'coma' : pareil, pour l'endroit où quelqu'un tombe dans le coma.
   Le trajet et les kilomètres viennent du serveur : AfterBot src/taxi/roads.js.
   ========================================= */

const PINS = { from: { __html: pinSvg('landmark') }, to: { __html: pinSvg('taxi') }, spot: { __html: pinSvg('landmark') }, coma: { __html: pinSvg('hospital') } }
const TEXT = { from: ['Départ', 'Partir d’ici'], to: ['Destination', 'Aller ici'], spot: ['Ma position', 'Je suis ici'], coma: ['Lieu du coma', 'C’est ici'] }
const ROOM = { top: 85, bottom: 55, left: 65, right: 75 }

export default function TripMap({ trip, pick = null, near = '', onPick, onCancel }) {
  const box = useRef(null)
  const engine = useRef(null)
  const [files, setFiles] = useState(null)
  const [data, setData] = useState(null) // icônes du staff et des patrons
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [center, setCenter] = useState(null)
  const [query, setQuery] = useState('')
  const { from, to, line } = trip

  useEffect(() => {
    let alive = true
    let map = null
    loadMapFiles()
      .then((loaded) => {
        if (!alive) return
        setFiles(loaded)
        try {
          map = createLeonida(box.current, loaded, {
            onSelect: (next) => map.select(next),
            onReady: () => alive && setReady(true),
            onFail: (message) => alive && setError(message),
            onMove: (next) => alive && setCenter(next),
          })
          engine.current = map
          setCenter(map.center())
        } catch {
          setError('Ton navigateur n’arrive pas à dessiner la carte.')
        }
      })
      .catch((e) => alive && setError(e.message))
    // Sans les icônes des entreprises, la carte marche quand même
    loadMap()
      .then((next) => alive && setData(next))
      .catch(() => {})
    return () => {
      alive = false
      engine.current = null
      map?.destroy()
    }
  }, [])

  useEffect(() => {
    if (ready && data) engine.current.setPoints(data.points, data.hidden)
  }, [ready, data])

  const target = ['from', 'spot', 'coma'].includes(pick) ? from : pick === 'to' ? to : null
  const drawn = Boolean(line)
  useEffect(() => {
    if (!ready) return
    engine.current.select(null)
    engine.current.setPlacing(Boolean(pick), { snap: true })
    // Trajet affiché : seulement lui, sans les icônes des lieux
    engine.current.setFilter(drawn && !pick ? { cats: [] } : null)
    if (pick && target) engine.current.flyTo(target)
    else if (pick && near) {
      const area = files.names.find((n) => n.name === near || n.also === near)
      if (area) engine.current.flyTo(area, { zoom: NAME_ZOOM[2], closer: false })
    }
    // Seulement quand on commence ou finit de placer un point, ou quand le trajet arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pick, drawn])

  // Les points arrivent du serveur dans de nouveaux objets à chaque relecture : on compare leur contenu
  const shape = JSON.stringify([from, to, line])
  useEffect(() => {
    if (!ready) return
    const [start, end, path] = JSON.parse(shape)
    engine.current.setTrip({ from: start, to: end, line: path }, { padding: ROOM })
  }, [ready, pick, shape])

  const words = useDeferredValue(query)
  const results = useMemo(() => (pick ? searchMap(words, files, data, { categories: false }) : []), [pick, words, files, data])
  const guess = useMemo(() => (pick && center && files ? spotName(center, files, data) : ''), [pick, center, files, data])

  const goTo = (result) => {
    setQuery('')
    if (result.type === 'name') engine.current?.flyTo(result.item, { zoom: NAME_ZOOM[result.item.rank], closer: false })
    else engine.current?.flyTo(result.item)
  }
  const choose = () => {
    const at = engine.current.center()
    setQuery('')
    onPick({ ...at, name: spotName(at, files, data) })
  }

  return (
    <div className={`tm-map ${pick ? 'is-picking' : ''}`}>
      <div ref={box} className="tm-canvas" />
      {!ready && !error && <p className="tm-wait">Ouverture de la carte…</p>}
      {error && <p className="tm-wait" role="alert">{error}</p>}
      {pick && ready && <span className="tm-aim" aria-hidden="true" dangerouslySetInnerHTML={PINS[pick]} />}
      {pick && (
        <div className="tm-search">
          <input type="search" value={query} placeholder={`${TEXT[pick][0]} : boutique, entreprise, quartier…`} aria-label={`Chercher : ${TEXT[pick][0]}`}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || !results[0]) return
              e.currentTarget.blur()
              goTo(results[0])
            }} />
          {query.trim() && (
            <ul>
              {results.map((r) => (
                <li key={`${r.type}-${r.item.id ?? r.name}`}>
                  <button type="button" onClick={() => goTo(r)}>
                    <span>{r.name}</span>
                    <small>{r.note}</small>
                  </button>
                </li>
              ))}
              {!results.length && <li className="tm-nothing">Rien trouvé.</li>}
            </ul>
          )}
        </div>
      )}
      {pick && (
        <div className="tm-choose">
          <span>
            <small>{TEXT[pick][0]}</small>
            <strong>{guess || '…'}</strong>
          </span>
          {onCancel && <button type="button" onClick={onCancel}>Annuler</button>}
          <button type="button" className="is-main" disabled={!ready} onClick={choose}>{TEXT[pick][1]}</button>
        </div>
      )}
      <div className="tm-zoom">
        <button type="button" onClick={() => engine.current?.zoomBy(1)} aria-label="Zoomer">+</button>
        <button type="button" onClick={() => engine.current?.zoomBy(-1)} aria-label="Dézoomer">−</button>
      </div>
      <p className="tm-credit">Plan : LeonidaPedia · Lieux et routes : Open GTA 6 Map, CC BY 4.0</p>
    </div>
  )
}
