import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { govFirmHelp, govBudget, govDecide, govGrant, govHome, govLaw, govNews, govPermit, govPostOf, govPropose, govSalary, govTax, govIncomeTax } from '../panelApi'
import LawDocument, { sentence } from '../government/LawDocument'
import { lawPenalty, matchLaw } from '../government/laws'
import { Empty, Glyph, Group, SearchField, Segments, Sheet, day, left, plain, usd } from './ui'
import './PoliceApps.css'
import './GovApps.css'

/* =========================================
   APPS DU GOUVERNEMENT (tablette d'entreprise)
   Lois (proposer, voter, signer), Licences d'entreprise, Annonces, Membres (postes), Trésor.
   Droits selon le poste (home.me.can) : vérifiés par le serveur, AfterBot src/government/.
   Les certificats médicaux sont dans Métiers, onglet « Santé publique » (hospital/HealthOffice.jsx).
   ========================================= */

const EVERY_MS = 8000
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`
const when = (ms) => new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function GovApps({ app, run }) {
  const [home, setHome] = useState(null)
  const [error, setError] = useState('')
  const keep = useCallback((d) => setHome({ ...d, offset: d.now - Date.now() }), [])
  useEffect(() => {
    let alive = true
    const load = () => govHome().then((d) => alive && keep(d)).catch((e) => alive && setError(e.message))
    load()
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [keep])
  // Renvoie true si le serveur a accepté
  const act = async (fn) => {
    const out = await run(fn)
    if (out?.home) keep(out.home)
    return Boolean(out)
  }
  if (!home) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  const common = { home, act, me: home.me }
  if (app === 'laws') return <LawsApp {...common} />
  if (app === 'permits') return <PermitsApp {...common} />
  if (app === 'news') return <NewsApp {...common} />
  if (app === 'members') return <MembersApp {...common} />
  return <TreasuryApp {...common} />
}

const Head = ({ title, text, children }) => (
  <header className="dt-head">
    <div>
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
    {children}
  </header>
)

// Feuille avec un seul texte à écrire : motif, réponse
function ReasonSheet({ title, text, label = 'Motif', optional = false, send, onSend, onClose }) {
  const [reason, setReason] = useState('')
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="dt-sheet-body pl-form">
        <h2>{title}</h2>
        <p className="dt-muted">{text}</p>
        <label className="pl-field"><span>{label}{optional ? ' (facultatif)' : ''}</span><textarea rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <button type="button" className="dt-button is-full" disabled={!optional && reason.trim().length < 3} onClick={async () => (await onSend(reason.trim())) && onClose()}>{send}</button>
      </div>
    </Sheet>
  )
}

/* ---------- Lois ---------- */

function LawsApp({ home, act, me }) {
  const todo = home.pending.length
  const [view, setView] = useState(todo ? 'pending' : 'active')
  const [query, setQuery] = useState('')
  const [form, setForm] = useState(null) // {} : nouvelle loi ; { law } : modifier
  const [open, setOpen] = useState(null)
  const laws = home.laws.filter((l) => matchLaw(l, query))
  const current = open && home.laws.find((l) => l.id === open)
  return (
    <>
      <Head title="Lois" text={`${plural(home.laws.length, 'loi')} en vigueur, ${home.pending.length} en cours`}>
        <button type="button" className="dt-button" onClick={() => setForm({})}>Proposer une loi</button>
      </Head>
      <div className="dt-tools gv-tools">
        <Segments value={view} onChange={setView} options={[{ id: 'pending', label: 'En cours', count: todo }, { id: 'active', label: 'En vigueur' }, { id: 'rejected', label: 'Rejetées' }]} />
        {view === 'active' && <SearchField value={query} onChange={setQuery} placeholder="Mot, numéro ou titre" />}
      </div>

      {view === 'pending' && (
        <>
          {!todo && <Empty title="Aucune loi en cours">Propose une loi : tout le gouvernement vote, puis le gouverneur la signe.</Empty>}
          {home.pending.map((l) => <Pending key={l.id} l={l} home={home} act={act} me={me} />)}
        </>
      )}
      {view === 'active' && (
        <>
          {!laws.length && <Empty title={query ? 'Aucune loi trouvée' : 'Aucune loi en vigueur'} />}
          {home.codes.map((c) => ({ c, list: laws.filter((l) => l.code === c.id) })).filter((x) => x.list.length).map(({ c, list }) => (
            <Group key={c.id} title={c.label}>
              {list.map((l) => (
                <button key={l.id} type="button" className="dt-row is-button" onClick={() => setOpen(l.id)}>
                  <b className="gv-number">{l.number}</b>
                  <span className="dt-row-text"><strong>{l.title}</strong><small>{lawPenalty(l) || 'Sans peine prévue'}</small></span>
                  <Glyph name="chevron" />
                </button>
              ))}
            </Group>
          ))}
        </>
      )}
      {view === 'rejected' && (
        <Group>
          {!home.rejected.length && <p className="dt-note">Aucune loi rejetée.</p>}
          {home.rejected.map((l) => (
            <div key={l.id} className="dt-row"><span className="dt-row-text"><strong>{l.title}</strong><small>{sentence(l.endedReason)} Proposée par {l.author}, {day(l.createdAt)}</small></span></div>
          ))}
        </Group>
      )}
      {current && <LawSheet l={current} act={act} me={me} onEdit={() => { setOpen(null); setForm({ law: current }) }} onClose={() => setOpen(null)} />}
      {form && <LawForm law={form.law} home={home} act={act} onDone={() => { setForm(null); setView('pending') }} onClose={() => setForm(null)} />}
    </>
  )
}

function Pending({ l, home, act, me }) {
  const [reading, setReading] = useState(false)
  const [refusing, setRefusing] = useState(false)
  const voting = l.status === 'voting'
  const rest = l.voteEnds - (Date.now() + home.offset)
  const op = (name, body) => act(() => govLaw(l.id, name, body))
  return (
    <section className="gv-law">
      <header>
        <span>
          <small>{l.codeLabel}{l.replacesLabel ? `, remplace ${l.replacesLabel}` : ''}</small>
          <strong>{l.title}</strong>
          <small>Proposée par {l.author}</small>
        </span>
        <span className={`dt-state ${voting ? 'is-pending' : 'is-paid'}`}>{voting ? (rest > 0 ? `Vote : ${left(rest)}` : 'Fin du vote') : 'Adoptée, à signer'}</span>
      </header>
      <p className="gv-text gv-short">{l.body}</p>
      <button type="button" className="dt-link" onClick={() => setReading(true)}>Lire le document</button>
      {lawPenalty(l) && <p className="gv-penalty">{lawPenalty(l)}</p>}
      <div className="gv-votes" role="img" aria-label={`${l.yes} pour, ${l.no} contre, sur ${l.voters}`}>
        <i style={{ flexGrow: l.yes }} /><i className="is-no" style={{ flexGrow: l.no }} /><i className="is-none" style={{ flexGrow: Math.max(0, l.voters - l.yes - l.no) }} />
      </div>
      <p className="dt-muted">{l.yes} pour, {l.no} contre, {Math.max(0, l.voters - l.yes - l.no)} sans vote</p>
      <div className="dt-buttons">
        {voting && (
          <>
            <button type="button" className={`dt-button ${l.mine === true ? '' : 'is-soft'}`} aria-pressed={l.mine === true} onClick={() => op('vote', { yes: true })}>Pour</button>
            <button type="button" className={`dt-button ${l.mine === false ? '' : 'is-soft'}`} aria-pressed={l.mine === false} onClick={() => op('vote', { yes: false })}>Contre</button>
            {l.mineToDrop && <button type="button" className="dt-link is-red" onClick={() => op('drop')}>Retirer ma proposition</button>}
          </>
        )}
        {!voting && me.can.sign && (
          <>
            <button type="button" className="dt-button" onClick={() => op('sign')}>Signer la loi</button>
            <button type="button" className="dt-button is-soft" onClick={() => setRefusing(true)}>Refuser</button>
          </>
        )}
        {!voting && !me.can.sign && <span className="dt-muted">Le gouverneur ou le vice-gouverneur doit la signer.</span>}
      </div>
      {reading && <Sheet label={l.title} onClose={() => setReading(false)} wide><div className="dt-sheet-body pl-form"><h2>Projet de loi</h2><LawDocument l={l} /></div></Sheet>}
      {refusing && <ReasonSheet title="Refuser la loi" text={l.title} send="Refuser" onSend={(reason) => op('refuse', { reason })} onClose={() => setRefusing(false)} />}
    </section>
  )
}

function LawSheet({ l, act, me, onEdit, onClose }) {
  const [ending, setEnding] = useState(false)
  if (ending) return <ReasonSheet title={`Abroger ${l.number}`} text={`${l.title}. Cette loi ne s’applique plus dès maintenant ; elle reste lisible dans les anciennes lois.`} send="Abroger" onSend={(reason) => act(() => govLaw(l.id, 'repeal', { reason }))} onClose={onClose} />
  return (
    <Sheet label={l.title} onClose={onClose} wide>
      <div className="dt-sheet-body pl-form">
        <h2>Loi {l.number}</h2>
        <LawDocument l={l} />
        <div className="dt-buttons">
          <button type="button" className="dt-button is-soft" onClick={onEdit}>Proposer une modification</button>
          {me.can.sign && <button type="button" className="dt-link is-red" onClick={() => setEnding(true)}>Abroger</button>}
        </div>
      </div>
    </Sheet>
  )
}

function LawForm({ law, home, act, onDone, onClose }) {
  const { limits, codes } = home
  const [code, setCode] = useState(law?.code || codes[0].id)
  const [title, setTitle] = useState(law?.title || '')
  const [body, setBody] = useState(law?.body || '')
  const [fine, setFine] = useState(law?.fine ? String(law.fine) : '')
  const [jail, setJail] = useState(law?.jail ? String(law.jail) : '')
  const [preview, setPreview] = useState(false)
  const number = (set, max) => (e) => {
    const n = e.target.value.replace(/\D/g, '').slice(0, 6)
    set(n && String(Math.min(max, Number(n))))
  }
  const send = async () => {
    if (await act(() => govPropose({ code, title, body, fine: Number(fine), jail: Number(jail), replaces: law?.id }))) onDone()
  }
  return (
    <Sheet label="Proposer une loi" onClose={onClose} wide>
      <div className="dt-sheet-body pl-form">
        <h2>{law ? `Modifier ${law.number}` : 'Proposer une loi'}</h2>
        {!law && (
          <div className="pl-quick" role="group" aria-label="Code">
            {codes.map((c) => <button key={c.id} type="button" className={c.id === code ? 'is-on' : ''} aria-pressed={c.id === code} onClick={() => setCode(c.id)}>{c.label}</button>)}
          </div>
        )}
        <label className="pl-field"><span>Titre</span><input value={title} maxLength={limits.title} placeholder="Exemple : Excès de vitesse" onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="pl-field"><span>Texte de la loi</span><textarea rows={7} maxLength={limits.body} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <label className="dt-row"><span className="dt-row-text"><strong>Amende</strong><small>Jusqu’à {usd(limits.fine)}, vide si aucune</small></span><span className="dt-money"><input inputMode="numeric" value={fine} placeholder="0" onChange={number(setFine, limits.fine)} />$</span></label>
        <label className="dt-row"><span className="dt-row-text"><strong>Cellule</strong><small>Jusqu’à {limits.jail} minutes, vide si aucune</small></span><span className="dt-money"><input inputMode="numeric" value={jail} placeholder="0" onChange={number(setJail, limits.jail)} />min</span></label>
        <p className="dt-note">La mise en page se fait toute seule. Commence une ligne par « 1. » ou « a) » pour une liste, ou par « Article 1 » pour un intertitre.</p>
        <button type="button" className="dt-button is-soft" aria-expanded={preview} onClick={() => setPreview(!preview)}>{preview ? 'Cacher l’aperçu' : 'Voir le document'}</button>
        {preview && <LawDocument l={{ title, body, fine: Number(fine), jail: Number(jail), codeLabel: codes.find((c) => c.id === code).label }} />}
        <p className="dt-note">Le vote dure 24 heures au plus. Il finit plus tôt dès que la majorité est sûre.</p>
        <button type="button" className="dt-button is-full" disabled={title.trim().length < 3 || body.trim().length < 10} onClick={send}>Envoyer au vote</button>
      </div>
    </Sheet>
  )
}

/* ---------- Licences d'entreprise ---------- */

function PermitsApp({ home, act, me }) {
  const waiting = home.requests.filter((r) => r.status === 'pending')
  const answered = home.requests.filter((r) => r.status !== 'pending')
  const [view, setView] = useState(waiting.length ? 'requests' : 'permits')
  const [query, setQuery] = useState('')
  const [sheet, setSheet] = useState(null) // { kind: 'suspend' | 'accept' | 'refuse', p | r }
  const can = me.can.permits
  const words = plain(query.trim())
  const list = home.permits.filter((p) => plain(`${p.company} ${p.boss} ${p.sector} ${p.number}`).includes(words)).sort((a, b) => a.valid - b.valid)
  const request = (r) => (
    <div key={r.id} className="dt-order">
      <header>
        <span><strong>{r.name}</strong><small>{r.sector}, demandée par {r.applicant}, {when(r.createdAt)}</small></span>
        {r.status !== 'pending' && <span className={`dt-state ${r.status === 'accepted' ? 'is-paid' : 'is-red'}`}>{r.statusLabel}</span>}
      </header>
      <p className="gv-text">{r.project}</p>
      {r.answer && <p>Réponse de {r.decidedBy} : {r.answer}</p>}
      {r.status === 'pending' && can && (
        <div className="dt-buttons">
          <button type="button" className="dt-button" onClick={() => setSheet({ kind: 'accept', r })}>Accorder</button>
          <button type="button" className="dt-button is-soft" onClick={() => setSheet({ kind: 'refuse', r })}>Refuser</button>
        </div>
      )}
    </div>
  )
  return (
    <>
      <Head title="Licences" text={`${plural(home.permits.length, 'entreprise')} avec une licence${can ? '' : '. Seule la Justice et la direction décident.'}`} />
      <div className="dt-tools gv-tools">
        <Segments value={view} onChange={setView} options={[{ id: 'permits', label: 'Entreprises' }, { id: 'requests', label: 'Demandes', count: waiting.length }]} />
        {view === 'permits' && <SearchField value={query} onChange={setQuery} placeholder="Entreprise, patron ou numéro" />}
      </div>
      {view === 'permits' ? (
        <Group note="Licence suspendue : l’entreprise ne peut plus faire de facture. La police, l’hôpital, la justice et la banque n’en ont pas besoin.">
          {!list.length && <p className="dt-note">Aucune entreprise.</p>}
          {list.map((p) => (
            <div key={p.companyId} className="dt-row is-wrap">
              <span className="dt-row-text">
                <strong>{p.company}</strong>
                <small>{p.number}, {p.sector}, {p.boss}</small>
                {!p.valid && <small>Suspendue par {p.changedBy} : {p.reason}</small>}
              </span>
              <span className={`dt-state ${p.valid ? 'is-paid' : 'is-red'}`}>{p.valid ? 'Valide' : 'Suspendue'}</span>
              {can && (p.valid
                ? <button type="button" className="dt-link is-red" onClick={() => setSheet({ kind: 'suspend', p })}>Suspendre</button>
                : <button type="button" className="dt-link" onClick={() => act(() => govPermit(p.companyId, true))}>Rétablir</button>)}
            </div>
          ))}
        </Group>
      ) : (
        <>
          <Group title="À traiter">{waiting.length ? waiting.map(request) : <p className="dt-note">Aucune demande en attente.</p>}</Group>
          {answered.length > 0 && <Group title="Déjà traitées">{answered.map(request)}</Group>}
        </>
      )}
      {sheet?.kind === 'suspend' && <ReasonSheet title="Suspendre la licence" text={`${sheet.p.company} ne pourra plus faire de facture. Le patron reçoit le motif.`} send="Suspendre" onSend={(reason) => act(() => govPermit(sheet.p.companyId, false, reason))} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'accept' && <ReasonSheet title="Accorder la licence" text={`${sheet.r.name}, à ${sheet.r.applicant}. Le staff ouvre ensuite l’entreprise.`} label="Message" optional send="Accorder" onSend={(text) => act(() => govDecide(sheet.r.id, true, text))} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'refuse' && <ReasonSheet title="Refuser la demande" text={`${sheet.r.name}, de ${sheet.r.applicant}`} send="Refuser" onSend={(text) => act(() => govDecide(sheet.r.id, false, text))} onClose={() => setSheet(null)} />}
    </>
  )
}

/* ---------- Annonces ---------- */

const KIND = { urgent: 'Urgent', law: 'Loi', tax: 'Taxe', economy: 'Économie' }
function NewsApp({ home, act, me }) {
  const [kind, setKind] = useState('info')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const send = async () => {
    if (!(await act(() => govNews({ kind, title, body })))) return
    setTitle('')
    setBody('')
  }
  return (
    <>
      <Head title="Annonces" text="Elles s’affichent chez tous les joueurs en jeu" />
      {me.can.news && (
        <section className="gv-law pl-form">
          <Segments value={kind} onChange={setKind} options={[{ id: 'info', label: 'Information' }, { id: 'urgent', label: 'Urgent' }]} />
          <label className="pl-field gv-field"><span>Titre</span><input value={title} maxLength={home.limits.newsTitle} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="pl-field gv-field"><span>Message</span><textarea rows={4} maxLength={home.limits.newsBody} value={body} onChange={(e) => setBody(e.target.value)} /></label>
          <p className="dt-muted">{home.newsLeft ? `Encore ${plural(home.newsLeft, 'annonce')} possible${home.newsLeft > 1 ? 's' : ''} sur 24 heures.` : `${home.limits.newsPerDay} annonces déjà faites en 24 heures : réessaie plus tard.`}</p>
          <button type="button" className="dt-button is-full" disabled={!home.newsLeft || title.trim().length < 3 || body.trim().length < 3} onClick={send}>Envoyer à tout le monde</button>
        </section>
      )}
      <Group title="Déjà envoyées">
        {!home.news.length && <p className="dt-note">Aucune annonce.</p>}
        {home.news.map((n) => (
          <div key={n.id} className="dt-row">
            <span className="dt-row-text"><strong>{n.title}</strong><small>{n.body}</small><small>{n.author}, {when(n.at)}</small></span>
            {KIND[n.kind] && <span className={`dt-state ${n.kind === 'urgent' ? 'is-red' : ''}`}>{KIND[n.kind]}</span>}
          </div>
        ))}
      </Group>
    </>
  )
}

/* ---------- Membres ---------- */

function MembersApp({ home, act, me }) {
  const choices = home.posts.filter((p) => p.id !== 'governor' && (me.isBoss || p.id !== 'vice'))
  const editable = (m) => me.can.posts && m.post !== 'governor' && (me.isBoss || (m.id !== me.id && m.post !== 'vice'))
  return (
    <>
      <Head title="Membres" text={`${plural(home.team.length, 'membre')} au gouvernement`} />
      <Group note={me.can.posts ? 'Pour recruter : Métiers, onglet Candidatures.' : ''}>
        {home.team.map((m) => (
          <div key={m.id} className="dt-row is-wrap">
            <span className="dt-face">{m.name.slice(0, 1)}</span>
            <span className="dt-row-text"><strong>{m.name}</strong><small>{m.onDuty ? 'En jeu' : 'Absent'}</small></span>
            {editable(m) ? (
              <span className="dt-select">
                <select value={m.post} aria-label={`Poste de ${m.name}`} onChange={(e) => act(() => govPostOf(m.id, e.target.value))}>
                  {choices.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </span>
            ) : <span className="dt-state">{m.label}</span>}
          </div>
        ))}
      </Group>
      <Group title="Le rôle de chacun">
        {home.posts.map((p) => <div key={p.id} className="dt-row"><span className="dt-row-text"><strong>{p.label}</strong><small>{p.text}</small></span></div>)}
      </Group>
    </>
  )
}

/* ---------- Trésor ---------- */

function TreasuryApp({ home, act }) {
  const [view, setView] = useState('account')
  if (!home.treasury) return <Empty title="Réservé au Trésor et à la direction" />
  const t = home.treasury
  return (
    <>
      <Head title="Trésor" text="L’argent public : taxe, budgets, salaires et commandes">
        <Segments value={view} onChange={setView} options={[{ id: 'account', label: 'Compte' }, { id: 'budgets', label: 'Taxe et budgets' }, { id: 'salaries', label: 'Salaires' }]} />
      </Head>
      {view === 'account' && <TreasuryAccount t={t} />}
      {view === 'budgets' && <TreasuryBudgets t={t} act={act} offset={home.offset} />}
      {view === 'salaries' && (
        <Group title="Salaire par semaine" note={`${t.payday ? `Prochaine paie : ${when(t.payday - home.offset)}. ` : ''}Tous les membres sont payés le même jour, sur leur compte Buckme. Au plus ${usd(t.salaryMax)} par poste.`}>
          {t.salaries.map((s) => <WeeklyRow key={`${s.post}-${s.weekly}`} label={s.label} value={s.weekly} onSave={(n) => act(() => govSalary(s.post, n))} />)}
        </Group>
      )}
    </>
  )
}

function TreasuryAccount({ t }) {
  const a = t.accounts
  return (
    <>
      <div className="dt-balance gv-balance"><small>Dans les caisses de l’État</small><strong>{formatMoney(t.balance)}</strong></div>
      <Group title="30 derniers jours" note="Tous les joueurs voient ce bilan dans Actions, Gouvernement.">
        {!a.lines.length && <p className="dt-note">Aucune recette ni dépense.</p>}
        {a.lines.map((l) => <Money key={l.id} label={l.label} amount={l.amount} />)}
      </Group>
      <Group title="Derniers mouvements">
        {!t.ledger.length && <p className="dt-note">Rien pour l’instant.</p>}
        {t.ledger.map((l) => <Money key={l.id} label={l.label} text={`${day(l.at)}${l.actor ? `, ${l.actor}` : ''}`} amount={l.amount} />)}
      </Group>
    </>
  )
}

const Money = ({ label, text, amount }) => (
  <div className="dt-row">
    <span className="dt-row-text"><strong>{label}</strong>{text && <small>{text}</small>}</span>
    <span className={amount > 0 ? 'dt-plus' : 'dt-muted'}>{amount > 0 ? '+' : ''}{formatMoney(amount)}</span>
  </div>
)

// Un montant à changer, avec son bouton : il n'est actif que si le montant a bougé
function WeeklyRow({ label, text, value, unit = '$', digits = 7, disabled = false, onSave, children }) {
  const [draft, setDraft] = useState(String(value))
  const changed = draft !== '' && Number(draft) !== value
  return (
    <div className="dt-row is-wrap">
      <span className="dt-row-text"><strong>{label}</strong>{text && <small>{text}</small>}</span>
      <span className="dt-money"><input inputMode="numeric" value={draft} disabled={disabled} aria-label={label} onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, digits))} />{unit}</span>
      <button type="button" className="dt-button is-soft gv-save" disabled={disabled || !changed} onClick={() => onSave(Number(draft))}>Enregistrer</button>
      {children}
    </div>
  )
}

function TreasuryBudgets({ t, act, offset }) {
  const [giving, setGiving] = useState(null)
  const next = (b) => (!b.company ? 'Ce service n’existe pas encore' : !b.weekly ? 'Aucun budget' : b.nextAt ? `Prochain versement : ${when(b.nextAt - offset)}` : 'En attente : le trésor est trop bas')
  return (
    <>
      <Group title="Taxe des entreprises" note="Prise sur chaque facture payée, dans la caisse de l’entreprise. Le client ne paie rien de plus. La police, l’hôpital, la justice et la banque ne la paient pas.">
        <WeeklyRow key={t.tax.rate} label="Taux de la taxe" value={t.tax.rate} unit="%" digits={2} disabled={Boolean(t.tax.changeAt)}
          text={t.tax.changeAt ? `Tu pourras le changer le ${when(t.tax.changeAt - offset)}` : `De 0 à ${t.tax.max} %, une fois par 24 heures. Les joueurs sont prévenus.`} onSave={(n) => act(() => govTax(n))} />
      </Group>
      <Group title="Impôt des habitants" note="Retenu chaque jour sur le salaire des habitants de Leonida. Les joueurs ne le paient pas. Trop haut, les habitants achètent moins dans les commerces.">
        <WeeklyRow key={t.incomeTax.rate} label="Taux de l’impôt" value={t.incomeTax.rate} unit="%" digits={2} disabled={Boolean(t.incomeTax.changeAt)}
          text={t.incomeTax.changeAt ? `Tu pourras le changer le ${when(t.incomeTax.changeAt - offset)}` : `De 0 à ${t.incomeTax.max} %, une fois par 24 heures.`} onSave={(n) => act(() => govIncomeTax(n))} />
      </Group>
      <Group title="Budget par semaine" note="Le premier versement part tout de suite, puis un par semaine. Mets 0 pour l’arrêter.">
        {t.budgets.map((b) => (
          <WeeklyRow key={`${b.sector}-${b.weekly}`} label={b.company || b.label} text={next(b)} value={b.weekly} disabled={!b.company} onSave={(n) => act(() => govBudget(b.sector, n))}>
            {b.company && <button type="button" className="dt-link" onClick={() => setGiving(b)}>Verser une somme</button>}
          </WeeklyRow>
        ))}
      </Group>
      {t.firm && !t.firm.closed && <FirmHelp key={t.firm.id} f={t.firm} act={act} offset={offset} />}
      {giving && <GrantSheet b={giving} max={t.budgetMax} act={act} onClose={() => setGiving(null)} />}
    </>
  )
}

// Une entreprise de PNJ au bord de la faillite (AfterBot src/npc/firms.js)
function FirmHelp({ f, act, offset }) {
  const [amount, setAmount] = useState(String(Math.ceil((f.need - f.raised) / 100)))
  return (
    <Group title={`${f.name} est en difficulté`} note={`Sans aide avant le ${when(f.until - offset)}, elle fait faillite et ${f.supplies} vont manquer en ville.`}>
      <div className="dt-row is-wrap">
        <span className="dt-row-text"><strong>Aide de l’État</strong><small>{formatMoney(f.raised)} réunis sur {formatMoney(f.need)}</small></span>
        <span className="dt-money"><input inputMode="numeric" value={amount} aria-label="Montant de l’aide" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 6))} />$</span>
        <button type="button" className="dt-button is-soft gv-save" disabled={!Number(amount)} onClick={() => act(() => govFirmHelp(f.id, Number(amount)))}>Verser</button>
      </div>
    </Group>
  )
}

function GrantSheet({ b, max, act, onClose }) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  return (
    <Sheet label="Verser une somme" onClose={onClose}>
      <div className="dt-sheet-body pl-form">
        <h2>Verser une somme</h2>
        <p className="dt-muted">{b.company}, en plus de son budget. Au plus {usd(max)}.</p>
        <label className="dt-row"><span className="dt-row-text">Montant</span><span className="dt-money"><input inputMode="numeric" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} />$</span></label>
        <label className="pl-field"><span>Motif</span><input value={reason} maxLength={80} placeholder="Exemple : nouveaux véhicules" onChange={(e) => setReason(e.target.value)} /></label>
        <button type="button" className="dt-button is-full" disabled={!Number(amount) || reason.trim().length < 3} onClick={async () => (await act(() => govGrant(b.sector, Number(amount), reason))) && onClose()}>Verser</button>
      </div>
    </Sheet>
  )
}
