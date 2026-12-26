import { useCallback, useEffect, useRef, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { carOp, contactsAbandon, contactsBurgle, contactsOrder, contactsState, itemIconUrl } from '../panelApi'
import { openAction, openMap } from '../panelNav'
import VehicleImage from '../vehicles/VehicleImage'
import HeistGame from './HeistGame'
import { Sure, Warning } from './Onsite'
import './Heist.css'
import './Contacts.css'

/* =========================================
   MES CONTACTS (onglet Actions)
   Tito donne une adresse à cambrioler, Marla un véhicule à voler. Leur numéro est un objet
   acheté en RP ; chaque info se paie en liquide et ne vaut qu'un moment.
   Le cambriolage continue dans l'écran Braquage. Le vol de véhicule se joue ici, étape par étape.
   Le bot décide de tout (AfterBot src/heist/contacts.js) : le prix de vente n'arrive jamais ici à l'avance.
   ========================================= */

const POLL_MS = 5000
const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const usd = (n) => formatMoney(n * 100)

const WHO = {
  home: {
    role: 'Adresses à cambrioler',
    hello: 'Je sais quelles maisons sont vides ce soir. Envoie l’argent, je t’envoie l’adresse. Vice City ou Vice Beach, c’est moi qui choisis.',
    offers: { home: 'Une adresse' },
    tools: 'Prends de quoi ouvrir la porte : un crochet pour rester discret, ou un pied-de-biche. Un boîtier de piratage coupe l’alarme d’une villa.',
  },
  car: {
    role: 'Véhicules à voler',
    hello: 'J’ai toujours un acheteur qui attend. Je te dis où est la voiture, tu la voles, tu la livres, je paie en liquide.',
    offers: { mid: 'Moyenne gamme', lux: 'Luxe' },
    tools: 'Il te faut un tournevis pour le contact. Pour la portière : un crochet, un boîtier de piratage sur une voiture de luxe, ou de quoi casser la vitre.',
  },
}

// Vue aérienne du lieu, cible entourée ; un clic ouvre la carte
function Spot({ place, title }) {
  return (
    <button type="button" className="pn-contact-spot" onClick={() => openMap({ spot: { x: place.x, y: place.y, name: place.name } })}>
      <img src={`/contacts/${encodeURIComponent(place.key)}.webp`} alt={`Vue aérienne : ${place.name}`} loading="lazy" width="440" height="440" />
      <i aria-hidden="true" />
      <span>
        <small>{title}</small>
        <strong>{place.name}</strong>
        <em>
          <Icon name="pin" size={14} /> {place.area}
        </em>
        <b>
          <Icon name="map" size={15} /> Voir sur la carte
        </b>
      </span>
    </button>
  )
}

function Bubble({ children }) {
  return <p className="pn-contact-bubble">{children}</p>
}

const STEPS = [
  ['door', 'Portière'],
  ['wires', 'Moteur'],
  ['drive', 'Livraison'],
]
function CarJob({ job, at, onOpen, onDeliver }) {
  const stage = !job.doorAt ? 0 : !job.engineAt ? 1 : 2
  const hot = job.tracker && !job.trackerOff
  const wait = job.readyAt - at
  return (
    <>
      <ol className="pn-contact-steps">
        {STEPS.map(([id, name], i) => (
          <li key={id} className={i < stage ? 'is-done' : i === stage ? 'is-now' : ''} aria-current={i === stage ? 'step' : undefined}>
            {i < stage ? <Icon name="check" size={16} /> : <b>{i + 1}</b>} {name}
          </li>
        ))}
      </ol>
      {job.reported && (
        <p className="pn-contact-alert" role="status">
          <Icon name="warning" size={18} /> {job.engineAt && hot ? 'Vol signalé. Le traceur donne ta direction au VDPD.' : 'Le VDPD cherche cette voiture.'}
        </p>
      )}
      {job.buyer && (
        <>
          <Bubble>Bien joué. Livre-la ici, et fais attention à la carrosserie.</Bubble>
          <Spot place={job.buyer} title="Garage de l’acheteur" />
        </>
      )}
      {job.methods.length > 0 && (
        <div className="pn-contact-methods">
          {job.methods.map((m) => (
            <button key={m.id} type="button" disabled={!m.ready} onClick={() => onOpen(m)}>
              <img src={itemIconUrl(m.icon)} alt="" />
              <span>
                <strong>{m.name}</strong>
                <small>
                  {m.need}
                  {m.loud && ' · bruyant, et l’acheteur paiera moins'}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
      {job.buyer && (
        <button type="button" className="pn-button" disabled={wait > 0} onClick={onDeliver}>
          {wait > 0 ? `En route… ${clock(wait)}` : 'Je suis au garage'}
        </button>
      )}
    </>
  )
}

function Contact({ contact, state, at, onAsk, onOpen }) {
  const { kind, job, owned } = contact
  const who = WHO[kind]
  return (
    <section className={`pn-staff-card pn-contact is-${kind}`}>
      <header>
        <img src={itemIconUrl(contact.item)} alt="" width="52" height="52" className={owned ? '' : 'is-missing'} />
        <div>
          <h3>{contact.name}</h3>
          <small>{who.role}</small>
        </div>
        {job && (
          <span className="pn-contact-time" title={job.status === 'open' ? 'L’info n’est plus valable après' : 'Temps pour livrer'}>
            <Icon name="hourglass" size={16} /> {clock(job.expiresAt - at)}
          </span>
        )}
      </header>

      {!job && !owned && <p className="pn-muted">Tu n’as pas le numéro de {contact.name} sur toi. Il s’achète en RP, auprès de quelqu’un du milieu.</p>}
      {!job && owned && (
        <>
          <Bubble>{who.hello}</Bubble>
          {kind === 'home' && state.burgling ? (
            <button type="button" className="pn-button" onClick={() => openAction('heist')}>
              Reprendre le cambriolage
            </button>
          ) : (
            <div className="pn-contact-offers">
              {contact.offers.map((o) => (
                <button key={o.tier} type="button" className="pn-button" disabled={state.cash < o.price} onClick={() => onAsk({ type: 'order', contact, offer: o })}>
                  {who.offers[o.tier]} · {usd(o.price)}
                </button>
              ))}
            </div>
          )}
          <p className="pn-muted">
            Tu as {usd(state.cash)} en liquide sur toi. {who.tools}
          </p>
        </>
      )}

      {job?.car && (
        <div className="pn-contact-car">
          <VehicleImage id={job.car.id} alt={job.car.label} />
          <div>
            <strong>{job.car.label}</strong>
            <small>
              Plaque <b>{job.car.plate}</b>
            </small>
            <small>En jeu, prends ce modèle ou un véhicule qui lui ressemble.</small>
          </div>
        </div>
      )}
      {job?.status === 'open' && (
        <>
          <Bubble>{kind === 'home' ? 'Personne à la maison. Reste devant la porte, fais vite et pas de bruit.' : 'Elle est garée ici. Le propriétaire ne va pas tarder.'}</Bubble>
          <Spot place={job.place} title={kind === 'home' ? (job.place.type === 'villa' ? 'Villa' : 'Maison') : 'Garée ici'} />
          <button type="button" className="pn-button" onClick={() => onAsk({ type: 'begin', contact })}>
            {kind === 'home' ? 'Je suis devant la porte' : 'Je suis à côté du véhicule'}
          </button>
        </>
      )}
      {job?.status === 'running' && <CarJob job={job} at={at} onOpen={onOpen} onDeliver={() => onAsk({ type: 'deliver', contact })} />}
      {job && (
        <button type="button" className="pn-link pn-contact-quit" onClick={() => onAsk({ type: 'quit', contact })}>
          Laisser tomber
        </button>
      )}
    </section>
  )
}

const ASK = {
  begin: {
    home: { title: 'Entrer par effraction', label: 'Commencer', where: (j) => `devant ${j.place.name} (${j.place.area})` },
    car: { title: 'Voler ce véhicule', label: 'Commencer', where: (j) => `à côté du véhicule, ${j.place.name} (${j.place.area})` },
  },
  deliver: { car: { title: 'Livrer le véhicule', label: 'Livrer', where: (j) => `au garage avec le véhicule, ${j.buyer.name} (${j.buyer.area})` } },
}

export default function ContactsPanel({ onToast, onCashChange }) {
  const [state, setState] = useState(null)
  const [error, setError] = useState('')
  const [ask, setAsk] = useState(null) // { type, contact, offer }
  const [sure, setSure] = useState(false)
  const [game, setGame] = useState(null)
  const [, tick] = useState(0)
  const offset = useRef(0)
  const stamp = useRef(0)

  const show = useCallback((next) => {
    if (next.now < stamp.current) return // réponse plus vieille que l'écran
    stamp.current = next.now
    offset.current = next.now - Date.now()
    setState(next)
    setError('')
  }, [])
  useEffect(() => {
    let alive = true
    let timer
    const load = async () => {
      try {
        const next = await contactsState()
        if (alive) show(next)
      } catch (e) {
        if (alive) setError(e.message)
      }
      if (alive) timer = setTimeout(load, POLL_MS)
    }
    load()
    const second = setInterval(() => tick((n) => n + 1), 1000)
    return () => {
      alive = false
      clearTimeout(timer)
      clearInterval(second)
    }
  }, [show])

  const close = () => {
    setAsk(null)
    setSure(false)
  }
  const confirm = async () => {
    const { type, contact, offer } = ask
    const { kind } = contact
    if (ASK[type] && !sure) throw new Error('Confirme d’abord que tu es sur place.')
    if (type === 'order') {
      show(await contactsOrder(kind, offer.tier))
      onCashChange?.()
    } else if (type === 'quit') show(await contactsAbandon(kind))
    else if (type === 'deliver') {
      const out = await carOp('deliver', { onSite: true })
      show(out)
      onCashChange?.()
      onToast(`Livré : ${usd(out.sold.total)} en liquide.${out.sold.hot ? ' Le traceur a fait baisser le prix.' : ''}`)
    } else if (kind === 'car') show(await carOp('begin', { onSite: true }))
    else {
      show(await contactsBurgle())
      close()
      openAction('heist')
      return
    }
    close()
  }
  const open = async (m) => {
    // Un boîtier de piratage part dès qu'il est branché, même si le geste rate
    try {
      const out = await carOp('open', { method: m.id })
      show(out)
      setGame(out.game)
    } catch (e) {
      onToast(e.message)
    }
  }
  const finish = async (body) => {
    const out = await carOp('finish', body)
    show(out)
    return out.result
  }

  if (!state) return error ? <div className="pn-notice"><p>{error}</p></div> : <p className="pn-loading">Recherche du réseau…</p>
  const at = Date.now() + offset.current
  const alarmAt = state.contacts.find((c) => c.kind === 'car').job?.alarmAt
  const text = ask && ASK[ask.type]?.[ask.contact.kind]
  return (
    <div className="pn-contacts">
      {error && <p className="pn-dialog-error">{error}</p>}
      <div className="pn-contacts-grid">
        {state.contacts.map((c) => (
          <Contact key={c.kind} contact={c} state={state} at={at} onAsk={setAsk} onOpen={open} />
        ))}
      </div>

      {ask?.type === 'order' && (
        <ConfirmDialog title={`Envoyer ${usd(ask.offer.price)} à ${ask.contact.name} ?`} icon="cash" confirmLabel="Envoyer l’argent" onClose={close} onConfirm={confirm}>
          <p>L’argent est pris dans ton liquide et n’est jamais rendu. L’info reste valable {state.minutes} minutes : pars tout de suite.</p>
        </ConfirmDialog>
      )}
      {ask?.type === 'quit' && (
        <ConfirmDialog title="Laisser tomber ce coup ?" icon="warning" confirmLabel="Laisser tomber" onClose={close} onConfirm={confirm}>
          <p>{ask.contact.name} garde ton argent.</p>
        </ConfirmDialog>
      )}
      {text && ask.contact.job && (
        <ConfirmDialog title={text.title} icon="target" confirmLabel={sure ? text.label : 'Coche la case'} onClose={close} onConfirm={confirm}>
          <Warning risk="Le faire sans être sur place entraîne une sanction immédiate du staff.">Tu dois être en jeu, sur place, et y rester.</Warning>
          <Sure checked={sure} onChange={setSure}>
            Je suis {text.where(ask.contact.job)}.
          </Sure>
        </ConfirmDialog>
      )}
      {game && (
        <HeistGame
          key={`${game.target}-${game.method}`}
          game={game}
          alarmAt={alarmAt ? alarmAt - offset.current : 0}
          onFinish={finish}
          onAbandon={() => {
            setGame(null)
            carOp('drop').then(show).catch(() => {})
          }}
          onClose={() => setGame(null)}
        />
      )}
    </div>
  )
}
