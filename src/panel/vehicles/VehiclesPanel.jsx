import { useCallback, useEffect, useRef, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog, QuantityField } from '../common/Dialog'
import { Icon } from '../icons'
import { formatCount, formatKg, itemIconUrl, loadVehicle, loadVehicles, moveTrunkItem, openTrunk } from '../panelApi'
import { DragGhost, useItemDrag } from '../pages/useItemDrag'
import '../pages/InventoryPage.css'
import VehicleImage from './VehicleImage'
import './VehiclesPanel.css'

/* =========================================
   MES VÉHICULES (onglet Actions)
   Mes véhicules et ceux dont j'ai une clé. Le coffre s'ouvre et se ferme ; ouvert, on y
   range depuis son inventaire ou depuis le stockage de son entreprise (caisses lourdes).
   Glisser un objet d'un côté à l'autre déplace toute la pile ; le toucher : choisir combien.
   Règles : AfterBot src/dealership/vehicles.js. params.vehicleId : ouvrir ce véhicule.
   ========================================= */

export const Plate = ({ children }) => <span className="pn-plate">{children}</span>

export default function VehiclesPanel({ params, onToast }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState(params?.vehicleId || null)
  const load = useCallback(() => {
    loadVehicles()
      .then((d) => {
        setList(d.vehicles)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    if (!openId) load()
  }, [load, openId])

  if (openId) return <VehicleTrunk key={openId} id={openId} onBack={() => setOpenId(null)} onToast={onToast} />
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!list) return <p className="pn-loading">Chargement…</p>
  if (!list.length) {
    return (
      <div className="pn-staff-card pn-vehicles-none">
        <Icon name="car" size={34} />
        <p>Tu n’as pas encore de véhicule. Va voir un concessionnaire ouvert dans l’onglet Métiers.</p>
      </div>
    )
  }
  return (
    <div className="pn-vehicles">
      {list.map((v) => (
        <button key={v.id} type="button" className="pn-vehicle" onClick={() => setOpenId(v.id)}>
          <VehicleImage id={v.modelId} category={v.category} />
          <span className="pn-vehicle-text">
            <span>
              <strong>{v.label}</strong>
              <small>{v.own ? v.color : `À ${v.owner}, tu as une clé`}</small>
            </span>
            <Plate>{v.plate}</Plate>
          </span>
          <span className={`pn-vehicle-lock ${v.open ? 'is-open' : ''}`}>
            <Icon name="lock" size={14} /> {v.open ? 'Coffre ouvert' : 'Coffre fermé'}
          </span>
        </button>
      ))}
    </div>
  )
}

/* ---------- Un véhicule et son coffre ---------- */
function VehicleTrunk({ id, onBack, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [side, setSide] = useState('me') // me : mon inventaire ; company : stockage de mon entreprise
  const [asked, setAsked] = useState(null) // { item, from, to } : choisir la quantité
  const [busy, setBusy] = useState(false)
  const working = useRef(false)

  useEffect(() => {
    loadVehicle(id)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [id])

  const act = async (call) => {
    if (working.current) return false
    working.current = true
    setBusy(true)
    try {
      setData(await call())
      return true
    } catch (e) {
      onToast(e.message)
      return false
    } finally {
      working.current = false
      setBusy(false)
    }
  }
  const move = (from, to, item, quantity) => act(() => moveTrunkItem(id, { from, to, slotId: item.id, quantity }))
  const pick = (from, item) => {
    const to = from === 'trunk' ? side : 'trunk'
    if (item.stackable && item.quantity > 1) setAsked({ item, from, to })
    else move(from, to, item, 1)
  }

  // Un côté n'accepte que ce qui vient de l'autre
  const accepts = ({ from }, zone) => (zone === 'trunk' ? from !== 'trunk' : zone === side && from === 'trunk')
  const onDrop = (payload, zone) =>
    accepts(payload, zone) ? { land: zone, vanish: true, done: move(payload.from, zone, payload.item, payload.item.quantity) } : null
  const { drag, dragProps, dropProps, ghostRef } = useItemDrag({ accepts, zoneOfArea: () => null, onDrop, disabled: busy })

  const back = (
    <button type="button" className="pn-mini pn-job-back" onClick={onBack}>
      <span className="pn-job-back-arrow"><Icon name="chevron" size={16} /></span> Tous mes véhicules
    </button>
  )
  if (error) return <>{back}<div className="pn-notice"><p>{error}</p></div></>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const { vehicle: v, customs = [], trunk, me, company } = data
  const other = side === 'company' && company ? company : me
  const locked = side === 'company' && company && !company.canTake

  return (
    <>
      {back}
      <section className="pn-staff-card pn-trunk-head">
        <VehicleImage id={v.modelId} category={v.category} alt={v.label} eager />
        <div>
          <Plate>{v.plate}</Plate>
          <h3>{v.label}</h3>
          <p className="pn-muted">
            {v.own ? `${v.color}. Acheté chez ${v.dealer}.` : `Appartient à ${v.owner}. Tu as une clé.`}
            {v.own && ` ${v.keys === 0 ? 'Aucune clé' : v.keys === 1 ? 'Une clé' : `${v.keys} clés`} sur toi.`}
          </p>
          <button type="button" className={`pn-button pn-trunk-lock ${v.open ? 'is-open' : ''}`} disabled={busy} onClick={() => act(() => openTrunk(id, !v.open))}>
            <Icon name={v.open ? 'lock' : 'key'} size={18} />
            {v.open ? 'Fermer le coffre' : 'Ouvrir le coffre'}
          </button>
        </div>
      </section>

      {customs.length > 0 && (
        <section className="pn-staff-card pn-customs">
          <h3><Icon name="car" size={20} /> Customs</h3>
          <dl>
            {customs.map((c) => (
              <div key={c.category}>
                <dt>{c.name}</dt>
                <dd>{c.optionName}{c.color && `, ${c.color}`}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {!trunk && <p className="pn-muted pn-trunk-closed">Coffre fermé : {v.maxSlots} cases, {formatKg(v.maxWeight)} maximum.</p>}
      {trunk && (
        <div className="pn-trunk" aria-busy={busy}>
          <section className="pn-staff-card" {...dropProps('trunk')} aria-label="Coffre">
            <header>
              <h3><Icon name="car" size={20} /> Coffre</h3>
              <span className="pn-badge is-dim">{trunk.slots.length}/{trunk.maxSlots} cases</span>
            </header>
            <div className="pn-company-gauge" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (trunk.weight / trunk.maxWeight) * 100)}%` }} />
            </div>
            <p className="pn-muted">{formatKg(trunk.weight)} sur {formatKg(trunk.maxWeight)}</p>
            <Cells slots={trunk.slots} count={trunk.maxSlots} from="trunk" dragProps={dragProps} onPick={pick} />
          </section>

          <section className="pn-staff-card" {...dropProps(side)} aria-label={side === 'company' ? 'Stockage' : 'Inventaire'}>
            <header>
              {company ? (
                <div className="pn-trunk-sides">
                  {[['me', 'Inventaire'], ['company', company.name]].map(([key, label]) => (
                    <button key={key} type="button" className={side === key ? 'is-on' : ''} aria-pressed={side === key} onClick={() => setSide(key)}>
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <h3><Icon name="bag" size={20} /> Inventaire</h3>
              )}
              {side === 'me' && <span className="pn-badge is-dim">{formatKg(me.weight)} / {formatKg(me.maxWeight)}</span>}
            </header>
            {locked && <p className="pn-muted">Le patron a bloqué les retraits : tu peux déposer, pas prendre.</p>}
            {!other.slots.length && <p className="pn-muted">{side === 'company' ? 'Le stockage est vide.' : 'Rien à ranger sur toi.'}</p>}
            <Cells slots={other.slots} from={side} dragProps={dragProps} onPick={pick} disabled={locked} />
          </section>
        </div>
      )}
      {trunk && <p className="pn-footnote">Touche un objet pour choisir combien en déplacer, ou glisse toute la pile de l’autre côté. Tes papiers restent sur toi.</p>}

      {asked && <MoveDialog {...asked} label={asked.to === 'trunk' ? 'Ranger' : 'Prendre'} onClose={() => setAsked(null)} onMove={(n) => move(asked.from, asked.to, asked.item, n)} />}
      <DragGhost drag={drag} ghostRef={ghostRef} accepted={drag?.over && accepts(drag.payload, drag.over)} />
    </>
  )
}

// Mêmes cases que l'inventaire. count : cases vides comprises (coffre)
function Cells({ slots, count = 0, from, dragProps, onPick, disabled = false }) {
  return (
    <ul className="pn-inv-grid pn-trunk-grid">
      {slots.map((item) => (
        <li key={item.id}>
          <button type="button" className="pn-item" title={item.name} disabled={disabled} {...(disabled ? {} : dragProps({ from, item }))} onClick={() => onPick(from, item)}>
            <span className="pn-item-icon">
              <img src={itemIconUrl(item.icon)} alt="" loading="lazy" />
            </span>
            <span className="pn-item-name">{item.name}</span>
            <span className="pn-item-meta">{item.cash ? formatMoney(item.quantity * 100) : `x${formatCount(item.quantity)} · ${formatKg(item.weight)}`}</span>
          </button>
        </li>
      ))}
      {Array.from({ length: Math.max(0, count - slots.length) }, (_, i) => (
        <li key={`empty-${i}`}><span className="pn-item is-empty" /></li>
      ))}
    </ul>
  )
}

function MoveDialog({ item, label, onMove, onClose }) {
  const [quantity, setQuantity] = useState(item.quantity)
  return (
    <ConfirmDialog
      title={`${label} : ${item.name}`}
      icon="bag"
      confirmLabel={label}
      onClose={onClose}
      onConfirm={async () => {
        onClose()
        await onMove(Number(quantity) || 1)
      }}
      extra={<QuantityField label={item.cash ? 'Montant ($)' : 'Quantité'} unit={item.cash ? ' $' : ''} value={quantity} max={item.quantity} onChange={setQuantity} />}
    />
  )
}
