import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import ItemImage from '../items/ItemImage'
import { garageCancel, garageJob, garageModel, garageModels, garagePlate, garagePrices, garageWork } from '../panelApi'
import VehicleImage from '../vehicles/VehicleImage'
import ColorField from './ColorField'
import { Empty, Glyph, Group, PlateField, SearchField, Segments, count, day, plain, usd } from './ui'
import './GarageApps.css'

/* =========================================
   APPS DU GARAGE (tablette d'entreprise)
   Customs : choisir le modèle, les customs par catégorie comme dans GTA 6, puis la plaque
             du client. Il reçoit la facture ; payée, les customs sont sur son véhicule.
   Atelier : les outils et leur usure, les fournitures.
   Tarifs  : le prix de chaque custom (patron et responsables).
   Règles et données : AfterBot src/garage/.
   ========================================= */

// État du garage, relu à l'ouverture de l'app et après chaque action
function useGarage(companyId, run) {
  const [garage, setGarage] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    garageWork(companyId)
      .then(setGarage)
      .catch((e) => setError(e.message))
  }, [companyId])
  const act = useCallback(async (fn) => {
    const out = await run(fn)
    if (out?.garage) setGarage(out.garage)
    return out
  }, [run])
  return { garage, error, act }
}

/* ---------- Customs ---------- */
const JOB = { pending: 'À payer', paid: 'Posée', cancelled: 'Annulée' }

export function CustomsApp({ companyId, run, show }) {
  const { garage, error, act } = useGarage(companyId, run)
  const [tab, setTab] = useState('new')
  const [target, setTarget] = useState(null) // { modelId, plate }
  if (error) return <Empty title={error} />
  if (!garage) return <p className="dt-note">Chargement…</p>
  const waiting = garage.jobs.filter((j) => j.status === 'pending').length
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Customs</h1>
          <p>
            {tab === 'new' && target ? (
              <button type="button" className="dt-link" onClick={() => setTarget(null)}>Tous les modèles</button>
            ) : 'Le propriétaire paie sa facture, les customs sont sur son véhicule'}
          </p>
        </div>
        <Segments value={tab} onChange={setTab} options={[{ id: 'new', label: 'Poser' }, { id: 'jobs', label: 'Travaux', count: waiting }]} />
      </header>
      {tab === 'new' && !target && <ModelPicker companyId={companyId} onPick={setTarget} />}
      {tab === 'new' && target && (
        <Workbench key={target.modelId} companyId={companyId} target={target} garage={garage} onTools={() => show('tools')}
          onSend={async (body) => {
            if (!(await act(() => garageJob(companyId, body)))) return
            setTarget(null)
            setTab('jobs')
          }} />
      )}
      {tab === 'jobs' && (
        <Group>
          {!garage.jobs.length && <p className="dt-note">Aucune custom posée pour l’instant.</p>}
          {garage.jobs.map((j) => (
            <div key={j.id} className="dt-row">
              <span className="dt-row-text">
                <strong>{j.label}, {j.plate}</strong>
                <small>{j.lines.join(' · ')}</small>
                <small>{j.owner}, {usd(j.total)}. {day(j.at)}, par {j.by}</small>
              </span>
              <span className={`dt-state is-${j.status}`}>{JOB[j.status]}</span>
              {j.canCancel && (
                <button type="button" className="dt-link is-red" onClick={() => act(() => garageCancel(companyId, j.id))}>Annuler</button>
              )}
            </div>
          ))}
        </Group>
      )}
    </>
  )
}

// Choisir le modèle, ou saisir la plaque pour y aller tout droit
function ModelPicker({ companyId, onPick }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const words = useDeferredValue(plain(query.trim()))
  const [category, setCategory] = useState('')
  const [plate, setPlate] = useState('')
  const [plateError, setPlateError] = useState('')
  useEffect(() => {
    garageModels(companyId)
      .then(setList)
      .catch((e) => setError(e.message))
  }, [companyId])
  const shown = useMemo(() => (list?.models || []).filter((m) => (!category || m.category === category) && (!words || plain(m.label).includes(words))), [list, category, words])

  const byPlate = (e) => {
    e.preventDefault()
    garagePlate(companyId, plate)
      .then((v) => onPick({ modelId: v.modelId, plate: v.plate }))
      .catch((err) => setPlateError(err.message))
  }
  if (error) return <Empty title={error} />
  if (!list) return <p className="dt-note">Chargement des véhicules…</p>
  return (
    <>
      <div className="dt-tools">
        <SearchField value={query} onChange={setQuery} placeholder="Marque ou modèle" />
        <form className="dt-by-plate" onSubmit={byPlate}>
          <input value={plate} maxLength={8} placeholder="Plaque" aria-label="Ouvrir avec une plaque" autoComplete="off" spellCheck="false"
            onChange={(e) => {
              setPlate(e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, ''))
              setPlateError('')
            }} />
          <button type="submit" disabled={!plate.trim()} aria-label="Ouvrir ce véhicule"><Glyph name="chevron" /></button>
        </form>
      </div>
      {plateError && <p className="dt-error" role="alert">{plateError}</p>}
      <div className="dt-chips">
        {[{ id: '', name: 'Tout' }, ...list.categories].map((c) => (
          <button key={c.id} type="button" className={c.id === category ? 'is-on' : ''} aria-pressed={c.id === category} onClick={() => setCategory(c.id)}>{c.name}</button>
        ))}
      </div>
      <div className="dt-cars">
        {shown.map((m) => (
          <button key={m.id} type="button" className="dt-car" onClick={() => onPick({ modelId: m.id, plate: '' })}>
            <VehicleImage id={m.id} category={m.category} />
            <span className="dt-car-text">
              <small>{m.brand}</small>
              <strong>{m.name}</strong>
            </span>
          </button>
        ))}
      </div>
      {!shown.length && <Empty title="Aucun véhicule">Essaie une autre marque ou une autre catégorie.</Empty>}
    </>
  )
}

// Le véhicule de la plaque saisie : { vehicle } ou { error }
function usePlate(companyId, plate) {
  const [found, setFound] = useState({})
  const key = plate.trim()
  useEffect(() => {
    if (!key) return undefined
    let gone = false
    const t = setTimeout(() => {
      garagePlate(companyId, key)
        .then((vehicle) => !gone && setFound({ key, vehicle }))
        .catch((e) => !gone && setFound({ key, error: e.message }))
    }, 350)
    return () => {
      gone = true
      clearTimeout(t)
    }
  }, [companyId, key])
  return key && found.key === key ? found : {}
}

function Workbench({ companyId, target, garage, onSend, onTools }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [group, setGroup] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [picks, setPicks] = useState({}) // { catégorie: { option, color } }
  const [plate, setPlate] = useState(target.plate)
  const found = usePlate(companyId, plate)
  useEffect(() => {
    garageModel(companyId, target.modelId)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [companyId, target.modelId])

  if (error) return <Empty title={error} />
  if (!data) return <p className="dt-note">Chargement des customs…</p>
  const { model, categories } = data
  const groups = data.groups.filter((g) => categories.some((c) => c.group === g.id))
  const tab = group || groups[0]?.id
  const vehicle = found.vehicle
  const wrong = vehicle && vehicle.modelId !== model.id
  const mounted = new Map(!wrong && vehicle ? vehicle.mounted.map((m) => [m.category, m]) : [])

  const set = (id, pick) => setPicks((p) => {
    const next = { ...p }
    if (pick) next[id] = pick
    else delete next[id]
    return next
  })
  const lines = categories.filter((c) => picks[c.id]).map((c) => {
    const { option, color = '' } = picks[c.id]
    const stock = option === data.stockId
    const o = c.options.find((x) => x.id === option)
    return { category: c.id, name: c.name, option, color, optionName: stock ? 'D’origine' : o.name, price: stock ? data.stockPrice : o.price, missing: c.color && !c.colorFree && !stock && !color.trim() }
  })
  const total = lines.reduce((s, l) => s + l.price, 0)
  const full = lines.length >= data.maxLines
  const empty = garage.tools.filter((t) => !t.left && !t.spare && lines.some((l) => categories.find((c) => c.id === l.category).tool === t.id))
  const ready = lines.length > 0 && vehicle && !wrong && !lines.some((l) => l.missing)

  return (
    <div className="dt-shop is-garage">
      <div>
        <div className="dt-bench">
          <VehicleImage id={model.id} category={model.category} alt={model.label} eager />
          <span>
            <small>{model.brand}</small>
            <strong>{model.name}</strong>
            {model.specialist && <em className="dt-tag">{model.specialist}</em>}
          </span>
        </div>
        {!model.known && <p className="dt-note">Les pièces de ce véhicule ne sont pas encore connues : seules les customs communes sont proposées.</p>}
        <div className="dt-chips">
          {groups.map((g) => {
            const n = lines.filter((l) => categories.find((c) => c.id === l.category).group === g.id).length
            return (
              <button key={g.id} type="button" className={g.id === tab ? 'is-on' : ''} aria-pressed={g.id === tab} onClick={() => setGroup(g.id)}>
                {g.name}{n > 0 ? ` (${n})` : ''}
              </button>
            )
          })}
        </div>
        <Group>
          {categories.filter((c) => c.group === tab).map((c) => (
            <Category key={c.id} c={c} pick={picks[c.id]} on={mounted.get(c.id)} open={openId === c.id} data={data} locked={full && !picks[c.id]}
              onToggle={() => setOpenId(openId === c.id ? null : c.id)} onPick={(pick) => set(c.id, pick)} />
          ))}
        </Group>
      </div>
      <div className="dt-cart">
        <PlateField title="Plaque du client" dice={false} value={plate} onChange={setPlate}
          note={found.error || (wrong ? `Cette plaque est sur un autre modèle : ${vehicle.label}.` : vehicle ? `${vehicle.owner}, ${vehicle.color}` : 'Elle est sur la carte grise du véhicule.')} />
        <Group title="Devis">
          {!lines.length && <p className="dt-note">Choisis des customs dans la liste.</p>}
          {lines.map((l) => (
            <div key={l.category} className="dt-row">
              <span className="dt-row-text">
                <strong>{l.name}</strong>
                <small className={l.missing ? 'is-missing' : ''}>{l.optionName}{l.missing ? ', choisis la couleur' : l.color ? `, ${l.color}` : ''}</small>
              </span>
              <span className="dt-muted">{usd(l.price)}</span>
              <button type="button" className="dt-drop" onClick={() => set(l.category, null)} aria-label={`Retirer ${l.name}`}><Glyph name="close" /></button>
            </div>
          ))}
          {lines.length > 0 && (
            <div className="dt-row">
              <span className="dt-row-text"><strong>Total</strong></span>
              <strong>{usd(total)}</strong>
            </div>
          )}
        </Group>
        {empty.length > 0 && (
          <p className="dt-error">
            Il manque : {empty.map((t) => t.name).join(', ')}. <button type="button" className="dt-link" onClick={onTools}>Voir l’atelier</button>
          </p>
        )}
        <button type="button" className="dt-button is-full" disabled={!ready} onClick={() => onSend({ modelId: model.id, plate, total, lines: lines.map(({ category, option, color }) => ({ category, option, color })) })}>
          Remettre la facture
        </button>
        {full && <p className="dt-note">{data.maxLines} customs au plus par facture.</p>}
      </div>
    </div>
  )
}

function Category({ c, pick, on, open, locked, data, onToggle, onPick }) {
  const prices = c.options.map((o) => o.price)
  const same = Math.min(...prices) === Math.max(...prices)
  const chosen = pick && (pick.option === data.stockId ? 'D’origine' : c.options.find((o) => o.id === pick.option).name)
  const choose = (option) => onPick(pick?.option === option ? null : { ...pick, option })
  return (
    <div className={`dt-custom ${open ? 'is-open' : ''}`}>
      <button type="button" className="dt-row is-button" aria-expanded={open} onClick={onToggle}>
        <span className="dt-row-text">
          <strong>{c.name}</strong>
          <small>{on ? `Monté : ${on.optionName}${on.color ? `, ${on.color}` : ''}` : `${count(c.options.length)} choix`}</small>
        </span>
        {chosen ? <span className="dt-tag">{chosen}</span> : <span className="dt-muted">{same ? '' : 'dès '}{usd(Math.min(...prices))}</span>}
        <Glyph name="chevron" />
      </button>
      {open && (
        <div className="dt-custom-body">
          <div className={`dt-options ${same && c.options.length > 1 ? 'is-many' : ''}`}>
            {c.options.map((o) => (
              <button key={o.id} type="button" className={pick?.option === o.id ? 'is-on' : ''} aria-pressed={pick?.option === o.id} disabled={locked} onClick={() => choose(o.id)}>
                {o.name}{!same && <small>{usd(o.price)}</small>}
              </button>
            ))}
            {on && (
              <button type="button" className={pick?.option === data.stockId ? 'is-on' : ''} aria-pressed={pick?.option === data.stockId} disabled={locked} onClick={() => choose(data.stockId)}>
                D’origine<small>{usd(data.stockPrice)}</small>
              </button>
            )}
          </div>
          {c.color && pick && pick.option !== data.stockId && (
            <ColorField value={pick.color || ''} max={data.colorMax} onChange={(color) => onPick({ ...pick, color })} />
          )}
        </div>
      )}
    </div>
  )
}

/* ---------- Atelier ---------- */
export function ToolsApp({ data, companyId, run, show }) {
  const { garage, error } = useGarage(companyId, run)
  if (error) return <Empty title={error} />
  if (!garage) return <p className="dt-note">Chargement…</p>
  const thumb = (t) => <span className="dt-thumb"><ItemImage id={t.id} category={t.category} /></span>
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Atelier</h1>
          <p>Chaque custom posée use son outil. À zéro, il casse et le suivant du stock le remplace.</p>
        </div>
        <button type="button" className="dt-button" onClick={() => show('suppliers')}>{data.me.isLead ? 'Commander à la métallurgie' : 'Voir les fournisseurs'}</button>
      </header>
      <Group title="Outils">
        {garage.tools.map((t) => {
          const share = (t.left || (t.spare ? t.max : 0)) / t.max // le prochain sort neuf de la réserve
          return (
            <div key={t.id} className={`dt-row ${t.left || t.spare ? '' : 'is-out'}`}>
              {thumb(t)}
              <span className="dt-row-text">
                <strong>{t.name}</strong>
                <span className={`dt-wear ${share <= 0.2 ? 'is-low' : share <= 0.5 ? 'is-mid' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={t.max} aria-valuenow={share * t.max} aria-label={`Usure : ${t.name}`}>
                  <i style={{ width: `${share * 100}%` }} />
                </span>
                <small>{t.left ? `${t.left} poses sur ${t.max}` : t.spare ? `Neuf, ${t.max} poses` : 'Il n’y en a plus'}</small>
              </span>
              <span className="dt-muted">{count(t.spare)} en réserve</span>
            </div>
          )
        })}
      </Group>
      <Group title="Fournitures" note="Un lot de boulons par passage pour la carrosserie, le moteur et le châssis. Un kit de custom par kit complet.">
        {garage.supplies.map((s) => (
          <div key={s.id} className={`dt-row ${s.stock ? '' : 'is-out'}`}>
            {thumb(s)}
            <span className="dt-row-text"><strong>{s.name}</strong></span>
            <span className="dt-muted">{count(s.stock)} en stock</span>
          </div>
        ))}
      </Group>
    </>
  )
}

/* ---------- Tarifs ---------- */
export function PricesApp({ companyId, run }) {
  const { garage, error, act } = useGarage(companyId, run)
  const [edits, setEdits] = useState({}) // { clé: texte } : ce qui a été touché
  if (error) return <Empty title={error} />
  if (!garage?.prices) return <p className="dt-note">Chargement…</p>
  const changed = Object.entries(edits).filter(([key, text]) => {
    const p = garage.prices.find((x) => x.key === key)
    return Number(text || p.advised) !== p.price
  })
  const save = async () => {
    const values = Object.fromEntries(changed.map(([key, text]) => [key, text ? Number(text) : null]))
    if (await act(() => garagePrices(companyId, values))) setEdits({})
  }
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Tarifs</h1>
          <p>Le prix de chaque custom dans ton garage. Vide : prix conseillé.</p>
        </div>
        <button type="button" className="dt-button" disabled={!changed.length} onClick={save}>
          {changed.length ? `Enregistrer (${changed.length})` : 'Enregistrer'}
        </button>
      </header>
      {garage.groups.map((g) => (
        <Group key={g.id} title={g.name}>
          {garage.prices.filter((p) => p.group === g.id).map((p) => (
            <label key={p.key} className="dt-row">
              <span className="dt-row-text">
                {p.name}
                {p.own && <small>Conseillé : {usd(p.advised)}</small>}
              </span>
              <span className="dt-money">
                <input inputMode="numeric" value={edits[p.key] ?? p.price} placeholder={String(p.advised)} onFocus={(e) => e.target.select()}
                  onChange={(e) => setEdits((x) => ({ ...x, [p.key]: e.target.value.replace(/\D/g, '').slice(0, 6) }))} />$
              </span>
            </label>
          ))}
        </Group>
      ))}
    </>
  )
}
