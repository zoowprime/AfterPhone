/* Carte de Leonida dans Messages, en plein écran.
   mode 'pick' : l'épingle reste au centre, on déplace la carte dessous, puis on envoie.
   mode 'view' : le point reçu, entouré sur la carte.
   Même moteur que la carte du panel (panel/map/leonida.js). */

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeftIcon, SearchIcon } from '../Phone/PhoneIcons'
import { createLeonida } from '../../panel/map/leonida'
import { loadMapFiles } from '../../panel/map/mapFiles'
import { NAME_ZOOM, searchMap, spotName } from '../../panel/map/mapSearch'
import { pinSvg } from '../../panel/map/categories'
import { loadMap } from '../../panel/panelApi'
import { openMap } from '../../panel/panelNav'
import { isOtherPhone } from '../../system/handset'
import { SendIcon } from './MessagesIcons'
import './SpotMap.css'

const PIN = { __html: pinSvg('landmark') }

export default function SpotMap({ mode, spot, sender, onBack, onSend }) {
  const picking = mode === 'pick'
  const box = useRef(null)
  const engine = useRef(null)
  const [files, setFiles] = useState(null)
  const [data, setData] = useState(null) // icônes du staff et des patrons
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [center, setCenter] = useState(null)
  const [name, setName] = useState('')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    let alive = true
    let map = null
    loadMapFiles()
      .then((loaded) => {
        if (!alive) return
        setFiles(loaded)
        try {
          map = createLeonida(box.current, loaded, {
            night: false,
            onSelect: (next) => {
              setSearching(false)
              map.select(next)
            },
            onReady: () => alive && setReady(true),
            onFail: (message) => alive && setError(message),
            onMove: (next) => alive && setCenter(next),
          })
          engine.current = map
          setCenter(map.center())
        } catch {
          setError('Votre navigateur n’arrive pas à dessiner la carte.')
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

  useEffect(() => {
    if (!ready) return
    if (picking) engine.current.setPlacing(true, { snap: true })
    else {
      engine.current.markSpot(spot)
      engine.current.flyTo(spot)
    }
    // La page est recréée pour chaque point
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const deferred = useDeferredValue(query)
  const results = useMemo(() => searchMap(deferred, files, data, { categories: false }), [deferred, files, data])
  const guess = useMemo(() => (picking && center && files ? spotName(center, files, data) : ''), [picking, center, files, data])

  const pick = (result) => {
    setSearching(false)
    setQuery('')
    if (result.type === 'name') engine.current?.flyTo(result.item, { zoom: NAME_ZOOM[result.item.rank], closer: false })
    else engine.current?.flyTo(result.item)
  }

  const send = (event) => {
    event.preventDefault()
    const at = engine.current.center()
    onSend({ ...at, name: name.trim() || spotName(at, files, data) })
  }

  return (
    <div className="ms-map">
      <header className="ms-map-header">
        <button type="button" className="ms-back" onClick={onBack} aria-label="Retour à la discussion">
          <ChevronLeftIcon size={22} />
        </button>
        <span className="ms-sheet-title">{picking ? 'Envoyer un point GPS' : 'Point GPS'}</span>
      </header>

      <div className="ms-map-body">
        <div ref={box} className="ms-map-canvas" />
        {!ready && !error && <p className="ms-map-wait">Ouverture de la carte…</p>}
        {error && (
          <p className="ms-map-wait" role="alert">
            {error}
          </p>
        )}

        {picking && ready && <span className="ms-map-aim" aria-hidden="true" dangerouslySetInnerHTML={PIN} />}

        {picking && (
          <div className="ms-map-search">
            <label className="ms-map-field">
              <SearchIcon size={16} />
              <input
                type="search"
                placeholder="Boutique, entreprise, quartier…"
                aria-label="Chercher sur la carte"
                value={query}
                onFocus={() => setSearching(true)}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setSearching(true)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && results[0]) {
                    e.currentTarget.blur()
                    pick(results[0])
                  }
                }}
              />
            </label>
            {searching && query.trim() && (
              <ul className="ms-map-results">
                {results.map((r) => (
                  <li key={`${r.type}-${r.item.id ?? r.name}`}>
                    <button type="button" onClick={() => pick(r)}>
                      <span>{r.name}</span>
                      <small>{r.note}</small>
                    </button>
                  </li>
                ))}
                {!results.length && <li className="ms-map-nothing">Rien trouvé.</li>}
              </ul>
            )}
          </div>
        )}

        <div className="ms-map-zoom">
          <button type="button" onClick={() => engine.current?.zoomBy(1)} aria-label="Zoomer">
            +
          </button>
          <button type="button" onClick={() => engine.current?.zoomBy(-1)} aria-label="Dézoomer">
            −
          </button>
        </div>
        <p className="ms-map-credit">Vue aérienne : LeonidaPedia · Lieux : Open GTA 6 Map, CC BY 4.0</p>
      </div>

      {picking ? (
        <form className="ms-map-card" onSubmit={send}>
          <p>Mettez la pointe de l’épingle au bon endroit, ou touchez un lieu.</p>
          <div>
            <input
              value={name}
              maxLength={60}
              placeholder={guess || 'Nom du point'}
              aria-label="Nom du point (facultatif)"
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="ms-map-send" disabled={!ready}>
              <SendIcon size={17} /> Envoyer
            </button>
          </div>
        </form>
      ) : (
        <div className="ms-map-card">
          <strong>{spot.name}</strong>
          <p>{sender}</p>
          <div>
            <button type="button" className="ms-map-second" disabled={!ready} onClick={() => engine.current.flyTo(spot)}>
              Revenir au point
            </button>
            {!isOtherPhone && (
              <button
                type="button"
                className="ms-map-send"
                onClick={() => {
                  onBack()
                  openMap({ spot })
                }}
              >
                Voir en grand
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
