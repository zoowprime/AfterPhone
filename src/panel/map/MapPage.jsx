import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../icons'
import { ConfirmDialog } from '../common/Dialog'
import { deleteMapPoint, editMapPoint, hideMapPlace, loadMap } from '../panelApi'
import { CATEGORIES, GROUPS, pinSvg } from './categories'
import { createLeonida, loadMapFiles } from './leonida'
import MapForm from './MapForm'
import MapSheet from './MapSheet'
import '../staff/StaffPage.css'
import './MapPage.css'

/* =========================================
   CARTE DE LEONIDA
   - Tout le monde : regarder, chercher, filtrer, ouvrir la fiche d'un lieu.
   - Patron : placer SON entreprise, changer sa photo et sa description, la déplacer.
   - Staff : placer et modifier tous les lieux, retirer un lieu du jeu (ou le remettre).
   Placer = l'épingle reste au centre de l'écran, on déplace la carte dessous, puis on valide.
   ========================================= */

const REFRESH_MS = 30000 // ouvert ou fermé, nouvelles icônes
const NIGHT_KEY = 'pn-map-night'
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const savedNight = () => {
  try {
    return localStorage.getItem(NIGHT_KEY) === '1'
  } catch {
    return false
  }
}

const isPhone = () => window.matchMedia('(max-width: 820px)').matches
// La fiche s'ouvre à droite (ordinateur) ou en bas (téléphone) : le lieu reste visible à côté
const besideSheet = () => (isPhone() ? [0, -window.innerHeight * 0.12] : [-180, 0])

export default function MapPage({ target, onToast }) {
  const box = useRef(null)
  const engine = useRef(null)
  const [files, setFiles] = useState(null) // { names, places }
  const [data, setData] = useState(null) // réponse du serveur
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [night, setNight] = useState(savedNight)
  const [selected, setSelected] = useState(null) // { type: 'point' | 'place', id }
  const [filter, setFilter] = useState({ group: 'all' }) // { group } ou { cat }
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [placing, setPlacing] = useState(null) // { link?, category } nouvelle icône, ou { point } à déplacer
  const [form, setForm] = useState(null) // { spot, link } ou { point }
  const [confirm, setConfirm] = useState(null) // { kind: 'delete' | 'hide', item }
  const [saving, setSaving] = useState(false)

  /* ---------- Chargement ---------- */

  useEffect(() => {
    let alive = true
    let map = null
    loadMapFiles()
      .then((loaded) => {
        if (!alive) return
        setFiles(loaded)
        try {
          map = createLeonida(box.current, loaded, {
            night: savedNight(),
            onSelect: (next) => {
              setSelected(next)
              setSearching(false)
              // Téléphone : la fiche couvre le bas de l'écran, on remonte le lieu au-dessus
              if (next?.spot && isPhone()) map.flyTo(next.spot, { zoom: 0, offset: besideSheet() })
            },
            onReady: () => alive && setReady(true),
            onFail: (message) => alive && setError(message),
          })
          engine.current = map
        } catch {
          setError('Ton navigateur n’arrive pas à dessiner la carte. Mets-le à jour ou active l’accélération matérielle dans ses réglages.')
        }
      })
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
      engine.current = null
      map?.destroy()
    }
  }, [])

  const refresh = useCallback(() => loadMap().then(setData), [])
  useEffect(() => {
    refresh().catch((e) => onToast({ text: e.message, icon: 'warning' }))
    const timer = setInterval(() => document.visibilityState === 'visible' && refresh().catch(() => {}), REFRESH_MS)
    return () => clearInterval(timer)
  }, [refresh, onToast])

  /* ---------- La carte suit l'état de la page ---------- */

  useEffect(() => {
    if (ready && data) engine.current.setPoints(placing?.point ? data.points.filter((p) => p.id !== placing.point.id) : data.points, data.hidden)
  }, [ready, data, placing])
  useEffect(() => {
    if (!ready) return
    const group = GROUPS.find((g) => g.id === filter.group)
    engine.current.setFilter(filter.cat ? { cats: [filter.cat] } : group.id === 'all' ? null : group.cats ? { cats: group.cats } : { companies: true })
  }, [ready, filter])
  useEffect(() => {
    if (ready) engine.current.select(selected)
  }, [ready, selected])
  useEffect(() => {
    if (ready) engine.current.setPlacing(Boolean(placing))
  }, [ready, placing])
  useEffect(() => {
    if (ready) engine.current.setNight(night)
  }, [ready, night])

  const toggleNight = () => {
    try {
      localStorage.setItem(NIGHT_KEY, night ? '0' : '1')
    } catch {
      // Navigation privée : le choix ne sera pas gardé
    }
    setNight(!night)
  }

  const show = useCallback((type, item) => {
    setSelected({ type, id: item.id })
    engine.current?.flyTo(item, { offset: besideSheet() })
  }, [])

  const startPlacing = useCallback((next) => {
    setSelected(null)
    setSearching(false)
    setPlacing(next)
    if (next.point) engine.current?.flyTo(next.point, { zoom: 7.3 })
  }, [])

  const aimed = useRef(false)
  // Arrivée depuis un contact : un point précis, entouré
  useEffect(() => {
    if (!ready || !target?.spot || aimed.current) return
    aimed.current = true
    engine.current?.markSpot(target.spot)
    engine.current?.flyTo(target.spot)
  }, [ready, target])

  // Arrivée depuis Métiers : l'entreprise demandée
  useEffect(() => {
    if (!ready || !data || !target?.companyId || aimed.current) return
    aimed.current = true
    const point = data.points.find((p) => p.companyId === target.companyId)
    if (point) show('point', point)
    else if (data.mine?.link === `company:${target.companyId}`) startPlacing(data.mine)
    else onToast({ text: 'Cette entreprise n’est pas encore sur la carte.', icon: 'map' })
  }, [ready, data, target, show, startPlacing, onToast])

  /* ---------- Recherche ---------- */

  const deferred = useDeferredValue(query)
  const results = useMemo(() => {
    const words = plain(deferred).split(/\s+/).filter(Boolean)
    if (!words.length || !files) return []
    const match = (...texts) => {
      const text = plain(texts.join(' '))
      return words.every((w) => text.includes(w))
    }
    const hidden = new Set(data?.hidden)
    return [
      ...(data?.points || []).filter((p) => match(p.name, CATEGORIES[p.category].label)).map((p) => ({ type: 'point', item: p, cat: p.category, name: p.name, note: CATEGORIES[p.category].label })),
      ...files.names.filter((n) => match(n.name)).map((n) => ({ type: 'name', item: n, name: n.name, note: n.rank === 1 ? 'Ville ou secteur' : 'Quartier' })),
      ...Object.entries(CATEGORIES).filter(([id, c]) => match(c.label) && files.places.some((p) => p.cat === id)).map(([id, c]) => ({ type: 'cat', cat: id, name: c.label, note: 'Tout afficher' })),
      ...files.places.filter((p) => !hidden.has(p.id) && match(p.name, p.area, CATEGORIES[p.cat].label)).map((p) => ({ type: 'place', item: p, cat: p.cat, name: p.name, note: [CATEGORIES[p.cat].label, p.area].filter(Boolean).join(', ') })),
    ].slice(0, 14)
  }, [deferred, files, data])

  const pick = (result) => {
    setSearching(false)
    if (result.type === 'cat') {
      setSelected(null)
      setFilter({ cat: result.cat })
      engine.current?.showAll()
      return
    }
    if (result.type === 'name') {
      setSelected(null)
      engine.current?.flyTo(result.item, { zoom: [0, 5, 6, 6.2][result.item.rank], closer: false })
      return
    }
    // Un filtre pourrait cacher ce lieu
    setFilter({ group: 'all' })
    show(result.type, result.item)
  }

  /* ---------- Actions du staff et des patrons ---------- */

  const done = useCallback(
    (answer) => {
      setData(answer.map)
      onToast({ text: answer.message, icon: 'check' })
    },
    [onToast],
  )

  const validateSpot = async () => {
    const spot = engine.current.center()
    if (!placing.point) return setForm({ spot, link: placing.link || '' })
    setSaving(true)
    try {
      done(await editMapPoint(placing.point.id, spot))
      setPlacing(null)
      show('point', { ...placing.point, ...spot })
    } catch (e) {
      onToast({ text: e.message, icon: 'warning' })
    } finally {
      setSaving(false)
    }
    return undefined
  }

  const point = selected?.type === 'point' ? data?.points.find((p) => p.id === selected.id) : null
  const place = selected?.type === 'place' ? files?.places.find((p) => p.id === selected.id) : null
  const gone = place && data?.hidden.includes(place.id)
  const hiddenPlaces = data?.staff && files ? files.places.filter((p) => data.hidden.includes(p.id)) : []
  const mine = data?.mine
  const minePoint = mine?.pointId ? data.points.find((p) => p.id === mine.pointId) : null

  return (
    <section className={`pn-map ${night ? 'is-night' : ''} ${placing ? 'is-placing' : ''} ${point || place ? 'has-sheet' : ''}`} aria-label="Carte de Leonida">
      <div ref={box} className="pn-map-canvas" />

      {!ready && !error && <p className="pn-map-wait">Ouverture de la carte…</p>}
      {error && (
        <p className="pn-map-wait is-error" role="alert">
          {error}
        </p>
      )}

      {!placing && (
        <div className="pn-map-top">
          <div className="pn-map-search">
            <label className="pn-map-field">
              <Icon name="search" size={17} />
              <input
                type="search"
                value={query}
                placeholder="Entreprise, boutique, quartier…"
                aria-label="Chercher sur la carte"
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
                  if (e.key === 'Escape') setSearching(false)
                }}
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Effacer la recherche">
                  <Icon name="close" size={15} />
                </button>
              )}
            </label>
            {searching && query.trim() && (
              <ul className="pn-map-results">
                {results.map((r) => (
                  <li key={`${r.type}-${r.item?.id ?? r.name}`}>
                    <button type="button" onClick={() => pick(r)}>
                      <Icon name={r.cat ? CATEGORIES[r.cat].icon : 'pin'} size={24} />
                      <span>
                        <b>{r.name}</b>
                        <small>{r.note}</small>
                      </span>
                    </button>
                  </li>
                ))}
                {!results.length && <li className="pn-map-nothing">Rien trouvé.</li>}
              </ul>
            )}
          </div>
          <div className="pn-map-filters" role="group" aria-label="Filtrer la carte">
            {filter.cat && (
              <button type="button" className="is-on" onClick={() => setFilter({ group: 'all' })}>
                <Icon name={CATEGORIES[filter.cat].icon} size={16} /> {CATEGORIES[filter.cat].label} <Icon name="close" size={13} />
              </button>
            )}
            {GROUPS.map((g) => (
              <button key={g.id} type="button" className={filter.group === g.id ? 'is-on' : ''} aria-pressed={filter.group === g.id} onClick={() => setFilter({ group: g.id })}>
                <Icon name={g.icon} size={16} /> {g.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pn-map-tools">
        <button type="button" onClick={() => engine.current?.zoomBy(1)} aria-label="Zoomer" title="Zoomer">
          <Icon name="plus" size={18} />
        </button>
        <button type="button" onClick={() => engine.current?.zoomBy(-1)} aria-label="Dézoomer" title="Dézoomer">
          <Icon name="minus" size={18} />
        </button>
        <button type="button" onClick={() => engine.current?.showAll()} aria-label="Voir toute la carte" title="Voir toute la carte">
          <Icon name="globe" size={17} />
        </button>
        <button type="button" onClick={toggleNight} aria-label={night ? 'Carte de jour' : 'Carte de nuit'} title={night ? 'Carte de jour' : 'Carte de nuit'}>
          <Icon name={night ? 'sun' : 'moon'} size={17} />
        </button>
      </div>

      {data && !placing && !point && !place && (data.staff || mine) && (
        <div className="pn-map-actions">
          {mine && (
            <button type="button" className={data.staff ? 'pn-ghost-button' : 'pn-button'} disabled={!ready} onClick={() => (minePoint ? show('point', minePoint) : startPlacing(mine))}>
              <Icon name="building" size={17} /> {minePoint ? 'Voir mon entreprise' : 'Placer mon entreprise'}
            </button>
          )}
          {data.staff && (
            <button type="button" className="pn-button" disabled={!ready} onClick={() => startPlacing({ category: 'company' })}>
              <Icon name="plus" size={17} /> Ajouter un lieu
            </button>
          )}
          {hiddenPlaces.length > 0 && (
            <button type="button" className="pn-ghost-button" onClick={() => setConfirm({ kind: 'hidden' })}>
              Lieux retirés ({hiddenPlaces.length})
            </button>
          )}
        </div>
      )}

      {placing && (
        <>
          <span className="pn-map-aim" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pinSvg(placing.point?.category || placing.category) }} />
          <div className="pn-map-place" role="status">
            <p>
              <b>{placing.point ? `Déplacer ${placing.point.name}` : placing.name ? `Placer ${placing.name}` : 'Ajouter un lieu'}</b>
              Déplace la carte pour mettre la pointe de l’épingle sur le bâtiment. Zoome pour être précis.
            </p>
            <div>
              <button type="button" className="pn-ghost-button" onClick={() => setPlacing(null)} disabled={saving}>
                Annuler
              </button>
              <button type="button" className="pn-button" onClick={validateSpot} disabled={saving}>
                {saving ? 'Un instant…' : 'Valider cet endroit'}
              </button>
            </div>
          </div>
        </>
      )}

      {(point || place) && !placing && (
        <MapSheet
          key={`${selected.type}-${selected.id}`}
          point={point}
          place={place}
          gone={gone}
          staff={data?.staff}
          onClose={() => setSelected(null)}
          onEdit={() => setForm({ point })}
          onMove={() => startPlacing({ point })}
          onDelete={() => setConfirm({ kind: 'delete', item: point })}
          onHide={() => setConfirm({ kind: 'hide', item: place })}
        />
      )}

      <p className="pn-map-credit">
        <a href="https://leonidapedia.wiki/map/" target="_blank" rel="noreferrer">
          Vue aérienne : LeonidaPedia
        </a>
        <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noreferrer">
          Lieux : Open GTA 6 Map (fbritoferreira), CC BY 4.0
        </a>
      </p>

      {form && data && (
        <MapForm
          {...form}
          data={data}
          onClose={() => setForm(null)}
          onSaved={(answer) => {
            done(answer)
            setForm(null)
            setPlacing(null)
            setFilter({ group: 'all' })
            show('point', answer.map.points.find((p) => p.id === answer.id))
          }}
        />
      )}

      {confirm?.kind === 'delete' && (
        <ConfirmDialog
          title="Retirer de la carte ?"
          tone="danger"
          confirmLabel="Retirer"
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            done(await deleteMapPoint(confirm.item.id))
            setSelected(null)
            setConfirm(null)
          }}
        >
          <p>L’icône de {confirm.item.name}, sa photo et sa description seront effacées.</p>
        </ConfirmDialog>
      )}
      {confirm?.kind === 'hide' && (
        <ConfirmDialog
          title="Retirer ce lieu du jeu ?"
          confirmLabel="Retirer"
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            done(await hideMapPlace(confirm.item, true))
            setSelected(null)
            setConfirm(null)
          }}
        >
          <p>{confirm.item.name} ne sera plus visible par les joueurs. Tu pourras le remettre avec le bouton « Lieux retirés ».</p>
        </ConfirmDialog>
      )}
      {confirm?.kind === 'hidden' && <HiddenPlaces places={hiddenPlaces} onClose={() => setConfirm(null)} onDone={done} />}
    </section>
  )
}

function HiddenPlaces({ places, onClose, onDone }) {
  const [id, setId] = useState(places[0]?.id)
  const place = places.find((p) => p.id === id)
  return (
    <ConfirmDialog title="Lieux retirés" icon="map" confirmLabel="Remettre sur la carte" onClose={onClose} onConfirm={async () => {
      onDone(await hideMapPlace(place, false))
      onClose()
    }}>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Lieu à remettre</span>
        <select className="pn-input" value={id} onChange={(e) => setId(e.target.value)}>
          {places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({CATEGORIES[p.cat].label})
            </option>
          ))}
        </select>
      </label>
    </ConfirmDialog>
  )
}
