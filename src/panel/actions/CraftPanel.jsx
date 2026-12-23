import { Suspense, useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Workbench } from '../../minigames/lazy'
import { illegalCraftOp, illegalCraftStart, illegalOverview, itemIconUrl } from '../panelApi'

/* =========================================
   ACTIONS → FABRICATION ILLÉGALE
   Pour les membres d'une faction qui a un business, avec leur tablette sur eux.
   Chaque recette montre ce qu'il faut, ce qu'on a déjà et pourquoi elle est
   bloquée. Le mini-jeu (établi) s'ouvre par-dessus. Règles : AfterBot craft.js.
   ========================================= */

function Item({ item, have }) {
  const missing = have !== undefined && have < item.quantity
  return (
    <li className={missing ? 'is-missing' : ''}>
      <img src={itemIconUrl(item.itemId)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
      <span>
        {item.name}
        <small>{have === undefined ? `× ${item.quantity}` : `${have} / ${item.quantity}`}</small>
      </span>
    </li>
  )
}

function Bench({ craft, onDone, onCancel }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const finish = useCallback(
    async (score) => {
      setBusy(true)
      setError('')
      try {
        const out = await illegalCraftOp(craft.id, 'finish', { score })
        await new Promise((r) => setTimeout(r, 1300)) // le temps de lire le score
        onDone(out)
      } catch (e) {
        setError(e.message)
        setBusy(false)
      }
    },
    [craft.id, onDone],
  )
  return createPortal(
    <div className="pn-craft-overlay" role="dialog" aria-modal="true" aria-label={`Fabrication : ${craft.name}`}>
      <div className="pn-craft-bench">
        <Suspense fallback={<p className="pn-loading">Installation de l’établi…</p>}>
          <Workbench craft={craft} busy={busy} error={error} onFinish={finish} onCancel={onCancel} />
        </Suspense>
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}

export default function CraftPanel({ onToast, params }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState(false)

  const load = useCallback(() => {
    illegalOverview()
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  // « Fabriquer » depuis la tablette : la recette choisie est amenée à l'écran
  const ready = Boolean(data)
  useEffect(() => {
    if (ready && params?.recipeId) document.getElementById(`pn-recipe-${params.recipeId}`)?.scrollIntoView({ block: 'center' })
  }, [ready, params])

  const done = useCallback(
    (out) => {
      setPlaying(false)
      onToast(out.message)
      load()
    },
    [onToast, load],
  )

  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Ouverture de l’atelier…</p>
  const faction = data.faction
  const business = faction?.business
  if (!business) return <div className="pn-notice"><p>Ta faction n’a pas encore de business : seul le gérant illégal peut lui en confier un.</p></div>

  const act = async (fn) => {
    setBusy(true)
    try {
      return await fn()
    } catch (e) {
      onToast(e.message)
      return null
    } finally {
      setBusy(false)
    }
  }
  const start = async (recipe) => {
    if (!(await act(() => illegalCraftStart(recipe.id)))) return
    const fresh = await act(illegalOverview)
    if (!fresh) return
    setData(fresh)
    setPlaying(true)
  }
  const cancel = async () => {
    setPlaying(false)
    const out = await act(() => illegalCraftOp(faction.craft.id, 'cancel'))
    if (out) onToast(out.message)
    load()
  }
  const why = (r) => {
    if (faction.craft) return 'Termine d’abord ta fabrication en cours.'
    if (r.inputs.some((i) => (faction.have[i.itemId] || 0) < i.quantity)) return 'Il te manque des matières (en rouge).'
    if (!data.test && faction.inGame < r.members) return `Il faut ${r.members} membres de la faction en jeu (${faction.inGame} en ce moment).`
    return ''
  }
  const groups = [...new Set(business.recipes.map((r) => r.group))]

  return (
    <>
      <p className="pn-page-sub pn-craft-sub">
        {faction.name} · {business.name}. Les matières doivent être sur toi. Elles se commandent sur la tablette, app Faction.
      </p>
      {faction.craft && !playing && (
        <div className="pn-notice pn-craft-current">
          <p>
            <strong>Fabrication en cours : {faction.craft.name}.</strong> Les matières sont sur l’établi.
          </p>
          <span className="pn-staff-buttons">
            <button type="button" className="pn-mini" onClick={() => setPlaying(true)}>
              Reprendre
            </button>
            <button type="button" className="pn-mini is-danger" disabled={busy} onClick={cancel}>
              Annuler et reprendre les matières
            </button>
          </span>
        </div>
      )}
      {groups.map((g) => (
        <section key={g || 'all'}>
          {g && <h2 className="pn-actions-group">{g}</h2>}
          <div className="pn-craft-grid">
            {business.recipes
              .filter((r) => r.group === g)
              .map((r) => {
                const blocked = why(r)
                return (
                  <article key={r.id} id={`pn-recipe-${r.id}`} className={`pn-staff-card pn-craft-card ${params?.recipeId === r.id ? 'is-wanted' : ''}`}>
                    <header>
                      <h3>{r.name}</h3>
                      <span className="pn-badge is-dim">{r.place}</span>
                    </header>
                    <small className="pn-muted">Il faut</small>
                    <ul className="pn-craft-items">
                      {r.inputs.map((i) => (
                        <Item key={i.itemId} item={i} have={faction.have[i.itemId] || 0} />
                      ))}
                    </ul>
                    <small className="pn-muted">Tu obtiens</small>
                    <ul className="pn-craft-items is-out">
                      {r.outputs.map((o) => (
                        <Item key={o.itemId} item={o} />
                      ))}
                    </ul>
                    {r.note && <p className="pn-muted pn-craft-note">{r.note}</p>}
                    <footer>
                      {blocked && <small>{blocked}</small>}
                      <button type="button" className="pn-button" disabled={busy || Boolean(blocked)} onClick={() => start(r)}>
                        Fabriquer
                      </button>
                    </footer>
                  </article>
                )
              })}
          </div>
        </section>
      ))}
      {playing && faction.craft && <Bench craft={faction.craft} onDone={done} onCancel={cancel} />}
    </>
  )
}
