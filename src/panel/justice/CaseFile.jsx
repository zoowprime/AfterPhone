import { useCallback, useEffect, useState } from 'react'
import { matchLaw } from '../government/laws'
import { justiceCase, justiceCaseOp } from '../panelApi'
import Hearing from './Hearing'
import JudgmentDocument from './JudgmentDocument'
import { AskButton, Btn, CaseState, Field, NumberField, PersonPick, hour, penaltyText, plural, usd, when } from './pieces'

/* =========================================
   UN DOSSIER DE JUSTICE (page Justice du panel et tablettes de la cour, des avocats)
   Le serveur envoie can : les boutons de cette personne dans ce dossier (AfterBot src/justice/cases.js view).
   - send(fn)  lance l'action, affiche le message, renvoie null si elle est refusée
   - court     accueil de la cour { laws, limits } : pour les charges, l'accord et le jugement
   - lawyers   avocats du barreau, pour en choisir un
   ========================================= */

export default function CaseFile({ id, send, court, lawyers = [], onChange, onBack }) {
  const [c, setC] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState('')
  const load = useCallback(() => justiceCase(id).then((d) => { setC(d); setError('') }).catch((e) => setError(e.message)), [id])
  useEffect(() => {
    load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 8000)
    return () => clearInterval(t)
  }, [load])
  const back = <Btn tone="is-link" onClick={onBack}>‹ Retour</Btn>
  if (!c) return <div className="jc">{back}<p className="jc-note">{error || 'Chargement du dossier…'}</p></div>

  const op = async (name, body) => {
    const out = await send(() => justiceCaseOp(c.id, name, body))
    if (!out) return false
    if (out.case) setC(out.case)
    else onBack()
    setForm('')
    onChange?.()
    return true
  }
  const { can } = c
  const penal = c.kind === 'penal'
  const facts = [
    ['Plaignant', c.plaintiff], [penal ? 'Accusé' : 'Attaqué', c.defendant || 'Personne inconnue'], ['Procureur', c.prosecutor], ['Juge', c.judge],
    c.hearingAt && ['Audience', `${when(c.hearingAt)}, ${c.place}`], c.claim > 0 && ['Somme demandée', usd(c.claim)], ['Ton rôle', c.role],
  ].filter((f) => f && f[1])
  const past = c.minutes.length > 0 && c.status !== 'hearing'
  return (
    <article className="jc jc-file">
      {back}
      <header className="jc-head">
        <small>{c.number}, {c.kindLabel.toLowerCase()}{c.again ? ', rejugée en appel' : ''}</small>
        <h2>{c.versus}</h2>
        <p>{c.title}</p>
        <CaseState c={c} />
        {c.closeReason && <p className="jc-note">Motif : {c.closeReason}</p>}
      </header>
      <dl className="jc-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>

      {(can.triage || can.schedule || can.charge || can.offer || can.begin || can.dismiss || can.withdraw) && (
        <div className="jc-buttons">
          {can.triage && <Btn tone="is-main" onClick={() => op('triage', { accept: true })}>Ouvrir le dossier</Btn>}
          {can.triage && <AskButton label="Classer la plainte" send="Classer" onSend={(reason) => op('triage', { accept: false, reason })} />}
          {can.begin && <Btn tone="is-main" onClick={() => op('begin')}>Ouvrir l’audience</Btn>}
          {can.charge && court && <Btn tone={c.charges.length ? '' : 'is-main'} onClick={() => setForm(form === 'charge' ? '' : 'charge')}>{c.charges.length ? 'Changer les charges' : 'Choisir les charges'}</Btn>}
          {can.schedule && court && <Btn onClick={() => setForm(form === 'date' ? '' : 'date')}>{c.hearingAt ? 'Changer la date' : 'Fixer l’audience'}</Btn>}
          {can.offer && court && c.charges.length > 0 && <Btn onClick={() => setForm(form === 'offer' ? '' : 'offer')}>Proposer un accord</Btn>}
          {can.dismiss && <AskButton label="Classer l’affaire" tone="is-red" send="Classer" onSend={(reason) => op('dismiss', { reason })} />}
          {can.withdraw && <Btn tone="is-red" onClick={() => op('withdraw')}>Retirer ma plainte</Btn>}
        </div>
      )}
      {form === 'charge' && <ChargeForm c={c} laws={court.laws} op={op} />}
      {form === 'date' && <DateForm c={c} judges={c.judges} op={op} />}
      {form === 'offer' && <PenaltyForm c={c} limits={court.limits} title="Accord proposé à l’accusé" note="S’il accepte, il plaide coupable et un juge valide. Il n’y a pas d’audience." send="Proposer" onSend={(p) => op('offer', p)} />}

      {c.status === 'hearing' && <Hearing id={c.id} can={can} onOver={load} />}
      {can.lead && (
        <Block title="Rendre le jugement">
          {court ? <Verdict c={c} court={court} op={op} /> : <p className="jc-note">Rends ton jugement depuis la tablette de la cour.</p>}
          <AskButton label="Renvoyer l’audience à plus tard" send="Renvoyer" onSend={(reason) => op('postpone', { reason })} />
        </Block>
      )}

      {c.plea && !c.judgments.some((j) => !j.cancelled) && (
        <Block title="Accord proposé">
          <p>En plaidant coupable : <strong>{penaltyText(c.plea) || 'aucune peine'}</strong>. Proposé par {c.plea.by}.</p>
          <p className="jc-note">{{ offered: 'L’accusé n’a pas encore répondu.', accepted: 'L’accusé accepte. Un juge doit valider.', refused: 'L’accusé a refusé : l’affaire continue.' }[c.plea.status]}</p>
          {can.answerPlea && <div className="jc-buttons"><Btn tone="is-main" onClick={() => op('answerPlea', { accept: true })}>Accepter et plaider coupable</Btn><Btn onClick={() => op('answerPlea', { accept: false })}>Refuser</Btn></div>}
          {can.approvePlea && <div className="jc-buttons"><Btn tone="is-main" onClick={() => op('approvePlea', { accept: true })}>Valider l’accord</Btn><Btn onClick={() => op('approvePlea', { accept: false })}>Refuser l’accord</Btn></div>}
        </Block>
      )}

      {c.judgments.map((j) => <JudgmentDocument key={j.id} j={j} />)}
      {c.appeal && <Appeal a={c.appeal} op={op} />}

      <Block title="Les faits"><p className="jc-text">{c.facts}</p><p className="jc-note">{{ police: 'Transmis par le VDPD', prosecutor: 'Ouvert par le procureur', player: 'Plainte déposée' }[c.source]} par {c.filedBy}, {when(c.createdAt)}</p></Block>
      {penal && c.charges.length > 0 && (
        <Block title="Charges">
          <ul className="jc-list">{c.charges.map((l, i) => <li key={l.id || i}><strong>{l.number} {l.title}</strong><small>{penaltyText(l) ? `Peine prévue : ${penaltyText(l)}` : 'Aucune peine prévue par une loi'}</small></li>)}</ul>
        </Block>
      )}
      <Counsel c={c} lawyers={lawyers} op={op} />
      <Pieces c={c} op={op} />
      {past && (
        <details className="jc-block">
          <summary>Procès-verbal ({plural(c.minutes.filter((m) => m.kind === 'minute').length, 'parole')})</summary>
          <ol className="jc-minutes">
            {c.minutes.map((m) => (m.kind === 'event' ? <li key={m.id} className="is-event">{m.title}{m.body ? ` : ${m.body}` : ''}</li> : <li key={m.id}><small>{m.author}, {m.role.toLowerCase()}, {hour(m.at)}</small><p>{m.body}</p></li>))}
          </ol>
        </details>
      )}
    </article>
  )
}

const Block = ({ title, children }) => <section className="jc-block"><h3>{title}</h3>{children}</section>

/* ---------- Avocats et pièces ---------- */

const SIDES = { defense: 'Défense', plaintiff: 'Plaignant' }
function Counsel({ c, lawyers, op }) {
  const [lawyer, setLawyer] = useState('')
  const mine = c.can.counsel
  const has = c.counsel.find((x) => x.side === mine)
  if (!c.counsel.length && !mine) return null
  return (
    <Block title="Avocats">
      <ul className="jc-list">
        {c.counsel.map((x) => (
          <li key={x.id}>
            <strong>{x.name ? `Me ${x.name}` : 'Commis d’office'}</strong>
            <small>{SIDES[x.side]}{x.firm ? `, ${x.firm}` : ''}{x.office && x.name ? ', commis d’office' : ''}{x.status === 'asked' ? '. N’a pas encore répondu' : ''}</small>
            {(x.side === mine || (c.role.startsWith('Avocat') && SIDES[x.side] === (c.role === 'Avocat de la défense' ? 'Défense' : 'Plaignant'))) && <Btn tone="is-link" onClick={() => op('dropCounsel', { counselId: x.id })}>{x.status === 'asked' ? 'Retirer la demande' : x.side === mine ? 'Changer d’avocat' : 'Me retirer'}</Btn>}
          </li>
        ))}
      </ul>
      {mine && !has && (
        <>
          <p className="jc-note">Un avocat de ton choix te facture ses services. Un avocat commis d’office est payé par la cour.</p>
          <div className="jc-buttons">
            {lawyers.length > 0 && (
              <label className="jc-select"><span className="jc-hide">Avocat</span>
                <select value={lawyer} onChange={(e) => setLawyer(e.target.value)}>
                  <option value="">Choisir un avocat</option>
                  {lawyers.map((l) => <option key={l.id} value={l.id}>Me {l.name}, {l.firm}</option>)}
                </select>
              </label>
            )}
            {lawyer && <Btn tone="is-main" onClick={() => op('counsel', { lawyerId: lawyer })}>Demander</Btn>}
            <Btn onClick={() => op('counsel', { office: true })}>Avocat commis d’office</Btn>
          </div>
        </>
      )}
    </Block>
  )
}

function Pieces({ c, op }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const send = async () => {
    if (!(await op('piece', { title, body }))) return
    setOpen(false)
    setTitle('')
    setBody('')
  }
  if (!c.pieces.length && !c.can.piece) return null
  return (
    <Block title="Pièces du dossier">
      {!c.pieces.length && <p className="jc-note">Aucune pièce. Ajoute un témoignage, une preuve ou un lien vers une image.</p>}
      <ul className="jc-list">{c.pieces.map((p) => <li key={p.id}><strong>{p.title}</strong><p className="jc-text">{p.body}</p><small>{p.author}, {p.role.toLowerCase()}, {when(p.at)}</small></li>)}</ul>
      {c.can.piece && !open && <Btn onClick={() => setOpen(true)}>Ajouter une pièce</Btn>}
      {open && (
        <div className="jc-ask">
          <Field label="Titre" value={title} maxLength={80} placeholder="Exemple : témoignage de Maria" onChange={(e) => setTitle(e.target.value)} />
          <Field label="Contenu" area rows={5} value={body} maxLength={1500} onChange={(e) => setBody(e.target.value)} />
          <p className="jc-note">Lu par la cour, les deux parties et leurs avocats.</p>
          <div className="jc-buttons"><Btn tone="is-main" disabled={title.trim().length < 3 || body.trim().length < 3} onClick={send}>Ajouter</Btn><Btn tone="is-link" onClick={() => setOpen(false)}>Annuler</Btn></div>
        </div>
      )}
    </Block>
  )
}

/* ---------- Procureur et greffe ---------- */

function ChargeForm({ c, laws, op }) {
  const [picked, setPicked] = useState(() => c.charges.map((l) => l.id).filter(Boolean))
  const [other, setOther] = useState(c.charges.find((l) => !l.id)?.title || '')
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState(null)
  const found = laws.filter((l) => matchLaw(l, query))
  const toggle = (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
  return (
    <section className="jc-block">
      <h3>Charges retenues</h3>
      {!c.defendantId && <PersonPick label="Accusé" picked={target} onPick={setTarget} />}
      {laws.length > 6 && <Field label="Chercher une loi" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />}
      <ul className="jc-laws">
        {!found.length && <li className="jc-note">{laws.length ? 'Aucune loi trouvée.' : 'Le gouvernement n’a pas encore de loi avec une peine : décris le fait dessous.'}</li>}
        {found.map((l) => <li key={l.id}><label><input type="checkbox" checked={picked.includes(l.id)} onChange={() => toggle(l.id)} /><span><strong>{l.number} {l.title}</strong><small>{penaltyText(l)}</small></span></label></li>)}
      </ul>
      <Field label="Autre fait, si aucune loi ne le décrit" value={other} maxLength={80} onChange={(e) => setOther(e.target.value)} />
      <Btn tone="is-main" disabled={(!picked.length && !other.trim()) || (!c.defendantId && !target)} onClick={() => op('charge', { lawIds: picked, other, targetId: target?.id || c.defendantId })}>Retenir ces charges</Btn>
    </section>
  )
}

const localInput = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
function DateForm({ c, judges, op }) {
  const [at, setAt] = useState(() => localInput(c.hearingAt || Date.now() + 24 * 3600_000))
  const [judge, setJudge] = useState(c.judgeId || judges[0]?.id || '')
  const [place, setPlace] = useState(c.place || '')
  const penalWaiting = c.kind === 'penal' && !c.charges.length
  return (
    <section className="jc-block">
      <h3>Fixer l’audience</h3>
      {penalWaiting && <p className="jc-note">Le procureur doit d’abord choisir les charges.</p>}
      <div className="jc-row">
        <Field label="Jour et heure" type="datetime-local" value={at} min={localInput(Date.now())} onChange={(e) => setAt(e.target.value)} />
        <label className="jc-field"><span>Juge</span><select value={judge} onChange={(e) => setJudge(e.target.value)}>{judges.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}</select></label>
      </div>
      <Field label="Lieu (facultatif)" value={place} maxLength={80} placeholder="Tribunal de Leonida" onChange={(e) => setPlace(e.target.value)} />
      <Btn tone="is-main" disabled={penalWaiting || !at || !judge} onClick={() => op('schedule', { at: new Date(at).getTime(), judgeId: judge, place })}>Fixer et prévenir tout le monde</Btn>
    </section>
  )
}

/* ---------- Peine et jugement ---------- */

// Ce que les lois retenues prévoient, pour partir d'une peine juste
const planned = (c, limits) => ({ fine: Math.min(limits.fine, c.charges.reduce((s, l) => s + l.fine, 0)), jail: Math.min(limits.jail, c.charges.reduce((s, l) => s + l.jail, 0)) })
function usePenalty(c, limits) {
  const start = planned(c, limits)
  const [fine, setFine] = useState(start.fine ? String(start.fine) : '')
  const [jail, setJail] = useState(start.jail ? String(start.jail) : '')
  const [extra, setExtra] = useState('')
  const fields = (
    <>
      <NumberField label="Amende" hint={`Jusqu’à ${usd(limits.fine)}, payée à la cour`} unit="$" value={fine} max={limits.fine} onChange={setFine} />
      <NumberField label="Prison" hint={`Jusqu’à ${limits.jail} minutes`} unit="min" value={jail} max={limits.jail} onChange={setJail} />
      <Field label="Autre peine (facultatif)" value={extra} maxLength={limits.extra || 200} placeholder="Exemple : 2 heures de travail pour la ville" onChange={(e) => setExtra(e.target.value)} />
    </>
  )
  return { fields, value: { fine: Number(fine), jail: Number(jail), extra } }
}
function PenaltyForm({ c, limits, title, note, send, onSend }) {
  const p = usePenalty(c, limits)
  return <section className="jc-block"><h3>{title}</h3>{p.fields}<p className="jc-note">{note}</p><Btn tone="is-main" onClick={() => onSend(p.value)}>{send}</Btn></section>
}

const VERDICTS = { penal: [['guilty', 'Coupable'], ['acquitted', 'Acquitté']], civil: [['granted', 'Demande acceptée'], ['denied', 'Demande rejetée']] }
function Verdict({ c, court, op }) {
  const { limits } = court
  const [verdict, setVerdict] = useState('')
  const [reasons, setReasons] = useState('')
  const [damages, setDamages] = useState(c.claim ? String(c.claim) : '')
  const [sure, setSure] = useState(false)
  const p = usePenalty(c, limits)
  const against = verdict === 'guilty' || verdict === 'granted'
  const body = { verdict, reasons, ...(against && c.kind === 'penal' ? p.value : {}), damages: against ? Number(damages) : 0 }
  const change = (fn) => (v) => { fn(v); setSure(false) }
  return (
    <div className="jc-ask">
      <div className="jc-choice" role="group" aria-label="Verdict">
        {VERDICTS[c.kind].map(([v, label]) => <button key={v} type="button" aria-pressed={verdict === v} onClick={() => change(setVerdict)(v)}>{label}</button>)}
      </div>
      {against && c.kind === 'penal' && p.fields}
      {against && c.plaintiff && <NumberField label={`Dommages et intérêts pour ${c.plaintiff}`} hint={c.claim ? `Somme demandée : ${usd(c.claim)}` : 'Payés par le condamné'} unit="$" value={damages} max={limits.damages} onChange={setDamages} />}
      {verdict && <Field label="Pourquoi cette décision ?" area rows={5} maxLength={limits.reasons || 1500} value={reasons} placeholder="Ce texte est écrit dans le jugement, lu par tout le monde." onChange={(e) => change(setReasons)(e.target.value)} />}
      {verdict && (sure
        ? <div className="jc-buttons"><Btn tone="is-red" onClick={() => op('judge', body)}>Confirmer : {penaltyText(body) || 'aucune peine'}</Btn><Btn tone="is-link" onClick={() => setSure(false)}>Revenir</Btn></div>
        : <Btn tone="is-main" disabled={reasons.trim().length < 10} onClick={() => setSure(true)}>Rendre le jugement</Btn>)}
    </div>
  )
}

function Appeal({ a, op }) {
  if (!a.status && !a.canAsk) return null
  return (
    <Block title="Appel">
      {a.status && <p>Demandé par {a.by} : {a.reason}</p>}
      {a.status === 'asked' && !a.canDecide && <p className="jc-note">Un autre juge étudie la demande.</p>}
      {a.status === 'refused' && <p className="jc-note">Refusé, le jugement est définitif. {a.answer}</p>}
      {a.canAsk && <AskButton label="Faire appel" field="Pourquoi rejuger l’affaire ?" min={10} max={600} send="Déposer l’appel" note={`Possible jusqu’au ${when(a.until)}. Un autre juge décide.`} onSend={(reason) => op('appeal', { reason })} />}
      {a.canDecide && <div className="jc-buttons"><Btn tone="is-main" onClick={() => op('decideAppeal', { accept: true })}>Accepter : rejuger l’affaire</Btn><AskButton label="Refuser l’appel" field="Réponse" send="Refuser" max={300} onSend={(answer) => op('decideAppeal', { accept: false, answer })} /></div>}
    </Block>
  )
}
