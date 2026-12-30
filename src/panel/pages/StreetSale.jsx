import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { avatarDataUrl } from '../../apps/Settings/avatar'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { Dialog } from '../common/Dialog'
import { itemIconUrl, streetCancel, streetFinish, streetSectors, streetStart, streetState } from '../panelApi'
import './StreetSale.css'

// La carte est lourde : chargée seulement quand on place sa position
const TripMap = lazy(() => import('../map/TripMap'))
const NO_TRIP = { from: null, to: null, line: null }

/* =========================================
   VENDRE DANS LA RUE (depuis l'inventaire)
   1. Choisir le secteur où l'on est vraiment, puis l'endroit exact sur la carte
   2. Recherche d'un client : 30 secondes au plus, parfois personne
   3. Échange : l'anneau rose et mauve se remplit en 5 secondes
   4. Une unité en moins, l'argent en poche
   Le panel ne connaît ni les prix ni la demande : tout se passe côté bot
   (AfterBot src/illegal/street.js).
   ========================================= */

const POLL_MS = 1200
const RING_R = 92
const RING_LEN = 2 * Math.PI * RING_R

function Ring({ value, spin, children }) {
  return (
    <div className={`pn-street-ring ${spin ? 'is-search' : ''}`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id="pn-street-tone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff6ec7" />
            <stop offset="1" stopColor="#a04dff" />
          </linearGradient>
        </defs>
        <circle className="pn-street-track" cx="100" cy="100" r={RING_R} />
        <circle
          className="pn-street-bar"
          cx="100"
          cy="100"
          r={RING_R}
          stroke="url(#pn-street-tone)"
          strokeDasharray={RING_LEN}
          strokeDashoffset={RING_LEN * (1 - value)}
        />
      </svg>
      <div className="pn-street-core">{children}</div>
    </div>
  )
}

/* ---------- Où es-tu ? ---------- */
function ChooseSector({ item, sector, onSector, spot, onSpot, error, busy, onStart, onClose }) {
  const [picking, setPicking] = useState(false)
  const [sectors, setSectors] = useState(null)
  const [failed, setFailed] = useState('')
  const [sure, setSure] = useState(false)
  useEffect(() => {
    streetSectors()
      .then((d) => setSectors(d.sectors))
      .catch((e) => setFailed(e.message))
  }, [])
  if (picking) {
    return (
      <Dialog title="Où es-tu exactement ?" icon="pin" onClose={() => setPicking(false)}>
        <p>Mets la pointe de l’épingle là où se trouve ton personnage dans le jeu.</p>
        <div className="pn-street-map">
          <Suspense fallback={<p className="pn-loading">Ouverture de la carte…</p>}>
            <TripMap
              trip={{ ...NO_TRIP, from: spot }}
              pick="spot"
              near={sectors?.find((s) => s.id === sector)?.name}
              onCancel={() => setPicking(false)}
              onPick={(at) => {
                onSpot(at)
                setPicking(false)
              }}
            />
          </Suspense>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog
      title={`Vendre : ${item.name}`}
      icon="pin"
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" disabled={!sector || !spot || !sure || busy} onClick={onStart}>
            {busy ? 'Un instant…' : 'Chercher un client'}
          </button>
        </>
      }
    >
      <div className="pn-street-warning" role="note">
        <Icon name="warning" size={26} />
        <p>
          <strong>Tu dois être en jeu, dans le secteur que tu choisis.</strong> Vendre sans être sur place entraîne une sanction
          immédiate du staff.
        </p>
      </div>
      <span className="pn-input-label">Dans quel secteur es-tu ?</span>
      {failed && <p className="pn-dialog-error">{failed}</p>}
      {!sectors && !failed && <p className="pn-loading">Chargement…</p>}
      {sectors && (
        <div className="pn-street-sectors" role="radiogroup" aria-label="Secteur">
          {sectors.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={sector === s.id} className={sector === s.id ? 'is-on' : ''} onClick={() => onSector(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
      )}
      <span className="pn-input-label">Ta position exacte</span>
      <button type="button" className={`pn-street-spot ${spot ? 'is-set' : ''}`} disabled={!sector} onClick={() => setPicking(true)}>
        <Icon name="map" size={22} />
        <span>
          <strong>{spot ? spot.name : 'Placer ma position sur la carte'}</strong>
          <small>{spot ? 'Touche pour la changer' : sector ? 'Obligatoire pour vendre' : 'Choisis d’abord ton secteur'}</small>
        </span>
      </button>
      <label className="pn-street-sure">
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
        <span>Je suis sur place et je ne bougerai pas pendant la vente.</span>
      </label>
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

export default function StreetSale({ item, onSold, onClose }) {
  const [sector, setSector] = useState('')
  const [spot, setSpot] = useState(null) // { x, y, name } : là où se trouve le vendeur
  const [sale, setSale] = useState(null) // réponse du bot
  const [left, setLeft] = useState(item.quantity)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [clock, setClock] = useState(0) // secondes restantes de l'étape en cours
  const until = useRef(0)

  const status = sale?.status
  const show = useCallback((next) => {
    until.current = performance.now() + (next.status === 'deal' ? next.dealLeft : next.searchLeft)
    setClock((next.status === 'deal' ? next.dealLeft : next.searchLeft) / 1000)
    setSale(next)
  }, [])

  const start = async () => {
    setBusy(true)
    setError('')
    try {
      show((await streetStart(item.id, sector, spot)).sale)
    } catch (e) {
      setSale(null)
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  // Compte à rebours affiché
  useEffect(() => {
    if (status !== 'searching' && status !== 'deal') return undefined
    const t = setInterval(() => setClock(Math.max(0, (until.current - performance.now()) / 1000)), 50)
    return () => clearInterval(t)
  }, [status, sale?.id])

  // Recherche : on demande au bot où ça en est ; une coupure d'une seconde n'arrête rien
  useEffect(() => {
    if (status !== 'searching') return undefined
    let alive = true
    let t
    const ask = async () => {
      try {
        const next = (await streetState(sale.id)).sale
        if (!alive) return
        if (next.status !== 'searching') {
          show(next)
          return
        }
      } catch (e) {
        if (!alive) return
        if (e.status && e.status < 500) {
          setError(e.message)
          setSale((s) => ({ ...s, status: 'failed' }))
          return
        }
      }
      t = setTimeout(ask, POLL_MS)
    }
    t = setTimeout(ask, POLL_MS)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [status, sale?.id, show])

  // Échange : à la fin des 5 secondes, le bot conclut
  const sold = useRef(onSold)
  useEffect(() => {
    sold.current = onSold
  })
  useEffect(() => {
    if (status !== 'deal') return undefined
    let alive = true
    let tries = 0
    let t
    const close = async () => {
      try {
        const out = await streetFinish(sale.id)
        // L'inventaire suit même si la fenêtre vient d'être fermée
        sold.current(out)
        if (!alive) return
        setLeft(out.left)
        setSale(out.sale)
      } catch (e) {
        if (!alive) return
        if ((!e.status || e.status >= 500) && tries++ < 5) {
          t = setTimeout(close, 1500)
          return
        }
        setError(e.message)
        setSale((s) => ({ ...s, status: 'failed' }))
      }
    }
    t = setTimeout(close, Math.max(0, until.current - performance.now()) + 80)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [status, sale?.id])

  if (!sale) {
    return <ChooseSector item={item} sector={sector} onSector={(id) => {
      if (id !== sector) setSpot(null)
      setSector(id)
    }} spot={spot} onSpot={setSpot} error={error} busy={busy} onStart={start} onClose={onClose} />
  }

  const running = status === 'searching' || status === 'deal'
  const leave = () => {
    if (running) streetCancel(sale.id).catch(() => {})
    onClose()
  }
  const icon = item.icon && <img src={itemIconUrl(item.icon)} alt="" />

  return createPortal(
    <div className={`pn-street is-${status}`} role="dialog" aria-modal="true" aria-label={`Vente : ${sale.name}`}>
      <span className="pn-street-place">
        <Icon name="pin" size={18} /> {sale.sectorName}
      </span>

      {status === 'searching' && (
        <Ring value={0.28} spin>
          {icon}
        </Ring>
      )}
      {status === 'deal' && (
        <Ring value={1 - clock / 5}>
          <strong className="pn-street-count">{Math.max(1, Math.ceil(clock))}</strong>
        </Ring>
      )}
      {status === 'done' && (
        <Ring value={1}>
          <strong className="pn-street-gain">+{formatMoney(sale.price * 100)}</strong>
        </Ring>
      )}
      {(status === 'none' || status === 'cancelled' || status === 'failed') && <Ring value={0}>{icon}</Ring>}

      {sale.customer && (
        <span className="pn-street-place pn-street-customer">
          <img src={avatarDataUrl(sale.customer.avatar)} alt="" /> {sale.customer.name}
        </span>
      )}

      <div className="pn-street-text" aria-live="polite">
        <h2>
          {{ searching: 'Recherche d’un client…', deal: 'Transaction en cours', done: 'Transaction terminée', failed: 'Vente interrompue' }[status] ||
            'Aucun client'}
        </h2>
        <p>
          {status === 'searching' && `Encore ${Math.ceil(clock)} s au maximum.`}
          {status === 'deal' && `1 × ${sale.name}`}
          {status === 'done' && `1 × ${sale.name} vendu. ${left > 0 ? `Il t’en reste ${left}.` : 'C’était le dernier.'}`}
          {(status === 'none' || status === 'cancelled') && 'Personne n’est intéressé pour le moment. Réessaie, change de produit ou change de secteur.'}
          {status === 'failed' && error}
        </p>
      </div>

      {running && (
        <p className="pn-street-still">
          <Icon name="warning" size={20} /> Ne bouge pas en jeu pendant la vente.
        </p>
      )}

      <div className="pn-street-buttons">
        {running ? (
          <button type="button" className="pn-ghost-button" onClick={leave}>
            Annuler la vente
          </button>
        ) : (
          <>
            <button type="button" className="pn-ghost-button" onClick={onClose}>
              Fermer
            </button>
            <button
              type="button"
              className="pn-ghost-button"
              onClick={() => {
                setError('')
                setSale(null)
              }}
              disabled={left < 1}
            >
              Changer d’endroit
            </button>
            <button type="button" className="pn-button" onClick={start} disabled={busy || left < 1}>
              {status === 'done' ? 'Vendre encore ici' : 'Réessayer ici'}
            </button>
          </>
        )}
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}
