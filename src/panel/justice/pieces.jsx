import { useEffect, useRef, useState } from 'react'
import { searchPlayers } from '../panelApi'
import './Justice.css'

/* =========================================
   PIÈCES COMMUNES DE LA JUSTICE
   Mêmes écrans sur le panel (sombre) et sur les tablettes (clair) : tout est en .jc-*, les couleurs viennent de Justice.css.
   ========================================= */

export const usd = (n) => `${Number(n || 0).toLocaleString('fr-FR')}\u00a0$`
export const when = (ms) => new Date(ms).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const hour = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
export const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`
// « Amende 500 $, 20 min de prison » d'un jugement ou d'un accord
export const penaltyText = (p) => [p.fine > 0 && `amende de ${usd(p.fine)}`, p.jail > 0 && `${p.jail} min de prison`, p.damages > 0 && `${usd(p.damages)} de dommages et intérêts`, p.extra].filter(Boolean).join(', ')

// La même, en début de phrase
export const penaltyLine = (p) => {
  const t = penaltyText(p) || 'aucune peine'
  return t[0].toUpperCase() + t.slice(1)
}

const TONES = { filed: 'is-wait', scheduled: 'is-blue', hearing: 'is-live', judged: 'is-good' }
export const CaseState = ({ c }) => <span className={`jc-state ${TONES[c.status] || ''}`}>{c.statusLabel || (c.status === 'hearing' ? 'Audience en cours' : 'Audience fixée')}</span>

export const Btn = ({ tone = '', busy, children, ...props }) => <button type="button" className={`jc-btn ${tone}`} disabled={busy} {...props}>{children}</button>

// Une affaire dans une liste
export const CaseRow = ({ c, onOpen, extra }) => (
  <button type="button" className="jc-case" onClick={() => onOpen(c.id)}>
    <span>
      <small>{c.number}{c.appeal ? ', en appel' : ''}{c.role ? `. Tu es : ${c.role.toLowerCase()}` : ''}</small>
      <strong>{c.versus}</strong>
      <span>{c.title}</span>
      {extra && <small>{extra}</small>}
      {c.hearingAt && ['scheduled', 'hearing'].includes(c.status) && <small>{when(c.hearingAt)}, {c.place}, juge {c.judge}</small>}
    </span>
    <CaseState c={c} />
  </button>
)

export function Field({ label, area, rows = 4, ...props }) {
  return <label className="jc-field"><span>{label}</span>{area ? <textarea rows={rows} {...props} /> : <input {...props} />}</label>
}
export function NumberField({ label, hint, unit, value, max, onChange }) {
  return (
    <label className="jc-number">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <span><input inputMode="numeric" value={value} placeholder="0" onChange={(e) => {
        const n = e.target.value.replace(/\D/g, '').slice(0, 7)
        onChange(n && String(Math.min(max, Number(n))))
      }} />{unit}</span>
    </label>
  )
}

// Bouton qui ouvre un petit texte à écrire avant d'envoyer. onSend renvoie true si c'est passé
export function AskButton({ label, tone = '', field = 'Motif', min = 3, max = 200, send, note, onSend }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  if (!open) return <Btn tone={tone} onClick={() => setOpen(true)}>{label}</Btn>
  const go = async () => {
    setBusy(true)
    const done = await onSend(text.trim())
    setBusy(false)
    if (!done) return
    setOpen(false)
    setText('')
  }
  return (
    <div className="jc-ask">
      <Field label={min ? field : `${field} (facultatif)`} area rows={3} maxLength={max} value={text} autoFocus onChange={(e) => setText(e.target.value)} />
      {note && <p className="jc-note">{note}</p>}
      <div className="jc-buttons">
        <Btn tone={tone || 'is-main'} disabled={busy || text.trim().length < min} onClick={go}>{send || label}</Btn>
        <Btn tone="is-link" onClick={() => setOpen(false)}>Annuler</Btn>
      </div>
    </div>
  )
}

// Choisir un joueur par son nom
export function PersonPick({ label, picked, onPick }) {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState(null)
  useEffect(() => {
    if (picked || query.trim().length < 2) return undefined
    let alive = true
    const t = setTimeout(() => searchPlayers(query.trim()).then((d) => alive && setFound(d.players)).catch(() => alive && setFound([])), 300)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [query, picked])
  if (picked) return <p className="jc-picked"><span><small>{label}</small><strong>{picked.rpName || picked.displayName}</strong></span><Btn tone="is-link" onClick={() => onPick(null)}>Changer</Btn></p>
  return (
    <div className="jc-pick">
      <Field label={label} type="search" value={query} placeholder="Tape son nom" onChange={(e) => setQuery(e.target.value)} />
      {query.trim().length > 1 && found && (
        <ul>
          {!found.length && <li className="jc-note">Aucun joueur trouvé.</li>}
          {found.slice(0, 6).map((p) => <li key={p.id}><button type="button" onClick={() => onPick(p)}>{p.rpName || p.displayName}</button></li>)}
        </ul>
      )}
    </div>
  )
}

// Relit les données de la cour, du cabinet ou du VDPD toutes les 8 s
export function useHome(read, run) {
  const [home, setHome] = useState(null)
  const [error, setError] = useState('')
  const alive = useRef(true)
  const keep = (d) => {
    if (!alive.current) return
    setHome({ ...d, offset: d.now - Date.now() })
    setError('')
  }
  const load = () => read().then(keep).catch((e) => alive.current && setError(e.message))
  useEffect(() => {
    alive.current = true
    load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 8000)
    return () => {
      alive.current = false
      clearInterval(t)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (fn) => {
    const out = await run(fn)
    if (out?.home) keep(out.home)
    return Boolean(out)
  }
  return { home, error, act, load }
}
