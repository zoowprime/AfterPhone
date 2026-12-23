import { useMemo, useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { CutPlay, EggsPlay, MilkPlay, ShearPlay } from '../../minigames/lazy'
import { farmAnimalOp, farmButcher, farmHerdOp } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import GameShell from './GameShell'
import { ANIMAL_HOW } from './gameTexts'

/* =========================================
   FERME → ÉLEVAGE
   Un enclos par espèce : bêtes adultes et petits (croissance en temps réel),
   soins (nourrir avec du blé, abreuver, nettoyer → fumier pour le compost),
   produits (œufs, lait, laine) par mini-jeu, naissances, abattage (patron).
   Règles : AfterBot src/farm/livestock.js.
   ========================================= */

const CARE_LABELS = { feed: 'Nourrir', water: 'Abreuver', clean: 'Nettoyer' }
const GAME_TITLES = { eggs: 'Ramassage des œufs', milk: 'Traite', shear: 'Tonte', butcher: 'Découpe' }

function wait(ms) {
  const h = Math.max(0, ms) / 3_600_000
  if (h < 1) return `${Math.max(1, Math.ceil(h * 60))} min`
  return h >= 24 ? `${Math.floor(h / 24)} j ${Math.round(h % 24)} h` : `${Math.ceil(h)} h`
}

function Pen({ pen, isBoss, busy, onCare, onCollect, onBreed, onButcher }) {
  const now = Date.now()
  const adults = pen.animals.filter((a) => a.adult)
  const young = pen.animals.filter((a) => !a.adult)
  const productReady = pen.product && now >= pen.product.readyAt
  return (
    <li className={`pn-farm-pen ${pen.sick ? 'is-sick' : ''}`}>
      <header>
        <strong>
          <span aria-hidden="true">{pen.emoji}</span> {pen.pen}
        </strong>
        <span className={`pn-badge ${pen.sick ? 'is-danger' : pen.cared ? 'is-good' : 'is-warn'}`}>{pen.sick ? 'Malades' : pen.cared ? 'Bien soignées' : 'À soigner'}</span>
        <small className="pn-muted">
          {pen.count} / {pen.capacity}
        </small>
      </header>

      {pen.count === 0 ? (
        <p className="pn-muted">Enclos vide. Le premier troupeau est donné par le staff, ensuite les naissances font grandir l’élevage.</p>
      ) : (
        <>
          <div className="pn-farm-herd" aria-label={`${adults.length} adultes, ${young.length} petits`}>
            {adults.map((a) => (
              <span key={a.id} className="pn-farm-beast">
                {pen.emoji}
                {isBoss && (
                  <button type="button" className="pn-farm-beast-cut" title="Abattre" disabled={busy} onClick={() => onButcher(pen, a)}>
                    <Icon name="close" size={12} />
                  </button>
                )}
              </span>
            ))}
            {young.map((a) => (
              <span key={a.id} className="pn-farm-beast is-young" style={{ '--s': 0.5 + a.progress * 0.4 }} title={`Adulte dans ${wait(a.adultAt - now)}`}>
                {pen.emoji}
                <i style={{ '--p': `${Math.round(a.progress * 100)}%` }} />
              </span>
            ))}
          </div>
          <div className="pn-farm-care">
            {Object.entries(CARE_LABELS).map(([k, name]) => {
              const c = pen.care[k]
              const soon = now < c.again
              return (
                <button key={k} type="button" className={`pn-farm-care-btn ${c.ok ? 'is-ok' : ''}`} disabled={busy || soon} onClick={() => onCare(pen, k)} title={soon ? `Déjà fait (${formatWhen(c.at)})` : ''}>
                  <Icon name={k === 'feed' ? 'food' : k === 'water' ? 'drop' : 'refresh'} size={16} />
                  {name}
                  {k === 'feed' && pen.feedCost > 0 && <small>{pen.feedCost} 🌾</small>}
                </button>
              )
            })}
          </div>
          <div className="pn-farm-pen-actions">
            {pen.product &&
              (pen.product.busy ? (
                <span className="pn-muted">{pen.product.busy} s’en occupe</span>
              ) : (
                <button type="button" className="pn-mini is-primary" disabled={busy || !productReady || !pen.cared || pen.sick || !adults.length} onClick={() => onCollect(pen)}>
                  {pen.product.verb}
                  {!productReady && <small> · dans {wait(pen.product.readyAt - now)}</small>}
                </button>
              ))}
            <button type="button" className="pn-mini" disabled={busy || adults.length < 2 || pen.count >= pen.capacity || now < pen.breedAt || !pen.cared || pen.sick} onClick={() => onBreed(pen)}>
              Naissance{now < pen.breedAt && <small> · dans {wait(pen.breedAt - now)}</small>}
            </button>
          </div>
          {pen.sick && <p className="pn-dialog-error">Pas nourries depuis trop longtemps : plus de produits ni de naissances, et l’abattage ne donne que la moitié.</p>}
        </>
      )}
    </li>
  )
}

export default function Livestock({ companyId, data, onToast, onChange }) {
  const [busy, setBusy] = useState(false)
  const [game, setGame] = useState(null)
  const [butcher, setButcher] = useState(null) // { pen, animal }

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

  // Composant de la partie : stable pendant la partie (sinon le jeu redémarre)
  const Phase = useMemo(() => {
    if (!game) return null
    if (game.kind === 'eggs') return EggsPlay
    if (game.kind === 'milk') return MilkPlay
    if (game.kind === 'shear') return ShearPlay
    const species = game.species
    return function Cut(props) {
      return <CutPlay {...props} species={species} />
    }
  }, [game])

  const pens = data.pens
  return (
    <section className="pn-staff-card pn-farm-livestock">
      <header>
        <h3>
          <Icon name="leaf" size={20} /> Élevage
        </h3>
        <span className="pn-badge is-dim">
          {data.wheat} 🌾 · {data.manure} sacs de fumier
        </span>
      </header>
      <p className="pn-muted">
        Nourris (avec le blé de la ferme), abreuve et nettoie chaque enclos : des bêtes bien soignées donnent œufs, lait et laine, et peuvent avoir des petits. Le fumier du nettoyage enrichit le compost. L’abattage est rare mais donne un gros lot.
      </p>
      {data.mine && (
        <p className="pn-staff-warning">
          <Icon name="warning" size={18} />
          <span>
            Tu as une partie en cours ({GAME_TITLES[data.mine.kind]}).{' '}
            <button type="button" className="pn-link" onClick={() => setGame(data.mine)}>
              La reprendre
            </button>
          </span>
        </p>
      )}
      <ul className="pn-farm-pens">
        {pens.map((pen) => (
          <Pen
            key={pen.species}
            pen={pen}
            isBoss={data.isBoss}
            busy={busy}
            onCare={(p, op) => act(() => farmAnimalOp(companyId, p.species, op))}
            onBreed={(p) => act(() => farmAnimalOp(companyId, p.species, 'breed'))}
            onCollect={async (p) => {
              const out = await act(() => farmAnimalOp(companyId, p.species, 'collect'))
              if (out?.params) setGame(out)
            }}
            onButcher={(p, animal) => setButcher({ pen: p, animal })}
          />
        ))}
      </ul>
      {data.recent.length > 0 && (
        <ul className="pn-farm-recent">
          {data.recent.slice(0, 8).map((r) => (
            <li key={r.id}>
              <span>
                {r.actor} · {GAME_TITLES[r.kind]}
              </span>
              <span className="pn-muted">{formatWhen(r.at)}</span>
              <b>
                {r.amount} · {r.score}/100
              </b>
            </li>
          ))}
        </ul>
      )}

      {butcher && (
        <ConfirmDialog
          title={`Abattre : ${butcher.pen.one}`}
          icon="warning"
          tone="danger"
          confirmLabel="Passer à la découpe"
          onClose={() => setButcher(null)}
          onConfirm={async () => {
            const out = await act(() => farmButcher(companyId, butcher.animal.id))
            setButcher(null)
            if (out?.params) setGame(out)
          }}
        >
          <p>
            La bête quitte l’élevage. Selon ta découpe : jusqu’à <strong>{butcher.pen.meat.amount} × {butcher.pen.meat.itemName}</strong>
            {butcher.pen.meat.extras.filter((x) => x.amount > 0).map((x) => (
              <span key={x.item}>
                , plus {x.amount} × {x.itemName}
              </span>
            ))}
            {butcher.pen.sick ? ' (moitié moins : bête malade)' : ''}.
          </p>
        </ConfirmDialog>
      )}

      {game && Phase && (
        <GameShell
          kicker={`Ferme · ${pens.find((p) => p.species === game.species)?.pen || 'élevage'}`}
          title={GAME_TITLES[game.kind]}
          how={ANIMAL_HOW[game.kind]}
          params={game.params}
          Phase={Phase}
          onFinish={(gestures) => farmHerdOp(companyId, game.id, 'finish', { gestures })}
          onAbandon={async () => {
            await act(() => farmHerdOp(companyId, game.id, 'abandon'))
            setGame(null)
          }}
          onClose={() => {
            setGame(null)
            onChange()
          }}
          describe={(r) => (r.lots?.length > 1 ? `Avec ${r.lots.slice(1).map((l) => `${l.amount} × ${l.itemName}`).join(', ')}. Tout est rangé dans le stockage.` : 'Rangé dans le stockage de la ferme.')}
        />
      )}
    </section>
  )
}
