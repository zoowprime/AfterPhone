import { useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import CaseFile from '../justice/CaseFile'
import JudgmentDocument from '../justice/JudgmentDocument'
import { AskButton, CaseRow, penaltyLine, plural, useHome, when } from '../justice/pieces'
import { courtDesk, courtHome } from '../panelApi'
import { BuyerField, Empty, Glyph, Group, SearchField, Segments, Sheet, day, left, plain, usd } from './ui'
import './PoliceApps.css'
import './GovApps.css'

/* =========================================
   APPS DE LA COUR DE JUSTICE (tablette d'entreprise)
   Affaires, Audiences, Mandats, Garde à vue (cautions, peines à purger), Casiers (effacements), Jugements,
   Barreau, La cour (postes), Caisse. Droits selon le poste (home.me.can), vérifiés par le serveur : AfterBot src/justice/.
   ========================================= */

export default function CourtApps({ app, run }) {
  const { home, error, act, load } = useHome(courtHome, run)
  const [open, setOpen] = useState(null)
  if (!home) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  if (open) return <CaseFile key={open} id={open} send={run} court={home} onChange={load} onBack={() => setOpen(null)} />
  const desk = (op, body) => act(() => courtDesk(op, body))
  const Screen = { cases: Cases, hearings: Hearings, warrants: Warrants, custody: Custody, erasures: Erasures, rulings: Rulings, bar: Bar, court: Court, till: Till }[app]
  return <Screen home={home} me={home.me} desk={desk} onOpen={setOpen} />
}

const Head = ({ title, text, children }) => <header className="dt-head"><div><h1>{title}</h1><p>{text}</p></div>{children}</header>

/* ---------- Affaires ---------- */

const VIEWS = { filed: (c) => c.status === 'filed', going: (c) => ['open', 'scheduled', 'hearing'].includes(c.status), done: (c) => ['judged', 'dismissed', 'withdrawn'].includes(c.status) }
function Cases({ home, me, desk, onOpen }) {
  const count = (v) => home.cases.filter(VIEWS[v]).length
  const [view, setView] = useState(count('filed') ? 'filed' : 'going')
  const [query, setQuery] = useState('')
  const [form, setForm] = useState(false)
  const words = plain(query.trim())
  const list = home.cases.filter(VIEWS[view]).filter((c) => plain(`${c.number} ${c.versus} ${c.title} ${c.plaintiff}`).includes(words))
  return (
    <>
      <Head title="Affaires" text={`${plural(count('going'), 'affaire')} en cours. Tu es ${me.label.toLowerCase()}.`}>
        {me.can.prosecute && <button type="button" className="dt-button" onClick={() => setForm(true)}>Ouvrir une affaire</button>}
      </Head>
      {home.appeals.length > 0 && <div className="jc jc-group"><h3>Appels à étudier</h3>{home.appeals.map((c) => <CaseRow key={c.id} c={c} onOpen={onOpen} />)}</div>}
      <div className="dt-tools gv-tools">
        <Segments value={view} onChange={setView} options={[{ id: 'filed', label: 'Plaintes', count: count('filed') }, { id: 'going', label: 'En cours' }, { id: 'done', label: 'Terminées' }]} />
        <SearchField value={query} onChange={setQuery} placeholder="Nom, numéro ou titre" />
      </div>
      {view === 'filed' && <p className="dt-note">Pénal : le procureur ouvre ou classe. Civil : le greffe.</p>}
      <div className="jc">
        {!list.length && <Empty title={query ? 'Aucune affaire trouvée' : view === 'filed' ? 'Aucune plainte à étudier' : 'Aucune affaire'} />}
        {list.map((c) => <CaseRow key={c.id} c={c} onOpen={onOpen} extra={c.kind === 'civil' ? 'Civil' : c.source === 'police' ? 'Pénal, transmise par le VDPD' : 'Pénal'} />)}
      </div>
      {form && <AccuseSheet title="Ouvrir une affaire" limits={home.limits} send="Ouvrir le dossier" onSend={(body) => desk('prosecute', body)} onClose={() => setForm(false)} />}
    </>
  )
}

// Viser quelqu'un : titre et faits. Sert au procureur et au VDPD (PoliceJustice.jsx)
export function AccuseSheet({ title, note, limits, send, onSend, onClose }) {
  const [target, setTarget] = useState(null)
  const [name, setName] = useState('')
  const [facts, setFacts] = useState('')
  return (
    <Sheet label={title} onClose={onClose} wide>
      <div className="dt-sheet-body pl-form">
        <h2>{title}</h2>
        {note && <p className="dt-muted">{note}</p>}
        <BuyerField picked={target} onPick={setTarget} placeholder="Nom de la personne visée" />
        <label className="pl-field"><span>Titre</span><input value={name} maxLength={limits.title} placeholder="Exemple : braquage de l’épicerie" onChange={(e) => setName(e.target.value)} /></label>
        <label className="pl-field"><span>Les faits</span><textarea rows={6} maxLength={limits.facts} value={facts} onChange={(e) => setFacts(e.target.value)} /></label>
        <button type="button" className="dt-button is-full" disabled={!target || name.trim().length < 3 || facts.trim().length < 20} onClick={async () => (await onSend({ targetId: target.id, title: name, facts })) && onClose()}>{send}</button>
      </div>
    </Sheet>
  )
}

/* ---------- Audiences ---------- */

function Hearings({ home, me, onOpen }) {
  const live = home.cases.filter((c) => c.status === 'hearing')
  const next = home.cases.filter((c) => c.status === 'scheduled').sort((a, b) => a.hearingAt - b.hearingAt)
  const ready = home.cases.filter((c) => c.status === 'open')
  const block = (title, list, empty) => <div className="jc jc-group"><h3>{title}</h3>{!list.length && <p className="jc-note">{empty}</p>}{list.map((c) => <CaseRow key={c.id} c={c} onOpen={onOpen} extra={c.judgeId === me.id ? 'Tu es le juge' : ''} />)}</div>
  return (
    <>
      <Head title="Audiences" text="Ouvre une affaire pour fixer sa date, commencer l’audience ou écrire au procès-verbal." />
      {live.length > 0 && block('En ce moment', live)}
      {block('À venir', next, 'Aucune audience fixée.')}
      {block('Sans date', ready, 'Toutes les affaires ouvertes ont une date.')}
    </>
  )
}

/* ---------- Mandats ---------- */

const WARRANT_TONE = { asked: 'is-pending', signed: 'is-paid', refused: 'is-red' }
export function WarrantRow({ w, offset, children }) {
  return (
    <div className="dt-order">
      <header>
        <span><strong>{w.kindLabel} : {w.target}</strong><small>{w.number}, demandé par {w.askedBy}, {when(w.askedAt)}</small></span>
        <span className={`dt-state ${WARRANT_TONE[w.status] || ''}`}>{w.status === 'signed' ? `Encore ${left(w.until - Date.now() - offset)}` : w.statusLabel}</span>
      </header>
      {w.place && <p>Lieu : {w.place}</p>}
      <p className="gv-text">{w.reason}</p>
      {w.judge && <p>{w.status === 'refused' ? 'Refusé' : 'Signé'} par {w.judge}{w.answer ? ` : ${w.answer}` : ''}</p>}
      {children}
    </div>
  )
}
export function WarrantSheet({ signs, onSend, onClose }) {
  const [kind, setKind] = useState('arrest')
  const [target, setTarget] = useState(null)
  const [place, setPlace] = useState('')
  const [reason, setReason] = useState('')
  return (
    <Sheet label="Mandat" onClose={onClose}>
      <div className="dt-sheet-body pl-form">
        <h2>{signs ? 'Signer un mandat' : 'Demander un mandat'}</h2>
        <Segments value={kind} onChange={setKind} options={[{ id: 'arrest', label: 'Arrêt' }, { id: 'search', label: 'Perquisition' }]} />
        <p className="dt-muted">{kind === 'arrest' ? 'La personne passe en avis de recherche au VDPD.' : 'Le VDPD peut fouiller ce lieu.'} Valable 72 heures.</p>
        <BuyerField picked={target} onPick={setTarget} placeholder="Nom de la personne visée" />
        {kind === 'search' && <label className="pl-field"><span>Lieu</span><input value={place} maxLength={120} placeholder="Exemple : 12 Ocean Drive" onChange={(e) => setPlace(e.target.value)} /></label>}
        <label className="pl-field"><span>Motif</span><textarea rows={4} maxLength={600} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <button type="button" className="dt-button is-full" disabled={!target || reason.trim().length < 10 || (kind === 'search' && place.trim().length < 3)} onClick={async () => (await onSend({ kind, targetId: target.id, place, reason })) && onClose()}>{signs ? 'Signer' : 'Envoyer au juge'}</button>
      </div>
    </Sheet>
  )
}
function Warrants({ home, me, desk }) {
  const [form, setForm] = useState(false)
  const part = (title, list, empty) => (list.length > 0 || empty) && <Group title={title}>{!list.length && <p className="dt-note">{empty}</p>}{list.map((w) => (
    <WarrantRow key={w.id} w={w} offset={home.offset}>
      {me.can.judge && w.status === 'asked' && <div className="jc jc-buttons"><button type="button" className="jc-btn is-main" onClick={() => desk('warrantDecide', { id: w.id, sign: true })}>Signer</button><AskButton label="Refuser" onSend={(answer) => desk('warrantDecide', { id: w.id, sign: false, answer })} /></div>}
      {me.can.judge && w.status === 'signed' && <div className="dt-buttons"><button type="button" className="dt-link is-red" onClick={() => desk('warrantCancel', { id: w.id })}>Annuler le mandat</button></div>}
    </WarrantRow>
  ))}</Group>
  return (
    <>
      <Head title="Mandats" text="Le VDPD demande, un juge signe.">
        {(me.can.judge || me.can.prosecute) && <button type="button" className="dt-button" onClick={() => setForm(true)}>{me.can.judge ? 'Signer un mandat' : 'Demander un mandat'}</button>}
      </Head>
      {part('À signer', home.warrants.filter((w) => w.status === 'asked'), 'Aucune demande.')}
      {part('En cours', home.warrants.filter((w) => w.status === 'signed'), 'Aucun mandat en cours.')}
      {part('Passés', home.warrants.filter((w) => !['asked', 'signed'].includes(w.status)))}
      {form && <WarrantSheet signs={me.can.judge} onSend={(body) => desk('warrant', body)} onClose={() => setForm(false)} />}
    </>
  )
}

/* ---------- Garde à vue ---------- */

function Custody({ home, me, desk }) {
  const now = Date.now() + home.offset
  return (
    <>
      <Head title="Garde à vue" text={me.can.judge ? 'Fixe une caution ou libère une personne.' : 'Seul un juge fixe une caution ou libère.'} />
      <Group title="En cellule" note="Une peine du tribunal n’a pas de caution.">
        {!home.held.length && <p className="dt-note">Les cellules sont vides.</p>}
        {home.held.map((h) => (
          <div key={h.id} className="dt-row is-wrap">
            <span className="dt-row-text"><strong>{h.name}</strong><small>{h.reason}</small><small>{h.sentence ? 'Peine du tribunal' : `Garde à vue, par ${h.agent}`}{h.lawyer ? `. Avocat : Me ${h.lawyer}` : ''}{h.bail ? `. Caution : ${usd(h.bail)}` : ''}</small></span>
            <span className="dt-eta">{left(h.endsAt - now)}</span>
            {me.can.judge && h.id !== me.id && !h.sentence && <Money key={h.bail} value={h.bail} label={`Caution de ${h.name}`} send="Fixer" onSave={(amount) => desk('bail', { targetId: h.id, amount })} />}
            {me.can.judge && h.id !== me.id && <button type="button" className="dt-link" onClick={() => desk('free', { targetId: h.id })}>Libérer</button>}
          </div>
        ))}
      </Group>
      {home.bails.length > 0 && (
        <Group title="Cautions payées" note="Rends la caution si la personne s’est présentée, garde-la sinon.">
          {home.bails.map((b) => (
            <div key={b.id} className="dt-row is-wrap">
              <span className="dt-row-text"><strong>{b.name}</strong><small>{usd(b.dollars)}, fixée le {day(b.at)}</small></span>
              {me.can.judge && <><button type="button" className="dt-link" onClick={() => desk('bailSettle', { id: b.id, back: true })}>Rendre</button><button type="button" className="dt-link is-red" onClick={() => desk('bailSettle', { id: b.id, back: false })}>Garder</button></>}
            </div>
          ))}
        </Group>
      )}
      <PendingSentences list={home.pending} can={me.can.desk} onServe={(id) => desk('serve', { id })} />
    </>
  )
}
// Condamnés absents au jugement : leur peine commence quand ils sont en jeu
export const PendingSentences = ({ list, can, onServe }) => (
  <Group title="Peines à purger" note="Le condamné n’était pas en jeu au jugement : il est recherché. Sa peine commence quand tu appuies, s’il est en jeu.">
    {!list.length && <p className="dt-note">Aucune peine en attente.</p>}
    {list.map((p) => (
      <div key={p.id} className="dt-row is-wrap">
        <span className="dt-row-text"><strong>{p.name}</strong><small>{p.number}, {p.title}. {p.here ? 'En jeu' : 'Absent'}</small></span>
        <span className="dt-state">{p.minutes} min</span>
        {can && <button type="button" className="dt-link" disabled={!p.here} onClick={() => onServe(p.id)}>Commencer la peine</button>}
      </div>
    ))}
  </Group>
)

function Money({ value, label, send = 'Enregistrer', onSave }) {
  const [draft, setDraft] = useState(value ? String(value) : '')
  return (
    <>
      <span className="dt-money"><input inputMode="numeric" value={draft} placeholder="0" aria-label={label} onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 6))} />$</span>
      <button type="button" className="dt-button is-soft gv-save" disabled={!Number(draft) || Number(draft) === value} onClick={() => onSave(Number(draft))}>{send}</button>
    </>
  )
}

/* ---------- Casiers, jugements, barreau ---------- */

function Erasures({ home, me, desk }) {
  return (
    <>
      <Head title="Casiers" text="Demandes d’effacement d’une ligne du casier" />
      {!home.erasures.length && <Empty title="Aucune demande">Les joueurs les envoient depuis Actions, Justice, Mon casier.</Empty>}
      {home.erasures.length > 0 && <Group>{home.erasures.map((e) => (
        <div key={e.id} className="dt-order">
          <header><span><strong>{e.name}</strong><small>{e.title}, {day(e.recordAt)}{e.minutes ? `, ${e.minutes} min de cellule` : ''}{e.amount ? `, ${usd(e.amount)} d’amende` : ''}</small></span><span className="dt-state">{plural(e.records, 'ligne')} au casier</span></header>
          <p className="gv-text">{e.reason}</p>
          {me.can.judge && <div className="jc jc-buttons"><button type="button" className="jc-btn is-main" onClick={() => desk('erasure', { id: e.id, accept: true })}>Effacer la ligne</button><AskButton label="Refuser" field="Réponse" onSend={(answer) => desk('erasure', { id: e.id, accept: false, answer })} /></div>}
        </div>
      ))}</Group>}
    </>
  )
}

function Rulings({ home }) {
  const [open, setOpen] = useState(null)
  return (
    <>
      <Head title="Jugements" text="Publics : tous les joueurs peuvent les lire" />
      <Group>
        {!home.judgments.length && <p className="dt-note">Aucun jugement rendu.</p>}
        {home.judgments.map((j) => (
          <button key={j.id} type="button" className="dt-row is-button" onClick={() => setOpen(j)}>
            <b className="gv-number">{j.number}</b>
            <span className="dt-row-text"><strong>{j.versus}</strong><small>{j.cancelled ? 'Annulé' : j.verdictLabel}. {penaltyLine(j)}</small></span>
            <Glyph name="chevron" />
          </button>
        ))}
      </Group>
      {open && <Sheet label={`Jugement ${open.number}`} wide onClose={() => setOpen(null)}><div className="dt-sheet-body"><JudgmentDocument j={open} /></div></Sheet>}
    </>
  )
}

function Bar({ home, me, desk }) {
  const move = (l, op, reason) => desk('bar', { lawyerId: l.id, move: op, reason })
  const asked = home.bar.filter((l) => l.status === 'asked')
  const row = (l) => (
    <div key={l.id} className="dt-row is-wrap">
      <span className="dt-row-text"><strong>Me {l.name}</strong><small>{[l.number, l.firm || 'Sans cabinet'].filter(Boolean).join(', ')}{l.reason ? `. ${l.reason}` : ''}</small></span>
      {!me.can.bar && <span className="dt-state">{l.statusLabel}</span>}
      {me.can.bar && (
        <div className="jc jc-buttons">
          {['asked', 'refused'].includes(l.status) && <button type="button" className="jc-btn is-main" onClick={() => move(l, 'accept')}>Inscrire</button>}
          {l.status === 'asked' && <AskButton label="Refuser" onSend={(r) => move(l, 'refuse', r)} />}
          {l.status === 'active' && <AskButton label="Suspendre" tone="is-red" onSend={(r) => move(l, 'suspend', r)} />}
          {l.status === 'suspended' && <button type="button" className="jc-btn" onClick={() => move(l, 'restore')}>Rétablir</button>}
        </div>
      )}
    </div>
  )
  const others = home.bar.filter((l) => l.status !== 'asked')
  return (
    <>
      <Head title="Barreau" text={me.can.bar ? 'Un avocat doit être inscrit pour défendre quelqu’un.' : 'Le juge en chef inscrit les avocats.'} />
      {asked.length > 0 && <Group title="Demandes">{asked.map(row)}</Group>}
      <Group title="Avocats">{others.length ? others.map(row) : <p className="dt-note">Aucun avocat. Ils demandent leur inscription depuis la tablette de leur cabinet.</p>}</Group>
    </>
  )
}

/* ---------- La cour, la caisse ---------- */

function Court({ home, me, desk }) {
  const choices = home.posts.filter((p) => p.id !== 'chief')
  return (
    <>
      <Head title="La cour" text={plural(home.team.length, 'membre')} />
      <Group note={me.can.posts ? 'Pour recruter : Métiers, onglet Candidatures. Un nouveau venu commence greffier.' : ''}>
        {home.team.map((m) => (
          <div key={m.id} className="dt-row is-wrap">
            <span className="dt-face">{m.name.slice(0, 1)}</span>
            <span className="dt-row-text"><strong>{m.name}</strong><small>{m.onDuty ? 'En jeu' : 'Absent'}</small></span>
            {me.can.posts && m.post !== 'chief' ? <span className="dt-select"><select value={m.post} aria-label={`Poste de ${m.name}`} onChange={(e) => desk('post', { memberId: m.id, post: e.target.value })}>{choices.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></span> : <span className="dt-state">{m.label}</span>}
          </div>
        ))}
      </Group>
      <Group title="Le rôle de chacun">{home.posts.map((p) => <div key={p.id} className="dt-row"><span className="dt-row-text"><strong>{p.label}</strong><small>{p.text}</small></span></div>)}</Group>
    </>
  )
}

function Till({ home, me, desk }) {
  const m = home.money
  if (!m) return <Empty title="Réservé au greffe et aux juges" />
  return (
    <>
      <Head title="Caisse" text="Amendes, cautions et budget du gouvernement" />
      <div className="dt-balance gv-balance"><small>Dans la caisse de la cour</small><strong>{formatMoney(m.balance)}</strong></div>
      {m.due.length > 0 && (
        <Group title="À verser" note="La cour verse toute seule. Ces sommes attendent : caisse trop basse, ou compte Buckme fermé.">
          {m.due.map((p) => <div key={p.id} className="dt-row is-wrap"><span className="dt-row-text"><strong>{p.name}</strong><small>{p.label}</small></span><span>{usd(p.dollars)}</span><button type="button" className="dt-link" onClick={() => desk('payout', { id: p.id })}>Verser</button></div>)}
        </Group>
      )}
      <Group title="Avocat commis d’office" note="Versé à l’avocat quand l’affaire est jugée.">
        <div className="dt-row is-wrap"><span className="dt-row-text"><strong>Par affaire</strong><small>{me.can.manage ? `Jusqu’à ${usd(home.limits.fee)}` : 'Le juge en chef choisit la somme'}</small></span>{me.can.manage ? <Money key={m.fee} value={m.fee} label="Somme par affaire" onSave={(amount) => desk('fee', { amount })} /> : <span>{usd(m.fee)}</span>}</div>
      </Group>
      <Group title="Derniers mouvements">
        {!m.ledger.length && <p className="dt-note">Rien pour l’instant.</p>}
        {m.ledger.map((l) => <div key={l.id} className="dt-row"><span className="dt-row-text"><strong>{l.label}</strong><small>{day(l.at)}{l.actor ? `, ${l.actor}` : ''}</small></span><span className={l.amount > 0 ? 'dt-plus' : 'dt-muted'}>{l.amount > 0 ? '+' : ''}{formatMoney(l.amount)}</span></div>)}
      </Group>
    </>
  )
}
