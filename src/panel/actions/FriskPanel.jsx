import { useCallback, useEffect, useRef, useState } from 'react'
import { Dialog, QuantityField } from '../common/Dialog'
import { Icon } from '../icons'
import { clockText, useSecondsLeft } from '../live/usePanelLive'
import { friskAsk, friskOp, friskView, itemIconUrl, rpPeople } from '../panelApi'

/* =========================================
   ACTIONS → FOUILLER UN JOUEUR
   1. Choisir un joueur en jeu ; la demande arrive sur son panel.
   2. S'il accepte : ses poches, ce qu'il porte et son sac, pendant 5 minutes.
   3. Prendre un objet, ou regarder ses papiers (ils restent à lui).
   L'état (demandée, ouverte, finie) vient du direct : live.frisk.
   ========================================= */

const amount = (item) => (item.cash ? `${item.quantity.toLocaleString('fr-FR')} $` : `× ${item.quantity}`)

function Left({ expiresAt, now }) {
  return <strong className="pn-frisk-left">{clockText(useSecondsLeft(expiresAt, now))}</strong>
}

function ItemIcon({ icon, name }) {
  return icon ? <img src={itemIconUrl(icon)} alt="" loading="lazy" /> : <span aria-hidden="true">{name.slice(0, 2)}</span>
}

function Items({ title, items, from, empty, canSeize, onTake, onLook }) {
  return (
    <section className="pn-staff-card">
      <header>
        <h3>{title}</h3>
      </header>
      {items.length === 0 ? (
        <p className="pn-muted pn-empty-line">{empty}</p>
      ) : (
        <ul className="pn-frisk-items">
          {items.map((i) => {
            const paper = i.document
            return (
              <li key={i.id}>
                <ItemIcon icon={i.icon} name={i.name} />
                <span>
                  <strong>{i.name}</strong>
                  <small>{paper ? 'Papier personnel' : amount(i)}</small>
                </span>
                {!paper && canSeize && (
                  <button type="button" className="pn-mini" onClick={() => onTake({ ...i, from, seize: true })}>
                    Saisir
                  </button>
                )}
                {(!paper || from === 'pockets') && (
                  <button type="button" className="pn-mini" onClick={() => (paper ? onLook(i) : onTake({ ...i, from }))}>
                    {paper ? 'Regarder' : 'Prendre'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function TakeDialog({ item, owner, onClose, onTake }) {
  const [quantity, setQuantity] = useState(item.cash ? item.quantity : 1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const many = item.stackable && item.quantity > 1
  const verb = item.seize ? 'Saisir' : 'Prendre'
  const take = async () => {
    setBusy(true)
    try {
      await onTake(item, many ? Number(quantity) || 1 : 1)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={`${verb} : ${item.name}`}
      icon="bag"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={take} disabled={busy}>
            {busy ? 'Un instant…' : verb}
          </button>
        </>
      }
    >
      <p>{item.seize ? 'L’objet part au dépôt des saisies du VDPD, au nom du suspect.' : 'L’objet passe dans ton inventaire.'} {owner} voit ce que tu prends.</p>
      {many && <QuantityField value={quantity} max={item.quantity} onChange={setQuantity} label={item.cash ? 'Montant' : 'Quantité'} unit={item.cash ? ' $' : ''} />}
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

function Search({ frisk, now, onToast, onEnd }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [taking, setTaking] = useState(null)
  const load = useCallback(() => {
    friskView(frisk.id)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [frisk.id])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Tu commences la fouille…</p>

  const take = async (item, quantity) => {
    const out = await friskOp(frisk.id, 'take', { from: item.from, slotId: item.id, quantity, seize: Boolean(item.seize) })
    setData(out.frisk)
    setTaking(null)
    onToast(out.message)
  }
  const look = (item) => friskOp(frisk.id, 'look', { slotId: item.id }).catch((e) => onToast(e.message))
  const list = { onTake: setTaking, onLook: look, canSeize: data.canSeize }

  return (
    <>
      <div className="pn-notice pn-frisk-bar">
        <p>
          Tu fouilles <strong>{data.name}</strong>. Temps restant : <Left expiresAt={frisk.expiresAt} now={now} />
        </p>
        <button type="button" className="pn-mini" onClick={onEnd}>
          Terminer la fouille
        </button>
      </div>
      <div className="pn-frisk-body">
        <Items title="Poches" items={data.pockets} from="pockets" empty="Ses poches sont vides." {...list} />
        {data.bag && <Items title={data.bag.name} items={data.bag.items} from="bag" empty="Son sac est vide." {...list} />}
        {data.worn.length > 0 && (
          <section className="pn-staff-card">
            <header>
              <h3>Objets portés</h3>
            </header>
            <ul className="pn-frisk-items">
              {data.worn.map((w) => (
                <li key={w.itemId}>
                  <ItemIcon icon={w.icon} name={w.name} />
                  <span>
                    <strong>{w.name}</strong>
                    <small>Porté, ne peut pas être pris</small>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {taking && <TakeDialog item={taking} owner={data.name} onClose={() => setTaking(null)} onTake={take} />}
    </>
  )
}

export default function FriskPanel({ live, onToast }) {
  const [people, setPeople] = useState(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ended, setEnded] = useState('')
  const { frisk } = live
  const mine = frisk?.role === 'by' ? frisk : null

  // La fouille a disparu sans que je l'arrête : dire pourquoi
  const previous = useRef(null)
  const stopped = useRef(null)
  useEffect(() => {
    const before = previous.current
    previous.current = mine
    if (before && !mine && stopped.current !== before.id) {
      setEnded(before.status === 'asked' ? `${before.other} n’a pas accepté la fouille.` : `La fouille de ${before.other} est terminée.`)
    }
  }, [mine])

  useEffect(() => {
    if (mine) return undefined
    const load = () =>
      rpPeople()
        .then((d) => setPeople(d.people))
        .catch((e) => setError(e.message))
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [mine])

  const ask = async (p) => {
    setBusy(true)
    setError('')
    setEnded('')
    try {
      await friskAsk(p.id)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const stop = () => {
    stopped.current = mine.id
    friskOp(mine.id, 'close').catch((e) => onToast(e.message))
  }

  const found = (people || []).filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <>
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name="search" size={28} />
          Fouiller un joueur
        </h1>
      </header>
      {mine?.status === 'open' && <Search key={mine.id} frisk={mine} now={live.now} onToast={onToast} onEnd={stop} />}
      {mine?.status === 'asked' && (
        <section className="pn-staff-card pn-frisk-wait">
          <span className="pn-frisk-pulse" aria-hidden="true">
            <Icon name="search" size={30} />
          </span>
          <h3>Demande envoyée à {mine.other}</h3>
          <p className="pn-muted">
            Ce joueur choisit sur son panel s’il accepte. Il lui reste <Left expiresAt={mine.expiresAt} now={live.now} />.
          </p>
          <button type="button" className="pn-ghost-button" onClick={stop}>
            Annuler la demande
          </button>
        </section>
      )}
      {!mine && (
        <section className="pn-staff-card">
          {ended && <p className="pn-frisk-ended" role="status">{ended}</p>}
          <p className="pn-muted">Le joueur reçoit une demande et peut refuser. S’il accepte, tu vois son inventaire pendant 5 minutes et tu peux y prendre des objets.</p>
          <label className="pn-search pn-frisk-search">
            <Icon name="search" size={18} />
            <input className="pn-input" type="search" value={query} placeholder="Nom du joueur en jeu…" onChange={(e) => setQuery(e.target.value)} aria-label="Rechercher un joueur en jeu" />
          </label>
          {error && <p className="pn-dialog-error" role="alert">{error}</p>}
          {!people && !error && <p className="pn-loading">Recherche des joueurs en jeu…</p>}
          {people && found.length === 0 && <p className="pn-muted pn-empty-line">{people.length ? 'Aucun joueur en jeu à ce nom.' : 'Aucun autre joueur n’est en jeu pour l’instant.'}</p>}
          <ul className="pn-frisk-items">
            {found.map((p) => (
              <li key={p.id}>
                <span aria-hidden="true">{p.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
                <span>
                  <strong>{p.name}</strong>
                </span>
                <button type="button" className="pn-mini" disabled={busy || Boolean(frisk)} onClick={() => ask(p)}>
                  Demander à fouiller
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
