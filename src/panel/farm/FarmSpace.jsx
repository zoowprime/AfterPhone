import { useCallback, useEffect, useState } from 'react'
import WorkLinks from '../actions/WorkLinks'
import { Icon } from '../icons'
import { farmCompostOp, farmCompostStart, farmOverview } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import CompostGame from './CompostGame'
import Fields from './Fields'
import Livestock from './Livestock'
import Sales from './Sales'
import './Farm.css'

/* =========================================
   ESPACE FERME (entreprise du secteur Ferme)
   view = 'manage'    Métiers, onglet Ferme : produits du stockage et ventes
          'fields'    Actions : parcelles et fournil
          'livestock' Actions : animaux
          'compost'   Actions : lots d'engrais (mini-jeu)
   Tout ce qui est produit va dans le stockage de l'entreprise (onglet Stock).
   Les règles sont vérifiées par le bot (src/farm/).
   ========================================= */

function minutes(ms) {
  const m = Math.ceil(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`
}

export default function FarmSpace({ companyId, onToast, onStockChange, view = 'manage' }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [game, setGame] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    farmOverview(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

  // Le temps d'attente défile tout seul
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 20000)
    return () => clearInterval(id)
  }, [])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement de la ferme…</p>

  const c = data.compost
  const full = c.stock >= c.max
  const waiting = c.cooldownLeft > 0

  const start = async () => {
    setBusy(true)
    try {
      const r = await farmCompostStart(companyId)
      setGame({ id: r.id, params: r.params })
    } catch (e) {
      onToast?.(e.message)
      load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pn-farm">
      {view === 'manage' && <WorkLinks actions={['fields', 'livestock', 'compost']} />}
      {view === 'manage' && <section className="pn-staff-card pn-farm-products">
        <header>
          <h3>
            <Icon name="leaf" size={20} /> Production de la ferme
          </h3>
        </header>
        <ul>
          {data.products.map((p) => (
            <li key={p.id}>
              <span className="pn-farm-emoji" aria-hidden="true">{p.emoji}</span>
              <span>
                <strong>{p.quantity}</strong>
                <small>{p.name}</small>
              </span>
            </li>
          ))}
        </ul>
        <p className="pn-muted">
          Tout ce que la ferme produit est rangé dans le stockage de l’entreprise (onglet Stock). Pour vendre, voir « Ventes » juste en dessous.
        </p>
      </section>}

      {view === 'manage' && <Sales companyId={companyId} isBoss={data.me.isBoss} onToast={onToast} />}

      {view === 'fields' && <Fields companyId={companyId} data={data.fields} isBoss={data.me.isBoss} onToast={onToast} onChange={() => { load(); onStockChange?.() }} />}

      {view === 'livestock' && data.livestock && <Livestock companyId={companyId} data={data.livestock} onToast={onToast} onChange={() => { load(); onStockChange?.() }} />}

      {view === 'compost' && <section className="pn-staff-card pn-farm-compost">
        <header>
          <h3>
            <Icon name="spark" size={20} /> Compostage · engrais
          </h3>
          <span className={`pn-badge ${full ? 'is-warn' : 'is-good'}`}>
            {c.stock} / {c.max} sacs
          </span>
        </header>
        <div className="pn-farm-compost-body">
          <div className="pn-farm-heap" aria-hidden="true">
            <span />
            <i />
            <i />
            <i />
          </div>
          <div>
            <p>
              Mélange le fumier et les déchets verts, retourne le tas pour garder la bonne chaleur, puis ensache. Un lot donne de <strong>{c.lot.min}</strong> à <strong>{c.lot.max}</strong> sacs selon ton score.
            </p>
            {c.mine ? (
              <button type="button" className="pn-button" disabled={busy} onClick={start}>
                Reprendre mon lot
              </button>
            ) : (
              <button type="button" className="pn-button" disabled={busy || full || waiting} onClick={start}>
                Lancer un lot
              </button>
            )}
            {!c.mine && waiting && <p className="pn-muted">Le tas n’est pas prêt : encore {minutes(c.cooldownLeft)} avant ton prochain lot.</p>}
            {!c.mine && full && <p className="pn-muted">Le stock d’engrais est plein : vends des sacs avant de relancer un lot.</p>}
          </div>
        </div>
        {c.recent.length > 0 && (
          <ul className="pn-farm-recent">
            {c.recent.slice(0, 8).map((r) => (
              <li key={r.id}>
                <span>{r.actor}</span>
                <span className="pn-muted">{formatWhen(r.finishedAt || r.startedAt)}</span>
                {r.status === 'done' ? (
                  <b>
                    {r.sacks} sac{r.sacks > 1 ? 's' : ''} · {r.score}/100
                  </b>
                ) : (
                  <b className="pn-muted">{r.statusLabel}</b>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>}

      {game && (
        <CompostGame
          params={game.params}
          lot={c.lot}
          onFinish={(gestures) => farmCompostOp(companyId, game.id, 'finish', { gestures })}
          onAbandon={async () => {
            try {
              await farmCompostOp(companyId, game.id, 'abandon')
              onToast?.('Lot abandonné.')
            } catch (e) {
              onToast?.(e.message)
            }
            setGame(null)
            load()
          }}
          onClose={() => {
            setGame(null)
            load()
            onStockChange?.()
          }}
        />
      )}
    </div>
  )
}
