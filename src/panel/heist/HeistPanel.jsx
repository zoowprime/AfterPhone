import { useCallback, useEffect, useRef, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog, Dialog, QuantityField } from '../common/Dialog'
import { Icon } from '../icons'
import { heistJoin, heistOp, heistPawn, heistStart, heistState, itemIconUrl } from '../panelApi'
import HeistGame from './HeistGame'
import { Sure, Warning } from './Onsite'
import './Heist.css'

/* =========================================
   BRAQUAGE (onglet Actions)
   1. Choisir le lieu où l'on est vraiment, ou rejoindre une équipe avec son code
   2. Sur place : fouiller pour le post-it, ouvrir caisses, coffres, vitrines, salle des coffres
   3. L'alarme part au bout de 20 secondes, quoi qu'il arrive
   4. Revendre les bijoux et les objets volés chez un prêteur sur gages
   Un cambriolage donné par un contact (ContactsPanel) se joue ici aussi : porte d'entrée d'abord,
   et l'heure de l'alerte dépend du bruit.
   Le bot décide de tout (AfterBot src/heist/) : ni montant ni cachette n'arrivent ici à l'avance.
   ========================================= */

const POLL_MS = 2000
const STATUS = { busy: 'Braquage en cours', closed: 'Braqué il y a peu' }
const KIND_ICON = { till: 'cash', safe: 'lock', case: 'spark', door: 'shield', cart: 'bag', box: 'key', entry: 'home', panel: 'bolt', living: 'gamepad', bedroom: 'bed' }
const OPENED = { door: 'Ouverte', entry: 'Ouverte', panel: 'Coupé' }
// Ce que rachètent les prêteurs sur gages
const GOODS = [
  { id: 'bijoux', count: 'jewels', name: 'Bijoux' },
  { id: 'electronique_volee', count: 'goods', name: 'Électronique' },
]
const jewelText = (n) => `${n} bijou${n > 1 ? 'x' : ''}`
const goodText = (n) => `${n} objet${n > 1 ? 's' : ''}`
const TYPE_ICON = { vault: 'bank', bank: 'bank', jewelry: 'spark', shop: 'bag' }
const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/* ---------- Avant : choisir, rejoindre, revendre ---------- */

function Prepare({ state, onState, onToast, onCashChange }) {
  const [type, setType] = useState('vault')
  const [place, setPlace] = useState(null)
  const [joining, setJoining] = useState(false)
  const [selling, setSelling] = useState(false)
  const [sure, setSure] = useState(false)
  const [code, setCode] = useState('')
  const close = () => {
    setPlace(null)
    setJoining(false)
    setSure(false)
    setCode('')
  }
  return (
    <>
      <div className="pn-heist-top">
        <p className="pn-muted">
          Une arme de poing sur toi, quatre braqueurs au plus. L’alarme prévient le VDPD 20 secondes après le début.
        </p>
        <div className="pn-staff-buttons">
          <button type="button" className="pn-mini" onClick={() => setJoining(true)}>
            <Icon name="users" size={16} /> Rejoindre une équipe
          </button>
          {state.jewels + state.goods > 0 && (
            <button type="button" className="pn-mini" onClick={() => setSelling(true)}>
              <img src={itemIconUrl(state.jewels ? 'bijoux' : 'electronique_volee')} alt="" width="18" height="18" /> Vendre au prêteur sur gages ({state.jewels + state.goods})
            </button>
          )}
        </div>
      </div>
      {!state.armed && (
        <div className="pn-notice">
          <p>Il te faut un pistolet ou un revolver dans ton inventaire pour lancer un braquage.</p>
        </div>
      )}
      <div className="pn-heist-types" role="tablist" aria-label="Sorte de lieu">
        {state.types.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={type === t.id} onClick={() => setType(t.id)}>
            <Icon name={TYPE_ICON[t.id]} size={20} />
            <span>{t.name}</span>
            <small>{state.places.filter((p) => p.type === t.id).length}</small>
          </button>
        ))}
      </div>
      <ul className="pn-heist-places">
        {state.places
          .filter((p) => p.type === type)
          .map((p) => (
            <li key={p.id}>
              <button type="button" disabled={p.status !== 'free' || !state.armed} onClick={() => setPlace(p)}>
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    <Icon name="pin" size={13} /> {p.area}
                  </small>
                </span>
                {p.status === 'free' ? <Icon name="chevron" size={18} /> : <em>{STATUS[p.status]}</em>}
              </button>
            </li>
          ))}
      </ul>

      {place && (
        <ConfirmDialog
          title={place.name}
          icon="target"
          confirmLabel={sure ? 'Lancer le braquage' : 'Coche la case'}
          onClose={close}
          onConfirm={async () => {
            if (!sure) throw new Error('Confirme d’abord que tu es sur place.')
            const next = await heistStart(place.id)
            close()
            onState(next)
          }}
        >
          <Warning />
          <Sure checked={sure} onChange={setSure}>
            Je suis sur place, à {place.name} ({place.area}).
          </Sure>
        </ConfirmDialog>
      )}
      {joining && (
        <ConfirmDialog
          title="Rejoindre une équipe"
          icon="users"
          confirmLabel="Rejoindre"
          onClose={close}
          onConfirm={async () => {
            if (code.length !== 4) throw new Error('Le code a quatre chiffres.')
            if (!sure) throw new Error('Confirme d’abord que tu es sur place.')
            const next = await heistJoin(code)
            close()
            onState(next)
          }}
        >
          <Warning />
          <label className="pn-input-wrap">
            <span className="pn-input-label">Code donné par ton équipe</span>
            <input className="pn-input pn-heist-code" inputMode="numeric" autoComplete="off" maxLength={4} value={code} placeholder="0000" onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
          </label>
          <Sure checked={sure} onChange={setSure}>
            Je suis sur place avec mon équipe.
          </Sure>
        </ConfirmDialog>
      )}
      {selling && <Pawn state={state} onState={onState} onToast={onToast} onCashChange={onCashChange} onClose={() => setSelling(false)} />}
    </>
  )
}

function Pawn({ state, onState, onToast, onCashChange, onClose }) {
  const [pawn, setPawn] = useState('')
  const stock = GOODS.filter((g) => state[g.count] > 0)
  const [item, setItem] = useState(stock[0])
  const [quantity, setQuantity] = useState(state[stock[0].count])
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sell = async () => {
    setBusy(true)
    setError('')
    try {
      const out = await heistPawn(pawn, item.id, Number(quantity))
      onToast(out.message)
      onCashChange?.()
      onState(out)
      onClose()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title="Vendre au prêteur sur gages"
      icon="spark"
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={sell} disabled={busy || !pawn || !sure || !quantity}>
            {busy ? 'Un instant…' : 'Vendre'}
          </button>
        </>
      }
    >
      <Warning />
      <span className="pn-input-label">Chez quel prêteur sur gages es-tu ?</span>
      <div className="pn-street-sectors pn-heist-pawns" role="radiogroup" aria-label="Prêteur sur gages">
        {state.pawns.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={pawn === p.id} className={pawn === p.id ? 'is-on' : ''} onClick={() => setPawn(p.id)}>
            {p.name}
            <small>{p.area}</small>
          </button>
        ))}
      </div>
      {stock.length > 1 && (
        <div className="pn-street-sectors" role="radiogroup" aria-label="À vendre">
          {stock.map((g) => (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={item.id === g.id}
              className={item.id === g.id ? 'is-on' : ''}
              onClick={() => {
                setItem(g)
                setQuantity(state[g.count])
              }}
            >
              {g.name} ({state[g.count]})
            </button>
          ))}
        </div>
      )}
      <QuantityField value={quantity} max={state[item.count]} onChange={setQuantity} />
      <Sure checked={sure} onChange={setSure}>
        Je suis sur place, devant le comptoir.
      </Sure>
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

/* ---------- Pendant ---------- */

function Live({ heist, now, act, onOpenTarget, searching, onSearch }) {
  const [, tick] = useState(0)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 250)
    return () => clearInterval(t)
  }, [])
  const at = now()
  const alarm = heist.alarmAt - at
  const left = heist.endsAt - at
  const crew = heist.crew.filter((c) => !c.left)
  const { home } = heist.place
  const loot = [heist.jewels > 0 && jewelText(heist.jewels), heist.goods > 0 && goodText(heist.goods)].filter(Boolean).join(', ')
  return (
    <div className={`pn-heist-live ${alarm <= 0 ? 'is-alarm' : ''}`}>
      <section className="pn-heist-hero">
        <div>
          <small>{heist.place.typeName}</small>
          <h2>{heist.place.name}</h2>
          <p>
            <Icon name="pin" size={15} /> {heist.place.area}
          </p>
        </div>
        <dl>
          <div className="pn-heist-siren" aria-live="polite">
            <dt>{home ? (alarm > 0 ? 'Les voisins appellent dans' : 'Voisins') : alarm > 0 ? 'Alarme dans' : 'Alarme'}</dt>
            <dd>{alarm <= 0 ? 'VDPD prévenu' : home ? clock(alarm) : `${Math.ceil(alarm / 1000)} s`}</dd>
          </div>
          <div>
            <dt>Temps restant</dt>
            <dd>{clock(left)}</dd>
          </div>
          <div>
            <dt>Butin de l’équipe</dt>
            <dd>
              {formatMoney(heist.cash * 100)}
              {loot && <small> et {loot}</small>}
            </dd>
          </div>
        </dl>
        <footer>
          <span>
            <Icon name="users" size={17} /> {crew.map((c) => c.name).join(', ')}
          </span>
          {crew.length < heist.crewMax && (
            <span>
              Code d’équipe <b>{heist.crewCode}</b>
            </span>
          )}
          <button type="button" className="pn-mini is-danger" onClick={() => setLeaving(true)}>
            {home && alarm > 0 ? 'Repartir discrètement' : 'Prendre la fuite'}
          </button>
        </footer>
      </section>

      {home && (
        <div className="pn-heist-home">
          <img src={`/contacts/${encodeURIComponent(heist.place.key)}.webp`} alt="Vue aérienne du logement" width="440" height="440" />
          <p>
            <strong>{heist.inside ? 'Tu es à l’intérieur.' : 'Reste devant la porte, en jeu.'}</strong>{' '}
            {alarm > 0 ? 'Le bruit rapproche l’appel des voisins. Repars avant, et personne ne saura rien.' : 'Le VDPD a reçu l’adresse. Prends ce que tu peux et file.'}
          </p>
        </div>
      )}
      <div className="pn-heist-cols">
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="search" size={20} /> Codes des coffres
            </h3>
          </header>
          {heist.codes ? (
            <div className="pn-heist-note" aria-label="Post-it">
              {heist.codes.map((c) => (
                <p key={c.name}>
                  {c.name} <b>{c.code}</b>
                </p>
              ))}
            </div>
          ) : (
            <>
              <p className="pn-muted">{home ? 'Le code est noté quelque part dans la maison' : 'Quelqu’un a noté les codes sur un post-it'}. Fouille{heist.torch ? ', ta lampe de poche t’aide à aller plus vite' : ''}.</p>
              <ul className="pn-heist-spots">
                {heist.spots.map((s) => {
                  const mine = searching?.spot === s.id
                  return (
                    <li key={s.id}>
                      <button type="button" className={mine ? 'is-searching' : ''} style={mine ? { '--ms': `${searching.ms}ms` } : undefined} disabled={s.done || (home && !heist.inside) || Boolean(searching) || Boolean(s.busy && !s.busy.me)} onClick={() => onSearch(s.id)}>
                        <span>{s.name}</span>
                        <small>{mine ? 'Fouille…' : s.done ? 'Rien ici' : s.busy && !s.busy.me ? s.busy.name : 'Fouiller'}</small>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>

        <ul className="pn-heist-targets">
          {heist.targets.map((t) => (
            <li key={t.id} className={t.open ? 'is-open' : t.locked ? 'is-locked' : ''}>
              <header>
                <Icon name={KIND_ICON[t.kind]} size={24} />
                <strong>{t.name}</strong>
                {t.open && (
                  <em>
                    <Icon name="check" size={15} /> {OPENED[t.kind] || 'Vidé'}
                  </em>
                )}
              </header>
              {!t.open && t.locked && <p className="pn-muted">{home ? 'Ouvre d’abord la porte d’entrée.' : 'Derrière la porte blindée.'}</p>}
              {!t.open && !t.locked && t.busy && !t.busy.me && <p className="pn-muted">{t.busy.name} s’en occupe.</p>}
              {!t.open && !t.locked && !(t.busy && !t.busy.me) && (
                <div>
                  {t.methods.map((m) => (
                    <button key={m.id} type="button" disabled={!m.ready || Boolean(searching)} onClick={() => onOpenTarget(t, m)}>
                      {m.icon ? <img src={itemIconUrl(m.icon)} alt="" /> : <Icon name={m.id === 'code' ? 'grid' : 'bag'} size={22} />}
                      <span>
                        <strong>{m.name}</strong>
                        <small>{m.blocked ? 'Clavier bloqué' : m.id === 'code' ? (heist.codes ? 'Tu as le code' : 'Il faut le post-it') : m.need || 'À mains nues'}{m.loud && ' · bruyant'}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      {leaving && (
        <ConfirmDialog
          title={home ? 'Quitter les lieux ?' : 'Prendre la fuite ?'}
          icon="warning"
          confirmLabel="Je m’en vais"
          onClose={() => setLeaving(false)}
          onConfirm={async () => {
            await act('leave')
          }}
        >
          <p>Tu gardes ce que tu as pris. {crew.length > 1 ? 'Ton équipe peut continuer sans toi.' : home ? 'Le cambriolage se termine.' : 'Le braquage se termine et le lieu ferme un moment.'}</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

export default function HeistPanel({ onToast, onCashChange }) {
  const [state, setState] = useState(null)
  const [error, setError] = useState('')
  const [game, setGame] = useState(null) // geste en cours
  const [searching, setSearching] = useState(null) // { spot, ms }
  const offset = useRef(0)
  const stamp = useRef(0)
  const was = useRef(null) // dernier braquage affiché, pour annoncer sa fin
  const toast = useRef(onToast)
  useEffect(() => {
    toast.current = onToast
  })

  const show = useCallback((next) => {
    if (next.now < stamp.current) return // réponse plus vieille que l'écran
    stamp.current = next.now
    offset.current = next.now - Date.now()
    if (was.current && !next.heist) {
      setGame(null)
      setSearching(null)
      const { place, alarmAt } = was.current
      toast.current(place.home ? (next.now < alarmAt ? 'Personne n’a rien vu. Le prêteur sur gages rachète ce que tu as pris.' : 'Cambriolage terminé. Le VDPD connaît l’adresse, ne traîne pas.') : 'Braquage terminé. Disparais avant que le VDPD boucle le quartier.')
    }
    was.current = next.heist
    setState(next)
    setError('')
  }, [])
  const now = useCallback(() => Date.now() + offset.current, [])

  // Pendant un braquage, l'écran suit les coéquipiers
  const live = Boolean(state?.heist)
  useEffect(() => {
    let alive = true
    let t
    const ask = async () => {
      try {
        const next = await heistState()
        if (alive) show(next)
      } catch (e) {
        if (alive) setError(e.message)
      }
      if (alive) t = setTimeout(ask, live ? POLL_MS : 10000)
    }
    ask()
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [live, show])

  const id = state?.heist?.id
  const act = async (op, body) => {
    const out = await heistOp(id, op, body)
    show(out)
    return out
  }

  // Fouille : la barre se remplit, puis le bot dit si le post-it était là
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const search = async (spot) => {
    try {
      const { ms } = await act('search', { spot })
      setSearching({ spot, ms })
      await new Promise((r) => setTimeout(r, ms + 80))
      if (!alive.current) return
      const { found } = await act('search-end', { spot })
      onToast(found ? 'Le post-it ! Vous avez les codes des coffres.' : 'Rien ici. Cherche ailleurs.')
    } catch (e) {
      if (alive.current) onToast(e.message)
    } finally {
      if (alive.current) setSearching(null)
    }
  }
  const openTarget = async (t, m) => {
    // Explosif et boîtier partent dès la pose, même si le geste rate
    try {
      setGame((await act('open', { target: t.id, method: m.id })).game)
    } catch (e) {
      onToast(e.message)
    }
  }
  const finish = async (body) => {
    const { result } = await act('finish', { target: game.target, ...body })
    if (result.cash) onCashChange?.()
    return result
  }

  if (!state) return error ? <div className="pn-notice"><p>{error}</p></div> : <p className="pn-loading">Repérage des lieux…</p>
  return (
    <div className="pn-heist">
      {error && <p className="pn-dialog-error">{error}</p>}
      {state.heist ? (
        <Live heist={state.heist} now={now} act={act} searching={searching} onSearch={search} onOpenTarget={openTarget} />
      ) : (
        <Prepare state={state} onState={show} onToast={onToast} onCashChange={onCashChange} />
      )}
      {game && (
        <HeistGame
          key={`${game.target}-${game.method}`}
          game={game}
          codes={state.heist?.codes}
          alarmAt={state.heist && state.heist.alarmAt - offset.current}
          onFinish={finish}
          onAbandon={() => {
            setGame(null)
            act('drop').catch(() => {})
          }}
          onClose={() => setGame(null)}
        />
      )}
    </div>
  )
}
