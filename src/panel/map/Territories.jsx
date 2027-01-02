import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../icons'
import { ConfirmDialog } from '../common/Dialog'
import { deleteTerritory, saveTerritory } from '../panelApi'
import { crosses } from './mapDraw'
import './Territories.css'

/* =========================================
   CARTE : LES TERRITOIRES, CÔTÉ STAFF
   La liste des zones, puis le dessin d'une zone en couleur, en trois temps :
     choose : partir d'un quartier ou tracer à la main
     pick / trace : toucher le quartier, ou poser les points
     edit : glisser les points, puis le nom, la couleur et le groupe
   draft = { id, step, name, color, factionId, ring, chosen, past }, gardé par MapPage.jsx.
   Le dessin sur la carte : mapDraw.js. Le serveur n'envoie les zones qu'au staff et aux groupes.
   ========================================= */

const COLORS = ['#ff2f7d', '#ff5b3a', '#ffb21f', '#f4ea3d', '#4fd865', '#1fd0c0', '#37a2ff', '#6a5cff', '#c05cff', '#f2f2f7']
const LEAST = 3

const isPhone = () => window.matchMedia('(max-width: 820px)').matches
const around = () => (isPhone() ? { top: 90, left: 40, right: 40, bottom: window.innerHeight * 0.56 } : { top: 110, left: 110, right: 430, bottom: 90 })

export const draftOf = (zone) => ({ id: zone.id, step: 'edit', name: zone.name, color: zone.color, factionId: zone.factionId, ring: zone.ring, chosen: null, past: [] })

// Le contour change : l'ancien va dans l'historique, pour « Annuler le dernier geste »
const withRing = (draft, ring, chosen = null) => ({ ...draft, ring, chosen, past: [...draft.past, draft.ring].slice(-60) })

// Une zone fermée garde toujours au moins 3 points
const canGoBack = (draft) => draft.past.length > 0 && (draft.step !== 'edit' || draft.past.at(-1).length >= LEAST)
const back = (draft) => (canGoBack(draft) ? { ...draft, ring: draft.past.at(-1), past: draft.past.slice(0, -1), chosen: null } : draft)
const without = (draft) =>
  draft.chosen !== null && draft.ring.length > LEAST ? withRing(draft, draft.ring.filter((_, i) => i !== draft.chosen)) : draft

export default function Territories({ engine, data, draft, setDraft, onDone, onClose }) {
  const [confirm, setConfirm] = useState(null) // 'delete' | 'leave'
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const zones = data.territories
  const { id, step, ring, color, chosen } = draft || {}

  /* ---------- La carte suit le dessin ---------- */

  useEffect(() => {
    engine.setDraft(step && step !== 'choose' ? { id, step, ring, color, chosen } : null, {
      onPick: (zone) => {
        setDraft((now) => ({ ...withRing(now, zone.ring), step: 'edit', name: now.name || zone.name.slice(0, 40) }))
        engine.showRing(zone.ring, around())
      },
      onPoint: (point) => setDraft((now) => withRing(now, [...now.ring, point])),
      onRing: (next, i) => setDraft((now) => withRing(now, next, i)),
      onChoose: (i) => setDraft((now) => ({ ...now, chosen: now.chosen === i ? null : i })),
      onClose: () => setDraft((now) => ({ ...now, step: 'edit' })),
    })
  }, [engine, setDraft, id, step, ring, color, chosen])
  useEffect(() => () => engine.setDraft(null), [engine])

  useEffect(() => {
    if (!step || step === 'choose') return undefined
    const onKey = (event) => {
      if (event.target.closest?.('input, select, textarea') || document.querySelector('[aria-modal="true"]')) return
      if (['Delete', 'Backspace'].includes(event.key)) setDraft(step === 'trace' ? back : without)
      else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') setDraft(back)
      else if (event.key === 'Escape') setDraft((now) => ({ ...now, chosen: null }))
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, setDraft])

  const crossed = useMemo(() => step === 'edit' && crosses(ring), [step, ring])

  /* ---------- Actions ---------- */

  const open = (zone) => {
    setError('')
    setDraft(draftOf(zone))
    engine.showRing(zone.ring, around())
  }
  const start = () => {
    setError('')
    const used = new Set(zones.map((zone) => zone.color))
    setDraft({ id: null, step: 'choose', name: '', color: COLORS.find((c) => !used.has(c)) || COLORS[zones.length % COLORS.length], factionId: null, ring: [], chosen: null, past: [] })
  }
  const old = zones.find((zone) => zone.id === id)
  const changed = draft && (old ? ['name', 'color', 'factionId', 'ring'].some((key) => old[key] !== draft[key] && JSON.stringify(old[key]) !== JSON.stringify(draft[key])) : ring.length > 0)
  const leave = () => (changed ? setConfirm('leave') : setDraft(null))

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      onDone(await saveTerritory(id, { name: draft.name, color, factionId: draft.factionId, ring }))
      setDraft(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  /* ---------- La liste ---------- */

  if (!draft) {
    return (
      <aside className="pn-map-sheet pn-zones" aria-label="Territoires">
        <button type="button" className="pn-map-close" onClick={onClose} aria-label="Fermer les territoires">
          <Icon name="close" size={17} />
        </button>
        <div className="pn-map-info">
          <header>
            <Icon name="zone" size={34} />
            <div>
              <h2>Territoires</h2>
              <p>Visibles par le staff et les groupes illégaux.</p>
            </div>
          </header>
          <button type="button" className="pn-button pn-zones-wide" onClick={start}>
            <Icon name="plus" size={17} /> Nouveau territoire
          </button>
          {zones.length > 0 ? (
            <ul className="pn-zones-list">
              {zones.map((zone) => (
                <li key={zone.id}>
                  <button type="button" onClick={() => open(zone)}>
                    <i style={{ '--zone': zone.color }} />
                    <span>
                      <b>{zone.name}</b>
                      <small>{zone.group || 'Sans groupe'}</small>
                    </span>
                    <em>Modifier</em>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pn-map-text">Aucune zone pour l’instant.</p>
          )}
        </div>
      </aside>
    )
  }

  /* ---------- Choisir comment dessiner ---------- */

  if (step === 'choose') {
    return (
      <aside className="pn-map-sheet pn-zones" aria-label="Nouveau territoire">
        <div className="pn-map-info">
          <header>
            <Icon name="zone" size={34} />
            <div>
              <h2>Nouveau territoire</h2>
              <p>Comment veux-tu le dessiner ?</p>
            </div>
          </header>
          <button type="button" className="pn-zones-way" onClick={() => setDraft({ ...draft, step: 'pick' })}>
            <Icon name="map" size={30} />
            <span>
              <b>Choisir un quartier</b>
              <small>Il se colorie tout seul. Tu retouches son contour après.</small>
            </span>
          </button>
          <button type="button" className="pn-zones-way" onClick={() => setDraft({ ...draft, step: 'trace' })}>
            <Icon name="target" size={30} />
            <span>
              <b>Tracer à la main</b>
              <small>Tu poses des points autour de la zone, rue par rue.</small>
            </span>
          </button>
          <button type="button" className="pn-ghost-button" onClick={() => setDraft(null)}>
            Retour
          </button>
        </div>
      </aside>
    )
  }

  /* ---------- Toucher le quartier, ou poser les points ---------- */

  const dialogs = (
    <>
      {confirm === 'leave' && (
        <ConfirmDialog title="Quitter sans enregistrer ?" confirmLabel="Quitter" onClose={() => setConfirm(null)} onConfirm={async () => {
          setConfirm(null)
          setDraft(null)
        }}>
          <p>Ce que tu viens de dessiner sera perdu.</p>
        </ConfirmDialog>
      )}
      {confirm === 'delete' && (
        <ConfirmDialog title="Supprimer ce territoire ?" tone="danger" confirmLabel="Supprimer" onClose={() => setConfirm(null)} onConfirm={async () => {
          onDone(await deleteTerritory(id))
          setConfirm(null)
          setDraft(null)
        }}>
          <p>{old?.name} disparaîtra de la carte du staff et des groupes.</p>
        </ConfirmDialog>
      )}
    </>
  )

  if (step !== 'edit') {
    const left = LEAST - ring.length
    return (
      <>
        <div className="pn-map-place" role="status">
          <p>
            <b>{step === 'pick' ? 'Touche un quartier' : 'Trace le contour'}</b>
            {step === 'pick'
              ? 'De loin, tu prends un comté ou une ville. Zoome pour prendre un quartier.'
              : left > 0
                ? `Touche la carte pour poser les points, dans l’ordre. Encore ${left} au moins.`
                : 'Continue, ou touche le premier point pour fermer la zone.'}
          </p>
          <div>
            <button type="button" className="pn-ghost-button" onClick={leave}>
              Annuler
            </button>
            {step === 'trace' && (
              <>
                <button type="button" className="pn-ghost-button" disabled={!draft.past.length} onClick={() => setDraft(back)} aria-label="Enlever le dernier point" title="Enlever le dernier point">
                  <Icon name="undo" size={17} />
                </button>
                <button type="button" className="pn-button" disabled={left > 0} onClick={() => setDraft({ ...draft, step: 'edit' })}>
                  Fermer la zone
                </button>
              </>
            )}
          </div>
        </div>
        {dialogs}
      </>
    )
  }

  /* ---------- Retoucher, nommer, colorier ---------- */

  return (
    <>
      <aside className="pn-map-sheet pn-zones" aria-label={old ? `Modifier ${old.name}` : 'Nouveau territoire'}>
        <form className="pn-map-info pn-zones-form" onSubmit={save}>
          <header>
            <i className="pn-zones-dot" style={{ '--zone': color }} />
            <div>
              <h2>{draft.name.trim() || 'Nouveau territoire'}</h2>
              <p>Glisse les points pour suivre les rues. Un petit point en ajoute un.</p>
            </div>
          </header>
          <div className="pn-zones-tools">
            <button type="button" className="pn-ghost-button" disabled={!canGoBack(draft)} onClick={() => setDraft(back)}>
              <Icon name="undo" size={17} /> Annuler le geste
            </button>
            <button type="button" className="pn-ghost-button" disabled={chosen === null || ring.length <= LEAST} onClick={() => setDraft(without)} title="Touche d’abord un point">
              <Icon name="minus" size={17} /> Enlever le point
            </button>
          </div>
          {crossed && (
            <p className="pn-dialog-error" role="alert">
              Le contour se croise. Déplace ou enlève un point pour le démêler.
            </p>
          )}
          <label className="pn-input-wrap">
            <span className="pn-input-label">Nom</span>
            <input className="pn-input" required minLength={2} maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Nom du territoire" />
          </label>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Groupe</span>
            <select className="pn-input" value={draft.factionId ?? ''} onChange={(e) => setDraft({ ...draft, factionId: Number(e.target.value) || null })}>
              <option value="">Sans groupe</option>
              {data.groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
          <div className="pn-input-wrap">
            <span className="pn-input-label">Couleur</span>
            <div className="pn-zones-colors" role="group" aria-label="Couleur">
              {COLORS.map((c, i) => (
                <button key={c} type="button" style={{ '--zone': c }} aria-pressed={c === color} aria-label={`Couleur ${i + 1}`} onClick={() => setDraft({ ...draft, color: c })} />
              ))}
              <label className={COLORS.includes(color) ? '' : 'is-on'} style={COLORS.includes(color) ? undefined : { '--zone': color }} title="Une autre couleur">
                <Icon name="plus" size={15} />
                <input type="color" value={color} aria-label="Une autre couleur" onChange={(e) => setDraft({ ...draft, color: e.target.value })} />
              </label>
            </div>
          </div>
          {error && (
            <p className="pn-dialog-error" role="alert">
              {error}
            </p>
          )}
          <div className="pn-map-buttons pn-zones-save">
            <button type="submit" className="pn-button" disabled={saving || crossed}>
              {saving ? 'Un instant…' : 'Enregistrer'}
            </button>
            <button type="button" className="pn-ghost-button" onClick={leave} disabled={saving}>
              Annuler
            </button>
            {old && (
              <button type="button" className="pn-ghost-button is-danger" onClick={() => setConfirm('delete')} disabled={saving}>
                Supprimer
              </button>
            )}
          </div>
        </form>
      </aside>
      {dialogs}
    </>
  )
}
