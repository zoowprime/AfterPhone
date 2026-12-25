import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { illegalCollect, illegalOffer, illegalOfferOp, illegalOrder } from '../panelApi'
import { FactionApp, NetworkApp, PlayerSearch } from './FactionApps'
import { SupplyApp } from './SupplyApps'
import './Tablet.css'

/* =========================================
   LA TABLETTE ILLÉGALE
   Dessin original façon tablette récente : écran plein, coins arrondis,
   barre d'état, icônes d'apps, listes groupées, barre d'accueil en bas.
   Gérant illégal : Import (commander des tablettes à l'étranger), Clients
   (les revendre), Réseau (confier un business aux factions).
   Tout détenteur : Faction (créer, recruter, rôles, recettes). Marché : bientôt.
   Toutes les règles sont côté serveur (AfterBot src/illegal/illegal.js).
   ========================================= */

const usd = (dollars) => formatMoney(Number(dollars) * 100)
const clock = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

function useNow(step = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), step)
    return () => clearInterval(t)
  }, [step])
  return now
}

function left(ms) {
  if (ms <= 0) return 'Arrivée'
  const m = Math.ceil(ms / 60000)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}

/* ---------- Glyphes des apps (dessins originaux) ---------- */
const GLYPHS = {
  import: (
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zm0 2.3L6.3 8.5 12 11.7l5.7-3.2L12 5.3zM6 10.2v5.1l5 2.8v-5.1l-5-2.8zm12 0l-5 2.8v5.1l5-2.8v-5.1z" />
  ),
  clients: (
    <path d="M9 11a3.5 3.5 0 110-7 3.5 3.5 0 010 7zm7 0a3 3 0 110-6 3 3 0 010 6zM2.5 19c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5v1h-13v-1zm14.5 1v-1c0-1.7-.6-3.1-1.6-4.2.4-.1.8-.1 1.1-.1 3 0 5 1.8 5 4.3v1H17z" />
  ),
  faction: <path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5l8-3zm0 4.2L8.6 12h2.4v5h2v-5h2.4L12 6.2z" />,
  supply: (
    <path d="M4 5h16v3H4V5zm1 4h14v10a1 1 0 01-1 1H6a1 1 0 01-1-1V9zm4 3v2h6v-2H9z" />
  ),
  network: (
    <path d="M12 3a2.5 2.5 0 011 4.8V10h4a2 2 0 012 2v1.2a2.5 2.5 0 11-2 0V12h-4v1.2a2.5 2.5 0 11-2 0V12H7v1.2a2.5 2.5 0 11-2 0V12a2 2 0 012-2h4V7.8A2.5 2.5 0 0112 3z" />
  ),
  market: <path d="M4 4h16l-1.2 5.2A3 3 0 0116 11.5a3 3 0 01-4-1 3 3 0 01-4 1 3 3 0 01-2.8-2.3L4 4zm1.5 9.3c.8.4 1.6.6 2.5.6.7 0 1.4-.1 2-.4.6.3 1.3.4 2 .4s1.4-.1 2-.4c.6.3 1.3.4 2 .4.9 0 1.7-.2 2.5-.6V20h-15v-6.7zM10 15v4h4v-4h-4z" />,
}

const APPS = [
  { id: 'import', label: 'Import', tone: 'is-amber', manager: true },
  { id: 'clients', label: 'Clients', tone: 'is-teal', manager: true },
  { id: 'supply', label: 'Commandes', tone: 'is-green', manager: true },
  { id: 'network', label: 'Réseau', tone: 'is-blue', manager: true },
  { id: 'faction', label: 'Faction', tone: 'is-violet' },
  { id: 'market', label: 'Marché', tone: 'is-rose', soon: true },
]

function AppIcon({ app, onOpen }) {
  return (
    <button type="button" className="tb-app" onClick={() => onOpen(app.id)}>
      <span className={`tb-app-icon ${app.tone}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{GLYPHS[app.id]}</svg>
        {app.badge > 0 && <b className="tb-badge">{app.badge}</b>}
      </span>
      <span className="tb-app-label">{app.label}</span>
    </button>
  )
}

/* ---------- Barre d'état ---------- */
function StatusBar({ now }) {
  return (
    <div className="tb-status">
      <span>{clock(now)}</span>
      <span className="tb-status-right">
        <span className="tb-net">Réseau privé</span>
        <svg viewBox="0 0 18 12" className="tb-wifi" aria-hidden="true">
          <path d="M9 11.5l2.2-2.6a3.4 3.4 0 00-4.4 0L9 11.5zM3.6 5.8l1.5 1.7a6 6 0 017.8 0l1.5-1.7a8.3 8.3 0 00-10.8 0zM.5 2.9L2 4.6a10.6 10.6 0 0114 0l1.5-1.7a12.9 12.9 0 00-17 0z" />
        </svg>
        <span className="tb-battery"><i /></span>
      </span>
    </div>
  )
}

/* ---------- App Import : commander des tablettes à l'étranger ---------- */
function ImportApp({ data, now, run }) {
  const shop = data.shop
  const cap = shop.capacity
  const [qty, setQty] = useState(1)
  const [itemId, setItemId] = useState('') // '' : des tablettes, sinon un contact ou un outil
  const good = (shop.goods || []).find((g) => g.itemId === itemId)
  const price = good ? good.price : shop.price
  const maxQty = good ? shop.maxPerOrder : Math.max(1, Math.min(shop.maxPerOrder, cap.free, shop.maxPerDay - shop.orderedToday))
  const pending = data.orders.filter((o) => o.status === 'pending')
  const done = data.orders.filter((o) => o.status !== 'pending').slice(0, 6)

  return (
    <>
      <h1 className="tb-large">Import</h1>
      <p className="tb-sub">Commande à l’étranger des tablettes, des contacts et des outils, puis revends-les. Paiement en liquide, livraison en temps réel.</p>

      <div className="tb-group" role="radiogroup" aria-label="Article">
        {[{ itemId: '', name: 'Tablette', price: shop.price }, ...(shop.goods || [])].map((g) => (
          <button
            key={g.itemId}
            type="button"
            role="radio"
            aria-checked={itemId === g.itemId}
            className="tb-row tb-good"
            onClick={() => {
              setItemId(g.itemId)
              setQty(1)
            }}
          >
            <span>{g.name}</span>
            <strong>{usd(g.price)}</strong>
            <i aria-hidden="true">{itemId === g.itemId ? '✓' : ''}</i>
          </button>
        ))}
      </div>

      <div className="tb-group">
        <div className="tb-row">
          <span>Article</span>
          <strong>{good ? good.name : 'Tablette'}</strong>
        </div>
        <div className="tb-row">
          <span>Délai de livraison</span>
          <strong>{shop.delay ? `${shop.delay} min` : 'Immédiat'}</strong>
        </div>
        <div className="tb-row">
          <span>Liquide sur toi</span>
          <strong>{usd(data.cash)}</strong>
        </div>
        {!good && (
          <>
            <div className="tb-row">
              <span>Place disponible</span>
              <strong>{cap.free} tablette(s)</strong>
            </div>
            <div className="tb-row is-note">
              Inventaire : {cap.inventory}
              {cap.companyName ? ` · Stockage ${cap.companyName} : ${cap.storage}` : ''}
              {cap.pending ? ` · ${cap.pending} en livraison` : ''} · Aujourd’hui : {shop.orderedToday}/{shop.maxPerDay}
            </div>
          </>
        )}
      </div>

      <div className="tb-group">
        <div className="tb-row">
          <span>Quantité</span>
          <span className="tb-stepper">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Moins">−</button>
            <b>{qty}</b>
            <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} aria-label="Plus">+</button>
          </span>
        </div>
        <div className="tb-row">
          <span>Total</span>
          <strong>{usd(price * qty)}</strong>
        </div>
        <button type="button" className="tb-cta" disabled={!good && cap.free < 1} onClick={() => run(() => illegalOrder(qty, itemId || undefined))}>
          Commander
        </button>
      </div>

      <h2 className="tb-section">Livraisons</h2>
      <div className="tb-group">
        {pending.length === 0 && <div className="tb-row is-note">Aucune livraison en cours.</div>}
        {pending.map((o) => {
          const arrived = now >= o.eta
          return (
            <div key={o.id} className="tb-row tb-delivery">
              <span>
                <strong>{o.quantity} × {o.item}</strong>
                <small>Commandée à {clock(o.orderedAt)} · {usd(o.total)}</small>
              </span>
              {arrived ? (
                <span className="tb-actions">
                  <button type="button" className="tb-pill" onClick={() => run(() => illegalCollect(o.id, 'inventory'))}>
                    Inventaire
                  </button>
                  {data.shop.capacity.companyName && (
                    <button type="button" className="tb-pill is-ghost" onClick={() => run(() => illegalCollect(o.id, 'company'))}>
                      Stockage
                    </button>
                  )}
                </span>
              ) : (
                <span className="tb-eta">{left(o.eta - now)}</span>
              )}
            </div>
          )
        })}
      </div>
      {done.length > 0 && (
        <>
          <h2 className="tb-section">Historique</h2>
          <div className="tb-group">
            {done.map((o) => (
              <div key={o.id} className="tb-row">
                <span>
                  {o.quantity} × {o.item}
                  <small>Rangée(s) dans : {o.collectedTo}</small>
                </span>
                <span className="tb-muted">{usd(o.total)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

/* ---------- App Clients : revendre une tablette à un joueur ---------- */
function ClientsApp({ data, run }) {
  const [buyer, setBuyer] = useState(null)
  const [price, setPrice] = useState('')

  const sendOffer = () =>
    run(async () => {
      const out = await illegalOffer(buyer.id, Number(price) || 0)
      setBuyer(null)
      setPrice('')
      return out
    })

  const STATUS = { pending: 'En attente', accepted: 'Vendue', declined: 'Refusée', cancelled: 'Annulée', expired: 'Expirée' }

  return (
    <>
      <h1 className="tb-large">Clients</h1>
      <p className="tb-sub">Vends une tablette au prix que tu veux. Le joueur paie en liquide quand il accepte. Tu as {data.tablets} tablette(s) sur toi.</p>

      <div className="tb-group">
        <PlayerSearch picked={buyer} onPick={setBuyer} />
        <div className="tb-row">
          <span>Prix de vente</span>
          <span className="tb-money">
            <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 7))} placeholder="0" />
            <b>$</b>
          </span>
        </div>
        <button type="button" className="tb-cta" disabled={!buyer || data.tablets < 1} onClick={sendOffer}>
          Proposer la tablette
        </button>
      </div>

      <h2 className="tb-section">Offres envoyées</h2>
      <div className="tb-group">
        {data.sent.length === 0 && <div className="tb-row is-note">Aucune offre pour l’instant.</div>}
        {data.sent.map((o) => (
          <div key={o.id} className="tb-row">
            <span>
              <strong>{o.buyer}</strong>
              <small>{usd(o.price)} · {STATUS[o.status] || o.status}</small>
            </span>
            {o.status === 'pending' && (
              <button type="button" className="tb-pill is-ghost" onClick={() => run(() => illegalOfferOp(o.id, 'cancel'))}>
                Annuler
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

function SoonApp({ app }) {
  return (
    <div className="tb-soon">
      <span className={`tb-app-icon is-big ${app.tone}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{GLYPHS[app.id]}</svg>
      </span>
      <h1 className="tb-large">{app.label}</h1>
      <p className="tb-sub">Bientôt : le marché illégal, où les groupes vendent leurs produits à leurs prix.</p>
    </div>
  )
}

/* ---------- La tablette ---------- */
// asPlayer : le staff en mode test voit la tablette comme un joueur (sans les apps du gérant)
export default function Tablet({ data, onClose, onChanged, asPlayer = false }) {
  const now = useNow()
  const [playerView, setPlayerView] = useState(asPlayer)
  const manager = data.manager && !playerView
  const [open, setOpen] = useState(null)
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && (open ? setOpen(null) : onClose())
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(t)
  }, [toast])

  // Lance une action serveur, montre le message, recharge la tablette
  const run = useCallback(
    async (fn) => {
      if (busy) return
      setBusy(true)
      try {
        const out = await fn()
        setToast({ text: out.message, ok: true })
        onChanged(out)
      } catch (e) {
        setToast({ text: e.message, ok: false })
      } finally {
        setBusy(false)
      }
    },
    [busy, onChanged],
  )

  const apps = APPS.filter((a) => !a.manager || manager).map((a) => ({
    ...a,
    badge:
      a.id === 'import'
        ? (data.orders || []).filter((o) => o.status === 'pending' && now >= o.eta).length
        : a.id === 'faction'
          ? (data.invites || []).length +
            (data.faction?.can.manage ? (data.faction.orders || []).filter((o) => o.status === 'quoted' || (o.status === 'shipping' && now >= o.eta)).length : 0)
          : a.id === 'supply'
            ? (data.supply || []).filter((o) => o.status === 'requested' || o.status === 'paid').length
            : 0,
  }))
  const current = apps.find((a) => a.id === open)

  return createPortal(
    <div className="tb-layer" role="presentation" onClick={onClose}>
      <div className="tb-device" role="dialog" aria-modal="true" aria-label="Tablette" onClick={(e) => e.stopPropagation()}>
        <span className="tb-camera" aria-hidden="true" />
        <div className={`tb-screen ${current ? 'is-app' : ''}`}>
          <StatusBar now={now} />
          {!current && (
            <div className="tb-home">
              <div className="tb-widget">
                <strong>{new Date(now).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</strong>
                <span>{new Date(now).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
                {manager && <em>Gérant · {data.tablets} tablette(s) en main</em>}
                {!manager && <em>{data.tablets} tablette(s) sur toi</em>}
                {data.test && (
                  <span className="tb-test">
                    <b>Mode test</b>
                    {data.manager && (
                      <button type="button" onClick={() => setPlayerView((v) => !v)}>
                        {playerView ? 'Voir en gérant' : 'Voir en joueur'}
                      </button>
                    )}
                  </span>
                )}
                {data.faction && <em>{data.faction.name} · {data.faction.myRoleLabel}</em>}
              </div>
              <div className="tb-grid">
                {apps.map((a) => (
                  <AppIcon key={a.id} app={a} onOpen={setOpen} />
                ))}
              </div>
            </div>
          )}
          {current && (
            <div className="tb-app-view">
              <nav className="tb-nav">
                <button type="button" onClick={() => setOpen(null)}>
                  ‹ Accueil
                </button>
                <span>{current.label}</span>
                <i />
              </nav>
              <div className={`tb-scroll ${busy ? 'is-busy' : ''}`}>
                {current.id === 'import' && <ImportApp data={data} now={now} run={run} />}
                {current.id === 'clients' && <ClientsApp data={data} run={run} />}
                {current.id === 'network' && <NetworkApp data={data} run={run} />}
                {current.id === 'supply' && <SupplyApp data={data} now={now} run={run} />}
                {current.id === 'faction' && <FactionApp data={data} meId={data.me} run={run} />}
                {current.soon && <SoonApp app={current} />}
              </div>
            </div>
          )}
          {toast && <div className={`tb-toast ${toast.ok ? '' : 'is-error'}`}>{toast.text}</div>}
          <button type="button" className="tb-home-bar" onClick={() => setOpen(null)} aria-label="Accueil" />
        </div>
      </div>
      <button type="button" className="tb-close" onClick={onClose} aria-label="Ranger la tablette">
        Ranger la tablette
      </button>
    </div>,
    document.body,
  )
}
