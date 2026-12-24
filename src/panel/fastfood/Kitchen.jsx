import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { formatCount, itemIconUrl, kitchenJobOp, kitchenOverview, kitchenPrep, kitchenStart } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import KitchenGame from './KitchenGame'
import './Kitchen.css'

/* =========================================
   CUISINE D'UN FAST-FOOD (onglet Actions)
   - Cuissons    plaque et friteuse, un mini-jeu par fournée
   - Comptoir    préparations rapides, sans geste
   - Burgers     assemblage selon le ticket, un mini-jeu
   - Menus       sacs prêts à livrer
   Tout sort du stockage de l'entreprise et y retourne. Les commandes aux fermes,
   les ventes et la caisse sont sur la tablette (Métiers).
   Règles et recettes : AfterBot src/fastfood/.
   ========================================= */

const KIND_LABELS = { grill: 'Plaque', fryer: 'Friteuse', stack: 'Assemblage' }
const ItemImage = ({ id, size = 40 }) => <img className="pn-kitchen-icon" src={itemIconUrl(id)} alt="" width={size} height={size} loading="lazy" />

function Goods({ title, list }) {
  return (
    <>
      <h4>{title}</h4>
      <ul className="pn-kitchen-goods">
        {list.map((g) => (
          <li key={g.itemId} className={g.quantity ? '' : 'is-empty'}>
            <ItemImage id={g.itemId} size={34} />
            <span>
              <strong>{formatCount(g.quantity)}</strong>
              <small title={g.name}>{g.name}</small>
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

function Recipe({ r, max, unit, action, disabled, onGo }) {
  const [count, setCount] = useState(1)
  const affordable = Math.min(max, ...r.cost.map((c) => Math.floor(c.have / c.quantity)))
  const n = Math.max(1, Math.min(count, affordable))
  const ready = affordable > 0
  return (
    <li className={ready ? 'is-ready' : ''}>
      <ItemImage id={r.id} size={68} />
      <div>
        <strong>{r.name}</strong>
        <small>
          {r.stock} en stock · {r.out * n} {unit}
        </small>
      </div>
      <ul className="pn-kitchen-cost" aria-label="Ingrédients">
        {r.cost.map((c) => (
          <li key={c.itemId} className={c.have >= c.quantity * n ? 'is-ok' : 'is-short'}>
            <ItemImage id={c.itemId} size={22} /> {c.have} / {c.quantity * n} {c.name}
          </li>
        ))}
      </ul>
      <div className="pn-kitchen-go">
        <span className="pn-kitchen-count" role="group" aria-label={`Quantité : ${r.name}`}>
          <button type="button" onClick={() => setCount(n - 1)} disabled={n <= 1} aria-label="Moins">
            <Icon name="minus" size={16} />
          </button>
          <b>{n}</b>
          <button type="button" onClick={() => setCount(n + 1)} disabled={n >= affordable} aria-label="Plus">
            <Icon name="plus" size={16} />
          </button>
        </span>
        <button type="button" className="pn-button" disabled={disabled || !ready} onClick={() => onGo(r.id, n)}>
          {ready ? action : 'Il manque des ingrédients'}
        </button>
      </div>
    </li>
  )
}

function Section({ title, text, children }) {
  return (
    <section className="pn-staff-card pn-kitchen-section">
      <header>
        <h3>{title}</h3>
        <p>{text}</p>
      </header>
      <ul className="pn-kitchen-recipes">{children}</ul>
    </section>
  )
}

export default function Kitchen({ companyId, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [game, setGame] = useState(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(() => {
    kitchenOverview(companyId)
      .then((d) => {
        setNow(Date.now())
        setData({ ...d, loadedAt: Date.now() })
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

  // Pause entre deux préparations : elle défile à la seconde, le bouton revient tout seul
  const until = data?.wait ? data.loadedAt + data.wait : 0
  const timer = useRef(0)
  useEffect(() => {
    if (!until) return undefined
    timer.current = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= until) clearInterval(timer.current)
    }, 250)
    return () => clearInterval(timer.current)
  }, [until])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Ouverture de la cuisine…</p>

  const wait = Math.max(0, until - now)
  const cook = async (itemId, quantity) => {
    setBusy(true)
    try {
      const job = await kitchenStart(companyId, itemId, quantity)
      if (job.resumed) onToast?.('Tu avais une préparation en cours : tu la reprends.')
      setGame(job)
    } catch (e) {
      onToast?.(e.message)
      load()
    } finally {
      setBusy(false)
    }
  }
  const prep = async (itemId, quantity) => {
    setBusy(true)
    try {
      onToast?.((await kitchenPrep(companyId, itemId, quantity)).message)
    } catch (e) {
      onToast?.(e.message)
    } finally {
      setBusy(false)
      load()
    }
  }
  const close = () => {
    setGame(null)
    load()
  }
  const abandon = async () => {
    try {
      onToast?.((await kitchenJobOp(companyId, game.id, 'abandon')).message)
    } catch (e) {
      onToast?.(e.message)
    }
    close()
  }
  const blocked = busy || wait > 0 || Boolean(data.mine)
  const empty = data.farmGoods.every((g) => !g.quantity)

  return (
    <div className="pn-kitchen">
      <div className={`pn-kitchen-state ${wait > 0 ? '' : 'is-ready'}`} role="status">
        <span className="pn-kitchen-dot">
          <Icon name={wait > 0 ? 'history' : 'food'} size={22} />
        </span>
        <span>
          {data.mine ? (
            <>
              <strong>Une préparation t’attend</strong>
              <small>{data.mine.itemName} : reprends-la, ou abandonne-la pour récupérer les ingrédients.</small>
            </>
          ) : wait > 0 ? (
            <>
              <strong>Prochaine cuisson dans {Math.ceil(wait / 1000)} s</strong>
              <small>Le comptoir et les menus restent disponibles.</small>
            </>
          ) : (
            <>
              <strong>La cuisine est prête</strong>
              <small>{empty ? 'La réserve est vide : commande aux fermes depuis la tablette de l’entreprise.' : 'Cuis, prépare, assemble : tout va dans le stockage de l’entreprise.'}</small>
            </>
          )}
        </span>
        {data.mine && (
          <button type="button" className="pn-button" disabled={busy} onClick={() => cook(data.mine.itemId, 1)}>
            Reprendre
          </button>
        )}
      </div>

      <section className="pn-staff-card">
        <Goods title="Produits des fermes" list={data.farmGoods} />
        <Goods title="Préparé en cuisine" list={data.kitchenGoods} />
      </section>

      <Section title="Cuissons" text="Plaque et friteuse. Plus ton score est haut, moins tu perds de produits.">
        {data.cook.map((r) => (
          <Recipe key={r.id} r={r} max={data.max.batch} unit={r.station === 'grill' ? 'à la plaque' : 'à la friteuse'} action="Cuire" disabled={blocked} onGo={cook} />
        ))}
      </Section>
      <Section title="Comptoir" text="Couper, râper, mixer : c’est immédiat.">
        {data.prep.map((r) => (
          <Recipe key={r.id} r={r} max={data.max.prep} unit="obtenus" action="Préparer" disabled={busy} onGo={prep} />
        ))}
      </Section>
      <Section title="Burgers" text="Suis le ticket et pose chaque couche bien au centre.">
        {data.burgers.map((r) => (
          <Recipe key={r.id} r={r} max={data.max.stack} unit={`à assembler, ${r.layers.length} couches`} action="Assembler" disabled={blocked} onGo={cook} />
        ))}
      </Section>
      <Section title="Menus" text="Mets un burger, son accompagnement et la boisson dans un sac.">
        {data.menus.map((r) => (
          <Recipe key={r.id} r={r} max={data.max.prep} unit="à emballer" action="Emballer" disabled={busy} onGo={prep} />
        ))}
      </Section>

      {data.recent.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="history" size={20} /> Dernières préparations de l’équipe
            </h3>
          </header>
          <ul className="pn-kitchen-recent">
            {data.recent.map((r) => (
              <li key={r.id}>
                <ItemImage id={r.itemId} size={30} />
                <span>
                  <strong>{r.amount ? `${r.amount} × ${r.itemName}` : `${r.itemName} : raté`}</strong>
                  <small>
                    {KIND_LABELS[r.kind]} · {r.actor} · {formatWhen(r.at)}
                  </small>
                </span>
                <b>{r.score}/100</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      {game && <KitchenGame key={game.id} job={game} onFinish={(gestures) => kitchenJobOp(companyId, game.id, 'finish', { gestures })} onAbandon={abandon} onClose={close} />}
    </div>
  )
}
