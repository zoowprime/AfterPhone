import { useCallback, useEffect, useState } from 'react'
import TripMap from '../map/TripMap'
import { taxiDuty, taxiFares, taxiMeter, taxiQuote, taxiRanking, taxiStep, taxiWork } from '../panelApi'
import { BuyerField, Empty, Glyph, Group, Segments, Switch, day, usd } from './ui'
import './TaxiApps.css'

/* =========================================
   APPS DE RYDEME (tablette d'entreprise)
   Courses    : prendre son service, accepter une commande, la mener jusqu'à la facture.
   Compteur   : le client est déjà dans la voiture : placer départ et destination, voir les
                kilomètres et le prix, démarrer.
   Classement : le meilleur coursier, calculé tout seul (direction).
   Tarifs     : prise en charge, prix au km, minimum, part du chauffeur (direction).
   Règles et distances : AfterBot src/taxi/.
   ========================================= */

const EVERY_MS = 6000
const NO_TRIP = { from: null, to: null, line: null }
const km = (meters) => `${(meters / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`
const hour = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`
const starsText = (n) => `${n.toLocaleString('fr-FR')} ★`

const STATE = { pending: 'À prendre', accepted: 'En route vers le client', arrived: 'Au point de départ', started: 'Client à bord', billed: 'À payer', paid: 'Payée', cancelled: 'Annulée' }

// État de la compagnie, relu souvent (nouvelles commandes) et après chaque action
function useTaxi(companyId, run) {
  const [taxi, setTaxi] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    const load = () => taxiWork(companyId)
      .then((next) => alive && setTaxi((old) => (old && old.now > next.now ? old : next)))
      .catch((e) => alive && setError(e.message))
    load()
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [companyId])
  const act = useCallback(async (fn) => {
    const out = await run(fn)
    if (out?.taxi) setTaxi(out.taxi)
    return out
  }, [run])
  return { taxi, error, act }
}

export default function TaxiApps({ app, companyId, run, show }) {
  const { taxi, error, act } = useTaxi(companyId, run)
  if (!taxi) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  const common = { companyId, taxi, act, show }
  if (app === 'rides') return <RidesApp {...common} />
  if (app === 'meter') return <MeterApp {...common} />
  if (app === 'ranking') return <RankingApp {...common} />
  return <FaresApp {...common} />
}

/* ---------- Courses ---------- */

function DutyCard({ companyId, taxi, act }) {
  const { on, vehicleId } = taxi.duty
  const [picked, setPicked] = useState(null) // véhicule choisi avant de prendre son service
  const car = picked ?? vehicleId ?? ''
  const set = (next, id) => act(() => taxiDuty(companyId, next, id || null))
  return (
    <div className="dt-list">
      <div className="dt-row">
        <span className="dt-row-text">
          <strong>{on ? 'En service' : 'Hors service'}</strong>
          <small>{on ? 'Tu reçois chaque nouvelle commande sur ton téléphone.' : 'Prends ton service pour recevoir des courses.'}</small>
        </span>
        <Switch on={on} label="En service" onChange={(next) => set(next, car)} />
      </div>
      <label className="dt-row">
        <span className="dt-row-text">Mon véhicule</span>
        <span className="dt-select">
          <select value={car} onChange={(e) => {
            setPicked(e.target.value)
            if (on) set(true, e.target.value)
          }}>
            <option value="">Non précisé</option>
            {taxi.cars.map((c) => <option key={c.id} value={c.id}>{c.label}, {c.plate}</option>)}
          </select>
        </span>
      </label>
    </div>
  )
}

const Trip = ({ ride }) => (
  <span className="tx-trip">
    <span>{ride.from.name}</span>
    <span className="is-to">{ride.to.name}</span>
  </span>
)

function RidesApp({ companyId, taxi, act, show }) {
  const { ride, waiting, others, past, drivers, me, isLead } = taxi
  const step = (id, op) => act(() => taxiStep(companyId, id, op))
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Courses</h1>
          <p>Ma semaine : {plural(me.rides, 'course')}, {km(me.meters)}, {usd(me.earned)} gagnés{me.stars ? `, ${starsText(me.stars)}` : ''}</p>
        </div>
        {!ride && <button type="button" className="dt-button is-soft" onClick={() => show('meter')}>Client dans la voiture</button>}
      </header>

      {ride ? <CurrentRide ride={ride} step={step} /> : (
        <div className="dt-sale">
          <div>
            <Group title={`À prendre${waiting.length ? ` (${waiting.length})` : ''}`}>
              {!waiting.length && <p className="dt-note">Aucune commande en attente.</p>}
              {waiting.map((r) => (
                <div key={r.id} className="dt-order tx-offer">
                  <header>
                    <span><strong>{r.client}</strong><small>Commandée à {hour(r.createdAt)}</small></span>
                    <span className="tx-price">{usd(r.price)}<small>{km(r.meters)}</small></span>
                  </header>
                  <Trip ride={r} />
                  {r.note && <p>« {r.note} »</p>}
                  <div className="dt-buttons">
                    <button type="button" className="dt-button" disabled={!taxi.duty.on} onClick={() => step(r.id, 'accept')}>
                      {taxi.duty.on ? 'Prendre la course' : 'Prends ton service'}
                    </button>
                    {isLead && <button type="button" className="dt-link is-red" onClick={() => step(r.id, 'cancel')}>Refuser</button>}
                  </div>
                </div>
              ))}
            </Group>
          </div>
          <div>
            <section className="dt-group"><h2>Mon service</h2><DutyCard companyId={companyId} taxi={taxi} act={act} /></section>
            <Group title="Chauffeurs en service">
              {!drivers.length && <p className="dt-note">Personne pour le moment.</p>}
              {drivers.map((d) => (
                <div key={d.id} className="dt-row">
                  <span className="dt-row-text"><strong>{d.name}</strong><small>{d.car ? `${d.car.label}, ${d.car.plate}` : 'Véhicule non précisé'}</small></span>
                  <span className={`dt-state ${d.busy ? 'is-pending' : 'is-paid'}`}>{d.busy ? 'En course' : 'Libre'}</span>
                </div>
              ))}
            </Group>
          </div>
        </div>
      )}

      {others.length > 0 && (
        <Group title="En cours dans l’équipe">
          {others.map((r) => <RideRow key={r.id} ride={r} onCancel={() => step(r.id, 'cancel')} />)}
        </Group>
      )}
      <Group title={isLead ? 'Dernières courses de l’équipe' : 'Mes dernières courses'}>
        {!past.length && <p className="dt-note">Les courses terminées seront ici.</p>}
        {past.map((r) => <RideRow key={r.id} ride={r} onCancel={r.status === 'billed' && (isLead || r.mine) ? () => step(r.id, 'cancel') : null} />)}
      </Group>
    </>
  )
}

function RideRow({ ride: r, onCancel }) {
  return (
    <div className="dt-row is-wrap">
      <span className="dt-row-text">
        <Trip ride={r} />
        <small>{r.client}{r.driver ? `, avec ${r.driver}` : ''}. {day(r.createdAt)} à {hour(r.createdAt)}{r.stars ? `. ${starsText(r.stars)}` : ''}</small>
        {r.reason && <small>{r.reason}</small>}
      </span>
      <span className="dt-right"><strong>{usd(r.price)}</strong><small>{km(r.meters)}</small></span>
      <span className={`dt-state is-${r.status === 'paid' || r.status === 'cancelled' ? r.status : 'pending'}`}>{STATE[r.status]}</span>
      {onCancel && <button type="button" className="dt-link is-red" onClick={onCancel}>Annuler</button>}
    </div>
  )
}

// Étape en cours : le grand bouton fait avancer la course
const NEXT = {
  accepted: { op: 'arrive', label: 'Je suis arrivé au départ', hint: 'Va chercher ton client' },
  arrived: { op: 'start', label: 'Client à bord, démarrer', hint: 'Ton client est prévenu' },
  started: { op: 'finish', label: 'Arrivé, donner la facture', hint: 'En route vers la destination' },
}

function CurrentRide({ ride, step }) {
  const next = NEXT[ride.status]
  return (
    <div className="tx-desk">
      <div className="tx-map"><TripMap trip={ride} /></div>
      <div className="tx-side">
        <Meter meters={ride.meters} price={ride.price} text={next.hint} />
        <Group>
          <div className="dt-row"><Trip ride={ride} /></div>
          <div className="dt-row">
            <span className="dt-row-text"><strong>{ride.client}</strong><small>{ride.clientPhone || 'Sans téléphone'}</small></span>
          </div>
          {ride.note && <p className="dt-note">« {ride.note} »</p>}
        </Group>
        <button type="button" className="dt-button is-full" onClick={() => step(ride.id, next.op)}>{next.label}</button>
        <div className="tx-links">
          {ride.status === 'accepted' && <button type="button" className="dt-link" onClick={() => step(ride.id, 'start')}>Client déjà à bord</button>}
          {ride.status !== 'started' && <button type="button" className="dt-link" onClick={() => step(ride.id, 'release')}>Rendre la course</button>}
          <button type="button" className="dt-link is-red" onClick={() => step(ride.id, 'cancel')}>Annuler</button>
        </div>
      </div>
    </div>
  )
}

/* ---------- Compteur ---------- */

const Meter = ({ meters, price, text }) => (
  <div className="tx-meter">
    <span><small>Distance</small><b>{km(meters || 0)}</b></span>
    <span><small>Prix</small><b>{usd(price)}</b></span>
    <p>{text}</p>
  </div>
)

function MeterApp({ companyId, taxi, act, show }) {
  const [spots, setSpots] = useState({ from: null, to: null })
  const [pick, setPick] = useState('from')
  const [quote, setQuote] = useState(null) // { key, … } ou { key, error }
  const [client, setClient] = useState(null)
  const key = JSON.stringify(spots)
  useEffect(() => {
    const trip = JSON.parse(key)
    if (!trip.from || !trip.to) return undefined
    let alive = true
    taxiQuote(companyId, trip)
      .then((q) => alive && setQuote({ ...q, key }))
      .catch((e) => alive && setQuote({ key, error: e.message }))
    return () => {
      alive = false
    }
    // Un tarif changé par la direction : le prix est redemandé
  }, [companyId, key, taxi.fares.base, taxi.fares.per_km, taxi.fares.minimum])

  if (taxi.ride) {
    return (
      <>
        <header className="dt-head"><div><h1>Compteur</h1><p>Course en cours</p></div></header>
        <CurrentRide ride={taxi.ride} step={(id, op) => act(() => taxiStep(companyId, id, op))} />
      </>
    )
  }
  const now = quote?.key === key ? quote : null
  const place = (spot) => {
    setSpots((s) => ({ ...s, [pick]: spot }))
    setPick(pick === 'from' && !spots.to ? 'to' : null)
  }
  const text = now?.error || (now ? 'Prix fixe, annoncé au client' : spots.from && spots.to ? 'Calcul du trajet…' : 'Place les deux points GPS')
  const start = async () => {
    if (await act(() => taxiMeter(companyId, { clientId: client.id, ...spots, total: now.price }))) show('rides')
  }
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Compteur</h1>
          <p>Le client est dans ta voiture : place le trajet, le prix suit les kilomètres par la route</p>
        </div>
      </header>
      <div className="tx-desk">
        <div className="tx-map">
          <TripMap trip={now?.line ? now : { ...NO_TRIP, ...spots }} pick={pick} onPick={place} onCancel={spots.from && spots.to ? () => setPick(null) : null} />
        </div>
        <div className="tx-side">
          <Meter meters={now?.meters} price={now?.price} text={text} />
          <Group>
            {[['from', 'Départ'], ['to', 'Destination']].map(([id, label]) => (
              <button key={id} type="button" className={`dt-row is-button tx-spot is-${id} ${pick === id ? 'is-on' : ''}`} onClick={() => setPick(id)}>
                <i aria-hidden="true" />
                <span className="dt-row-text"><small>{label}</small><strong>{spots[id]?.name || 'À placer sur la carte'}</strong></span>
                <Glyph name="chevron" />
              </button>
            ))}
          </Group>
          <Group title="Client"><BuyerField picked={client} onPick={setClient} placeholder="Nom du client" /></Group>
          <button type="button" className="dt-button is-full" disabled={!now?.price || !client || !taxi.duty.on} onClick={start}>
            {taxi.duty.on ? 'Démarrer la course' : 'Prends d’abord ton service'}
          </button>
          {!taxi.duty.on && <div className="tx-links"><button type="button" className="dt-link" onClick={() => act(() => taxiDuty(companyId, true, null))}>Prendre mon service</button></div>}
        </div>
      </div>
    </>
  )
}

/* ---------- Classement ---------- */

const PERIODS = [{ id: 'week', label: 'Semaine' }, { id: 'month', label: 'Mois' }, { id: 'all', label: 'Depuis le début' }]
const SINCE = { week: 'de la semaine', month: 'du mois', all: 'depuis le début' }

function RankingApp({ companyId }) {
  const [ranking, setRanking] = useState(null)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState('week')
  useEffect(() => {
    taxiRanking(companyId)
      .then(setRanking)
      .catch((e) => setError(e.message))
  }, [companyId])
  if (error) return <Empty title={error} />
  if (!ranking) return <p className="dt-note">Chargement…</p>
  const list = ranking[period]
  const best = list[0]?.rides ? list[0] : null
  const sum = (key) => list.reduce((n, d) => n + d[key], 0)
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Classement</h1>
          <p>{plural(sum('rides'), 'course')} payées, {km(sum('meters'))}, {usd(sum('total'))}</p>
        </div>
        <Segments value={period} onChange={setPeriod} options={PERIODS} />
      </header>
      <div className="tx-best">
        <small>Meilleur coursier {SINCE[period]}</small>
        <strong>{best ? best.name : 'Pas encore de course payée'}</strong>
        {best && <p>{usd(best.total)} rapportés, {plural(best.rides, 'course')}, {km(best.meters)}{best.stars ? `, ${starsText(best.stars)}` : ''}</p>}
      </div>
      <Group note="Classés par ce que leurs courses payées ont rapporté, puis par le nombre de courses. La semaine commence le lundi.">
        {list.map((d, i) => (
          <div key={d.id} className={`dt-row tx-rank ${d.rides ? '' : 'is-out'}`}>
            <b>{d.rides ? i + 1 : '–'}</b>
            <span className="dt-row-text">
              <strong>{d.name}</strong>
              <small>{d.gone ? 'A quitté la compagnie. ' : d.boss ? 'Patron. ' : ''}{plural(d.rides, 'course')}, {km(d.meters)}{d.stars ? `, ${starsText(d.stars)} (${d.votes})` : ''}</small>
              {best && <span className="dt-track"><i style={{ width: `${(d.total / best.total) * 100}%` }} /></span>}
            </span>
            <span className="dt-right"><strong>{usd(d.total)}</strong><small>Sa part : {usd(d.earned)}</small></span>
          </div>
        ))}
      </Group>
    </>
  )
}

/* ---------- Tarifs ---------- */

const HINT = {
  base: 'Ajoutée à chaque course',
  per_km: 'Kilomètres de GTA 6, par la route',
  minimum: 'Une petite course ne coûte jamais moins',
  share: 'Versée tout de suite sur son compte Buckme quand le client paie. Le reste va à la caisse.',
}

function FaresApp({ companyId, taxi, act }) {
  const [edits, setEdits] = useState({})
  if (!taxi.limits) return <Empty title="Réservé à la direction" />
  const now = Object.fromEntries(taxi.limits.map((f) => [f.key, Number(edits[f.key] ?? taxi.fares[f.key])]))
  const changed = taxi.limits.filter((f) => edits[f.key] !== undefined && edits[f.key] !== '' && now[f.key] !== taxi.fares[f.key])
  const save = async () => {
    if (await act(() => taxiFares(companyId, Object.fromEntries(changed.map((f) => [f.key, now[f.key]]))))) setEdits({})
  }
  const price = (kms) => Math.max(now.minimum, Math.round(now.base + now.per_km * kms))
  return (
    <>
      <header className="dt-head">
        <div><h1>Tarifs</h1><p>Le client voit le prix avant de commander</p></div>
        <button type="button" className="dt-button" disabled={!changed.length} onClick={save}>Enregistrer</button>
      </header>
      <Group>
        {taxi.limits.map((f) => (
          <label key={f.key} className="dt-row">
            <span className="dt-row-text">{f.label}<small>{HINT[f.key]}</small></span>
            <span className="dt-money">
              <input inputMode="numeric" value={edits[f.key] ?? taxi.fares[f.key]} onFocus={(e) => e.target.select()}
                onChange={(e) => setEdits((x) => ({ ...x, [f.key]: e.target.value.replace(/\D/g, '').slice(0, 4) }))} />{f.key === 'share' ? '%' : '$'}
            </span>
          </label>
        ))}
      </Group>
      <Group title="Exemples" note="Du centre de Vice City à Port Gellhorn, il y a environ 5,6 km par la route.">
        {[1, 3, 6].map((n) => (
          <div key={n} className="dt-row">
            <span className="dt-row-text">Course de {n} km</span>
            <span className="dt-right"><strong>{usd(price(n))}</strong><small>dont {usd(Math.floor((price(n) * now.share) / 100))} au chauffeur</small></span>
          </div>
        ))}
      </Group>
    </>
  )
}
