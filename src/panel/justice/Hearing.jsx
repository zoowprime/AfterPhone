import { useEffect, useRef, useState } from 'react'
import { justiceCaseOp, justiceHearing } from '../panelApi'
import { Btn, Field, hour } from './pieces'

/* =========================================
   AUDIENCE EN DIRECT : étapes, procès-verbal, prise de parole
   can : { lead, speak } du dossier. Le public lit seulement. onOver : l'audience vient de finir.
   Le serveur garde la demande ouverte jusqu'au prochain changement (bus du bot).
   ========================================= */

export default function Hearing({ id, can = {}, onOver }) {
  const [h, setH] = useState(null)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef(null)
  const over = useRef(onOver)
  useEffect(() => {
    over.current = onOver
  })
  useEffect(() => {
    const stop = new AbortController()
    const follow = async () => {
      let version = ''
      while (!stop.signal.aborted) {
        try {
          const next = await justiceHearing(id, version, stop.signal)
          if (stop.signal.aborted) return
          if (next.over) return over.current()
          version = next.version
          setH(next)
          setError('')
        } catch (e) {
          if (stop.signal.aborted) return
          if (e.status === 400) return over.current()
          setError(e.message)
          await new Promise((r) => setTimeout(r, 4000))
        }
      }
    }
    follow()
    return () => stop.abort()
  }, [id])
  // Le procès-verbal descend tout seul sur la dernière parole
  const last = h?.minutes.at(-1)?.id
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [last])

  if (!h) return <p className="jc-note">{error || 'L’audience arrive…'}</p>
  const at = h.stages.findIndex((s) => s.id === h.stage)
  const stage = h.stages[at]
  const next = h.stages[at + 1]
  const send = async (op, body) => {
    setBusy(true)
    setError('')
    try {
      await justiceCaseOp(id, op, body)
      if (op === 'say') setText('')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="jc-hearing" aria-label={`Audience ${h.versus}`}>
      <header>
        <span className="jc-state is-live">En direct</span>
        <h3>{h.versus}</h3>
        <p>{h.title}. {h.place}, juge {h.judge}{h.prosecutor ? `, procureur ${h.prosecutor}` : ''}</p>
      </header>
      <ol className="jc-stages">
        {h.stages.map((s, i) => (
          <li key={s.id} className={i === at ? 'is-on' : i < at ? 'is-done' : ''} aria-current={i === at ? 'step' : undefined}>
            {can.lead ? <button type="button" disabled={busy} onClick={() => send('stage', { stage: s.id })}>{s.label}</button> : <span>{s.label}</span>}
          </li>
        ))}
      </ol>
      <p className="jc-stage-text"><strong>{stage.label}.</strong> {stage.text}</p>
      <ol ref={list} className="jc-minutes" aria-live="polite">
        {h.minutes.map((m) => (m.kind === 'event'
          ? <li key={m.id} className="is-event">{m.title}{m.body ? ` : ${m.body}` : ''}</li>
          : <li key={m.id} className={`is-${m.role === 'Juge' || m.role === 'Juge en chef' ? 'judge' : m.role === 'Procureur' ? 'state' : 'side'}`}><small>{m.author}, {m.role.toLowerCase()}, {hour(m.at)}</small><p>{m.body}</p></li>))}
      </ol>
      {can.speak && (
        <form className="jc-say" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send('say', { body: text }) }}>
          <Field label="Ta parole au procès-verbal" area rows={2} maxLength={600} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form.requestSubmit() } }} />
          <button type="submit" className="jc-btn is-main" disabled={busy || !text.trim()}>Parler</button>
        </form>
      )}
      {can.lead && next && <div className="jc-buttons"><Btn disabled={busy} onClick={() => send('stage', { stage: next.id })}>Étape suivante : {next.label.toLowerCase()}</Btn></div>}
      {!can.speak && <p className="jc-note">Tu suis l’audience depuis le public. Tout ce qui se dit s’écrit ici.</p>}
      {error && <p className="jc-error" role="alert">{error}</p>}
    </section>
  )
}
