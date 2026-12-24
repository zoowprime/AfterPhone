import { useDeferredValue, useMemo, useState } from 'react'
import ItemImage from '../items/ItemImage'
import { formatKg, tradeEdit } from '../panelApi'
import { Empty, Glyph, Group, SearchField, Segments, Sheet, Switch, count, plain, usd } from './ui'

/* =========================================
   APP CATALOGUE (tous les secteurs sauf concessionnaire)
   Clients : les produits en vente et leur prix. Jamais les quantités.
   Équipe  : pareil, avec le stock. La direction change prix et description, ou retire
   un produit de la vente.
   ========================================= */

export default function TradeCatalogue({ data, companyId, run, onSell }) {
  const work = data.me // absent pour un client
  const [query, setQuery] = useState('')
  const words = useDeferredValue(plain(query.trim()))
  const [category, setCategory] = useState('')
  const [side, setSide] = useState('on')
  const [openId, setOpenId] = useState(null)

  const sections = useMemo(() => {
    const list = data.items.filter(
      (i) => Boolean(i.hidden) === (side === 'off') && (!category || i.category === category) && (!words || plain(`${i.name} ${i.categoryName}`).includes(words)),
    )
    return data.categories.map((c) => ({ ...c, list: list.filter((i) => i.category === c.id) })).filter((c) => c.list.length)
  }, [data, side, category, words])
  const open = data.items.find((i) => i.id === openId)

  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Catalogue</h1>
          <p>{data.company.name}</p>
        </div>
        {work?.isLead && (
          <Segments value={side} onChange={setSide} options={[{ id: 'on', label: 'En vente' }, { id: 'off', label: 'Retirés', count: data.items.filter((i) => i.hidden).length }]} />
        )}
      </header>
      <div className="dt-tools">
        <SearchField value={query} onChange={setQuery} placeholder="Chercher un produit" />
      </div>
      {data.categories.length > 1 && (
        <div className="dt-chips">
          {[{ id: '', name: 'Tout' }, ...data.categories].map((c) => (
            <button key={c.id} type="button" className={c.id === category ? 'is-on' : ''} aria-pressed={c.id === category} onClick={() => setCategory(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      {sections.map((s) => (
        <section key={s.id} className="dt-section">
          <h2>
            {s.name} <small>{s.list.length}</small>
          </h2>
          <div className="dt-cars">
            {s.list.map((i) => (
              <button key={i.id} type="button" className="dt-car" onClick={() => setOpenId(i.id)}>
                <ItemImage id={i.id} category={i.category} />
                <span className="dt-car-text">
                  <strong>{i.name}</strong>
                  <Tags item={i} work={work} />
                  <span className="dt-car-foot">
                    {usd(i.price)}
                    {work && <em className={i.stock ? 'is-in' : ''}>{i.stock ? `${count(i.stock)} en stock` : 'Épuisé'}</em>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {!sections.length && (
        <Empty title={side === 'off' && !words ? 'Rien n’est retiré' : 'Aucun produit'}>
          {side === 'off' && !words ? 'Les produits que tu retires de la vente se retrouvent ici.' : 'Essaie un autre nom ou une autre catégorie.'}
        </Empty>
      )}
      {open && (
        <ItemSheet key={open.id} item={open} work={work} descriptionMax={data.descriptionMax} onClose={() => setOpenId(null)}
          onEdit={(body) => run(() => tradeEdit(companyId, open.id, body))} onSell={onSell} />
      )}
    </>
  )
}

function Tags({ item, work }) {
  if (item.only) return <span className="dt-tag">Réservé : {item.onlyName}</span>
  if (work && !item.clients) return <span className="dt-tag is-warn">Vendu aux entreprises</span>
  return null
}

function ItemSheet({ item, work, descriptionMax, onClose, onEdit, onSell }) {
  const [editing, setEditing] = useState(false)
  return (
    <Sheet label={item.name} onClose={onClose} wide>
      <div className="dt-hero">
        <ItemImage id={item.id} category={item.category} alt={item.name} eager />
      </div>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <span>
            <small>{item.categoryName}</small>
            <h2>{item.name}</h2>
          </span>
          <strong>{usd(item.price)}</strong>
        </div>
        <Tags item={item} work={work} />
        <dl className="dt-facts">
          <div>
            <dt>Poids</dt>
            <dd>{formatKg(item.weight)}</dd>
          </div>
          {work && (
            <div>
              <dt>En stock</dt>
              <dd>{count(item.stock)}</dd>
            </div>
          )}
        </dl>
        {item.description && <p className="dt-text">{item.description}</p>}
        {!work && <p className="dt-note">Pour acheter, demande à un vendeur : il te remet la facture, et le produit arrive dans ton inventaire dès le paiement.</p>}
        {work && (
          <div className="dt-buttons">
            {item.clients && !item.hidden && item.stock > 0 && (
              <button type="button" className="dt-button" onClick={() => onSell(item.id)}>
                Vendre
              </button>
            )}
            {work.isLead && !editing && (
              <button type="button" className="dt-button is-soft" onClick={() => setEditing(true)}>
                Modifier
              </button>
            )}
          </div>
        )}
        {work?.isLead && editing && <EditItem item={item} max={descriptionMax} onEdit={onEdit} onDone={() => setEditing(false)} />}
      </div>
    </Sheet>
  )
}

function EditItem({ item, max, onEdit, onDone }) {
  const [price, setPrice] = useState(String(item.price))
  const [description, setDescription] = useState(item.description)
  const save = async () => {
    // Prix vidé ou égal au prix conseillé : on suit le prix conseillé
    const value = price && Number(price) !== item.advised ? Number(price) : null
    if (await onEdit({ price: value, description })) onDone()
  }
  return (
    <>
      <Group title="Dans le catalogue" note={`Prix conseillé : ${usd(item.advised)}. Laisse vide pour le suivre.`}>
        <div className="dt-row">
          <span className="dt-row-text">En vente</span>
          <Switch on={!item.hidden} label="En vente" onChange={(on) => onEdit({ hidden: !on })} />
        </div>
        <label className="dt-row">
          <span className="dt-row-text">Prix</span>
          <span className="dt-money">
            <input inputMode="numeric" value={price} placeholder={String(item.advised)} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 6))} />$
          </span>
        </label>
        <label className="dt-row is-column">
          <span>Description</span>
          <textarea rows={3} maxLength={max} value={description} placeholder="Ce que le client doit savoir" onChange={(e) => setDescription(e.target.value)} />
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
