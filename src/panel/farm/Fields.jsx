import { useMemo, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { farmBakeStart, farmFieldOp, farmGameOp } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { BAKE_HOW, BakePlay } from './BakeGame'
import GameShell from './GameShell'
import { HARVEST_HOW, HarvestPlay } from './HarvestGame'

/* =========================================
   FERME → CULTURES ET FOURNIL
   - Parcelles : semer (1 sac d'engrais de la ferme), pousse en temps réel,
     récolte (mini-jeu), pourriture si on attend trop, nettoyage.
   - Fournil : blé du stockage → pains (mini-jeu).
   Règles : AfterBot src/farm/crops.js.
   ========================================= */

function duration(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return h >= 24 ? `${Math.floor(h / 24)} j ${h % 24} h` : `${h} h ${String(m % 60).padStart(2, '0')}`
}

const STATE = {
  empty: { label: 'En friche', tone: 'is-dim' },
  growing: { label: 'Pousse', tone: 'is-warn' },
  ready: { label: 'Mûr', tone: 'is-good' },
  rotten: { label: 'Pourri', tone: 'is-danger' },
}

function Plot({ plot, isBoss, onPlant, onHarvest, onClear }) {
  const now = Date.now()
  const st = STATE[plot.state]
  const size = plot.state === 'growing' ? 0.45 + plot.progress * 0.55 : 1
  return (
    <li className={`pn-farm-plot is-${plot.state}`}>
      <div className="pn-farm-soil" aria-hidden="true">
        {plot.crop && (
          <span className="pn-farm-crop" style={{ '--s': size }}>
            {plot.state === 'rotten' ? '🥀' : plot.crop.emoji}
          </span>
        )}
        {plot.state === 'growing' && <i className="pn-farm-grow" style={{ '--p': `${Math.round(plot.progress * 100)}%` }} />}
      </div>
      <div className="pn-farm-plot-info">
        <strong>
          Parcelle {plot.slot + 1}
          {plot.crop ? ` · ${plot.crop.name}` : ''}
        </strong>
        <span className={`pn-badge ${st.tone}`}>{st.label}</span>
        {plot.state === 'growing' && <small>Mûr dans {duration(plot.readyAt - now)}</small>}
        {plot.state === 'ready' && <small>À récolter avant {duration(plot.rotAt - now)}</small>}
        {plot.plantedBy && <small className="pn-muted">Semé par {plot.plantedBy}, le {formatWhen(plot.plantedAt)}</small>}
        {plot.harvesting && <small className="pn-muted">{plot.harvesting} récolte en ce moment</small>}
      </div>
      <div className="pn-farm-plot-actions">
        {plot.state === 'empty' && (
          <button type="button" className="pn-mini" onClick={() => onPlant(plot)}>
            Semer
          </button>
        )}
        {plot.state === 'ready' && !plot.harvesting && (
          <button type="button" className="pn-mini is-primary" onClick={() => onHarvest(plot)}>
            Récolter
          </button>
        )}
        {plot.state === 'rotten' && (
          <button type="button" className="pn-mini" onClick={() => onClear(plot)}>
            Nettoyer
          </button>
        )}
        {isBoss && (plot.state === 'growing' || plot.state === 'ready') && !plot.harvesting && (
          <button type="button" className="pn-link" onClick={() => onClear(plot)}>
            Arracher
          </button>
        )}
      </div>
    </li>
  )
}

export default function Fields({ companyId, data, isBoss, onToast, onChange }) {
  const f = data
  const [planting, setPlanting] = useState(null)
  const [game, setGame] = useState(null) // { id, kind, crop, params }
  const [busy, setBusy] = useState(false)
  // Composant de la partie : stable tant que la partie ne change pas (sinon le jeu redémarrerait)
  const HarvestPhase = useMemo(() => {
    const crop = game?.crop
    return function HarvestPhase({ p, onDone }) {
      return <HarvestPlay p={p} crop={crop} onDone={onDone} />
    }
  }, [game])

  const act = async (fn) => {
    setBusy(true)
    try {
      const out = await fn()
      if (out?.message) onToast?.(out.message)
      return out
    } catch (e) {
      onToast?.(e.message)
      return null
    } finally {
      setBusy(false)
      onChange()
    }
  }

  const harvest = async (plot) => {
    const out = await act(() => farmFieldOp(companyId, plot.slot, 'harvest'))
    if (out?.params) setGame(out)
  }
  const bake = async () => {
    const out = await act(() => farmBakeStart(companyId))
    if (out?.params) setGame(out)
  }
  const resume = () => setGame(f.mine)

  const cropOf = (id) => f.crops.find((c) => c.id === id)
  const closeGame = () => {
    setGame(null)
    onChange()
  }

  return (
    <>
      <section className="pn-staff-card pn-farm-fields">
        <header>
          <h3>
            <Icon name="leaf" size={20} /> Cultures
          </h3>
          <span className={`pn-badge ${f.fertilizer > 0 ? 'is-good' : 'is-warn'}`}>{f.fertilizer} sac{f.fertilizer > 1 ? 's' : ''} d’engrais</span>
        </header>
        <p className="pn-muted">Semer une parcelle utilise 1 sac d’engrais de la ferme. La culture pousse toute seule ; une fois mûre, récolte-la dans les {f.rotHours} h ou elle pourrit.</p>
        {f.mine && (
          <p className="pn-staff-warning">
            <Icon name="warning" size={18} />
            <span>
              Tu as une partie en cours ({f.mine.kind === 'bake' ? 'fournil' : 'récolte'}).{' '}
              <button type="button" className="pn-link" onClick={resume}>
                La reprendre
              </button>
            </span>
          </p>
        )}
        <ul className="pn-farm-plots">
          {f.plots.map((p) => (
            <Plot key={p.slot} plot={p} isBoss={isBoss} onPlant={setPlanting} onHarvest={harvest} onClear={(plot) => act(() => farmFieldOp(companyId, plot.slot, 'clear'))} />
          ))}
        </ul>
      </section>

      <section className="pn-staff-card pn-farm-bakery">
        <header>
          <h3>
            <Icon name="food" size={20} /> Fournil
          </h3>
          <span className="pn-badge is-dim">{f.bake.have} botte{f.bake.have > 1 ? 's' : ''} de blé</span>
        </header>
        <div className="pn-farm-compost-body">
          <div className="pn-farm-oven" aria-hidden="true">
            <span />
          </div>
          <div>
            <p>
              Une fournée utilise <strong>{f.bake.wheat}</strong> bottes de blé et donne jusqu’à <strong>{f.bake.bread}</strong> pains si tu les sors bien dorés.
            </p>
            <button type="button" className="pn-button" disabled={busy || f.bake.have < f.bake.wheat || Boolean(f.mine)} onClick={bake}>
              Lancer une fournée
            </button>
          </div>
        </div>
        {f.recent.length > 0 && (
          <ul className="pn-farm-recent">
            {f.recent.slice(0, 8).map((r) => (
              <li key={r.id}>
                <span>{r.actor}</span>
                <span className="pn-muted">{formatWhen(r.at)}</span>
                <b>
                  {r.amount} × {r.itemName} · {r.score}/100
                </b>
              </li>
            ))}
          </ul>
        )}
      </section>

      {planting && (
        <Dialog title={`Semer la parcelle ${planting.slot + 1}`} icon="leaf" onClose={() => setPlanting(null)} busy={busy}>
          <p className="pn-muted">Coûte 1 sac d’engrais (il en reste {f.fertilizer}).</p>
          <div className="pn-farm-seeds">
            {f.crops.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={busy || f.fertilizer < 1}
                onClick={async () => {
                  const out = await act(() => farmFieldOp(companyId, planting.slot, 'plant', { crop: c.id }))
                  if (out) setPlanting(null)
                }}
              >
                <span aria-hidden="true">{c.emoji}</span>
                <strong>{c.name}</strong>
                <small>
                  {duration(c.minutes * 60000)} · environ {c.yield} × {c.itemName}
                </small>
              </button>
            ))}
          </div>
        </Dialog>
      )}

      {game && game.kind === 'harvest' && (
        <GameShell
          kicker={`Ferme · parcelle ${game.slot + 1}`}
          title={`Récolte : ${cropOf(game.crop)?.name || ''}`}
          how={`${HARVEST_HOW[game.crop] || ''} Clique chaque produit avant que son anneau ne se vide.`}
          variant="field"
          params={game.params}
          Phase={HarvestPhase}
          onFinish={(gestures) => farmGameOp(companyId, game.id, 'finish', { gestures })}
          onAbandon={async () => {
            await act(() => farmGameOp(companyId, game.id, 'abandon'))
            setGame(null)
          }}
          onClose={closeGame}
        />
      )}

      {game && game.kind === 'bake' && (
        <GameShell
          kicker="Ferme · fournil"
          title="Fournée de pain"
          how={BAKE_HOW}
          params={game.params}
          Phase={BakePlay}
          onFinish={(gestures) => farmGameOp(companyId, game.id, 'finish', { gestures })}
          onAbandon={async () => {
            await act(() => farmGameOp(companyId, game.id, 'abandon'))
            setGame(null)
          }}
          onClose={closeGame}
          describe={(r) => (r.amount > 0 ? 'Les pains sont rangés dans le stockage de la ferme.' : 'Aucun pain mangeable : le blé est perdu.')}
        />
      )}
    </>
  )
}
