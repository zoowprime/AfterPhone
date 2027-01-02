import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { govAsk, govPublic, govWithdraw } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import Election from './Election'
import LawDocument from './LawDocument'
import { lawPenalty, matchLaw } from './laws'
import './GovernmentPanel.css'

/* =========================================
   ACTIONS → GOUVERNEMENT (tout le monde)
   Lois par code, annonces officielles, élections (Election.jsx), demande de licence d'entreprise, bilan de l'argent public, gouvernement en place.
   La tablette des membres : tablet/GovApps.jsx. Règles : AfterBot src/government/.
   ========================================= */

const TABS = [
  { id: 'laws', label: 'Lois', icon: 'gavel' },
  { id: 'news', label: 'Annonces', icon: 'sound' },
  { id: 'election', label: 'Élections', icon: 'star' },
  { id: 'licence', label: 'Licences', icon: 'briefcase' },
  { id: 'money', label: 'Budget', icon: 'cash' },
  { id: 'team', label: 'Équipe', icon: 'users' },
]

export default function GovernmentPanel({ params, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(params?.tab || 'laws')
  const load = useCallback(() => {
    govPublic().then(setData).catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const act = async (fn) => {
    const out = await fn()
    setData(out.view)
    onToast(out.message)
  }
  return (
    <div className="pn-gov">
      <nav className="pn-staff-tabs" aria-label="Sections du gouvernement">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`pn-staff-tab ${tab === t.id ? 'is-active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} size={18} /> {t.label}
          </button>
        ))}
      </nav>
      {tab === 'laws' && <Laws data={data} />}
      {tab === 'news' && <News news={data.news} />}
      {tab === 'election' && <Election data={data} act={act} onToast={onToast} />}
      {tab === 'licence' && <Licence data={data} act={act} onToast={onToast} />}
      {tab === 'money' && <Accounts a={data.accounts} />}
      {tab === 'team' && <Team data={data} />}
    </div>
  )
}

function Laws({ data }) {
  const [query, setQuery] = useState('')
  const [code, setCode] = useState('')
  const [old, setOld] = useState(false)
  const [reading, setReading] = useState(null)
  const source = old ? data.past : data.laws
  const list = source.filter((l) => (!code || l.code === code) && matchLaw(l, query))
  return (
    <section className="pn-staff-card">
      <label className="pn-search">
        <Icon name="search" size={18} />
        <input className="pn-input" type="search" value={query} placeholder="Chercher une loi : vol, vitesse, P-3" aria-label="Chercher une loi" onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="pn-gov-filters">
        <button type="button" className={`pn-mini ${code ? '' : 'is-on'}`} aria-pressed={!code} onClick={() => setCode('')}>Toutes</button>
        {data.codes.map((c) => <button key={c.id} type="button" className={`pn-mini ${code === c.id ? 'is-on' : ''}`} aria-pressed={code === c.id} onClick={() => setCode(c.id)}>{c.label}</button>)}
        {data.past.length > 0 && <button type="button" className={`pn-mini ${old ? 'is-on' : ''}`} aria-pressed={old} onClick={() => setOld(!old)}>Anciennes lois</button>}
      </div>
      {!list.length && <p className="pn-muted pn-empty-line">{source.length ? 'Aucune loi trouvée.' : 'Aucune loi en vigueur pour l’instant.'}</p>}
      <ul className="pn-gov-laws">
        {list.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => setReading(l)}>
              <b>{l.number}</b>
              <span><strong>{l.title}</strong><small>{l.codeLabel}{lawPenalty(l) ? `. ${lawPenalty(l)}` : ''}</small></span>
              <Icon name="chevron" size={16} />
            </button>
          </li>
        ))}
      </ul>
      {reading && <Dialog title={`Loi ${reading.number}`} icon="gavel" wide onClose={() => setReading(null)}><LawDocument l={reading} /></Dialog>}
    </section>
  )
}

function News({ news }) {
  if (!news.length) return <section className="pn-staff-card"><p className="pn-muted pn-empty-line">Aucune annonce pour l’instant.</p></section>
  return news.map((n) => (
    <article key={n.id} className={`pn-staff-card pn-gov-news is-${n.kind}`}>
      <h3>{n.title}</h3>
      <p>{n.body}</p>
      <small className="pn-muted">{n.author ? `${n.author}, ` : ''}{formatWhen(n.at)}</small>
    </article>
  ))
}

const TONE = { accepted: 'is-good', refused: 'is-danger' }
function Licence({ data, act, onToast }) {
  const [name, setName] = useState('')
  const [sector, setSector] = useState('')
  const [project, setProject] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [leaving, setLeaving] = useState(null)
  const waiting = data.requests.some((r) => r.status === 'pending')
  const why = !data.name ? 'Il n’y a pas encore de gouvernement en ville. En attendant, demande au staff.' : data.hasJob ? 'Tu travailles déjà dans une entreprise : quitte-la avant d’en ouvrir une.' : waiting ? 'Ta demande est en attente. Le gouvernement te répond en message privé.' : ''
  const send = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await act(() => govAsk({ name, sector, project }))
      setName('')
      setProject('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <section className="pn-staff-card">
        <h3>Demander une licence d’entreprise</h3>
        <p className="pn-muted">Le gouvernement lit ton projet et te répond. S’il accepte, le staff ouvre ton entreprise.</p>
        {why ? <p className="pn-gov-why">{why}</p> : (
          <form className="pn-gov-form" onSubmit={send}>
            <label className="pn-input-wrap"><span className="pn-input-label">Nom de l’entreprise</span><input className="pn-input" value={name} maxLength={data.nameMax} onChange={(e) => setName(e.target.value)} /></label>
            <label className="pn-input-wrap"><span className="pn-input-label">Métier</span>
              <select className="pn-input" value={sector} onChange={(e) => setSector(e.target.value)}>
                <option value="">Choisir</option>
                {data.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="pn-input-wrap"><span className="pn-input-label">Ton projet</span><textarea className="pn-input" rows={4} maxLength={data.projectMax} value={project} placeholder="Ce que tu veux vendre ou faire, où, avec qui" onChange={(e) => setProject(e.target.value)} /></label>
            {error && <p className="pn-dialog-error" role="alert">{error}</p>}
            <button type="submit" className="pn-button" disabled={busy || name.trim().length < 2 || !sector || project.trim().length < 20}>Envoyer ma demande</button>
          </form>
        )}
      </section>
      {data.requests.length > 0 && (
        <section className="pn-staff-card">
          <h3>Mes demandes</h3>
          <ul className="pn-staff-items pn-gov-list">
            {data.requests.map((r) => (
              <li key={r.id}>
                <span className="pn-player-names"><strong>{r.name}</strong><small>{r.sector}, {formatWhen(r.createdAt)}{r.answer ? `. Réponse : ${r.answer}` : ''}</small></span>
                <span className={`pn-badge ${TONE[r.status] || ''}`}>{r.statusLabel}</span>
                {r.status === 'pending' && <button type="button" className="pn-mini is-danger" onClick={() => setLeaving(r)}>Retirer</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {leaving && (
        <ConfirmDialog title="Retirer ta demande ?" tone="danger" confirmLabel="Retirer" onClose={() => setLeaving(null)}
          onConfirm={async () => {
            await act(() => govWithdraw(leaving.id)).catch((e) => onToast(e.message))
            setLeaving(null)
          }}>
          <p>{leaving.name}. Tu pourras en refaire une.</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function Accounts({ a }) {
  if (!a) return <section className="pn-staff-card"><p className="pn-muted pn-empty-line">Pas encore de gouvernement en ville.</p></section>
  return (
    <section className="pn-staff-card">
      <h3>L’argent public</h3>
      <dl className="pn-gov-facts">
        <div><dt>Trésor</dt><dd>{formatMoney(a.balance)}</dd></div>
        <div><dt>Taxe des entreprises</dt><dd>{a.tax} %</dd></div>
        {a.income_tax !== undefined && <div><dt>Impôt des habitants</dt><dd>{a.income_tax} %</dd></div>}
        <div><dt>Recettes, {a.days} jours</dt><dd>{formatMoney(a.income)}</dd></div>
        <div><dt>Dépenses, {a.days} jours</dt><dd>{formatMoney(a.spent)}</dd></div>
      </dl>
      <ul className="pn-gov-lines">
        {a.lines.map((l) => <li key={l.id}><span>{l.label}</span><strong className={l.amount > 0 ? 'is-in' : ''}>{l.amount > 0 ? '+' : ''}{formatMoney(l.amount)}</strong></li>)}
      </ul>
      <p className="pn-muted">La taxe est prise sur chaque facture payée à une entreprise. Tu ne paies rien de plus. L’impôt est retenu sur le salaire des habitants de Leonida, pas sur le tien.</p>
    </section>
  )
}

const Team = ({ data }) => (
  <section className="pn-staff-card">
    <h3>{data.name || 'Pas encore de gouvernement'}</h3>
    {!data.team.length && <p className="pn-muted">Le staff nommera un gouverneur.</p>}
    <ul className="pn-staff-items pn-gov-list">
      {data.team.map((m) => (
        <li key={`${m.name}-${m.post}`}>
          <span className="pn-staff-thumb">{m.name.slice(0, 1)}</span>
          <span className="pn-player-names"><strong>{m.name}</strong><small>{m.label}</small></span>
        </li>
      ))}
    </ul>
  </section>
)
