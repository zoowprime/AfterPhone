import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../icons'
import { ConfirmDialog } from '../common/Dialog'
import { deleteMapPoint, editMapPoint, emergencyTake, hideMapPlace, loadMap, policeValidate } from '../panelApi'
import { shareSpot } from '../panelNav'
import { CATEGORIES, EVERY_CATEGORY, pinSvg } from './categories'
import { MapActions, MapRail, MapReticle, isAll } from './MapHud'
import { createControls } from './mapControls'
import { createLeonida } from './leonida'
import { loadMapFiles } from './mapFiles'
import { NAME_ZOOM, searchMap, spotName } from './mapSearch'
import { mapMuted, playMap, setMapMuted } from './mapSounds'
import MapForm from './MapForm'
import MapSheet from './MapSheet'
import Territories, { draftOf } from './Territories'
import '../staff/StaffPage.css'
import './MapPage.css'

/* =========================================
   CARTE DE LEONIDA
   - Comme la carte de GTA 6 : un viseur au centre, la zone visée entourée, le HUD (MapHud.jsx),
     souris, doigts, clavier ou manette (mapControls.js), couleurs de jour ou de nuit (mapStyle.js).
   - Aucune icône à l'ouverture : chacun choisit ses catégories dans le rail.
   - Repères et destination : gardés sur l'appareil du joueur, personne d'autre ne les voit.
   - Tout le monde : regarder, chercher, ouvrir la fiche d'un lieu.
   - Tout le monde aussi : envoyer un lieu ou un point libre dans Messages (shareSpot).
   - Patron : placer SON entreprise, changer sa photo et sa description, la déplacer.
   - Staff : placer et modifier tous les lieux, retirer un lieu du jeu (ou le remettre).
   - Staff et membres d'un groupe illégal : les territoires en couleur. Le serveur n'envoie data.territories
     qu'à eux. Le staff les dessine (Territories.jsx).
   - Agent du VDPD : un cercle bleu par alerte, qui clignote jusqu'à ce qu'un agent la valide (alerts).
   - Équipe de l'hôpital : un cercle vert par personne dans le coma (medical) ; prise en charge, elle quitte la carte.
   Placer = l'épingle reste au centre de l'écran, on déplace la carte dessous, puis on valide.
   ========================================= */

const REFRESH_MS = 30000 // ouvert ou fermé, nouvelles icônes
const MARKS_KEY = 'pn-map-marks'
const ZONES_KEY = 'pn-map-territories' // « off » : le joueur les a cachés
const MOST_MARKS = 20
const KM = 0.018 // une unité de la carte = 18 mètres dans le jeu

const savedMarks = () => {
  try {
    const list = JSON.parse(localStorage.getItem(MARKS_KEY))
    return Array.isArray(list) ? list.filter((m) => Number.isFinite(m?.x) && Number.isFinite(m?.y)) : []
  } catch {
    return []
  }
}

const savedZones = () => {
  try {
    return localStorage.getItem(ZONES_KEY) !== 'off'
  } catch {
    return true
  }
}

const isPhone = () => window.matchMedia('(max-width: 820px)').matches
// La fiche s'ouvre à droite (ordinateur) ou en bas (téléphone) : le lieu reste visible à côté
const besideSheet = () => (isPhone() ? [0, -window.innerHeight * 0.22] : [-180, 0])

const hour = (at) => new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export default function MapPage({ target, alerts, onToast }) {
  const box = useRef(null)
  const engine = useRef(null)
  const [files, setFiles] = useState(null) // { names, places }
  const [data, setData] = useState(null) // réponse du serveur
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [night, setNight] = useState(false)
  const [selected, setSelected] = useState(null) // { type: 'point' | 'place', id }
  const [shown, setShown] = useState(() => new Set()) // catégories affichées (MapHud.jsx) : aucune à l'ouverture
  const [legend, setLegend] = useState(false)
  const [alertId, setAlertId] = useState(null) // alerte du VDPD ouverte
  const [aimed, setAimed] = useState(null) // ce que vise le viseur
  const [zone, setZone] = useState(null) // la zone sous le viseur
  const [flat, setFlat] = useState(false) // vue de dessus
  const [marks, setMarks] = useState(savedMarks) // [{ id, x, y, goal }]
  const [muted, setMuted] = useState(mapMuted)
  const [colored, setColored] = useState(savedZones) // territoires affichés
  const [over, setOver] = useState(null) // le territoire sous le viseur
  const [zonesOpen, setZonesOpen] = useState(false) // staff : la liste des territoires
  const [draft, setDraft] = useState(null) // staff : le territoire en cours de dessin
  const distance = useRef(null)
  const goal = useRef(null)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [placing, setPlacing] = useState(null) // { link?, category } nouvelle icône, { point } à déplacer, ou { share } point GPS à envoyer
  const drawing = Boolean(draft) && draft.step !== 'choose'
  const busy = Boolean(placing) || drawing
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
            explore: true,
            onNight: (next) => alive && setNight(next),
            onAim: (next) => {
              setAimed(next)
              if (next) playMap('icon')
            },
            onZone: (next) => {
              setZone(next)
              if (next) playMap('zone')
            },
            onFlat: setFlat,
            onTerritory: setOver,
            onZoom: () => playMap('zoom'),
            onCenter: (spot) => {
              // À chaque image : on écrit directement, sans redessiner la page
              const far = goal.current && Math.hypot(goal.current.x - spot.x, goal.current.y - spot.y) * KM
              if (distance.current) distance.current.textContent = far > 0.03 ? `${far.toFixed(far < 10 ? 2 : 1).replace('.', ',')} km` : ''
            },
            onSelect: (next) => {
              if (next) playMap('open')
              setAlertId(null)
              if (next) setZonesOpen(false)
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
  const territories = data?.territories
  useEffect(() => {
    if (ready) engine.current.setTerritories(territories || [], colored)
  }, [ready, territories, colored])
  // Dessiner se fait vu de dessus ; après, la carte reprend son inclinaison
  useEffect(() => {
    if (!drawing) return undefined
    const map = engine.current
    map.setFlat(true)
    return () => engine.current && map.setFlat(false)
  }, [drawing])
  const flipZones = () => {
    playMap(colored ? 'off' : 'on')
    setColored(!colored)
    try {
      localStorage.setItem(ZONES_KEY, colored ? 'off' : 'on')
    } catch {
      // Navigation privée : le choix ne sera pas gardé
    }
  }
  useEffect(() => {
    if (ready) engine.current.setFilter({ cats: EVERY_CATEGORY.filter((cat) => shown.has(cat)), companies: shown.has('links'), calm: isAll(shown) })
  }, [ready, shown])
  useEffect(() => {
    if (ready) engine.current.select(selected)
  }, [ready, selected])
  useEffect(() => {
    if (ready) engine.current.setPlacing(Boolean(placing), { snap: Boolean(placing?.share) })
  }, [ready, placing])
  useEffect(() => {
    goal.current = marks.find((m) => m.goal) || null
    if (ready) engine.current.setMarks(marks)
    try {
      localStorage.setItem(MARKS_KEY, JSON.stringify(marks))
    } catch {
      // Navigation privée : les repères ne seront pas gardés
    }
  }, [ready, marks])

  // Alertes du VDPD : les cercles suivent le direct du panel
  const openAlert = useCallback((id) => {
    setZonesOpen(false)
    playMap('open')
    setSelected(null)
    setSearching(false)
    setAlertId(id)
  }, [])
  const circles = JSON.stringify((alerts || []).map(({ id, x, y, done, title, medical, place: at }) => ({ id, x, y, done, title, medical, place: at })))
  useEffect(() => {
    if (ready) engine.current.setAlerts(JSON.parse(circles), openAlert)
  }, [ready, circles, openAlert])
  const alert = alerts?.find((a) => a.id === alertId) || null
  const waiting = (alerts || []).filter((a) => !a.done).sort((a, b) => b.lastAt - a.lastAt)
  const goToAlert = (a) => {
    openAlert(a.id)
    engine.current?.flyTo(a, { offset: besideSheet() })
  }
  const validate = async () => {
    setSaving(true)
    try {
      onToast({ text: (await (alert.medical ? emergencyTake(alert.emergencyId) : policeValidate(alert.id))).message, icon: 'check' })
      setAlertId(null)
    } catch (e) {
      onToast({ text: e.message, icon: 'warning' })
    } finally {
      setSaving(false)
    }
  }

  // Pose un repère ou la destination sous le viseur, ou l'enlève s'il y est déjà
  const mark = (isGoal, at) => {
    const spot = at || aimed?.item || engine.current.center()
    const there = marks.find((m) => Boolean(m.goal) === isGoal && Math.hypot(m.x - spot.x, m.y - spot.y) < 0.6)
    if (!there && !isGoal && marks.filter((m) => !m.goal).length >= MOST_MARKS) {
      onToast({ text: `${MOST_MARKS} repères au plus : enlèves-en un d’abord.`, icon: 'pin' })
      return
    }
    playMap(there ? 'off' : 'mark')
    if (there) setMarks(marks.filter((m) => m !== there))
    else setMarks([...marks.filter((m) => !isGoal || !m.goal), { id: `m${Date.now()}`, x: spot.x, y: spot.y, goal: isGoal }])
  }

  const close = () => {
    if (!selected && !legend && !alertId && !zonesOpen) return
    playMap('close')
    setSelected(null)
    setAlertId(null)
    setLegend(false)
    setZonesOpen(false)
    setDraft(null)
  }

  const run = {
    recenter: () => engine.current?.showAll(),
    view: () => {
      playMap(flat ? 'on' : 'off')
      engine.current?.setFlat(!flat)
      setFlat(!flat)
    },
    mark: () => mark(false),
    goal: () => mark(true),
    share: () => startPlacing({ share: true, category: 'landmark' }),
    legend: () => {
      playMap(legend ? 'close' : 'open')
      setLegend(!legend)
    },
    info: () => {
      if (!aimed || aimed.type === 'mark') return
      playMap('open')
      show(aimed.type, aimed.item)
    },
    back: close,
  }
  // En plaçant un lieu, seuls les déplacements servent
  const command = useRef(null)
  useEffect(() => {
    command.current = (name) => ready && !busy && !form && !confirm && run[name]?.()
  })
  useEffect(() => createControls({ steer: (move) => engine.current?.steer(move), rest: () => engine.current?.rest(), command: (name) => command.current?.(name) }), [])

  const show = useCallback((type, item) => {
    setAlertId(null)
    setZonesOpen(false)
    setSelected({ type, id: item.id })
    engine.current?.flyTo(item, { offset: besideSheet() })
  }, [])

  const startPlacing = useCallback((next) => {
    setAlertId(null)
    setZonesOpen(false)
    setSelected(null)
    setSearching(false)
    setPlacing(next)
    if (next.point) engine.current?.flyTo(next.point, { zoom: 7.3 })
  }, [])

  const arrived = useRef(false)
  // Arrivée depuis un contact : un point précis, entouré
  useEffect(() => {
    if (!ready || !target?.spot || arrived.current) return
    arrived.current = true
    engine.current?.markSpot(target.spot)
    engine.current?.flyTo(target.spot)
  }, [ready, target])

  // Arrivée depuis une alerte du VDPD
  useEffect(() => {
    const wanted = target?.alertId && alerts?.find((a) => a.id === target.alertId)
    if (!ready || !wanted || arrived.current) return
    arrived.current = true
    setAlertId(wanted.id)
    engine.current?.flyTo(wanted, { offset: besideSheet() })
  }, [ready, target, alerts])

  // Arrivée depuis Métiers : l'entreprise demandée
  useEffect(() => {
    if (!ready || !data || !target?.companyId || arrived.current) return
    arrived.current = true
    const point = data.points.find((p) => p.companyId === target.companyId)
    if (point) show('point', point)
    else if (data.mine?.link === `company:${target.companyId}`) startPlacing(data.mine)
    else onToast({ text: 'Cette entreprise n’est pas encore sur la carte.', icon: 'map' })
  }, [ready, data, target, show, startPlacing, onToast])

  /* ---------- Recherche ---------- */

  const deferred = useDeferredValue(query)
  const results = useMemo(() => searchMap(deferred, files, data), [deferred, files, data])

  const pick = (result) => {
    setSearching(false)
    if (result.type === 'cat') {
      setSelected(null)
      setShown(new Set([result.cat]))
      engine.current?.showAll()
      return
    }
    if (result.type === 'name') {
      setSelected(null)
      engine.current?.flyTo(result.item, { zoom: NAME_ZOOM[result.item.rank], closer: false })
      return
    }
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
    if (placing.share) {
      setPlacing(null)
      return shareSpot({ ...spot, name: spotName(spot, files, data) })
    }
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
    <section className={`pn-map ${night ? 'is-night' : ''} ${placing && !placing.share ? 'is-placing' : ''} ${point || place || alert || (zonesOpen && (!drawing || draft.step === 'edit')) ? 'has-sheet' : ''} ${drawing ? 'is-drawing' : ''}`} aria-label="Carte de Leonida">
      <div ref={box} className="pn-map-canvas" />

      {!ready && !error && <p className="pn-map-wait">Ouverture de la carte…</p>}
      {error && (
        <p className="pn-map-wait is-error" role="alert">
          {error}
        </p>
      )}

      {!busy && (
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
        </div>
      )}

      {ready && !busy && (
        <MapRail
          zones={territories && { on: colored, flip: flipZones }}
          shown={shown}
          open={legend}
          onOpen={run.legend}
          onChange={(next, on) => {
            playMap(on ? 'on' : 'off')
            setShown(next)
          }}
        />
      )}
      {ready && !busy && <MapReticle aimed={aimed} distance={distance} hideCard={Boolean(point || place || alert)} />}
      {ready && zone && !placing && (
        <p key={zone.name} className="pn-hud-zone">
          {zone.name}
        </p>
      )}

      <div className="pn-hud-right">
        <div className="pn-map-tools">
          <button type="button" onClick={() => engine.current?.zoomBy(-1)} aria-label="Dézoomer" title="Dézoomer">
            <Icon name="minus" size={18} />
          </button>
          <button type="button" onClick={() => engine.current?.zoomBy(1)} aria-label="Zoomer" title="Zoomer">
            <Icon name="plus" size={18} />
          </button>
          <button
            type="button"
            onClick={() => {
              setMapMuted(!muted)
              setMuted(!muted)
              playMap('on')
            }}
            aria-label={muted ? 'Remettre les sons de la carte' : 'Couper les sons de la carte'}
            title={muted ? 'Remettre les sons' : 'Couper les sons'}
          >
            <Icon name={muted ? 'mute' : 'sound'} size={18} />
          </button>
        </div>
        {ready && !busy && (
          <MapActions
            actions={[
              { id: 'recenter', label: 'Recentrer', hint: 'R', icon: 'globe', run: run.recenter },
              { id: 'view', label: flat ? 'Vue 3D' : 'Vue 2D', hint: 'V', icon: flat ? 'building' : 'map', run: run.view },
              { id: 'mark', label: aimed?.type === 'mark' && !aimed.item.goal ? 'Enlever le repère' : 'Ajouter un repère', hint: 'F', icon: 'pin', run: run.mark },
              { id: 'goal', label: aimed?.item.goal ? 'Enlever la destination' : 'Définir une destination', hint: 'Entrée', icon: 'target', run: run.goal },
              { id: 'share', label: 'Envoyer un point GPS', hint: 'G', icon: 'chat', run: run.share },
            ]}
          />
        )}
      </div>

      {ready && waiting.length > 0 && !busy && !zonesOpen && !alert && !point && !place && (
        <button type="button" className={`pn-map-waiting ${waiting[0].medical ? 'is-medical' : ''}`} onClick={() => goToAlert(waiting[0])}>
          <i aria-hidden="true" />
          {waiting[0].medical ? `${waiting.length} urgence${waiting.length > 1 ? 's' : ''}` : waiting.length > 1 ? `${waiting.length} alertes à valider` : '1 alerte à valider'}
        </button>
      )}

      {ready && over && !busy && !zonesOpen && !alert && !point && !place && <OverTerritory zone={over} onEdit={data?.staff ? () => {
        setZonesOpen(true)
        setDraft(draftOf(over))
      } : null} />}

      {zonesOpen && data?.territories && (
        <Territories
          engine={engine.current}
          data={data}
          draft={draft}
          setDraft={setDraft}
          onDone={done}
          onClose={close}
        />
      )}

      {alert && !placing && (
        <aside className={`pn-map-sheet pn-map-dispatch ${alert.medical ? 'is-medical' : ''}`} aria-label={alert.title}>
          <button type="button" className="pn-map-close" onClick={close} aria-label="Fermer la fiche">
            <Icon name="close" size={17} />
          </button>
          <div className="pn-map-info">
            <header>
              <Icon name={alert.medical ? 'medical' : 'shield'} size={34} />
              <div>
                <h2>{alert.title}</h2>
                <p>{alert.place}</p>
              </div>
            </header>
            <p className="pn-map-text">
              {alert.count > 1 ? `${alert.count} signalements ici, le dernier à ${hour(alert.lastAt)}.` : `Signalé à ${hour(alert.at)}.`} {alert.detail}
            </p>
            {alert.medical && <p className="pn-map-text">Si tu t’en occupes, l’alerte disparaît de la carte de toute l’équipe. Le lieu reste dans l’onglet Urgences.</p>}
            {alert.done && <p className="pn-map-text">Pris en charge par {alert.doneBy}.</p>}
            <div className="pn-map-buttons">
              {!alert.done && (
                <button type="button" className="pn-button" disabled={saving} onClick={validate}>
                  <Icon name="check" size={17} /> {saving ? 'Un instant…' : 'Je m’en occupe'}
                </button>
              )}
              <button type="button" className="pn-ghost-button" onClick={() => mark(true, alert)}>
                <Icon name="target" size={17} /> {marks.some((m) => m.goal && m.x === alert.x && m.y === alert.y) ? 'Enlever la destination' : 'Destination'}
              </button>
            </div>
          </div>
        </aside>
      )}

      {data && !placing && !zonesOpen && !point && !place && !alert && (mine || data.staff) && (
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
          {data.staff && data.territories && (
            <button type="button" className="pn-ghost-button" disabled={!ready} onClick={() => {
              playMap('open')
              if (!colored) flipZones()
              setLegend(false)
              setZonesOpen(true)
            }}>
              <Icon name="zone" size={17} /> Territoires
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
              <b>{placing.point ? `Déplacer ${placing.point.name}` : placing.share ? 'Envoyer un point GPS' : placing.name ? `Placer ${placing.name}` : 'Ajouter un lieu'}</b>
              {placing.share
                ? 'Mets la pointe de l’épingle au bon endroit, puis choisis à qui l’envoyer sur ton téléphone.'
                : 'Déplace la carte pour mettre la pointe de l’épingle sur le bâtiment. Zoome pour être précis.'}
            </p>
            <div>
              <button type="button" className="pn-ghost-button" onClick={() => setPlacing(null)} disabled={saving}>
                Annuler
              </button>
              <button type="button" className="pn-button" onClick={validateSpot} disabled={saving}>
                {saving ? 'Un instant…' : placing.share ? 'Choisir à qui' : 'Valider cet endroit'}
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
          onClose={close}
          goal={marks.some((m) => m.goal && m.x === (point || place).x && m.y === (point || place).y)}
          onGoal={() => mark(true, point || place)}
          onShare={({ x, y, name }) => shareSpot({ x, y, name })}
          onEdit={() => setForm({ point })}
          onMove={() => startPlacing({ point })}
          onDelete={() => setConfirm({ kind: 'delete', item: point })}
          onHide={() => setConfirm({ kind: 'hide', item: place })}
        />
      )}

      <p className="pn-map-credit">
        <a href="https://leonidapedia.wiki/map/" target="_blank" rel="noreferrer">
          Plan : LeonidaPedia, d’après le jeu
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

// Le territoire visé. Le staff touche son nom pour le modifier
function OverTerritory({ zone, onEdit }) {
  const Tag = onEdit ? 'button' : 'p'
  return (
    <Tag key={zone.id} className="pn-hud-territory" style={{ '--zone': zone.color, margin: 0 }} {...(onEdit && { type: 'button', onClick: onEdit, title: 'Modifier ce territoire' })}>
      <i />
      <span>
        {zone.name}
        {zone.group && <small> {zone.group}</small>}
      </span>
    </Tag>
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
