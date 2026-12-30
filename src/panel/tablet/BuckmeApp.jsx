import { useCallback, useEffect, useState } from 'react'
import { cleanAccountNumber, formatAccountNumber, formatMoney } from '../../apps/Buckme/buckmeService'
import { companyAccount, companyAccountHolder, companyAccountPost } from '../panelApi'
import { BUCKME_LOGOS } from './buckmeEntry'
import { BuyerField, Empty, Group, Segments, Sheet, usd } from './ui'
import './BuckmeApp.css'

/* =========================================
   BUCKME VERSION TABLETTE : le compte bancaire de l'entreprise
   Buckme Pro (noir et rouge) ou Buck Me Imperial (bleu nuit et or), selon le compte ouvert.
   À gauche le compte et l'historique, à droite ce qu'on peut faire : virement, caisse, factures.
   Chaque joueur garde les droits que la banque lui a donnés (AfterBot src/trade/account.js).
   ========================================= */

const EVERY_MS = 10000
const CODE_LENGTH = 6
const NUMBER_LENGTH = 10
const when = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const NAMES = { pro: ['buckme', 'Pro'], corporate: ['Buck Me', 'Imperial'] }

export default function BuckmeApp({ companyId, run }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    companyAccount(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => {
        setData(null) // accès retiré par la banque : plus rien à l'écran
        setError(e.message)
      })
  }, [companyId])
  useEffect(() => {
    load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    return () => clearInterval(t)
  }, [load])
  const send = useCallback(async (path, body) => {
    const out = await run(() => companyAccountPost(companyId, path, body))
    if (out) setData(out.account)
    return Boolean(out)
  }, [companyId, run])

  if (!data) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  return (
    <div className={`bt is-${data.plan}`}>
      <header className="bt-top">
        <img src={BUCKME_LOGOS[data.plan]} alt="" />
        <h1>{NAMES[data.plan][0]} <em>{NAMES[data.plan][1]}</em></h1>
        {data.accounts.length > 1 && (
          <span className="dt-select">
            <select value={data.key} aria-label="Compte affiché" onChange={(e) => send('/choose', { key: e.target.value })}>
              {data.accounts.map((a) => <option key={a.key} value={a.key}>{a.name}, {a.label}</option>)}
            </select>
          </span>
        )}
        <span className="bt-role">{data.role}</span>
        {data.open && data.needsCode && <button type="button" className="dt-link" onClick={() => send('/lock')}>Verrouiller</button>}
      </header>
      {data.open ? <Account data={data} send={send} companyId={companyId} /> : <Code data={data} send={send} />}
    </div>
  )
}

/* ---------- Le code de la banque, le même que sur le téléphone ---------- */
function Code({ data, send }) {
  const [code, setCode] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (!(await send('/unlock', { code }))) setCode('')
  }
  return (
    <form className="bt-code" onSubmit={submit}>
      <h2>{data.name}</h2>
      <p>Tape le code à {CODE_LENGTH} chiffres donné par la banque. C’est le même que sur ton téléphone.</p>
      <input type="password" inputMode="numeric" autoComplete="off" autoFocus value={code} maxLength={CODE_LENGTH} aria-label="Code du compte" placeholder="••••••" onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
      <button type="submit" className="dt-button" disabled={code.length !== CODE_LENGTH}>Ouvrir le compte</button>
    </form>
  )
}

/* ---------- Le compte ouvert ---------- */
function Account({ data, send, companyId }) {
  const { rights } = data
  const tabs = [
    rights.transfers && { id: 'transfer', label: 'Virement' },
    data.till !== null && { id: 'till', label: 'Caisse' },
    rights.owner && { id: 'bills', label: 'À payer', count: data.bills.length },
  ].filter(Boolean)
  const [picked, setPicked] = useState('')
  const tab = tabs.some((t) => t.id === picked) ? picked : tabs[0]?.id
  return (
    <div className="bt-grid">
      <div className="bt-main">
        <Balance data={data} />
        {data.week && (
          <dl className="bt-week">
            <div><dt>Entré en 7 jours</dt><dd className="dt-plus">{formatMoney(data.week.income)}</dd></div>
            <div><dt>Sorti en 7 jours</dt><dd>{formatMoney(data.week.spent)}</dd></div>
          </dl>
        )}
        {rights.history && <History list={data.transactions} />}
      </div>
      <div className="bt-side">
        {tabs.length > 1 && <Segments value={tab} onChange={setPicked} options={tabs} />}
        {tab === 'transfer' && <Transfer data={data} send={send} companyId={companyId} />}
        {tab === 'till' && <Till data={data} send={send} />}
        {tab === 'bills' && <Bills list={data.bills} send={send} />}
        {data.cards.length > 0 && (
          <Group title="Cartes Sovereign">
            {data.cards.map((c) => (
              <div key={c.id} className="dt-row">
                <span className="dt-row-text">
                  <strong>{c.holder}</strong>
                  <small>•••• {c.last4}, {formatMoney(c.paid)} dépensés sur {formatMoney(c.payLimit)} en 30 jours</small>
                </span>
                <span className={`dt-state ${c.active ? 'is-paid' : ''}`}>{c.status}</span>
              </div>
            ))}
          </Group>
        )}
        <Group title="Accès au compte" note={rights.owner ? `Pour ajouter ou retirer quelqu’un : l’app ${data.label} de ton téléphone.` : null}>
          {data.members.map((m) => (
            <div key={m.id} className="dt-row">
              <span className="dt-face">{m.name.slice(0, 1)}</span>
              <span className="dt-row-text">
                <strong>{m.name}</strong>
                <small>{m.role}{m.perms ? ` : ${m.perms.join(', ').toLowerCase() || 'aucun droit'}` : ''}</small>
              </span>
            </div>
          ))}
        </Group>
      </div>
    </div>
  )
}

function Balance({ data }) {
  const [copied, setCopied] = useState(false)
  const copy = () => navigator.clipboard?.writeText(data.number).then(() => {
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, () => {}) // presse-papiers refusé : le numéro reste lisible
  const full = data.ceiling && data.balance !== null ? Math.min(100, (data.balance / data.ceiling) * 100) : null
  return (
    <section className="bt-card" aria-label="Solde">
      <span className="bt-card-name">{data.name}</span>
      <small>Solde disponible</small>
      <strong>{data.balance === null ? 'Masqué par la banque' : formatMoney(data.balance)}</strong>
      <button type="button" className="bt-number" onClick={copy}>
        <span>{formatAccountNumber(data.number)}</span>
        <em>{copied ? 'Copié' : 'Copier'}</em>
      </button>
      {full !== null && (
        <span className="bt-ceiling">
          <span><i style={{ width: `${full}%` }} /></span>
          Plafond {formatMoney(data.ceiling)}
        </span>
      )}
      {data.frozen && <p className="bt-frozen">Compte gelé par la banque : plus rien ne peut en sortir.</p>}
    </section>
  )
}

function History({ list }) {
  return (
    <Group title="Historique">
      {!list.length && <p className="dt-note">Aucun mouvement pour l’instant.</p>}
      {list.map((t) => (
        <div key={t.id} className="dt-row">
          <span className={`bt-way ${t.amount > 0 ? 'is-in' : ''}`} aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d={t.amount > 0 ? 'M17 7 7 17M7 9v8h8' : 'M7 17 17 7M9 7h8v8'} /></svg>
          </span>
          <span className="dt-row-text">
            <strong>{t.label}</strong>
            <small>{when.format(t.at)}{t.by ? `, par ${t.by.name}` : ''}{t.note ? ` : ${t.note}` : ''}</small>
          </span>
          <span className={t.amount > 0 ? 'dt-plus' : 'bt-minus'}>{formatMoney(t.amount, { sign: true })}</span>
        </div>
      ))}
    </Group>
  )
}

const MoneyRow = ({ value, onChange }) => (
  <label className="dt-row">
    <span className="dt-row-text">Montant</span>
    <span className="dt-money">
      <input inputMode="numeric" value={value} placeholder="0" onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 8))} />$
    </span>
  </label>
)

/* ---------- Virement : à un joueur par son nom, ou à un numéro de compte ---------- */
function Transfer({ data, send, companyId }) {
  const [mode, setMode] = useState('player')
  const [player, setPlayer] = useState(null)
  const [number, setNumber] = useState('')
  const [holder, setHolder] = useState(null) // { number, name } ou { number, error }
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState(false)
  const close = useCallback(() => setConfirm(false), [])

  // Le nom du titulaire s'affiche dès que le numéro est complet
  useEffect(() => {
    if (number.length !== NUMBER_LENGTH) return undefined
    let gone = false
    companyAccountHolder(companyId, number)
      .then((d) => !gone && setHolder({ number, name: d.name }))
      .catch((e) => !gone && setHolder({ number, error: e.message }))
    return () => { gone = true }
  }, [number, companyId])

  const known = holder?.number === number ? holder : null
  const to = mode === 'player' ? player && (player.rpName || player.displayName) : known?.name
  const cents = Number(amount) * 100
  const problem = cents > data.maxTransfer * 100 ? `Un virement ne peut pas dépasser ${usd(data.maxTransfer)}.`
    : data.balance !== null && cents > data.balance ? 'Le compte n’a pas assez d’argent.' : ''
  const go = async () => {
    const body = { amountCents: cents, note: note.trim(), ...(mode === 'player' ? { playerId: player.id } : { toAccount: number }) }
    const sent = await send('/transfer', body)
    setConfirm(false)
    if (!sent) return
    setAmount('')
    setNote('')
    setPlayer(null)
    setNumber('')
  }
  return (
    <>
      <Group title="À qui">
        <div className="dt-row">
          <Segments value={mode} onChange={setMode} options={[{ id: 'player', label: 'Un joueur' }, { id: 'number', label: 'Un numéro' }]} />
        </div>
        {mode === 'player' ? (
          <BuyerField picked={player} onPick={setPlayer} placeholder="Nom du bénéficiaire" />
        ) : (
          <div className="dt-row is-column">
            <input className="dt-input bt-account" inputMode="numeric" autoComplete="off" value={formatAccountNumber(number)} placeholder="00 00 00 00 00" aria-label="Numéro de compte" onChange={(e) => setNumber(cleanAccountNumber(e.target.value).slice(0, NUMBER_LENGTH))} />
            {known && (known.name ? <small className="bt-holder">Compte de {known.name}</small> : <small className="bt-wrong">{known.error}</small>)}
          </div>
        )}
      </Group>
      <Group>
        <MoneyRow value={amount} onChange={setAmount} />
        <label className="dt-row">
          <span className="dt-row-text">Motif</span>
          <input className="dt-input" value={note} maxLength={40} placeholder="Facultatif" onChange={(e) => setNote(e.target.value)} />
        </label>
        {problem && <p className="dt-error">{problem}</p>}
      </Group>
      <button type="button" className="dt-button is-full bt-go" disabled={!to || !cents || Boolean(problem) || data.frozen} onClick={() => setConfirm(true)}>Continuer</button>
      {confirm && (
        <Sheet label="Confirmer le virement" onClose={close}>
          <div className="dt-sheet-body bt-confirm">
            <small>{data.name} envoie</small>
            <strong>{formatMoney(cents)}</strong>
            <p>à {to}{note.trim() ? `, pour « ${note.trim()} »` : ''}</p>
            {data.balance !== null && <small>Il restera {formatMoney(data.balance - cents)} sur le compte.</small>}
            <button type="button" className="dt-button is-full" onClick={go}>Envoyer</button>
          </div>
        </Sheet>
      )}
    </>
  )
}

/* ---------- Caisse et compte : le patron fait passer l'argent de l'un à l'autre ---------- */
function Till({ data, send }) {
  const [op, setOp] = useState('in')
  const [amount, setAmount] = useState('')
  const max = Math.min(data.maxTill, Math.floor((op === 'in' ? data.till : data.balance) / 100))
  const problem = Number(amount) > max ? `${usd(max)} au plus.` : ''
  const go = async () => {
    if (await send(`/till/${op}`, { amount: Number(amount) })) setAmount('')
  }
  return (
    <>
      <Group title="Caisse et compte" note="Les ventes arrivent dans la caisse, qui paie les fournisseurs.">
        <div className="dt-row">
          <span className="dt-row-text">Dans la caisse</span>
          <strong>{formatMoney(data.till)}</strong>
        </div>
        <div className="dt-row">
          <Segments value={op} onChange={setOp} options={[{ id: 'in', label: 'Vers le compte' }, { id: 'out', label: 'Vers la caisse' }]} />
        </div>
        <MoneyRow value={amount} onChange={setAmount} />
        {max > 0 && (
          <div className="dt-row">
            <button type="button" className="dt-link" onClick={() => setAmount(String(max))}>Tout déplacer ({usd(max)})</button>
          </div>
        )}
        {problem && <p className="dt-error">{problem}</p>}
      </Group>
      <button type="button" className="dt-button is-full bt-go" disabled={!Number(amount) || Boolean(problem) || (op === 'out' && data.frozen)} onClick={go}>
        {op === 'in' ? 'Déposer sur le compte' : 'Remettre dans la caisse'}
      </button>
    </>
  )
}

/* ---------- Factures de la banque adressées à l'entreprise ---------- */
function Bills({ list, send }) {
  return (
    <Group title="Factures à payer">
      {!list.length && <p className="dt-note">Rien à payer.</p>}
      {list.map((b) => (
        <div key={b.id} className="dt-row is-wrap">
          <span className="dt-row-text">
            <strong>{b.from}, {formatMoney(b.amount)}</strong>
            <small>{b.motif ? `${b.motif}. ` : ''}{b.late ? 'En retard' : `Avant le ${new Date(b.dueAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`}</small>
          </span>
          <button type="button" className="dt-link" onClick={() => send(`/bills/${b.id}`)}>Payer</button>
        </div>
      ))}
    </Group>
  )
}
