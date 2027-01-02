import { useCallback, useEffect, useMemo, useState } from 'react'
import { avatarDataUrl } from '../../apps/Settings/avatar'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Avatar, ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { staffNpc, staffNpcAct, staffNpcs } from '../panelApi'
import NumbersCard from './NumbersCard'
import { useStaff } from './staffContext'
import { formatWhen } from './staffText'
import './StaffNpcs.css'

/* =========================================
   STAFF → PNJ DE LEONIDA
   Le staff choisit COMBIEN d'habitants sont actifs, jamais lesquels : le tirage suit les
   entreprises créées. Lecture : Modérateur ; actions : Resp. staff et Admin.
   Règles : AfterBot src/npc/. Les clients de la drogue ont leur propre nombre.
   ========================================= */

const VIEWS = [
  { id: 'overview', label: 'Vue d’ensemble' },
  { id: 'people', label: 'Habitants' },
  { id: 'companies', label: 'Entreprises' },
  { id: 'register', label: 'État civil' },
  { id: 'settings', label: 'Réglages' },
]
const FILTERS = [
  { id: 'active', label: 'Actifs', test: (p) => p.active },
  { id: 'jobs', label: 'Chez un joueur', test: (p) => p.active && p.atPlayer },
  { id: 'waiting', label: 'En attente', test: (p) => p.kind === 'resident' && !p.active },
  { id: 'street', label: 'Réservés à la drogue', test: (p) => p.kind === 'street' },
]
const SHOWN = 60
const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const Face = ({ p, size = 44 }) => <Avatar src={avatarDataUrl(p.avatar)} name={p.name} size={size} />

export default function StaffNpcs({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const { route } = useStaff()
  const [view, setView] = useState(route.hit ? 'settings' : 'overview')
  const [open, setOpen] = useState(null) // fiche ouverte (id)
  const [asking, setAsking] = useState(null) // confirmation : { title, text, label, op, body }

  const load = useCallback(() => {
    staffNpcs()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>

  const act = async (op, body) => {
    const out = await staffNpcAct(op, body)
    setData(out)
    onToast(out.message)
    return out
  }
  const quick = (op, body) => act(op, body).catch((e) => onToast(e.message))

  return (
    <>
      <nav className="pn-fiche-tabs" aria-label="PNJ">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" className={`pn-fiche-tab ${view === v.id ? 'is-active' : ''}`} aria-current={view === v.id ? 'page' : undefined} onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
      </nav>
      <div className="pn-fiche-panel">
        {view === 'overview' && <Overview data={data} can={can} quick={quick} />}
        {view === 'people' && <People data={data} can={can} quick={quick} onOpen={setOpen} />}
        {view === 'companies' && <Firms data={data} can={can} act={act} onAsk={setAsking} />}
        {view === 'register' && <Register list={data.register} />}
        {view === 'settings' && (
          <NumbersCard theme="npcs" icon="hourglass" title="Rythme et plafonds" text="S’applique tout de suite. Le plafond évite qu’un commerce vive seulement des PNJ." list={data.settings} can={can.company}
            send={(values) => staffNpcAct('settings', { values })} onToast={onToast} onSaved={load} />
        )}
      </div>
      {open && <Sheet key={open} id={open} data={data} can={can} act={act} onOpen={setOpen} onAsk={setAsking} onClose={() => setOpen(null)} />}
      {asking && (
        <ConfirmDialog title={asking.title} tone="danger" confirmLabel={asking.label} onClose={() => setAsking(null)}
          onConfirm={async () => {
            await act(asking.op, asking.body)
            setAsking(null)
            setOpen(null)
          }}>
          <p>{asking.text}</p>
        </ConfirmDialog>
      )}
    </>
  )
}

/* ---------- Vue d'ensemble ---------- */

function Overview({ data, can, quick }) {
  const { residents, street, money, report } = data
  const [busy, setBusy] = useState(false)
  const state = data.paused ? ['En pause', 'is-warn'] : data.running ? ['En ville en ce moment', 'is-good'] : ['Pas encore l’heure des sorties', 'is-dim']
  const waiting = residents.target - residents.active
  const send = async (op, body) => {
    setBusy(true)
    await quick(op, body)
    setBusy(false)
  }
  return (
    <>
      <section className="pn-staff-card">
        <header>
          <h3><Icon name="users" size={20} /> Habitants actifs</h3>
          <span className={`pn-badge ${state[1]}`}>{state[0]}</span>
        </header>
        {can.company ? (
          <Counter group={residents} label="Nombre d’habitants actifs" busy={busy} onSend={(count) => send('target', { count })}>
            <button type="button" className="pn-mini" disabled={busy} onClick={() => send('pause', { on: !data.paused })}>{data.paused ? 'Relancer les PNJ' : 'Tout mettre en pause'}</button>
          </Counter>
        ) : (
          <>
            <Counter group={residents} />
            <p className="pn-muted pn-staff-hint">Seul un Resp. staff ou un Admin peut changer ce nombre.</p>
          </>
        )}
        <p className="pn-muted pn-staff-hint">
          Ils sont tirés au hasard selon les entreprises créées par les joueurs. {residents.eligible} habitants ont un secteur ouvert aujourd’hui.
          {waiting > 0 && ` ${waiting} attendent qu’un nouveau secteur ouvre.`}
        </p>
      </section>

      {can.company && (
        <section className="pn-staff-card">
          <header><h3><Icon name="pin" size={20} /> Clients de la drogue</h3></header>
          <Counter group={street} label="Nombre de clients de la drogue actifs" busy={busy} onSend={(count) => send('street-target', { count })} />
          <p className="pn-muted pn-staff-hint">
            {street.target > 0
              ? 'Chaque vente de rue est payée par un vrai PNJ, avec son argent. Personne n’achète en dehors de leurs heures ou pendant une pause.'
              : 'À 0, la vente de rue garde l’ancien système : des clients anonymes, et de l’argent créé à chaque vente.'}
          </p>
        </section>
      )}

      {report.alerts.map((a) => (
        <p key={a} className="pn-staff-warning"><Icon name="warning" size={18} /> {a}</p>
      ))}

      <section className="pn-staff-card">
        <header><h3><Icon name="briefcase" size={20} /> Secteurs ouverts</h3></header>
        {!data.sectors.length && <p className="pn-muted">Aucune entreprise de joueur ne vend aux habitants pour l’instant : personne ne peut s’activer.</p>}
        <dl className="pn-staff-facts">
          {data.sectors.map((s) => (
            <Fact key={s.id} label={s.name} value={`${s.customers} client${s.customers > 1 ? 's' : ''}`} />
          ))}
        </dl>
      </section>

      <section className="pn-staff-card">
        <header><h3><Icon name="cash" size={20} /> L’argent des PNJ</h3></header>
        <dl className="pn-staff-facts">
          <Fact label="Réserve" value={formatMoney(money.reserve)} />
          <Fact label="Sur les habitants" value={formatMoney(money.people)} />
          <Fact label="Sur leurs comptes en banque" value={`${formatMoney(money.bank)} (${data.accounts} comptes)`} />
          <Fact label="Dans leurs entreprises" value={formatMoney(money.companies)} />
          <Fact label="Total" value={formatMoney(money.reserve + money.people + money.bank + money.companies)} />
        </dl>
        <p className="pn-muted pn-staff-hint">Somme de départ : {formatMoney(money.start)}, versée une seule fois. Rien n’est créé ensuite.</p>
      </section>

      <section className="pn-staff-card">
        <header><h3><Icon name="history" size={20} /> Bilan des {report.days} derniers jours</h3></header>
        <dl className="pn-staff-facts">
          <Fact label="Dépensé chez les joueurs" value={`${formatMoney(report.out)} en ${report.purchases} achats`} />
          {report.drugs && <Fact label="Dépensé en drogue" value={`${formatMoney(report.drugs.a)} en ${report.drugs.n} achats`} />}
          {report.drugs && <Fact label="Revenu par les imports illégaux et les contacts" value={formatMoney(report.contraband)} />}
          <Fact label="Dont taxe pour l’État" value={formatMoney(report.tax)} />
          <Fact label="Impôt sur leur salaire, pour l’État" value={formatMoney(report.incomeTax)} />
          <Fact label="Aides reçues de l’État" value={formatMoney(report.relief)} />
          <Fact label="Rendu par les patrons (paie des employés PNJ)" value={formatMoney(report.shopWages)} />
          <Fact label="Revenu par le grossiste et les fournisseurs" value={formatMoney(report.wholesale)} />
          <Fact label="Salaires entre PNJ" value={formatMoney(report.wages)} />
          <Fact label="Loyer, énergie et vie courante entre PNJ" value={formatMoney(report.living)} />
        </dl>
        {report.shops.length > 0 && (
          <div className="pn-street-table">
            <table>
              <thead><tr><th>Entreprise</th><th>7 jours</th><th>30 jours</th></tr></thead>
              <tbody>
                {report.shops.map((s) => (
                  <tr key={s.id}><td>{s.name}</td><td>{formatMoney(s.week)}</td><td>{formatMoney(s.total)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}

// Combien d'actifs dans un groupe ; sans onSend, lecture seule
function Counter({ group, label, busy, onSend, children }) {
  const [count, setCount] = useState(group.target)
  return (
    <>
      <div className="pn-npc-count">
        <strong>{group.active}</strong>
        <span>sur {group.total}</span>
      </div>
      {onSend && (
        <>
          <input className="pn-npc-range" type="range" min="0" max={group.total} value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label={label} />
          <div className="pn-staff-buttons pn-npc-set">
            <input className="pn-input" type="number" min="0" max={group.total} value={count} onChange={(e) => setCount(e.target.value === '' ? '' : Number(e.target.value))} aria-label={`${label}, nombre exact`} />
            <button type="button" className="pn-mini" disabled={busy || count === '' || count === group.target} onClick={() => onSend(count)}>Activer ce nombre</button>
            {children}
          </div>
        </>
      )}
    </>
  )
}

const Fact = ({ label, value }) => (
  <>
    <dt>{label}</dt>
    <dd>{value}</dd>
  </>
)

/* ---------- Habitants ---------- */

function People({ data, can, quick, onOpen }) {
  const [filter, setFilter] = useState('active')
  const [query, setQuery] = useState('')
  const [all, setAll] = useState(false)
  const words = plain(query.trim())
  const list = useMemo(() => {
    const test = FILTERS.find((f) => f.id === filter).test
    // Une recherche regarde tout le monde
    return data.people.filter((p) => (words ? plain(`${p.name} ${p.job} ${p.company} ${p.district}`).includes(words) : test(p)))
  }, [data.people, filter, words])
  const shown = all ? list : list.slice(0, SHOWN)
  const missing = [
    { kind: 'resident', label: 'un habitant', on: data.residents.total < data.residents.max },
    { kind: 'street', label: 'un client de la drogue', on: data.street.total < data.street.max },
  ].filter((m) => m.on)
  return (
    <section className="pn-staff-card">
      <label className="pn-search">
        <Icon name="search" size={18} />
        <input className="pn-input" type="search" value={query} placeholder="Nom, métier, entreprise ou quartier" onChange={(e) => setQuery(e.target.value)} />
      </label>
      {!words && (
        <div className="pn-segment-row pn-npc-filters">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className="pn-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label} ({data.people.filter(f.test).length})
            </button>
          ))}
        </div>
      )}
      {!list.length && <p className="pn-muted">Personne ici pour l’instant.</p>}
      <ul className="pn-player-list pn-npc-list">
        {shown.map((p) => (
          <li key={p.id}>
            <button type="button" className="pn-player-row" onClick={() => onOpen(p.id)}>
              <Face p={p} />
              <span className="pn-player-names">
                <strong>{p.name}</strong>
                <small>{p.job}, {p.company}</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          </li>
        ))}
      </ul>
      <div className="pn-staff-buttons pn-staff-buttons-top">
        {list.length > shown.length && <button type="button" className="pn-mini" onClick={() => setAll(true)}>Afficher les {list.length}</button>}
        {can.company && missing.map((m) => (
          <button key={m.kind} type="button" className="pn-mini" onClick={() => quick('add', { kind: m.kind })}><Icon name="plus" size={15} /> Ajouter {m.label}</button>
        ))}
      </div>
    </section>
  )
}

/* ---------- Fiche ---------- */

function Sheet({ id, data, can, act, onOpen, onAsk, onClose }) {
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const load = useCallback(() => {
    staffNpc(id)
      .then(setP)
      .catch((e) => setError(e.message))
  }, [id])
  useEffect(load, [load])
  const save = async () => {
    try {
      await act('edit', { id, ...form, salary: Number(form.salary) })
      setForm(null)
      setError('')
      load()
    } catch (e) {
      setError(e.message)
    }
  }
  const field = (key, label, props = {}) => (
    <label className="pn-input-wrap">
      <span className="pn-input-label">{label}</span>
      <input className="pn-input" value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} {...props} />
    </label>
  )
  const edit = () => setForm({ firstName: p.firstName, lastName: p.lastName, job: p.job, district: p.district, salary: Math.round(p.salary / 100) })
  const footer = p && can.company && (form ? (
    <>
      <button type="button" className="pn-ghost-button" onClick={() => setForm(null)}>Annuler</button>
      <button type="button" className="pn-button" onClick={save}>Enregistrer</button>
    </>
  ) : (
    <>
      <button type="button" className="pn-mini is-danger" onClick={() => onAsk({ title: `Supprimer ${p.name} ?`, text: 'Ce PNJ quitte Leonida pour toujours. Son argent retourne dans la réserve.', label: 'Supprimer', op: 'remove', body: { id } })}>Supprimer</button>
      <button type="button" className="pn-mini" onClick={() => onAsk({ title: `Remplacer ${p.name} ?`, text: 'Une nouvelle identité, tirée au hasard, prend sa place. Son argent retourne dans la réserve.', label: 'Remplacer', op: 'replace', body: { id } })}>Remplacer</button>
      <button type="button" className="pn-mini" onClick={edit}>Modifier</button>
    </>
  ))
  return (
    <Dialog title={p?.name || 'PNJ'} icon="user" wide onClose={onClose} footer={footer || undefined}>
      {error && <p className="pn-dialog-error" role="alert">{error}</p>}
      {!p && !error && <p className="pn-loading">Chargement…</p>}
      {p && form && (
        <div className="pn-npc-form">
          {field('firstName', 'Prénom', { maxLength: 20 })}
          {field('lastName', 'Nom', { maxLength: 20 })}
          {field('job', 'Métier', { maxLength: 40 })}
          {field('salary', 'Salaire par jour ($)', { type: 'number', min: 20, max: 500 })}
          <label className="pn-input-wrap">
            <span className="pn-input-label">Quartier</span>
            <select className="pn-input" value={form.district} onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}>
              {data.districts.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
        </div>
      )}
      {p && !form && (
        <>
          <div className="pn-npc-head">
            <Face p={p} size={76} />
            <div>
              <p>{p.job}, {p.company}</p>
              <p className="pn-muted">{p.age} ans, {p.district}</p>
              <div className="pn-staff-badges">
                <span className={`pn-badge ${p.active ? 'is-good' : 'is-dim'}`}>{p.active ? 'Actif' : 'En attente'}</span>
                {p.atPlayer && <span className="pn-badge">Travaille chez un joueur</span>}
                {p.sick && <span className="pn-badge is-warn">Malade</span>}
              </div>
            </div>
          </div>
          <dl className="pn-staff-facts">
            <Fact label="Argent liquide" value={formatMoney(p.wallet)} />
            <Fact label="Banque" value={p.bankStatus ? `${formatMoney(p.bank)}${p.bankStatus === 'frozen' ? ', compte gelé' : ''}` : 'Pas de compte'} />
            {p.partner && <Fact label={p.partner.married ? 'Mariage avec' : 'En couple avec'} value={<button type="button" className="pn-link" onClick={() => onOpen(p.partner.id)}>{p.partner.name}</button>} />}
            {p.children.length > 0 && <Fact label="Enfants" value={p.children.map((c) => `${c.name}, ${c.age ? `${c.age} an${c.age > 1 ? 's' : ''}` : 'bébé'}`).join(' · ')} />}
            <Fact label="Salaire" value={`${formatMoney(p.salary)} par jour`} />
            <Fact label="Caractère" value={p.personality} />
            <Fact label="Loisirs" value={p.hobbies.join(', ')} />
            <Fact label="Fréquente" value={p.sectors.join(', ')} />
            {p.habit && <Fact label="Drogue" value={`${p.habit.item}, ${p.habit.perWeek} fois par semaine, à ${p.habit.district}`} />}
          </dl>
          {p.circle.length > 0 && (
            <div className="pn-segment-row pn-npc-filters">
              <span className="pn-muted">Ses proches :</span>
              {p.circle.map((f) => <button key={f.id} type="button" className="pn-link" onClick={() => onOpen(f.id)}>{f.name}</button>)}
            </div>
          )}
          <h3 className="pn-npc-title">Dernières nouvelles</h3>
          {!p.events.length && <p className="pn-muted">Rien pour l’instant.</p>}
          <ul className="pn-company-logs">
            {p.events.map((e) => (
              <li key={e.id}>
                <span className="pn-company-log-when">{formatWhen(e.at)}</span>
                <span>
                  <strong>{e.text}</strong>
                  {e.amount !== 0 && <small>{formatMoney(e.amount)}</small>}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  )
}

/* ---------- État civil ---------- */

const Register = ({ list }) => (
  <section className="pn-staff-card">
    <header><h3><Icon name="history" size={20} /> Couples, naissances, décès et arrivées</h3></header>
    {!list.length && <p className="pn-muted">Rien pour l’instant. Ces événements arrivent le matin, avec les salaires.</p>}
    <ul className="pn-company-logs">
      {list.map((r) => (
        <li key={r.id}>
          <span className="pn-company-log-when">{formatWhen(r.at)}</span>
          <strong>{r.text}</strong>
        </li>
      ))}
    </ul>
  </section>
)

/* ---------- Entreprises des PNJ ---------- */

function Firms({ data, can, act, onAsk }) {
  const [renaming, setRenaming] = useState(null) // { id, name }
  const [error, setError] = useState('')
  const rename = async () => {
    try {
      await act('firm-rename', renaming)
      setRenaming(null)
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <section className="pn-staff-card">
      <header><h3><Icon name="building" size={20} /> Entreprises des PNJ ({data.companies.length})</h3></header>
      <p className="pn-muted">Elles emploient les habitants et touchent l’argent du grossiste. Aucun joueur ne peut les reprendre.</p>
      <ul className="pn-staff-items pn-npc-firms">
        {data.companies.map((c) => (
          <li key={c.id}>
            <span className="pn-player-names">
              <strong>{c.name}</strong>
              <small>{c.trade}, {c.staff} employés</small>
              <small>{formatMoney(c.cash)}{c.loan > 0 ? `, doit ${formatMoney(c.loan)} à la banque` : ''}</small>
              {c.state === 'trouble' && <small className="pn-npc-crisis">En difficulté : {formatMoney(c.raised)} sur {formatMoney(c.need)}, avant le {formatWhen(c.until)}</small>}
              {c.state === 'closed' && <small className="pn-npc-crisis">En faillite, reprise le {formatWhen(c.until)}</small>}
            </span>
            {can.company && (
              <span className="pn-npc-firm-actions">
                <button type="button" className="pn-mini" onClick={() => setRenaming({ id: c.id, name: c.name })}>Renommer</button>
                <button type="button" className="pn-mini is-danger" aria-label={`Supprimer ${c.name}`}
                  onClick={() => onAsk({ title: `Supprimer ${c.name} ?`, text: 'Elle disparaît pour toujours. Ses employés retrouvent du travail ailleurs et sa caisse retourne dans la réserve.', label: 'Supprimer', op: 'firm-remove', body: { id: c.id } })}>
                  <Icon name="trash" size={15} />
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {renaming && (
        <Dialog title="Renommer l’entreprise" icon="building" onClose={() => { setRenaming(null); setError('') }} footer={<button type="button" className="pn-button" onClick={rename}>Enregistrer</button>}>
          <input className="pn-input" maxLength={40} value={renaming.name} onChange={(e) => setRenaming((r) => ({ ...r, name: e.target.value }))} aria-label="Nom de l’entreprise" />
          {error && <p className="pn-dialog-error" role="alert">{error}</p>}
        </Dialog>
      )}
    </section>
  )
}
