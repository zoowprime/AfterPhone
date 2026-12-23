import { useCallback, useEffect, useState } from 'react'
import { ConfirmDialog, QuantityField } from '../common/Dialog'
import { Icon } from '../icons'
import { formatCount, formatKg, metalDeputy, metalLead, metalPrices, metalVault } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { ItemImage } from './Workshop'

/* =========================================
   MÉTALLURGIE → DIRECTION (patron et co-patrons)
   Classement automatique de l'équipe, prix des articles et des caisses, coffre
   à part du stockage commun, co-patrons (nommés par le patron).
   ========================================= */

const PERIODS = [['week', '7 jours'], ['month', '30 jours'], ['all', 'Depuis le début']]
const MOVES = {
  store: { title: 'Ranger au coffre', from: 'stock', text: 'L’objet quitte le stockage commun : seuls le patron et les co-patrons le verront.' },
  release: { title: 'Remettre au stockage', from: 'slots', text: 'L’objet redevient visible de toute l’équipe.' },
  take: { title: 'Prendre sur moi', from: 'slots', text: 'L’objet va dans ton inventaire, selon le poids que tu peux porter.' },
}

export default function Lead({ companyId, data, onToast, onChange }) {
  const [period, setPeriod] = useState('week')
  const [lead, setLead] = useState(null)
  const [error, setError] = useState('')
  const [move, setMove] = useState(null) // { op, slot }
  const [count, setCount] = useState(1)

  const load = useCallback(() => {
    metalLead(companyId, period)
      .then((d) => {
        setLead(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId, period])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!lead) return <p className="pn-loading">Chargement…</p>

  const deputy = async (e) => {
    try {
      onToast?.((await metalDeputy(companyId, e.id, !e.deputy)).message)
    } catch (err) {
      onToast?.(err.message)
    }
    load()
  }
  const ask = (op, slot) => {
    setCount(slot.stackable || op !== 'take' ? slot.quantity : 1)
    setMove({ op, slot })
  }

  return (
    <>
      <Ranking list={lead.ranking} period={period} onPeriod={setPeriod} />
      <Prices key={lead.prices.map((p) => p.price).join()} companyId={companyId} data={data} prices={lead.prices} onToast={onToast} onSaved={load} />

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="key" size={20} /> Coffre de la direction
          </h3>
          <span className="pn-badge">
            {formatKg(lead.vault.weight)} / {formatKg(lead.vault.maxWeight)}
          </span>
        </header>
        <p className="pn-muted">À part du stockage commun : seuls le patron et les co-patrons le voient et l’ouvrent.</p>
        <div className="pn-metal-vault">
          <VaultList title="Dans le coffre" empty="Le coffre est vide." slots={lead.vault.slots} actions={[['take', 'Prendre'], ['release', 'Remettre']]} onAsk={ask} />
          <VaultList title="Stockage de l’équipe" empty="Le stockage est vide." slots={lead.vault.stock} actions={[['store', 'Ranger']]} onAsk={ask} />
        </div>
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="user" size={20} /> Co-patrons
          </h3>
          <span className="pn-badge is-dim">
            {lead.employees.filter((e) => e.deputy).length} / {lead.maxDeputies}
          </span>
        </header>
        <p className="pn-muted">Un co-patron ouvre cette page : coffre, prix et classement. Seul le patron reprend l’argent de la caisse, recrute et licencie.</p>
        {lead.employees.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucun employé pour l’instant.</p>
        ) : (
          <ul className="pn-metal-team">
            {lead.employees.map((e) => (
              <li key={e.id}>
                <span className="pn-staff-thumb">{e.name.slice(0, 2).toUpperCase()}</span>
                <span>
                  <strong>{e.name}</strong>
                  <small>{e.deputy ? 'Co-patron' : 'Employé'}</small>
                </span>
                {lead.isBoss && (
                  <button type="button" className={`pn-mini ${e.deputy ? 'is-danger' : ''}`} disabled={!e.deputy && lead.employees.filter((x) => x.deputy).length >= lead.maxDeputies} onClick={() => deputy(e)}>
                    {e.deputy ? 'Retirer' : 'Nommer co-patron'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {move && (
        <ConfirmDialog
          title={`${MOVES[move.op].title} · ${move.slot.name}`}
          icon="bag"
          confirmLabel="Valider"
          motifAutoFocus={false}
          onClose={() => setMove(null)}
          onConfirm={async () => {
            const out = await metalVault(companyId, move.op, move.slot.itemId, Number(count) || 1)
            setMove(null)
            onToast?.(out.message)
            load()
            onChange()
          }}
          extra={move.slot.quantity > 1 ? <QuantityField value={count} max={move.slot.quantity} onChange={setCount} /> : null}
        >
          <p className="pn-muted">{MOVES[move.op].text}</p>
        </ConfirmDialog>
      )}
    </>
  )
}

/* ---------- Classement ---------- */

function Ranking({ list, period, onPeriod }) {
  const [flip, setFlip] = useState(false)
  const best = Math.max(1, ...list.map((r) => r.total))
  const ranked = list.map((r, i) => ({ ...r, rank: i + 1 }))
  return (
    <section className="pn-staff-card">
      <header>
        <h3>
          <Icon name="spark" size={20} /> Meilleurs employés
        </h3>
        <button type="button" className="pn-mini" onClick={() => setFlip((f) => !f)}>
          {flip ? 'Voir le meilleur en premier' : 'Voir le dernier en premier'}
        </button>
      </header>
      <div className="pn-metal-periods" role="group" aria-label="Période">
        {PERIODS.map(([id, text]) => (
          <button key={id} type="button" className={period === id ? 'is-active' : ''} aria-pressed={period === id} onClick={() => onPeriod(id)}>
            {text}
          </button>
        ))}
      </div>
      <ol className="pn-metal-ranking">
        {(flip ? ranked.toReversed() : ranked).map((r) => (
          <li key={r.id} className={r.total ? `is-rank-${r.rank}` : 'is-idle'}>
            <b className="pn-metal-rank">{r.total ? r.rank : '–'}</b>
            <div>
              <strong>{r.name}</strong>
              <small>{r.total ? `Score moyen ${r.score}/100 · ${formatCount(r.amount)} objets · dernière étape le ${formatWhen(r.last)}` : 'Aucune étape sur cette période'}</small>
              <span className="pn-metal-share" aria-hidden="true">
                <i style={{ width: `${(r.harvest / best) * 100}%` }} />
                <i style={{ width: `${(r.refine / best) * 100}%` }} />
                <i style={{ width: `${(r.smelt / best) * 100}%` }} />
              </span>
            </div>
            <dl>
              <div>
                <dt>Récolte</dt>
                <dd>{r.harvest}</dd>
              </div>
              <div>
                <dt>Traitement</dt>
                <dd>{r.refine}</dd>
              </div>
              <div>
                <dt>Fonte</dt>
                <dd>{r.smelt}</dd>
              </div>
            </dl>
            <b className="pn-metal-total">{r.total}</b>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ---------- Prix des articles et des caisses ---------- */

function Prices({ companyId, data, prices, onToast, onSaved }) {
  const [values, setValues] = useState(() => Object.fromEntries(prices.map((p) => [p.itemId, p.own ? String(p.price) : ''])))
  const [busy, setBusy] = useState(false)
  const recipes = Object.fromEntries(data.smelt.recipes.map((r) => [r.id, r.group]))
  const packs = new Set(data.packs.map((p) => p.id))
  const groupOf = (id) => (packs.has(id) ? 'Lots : kits et caisses' : recipes[id] || 'Matières')
  const groups = ['Lots : kits et caisses', ...new Set(Object.values(recipes)), 'Matières']
  const dirty = prices.some((p) => values[p.itemId] !== (p.own ? String(p.price) : ''))

  const save = async () => {
    setBusy(true)
    try {
      const out = await metalPrices(companyId, Object.fromEntries(Object.entries(values).map(([id, v]) => [id, v === '' ? null : Number(v)])))
      onToast?.(out.message)
      onSaved()
    } catch (e) {
      onToast?.(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="pn-staff-card pn-metal-prices">
      <header>
        <h3>
          <Icon name="cash" size={20} /> Tes prix
        </h3>
        <button type="button" className="pn-button" disabled={busy || !dirty} onClick={save}>
          Enregistrer
        </button>
      </header>
      <p className="pn-muted">Prix à l’unité de chaque lot et de chaque article, repris dans les factures de ton équipe. Laisse vide pour garder le prix conseillé, affiché en gris.</p>
      {groups.map((g) => (
        <details key={g} open={g === groups[0]}>
          <summary>{g}</summary>
          <div>
            {prices
              .filter((p) => groupOf(p.itemId) === g)
              .map((p) => (
                <label key={p.itemId} className={values[p.itemId] ? 'is-own' : ''}>
                  <ItemImage id={p.itemId} size={34} />
                  <span>{p.name}</span>
                  <input className="pn-input" inputMode="numeric" value={values[p.itemId]} placeholder={String(p.advised)} onChange={(e) => setValues((v) => ({ ...v, [p.itemId]: e.target.value.replace(/\D/g, '') }))} aria-label={`Prix de ${p.name}`} />
                  <i>$</i>
                </label>
              ))}
          </div>
        </details>
      ))}
    </section>
  )
}

/* ---------- Coffre ---------- */

function VaultList({ title, empty, slots, actions, onAsk }) {
  return (
    <div>
      <h4>{title}</h4>
      {slots.length === 0 ? (
        <p className="pn-muted pn-empty-line">{empty}</p>
      ) : (
        <ul>
          {slots.map((s) => (
            <li key={s.itemId}>
              <ItemImage id={s.itemId} size={34} />
              <span>
                <strong>{s.name}</strong>
                <small>
                  x{formatCount(s.quantity)} · {formatKg(s.weight)}
                </small>
              </span>
              {actions.map(([op, text]) => (
                <button key={op} type="button" className="pn-mini" onClick={() => onAsk(op, s)}>
                  {text}
                </button>
              ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
