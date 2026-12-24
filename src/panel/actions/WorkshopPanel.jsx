import { useCallback, useEffect, useState } from 'react'
import { formatCount, tradeCraftOp, tradeCraftStart, tradeWorkshop } from '../panelApi'
import { CraftBench, Item } from './CraftBench'

/* =========================================
   ACTIONS → ATELIER DE L'ENTREPRISE (armurerie, liquor…)
   Les matières viennent du stock de l'entreprise et le produit y retourne.
   Recettes : AfterBot src/trade/market.js (makes) ; règles : src/trade/workshop.js.
   ========================================= */

export default function WorkshopPanel({ companyId, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState(null) // la fabrication à l'écran

  const load = useCallback(() => {
    tradeWorkshop(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

  const craftId = playing?.id
  const finish = useCallback((score) => tradeCraftOp(companyId, craftId, 'finish', { score }), [companyId, craftId])
  const done = useCallback(
    (out) => {
      setPlaying(null)
      onToast(out.message)
      load()
    },
    [onToast, load],
  )

  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Ouverture de l’atelier…</p>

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
    const out = await act(() => tradeCraftStart(companyId, recipe.id))
    if (out) setPlaying(out.craft)
    load()
  }
  const cancel = async (craft) => {
    setPlaying(null)
    const out = await act(() => tradeCraftOp(companyId, craft.id, 'cancel'))
    if (out) onToast(out.message)
    load()
  }
  const why = (r) => {
    if (data.craft) return 'Termine d’abord ta fabrication en cours.'
    if (r.inputs.some((i) => i.have < i.quantity)) return 'Il manque des matières dans le stock (en rouge).'
    return ''
  }
  const groups = [...new Set(data.recipes.map((r) => r.group))]

  return (
    <>
      <p className="pn-page-sub pn-craft-sub">
        {data.company.name}. Les matières sortent du stock de l’entreprise, et le produit y va. Elles se commandent sur la tablette, app Fournisseurs.
      </p>
      {data.craft && !playing && (
        <div className="pn-notice pn-craft-current">
          <p>
            <strong>Fabrication en cours : {data.craft.name}.</strong> Les matières sont sur l’établi.
          </p>
          <span className="pn-staff-buttons">
            <button type="button" className="pn-mini" onClick={() => setPlaying(data.craft)}>
              Reprendre
            </button>
            <button type="button" className="pn-mini is-danger" disabled={busy} onClick={() => cancel(data.craft)}>
              Annuler et ranger les matières
            </button>
          </span>
        </div>
      )}
      {groups.map((g) => (
        <section key={g}>
          <h2 className="pn-actions-group">{g}</h2>
          <div className="pn-craft-grid">
            {data.recipes.filter((r) => r.group === g).map((r) => {
              const blocked = why(r)
              return (
                <article key={r.id} className="pn-staff-card pn-craft-card">
                  <header>
                    <h3>{r.name}</h3>
                    <span className="pn-badge is-dim">{formatCount(r.stock)} en stock</span>
                  </header>
                  <small className="pn-muted">Il faut</small>
                  <ul className="pn-craft-items">
                    {r.inputs.map((i) => <Item key={i.itemId} item={i} have={i.have} />)}
                  </ul>
                  <small className="pn-muted">Tu obtiens</small>
                  <ul className="pn-craft-items is-out">
                    <Item item={{ itemId: r.id, name: r.name, quantity: r.quantity }} />
                  </ul>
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
      {playing && <CraftBench craft={playing} finish={finish} onDone={done} onCancel={() => cancel(playing)} />}
    </>
  )
}
