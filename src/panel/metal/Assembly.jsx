import { useState } from 'react'
import { ConfirmDialog, QuantityField } from '../common/Dialog'
import { metalAssemble } from '../panelApi'
import { ItemImage } from './Workshop'

/* =========================================
   MÉTALLURGIE → ASSEMBLAGE
   Des objets du stockage deviennent un kit ou une caisse, rangé dans le stockage.
   Une caisse tient dans une seule case et s'ouvre depuis l'inventaire.
   ========================================= */

export default function Assembly({ companyId, data, onToast, onChange }) {
  const [pack, setPack] = useState(null)
  const [count, setCount] = useState(1)
  const possible = (p) => Math.min(data.maxPacks, ...p.cost.map((c) => Math.floor(c.have / c.quantity)))
  const groups = [...new Set(data.packs.map((p) => p.group))]

  return (
    <>
      <p className="pn-muted">Prépare des lots prêts à livrer. Une caisse prend une seule case : l’acheteur l’ouvre depuis son inventaire et récupère tout le contenu.</p>
      {groups.map((g) => (
        <section key={g} className="pn-staff-card">
          <header>
            <h3>{g}</h3>
          </header>
          <ul className="pn-metal-packs">
            {data.packs
              .filter((p) => p.group === g)
              .map((p) => (
                <li key={p.id} className={possible(p) ? 'is-ready' : ''}>
                  <ItemImage id={p.id} size={76} />
                  <div>
                    <strong>{p.name}</strong>
                    <small>{p.stock} en stock</small>
                  </div>
                  <ul>
                    {p.cost.map((c) => (
                      <li key={c.itemId} className={c.have >= c.quantity ? 'is-ok' : 'is-short'}>
                        <ItemImage id={c.itemId} size={24} />
                        <span>{c.name}</span>
                        <b>
                          {c.have} / {c.quantity}
                        </b>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="pn-mini"
                    disabled={!possible(p)}
                    onClick={() => {
                      setCount(1)
                      setPack(p)
                    }}
                  >
                    {possible(p) ? 'Assembler' : 'Pièces manquantes'}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {pack && (
        <ConfirmDialog
          title={`Assembler · ${pack.name}`}
          icon="bag"
          confirmLabel="Assembler"
          motifAutoFocus={false}
          onClose={() => setPack(null)}
          onConfirm={async () => {
            const out = await metalAssemble(companyId, pack.id, Number(count) || 1)
            setPack(null)
            onToast?.(out.message)
            onChange()
          }}
          extra={possible(pack) > 1 ? <QuantityField value={count} max={possible(pack)} onChange={setCount} /> : null}
        >
          <p className="pn-muted">Les pièces sortent du stockage, le lot y entre.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
