import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Empty, Group, Segments, Switch, day } from './ui'

/* =========================================
   APPS DE LA DIRECTION, communes à toutes les tablettes
   Caisse (responsables) et Équipe (patron). read, move et set : appels serveur du secteur.
   ========================================= */

/* ---------- Caisse ---------- */
// title et children : le compte du VDPD (PoliceApps.jsx) ajoute son virement sous le solde
export function CashApp({ companyId, run, read, move, text, title = 'Caisse', children }) {
  const [cash, setCash] = useState(null)
  const [error, setError] = useState('')
  const [op, setOp] = useState('in')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('cash')
  const load = useCallback(() => {
    read(companyId)
      .then(setCash)
      .catch((e) => setError(e.message))
  }, [companyId, read])
  useEffect(load, [load])

  if (error) return <Empty title={error} />
  if (!cash) return <p className="dt-note">Chargement…</p>
  const send = async () => {
    const out = await run(() => move(companyId, op, { amount: Number(amount), method }))
    if (!out) return
    setCash(out.cash)
    setAmount('')
  }
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
      </header>
      <div className="dt-balance">
        <small>Solde</small>
        <strong>{formatMoney(cash.balance)}</strong>
      </div>
      {cash.elsewhere && <p className="dt-note">{cash.elsewhere}</p>}
      {children}
      {cash.isBoss && (
        <Group title="Mouvement">
          <div className="dt-row">
            <Segments value={op} onChange={setOp} options={[{ id: 'in', label: 'Ajouter' }, { id: 'out', label: 'Reprendre' }]} />
          </div>
          <label className="dt-row">
            <span className="dt-row-text">Montant</span>
            <span className="dt-money">
              <input inputMode="numeric" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} />$
            </span>
          </label>
          {op === 'in' ? (
            <label className="dt-row">
              <span className="dt-row-text">Depuis</span>
              <span className="dt-select">
                <select value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="cash">Liquide sur moi ({formatMoney(cash.options.cash)})</option>
                  {cash.options.accounts.map((a) => (
                    <option key={a.key} value={a.key} disabled={a.frozen}>{a.label} ({formatMoney(a.balance)})</option>
                  ))}
                </select>
              </span>
            </label>
          ) : (
            <p className="dt-note">Versé sur ton compte Buckme courant.</p>
          )}
          <div className="dt-row">
            <button type="button" className="dt-button is-full" disabled={!Number(amount)} onClick={send}>
              {op === 'in' ? 'Ajouter à la caisse' : 'Reprendre'}
            </button>
          </div>
        </Group>
      )}
      <Group title="Derniers mouvements">
        {!cash.ledger.length && <p className="dt-note">Rien pour l’instant.</p>}
        {cash.ledger.map((l) => (
          <div key={l.id} className="dt-row">
            <span className="dt-row-text">
              <strong>{l.label}</strong>
              <small>{day(l.at)}{l.actor ? `, ${l.actor}` : ''}</small>
            </span>
            <span className={l.amount > 0 ? 'dt-plus' : 'dt-muted'}>{l.amount > 0 ? '+' : ''}{formatMoney(l.amount)}</span>
          </div>
        ))}
      </Group>
    </>
  )
}

/* ---------- Équipe : le patron choisit ses responsables ---------- */
export function TeamApp({ data, run, set, note, worker }) {
  const chosen = data.team.filter((m) => m.manager).length
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Équipe</h1>
          <p>{chosen} responsable{chosen > 1 ? 's' : ''} sur {data.maxManagers} possibles</p>
        </div>
      </header>
      <Group note={note}>
        {!data.team.length && <p className="dt-note">Tu n’as pas encore d’employé.</p>}
        {data.team.map((m) => (
          <div key={m.id} className="dt-row">
            <span className="dt-face">{m.name.slice(0, 1)}</span>
            <span className="dt-row-text">
              <strong>{m.name}</strong>
              <small>{m.manager ? 'Responsable' : worker}</small>
            </span>
            <Switch on={m.manager} label={`${m.name} responsable`} onChange={(on) => run(() => set(m.id, on))} />
          </div>
        ))}
      </Group>
    </>
  )
}
