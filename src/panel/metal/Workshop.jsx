import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { formatCount, itemIconUrl, metalJobOp, metalStart } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import MetalGame from './MetalGame'

/* =========================================
   MÉTALLURGIE → PRODUCTION
   Récolte, traitement et fonte. Après chaque étape terminée : une attente pour
   le joueur, et le minerai ou le métal obtenu reste « au repos » le même temps.
   Les durées viennent du serveur en millisecondes restantes (l'horloge du
   joueur peut être fausse).
   ========================================= */

export const ItemImage = ({ id, size = 40 }) => <img className="pn-metal-icon" src={itemIconUrl(id)} alt="" width={size} height={size} loading="lazy" />

function clockText(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Workshop({ companyId, data, onToast, onChange }) {
  const [pick, setPick] = useState({ harvest: data.harvest.veins[0].id, refine: data.refine.ores[0].id, smelt: null })
  const [count, setCount] = useState(1)
  const [game, setGame] = useState(null)
  const [busy, setBusy] = useState(false)

  // Les attentes défilent à la seconde ; à zéro, on redemande l'état au serveur
  const [now, setNow] = useState(() => Date.now())
  const change = useRef(onChange)
  useEffect(() => {
    change.current = onChange
  })
  const timers = [data.wait, ...data.materials.map((m) => m.restLeft)].filter((v) => v > 0)
  const next = timers.length ? data.loadedAt + Math.min(...timers) : 0
  useEffect(() => {
    if (!next) return undefined
    const id = setInterval(() => setNow(Date.now()), 1000)
    const done = setTimeout(() => change.current(), Math.max(0, next - Date.now()) + 400)
    return () => {
      clearInterval(id)
      clearTimeout(done)
    }
  }, [next])
  const passed = Math.max(0, now - data.loadedAt)
  const wait = Math.max(0, data.wait - passed)
  const total = data.restMinutes * 60000

  const ready = (id) => {
    const m = data.materials.find((x) => x.itemId === id)
    return m ? m.quantity - m.resting : 0
  }
  const restOf = (id) => data.materials.find((x) => x.itemId === id)

  const start = async (kind, target, quantity = 1) => {
    setBusy(true)
    try {
      const job = await metalStart(companyId, { kind, target, quantity })
      if (job.resumed) onToast?.('Tu avais une étape en cours : tu la reprends.')
      setGame(job)
    } catch (e) {
      onToast?.(e.message)
      onChange()
    } finally {
      setBusy(false)
    }
  }
  const close = () => {
    setGame(null)
    onChange()
  }
  const abandon = async () => {
    try {
      onToast?.((await metalJobOp(companyId, game.id, 'abandon')).message)
    } catch (e) {
      onToast?.(e.message)
    }
    close()
  }

  const blocked = busy || wait > 0 || Boolean(data.mine)
  const ore = data.refine.ores.find((o) => o.id === pick.refine)
  const oreReady = ready(ore.from)
  const lot = Math.min(data.refine.lot, oreReady)
  const recipe = data.smelt.recipes.find((r) => r.id === pick.smelt)
  const affordable = recipe ? Math.min(data.smelt.max, ...recipe.cost.map((c) => Math.floor(ready(c.itemId) / c.quantity))) : 0
  const pieces = Math.max(1, Math.min(count, affordable || 1))
  const groups = [...new Set(data.smelt.recipes.map((r) => r.group))]

  return (
    <>
      <div className={`pn-metal-wait ${wait > 0 ? 'is-waiting' : 'is-ready'}`} role="status">
        <span className="pn-metal-dial" style={{ '--p': total ? 1 - wait / total : 1 }}>
          <Icon name={wait > 0 ? 'history' : 'check'} size={20} />
        </span>
        <span>
          {data.mine ? (
            <>
              <strong>Une étape t’attend</strong>
              <small>
                {data.mine.itemName} : reprends-la, ou abandonne-la pour récupérer les matières.
              </small>
            </>
          ) : wait > 0 ? (
            <>
              <strong>Prochaine étape dans {clockText(wait)}</strong>
              <small>{data.restMinutes} minutes de pause après chaque récolte, traitement ou fonte.</small>
            </>
          ) : (
            <>
              <strong>Tu peux travailler</strong>
              <small>Choisis une étape : récolte, traitement ou fonte.</small>
            </>
          )}
        </span>
        {data.mine && (
          <button type="button" className="pn-button" disabled={busy} onClick={() => start(data.mine.kind, data.mine.target, data.mine.quantity)}>
            Reprendre
          </button>
        )}
      </div>

      <ul className="pn-metal-materials" aria-label="Matières du stockage">
        {data.materials.map((m) => {
          const left = Math.max(0, m.restLeft - passed)
          return (
            <li key={m.itemId} className={m.quantity ? '' : 'is-empty'}>
              <ItemImage id={m.itemId} size={44} />
              <span>
                <strong>{formatCount(m.quantity)}</strong>
                <small>{m.name}</small>
                {m.resting > 0 && (
                  <em>
                    {m.resting} au repos · {clockText(left)}
                  </em>
                )}
              </span>
            </li>
          )
        })}
      </ul>

      <div className="pn-metal-steps">
        <section className="pn-staff-card pn-metal-step">
          <header>
            <h3>
              <i>1</i> Récolte
            </h3>
          </header>
          <p className="pn-muted">Choisis un filon. Selon ton score, tu ramènes de {data.harvest.min} à {data.harvest.max} unités.</p>
          <div className="pn-metal-choices">
            {data.harvest.veins.map((v) => (
              <button key={v.id} type="button" className={pick.harvest === v.id ? 'is-active' : ''} aria-pressed={pick.harvest === v.id} onClick={() => setPick((p) => ({ ...p, harvest: v.id }))}>
                <ItemImage id={v.itemId} size={46} />
                <strong>{v.name}</strong>
                {v.coal && data.harvest.coal > 0 && <small>+ {data.harvest.coal} charbon</small>}
              </button>
            ))}
          </div>
          <button type="button" className="pn-button" disabled={blocked} onClick={() => start('harvest', pick.harvest)}>
            Récolter
          </button>
        </section>

        <section className="pn-staff-card pn-metal-step">
          <header>
            <h3>
              <i>2</i> Traitement
            </h3>
          </header>
          <p className="pn-muted">
            Le minerai devient du métal traité : de {data.refine.rateMin} à {data.refine.rateMax} % du lot selon ton score.
          </p>
          <div className="pn-metal-choices">
            {data.refine.ores.map((o) => (
              <button key={o.id} type="button" className={pick.refine === o.id ? 'is-active' : ''} aria-pressed={pick.refine === o.id} onClick={() => setPick((p) => ({ ...p, refine: o.id }))}>
                <span className="pn-metal-turn">
                  <ItemImage id={o.from} size={40} />
                  <Icon name="chevron" size={16} />
                  <ItemImage id={o.to} size={40} />
                </span>
                <strong>{o.toName}</strong>
                <small>{ready(o.from)} prêts</small>
              </button>
            ))}
          </div>
          <button type="button" className="pn-button" disabled={blocked || oreReady < data.refine.minOre} onClick={() => start('refine', pick.refine)}>
            {oreReady < data.refine.minOre ? (restOf(ore.from).resting ? 'Minerai au repos' : 'Pas assez de minerai') : `Traiter ${lot} minerais`}
          </button>
        </section>
      </div>

      <section className="pn-staff-card pn-metal-step">
        <header>
          <h3>
            <i>3</i> Fonte
          </h3>
          <span className="pn-badge is-dim">{data.smelt.max} pièces par coulée au plus</span>
        </header>
        <p className="pn-muted">Choisis l’objet à fondre. Trois gestes : chauffer, couler, frapper. Plus ton score est haut, moins tu rates de pièces.</p>
        {groups.map((g) => (
          <div key={g} className="pn-metal-group">
            <h4>{g}</h4>
            <div className="pn-metal-recipes">
              {data.smelt.recipes
                .filter((r) => r.group === g)
                .map((r) => {
                  const ok = r.cost.every((c) => ready(c.itemId) >= c.quantity)
                  return (
                    <button key={r.id} type="button" className={`${pick.smelt === r.id ? 'is-active' : ''} ${ok ? '' : 'is-short'}`} aria-pressed={pick.smelt === r.id} onClick={() => setPick((p) => ({ ...p, smelt: r.id }))}>
                      <ItemImage id={r.id} size={54} />
                      <strong>{r.name}</strong>
                      <small>{r.stock} en stock</small>
                    </button>
                  )
                })}
            </div>
          </div>
        ))}
        {recipe && (
          <div className="pn-metal-order" key={recipe.id}>
            <ItemImage id={recipe.id} size={64} />
            <div>
              <strong>{recipe.name}</strong>
              <ul>
                {recipe.cost.map((c) => (
                  <li key={c.itemId} className={ready(c.itemId) >= c.quantity * pieces ? 'is-ok' : 'is-short'}>
                    <ItemImage id={c.itemId} size={22} /> {ready(c.itemId)} / {c.quantity * pieces} {c.name}
                  </li>
                ))}
              </ul>
            </div>
            <div className="pn-metal-count" role="group" aria-label="Nombre de pièces">
              <button type="button" onClick={() => setCount(Math.max(1, pieces - 1))} disabled={pieces <= 1} aria-label="Une pièce de moins">
                <Icon name="minus" size={16} />
              </button>
              <b>{pieces}</b>
              <button type="button" onClick={() => setCount(pieces + 1)} disabled={pieces >= affordable} aria-label="Une pièce de plus">
                <Icon name="plus" size={16} />
              </button>
            </div>
            <button type="button" className="pn-button" disabled={blocked || affordable < 1} onClick={() => start('smelt', recipe.id, pieces)}>
              {affordable < 1 ? 'Matières insuffisantes' : 'Lancer la fonte'}
            </button>
          </div>
        )}
      </section>

      {data.recent.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="history" size={20} /> Dernières étapes de l’équipe
            </h3>
          </header>
          <ul className="pn-metal-recent">
            {data.recent.map((r) => (
              <li key={r.id}>
                <ItemImage id={r.itemId} size={30} />
                <span>
                  <strong>{r.amount ? `${r.amount} × ${r.itemName}` : `${r.itemName} : coulée ratée`}</strong>
                  <small>
                    {r.actor} · {formatWhen(r.at)}
                  </small>
                </span>
                <b>{r.score}/100</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      {game && <MetalGame key={game.id} job={game} onFinish={(gestures) => metalJobOp(companyId, game.id, 'finish', { gestures })} onAbandon={abandon} onClose={close} />}
    </>
  )
}
