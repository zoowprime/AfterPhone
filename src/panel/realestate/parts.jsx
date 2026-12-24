import { useDeferredValue, useMemo, useState } from 'react'
import { Empty, SearchField, kg, plain } from '../tablet/ui'
import PropertyImage from './PropertyImage'

/* =========================================
   PIÈCES DE LA TABLETTE IMMOBILIÈRE
   PropertyGrid : recherche, filtre par type et cartes, rangées par quartier.
   ========================================= */

export const friday = (ms) => new Date(ms).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

export const Thumb = ({ p }) => (
  <span className="dt-thumb">
    <PropertyImage p={p} />
  </span>
)

export function facts(p) {
  return [
    ['Quartier', p.area],
    ['Type', p.typeName],
    ['Stockage', `${p.maxSlots} cases`],
    ['Charge', kg(p.maxWeight)],
    p.places > 0 && ['Garage', `${p.places} place${p.places > 1 ? 's' : ''}`],
  ].filter(Boolean)
}

export const Facts = ({ list }) => (
  <dl className="dt-facts">
    {list.map(([k, value]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
)

// foot(p) : ce qui s'affiche en bas de chaque carte
export function PropertyGrid({ list, types, foot, onOpen, empty }) {
  const [query, setQuery] = useState('')
  const words = useDeferredValue(plain(query.trim()))
  const [type, setType] = useState('')
  const shownTypes = types.filter((t) => list.some((p) => p.type === t.id))
  const kind = shownTypes.some((t) => t.id === type) ? type : ''
  const areas = useMemo(() => {
    const found = list.filter((p) => (!kind || p.type === kind) && (!words || plain(`${p.name} ${p.area} ${p.typeName}`).includes(words)))
    return [...new Set(found.map((p) => p.area))].sort((a, b) => a.localeCompare(b, 'fr')).map((area) => ({ area, list: found.filter((p) => p.area === area) }))
  }, [list, kind, words])
  if (!list.length) return empty
  return (
    <>
      <div className="dt-tools">
        <SearchField value={query} onChange={setQuery} placeholder="Nom ou quartier" />
      </div>
      {shownTypes.length > 1 && (
        <div className="dt-chips">
          {[{ id: '', name: 'Tout' }, ...shownTypes].map((t) => (
            <button key={t.id} type="button" className={t.id === kind ? 'is-on' : ''} aria-pressed={t.id === kind} onClick={() => setType(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
      )}
      {areas.map((s) => (
        <section key={s.area} className="dt-section">
          <h2>
            {s.area} <small>{s.list.length}</small>
          </h2>
          <div className="dt-cars">
            {s.list.map((p) => (
              <button key={p.id} type="button" className="dt-car" onClick={() => onOpen(p.id)}>
                <PropertyImage p={p} />
                <span className="dt-car-text">
                  <small>{p.typeName}</small>
                  <strong>{p.name}</strong>
                  <span className="dt-car-foot">{foot(p)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {!areas.length && <Empty title="Aucun bien">Essaie un autre nom, un autre quartier ou un autre type.</Empty>}
    </>
  )
}
