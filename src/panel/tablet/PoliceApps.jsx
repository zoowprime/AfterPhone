import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import {
  itemIconUrl, policeDeposit, policeDepot, policeErase, policeEvidence, policeHome, policeLocker, policePerson, policePhotoUrl,
  policeProfile, policeRank, policeSearch, policeTrace, policeTraceOp, policeTransfer, policeValidate, tradeCash, tradeCashMove,
} from '../panelApi'
import { openAction, openMap } from '../panelNav'
import RadioPanel from '../police/RadioPanel'
import { CashApp } from './OfficeApps'
import { lawPenalty, matchLaw } from '../government/laws'
import { Amount, BuyerField, Empty, Glyph, Group, Plate, SearchField, Segments, Sheet, left } from './ui'
import PoliceJustice from './PoliceJustice'
import './PoliceApps.css'

/* =========================================
   APPS DU VDPD (tablette d'entreprise)
   Alertes, Fichier (identité, casier, menottes, amende, cellule), Radio, Saisies, Casier,
   Cellules, Traçage, Agents (grades), Compte.
   Droits selon le grade (home.me.can) : vérifiés par le serveur, AfterBot src/police/.
   ========================================= */

const EVERY_MS = 6000
const hour = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const when = (ms) => new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`
const what = (i) => (i.cash ? formatMoney(i.quantity * 100) : `${i.quantity} × ${i.name}`)

function usePolice(run) {
  const [home, setHome] = useState(null)
  const [error, setError] = useState('')
  const keep = useCallback((next) => setHome({ ...next, offset: next.now - Date.now() }), [])
  useEffect(() => {
    let alive = true
    const load = () => policeHome().then((d) => alive && keep(d)).catch((e) => alive && setError(e.message))
    load()
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [keep])
  const act = useCallback(async (fn) => {
    const out = await run(fn)
    if (out?.home) keep(out.home)
    if (out?.alerts) setHome((h) => ({ ...h, alerts: out.alerts }))
    return out
  }, [run, keep])
  return { home, error, act }
}

export default function PoliceApps(props) {
  // L'app Justice a ses propres données
  return props.app === 'justice' ? <PoliceJustice run={props.run} /> : <Apps {...props} />
}

function Apps({ app, companyId, run, show, preset, onClose }) {
  const { home, error, act } = usePolice(run)
  if (!home) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  const common = { companyId, home, act, run, me: home.me, openPerson: (id) => show('people', null, id) }
  if (app === 'alerts') return <AlertsApp {...common} onClose={onClose} />
  if (app === 'people') return <PeopleApp {...common} preset={preset} onClose={onClose} />
  if (app === 'radio') return <RadioApp home={home} />
  if (app === 'evidence' || app === 'locker') return <DepotApp key={app} app={app} {...common} />
  if (app === 'cells') return <CellsApp {...common} />
  if (app === 'trace') return <TraceApp {...common} />
  if (app === 'officers') return <OfficersApp {...common} />
  return <AccountApp {...common} />
}

const Head = ({ title, children }) => (
  <header className="dt-head">
    <div>
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  </header>
)

/* ---------- Alertes ---------- */

function AlertsApp({ home, act, onClose }) {
  const todo = home.alerts.filter((a) => !a.done).sort((a, b) => b.lastAt - a.lastAt)
  const done = home.alerts.filter((a) => a.done)
  const see = (a) => {
    onClose()
    openMap({ alertId: a.id })
  }
  const row = (a) => (
    <div key={a.id} className="dt-order">
      <header>
        <span>
          <strong>{a.title}</strong>
          <small>{a.place}, à {hour(a.lastAt)}{a.count > 1 ? `, ${a.count} signalements` : ''}</small>
        </span>
        {a.done && <span className="dt-state is-paid">{a.doneBy}</span>}
      </header>
      {a.detail && <p>{a.detail}</p>}
      <div className="dt-buttons">
        {!a.done && <button type="button" className="dt-button" onClick={() => act(() => policeValidate(a.id))}>Je m’en occupe</button>}
        <button type="button" className="dt-button is-soft" onClick={() => see(a)}>Voir sur la carte</button>
      </div>
    </div>
  )
  return (
    <>
      <Head title="Alertes">{todo.length ? `${plural(todo.length, 'alerte')} à valider` : 'Tout est pris en charge'}</Head>
      <Group note="Tant que personne ne l’a validée, une alerte clignote sur la carte de tous les agents.">
        {!todo.length && <p className="dt-note">Aucune alerte en attente.</p>}
        {todo.map(row)}
      </Group>
      {done.length > 0 && <Group title="Prises en charge">{done.map(row)}</Group>}
    </>
  )
}

/* ---------- Fichier ---------- */

function PeopleApp({ home, act, me, preset, onClose }) {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(preset)
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setFound(null)
      return undefined
    }
    let alive = true
    const t = setTimeout(() => {
      policeSearch(q)
        .then((d) => {
          if (!alive) return
          setFound(d)
          setError('')
        })
        .catch((e) => alive && setError(e.message))
    }, 300)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [query])

  if (open) return <Person id={open} home={home} act={act} me={me} onBack={() => setOpen(null)} onClose={onClose} />
  return (
    <>
      <Head title="Fichier">Identités, casiers judiciaires et plaques</Head>
      <div className="dt-tools">
        <SearchField value={query} onChange={setQuery} placeholder="Nom, numéro de téléphone ou plaque" />
      </div>
      {error && <p className="dt-error">{error}</p>}
      {found && (
        <>
          <Group title="Personnes">
            {!found.people.length && <p className="dt-note">Personne à ce nom ou à ce numéro.</p>}
            {found.people.map((p) => (
              <button key={p.id} type="button" className="dt-row is-button" onClick={() => setOpen(p.id)}>
                <span className="dt-face">{p.name.slice(0, 1)}</span>
                <span className="dt-row-text"><strong>{p.name}</strong><small>{p.age} ans, {p.records ? `${plural(p.records, 'ligne')} au casier` : 'casier vierge'}</small></span>
                {p.wanted && <span className="dt-state is-red">Recherché</span>}
                <Glyph name="chevron" />
              </button>
            ))}
          </Group>
          {found.vehicles.length > 0 && (
            <Group title="Véhicules">
              {found.vehicles.map((v) => (
                <button key={v.id} type="button" className="dt-row is-button" onClick={() => setOpen(v.ownerId)}>
                  <Plate>{v.plate}</Plate>
                  <span className="dt-row-text"><strong>{v.label}</strong><small>À {v.owner}</small></span>
                  <Glyph name="chevron" />
                </button>
              ))}
            </Group>
          )}
        </>
      )}
      {!found && (
        <Group title="Personnes recherchées">
          {!home.wanted.length && <p className="dt-note">Personne n’est recherché.</p>}
          {home.wanted.map((w) => (
            <button key={w.id} type="button" className="dt-row is-button" onClick={() => setOpen(w.id)}>
              <span className="dt-face">{w.name.slice(0, 1)}</span>
              <span className="dt-row-text"><strong>{w.name}</strong><small>{w.reason}. Avis de {w.agent}, {when(w.at)}</small></span>
              <Glyph name="chevron" />
            </button>
          ))}
        </Group>
      )}
    </>
  )
}

const PAID = { paid: ', payée', unpaid: ', à payer', cancelled: ', annulée' } // état de la facture de l'amende
const SEX = { M: 'Homme', H: 'Homme', F: 'Femme' }
function Person({ id, home, act, me, onBack, onClose }) {
  const [p, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null) // 'fine' | 'jail' | 'record' | 'wanted'
  useEffect(() => {
    policeProfile(id).then(setProfile).catch((e) => setError(e.message))
  }, [id])
  const back = <button type="button" className="dt-link pl-back" onClick={onBack}><Glyph name="back" /> Fichier</button>
  if (error) return <>{back}<Empty title={error} /></>
  if (!p) return <p className="dt-note">Chargement…</p>

  const send = async (fn) => {
    const out = await act(fn)
    if (out?.profile) {
      setProfile(out.profile)
      setForm(null)
    }
  }
  const op = (name, body) => send(() => policePerson(p.id, name, body))
  // La fouille se passe dans l'onglet Actions : on y va directement
  const search = async () => {
    if (!(await act(() => policePerson(p.id, 'frisk')))) return
    onClose()
    openAction('frisk')
  }
  const { can } = me
  const self = p.id === me.id
  return (
    <>
      {back}
      <div className="pl-person">
        <div className="pl-photo">{p.hasPhoto ? <img src={policePhotoUrl(p.id)} alt={`Photo d’identité de ${p.name}`} /> : <span>{p.name.slice(0, 1)}</span>}</div>
        <div>
          <h1>{p.name}</h1>
          <p>{[SEX[p.sex] || p.sex, `${p.age} ans`, p.nationality, `né(e) à ${p.birthplace}`].filter(Boolean).join(', ')}</p>
          <p>{p.phone || 'Pas de téléphone'}{p.job ? `, ${p.job.role} chez ${p.job.name}` : ', sans emploi'}</p>
          <div className="pl-tags">
            {p.wanted && <span className="dt-state is-red">Recherché : {p.wanted.reason}</span>}
            {p.cuffed && <span className="dt-state is-pending">Menotté</span>}
            {p.jail && <span className="dt-state is-pending">En cellule jusqu’à {hour(p.jail.endsAt)}</span>}
          </div>
        </div>
      </div>

      {!self && (
        <div className="dt-buttons">
          {p.cuffed
            ? <button type="button" className="dt-button" onClick={() => op('uncuff')}>Enlever les menottes</button>
            : !p.jail && <button type="button" className="dt-button" disabled={!home.cuffs} onClick={() => op('cuff')}>{home.cuffs ? `Menotter (${home.cuffs} sur toi)` : 'Pas de menottes sur toi'}</button>}
          {!p.jail && <button type="button" className="dt-button is-soft" onClick={search}>Fouiller</button>}
          <button type="button" className="dt-button is-soft" disabled={!can.record} onClick={() => setForm('fine')}>Amende</button>
          {p.jail
            ? <button type="button" className="dt-button is-soft" disabled={!can.jail} onClick={() => op('release')}>Libérer</button>
            : <button type="button" className="dt-button is-soft" disabled={!can.jail} onClick={() => setForm('jail')}>Mettre en cellule</button>}
          <button type="button" className="dt-button is-soft" disabled={!can.record} onClick={() => setForm('record')}>Écrire au casier</button>
          {p.wanted
            ? <button type="button" className="dt-button is-soft" disabled={!can.wanted} onClick={() => op('wanted', { on: false })}>Retirer l’avis</button>
            : <button type="button" className="dt-button is-soft" disabled={!can.wanted} onClick={() => setForm('wanted')}>Avis de recherche</button>}
        </div>
      )}
      {!self && !can.record && <p className="dt-note">Amendes, cellule et casier : à partir d’Officer. Avis de recherche : à partir de Detective.</p>}

      <Group title="Casier judiciaire">
        {!p.records.length && <p className="dt-note">Casier vierge.</p>}
        {p.records.map((r) => (
          <div key={r.id} className="dt-row">
            <span className="dt-row-text">
              <strong>{r.title}</strong>
              {r.detail && <small>{r.detail}</small>}
              <small>{r.kindLabel}, par {r.agent}, {when(r.at)}</small>
            </span>
            {r.minutes > 0 && <span className="dt-state">{r.minutes} min</span>}
            {r.amount > 0 && <span className={`dt-state ${r.paid === 'paid' ? 'is-paid' : r.paid === 'unpaid' ? 'is-pending' : ''}`}>{formatMoney(r.amount * 100)}{PAID[r.paid] || ''}</span>}
            {can.erase && !self && r.kind !== 'judgment' && <button type="button" className="dt-link is-red" onClick={() => send(() => policeErase(r.id))}>Effacer</button>}
          </div>
        ))}
      </Group>
      <Group title="Véhicules">
        {!p.vehicles.length && <p className="dt-note">Aucun véhicule à son nom.</p>}
        {p.vehicles.map((v) => (
          <div key={v.id} className="dt-row"><Plate>{v.plate}</Plate><span className="dt-row-text"><strong>{v.label}</strong></span></div>
        ))}
      </Group>
      {form && <PersonForm laws={home.laws || []} kind={form} person={p} me={me} onSend={op} onClose={() => setForm(null)} />}
    </>
  )
}

const KINDS = [{ id: 'arrest', label: 'Arrestation' }, { id: 'warning', label: 'Avertissement' }, { id: 'note', label: 'Note' }]
const FORMS = {
  fine: { title: 'Amende', send: 'Donner l’amende', reason: 'Motif', note: 'Elle arrive comme une facture. L’argent va sur le compte du VDPD.' },
  jail: { title: 'Mettre en cellule', send: 'Mettre en cellule', reason: 'Motif', note: 'Son panel et son téléphone sont bloqués pendant ce temps, qui continue même si ce joueur se déconnecte.' },
  record: { title: 'Écrire au casier', send: 'Écrire', reason: 'Titre', note: 'Une note reste entre agents et ne compte pas comme une condamnation.' },
  wanted: { title: 'Avis de recherche', send: 'Publier l’avis', reason: 'Motif', note: 'Visible par tous les agents dans le Fichier.' },
}
// Article du gouvernement : remplit le motif et la peine, que l'agent peut encore changer
function LawPicker({ laws, picked, onPick }) {
  const [query, setQuery] = useState('')
  const found = laws.filter((l) => matchLaw(l, query))
  return (
    <div className="pl-laws">
      {laws.length > 6 && <SearchField value={query} onChange={setQuery} placeholder="Chercher un article de loi" />}
      <div className="dt-list">
        {!found.length && <p className="dt-note">Aucun article trouvé.</p>}
        {found.map((l) => (
          <button key={l.id} type="button" className="dt-row is-button" aria-pressed={l.id === picked} onClick={() => onPick(l)}>
            <span className="dt-row-text"><strong>{l.number} {l.title}</strong><small>{lawPenalty(l)}</small></span>
            {l.id === picked && <Glyph name="check" />}
          </button>
        ))}
      </div>
    </div>
  )
}

function PersonForm({ laws, kind, person, me, onSend, onClose }) {
  const f = FORMS[kind]
  const [reason, setReason] = useState('')
  const [detail, setDetail] = useState('')
  const [amount, setAmount] = useState('')
  const [minutes, setMinutes] = useState(10)
  const [type, setType] = useState('arrest')
  const [article, setArticle] = useState(null)
  const articles = kind === 'fine' ? laws.filter((l) => l.fine > 0) : kind === 'jail' ? laws.filter((l) => l.jail > 0) : []
  const pick = (l) => {
    setArticle(l.id)
    setReason(`${l.number} ${l.title}`)
    if (kind === 'fine') setAmount(String(l.fine))
    else setMinutes(Math.min(me.jailMax, l.jail))
  }
  const quick = [5, 10, 15, 30, 60, 120, 180].filter((m) => m <= me.jailMax)
  const body = { fine: { amount: Number(amount), reason }, jail: { minutes, reason }, record: { kind: type, title: reason, detail }, wanted: { on: true, reason } }[kind]
  return (
    <Sheet label={f.title} onClose={onClose}>
      <div className="dt-sheet-body pl-form">
        <h2>{f.title}</h2>
        <p className="dt-muted">{person.name}</p>
        {kind === 'record' && <Segments options={KINDS} value={type} onChange={setType} />}
        {articles.length > 0 && <LawPicker laws={articles} picked={article} onPick={pick} />}
        {kind === 'jail' && (
          <>
            <div className="dt-row"><span className="dt-row-text">Durée en minutes</span><Amount value={minutes} min={1} max={me.jailMax} onChange={setMinutes} label="minutes" /></div>
            <div className="pl-quick">
              {quick.map((m) => <button key={m} type="button" className={m === minutes ? 'is-on' : ''} aria-pressed={m === minutes} onClick={() => setMinutes(m)}>{m < 60 ? `${m} min` : `${m / 60} h`}</button>)}
            </div>
          </>
        )}
        {kind === 'fine' && (
          <label className="dt-row"><span className="dt-row-text">Montant</span>
            <span className="dt-money"><input inputMode="numeric" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} />$</span>
          </label>
        )}
        <label className="pl-field"><span>{f.reason}</span><input value={reason} maxLength={kind === 'record' ? 80 : 200} onChange={(e) => setReason(e.target.value)} /></label>
        {kind === 'record' && <label className="pl-field"><span>Détails (facultatif)</span><textarea rows={3} maxLength={500} value={detail} onChange={(e) => setDetail(e.target.value)} /></label>}
        <p className="dt-note">{f.note}</p>
        <button type="button" className="dt-button is-full" disabled={!reason.trim() || (kind === 'fine' && !Number(amount))} onClick={() => onSend(kind, body)}>{f.send}</button>
      </div>
    </Sheet>
  )
}

/* ---------- Radio ---------- */

const RadioApp = ({ home }) => (
  <>
    <Head title="Radio">Canaux vocaux, codes radio et droits Miranda</Head>
    <RadioPanel miranda={home.miranda} codes={home.codes} />
  </>
)

/* ---------- Dépôt des saisies et casier personnel ---------- */

function ItemRow({ item, children, text }) {
  const [broken, setBroken] = useState(false)
  return (
    <div className="dt-row is-wrap">
      <span className="pl-item">{broken ? item.name.slice(0, 1) : <img src={itemIconUrl(item.itemId)} alt="" loading="lazy" onError={() => setBroken(true)} />}</span>
      <span className="dt-row-text"><strong>{what(item)}</strong>{text && <small>{text}</small>}</span>
      {children}
    </div>
  )
}

function DepotApp({ app, run, me }) {
  const [depot, setDepot] = useState(null)
  const [error, setError] = useState('')
  const [picked, setPicked] = useState(null) // { item, to: 'evidence' | 'in' | 'out' }
  const [tab, setTab] = useState('stored')
  useEffect(() => {
    policeDepot().then(setDepot).catch((e) => setError(e.message))
  }, [])
  if (error) return <Empty title={error} />
  if (!depot) return <p className="dt-note">Chargement…</p>
  const send = async (fn) => {
    const out = await run(fn)
    if (out?.depot) {
      setDepot(out.depot)
      setPicked(null)
    }
  }
  const settle = (e, op) => send(() => policeEvidence(e.id, op))
  // Une seule pièce : pas de quantité à demander
  const move = (item, to) => (item.stackable && item.quantity > 1 ? setPicked({ item, to }) : send(() => policeLocker(to, item.id, 1)))
  const { can } = me
  const pockets = (label, onPick) => (
    <Group title="Sur moi">
      {!depot.pockets.length && <p className="dt-note">Ton inventaire est vide.</p>}
      {depot.pockets.map((i) => <ItemRow key={i.id} item={i}><button type="button" className="dt-link" onClick={() => onPick(i)}>{label}</button></ItemRow>)}
    </Group>
  )
  const dialog = picked && <MoveSheet {...picked} onClose={() => setPicked(null)} onSend={(body) => send(() => (picked.to === 'evidence' ? policeDeposit({ slotId: picked.item.id, ...body }) : policeLocker(picked.to, picked.item.id, body.quantity)))} />

  if (app === 'locker') {
    const { locker } = depot
    return (
      <>
        <Head title="Mon casier">{(locker.weight / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg sur {locker.maxWeight / 1000} kg. Tes affaires au poste, visibles de toi seul.</Head>
        <div className="dt-gauge"><i style={{ width: `${Math.min(100, (locker.weight / locker.maxWeight) * 100)}%` }} /></div>
        <div className="dt-sale">
          <Group title="Dans le casier">
            {!locker.items.length && <p className="dt-note">Ton casier est vide.</p>}
            {locker.items.map((i) => <ItemRow key={i.id} item={i}><button type="button" className="dt-link" onClick={() => move(i, 'out')}>Reprendre</button></ItemRow>)}
          </Group>
          {pockets('Ranger', (i) => move(i, 'in'))}
        </div>
        {dialog}
      </>
    )
  }
  return (
    <>
      <Head title="Saisies">{plural(depot.items.length, 'objet')} au dépôt</Head>
      <div className="dt-tools"><Segments value={tab} onChange={setTab} options={[{ id: 'stored', label: 'Au dépôt' }, { id: 'add', label: 'Déposer' }, { id: 'history', label: 'Historique' }]} /></div>
      {tab === 'stored' && (
        <Group note="Rendre ou sortir une saisie : à partir de Sergeant. Détruire ou verser l’argent : à partir de Lieutenant.">
          {!depot.items.length && <p className="dt-note">Le dépôt est vide.</p>}
          {depot.items.map((e) => (
            <ItemRow key={e.id} item={e} text={`${e.suspect ? `Pris à ${e.suspect}, ` : ''}par ${e.agent}, ${when(e.at)}${e.note ? `. ${e.note}` : ''}`}>
              {can.evidence_out && e.suspectId && <button type="button" className="dt-link" onClick={() => settle(e, 'return')}>Rendre</button>}
              {can.evidence_out && <button type="button" className="dt-link" onClick={() => settle(e, 'take')}>Sortir</button>}
              {can.evidence_destroy && (e.cash
                ? <button type="button" className="dt-link" onClick={() => settle(e, 'bank')}>Verser au compte</button>
                : <button type="button" className="dt-link is-red" onClick={() => settle(e, 'destroy')}>Détruire</button>)}
            </ItemRow>
          ))}
        </Group>
      )}
      {tab === 'add' && pockets('Déposer', (item) => setPicked({ item, to: 'evidence' }))}
      {tab === 'history' && (
        <Group>
          {!depot.history.length && <p className="dt-note">Rien n’est encore sorti du dépôt.</p>}
          {depot.history.map((e) => (
            <ItemRow key={e.id} item={e} text={`${e.suspect ? `Pris à ${e.suspect}. ` : ''}Par ${e.fateBy}, ${when(e.fateAt)}`}><span className="dt-state">{e.fateLabel}</span></ItemRow>
          ))}
        </Group>
      )}
      {dialog}
    </>
  )
}

function MoveSheet({ item, to, onClose, onSend }) {
  const [quantity, setQuantity] = useState(item.quantity)
  const [suspect, setSuspect] = useState(null)
  const [note, setNote] = useState('')
  const title = { evidence: 'Déposer une saisie', in: 'Ranger dans le casier', out: 'Reprendre du casier' }[to]
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="dt-sheet-body pl-form">
        <h2>{title}</h2>
        <p className="dt-muted">{item.name}</p>
        {item.stackable && item.quantity > 1 && <div className="dt-row"><span className="dt-row-text">{item.cash ? 'Montant en $' : 'Quantité'}</span><Amount value={quantity} max={item.quantity} onChange={setQuantity} label={item.name} /></div>}
        {to === 'evidence' && (
          <>
            <BuyerField picked={suspect} onPick={setSuspect} placeholder="Suspect (facultatif)" />
            <label className="pl-field"><span>Note (facultatif)</span><input value={note} maxLength={160} onChange={(e) => setNote(e.target.value)} /></label>
          </>
        )}
        <button type="button" className="dt-button is-full" onClick={() => onSend({ quantity, suspectId: suspect?.id, note })}>{to === 'evidence' ? 'Déposer' : to === 'in' ? 'Ranger' : 'Reprendre'}</button>
      </div>
    </Sheet>
  )
}

/* ---------- Cellules ---------- */

function CellsApp({ home, act, me, openPerson }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const now = Date.now() + home.offset
  return (
    <>
      <Head title="Cellules">Pour mettre quelqu’un en cellule, ouvre sa fiche dans le Fichier.</Head>
      <Group title="En cellule">
        {!home.cells.length && <p className="dt-note">Les cellules sont vides.</p>}
        {home.cells.map((c) => (
          <div key={c.id} className="dt-row">
            <span className="dt-row-text"><strong>{c.name}</strong><small>{c.reason}. Par {c.agent}</small></span>
            <span className="dt-eta">{c.endsAt > now ? left(c.endsAt - now) : 'Terminé'}</span>
            {me.can.jail && <button type="button" className="dt-link" onClick={() => act(() => policePerson(c.id, 'release'))}>Libérer</button>}
          </div>
        ))}
      </Group>
      <Group title="Menottés" note="Les menottes tombent seules après 45 minutes.">
        {!home.cuffed.length && <p className="dt-note">Personne n’est menotté.</p>}
        {home.cuffed.map((c) => (
          <button key={c.id} type="button" className="dt-row is-button" onClick={() => openPerson(c.id)}>
            <span className="dt-row-text"><strong>{c.name}</strong><small>Par {c.agent}, à {hour(c.at)}</small></span>
            <Glyph name="chevron" />
          </button>
        ))}
      </Group>
    </>
  )
}

/* ---------- Traçage ---------- */

function TraceApp({ home, act, me }) {
  const [number, setNumber] = useState('')
  const now = Date.now() + home.offset
  const STATUS = { asked: 'Recherche du signal', active: 'Signal trouvé', lost: 'Signal perdu', ended: 'Terminé' }
  const busy = home.traces.some((t) => ['asked', 'active'].includes(t.status))
  return (
    <>
      <Head title="Traçage">Localiser un téléphone portable par son numéro</Head>
      {me.can.trace ? (
        <Group note="Le suivi se fait en direct sur la carte de GTA 6 : la personne reçoit une consigne hors RP pour te partager sa position dans le jeu.">
          <form className="dt-row" onSubmit={(e) => {
            e.preventDefault()
            act(() => policeTrace(number)).then((out) => out && setNumber(''))
          }}>
            <span className="dt-row-text">Numéro</span>
            <input className="dt-input" inputMode="tel" value={number} placeholder="555-1234" maxLength={8} aria-label="Numéro à tracer" onChange={(e) => setNumber(e.target.value.replace(/[^\d-]/g, ''))} />
            <button type="submit" className="dt-button" disabled={busy || number.replace(/\D/g, '').length < 4}>Tracer</button>
          </form>
        </Group>
      ) : <Empty title="À partir de Detective">Demande à un collègue du bon grade de tracer le numéro.</Empty>}
      {home.traces.map((t) => (
        <Group key={t.id} title={t.number}>
          <div className="dt-row">
            <span className="dt-row-text">
              <strong>{STATUS[t.status]}</strong>
              {t.status === 'active' && <small>Suis <b>{t.follow}</b> sur la carte de GTA 6. C’est une information hors RP : ton personnage voit seulement le signal du téléphone.</small>}
              {t.status === 'asked' && <small>En attente du partage de position.</small>}
              {t.status === 'lost' && <small>Le téléphone est éteint ou hors réseau.</small>}
            </span>
            {['asked', 'active'].includes(t.status) && (
              <>
                <span className="dt-eta">{left(t.expiresAt - now)}</span>
                <button type="button" className="dt-link is-red" onClick={() => act(() => policeTraceOp(t.id, 'stop'))}>Arrêter</button>
              </>
            )}
          </div>
        </Group>
      ))}
    </>
  )
}

/* ---------- Agents ---------- */

function OfficersApp({ home, act, me }) {
  const duty = home.team.filter((a) => a.onDuty).length
  return (
    <>
      <Head title="Agents">{plural(home.team.length, 'agent')}, {duty} en jeu. Tu es {me.label}.</Head>
      <Group note={me.can.ranks ? 'Tu peux donner les grades en dessous du tien.' : 'Les grades sont donnés à partir de Captain.'}>
        {home.team.map((a) => {
          const editable = me.can.ranks && a.id !== me.id && a.level < me.level
          return (
            <div key={a.id} className="dt-row">
              <span className="dt-face">{a.name.slice(0, 1)}</span>
              <span className="dt-row-text"><strong>{a.name}</strong><small>{a.onDuty ? 'En jeu' : 'Hors du jeu'}</small></span>
              {editable ? (
                <span className="dt-select">
                  <select value={a.rank} aria-label={`Grade de ${a.name}`} onChange={(e) => act(() => policeRank(a.id, e.target.value))}>
                    {home.ranks.filter((r, level) => r.id === a.rank || level < me.level).map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                  </select>
                </span>
              ) : <span className="dt-state">{a.label}</span>}
            </div>
          )
        })}
      </Group>
    </>
  )
}

/* ---------- Compte bancaire ---------- */

function AccountApp({ home, act, run, me, companyId }) {
  const [to, setTo] = useState(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [turn, setTurn] = useState(0) // le solde se relit après un virement
  const pay = async () => {
    const out = await act(() => policeTransfer({ targetId: to.id, amount: Number(amount), note }))
    if (!out) return
    setTo(null)
    setAmount('')
    setNote('')
    setTurn(turn + 1)
  }
  return (
    <CashApp key={turn} title="Compte du VDPD" companyId={companyId} run={run} read={tradeCash} move={tradeCashMove}
      text={`Numéro de compte ${home.account.number}. Il reçoit les amendes et les virements, et paie l’équipement.`}>
      {me.can.account && (
        <Group title="Virement depuis le compte" note="Vers le compte Buckme courant d’un joueur : salaire, prime, remboursement.">
          <BuyerField picked={to} onPick={setTo} placeholder="Nom du joueur" />
          {to && (
            <>
              <label className="dt-row"><span className="dt-row-text">Montant</span>
                <span className="dt-money"><input inputMode="numeric" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} />$</span>
              </label>
              <label className="dt-row"><span className="dt-row-text">Motif</span><input className="dt-input" value={note} maxLength={80} placeholder="Facultatif" onChange={(e) => setNote(e.target.value)} /></label>
              <div className="dt-row"><button type="button" className="dt-button is-full" disabled={!Number(amount)} onClick={pay}>Envoyer</button></div>
            </>
          )}
        </Group>
      )}
    </CashApp>
  )
}
