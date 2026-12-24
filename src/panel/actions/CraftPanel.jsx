import { useCallback, useEffect, useState } from 'react'
import { illegalCraftOp, illegalCraftStart, illegalOverview } from '../panelApi'
import BrandField, { brandReady } from '../illegal/BrandField'
import { CraftBench, Item } from './CraftBench'

/* =========================================
   ACTIONS → FABRICATION ILLÉGALE
   Pour les membres d'une faction qui a un business, avec leur tablette sur eux.
   Chaque recette montre ce qu'il faut, ce qu'on a déjà et pourquoi elle est
   bloquée. Le mini-jeu (établi) s'ouvre par-dessus. Règles : AfterBot craft.js.
   ========================================= */

export default function CraftPanel({ onToast, params }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [brands, setBrands] = useState({}) // nom choisi, par recette de drogue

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

  const craftId = data?.faction?.craft?.id
  const finish = useCallback((score) => illegalCraftOp(craftId, 'finish', { score }), [craftId])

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
    if (!(await act(() => illegalCraftStart(recipe.id, brands[recipe.id])))) return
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
    if (r.named && !brandReady(brands[r.id])) return 'Donne un nom à ta production.'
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
                    {r.named && (
                      <BrandField
                        value={brands[r.id]}
                        names={faction.brands?.[r.outputs[0].itemId]}
                        max={faction.brandMax}
                        onChange={(name) => setBrands((all) => ({ ...all, [r.id]: name }))}
                      />
                    )}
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
      {playing && faction.craft && <CraftBench craft={faction.craft} finish={finish} onDone={done} onCancel={cancel} />}
    </>
  )
}
