import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { onLive } from '../../system/live'
import { startCall } from '../Phone/callService'
import logo from './logo.png'
import { askPrice, cancelRide, km, loadHome, orderRide, payRide, rateRide, usd, when } from './rydemeService'
import './Rydeme.css'

// La carte est lourde : chargée à l'ouverture de l'app
const TripMap = lazy(() => import('../../panel/map/TripMap'))

/* =========================================
   RYDEME — COMMANDER UN TAXI
   Course      placer départ et destination sur la carte, voir les km et le prix, commander,
               puis suivre la course étape par étape.
   Mes courses payer avec Buckme, noter le chauffeur, revoir les anciennes.
   Pas de position en direct : chaque point est placé à la main.
   Règles et droits côté serveur : AfterBot src/taxi/.
   ========================================= */

const EVERY_MS = 10000

export default function Rydeme({ onStatusBarLight }) {
  const [home, setHome] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('ride')
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)
  const acting = useRef(0) // une action répond plus frais qu'une relecture partie avant elle

  const load = useCallback(() => {
    const turn = acting.current
    loadHome()
      .then((next) => {
        if (turn !== acting.current) return
        setHome(next)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    load()
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    const off = onLive('taxi', load)
    return () => {
      clearInterval(timer)
      off()
    }
  }, [load])
  // Écran sombre : barre d'état en blanc
  useEffect(() => {
    onStatusBarLight?.(true)
    return () => onStatusBarLight?.(false)
  }, [onStatusBarLight])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(t)
  }, [toast])

  // Lance une action serveur ; true si elle est acceptée
  const run = async (fn) => {
    if (busy) return false
    setBusy(true)
    acting.current += 1
    try {
      const out = await fn()
      acting.current += 1
      setHome(out.home)
      setToast({ text: out.message, ok: true })
      return true
    } catch (e) {
      setToast({ text: e.message, ok: false })
      return false
    } finally {
      setBusy(false)
    }
  }

  const toPay = home?.past.filter((r) => r.status === 'billed') || []
  return (
    <div className="ry-app">
      {!home && (
        <div className="ry-start">
          <img src={logo} alt="Rydeme" />
          <p>{error || 'Connexion…'}</p>
          {error && <button type="button" className="ry-button" onClick={load}>Réessayer</button>}
        </div>
      )}
      {home && tab === 'ride' && (home.ride
        ? <Follow ride={home.ride} busy={busy} onCancel={() => run(() => cancelRide(home.ride.id))} />
        : <Order home={home} toPay={toPay[0]} busy={busy} onPay={() => setTab('past')} onOrder={(body) => run(() => orderRide(body))} />)}
      {home && tab === 'past' && <Past home={home} busy={busy} run={run} />}
      {home && (
        <nav className="ry-tabs">
          {[['ride', 'Course'], ['past', 'Mes courses']].map(([id, label]) => (
            <button key={id} type="button" className={tab === id ? 'is-on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              {label}
              {id === 'past' && toPay.length > 0 && <b>{toPay.length}</b>}
            </button>
          ))}
        </nav>
      )}
      {toast && <div className={`ry-toast ${toast.ok ? '' : 'is-error'}`} role="status">{toast.text}</div>}
    </div>
  )
}

const RideMap = (props) => (
  <div className="ry-map">
    <Suspense fallback={null}><TripMap {...props} /></Suspense>
  </div>
)

/* ---------- Commander ---------- */

function Order({ home, toPay, busy, onPay, onOrder }) {
  const { company, drivers, fares } = home
  const [spots, setSpots] = useState({ from: null, to: null })
  const [pick, setPick] = useState(null)
  const [quote, setQuote] = useState(null) // { key, … } ou { key, error }
  const [note, setNote] = useState('')
  const open = Boolean(company?.open)
  // Le prix est redemandé si un point ou un tarif change
  const key = JSON.stringify([spots, fares])
  useEffect(() => {
    const [trip] = JSON.parse(key)
    if (!open || !trip.from || !trip.to) return undefined
    let alive = true
    askPrice(trip)
      .then((q) => alive && setQuote({ ...q, key }))
      .catch((e) => alive && setQuote({ key, error: e.message }))
    return () => {
      alive = false
    }
  }, [open, key])

  const now = quote?.key === key ? quote : null
  const place = (spot) => {
    setSpots((s) => ({ ...s, [pick]: spot }))
    setPick(pick === 'from' && !spots.to ? 'to' : null)
  }
  const state = !company ? 'Rydeme n’a pas encore ouvert en ville' : !open ? 'Fermé pour le moment' : drivers ? `${drivers} chauffeur${drivers > 1 ? 's' : ''} en service` : 'Aucun chauffeur en service'
  return (
    <>
      <RideMap trip={now?.line ? now : { ...spots, line: null }} pick={pick} onPick={place} onCancel={() => setPick(null)} />
      {!pick && (
        <section className="ry-sheet">
          <header className="ry-brand">
            <img src={logo} alt="Rydeme" />
            <span className={open && drivers ? 'is-on' : ''}>{state}</span>
          </header>
          {toPay ? (
            <div className="ry-pay-first">
              <p>Il te reste une course à payer : {usd(toPay.price)}.</p>
              <button type="button" className="ry-button" onClick={onPay}>Voir et payer</button>
            </div>
          ) : (
            <>
              <div className="ry-spots">
                {[['from', 'Départ', 'Où te chercher ?'], ['to', 'Destination', 'Où vas-tu ?']].map(([id, label, ask]) => (
                  <button key={id} type="button" className={`is-${id}`} onClick={() => setPick(id)}>
                    <i aria-hidden="true" />
                    <span><small>{label}</small>{spots[id] ? <strong>{spots[id].name}</strong> : <em>{ask}</em>}</span>
                  </button>
                ))}
              </div>
              {now?.price && (
                <div className="ry-quote">
                  <span><strong>{usd(now.price)}</strong><small>Prix fixe</small></span>
                  <span><strong>{km(now.meters)}</strong><small>Par la route</small></span>
                </div>
              )}
              {now?.price && <input className="ry-note" value={note} maxLength={home.noteMax} placeholder="Un mot au chauffeur (facultatif)" aria-label="Un mot au chauffeur" onChange={(e) => setNote(e.target.value)} />}
              {now?.error && <p className="ry-error" role="alert">{now.error}</p>}
              {!now && fares && <p className="ry-fares">{usd(fares.base)} de prise en charge, puis {usd(fares.per_km)} par km. Minimum {usd(fares.minimum)}.</p>}
              <button type="button" className="ry-button" disabled={!now?.price || !drivers || busy} onClick={() => onOrder({ ...spots, note, total: now.price })}>
                {!open || !drivers ? state : now?.price ? 'Commander' : spots.from && spots.to && !now ? 'Calcul du trajet…' : 'Choisis ton trajet'}
              </button>
            </>
          )}
        </section>
      )}
    </>
  )
}

/* ---------- Suivre sa course ---------- */

const STEPS = ['pending', 'accepted', 'arrived', 'started']
const TITLE = {
  pending: ['On cherche un chauffeur', 'Ta commande est envoyée à tous les chauffeurs en service.'],
  accepted: ['Ton chauffeur arrive', 'Attends-le au point de départ.'],
  arrived: ['Ton chauffeur est là', 'Il t’attend au point de départ.'],
  started: ['En route', 'Tu paieras à l’arrivée.'],
}

function Follow({ ride, busy, onCancel }) {
  const at = STEPS.indexOf(ride.status)
  return (
    <>
      <RideMap trip={ride} />
      <section className="ry-sheet">
        <div className="ry-steps" aria-hidden="true">{STEPS.map((s, i) => <i key={s} className={i <= at ? 'is-done' : ''} />)}</div>
        <h1>{TITLE[ride.status][0]}</h1>
        <p className="ry-sub">{TITLE[ride.status][1]}</p>
        {ride.driver && (
          <div className="ry-driver">
            <span>
              <strong>{ride.driver}</strong>
              <small>{ride.rating ? `${ride.rating.stars.toLocaleString('fr-FR')} ★ (${ride.rating.count})` : 'Nouveau chauffeur'}</small>
              {ride.car && <small>{[ride.car.label, ride.car.color].filter(Boolean).join(', ')}</small>}
            </span>
            {ride.car && <b>{ride.car.plate}</b>}
          </div>
        )}
        <Trip ride={ride} />
        <div className="ry-quote">
          <span><strong>{usd(ride.price)}</strong><small>Prix fixe</small></span>
          <span><strong>{km(ride.meters)}</strong><small>Par la route</small></span>
        </div>
        <div className="ry-actions">
          {ride.driverPhone && <button type="button" className="ry-button is-soft" onClick={() => startCall(ride.driverPhone)}>Appeler</button>}
          {ride.status !== 'started' && <button type="button" className="ry-button is-soft is-red" disabled={busy} onClick={onCancel}>Annuler</button>}
        </div>
      </section>
    </>
  )
}

const Trip = ({ ride }) => (
  <div className="ry-trip">
    <span>{ride.from.name}</span>
    <span className="is-to">{ride.to.name}</span>
  </div>
)

/* ---------- Mes courses ---------- */

function Past({ home, busy, run }) {
  const { past, wallet } = home
  return (
    <div className="ry-past">
      <h1>Mes courses</h1>
      {!past.length && <p className="ry-sub">Tes courses terminées seront ici.</p>}
      {past.map((r) => {
        const short = !wallet ? 'Ton compte Buckme n’est pas ouvert : paie la facture depuis le panel.' : wallet.frozen ? 'Ton compte Buckme est bloqué.' : wallet.balance < r.price * 100 ? 'Solde Buckme insuffisant : tu peux aussi payer la facture depuis le panel.' : ''
        return (
          <article key={r.id} className={r.status === 'billed' ? 'is-due' : ''}>
            <header><small>{when(r.createdAt)}</small><strong>{r.status === 'cancelled' ? 'Annulée' : usd(r.price)}</strong></header>
            <Trip ride={r} />
            <small>{km(r.meters)}{r.driver ? `, avec ${r.driver}` : ''}{r.reason ? `. ${r.reason}` : ''}</small>
            {r.status === 'billed' && (
              <>
                {short && <p className="ry-error">{short}</p>}
                <button type="button" className="ry-button" disabled={busy || Boolean(short)} onClick={() => run(() => payRide(r.id))}>Payer {usd(r.price)} avec Buckme</button>
              </>
            )}
            {r.status === 'paid' && (r.stars
              ? <p className="ry-stars" aria-label={`Ta note : ${r.stars} sur 5`}>{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></p>
              : (
                <div className="ry-rate">
                  <span>Ta note</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" disabled={busy} onClick={() => run(() => rateRide(r.id, n))} aria-label={`${n} étoile${n > 1 ? 's' : ''}`}>★</button>
                  ))}
                </div>
              ))}
          </article>
        )
      })}
    </div>
  )
}
