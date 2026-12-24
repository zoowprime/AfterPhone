/* =========================================
   NOM D'UNE DROGUE, demandé avant de la fabriquer (obligatoire, règlement illégal 8)
   names : noms déjà utilisés par la faction, à reprendre d'un clic.
   Règles et doublons entre groupes : AfterBot src/illegal/drugs.js
   ========================================= */

export const brandReady = (value) => (value || '').trim().length >= 2

export default function BrandField({ value, names = [], max = 24, onChange }) {
  return (
    <div className="pn-drugname">
      <label>
        <span>Nom de ta production</span>
        <input
          className="pn-input"
          value={value || ''}
          maxLength={max}
          placeholder="Son nom dans la rue"
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      {names.length > 0 && (
        <div className="pn-drugname-names">
          {names.map((n) => (
            <button key={n} type="button" className={n === value ? 'is-on' : ''} onClick={() => onChange(n)}>
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
