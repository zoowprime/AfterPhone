import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_MEMOJI, PRESETS, SLIDERS, normalizeMemoji, randomMemoji } from './catalog'
import { memojiSupported, photoOf } from './engine/scene'
import { TABS, thumbConfig } from './memojiTabs'
import { usePreview, useThumb } from './useMemojiRender'
import './MemojiEditor.css'

/* =========================================
   ÉDITEUR DE MEMOJI (panel et téléphone)
   - initial : réglages enregistrés (null = premier Memoji)
   - onSave({ config, image }) : enregistre (promesse)
   - onBack : bouton retour (facultatif), onDelete : retirer son Memoji
   ========================================= */

/* ---------- Vignettes ---------- */

const Thumb = memo(function Thumb({ config, frame, label, selected, multi, onClick }) {
  const { ref, src } = useThumb(config, frame)
  return (
    <button ref={ref} type="button" className={`mj-thumb ${selected ? 'is-selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      <span className="mj-thumb-pic">
        {src ? <img src={src} alt="" draggable="false" /> : <i className="mj-thumb-wait" />}
        {multi && selected && <b className="mj-thumb-check" aria-hidden="true">✓</b>}
      </span>
      <span className="mj-thumb-label">{label}</span>
    </button>
  )
})

function Grid({ section, config, set }) {
  const { key, options, multi, frame } = section
  const note = section.note?.(config)
  const toggle = (id) => {
    if (!multi) return set({ [key]: id })
    return set({ [key]: config[key].includes(id) ? config[key].filter((x) => x !== id) : [...config[key], id] })
  }
  return (
    <>
      {note && <p className="mj-note">{note}</p>}
      <div className="mj-grid">
        {Object.entries(options).map(([id, { label }]) => (
          <Thumb
            key={id}
            config={thumbConfig(config, section, id)}
            frame={frame}
            label={label}
            multi={multi}
            selected={multi ? config[key].includes(id) : config[key] === id}
            onClick={() => toggle(id)}
          />
        ))}
      </div>
    </>
  )
}

/* ---------- Couleurs ---------- */

function Colors({ section, config, set }) {
  const { key, palette, optional, title } = section
  const value = config[key]
  const custom = value && !palette.includes(value)
  return (
    <div className="mj-colors">
      {optional && (
        <button type="button" className={`mj-none ${value ? '' : 'is-selected'}`} aria-pressed={!value} onClick={() => set({ [key]: null })}>
          {optional}
        </button>
      )}
      {palette.map((c) => (
        <button
          key={c}
          type="button"
          className={`mj-swatch ${value === c ? 'is-selected' : ''}`}
          style={{ '--c': c }}
          aria-label={`${title} ${c}`}
          aria-pressed={value === c}
          onClick={() => set({ [key]: c })}
        />
      ))}
      {/* N'importe quelle couleur */}
      <label className={`mj-swatch mj-swatch-any ${custom ? 'is-selected' : ''}`} style={custom ? { '--c': value } : undefined} title="Ta couleur">
        <input type="color" value={value || palette[0]} aria-label={`${title} : ta couleur`} onChange={(e) => set({ [key]: e.target.value }, key)} />
      </label>
    </div>
  )
}

/* ---------- Curseurs ---------- */

function Slider({ label, value, min = -1, max = 1, step = 0.05, onChange, onHold }) {
  return (
    <label className="mj-slider">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` }}
        onPointerDown={() => onHold(true)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

const POSE = [
  ['yaw', 'Tourner la tête', -50, 50, 1],
  ['pitch', 'Lever ou baisser', -25, 25, 1],
  ['roll', 'Pencher', -25, 25, 1],
  ['zoom', 'Zoom', -1, 1, 0.05],
]

/* ---------- Une section d'onglet ---------- */

function Section({ section, config, set, setHold, onPreset }) {
  if (section.when && !section.when(config)) return null
  const { type, key, title } = section
  return (
    <section className="mj-section">
      {title && type !== 'range' && type !== 'toggle' && <h3>{title}</h3>}
      {type === 'presets' && (
        <>
          <p className="mj-note">Pars d’une tête toute faite ou appuie sur « Au hasard », puis change tout ce que tu veux.</p>
          <div className="mj-grid mj-grid-big">
            {PRESETS.map((p) => (
              <Thumb key={p.label} config={p.config} frame="full" label={p.label} onClick={() => onPreset(p.config)} />
            ))}
          </div>
        </>
      )}
      {type === 'grid' && <Grid section={section} config={config} set={set} />}
      {type === 'color' && <Colors section={section} config={config} set={set} />}
      {type === 'sliders' && section.keys.map((k) => (
        <Slider
          key={k}
          label={SLIDERS[k]}
          value={config.shape[k]}
          onHold={setHold}
          onChange={(v) => set({ shape: { ...config.shape, [k]: v } }, k)}
        />
      ))}
      {type === 'range' && (
        <Slider label={title} min={0} value={config[key]} onHold={setHold} onChange={(v) => set({ [key]: v }, key)} />
      )}
      {type === 'pose' && POSE.map(([k, label, min, max, step]) => (
        <Slider key={k} label={label} min={min} max={max} step={step} value={config.pose[k]} onHold={setHold} onChange={(v) => set({ pose: { ...config.pose, [k]: v } }, k)} />
      ))}
      {type === 'toggle' && (
        <label className="mj-toggle">
          <span>{title}</span>
          <input type="checkbox" role="switch" checked={config[key]} onChange={(e) => set({ [key]: e.target.checked })} />
        </label>
      )}
      {type === 'choice' && (
        <div className="mj-choice">
          {section.options.map(([value, label]) => (
            <button key={label} type="button" aria-pressed={config[key] === value} className={config[key] === value ? 'is-selected' : ''} onClick={() => set({ [key]: value })}>
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

/* ---------- Éditeur ---------- */

const limit = (v, max) => Math.min(max, Math.max(-max, v))

function MemojiEditor({ initial, onSave, onBack, onDelete, saveLabel = 'Enregistrer', theme = 'dark' }) {
  const supported = useMemo(() => memojiSupported(), [])
  const start = useMemo(() => normalizeMemoji(initial || DEFAULT_MEMOJI), [initial])
  // Historique : annuler et rétablir
  const [{ list, at }, setHistory] = useState({ list: [start], at: 0 })
  const config = list[at]
  const [saved, setSaved] = useState(initial ? start : null)
  const [tabId, setTabId] = useState(initial ? 'hair' : 'start')
  const [hold, setHold] = useState(false)
  const [status, setStatus] = useState(null) // { text, error? }
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(null) // 'leave' | 'delete'
  const panel = useRef(null)
  const merge = useRef({ key: null, at: 0 })

  // mergeKey : un curseur qu'on déplace ne compte que pour une étape
  const set = useCallback((changes, mergeKey = null) => {
    const now = Date.now()
    const same = mergeKey && merge.current.key === mergeKey && now - merge.current.at < 900
    merge.current = { key: mergeKey, at: now }
    setStatus(null)
    setHistory((h) => {
      const next = normalizeMemoji({ ...h.list[h.at], ...changes })
      const kept = h.list.slice(0, same && h.at > 0 ? h.at : h.at + 1).slice(-60)
      return { list: [...kept, next], at: kept.length }
    })
  }, [])
  const move = (step) => {
    merge.current.key = null
    setHistory((h) => ({ ...h, at: Math.min(h.list.length - 1, Math.max(0, h.at + step)) }))
  }

  // Fin du geste sur un curseur, même relâché ailleurs
  useEffect(() => {
    if (!hold) return undefined
    const end = () => setHold(false)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [hold])

  const { canvas, turn, failed } = usePreview(config, hold)

  /* Tourner la tête avec le doigt ou la souris */
  const drag = useRef(null)
  const pull = (e) => {
    const d = drag.current
    const { yaw, pitch } = config.pose
    return [limit(yaw + (e.clientX - d.x) * 0.35, 50) - yaw, limit(pitch + (e.clientY - d.y) * 0.25, 25) - pitch]
  }
  const dragEnd = (e) => {
    if (!drag.current) return
    const [yaw, pitch] = pull(e)
    drag.current = null
    turn(0, 0)
    if (Math.abs(yaw) + Math.abs(pitch) > 1) set({ pose: { ...config.pose, yaw: config.pose.yaw + yaw, pitch: config.pose.pitch + pitch } })
  }

  const openTab = (id) => {
    setTabId(id)
    if (panel.current) panel.current.scrollTop = 0
  }

  const save = async () => {
    setBusy(true)
    setStatus(null)
    try {
      // Laisse le bouton changer avant le calcul de la photo
      await new Promise((resolve) => setTimeout(resolve, 30))
      await onSave({ config, image: photoOf(config) })
      setSaved(config)
      setStatus({ text: 'Memoji enregistré' })
    } catch (error) {
      setStatus({ text: error.message || 'Enregistrement impossible, réessaie.', error: true })
    } finally {
      setBusy(false)
    }
  }
  const remove = async () => {
    setAsk(null)
    setBusy(true)
    try {
      await onDelete()
      setSaved(null)
      setStatus({ text: 'Memoji retiré' })
    } catch (error) {
      setStatus({ text: error.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const dirty = at > 0 && JSON.stringify(config) !== JSON.stringify(saved)
  const tab = TABS.find((t) => t.id === tabId)

  if (!supported) {
    return (
      <div className={`mj-editor is-${theme}`}>
        <div className="mj-unsupported">
          <p>Ton navigateur ne peut pas afficher la 3D. Active l’accélération matérielle ou essaie avec Chrome, Edge, Firefox ou Safari à jour.</p>
          {onBack && <button type="button" className="mj-ghost" onClick={onBack}>Retour</button>}
        </div>
      </div>
    )
  }

  return (
    <div className={`mj-editor is-${theme}`}>
      <div className="mj-layout">
        <div className="mj-stage">
          <div className="mj-preview">
            <canvas
              ref={canvas}
              width="640"
              height="640"
              role="img"
              aria-label="Aperçu de ton Memoji. Glisse pour tourner la tête."
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                drag.current = { x: e.clientX, y: e.clientY }
              }}
              onPointerMove={(e) => drag.current && turn(...pull(e))}
              onPointerUp={dragEnd}
              onPointerCancel={dragEnd}
            />
            {failed && <p className="mj-failed">Aperçu impossible. Recharge la page.</p>}
          </div>
          <div className="mj-tools">
            <button type="button" className="mj-ghost" onClick={() => move(-1)} disabled={!at} aria-label="Annuler" title="Annuler">↶</button>
            <button type="button" className="mj-ghost mj-random" onClick={() => set(randomMemoji())}>Au hasard</button>
            <button type="button" className="mj-ghost" onClick={() => move(1)} disabled={at === list.length - 1} aria-label="Rétablir" title="Rétablir">↷</button>
          </div>
          <div className="mj-actions">
            {onBack && <button type="button" className="mj-ghost" onClick={() => (dirty ? setAsk('leave') : onBack())}>Retour</button>}
            <button type="button" className="mj-save" onClick={save} disabled={busy || failed}>{busy ? 'Un instant…' : saveLabel}</button>
          </div>
          {status && <p className={`mj-status ${status.error ? 'is-error' : ''}`} role="status">{status.text}</p>}
          {onDelete && saved && <button type="button" className="mj-link" onClick={() => setAsk('delete')} disabled={busy}>Retirer mon Memoji</button>}
        </div>

        <div className="mj-side">
          <div className="mj-tabs" role="tablist" aria-label="Parties du Memoji">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={t.id === tabId} className={t.id === tabId ? 'is-active' : ''} onClick={() => openTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="mj-panel" ref={panel} role="tabpanel" aria-label={tab.label}>
            {tab.sections.map((s, i) => (
              <Section key={`${tab.id}-${i}`} section={s} config={config} set={set} setHold={setHold} onPreset={set} />
            ))}
          </div>
        </div>
      </div>

      {ask && (
        <div className="mj-ask" role="alertdialog" aria-label="Confirmation">
          <div>
            <p>{ask === 'leave' ? 'Quitter sans enregistrer tes changements ?' : 'Retirer ton Memoji ? Il ne s’affichera plus nulle part.'}</p>
            <button type="button" className="mj-ghost" onClick={() => setAsk(null)}>{ask === 'leave' ? 'Continuer' : 'Le garder'}</button>
            <button type="button" className="mj-save" onClick={ask === 'leave' ? onBack : remove}>{ask === 'leave' ? 'Quitter' : 'Retirer'}</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default MemojiEditor
