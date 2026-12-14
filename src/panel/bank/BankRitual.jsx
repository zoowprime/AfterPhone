import { useEffect, useMemo, useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { bankRitual, bankRunRitual } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { formatMoney } from './bankText'

/* =========================================
   LE RITUEL DU DIMANCHE (catégorie Banque)
   Le bot prépare tout : abonnements, intérêts des livrets, échéances de
   crédit arrivées à terme. Le banquier change un montant ou exonère une
   ligne (case décochée), puis valide. Les relevés peuvent partir en MP.
   ========================================= */

const KINDS = [
  { id: 'fee', label: 'Abonnements prélevés', icon: 'card' },
  { id: 'interest', label: 'Intérêts versés aux clients', icon: 'spark' },
  { id: 'loan', label: 'Échéances de crédit prélevées', icon: 'cash' },
  { id: 'credit', label: 'Intérêts des lignes de trésorerie', icon: 'briefcase' },
]

export default function BankRitual({ access, onOpenClient, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [choices, setChoices] = useState({})
  const [confirm, setConfirm] = useState(false)
  const [statements, setStatements] = useState(true)
  const [result, setResult] = useState(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    bankRitual()
      .then((d) => {
        setData(d.ritual)
        setChoices(Object.fromEntries(d.ritual.lines.map((l) => [l.key, { include: !l.short, amount: String(l.amount / 100) }])))
      })
      .catch((e) => setError(e.message))
  }, [version])

  const totals = useMemo(() => {
    const out = { fee: 0, interest: 0, loan: 0, credit: 0, count: 0 }
    for (const l of data?.lines || []) {
      const c = choices[l.key]
      if (!c?.include) continue
      out[l.kind] += Math.round(Number(String(c.amount).replace(',', '.')) * 100) || 0
      out.count++
    }
    return out
  }, [data, choices])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Le bot prépare la semaine…</p>

  const set = (key, patch) => setChoices((c) => ({ ...c, [key]: { ...c[key], ...patch } }))
  const canRun = access.can.operate

  const run = async () => {
    const out = await bankRunRitual({
      statements,
      choices: data.lines.map((l) => ({
        key: l.key,
        include: choices[l.key]?.include,
        amount: Math.round(Number(String(choices[l.key]?.amount || 0).replace(',', '.')) * 100),
      })),
    })
    setConfirm(false)
    setResult({ ...out, labels: Object.fromEntries(data.lines.map((l) => [l.key, `${l.clientName} · ${l.label}`])) })
    onToast(out.message)
    setVersion((v) => v + 1)
  }

  return (
    <div className="pn-bank-overview">
      <div className={`pn-bank-total ${data.doneThisWeek ? '' : 'is-todo'}`}>
        <span>{data.doneThisWeek ? 'Rituel déjà validé cette semaine' : 'Rituel de la semaine à faire'}</span>
        <strong>
          {formatMoney(totals.fee + totals.loan + totals.credit)} à encaisser · {formatMoney(totals.interest)} à verser
        </strong>
        <small>
          {data.lastRunAt ? `Dernier rituel le ${formatWhen(data.lastRunAt)} par ${data.lastRunBy}.` : 'Aucun rituel validé pour le moment.'} Le bot
          rappelle le rituel dans le salon de la banque chaque dimanche à 19 h.
          {data.upcoming > 0 && ` ${data.upcoming} autre(s) échéance(s) tombent dans les 7 jours.`}
        </small>
      </div>

      {data.lines.length === 0 && <p className="pn-muted pn-empty-line">Rien à prélever ni à verser cette semaine.</p>}

      {KINDS.map((k) => {
        const lines = data.lines.filter((l) => l.kind === k.id)
        if (!lines.length) return null
        return (
          <section key={k.id} className="pn-staff-card pn-bank-card">
            <header>
              <h3>
                <Icon name={k.icon} size={20} />
                {k.label}
              </h3>
              <span className="pn-badge">{formatMoney(totals[k.id])}</span>
            </header>
            <ul className="pn-bank-ritual">
              {lines.map((l) => {
                const c = choices[l.key] || {}
                return (
                  <li key={l.key} className={c.include ? '' : 'is-off'}>
                    <label className="pn-check">
                      <input type="checkbox" checked={Boolean(c.include)} disabled={!canRun} onChange={(e) => set(l.key, { include: e.target.checked })} />
                      <span>
                        <button type="button" className="pn-link" onClick={() => onOpenClient(l.clientId)}>
                          {l.clientName}
                        </button>
                        <small>
                          {l.label}
                          {l.base ? ` · sur ${formatMoney(l.base)}` : ''}
                          {l.rateMax && l.rateMax !== l.rate ? ` · jusqu’à ${String(l.rateMax).replace('.', ',')} % possible` : ''}
                        </small>
                        {l.short && <small className="pn-bank-warn-text">Solde insuffisant ({formatMoney(l.balance)}) : décoché, à relancer en RP.</small>}
                        {l.late && <small className="pn-bank-warn-text">Crédit en retard.</small>}
                      </span>
                    </label>
                    <input
                      className="pn-input pn-bank-ritual-amount"
                      inputMode="decimal"
                      value={c.amount ?? ''}
                      disabled={!canRun || !c.include}
                      aria-label={`Montant pour ${l.clientName}`}
                      onChange={(e) => set(l.key, { amount: e.target.value.replace(/[^\d.,]/g, '') })}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      {canRun && data.lines.length > 0 && (
        <div className="pn-staff-buttons">
          <label className="pn-check">
            <input type="checkbox" checked={statements} onChange={(e) => setStatements(e.target.checked)} />
            <span>Envoyer aussi le relevé de la semaine en MP à chaque client</span>
          </label>
          <button type="button" className="pn-button" onClick={() => setConfirm(true)} disabled={!totals.count}>
            <Icon name="check" size={18} /> Tout valider ({totals.count} ligne(s))
          </button>
        </div>
      )}
      {!canRun && <p className="pn-muted">Ton rang (Conseiller) permet de préparer le rituel ; un Banquier senior le valide.</p>}

      {result && (
        <section className="pn-staff-card pn-bank-card">
          <header>
            <h3>
              <Icon name="history" size={20} />
              Résultat du rituel
            </h3>
          </header>
          <ul className="pn-bank-ops">
            {result.results.map((r) => {
              const line = r.key
              return (
                <li key={line}>
                  <span>
                    <strong className={r.ok ? '' : 'pn-bank-warn-text'}>{r.ok ? (r.skipped ? 'Exonéré' : 'Fait') : 'Refusé'}</strong> · {r.message}
                  </span>
                  <small>{result.labels[line] || line}</small>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {confirm && (
        <ConfirmDialog
          title="Valider le rituel du dimanche"
          icon="check"
          confirmLabel="Valider et exécuter"
          onClose={() => setConfirm(false)}
          onConfirm={run}
        >
          <p>
            {totals.count} mouvement(s) : {formatMoney(totals.fee)} d’abonnements, {formatMoney(totals.loan)} d’échéances
            {totals.credit ? `, ${formatMoney(totals.credit)} d’intérêts de trésorerie` : ''} et {formatMoney(totals.interest)} d’intérêts versés.
            {statements ? ' Les relevés partent ensuite en MP.' : ''}
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
