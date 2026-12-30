import { useState } from 'react'
import { avatarDataUrl } from '../../apps/Settings/avatar'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { npcRequest } from '../panelApi'
import { clockText, useSecondsLeft } from './usePanelLive'

/* =========================================
   UN HABITANT A BESOIN DE MON ENTREPRISE (PNJ de Leonida, AfterBot src/npc/requests.js)
   Toute l'équipe en jeu voit la carte ; le premier qui accepte s'en occupe. Négocier : une seule fois.
   Une fois acceptée : la scène se joue en RP, puis « Encaisser » quand le temps du service est passé.
   ========================================= */

// Ce que l'habitant pense de l'entreprise : AfterBot src/npc/trust.js
const MOOD = { regular: 'Vient souvent et te fait confiance', wary: 'Se méfie de ton entreprise' }

function NpcCard({ r, now, onToast }) {
  const [busy, setBusy] = useState(false)
  const [price, setPrice] = useState(null) // négociation ouverte
  const taken = r.status === 'taken'
  const [small, setSmall] = useState(taken) // pastille : la carte ne cache pas le panel pendant la scène
  const left = useSecondsLeft(taken ? r.readyAt : r.expiresAt, now)
  const max = Math.floor(r.price * (1 + r.raiseMax / 100))
  const act = async (op, body) => {
    setBusy(true)
    try {
      onToast((await npcRequest(r.id, op, body)).message)
      setPrice(null)
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }
  if (small) {
    return (
      <button type="button" className={`pn-live-pill ${taken && !left ? 'is-ready' : ''}`} onClick={() => setSmall(false)} aria-label={`${r.name} : ${r.title}. Ouvrir`}>
        <img src={avatarDataUrl(r.avatar)} alt="" />
        <strong>{r.name}</strong>
        <span>{left > 0 ? clockText(left) : 'À conclure'}</span>
      </button>
    )
  }
  return (
    <article className="pn-live-card is-npc">
      <img className="pn-live-face" src={avatarDataUrl(r.avatar)} alt="" />
      <div className="pn-live-text">
        <strong>{r.name}</strong>
        <p>{r.job}, {r.district}</p>
        {MOOD[r.trust] && <p className={`pn-live-mood is-${r.trust}`}>{MOOD[r.trust]}</p>}
        <p className="pn-live-quote">
          <b>{r.title}.</b> « {r.text} »
        </p>
        {taken && <p>{left > 0 ? 'Joue la scène avec /me et /do.' : 'C’est terminé, tu peux conclure.'}</p>}
      </div>
      {left > 0 && <span className="pn-live-timer">{clockText(left)}</span>}
      <div className="pn-live-actions">
        {taken ? (
          <>
            <button type="button" className="pn-button" disabled={busy || left > 0} onClick={() => act('finish')}>
              {r.kind === 'account' ? 'Ouvrir le compte' : r.price ? `Encaisser ${formatMoney(r.price * 100)}` : 'Terminer'}
            </button>
            <button type="button" className="pn-link" disabled={busy} onClick={() => act('drop')}>Abandonner</button>
            <button type="button" className="pn-link" onClick={() => setSmall(true)}>Réduire</button>
          </>
        ) : price !== null ? (
          <>
            <input className="pn-input pn-live-price" type="number" min={r.price + 1} max={max} value={price} onChange={(e) => setPrice(e.target.value)} aria-label={`Ton prix, ${max} $ au plus`} />
            <button type="button" className="pn-button" disabled={busy || !price} onClick={() => act('counter', { price: Number(price) })}>Proposer</button>
            <button type="button" className="pn-link" onClick={() => setPrice(null)}>Retour</button>
          </>
        ) : (
          <>
            <button type="button" className="pn-button" disabled={busy} onClick={() => act('accept')}>
              {r.price ? `Accepter, ${formatMoney(r.price * 100)}` : 'Accepter'}
            </button>
            {r.price > 0 && !r.countered && r.negotiable && (
              <button type="button" className="pn-link" onClick={() => setPrice(String(Math.min(max, Math.round(r.price * 1.1))))}>Négocier</button>
            )}
            <button type="button" className="pn-link" disabled={busy} onClick={() => act('refuse')}>Refuser</button>
            <button type="button" className="pn-link" onClick={() => setSmall(true)}>Réduire</button>
          </>
        )}
      </div>
    </article>
  )
}

export default function NpcCards({ list, now, onToast }) {
  return list.map((r) => <NpcCard key={`${r.id}-${r.status}-${r.countered}`} r={r} now={now} onToast={onToast} />)
}
