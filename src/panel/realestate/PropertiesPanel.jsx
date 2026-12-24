import { useCallback, useEffect, useRef, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog, Dialog, QuantityField } from '../common/Dialog'
import StorageBoard, { Cells, MoveDialog } from '../common/StorageBoard'
import { Icon } from '../icons'
import { cancelPropertyAsk, estateAsk, formatKg, loadProperties, loadProperty, movePropertyItem, propertyAct, takeLeftItem } from '../panelApi'
import '../vehicles/VehiclesPanel.css'
import PropertyImage from './PropertyImage'
import { friday } from './parts'
import './Realestate.css'

/* =========================================
   MES PROPRIÉTÉS (onglet Actions)
   Mes biens, mes locations, ceux dont j'ai une clé. Dans un bien : son stockage, son bail,
   et (occupant) demander des clés ou une serrure à une agence.
   Mes demandes en cours, et mes affaires laissées dans un bien que j'ai quitté.
   Règles : AfterBot src/realestate/. params.propertyId : entrer dans ce bien.
   ========================================= */

const usd = (n) => `${n.toLocaleString('fr-FR')} $`
const ROLE = { owner: 'Propriétaire', tenant: 'Locataire', key: 'Tu as une clé' }
const STATUS = { asked: 'Envoyée', billed: 'À payer', paid: 'Payée', refused: 'Refusée', cancelled: 'Annulée' }

export default function PropertiesPanel({ params, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState(params?.propertyId || null)
  const [taking, setTaking] = useState(null)
  const [busy, setBusy] = useState(false)
  const working = useRef(false)

  const load = useCallback(() => {
    if (working.current) return
    loadProperties()
      .then((d) => {
        if (working.current) return
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 10000)
    return () => clearInterval(t)
  }, [load])

  // Action serveur { message, home } ; true si elle est acceptée
  const act = async (call) => {
    if (working.current) return false
    working.current = true
    setBusy(true)
    try {
      const out = await call()
      if (out.home) setData(out.home)
      onToast(out.message)
      return true
    } catch (e) {
      onToast(e.message)
      return false
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const open = data.properties.find((p) => p.id === openId)
  if (openId) {
    return (
      <>
        <button type="button" className="pn-mini pn-job-back" onClick={() => setOpenId(null)}>
          <span className="pn-job-back-arrow"><Icon name="chevron" size={16} /></span> Toutes mes propriétés
        </button>
        {open ? <Home key={openId} p={open} data={data} act={act} reload={load} onToast={onToast} />
          : <div className="pn-notice"><p>Tu ne peux plus entrer ici : la serrure a changé, ou ce bien n’est plus occupé.</p></div>}
      </>
    )
  }

  const live = data.deals.filter((d) => d.status === 'asked' || d.status === 'billed')
  const recent = data.deals.filter((d) => d.status === 'refused').slice(0, 2)
  return (
    <>
      {!data.properties.length && (
        <div className="pn-staff-card pn-vehicles-none">
          <Icon name="home" size={34} />
          <p>Tu n’as pas encore de logement. Va voir une agence immobilière ouverte dans l’onglet Métiers, ou l’app Vitrine de ton téléphone.</p>
        </div>
      )}
      <div className="pn-vehicles">
        {data.properties.map((p) => (
          <button key={p.id} type="button" className="pn-vehicle" onClick={() => setOpenId(p.id)}>
            <PropertyImage p={p} />
            <span className="pn-vehicle-text">
              <span>
                <strong>{p.name}</strong>
                <small>{p.role === 'key' ? `Chez ${p.occupant}, ${p.area}` : `${p.typeName}, ${p.area}`}</small>
              </span>
              <span className="pn-badge is-dim">{p.used}/{p.maxSlots}</span>
            </span>
            <span className={`pn-vehicle-lock ${p.lease?.late ? 'is-late' : ''}`}>
              <Icon name={p.role === 'key' ? 'key' : 'home'} size={14} /> {p.lease?.late ? 'Loyer en retard' : ROLE[p.role]}
            </span>
          </button>
        ))}
      </div>

      {(live.length > 0 || recent.length > 0) && (
        <section className="pn-staff-card re-block">
          <header>
            <h3><Icon name="hourglass" size={20} /> Mes demandes</h3>
          </header>
          <ul className="re-asks">
            {[...live, ...recent].map((d) => (
              <li key={d.id}>
                <span>
                  <strong>{d.kind === 'keys' ? `${d.quantity} double${d.quantity > 1 ? 's' : ''} de clé` : d.kindName}, {d.property.name}</strong>
                  <small>
                    {d.company}, {d.kind === 'rent' && d.status === 'asked' ? `${usd(d.price)} par semaine` : usd(d.amount)}
                    {d.answer ? `. ${d.answer}` : ''}
                  </small>
                </span>
                <span className={`pn-badge ${d.status === 'billed' ? 'is-gold' : 'is-dim'}`}>{STATUS[d.status]}</span>
                {d.status === 'asked' && <button type="button" className="pn-mini" disabled={busy} onClick={() => act(() => cancelPropertyAsk(d.id))}>Annuler</button>}
                {d.status === 'billed' && <button type="button" className="pn-mini" onClick={() => window.dispatchEvent(new Event('pn-invoices-open'))}>Voir la facture</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.left.length > 0 && (
        <section className="pn-staff-card re-block">
          <header>
            <h3><Icon name="bag" size={20} /> Affaires laissées</h3>
          </header>
          <p className="pn-muted">Ce que tu gardais dans un bien que tu n’occupes plus. À reprendre avant le {friday(Math.min(...data.left.map((r) => r.until)))}.</p>
          <Cells slots={data.left} from="left" disabled={busy} onPick={(_, item) => (item.stackable && item.quantity > 1 ? setTaking(item) : act(() => takeLeftItem(item.id, 1)))} />
        </section>
      )}
      {taking && <MoveDialog item={taking} label="Prendre" onClose={() => setTaking(null)} onMove={(n) => act(() => takeLeftItem(taking.id, n))} />}
    </>
  )
}

/* ---------- Dans un bien ---------- */
function Home({ p, data, act, reload, onToast }) {
  const [inside, setInside] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState(null) // keys | rent | leave | give-up
  const working = useRef(false)

  useEffect(() => {
    loadProperty(p.id)
      .then(setInside)
      .catch((e) => setError(e.message))
  }, [p.id])
  const move = async (from, to, item, quantity) => {
    if (working.current) return false
    working.current = true
    setBusy(true)
    try {
      setInside(await movePropertyItem(p.id, { from, to, slotId: item.id, quantity }))
      return true
    } catch (e) {
      onToast(e.message)
      return false
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  const l = p.lease
  const mine = p.role !== 'key'
  // Une location dépend de l'agence du bail ; un propriétaire choisit la sienne
  const agencies = data.agencies.filter((a) => p.role === 'owner' || a.id === l?.companyId)
  const waiting = (kind) => data.deals.some((d) => d.property.id === p.id && d.kind === kind && (d.status === 'asked' || d.status === 'billed'))
  const close = () => setDialog(null)
  return (
    <>
      <section className="pn-staff-card pn-trunk-head">
        <PropertyImage p={p} alt={p.name} eager />
        <div>
          <h3>{p.name}</h3>
          <p className="pn-muted">
            {p.typeName} à {p.area}, {p.maxSlots} cases et {formatKg(p.maxWeight)} de stockage{p.places > 0 ? `, ${p.places} place${p.places > 1 ? 's' : ''} de garage` : ''}.{' '}
            {mine ? `${p.role === 'owner' ? 'Il est à toi.' : `Loué à ${l.company}.`} ${p.keys === 0 ? 'Aucune clé' : p.keys === 1 ? 'Une clé' : `${p.keys} clés`} sur toi.` : `Chez ${p.occupant}. Tu as une clé.`}
          </p>
          {l && (
            <p className={`re-lease ${l.late ? 'is-late' : 'pn-muted'}`}>
              {l.late ? `Loyer impayé. Paie ${usd(l.rent)} avant le ${friday(l.graceEnd)}, sinon le bail s’arrête.`
                : l.ending ? `Le bail s’arrête le ${friday(l.paidUntil)}. Reprends tes affaires avant.`
                  : `Loyer : ${usd(l.rent)} par semaine. Prochain prélèvement sur Buckme le ${friday(l.paidUntil)}.`}
            </p>
          )}
          {mine && (
            <div className="re-actions">
              {l?.late && <button type="button" className="pn-button" onClick={() => setDialog('rent')}><Icon name="cash" size={18} /> Payer le loyer</button>}
              <button type="button" className={l?.late ? 'pn-mini' : 'pn-button'} onClick={() => setDialog('keys')}><Icon name="key" size={18} /> Clés et serrure</button>
              {l && !l.late && (!l.ending || l.canStay) && (
                <button type="button" className="pn-mini" onClick={() => (l.ending ? act(() => propertyAct(p.id, 'leave', { on: false })) : setDialog('leave'))}>
                  {l.ending ? 'Finalement, je reste' : 'Donner mon congé'}
                </button>
              )}
              {p.role === 'owner' && <button type="button" className="pn-mini is-danger" onClick={() => setDialog('give-up')}>Rendre au gouvernement</button>}
            </div>
          )}
        </div>
      </section>

      {error && <div className="pn-notice"><p>{error}</p></div>}
      {!inside && !error && <p className="pn-loading">Ouverture…</p>}
      {inside && <StorageBoard box={{ ...inside.storage, id: 'home', title: 'Stockage', icon: 'home' }} me={inside.me} company={inside.company} busy={busy} onMove={move} />}

      {dialog === 'keys' && (
        <KeysDialog p={p} agencies={agencies} maxKeys={data.maxKeys} waiting={waiting} onClose={close}
          onAsk={async (agency, body) => {
            const sent = await act(() => estateAsk(agency.id, { ...body, propertyId: p.id }))
            if (!sent) return
            close()
            reload()
          }} />
      )}
      {dialog === 'rent' && <RentDialog lease={l} options={data.options} onClose={close} onPay={(method) => act(() => propertyAct(p.id, 'rent', { method }))} />}
      {dialog === 'leave' && (
        <ConfirmDialog title="Donner ton congé ?" icon="home" confirmLabel="Donner mon congé" onClose={close}
          onConfirm={async () => {
            close()
            await act(() => propertyAct(p.id, 'leave', { on: true }))
          }}>
          <p>Tu gardes {p.name} jusqu’au {friday(l.paidUntil)}. Tu peux changer d’avis avant.</p>
        </ConfirmDialog>
      )}
      {dialog === 'give-up' && (
        <ConfirmDialog title="Rendre ce bien au gouvernement ?" tone="danger" confirmLabel="Rendre le bien" onClose={close}
          onConfirm={async () => {
            close()
            await act(() => propertyAct(p.id, 'give-up'))
          }}>
          <p>Tu ne seras pas remboursé, et tu ne pourras pas revenir en arrière. Tes clés ne marcheront plus. Tes affaires t’attendront quelques jours dans « Affaires laissées ».</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function KeysDialog({ p, agencies, maxKeys, waiting, onAsk, onClose }) {
  const [kind, setKind] = useState('keys')
  const [quantity, setQuantity] = useState(1)
  const opened = agencies.filter((a) => a.open)
  const [agencyId, setAgencyId] = useState(opened[0]?.id || null)
  const agency = opened.find((a) => a.id === agencyId)
  const n = kind === 'keys' ? Number(quantity) || 1 : 1
  const already = waiting(kind)
  return (
    <Dialog title="Clés et serrure" icon="key" onClose={onClose}
      footer={(
        <button type="button" className="pn-button" disabled={!agency || already} onClick={() => onAsk(agency, { kind, quantity: n, price: agency.prices[kind] })}>
          {already ? 'Demande déjà envoyée' : agency ? `Demander, ${usd(agency.prices[kind] * n)}` : 'Demander'}
        </button>
      )}>
      <div className="re-choice">
        {[['keys', 'Doubles de clé'], ['lock', 'Changer la serrure']].map(([id, label]) => (
          <button key={id} type="button" className={`pn-mini ${kind === id ? 'is-on' : ''}`} aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>
        ))}
      </div>
      <p className="pn-muted">
        {kind === 'keys'
          ? `Fais autant de doubles que tu veux, puis donne-les depuis ton inventaire. Celui qui a une clé de ${p.name} peut entrer et se servir.`
          : 'Toutes les clés actuelles ne marcheront plus, même volées ou données. Tu en reçois deux neuves.'}
      </p>
      {kind === 'keys' && <QuantityField label="Combien ?" value={quantity} max={maxKeys} onChange={setQuantity} />}
      {opened.length > 1 && (
        <label className="re-field">
          <span>Agence</span>
          <select className="pn-input" value={agencyId || ''} onChange={(e) => setAgencyId(Number(e.target.value))}>
            {opened.map((a) => <option key={a.id} value={a.id}>{a.name}, {usd(a.prices[kind])}</option>)}
          </select>
        </label>
      )}
      {opened.length === 1 && <p className="pn-muted">{agency?.name} prépare ta facture. Tu paies ensuite.</p>}
      {!opened.length && <p className="pn-dialog-error">{agencies.length ? `${agencies.map((a) => a.name).join(', ')} : fermé pour le moment.` : 'Aucune agence ne peut le faire en ce moment.'}</p>}
    </Dialog>
  )
}

function RentDialog({ lease, options, onPay, onClose }) {
  const enough = (cents) => cents >= lease.rent * 100
  const ways = [{ key: 'cash', label: 'Liquide sur moi', balance: options.cash }, ...options.accounts.filter((a) => !a.frozen)]
  return (
    <Dialog title={`Payer ${usd(lease.rent)}`} icon="cash" onClose={onClose}>
      <ul className="re-asks">
        {ways.map((w) => (
          <li key={w.key}>
            <span>
              <strong>{w.label}</strong>
              <small>{formatMoney(w.balance)}</small>
            </span>
            <button type="button" className="pn-button" disabled={!enough(w.balance)}
              onClick={() => {
                onClose()
                onPay(w.key)
              }}>
              Payer
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
