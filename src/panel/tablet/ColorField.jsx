/* =========================================
   COULEUR D'UN VÉHICULE : pastilles, ou nom libre (« bleu nuit »)
   Vente au concessionnaire et customs du garage.
   ========================================= */

const COLORS = [
  ['Noir', '#15161a'], ['Blanc', '#f7f7f5'], ['Gris', '#8a8f98'], ['Rouge', '#c81e2c'], ['Bleu', '#1f55c4'], ['Vert', '#1e7a47'],
  ['Jaune', '#f2c119'], ['Orange', '#ec6a1c'], ['Rose', '#ee5fa7'], ['Violet', '#6f3cc4'], ['Turquoise', '#19b5b0'], ['Marron', '#6a4326'],
]

export default function ColorField({ value, max, onChange }) {
  return (
    <>
      <div className="dt-colors">
        {COLORS.map(([name, hex]) => (
          <button key={name} type="button" className={value === name ? 'is-on' : ''} style={{ '--paint': hex }} aria-label={name} title={name} aria-pressed={value === name} onClick={() => onChange(name)} />
        ))}
      </div>
      <label className="dt-row">
        <span className="dt-row-text">Nom de la couleur</span>
        <input className="dt-input" value={value} maxLength={max} placeholder="Bleu nuit, chrome…" onChange={(e) => onChange(e.target.value)} />
      </label>
    </>
  )
}
