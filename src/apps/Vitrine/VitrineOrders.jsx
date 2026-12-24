import { useState } from 'react'
import { formatMoney } from '../Buckme/buckmeService'
import { count, plural, usd, when } from './vitrineService'
import { Empty, Glyph, Sheet } from './VitrineParts'

/* =========================================
   VITRINE — MES COMMANDES, ET LES ACHATS DE MON ENTREPRISE
   ========================================= */

const STATUS = { pending: 'Envoyée', billed: 'À payer', paid: 'Payée', refused: 'Refusée', cancelled: 'Annulée' }
const WORK_STATUS = { pending: 'Envoyée', shipped: 'En route', delivered: 'Reçue', refused: 'Refusée', cancelled: 'Annulée' }

function Order({ order: o, label, children }) {
  return (
    <article className="vt-order">
      <header>
        <span>
          <strong>{o.company}</strong>
          <small>{when(o.createdAt)}</small>
        </span>
        <b className={`vt-state is-${o.status}`}>{label}</b>
      </header>
      <p>{o.lines.map((l) => (l.quantity > 1 ? `${count(l.quantity)} × ${l.name}` : l.name)).join(', ')}{o.color ? `, ${o.color.toLowerCase()}` : ''}</p>
      {o.note && <small>Ton message : {o.note}</small>}
      {o.answer && <small className="is-answer">Réponse : {o.answer}</small>}
      <footer>
        <strong>{usd(o.total)}</strong>
        {children}
      </footer>
    </article>
  )
}

export function OrdersTab({ home, act }) {
  const [paying, setPaying] = useState(null)
  const live = home.orders.filter((o) => o.status === 'billed' || o.status === 'pending')
  const past = home.orders.filter((o) => !live.includes(o))
  const { wallet } = home
  const short = wallet && paying && wallet.balance < paying.total * 100
  const problem = !wallet ? 'Ton compte Buckme n’est pas ouvert.' : wallet.frozen ? 'Ton compte Buckme est bloqué.' : short ? 'Ton solde Buckme est trop juste.' : ''
  return (
    <>
      <h1 className="vt-large">Commandes</h1>
      {!home.orders.length && <Empty title="Aucune commande">Ouvre une boutique, choisis tes produits et envoie ta commande.</Empty>}
      {live.map((o) => (
        <Order key={o.id} order={o} label={STATUS[o.status]}>
          {o.status === 'billed'
            ? <button type="button" className="vt-pill" onClick={() => setPaying(o)}>Payer</button>
            : <button type="button" className="vt-link is-red" onClick={() => act('cancel', o.id)}>Annuler</button>}
        </Order>
      ))}
      {past.length > 0 && <h2 className="vt-h2">Historique</h2>}
      {past.map((o) => <Order key={o.id} order={o} label={STATUS[o.status]} />)}
      {paying && (
        <Sheet label="Payer ma commande" onClose={() => setPaying(null)}>
          <h2 className="vt-sheet-h">Payer {paying.company}</h2>
          <div className="vt-list">
            <div className="vt-row is-total"><span>Total</span><strong>{usd(paying.total)}</strong></div>
            {wallet && <div className="vt-row"><span>Compte Buckme</span><span className={short ? 'vt-red' : 'vt-dim'}>{formatMoney(wallet.balance)}</span></div>}
          </div>
          {problem && <p className="vt-banner">{problem}</p>}
          <button type="button" className="vt-button" disabled={Boolean(problem)}
            onClick={() => {
              act('pay', paying.id)
              setPaying(null)
            }}>
            Payer avec Buckme
          </button>
          <p className="vt-note">Pour payer en liquide, avec Buckme Pro ou Imperial, utilise la facture reçue sur le panel. Garde de la place dans ton inventaire.</p>
        </Sheet>
      )}
    </>
  )
}

export function WorkTab({ work, onOpen, onCancel }) {
  if (!work) return <p className="vt-note">Chargement…</p>
  const live = work.orders.filter((o) => o.status === 'pending' || o.status === 'shipped')
  return (
    <>
      <h1 className="vt-large">Mon entreprise</h1>
      <p className="vt-sub">{work.company.name}{work.balance !== null ? `, ${formatMoney(work.balance)} dans la caisse` : ''}</p>
      {!work.isLead && <p className="vt-banner">Tu peux regarder. Seule la direction passe les commandes.</p>}
      <h2 className="vt-h2">Fournisseurs</h2>
      {!work.suppliers.length && <Empty title="Aucun fournisseur">Personne ne vend encore à ton secteur.</Empty>}
      {work.suppliers.length > 0 && (
        <div className="vt-list">
          {work.suppliers.map((s) => (
            <button key={s.id} type="button" className="vt-row" onClick={() => onOpen(s)}>
              <span className="vt-row-text">
                <strong>{s.name}</strong>
                <small>{s.id === 0 ? 'Ce que la ville ne produit pas' : s.trade || 'Entreprise'}, {plural(s.items.length, 'produit')}</small>
              </span>
              <Glyph name="chevron" />
            </button>
          ))}
        </div>
      )}
      {live.length > 0 && <h2 className="vt-h2">En cours</h2>}
      {live.map((o) => (
        <Order key={o.id} order={o} label={o.waiting ? 'Stock plein' : WORK_STATUS[o.status]}>
          {o.status === 'pending' && work.isLead && <button type="button" className="vt-link is-red" onClick={() => onCancel(o.id)}>Annuler</button>}
        </Order>
      ))}
    </>
  )
}
