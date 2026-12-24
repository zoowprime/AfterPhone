import { useCallback, useEffect, useRef, useState } from 'react'
import StorageBoard from '../common/StorageBoard'
import { Icon } from '../icons'
import { formatKg, loadVehicle, loadVehicles, moveTrunkItem, openTrunk } from '../panelApi'
import VehicleImage from './VehicleImage'
import './VehiclesPanel.css'

/* =========================================
   MES VÉHICULES (onglet Actions)
   Mes véhicules et ceux dont j'ai une clé. Le coffre s'ouvre et se ferme ; ouvert, on y
   range depuis son inventaire ou depuis le stockage de son entreprise (caisses lourdes).
   Rangement : ../common/StorageBoard.jsx.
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
  const back = (
    <button type="button" className="pn-mini pn-job-back" onClick={onBack}>
      <span className="pn-job-back-arrow"><Icon name="chevron" size={16} /></span> Tous mes véhicules
    </button>
  )
  if (error) return <>{back}<div className="pn-notice"><p>{error}</p></div></>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const { vehicle: v, customs = [], trunk, me, company } = data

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
      {trunk && <StorageBoard box={{ ...trunk, id: 'trunk', title: 'Coffre', icon: 'car' }} me={me} company={company} busy={busy} onMove={move} />}
    </>
  )
}
