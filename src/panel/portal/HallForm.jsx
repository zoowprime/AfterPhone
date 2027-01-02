import { useRef, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { shrinkPhoto } from '../panelApi'
import { removeLegendPhoto, saveLegend, sendLegendPhoto } from './portalApi'

/* Fiche d'un personnage du Hall of Fame : photo (on la glisse pour la cadrer), nom, fin, description. */

const FILE_MAX = 25 * 1024 * 1024
const KEYS = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }
const keep = (n) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10

export default function HallForm({ legend, ends, limits, onSaved, onClose }) {
  const [id, setId] = useState(legend?.id || null)
  const [form, setForm] = useState({ name: legend?.name || '', role: legend?.role || '', end: legend?.end || ends[0], text: legend?.text || '' })
  const [photo, setPhoto] = useState(legend?.photo || '')
  const [focus, setFocus] = useState(legend?.focus || [50, 20])
  const [newPhoto, setNewPhoto] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef(null)
  const drag = useRef(null)

  const change = (setter) => (value) => {
    setter(value)
    setDirty(true)
    setLeaving(false)
  }
  const set = (key) => (e) => change(setForm)({ ...form, [key]: e.target.value })
  const frame = (value) => !busy && change(setFocus)(value)

  const pick = async (file) => {
    if (!file || busy) return
    setError('')
    if (file.size > FILE_MAX) return setError('Photo trop lourde (25 Mo maximum).')
    setBusy(true)
    try {
      change(setPhoto)(await shrinkPhoto(file, 1600))
      setNewPhoto(true)
      setFocus([50, 20])
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  // La photo suit le doigt : on convertit les pixels en pourcentage de ce qui dépasse du cadre
  const start = (e) => {
    const img = e.currentTarget
    const scale = Math.max(img.clientWidth / img.naturalWidth, img.clientHeight / img.naturalHeight)
    drag.current = { x: e.clientX, y: e.clientY, focus, over: [img.naturalWidth * scale - img.clientWidth, img.naturalHeight * scale - img.clientHeight] }
    img.setPointerCapture(e.pointerId)
  }
  const slide = (e) => {
    const from = drag.current
    if (!from) return
    const along = (i, moved) => (from.over[i] > 1 ? keep(from.focus[i] - (moved / from.over[i]) * 100) : from.focus[i])
    frame([along(0, e.clientX - from.x), along(1, e.clientY - from.y)])
  }
  const stop = () => {
    drag.current = null
  }

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      let hall = await saveLegend(id, { ...form, focus })
      // Si la photo échoue ensuite, « Enregistrer » reprend cette fiche au lieu d'en créer une deuxième
      const saved = hall.id
      setId(saved)
      onSaved(hall)
      if (newPhoto) hall = await sendLegendPhoto(saved, photo)
      else if (!photo && hall.people.find((p) => p.id === saved)?.photo) hall = await removeLegendPhoto(saved)
      onSaved(hall)
      onClose()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  const missing = form.name.trim().length < 2 || form.text.trim().length < 10
  return (
    <Dialog
      title={legend ? 'Modifier la fiche' : 'Ajouter un personnage'}
      icon="star"
      wide
      busy={busy}
      onClose={() => (dirty && !leaving ? setLeaving(true) : onClose())}
      footer={
        leaving ? (
          <>
            <p className="pn-hall-leave">Fermer sans enregistrer ?</p>
            <button type="button" className="pn-ghost-button" onClick={onClose}>
              Fermer
            </button>
            <button type="button" className="pn-button" onClick={() => setLeaving(false)}>
              Continuer la fiche
            </button>
          </>
        ) : (
          <button type="button" className="pn-button" onClick={save} disabled={busy || missing}>
            {busy ? 'Un instant…' : 'Enregistrer'}
          </button>
        )
      }
    >
      <div className="pn-hall-form">
        <div className="pn-hall-photo">
          <div
            className="pn-legend-photo"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              pick(e.dataTransfer.files?.[0])
            }}
          >
            {photo ? (
              <img
                src={photo}
                alt="Cadrage de la photo. Flèches du clavier pour la déplacer."
                tabIndex={0}
                draggable={false}
                style={{ objectPosition: `${focus[0]}% ${focus[1]}%` }}
                onPointerDown={start}
                onPointerMove={slide}
                onPointerUp={stop}
                onPointerCancel={stop}
                onKeyDown={(e) => {
                  const by = KEYS[e.key]
                  if (!by) return
                  e.preventDefault()
                  frame([keep(focus[0] + by[0]), keep(focus[1] + by[1])])
                }}
              />
            ) : (
              <button type="button" className="pn-hall-pick" onClick={() => input.current?.click()}>
                <Icon name="camera" size={40} />
                Choisir une photo
              </button>
            )}
          </div>
          {photo && (
            <>
              <small>Glisse la photo pour la cadrer.</small>
              <div>
                <button type="button" className="pn-ghost-button" onClick={() => input.current?.click()} disabled={busy}>
                  Changer
                </button>
                <button
                  type="button"
                  className="pn-ghost-button"
                  disabled={busy}
                  onClick={() => {
                    change(setPhoto)('')
                    setNewPhoto(false)
                  }}
                >
                  Enlever
                </button>
              </div>
            </>
          )}
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => {
              pick(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>

        <div className="pn-hall-fields" inert={busy}>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Nom du personnage</span>
            <input className="pn-input" value={form.name} maxLength={limits.name} onChange={set('name')} placeholder="Prénom Nom" />
          </label>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Qui était-ce ? (facultatif)</span>
            <input className="pn-input" value={form.role} maxLength={limits.role} onChange={set('role')} placeholder="Patron, policier, chef de groupe…" />
          </label>
          <div className="pn-input-wrap" role="group" aria-label="Fin de son histoire">
            <span className="pn-input-label">Fin de son histoire</span>
            <div className="pn-choices">
              {ends.map((end) => (
                <button key={end} type="button" className={`pn-choice ${form.end === end ? 'is-active' : ''}`} aria-pressed={form.end === end} onClick={() => change(setForm)({ ...form, end })}>
                  {end}
                </button>
              ))}
            </div>
          </div>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Description</span>
            <textarea className="pn-input" rows={9} value={form.text} maxLength={limits.text} onChange={set('text')} placeholder="Ce que ce personnage a changé dans le RP, et comment son histoire s’est terminée." />
            <small>Comme sur Discord : **gras**, *italique*, ### titre, &gt; citation.</small>
          </label>
        </div>
      </div>
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}
