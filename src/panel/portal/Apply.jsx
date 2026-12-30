import { useEffect, useRef, useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import Answers from './Answers'
import Artwork from './Artwork'
import { sendApplication, withdrawApplication } from './portalApi'

/* =========================================
   CANDIDATURE ET DOSSIERS (entreprise, groupe)
   - ProjectPage : le déroulé, puis l'état de ma demande ou le formulaire
   - ApplicationForm : une étape à la fois, brouillon gardé sur l'appareil
   Le bot revérifie toutes les réponses (AfterBot src/applications/forms.js).
   ========================================= */

const day = (time) => new Date(time).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const isLink = (value) => /^https?:\/\/\S+$/.test(String(value || '').trim())

function checkField(f, raw) {
  if (f.type === 'agree') return raw === true ? '' : 'Coche la case pour envoyer ton dossier.'
  const value = String(raw ?? '').trim()
  if (!value) return f.optional ? '' : 'Réponse obligatoire.'
  if (f.type === 'number') {
    if (!/^\d+$/.test(value)) return 'Écris un nombre entier.'
    if (Number(value) < f.min) return f.tooLow || `${f.min} au minimum.`
    return Number(value) > f.max ? `${f.max} au maximum.` : ''
  }
  if (f.type === 'background' && isLink(value)) return /^https:\/\/(docs|drive)\.google\.com\//.test(value) ? '' : 'Le lien doit être un document Google Docs.'
  return f.min && value.length < f.min ? `Développe un peu : ${f.min} caractères au minimum (${value.length} pour l’instant).` : ''
}

function readDraft(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || null
  } catch {
    return null
  }
}
function saveDraft(key, answers) {
  try {
    if (answers) localStorage.setItem(key, JSON.stringify(answers))
    else localStorage.removeItem(key)
  } catch {
    /* stockage plein ou bloqué : le brouillon ne survit pas au rechargement */
  }
}

function Field({ f, value, error, onChange }) {
  const [linkMode, setLinkMode] = useState(isLink(value))
  const id = `pn-field-${f.id}`
  const described = error ? `${id}-error` : f.help ? `${id}-help` : undefined
  const common = { id, 'aria-invalid': Boolean(error), 'aria-describedby': described }
  const message = error && (
    <span className="pn-field-error" id={`${id}-error`}>
      {error}
    </span>
  )

  if (f.type === 'agree') {
    return (
      <div className="pn-field is-wide">
        <label className="pn-agree">
          <input {...common} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          <span>{f.label}</span>
        </label>
        {message}
      </div>
    )
  }

  const label = (
    <>
      {f.label}
      {f.optional && <small> (facultatif)</small>}
    </>
  )
  const help = f.help && (
    <span className="pn-field-help" id={`${id}-help`}>
      {f.help}
    </span>
  )

  if (f.type === 'choice') {
    return (
      <fieldset className={`pn-field is-wide ${error ? 'has-error' : ''}`} id={id} tabIndex={-1}>
        <legend>{label}</legend>
        {help}
        <div className="pn-choices">
          {f.choices.map((c) => (
            <button key={c} type="button" className={`pn-choice ${value === c ? 'is-active' : ''}`} aria-pressed={value === c} onClick={() => onChange(c)}>
              {c}
            </button>
          ))}
        </div>
        {message}
      </fieldset>
    )
  }

  const text = value ?? ''
  const long = f.type === 'long' || (f.type === 'background' && !linkMode)
  return (
    <div className={`pn-field ${f.type === 'number' ? 'is-small' : ''} ${f.type === 'long' || f.type === 'background' ? 'is-wide' : ''} ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {help}
      {f.type === 'background' && (
        <div className="pn-choices">
          <button type="button" className={`pn-choice ${linkMode ? '' : 'is-active'}`} aria-pressed={!linkMode} onClick={() => setLinkMode(false)}>
            L’écrire ici
          </button>
          <button type="button" className={`pn-choice ${linkMode ? 'is-active' : ''}`} aria-pressed={linkMode} onClick={() => setLinkMode(true)}>
            Mettre un lien Google Docs
          </button>
        </div>
      )}
      {long ? (
        <textarea {...common} className="pn-input" rows={f.type === 'background' ? 12 : 4} maxLength={f.max} value={text} placeholder={f.example} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          {...common}
          className="pn-input"
          type={linkMode ? 'url' : 'text'}
          inputMode={f.type === 'number' ? 'numeric' : undefined}
          maxLength={f.type === 'number' ? 3 : linkMode ? 500 : f.max}
          value={text}
          placeholder={linkMode ? 'https://docs.google.com/document/…' : f.example}
          onChange={(e) => onChange(f.type === 'number' ? e.target.value.replace(/\D/g, '') : e.target.value)}
        />
      )}
      {long && text.length > f.max * 0.8 && (
        <span className="pn-field-help">
          {text.length.toLocaleString('fr-FR')} sur {f.max.toLocaleString('fr-FR')} caractères
        </span>
      )}
      {message}
    </div>
  )
}

function ApplicationForm({ form, userId, start, onSent }) {
  const key = `pn-portal-${userId}-${form.id}`
  const [answers, setAnswers] = useState(() => readDraft(key) || start || {})
  const [at, setAt] = useState(0)
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const top = useRef(null)
  const step = form.steps[at]
  const last = at === form.steps.length - 1

  useEffect(() => {
    if (Object.keys(answers).length) saveDraft(key, answers)
  }, [answers, key])

  const change = (id, value) => {
    setAnswers((a) => ({ ...a, [id]: value }))
    setErrors(({ [id]: _gone, ...rest }) => rest)
  }
  const errorsOf = (s) => Object.fromEntries(s.fields.map((f) => [f.id, checkField(f, answers[f.id])]).filter(([, e]) => e))
  // Première réponse à corriger : on y va
  const show = (found) => {
    const index = form.steps.findIndex((s) => s.fields.some((f) => found[f.id]))
    if (index < 0) return
    setErrors(found)
    setAt(index)
    const first = form.steps[index].fields.find((f) => found[f.id])
    setTimeout(() => document.getElementById(`pn-field-${first.id}`)?.focus(), 60)
  }
  const move = (index) => {
    setProblem('')
    setAt(index)
    top.current?.scrollIntoView({ block: 'start' })
  }

  const submit = async (event) => {
    event.preventDefault()
    const found = last ? Object.assign({}, ...form.steps.map(errorsOf)) : errorsOf(step)
    if (Object.keys(found).length) return show(found)
    if (!last) return move(at + 1)
    setBusy(true)
    setProblem('')
    try {
      const me = await sendApplication(form.id, answers)
      saveDraft(key, null)
      onSent(me)
    } catch (e) {
      if (e.fields) show(e.fields)
      setProblem(e.message)
      setBusy(false)
    }
  }

  return (
    <form className="pn-form pn-glass-card" onSubmit={submit} noValidate ref={top}>
      <ol className="pn-form-steps">
        {form.steps.map((s, i) => (
          <li key={s.id} className={i === at ? 'is-active' : i < at ? 'is-done' : ''} aria-current={i === at ? 'step' : undefined}>
            <button type="button" onClick={() => move(i)} disabled={i > at}>
              {i < at && <Icon name="check" size={15} />}
              {s.title}
            </button>
          </li>
        ))}
      </ol>
      <div className="pn-form-fields" key={step.id}>
        {step.fields.map((f) => (
          <Field key={f.id} f={f} value={answers[f.id]} error={errors[f.id]} onChange={(v) => change(f.id, v)} />
        ))}
      </div>
      {problem && (
        <p className="pn-dialog-error" role="alert">
          {problem}
        </p>
      )}
      <footer className="pn-form-foot">
        {at > 0 && (
          <button type="button" className="pn-ghost-button" onClick={() => move(at - 1)} disabled={busy}>
            Retour
          </button>
        )}
        <button type="submit" className="pn-button" disabled={busy}>
          {busy ? 'Envoi…' : last ? (form.id === 'candidature' ? 'Envoyer ma candidature' : 'Envoyer mon dossier') : 'Continuer'}
        </button>
      </footer>
    </form>
  )
}

/* ---------- État de ma demande ---------- */

const ACCEPTED = {
  candidature: 'Rejoins le vocal d’attente entretien sur Discord : un membre du staff vient te chercher.',
  entreprise: 'Demande ta licence en jeu si un gouvernement est en place, puis le staff crée l’entreprise.',
  groupe: 'Le staff te contacte sur Discord pour mettre ton groupe en place.',
}
const statusText = (a) => {
  if (a.status === 'pending') return `Envoyée le ${day(a.createdAt)}. Tu recevras la réponse ici et en message privé Discord.`
  if (a.status === 'refused') return 'Lis le commentaire, corrige tes réponses et renvoie ta demande quand tu veux.'
  if (a.interviewedAt) return 'Ton entretien a commencé. Le staff te donne la suite de vive voix.'
  return ACCEPTED[a.kind]
}
const STATUS_TITLE = {
  candidature: { pending: 'Candidature en cours de lecture', accepted: 'Candidature acceptée', refused: 'Candidature refusée' },
  other: { pending: 'Dossier en cours de lecture', accepted: 'Dossier accepté', refused: 'Dossier refusé' },
}

export function StatusCard({ application: a, children }) {
  return (
    <section className={`pn-status pn-glass-card is-${a.status}`}>
      <Icon name={a.status === 'accepted' ? 'check' : a.status === 'refused' ? 'close' : 'hourglass'} size={26} />
      <div>
        <h2>{(STATUS_TITLE[a.kind] || STATUS_TITLE.other)[a.status]}</h2>
        <p>{statusText(a)}</p>
        {a.comment && (
          <blockquote>
            <small>Commentaire du staff</small>
            {a.comment}
          </blockquote>
        )}
        {children}
      </div>
    </section>
  )
}

export function ProjectPage({ kind, data, onData, onRules }) {
  const form = data?.forms.find((f) => f.id === kind)
  const mine = data?.applications.find((a) => a.kind === kind)
  const [again, setAgain] = useState(false)
  const [reading, setReading] = useState(false)
  const [leaving, setLeaving] = useState(false)
  if (!form) return null
  const locked = form.whitelistOnly && !data.whitelisted
  const shown = mine && mine.status !== 'withdrawn' ? mine : null
  const writing = !locked && (!shown || again)

  return (
    <>
      <header className="pn-hero is-short">
        <Artwork name={kind === 'groupe' ? 'groupes' : kind} />
        <div className="pn-hero-text">
          <h1>{form.title}</h1>
          <p>{form.intro}</p>
        </div>
      </header>

      {shown && !again && (
        <StatusCard application={shown}>
          <div className="pn-status-actions">
            <button type="button" className="pn-ghost-button" aria-expanded={reading} onClick={() => setReading(!reading)}>
              {reading ? 'Masquer mes réponses' : 'Relire mes réponses'}
            </button>
            {shown.status === 'pending' && (
              <button type="button" className="pn-ghost-button" onClick={() => setLeaving(true)}>
                Retirer pour corriger
              </button>
            )}
            {(shown.status === 'refused' || (shown.status === 'accepted' && kind !== 'candidature')) && (
              <button type="button" className="pn-button" onClick={() => setAgain(true)}>
                {shown.status === 'refused' ? 'Corriger et renvoyer' : 'Déposer un autre dossier'}
              </button>
            )}
          </div>
          {reading && <Answers form={form} answers={shown.answers} />}
        </StatusCard>
      )}

      {(!shown || kind !== 'candidature') && (
        <ol className="pn-flow">
          {form.flow.map((s) => (
            <li key={s.title}>
              <strong>{s.title}</strong>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      )}

      {form.places && (
        <section className="pn-places">
          {form.places.map((p) => (
            <div key={p.name} className="pn-glass-card">
              <h3>{p.name}</h3>
              <p>{p.text}</p>
              <small>
                {p.count} {p.count > 1 ? 'places' : 'place'} sur le serveur
              </small>
            </div>
          ))}
        </section>
      )}

      {form.rules && (
        <button type="button" className="pn-ghost-button pn-portal-rules" onClick={() => onRules(form.rules)}>
          <Icon name="book" size={18} /> Lire les règles complètes
        </button>
      )}

      {locked && (
        <p className="pn-empty">
          <Icon name="lock" size={18} />
          <span>Tu pourras déposer ce dossier une fois whitelisté, avec ton personnage en ville.</span>
        </p>
      )}
      {writing && (
        <ApplicationForm
          form={form}
          userId={data.user.id}
          start={mine && mine.status !== 'accepted' ? mine.answers : null}
          onSent={(me) => {
            setAgain(false)
            onData(me)
            window.scrollTo({ top: 0 })
          }}
        />
      )}

      {leaving && (
        <ConfirmDialog
          title="Retirer ta demande ?"
          confirmLabel="Retirer"
          onClose={() => setLeaving(false)}
          onConfirm={async () => {
            onData(await withdrawApplication(shown.id))
            setLeaving(false)
          }}
        >
          <p>Le staff ne la verra plus. Tes réponses restent dans le formulaire : corrige-les, puis renvoie-la.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
