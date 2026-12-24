import { useDeferredValue, useMemo, useState } from 'react'
import { dealerEdit } from '../panelApi'
import VehicleImage from '../vehicles/VehicleImage'
import { Empty, Glyph, Group, SearchField, Segments, Sheet, Switch, kg, plain, usd } from '../tablet/ui'

/* =========================================
   APP CATALOGUE
   Clients : tous les véhicules proposés, fiche et prix. Rien sur le parc.
   Équipe  : pareil, avec le nombre sur le parc. La direction ajoute, retire, change
   le prix et la description depuis la fiche.
   ========================================= */

const SORTS = {
  category: { label: 'Par catégorie', by: null },
  low: { label: 'Prix croissant', by: (a, b) => a.price - b.price },
  high: { label: 'Prix décroissant', by: (a, b) => b.price - a.price },
  name: { label: 'De A à Z', by: (a, b) => a.label.localeCompare(b.label, 'fr') },
}

export default function CatalogueApp({ data, companyId, run, onSell, onOrder }) {
  const work = data.me // absent pour un client
  const [query, setQuery] = useState('')
  const words = useDeferredValue(plain(query.trim()))
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('category')
  const [side, setSide] = useState('on')
  const [openId, setOpenId] = useState(null)
  const hidden = data.vehicles.filter((v) => v.hidden).length

  const sections = useMemo(() => {
    const list = data.vehicles.filter(
      (v) => Boolean(v.hidden) === (side === 'off') && (!category || v.category === category) && (!words || plain(`${v.label} ${v.categoryName}`).includes(words)),
    )
    if (SORTS[sort].by) return list.length ? [{ id: 'all', name: '', list: [...list].sort(SORTS[sort].by) }] : []
    return data.categories.map((c) => ({ ...c, list: list.filter((v) => v.category === c.id) })).filter((c) => c.list.length)
  }, [data, side, category, words, sort])
  const open = data.vehicles.find((v) => v.id === openId)

  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Catalogue</h1>
          <p>{data.company.name}</p>
        </div>
        {work?.isLead && (
          <Segments value={side} onChange={setSide} options={[{ id: 'on', label: 'En vente' }, { id: 'off', label: 'Retirés', count: hidden }]} />
        )}
      </header>
      <div className="dt-tools">
        <SearchField value={query} onChange={setQuery} placeholder="Marque ou modèle" />
        <label className="dt-select">
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier">
            {Object.entries(SORTS).map(([id, s]) => (
              <option key={id} value={id}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="dt-chips">
        {[{ id: '', name: 'Tout' }, ...data.categories].map((c) => (
          <button key={c.id} type="button" className={c.id === category ? 'is-on' : ''} aria-pressed={c.id === category} onClick={() => setCategory(c.id)}>
            {c.name}
          </button>
        ))}
      </div>

      {sections.map((s) => (
        <section key={s.id} className="dt-section">
          {s.name && (
            <h2>
              {s.name} <small>{s.list.length}</small>
            </h2>
          )}
          <div className="dt-cars">
            {s.list.map((v) => (
              <button key={v.id} type="button" className="dt-car" onClick={() => setOpenId(v.id)}>
                <VehicleImage id={v.id} category={v.category} />
                <span className="dt-car-text">
                  <small>{v.brand}</small>
                  <strong>{v.name}</strong>
                  <span className="dt-car-foot">
                    {usd(v.price)}
                    {work && <em className={v.stock ? 'is-in' : ''}>{v.stock ? `${v.stock} sur le parc` : 'Pas sur le parc'}</em>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {!sections.length && (
        <Empty title={side === 'off' && !words ? 'Rien n’est retiré' : 'Aucun véhicule'}>
          {side === 'off' && !words ? 'Les véhicules que tu retires du catalogue se retrouvent ici.' : 'Essaie une autre marque ou une autre catégorie.'}
        </Empty>
      )}

      {open && (
        <VehicleSheet key={open.id} v={open} work={work} descriptionMax={data.descriptionMax} onClose={() => setOpenId(null)}
          onEdit={(body) => run(() => dealerEdit(companyId, open.id, body))} onSell={onSell} onOrder={onOrder} />
      )}
    </>
  )
}

function VehicleSheet({ v, work, descriptionMax, onClose, onEdit, onSell, onOrder }) {
  const [editing, setEditing] = useState(false)
  const facts = [
    ['Catégorie', v.categoryName],
    v.seats && ['Places', v.seats],
    ['Coffre', `${v.trunkSlots} cases`],
    ['Charge', kg(v.trunkWeight)],
  ].filter(Boolean)
  return (
    <Sheet label={v.label} onClose={onClose} wide>
      <div className="dt-hero">
        <VehicleImage id={v.id} category={v.category} alt={v.label} eager />
      </div>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <span>
            <small>{v.brand}</small>
            <h2>{v.name}</h2>
          </span>
          <strong>{usd(v.price)}</strong>
        </div>
        <dl className="dt-facts">
          {facts.map(([k, value]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {v.description && <p className="dt-text">{v.description}</p>}
        {!work && <p className="dt-note">Il te plaît ? Demande à un vendeur : il s’occupe de la plaque, des clés et des papiers.</p>}

        {work && (
          <div className="dt-buttons">
            {v.stock > 0 && (
              <button type="button" className="dt-button" onClick={() => onSell(v.id)}>
                Vendre ({v.stock} sur le parc)
              </button>
            )}
            {work.isLead && (
              <button type="button" className={`dt-button ${v.stock > 0 ? 'is-soft' : ''}`} onClick={() => onOrder(v.id)}>
                Commander
              </button>
            )}
            {work.isLead && !editing && (
              <button type="button" className="dt-button is-soft" onClick={() => setEditing(true)}>
                Modifier
              </button>
            )}
          </div>
        )}
        {work?.isLead && editing && <EditVehicle v={v} max={descriptionMax} onEdit={onEdit} onDone={() => setEditing(false)} />}
      </div>
    </Sheet>
  )
}

function EditVehicle({ v, max, onEdit, onDone }) {
  const [price, setPrice] = useState(String(v.price))
  const [description, setDescription] = useState(v.description)
  const save = async () => {
    // Prix vidé ou égal au prix conseillé : on suit le prix conseillé
    const value = price && Number(price) !== v.advised ? Number(price) : null
    if (await onEdit({ price: value, description })) onDone()
  }
  return (
    <>
      <Group title="Dans le catalogue" note={`Prix conseillé : ${usd(v.advised)}. Laisse vide pour le suivre.`}>
        <div className="dt-row">
          <span className="dt-row-text">Proposé aux clients</span>
          <Switch on={!v.hidden} label="Proposé aux clients" onChange={(on) => onEdit({ hidden: !on })} />
        </div>
        <label className="dt-row">
          <span className="dt-row-text">Prix</span>
          <span className="dt-money">
            <input inputMode="numeric" value={price} placeholder={String(v.advised)} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 8))} />$
          </span>
        </label>
        <label className="dt-row is-column">
          <span>Description</span>
          <textarea rows={3} maxLength={max} value={description} placeholder="État, options, histoire du véhicule…" onChange={(e) => setDescription(e.target.value)} />
        </label>
      </Group>
      <div className="dt-buttons">
        <button type="button" className="dt-button" onClick={save}>
          <Glyph name="check" /> Enregistrer
        </button>
      </div>
    </>
  )
}
