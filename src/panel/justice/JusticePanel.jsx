import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../icons'
import { Dialog } from '../common/Dialog'
import { justiceComplain, justiceErase, justicePublic } from '../panelApi'
import CaseFile from './CaseFile'
import Hearing from './Hearing'
import JudgmentDocument from './JudgmentDocument'
import { AskButton, Btn, CaseRow, Field, NumberField, PersonPick, penaltyLine, usd, when } from './pieces'

/* =========================================
   ACTIONS → JUSTICE (tout le monde)
   Audiences à venir et en direct, mes affaires, porter plainte, jugements rendus, mon casier, avocats et cour.
   Tablettes : tablet/CourtApps.jsx, LawyerApps.jsx, PoliceJustice.jsx. Règles : AfterBot src/justice/.
   ========================================= */

const TABS = [
  { id: 'agenda', label: 'Audiences', icon: 'gavel' },
  { id: 'mine', label: 'Mes affaires', icon: 'book' },
  { id: 'complaint', label: 'Porter plainte', icon: 'warning' },
  { id: 'judgments', label: 'Jugements', icon: 'bank' },
  { id: 'record', label: 'Mon casier', icon: 'idcard' },
  { id: 'lawyers', label: 'Avocats', icon: 'users' },
]

export default function JusticePanel({ params, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(params?.tab || 'agenda')
  const [open, setOpen] = useState(null)
  const load = useCallback(() => justicePublic().then((d) => { setData(d); setError('') }).catch((e) => setError(e.message)), [])
  useEffect(() => {
    load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 15_000)
    return () => clearInterval(t)
  }, [load])
  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>

  // Renvoie null si le serveur refuse : le formulaire garde ce qui est écrit
  const send = async (fn) => {
    try {
      const out = await fn()
      if (out.view) setData(out.view)
      if (out.message) onToast(out.message)
      return out
    } catch (e) {
      onToast(e.message)
      return null
    }
  }
  const go = (id) => { setTab(id); setOpen(null) }
  const common = { data, send, go, setOpen }
  return (
    <div className="jc-page">
      <nav className="pn-staff-tabs" aria-label="Sections de la justice">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`pn-staff-tab ${tab === t.id ? 'is-active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} size={18} /> {t.label}
          </button>
        ))}
      </nav>
      {!data.name && <div className="pn-notice"><p>Leonida n’a pas encore de cour de justice. Le staff nommera un juge en chef, puis les plaintes ouvriront.</p></div>}
      {open ? <CaseFile key={open} id={open} send={send} lawyers={data.lawyers} onChange={load} onBack={() => { setOpen(null); load() }} /> : (
        <>
          {tab === 'agenda' && <Agenda {...common} load={load} />}
          {tab === 'mine' && <Mine {...common} />}
          {tab === 'complaint' && <Complaint {...common} />}
          {tab === 'judgments' && <Judgments data={data} />}
          {tab === 'record' && <Criminal {...common} />}
          {tab === 'lawyers' && <Lawyers data={data} />}
        </>
      )}
    </div>
  )
}

function Agenda({ data, setOpen, load }) {
  const [watching, setWatching] = useState(null)
  const live = data.agenda.filter((a) => a.status === 'hearing')
  const next = data.agenda.filter((a) => a.status === 'scheduled')
  const mine = new Set(data.cases.map((c) => c.id))
  const shown = live.find((a) => a.id === watching) || (live.length === 1 ? live[0] : null)
  return (
    <div className="jc">
      {live.length > 1 && !shown && live.map((a) => <CaseRow key={a.id} c={a} onOpen={mine.has(a.id) ? setOpen : setWatching} />)}
      {shown && (mine.has(shown.id)
        ? <CaseRow c={shown} extra="Ton audience est en cours : ouvre-la pour parler." onOpen={setOpen} />
        : <section className="jc-block"><Hearing key={shown.id} id={shown.id} onOver={() => { setWatching(null); load() }} /></section>)}
      <section className="jc-block">
        <h3>Prochaines audiences</h3>
        {!next.length && <p className="jc-note">Aucune audience fixée. Elles s’affichent ici dès que le greffe choisit une date. Tout le monde peut y assister.</p>}
        <ul className="jc-list">
          {next.map((a) => (
            <li key={a.id}>
              <strong>{a.versus}</strong>
              <span>{a.title}</span>
              <small>{when(a.hearingAt)}, {a.place}. {a.kindLabel}{a.appeal ? ', en appel' : ''}, juge {a.judge}</small>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Mine({ data, setOpen, go }) {
  return (
    <div className="jc">
      {!data.cases.length && <section className="jc-block"><h3>Tu n’as aucune affaire</h3><p className="jc-note">Si quelqu’un t’a fait du tort, porte plainte. Si la justice te poursuit, l’affaire s’affiche ici.</p><Btn tone="is-main" onClick={() => go('complaint')}>Porter plainte</Btn></section>}
      {data.cases.map((c) => <CaseRow key={c.id} c={c} onOpen={setOpen} />)}
    </div>
  )
}

const KINDS = [
  { id: 'penal', label: 'Pénal', text: 'Vol, agression, menaces… Le procureur étudie ta plainte et poursuit le coupable : amende, prison.' },
  { id: 'civil', label: 'Civil', text: 'Une dette, un contrat non respecté, des dégâts… Tu demandes de l’argent à quelqu’un. Pas de prison.' },
]
function Complaint({ data, send, go }) {
  const [kind, setKind] = useState('penal')
  const [target, setTarget] = useState(null)
  const [unknown, setUnknown] = useState(false)
  const [title, setTitle] = useState('')
  const [facts, setFacts] = useState('')
  const [claim, setClaim] = useState('')
  const [busy, setBusy] = useState(false)
  const nobody = kind === 'penal' && unknown
  const ready = data.name && (target || nobody) && title.trim().length > 2 && facts.trim().length >= 20
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const out = await send(() => justiceComplain({ kind, targetId: nobody ? '' : target?.id, title, facts, claim: Number(claim) }))
    setBusy(false)
    if (out) go('mine')
  }
  return (
    <form className="jc jc-block" onSubmit={submit}>
      <h3>Porter plainte</h3>
      <div className="jc-choice" role="group" aria-label="Type de plainte">{KINDS.map((k) => <button key={k.id} type="button" aria-pressed={k.id === kind} onClick={() => setKind(k.id)}>{k.label}</button>)}</div>
      <p className="jc-note">{KINDS.find((k) => k.id === kind).text}</p>
      {!nobody && <PersonPick label="Contre qui ?" picked={target} onPick={setTarget} />}
      {kind === 'penal' && !target && <label className="jc-check"><input type="checkbox" checked={unknown} onChange={(e) => setUnknown(e.target.checked)} /> Je ne sais pas qui c’est</label>}
      <Field label="Titre" value={title} maxLength={data.limits.title} placeholder="Exemple : vol de ma voiture" onChange={(e) => setTitle(e.target.value)} />
      <Field label="Ce qui s’est passé" area rows={6} value={facts} maxLength={data.limits.facts} placeholder="Où, quand, comment, et qui l’a vu" onChange={(e) => setFacts(e.target.value)} />
      <NumberField label="Argent que tu demandes" hint={kind === 'penal' ? 'Facultatif, pour réparer le tort' : 'Ce que la personne te doit'} unit="$" value={claim} max={data.limits.claim} onChange={setClaim} />
      <button type="submit" className="jc-btn is-main" disabled={busy || !ready}>Déposer ma plainte</button>
    </form>
  )
}

function Judgments({ data }) {
  const [reading, setReading] = useState(null)
  return (
    <div className="jc">
      <section className="jc-block">
        <h3>Jugements rendus</h3>
        {!data.judgments.length && <p className="jc-note">Le tribunal n’a encore rendu aucun jugement.</p>}
        <ul className="jc-list">
          {data.judgments.map((j) => (
            <li key={j.id}>
              <button type="button" className="jc-open" onClick={() => setReading(j)}>
                <span><strong>{j.versus}</strong><span>{j.title}</span><small>{j.number}, {when(j.at)}, juge {j.judge}. {penaltyLine(j)}</small></span>
                <span className={`jc-state ${j.cancelled ? '' : ['guilty', 'plea', 'granted'].includes(j.verdict) ? 'is-bad' : 'is-good'}`}>{j.cancelled ? 'Annulé' : j.verdictLabel}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {reading && <Dialog title={`Jugement ${reading.number}`} icon="gavel" wide onClose={() => setReading(null)}><JudgmentDocument j={reading} /></Dialog>}
    </div>
  )
}

const PAID = { paid: ', payée', unpaid: ', à payer', cancelled: ', annulée' }
function Criminal({ data, send }) {
  return (
    <section className="jc jc-block">
      <h3>Mon casier judiciaire</h3>
      <p className="jc-note">{data.record.length ? 'Tu peux demander à un juge d’effacer une ligne, une fois ton amende payée et ta peine finie.' : 'Ton casier est vierge.'}</p>
      <ul className="jc-list">
        {data.record.map((r) => (
          <li key={r.id}>
            <strong>{r.title}</strong>
            {r.detail && <span>{r.detail}</span>}
            <small>{r.kindLabel}, par {r.agent}, {when(r.at)}{r.minutes > 0 ? `. Cellule : ${r.minutes} min` : ''}{r.amount > 0 ? `. Amende : ${usd(r.amount)}${PAID[r.paid] || ''}` : ''}</small>
            {r.erasure && <small>Effacement : {r.erasure.statusLabel.toLowerCase()}{r.erasure.answer ? `. ${r.erasure.answer}` : ''}</small>}
            {data.name && (!r.erasure || r.erasure.again) && <AskButton label="Demander l’effacement" tone="is-link" field="Pourquoi l’effacer ?" min={10} max={400} send="Envoyer au juge" onSend={(reason) => send(() => justiceErase(r.id, reason))} />}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Lawyers({ data }) {
  return (
    <div className="jc">
      <section className="jc-block">
        <h3>Avocats du barreau</h3>
        {!data.lawyers.length && <p className="jc-note">Aucun avocat inscrit pour l’instant.</p>}
        <ul className="jc-list">{data.lawyers.map((l) => <li key={l.id} className="is-line"><span><strong>Me {l.name}</strong><small>{l.firm}, {l.number}</small></span>{l.onDuty && <span className="jc-state is-good">En jeu</span>}</li>)}</ul>
        <p className="jc-note">Pour en prendre un : ouvre ton affaire, puis « Avocats ». En garde à vue, le bouton est sur l’écran de ta cellule.</p>
      </section>
      {data.name && (
        <section className="jc-block">
          <h3>{data.name}</h3>
          <ul className="jc-list">{data.team.map((m) => <li key={`${m.name}${m.label}`} className="is-line"><span><strong>{m.name}</strong><small>{m.label}</small></span>{m.onDuty && <span className="jc-state is-good">En jeu</span>}</li>)}</ul>
        </section>
      )}
    </div>
  )
}
