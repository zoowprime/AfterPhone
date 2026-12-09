import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../icons'
import { hospitalLab, hospitalLabOp, hospitalLabStart } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import LabGame from './LabGame'
import { QUALITY } from './labRules'

/* =========================================
   LABORATOIRE : recettes (§10), lots au repos, mini-jeu de production
   Médecins et infirmiers licenciés produisent ; tout membre range un lot prêt.
   ========================================= */

function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Laboratory({ companyId, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [game, setGame] = useState(null) // { med, params, sessionId }
  const [fetchedAt, setFetchedAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(() => {
    hospitalLab(companyId)
      .then((d) => {
        setData(d)
        setFetchedAt(Date.now())
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Ouverture du labo…</p>

  const apply = (out) => {
    setData(out)
    setFetchedAt(Date.now())
  }
  const start = async (recipe) => {
    try {
      const out = await hospitalLabStart(companyId, recipe.id)
      apply(out)
      setGame({ med: { id: recipe.id, name: recipe.name }, params: out.params, sessionId: out.session.id })
    } catch (e) {
      onToast?.(e.message)
    }
  }
  const op = async (sessionId, name, body) => {
    const out = await hospitalLabOp(companyId, sessionId, name, body)
    apply(out)
    return out
  }
  const brewing = data.batches.filter((b) => b.status === 'brewing')
  const history = data.batches.filter((b) => b.status !== 'brewing' && b.status !== 'playing')

  return (
    <>
      {data.mine && !game && (
        <p className="pn-staff-warning">
          <Icon name="warning" size={18} />
          <span>Tu as une préparation de {data.mine.med} en cours. Reprends-la (les phases recommencent) ou abandonne-la.</span>
          <button type="button" className="pn-mini" onClick={() => setGame({ med: { id: data.mine.medId, name: data.mine.med }, params: data.mine.params, sessionId: data.mine.id })}>
            Reprendre
          </button>
          <button
            type="button"
            className="pn-mini is-danger"
            onClick={() =>
              op(data.mine.id, 'abandon')
                .then((o) => onToast?.(o.message))
                .catch((e) => onToast?.(e.message))
            }
          >
            Abandonner
          </button>
        </p>
      )}

      {brewing.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="hourglass" size={20} /> Lots au repos
            </h3>
          </header>
          <ul className="pn-fi-list">
            {brewing.map((b) => {
              const left = Math.max(0, (b.readyIn || 0) - (now - fetchedAt))
              return (
                <li key={b.id}>
                  <span className={`pn-lab-q ${QUALITY[b.quality].tone}`}>{b.qualityLabel}</span>
                  <span className="pn-player-names">
                    <strong>
                      {b.doses} × {b.med}
                    </strong>
                    <small>
                      Préparé par {b.actor} · {b.score}/100
                    </small>
                  </span>
                  {left > 0 ? (
                    <b className="pn-lab-timer">{clock(left)}</b>
                  ) : (
                    <button
                      type="button"
                      className="pn-mini"
                      onClick={() =>
                        op(b.id, 'collect')
                          .then((o) => onToast?.(o.message))
                          .catch((e) => onToast?.(e.message))
                      }
                    >
                      Ranger en pharmacie
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="medical" size={20} /> Recettes
          </h3>
        </header>
        {!data.canProduce && <p className="pn-muted">Seuls les médecins et infirmiers licenciés préparent des médicaments.</p>}
        <div className="pn-lab-recipes">
          {data.recipes.map((r) => (
            <article key={r.id} className={`pn-lab-recipe ${r.ready ? 'is-ready' : ''}`}>
              <header>
                <strong>{r.name}</strong>
                {r.narcotic && <span className="pn-badge is-danger">Stupéfiant</span>}
              </header>
              <ul>
                {r.items.map((i) => (
                  <li key={i.id} className={i.have >= i.qty ? 'is-ok' : 'is-missing'}>
                    <span>
                      {i.qty} × {i.name}
                    </span>
                    <small>{i.have} en stock</small>
                  </li>
                ))}
              </ul>
              <footer>
                <small>
                  {r.doses} doses · repos {r.wait} min
                </small>
                <button type="button" className="pn-mini" disabled={!data.canProduce || !r.ready || Boolean(data.mine)} onClick={() => start(r)}>
                  Préparer
                </button>
              </footer>
            </article>
          ))}
        </div>
        <p className="pn-muted pn-staff-hint">
          Trois gestes : broyer en rythme, doser sans déborder, mélanger régulièrement. Le score donne la qualité : Raté (ingrédients perdus), Médiocre,
          Standard ou Excellent.
        </p>
      </section>

      {history.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="history" size={20} /> Dernières préparations
            </h3>
          </header>
          <ul className="pn-fi-list">
            {history.slice(0, 12).map((b) => (
              <li key={b.id}>
                <span className={`pn-lab-q ${b.quality ? QUALITY[b.quality].tone : 'is-failed'}`}>{b.qualityLabel || b.statusLabel}</span>
                <span className="pn-player-names">
                  <strong>{b.med}</strong>
                  <small>
                    {b.actor} · {formatWhen(b.startedAt)}
                    {b.score != null ? ` · ${b.score}/100` : ''}
                  </small>
                </span>
                <span className="pn-badge is-dim">{b.statusLabel}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {game && (
        <LabGame
          med={game.med}
          params={game.params}
          onFinish={async (inputs) => {
            const out = await op(game.sessionId, 'finish', inputs)
            onToast?.(out.message)
            return out.session
          }}
          onAbandon={() => {
            op(game.sessionId, 'abandon')
              .then((o) => onToast?.(o.message))
              .catch((e) => onToast?.(e.message))
            setGame(null)
          }}
          onClose={() => setGame(null)}
        />
      )}
    </>
  )
}
