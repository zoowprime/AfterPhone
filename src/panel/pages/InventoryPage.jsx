import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import Banner from '../nav/Banner'
import { Icon } from '../icons'
import { ConfirmDialog, Dialog, QuantityField } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import {
  dropItem,
  emptyBag,
  equipItem,
  formatCount,
  formatKg,
  giveItem,
  itemIconUrl,
  loadPanelInventory,
  moveBagItem,
  moveItem,
  putInBag,
  recoverDrop,
  renameItem,
  searchPlayers,
  showDocument,
  takeFromBag,
  unequipItem,
  useItem as consumeItem,
} from '../panelApi'
import { openAction } from '../panelNav'
import FloatingViewer from '../viewer/FloatingViewer'
import { NeedsGauges, NeedsNote } from '../session/Session'
import BodySilhouette from './BodySilhouette'
import BagPanel from './BagPanel'
import ConsumeFx from './ConsumeFx'
import StreetSale from './StreetSale'
import DragDock from './DragDock'
import { landingCell, moveTo, toCells, withCells } from './inventoryCells'
import { DragGhost, useItemDrag } from './useItemDrag'
import { reducedMotion, useCellMotion } from '../common/motion'
import './InventoryPage.css'

// Chargée seulement quand on ajoute une photo
const BodyPhotoDialog = lazy(() => import('../cutout/BodyPhotoDialog'))

/* =========================================
   INVENTAIRE : mêmes cases, poids et liquide que /inventaire
   Donner, jeter, utiliser et récupérer : mêmes règles que sur Discord
   (vérifiées par le bot). Les papiers ne se donnent pas et ne se jettent pas.
   ========================================= */

// Nom des papiers dans la phrase « Montrer … à »
const MY_DOCS = {
  carte_identite: 'ta carte d’identité',
  permis: 'ton permis de conduire',
  licence_medecin: 'ta licence d’exercer la médecine',
  autorisation_infirmier: 'ton autorisation d’exercer',
  carte_grise: 'la carte grise de ton véhicule',
}

// Icône du bot ; sans icône (ou image cassée), le nom de l'objet suffit
function ItemIcon({ item }) {
  const [broken, setBroken] = useState(false)
  if (!item.icon || broken) {
    return <span className="pn-item-fallback">{item.name.slice(0, 2).toUpperCase()}</span>
  }
  return <img src={itemIconUrl(item.icon)} alt="" onError={() => setBroken(true)} />
}

// Quantité affichée : dollars pour l'argent, xN pour le reste
const quantityText = (item) => (item.cash ? formatMoney(item.quantity * 100) : `x${formatCount(item.quantity)}`)

// Texte d'une quantité choisie : « 3 × Pain » ou « 150,00 $ »
const amountText = (item, qty) => (item.cash ? formatMoney(qty * 100) : `${formatCount(qty)} × ${item.name}`)

/* ---------- Donner : quantité, joueur, puis confirmation ---------- */
function GiveDialog({ item, onDone, onClose }) {
  const [quantity, setQuantity] = useState(item.stackable ? item.quantity : 1)
  const [target, setTarget] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const qty = Number(quantity) || 1

  if (confirming && target) {
    return (
      <ConfirmDialog
        title="Confirmer le don"
        icon="give"
        confirmLabel="Donner"
        onClose={() => setConfirming(false)}
        onConfirm={async () => onDone(await giveItem(item.id, qty, target.id))}
      >
        <p>
          Tu vas donner <strong>{amountText(item, qty)}</strong> à <strong>{target.rpName}</strong>
          {target.displayName && <span className="pn-muted"> ({target.displayName})</span>}.
        </p>
        <p className="pn-muted">Il le verra tout de suite en grand sur son panel, et recevra un message privé sur Discord.</p>
      </ConfirmDialog>
    )
  }

  return (
    <Dialog
      title={`Donner : ${item.name}`}
      icon="give"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="pn-button" disabled={!target} onClick={() => setConfirming(true)}>
            Continuer
          </button>
        </>
      }
    >
      {item.stackable && item.quantity > 1 && (
        <QuantityField
          label={item.cash ? 'Montant ($)' : 'Quantité'}
          unit={item.cash ? ' $' : ''}
          value={quantity}
          max={item.quantity}
          onChange={setQuantity}
        />
      )}
      <span className="pn-input-label">À qui ?</span>
      <PlayerPicker
        load={searchPlayers}
        selectedId={target?.id}
        onPick={setTarget}
        empty="Aucun autre joueur n’a encore de personnage."
      />
    </Dialog>
  )
}

/* ---------- Montrer ses papiers : joueur puis confirmation ---------- */
function ShowDialog({ item, onDone, onClose }) {
  const [target, setTarget] = useState(null)
  const [confirming, setConfirming] = useState(false)
  if (confirming && target) {
    return (
      <ConfirmDialog
        title="Montrer un document"
        icon="eye"
        confirmLabel="Montrer"
        onClose={() => setConfirming(false)}
        onConfirm={async () => onDone(await showDocument(item.id, target.id))}
      >
        <p>
          Montrer <strong>{MY_DOCS[item.itemId.split(':')[0]] || item.name}</strong> à <strong>{target.rpName}</strong>
          {target.displayName && <span className="pn-muted"> ({target.displayName})</span>} ?
        </p>
        <p className="pn-muted">Le document s’affiche en grand sur son panel (pendant 10 minutes s’il n’est pas connecté).</p>
      </ConfirmDialog>
    )
  }
  return (
    <Dialog
      title={`Montrer : ${item.name}`}
      icon="eye"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="pn-button" disabled={!target} onClick={() => setConfirming(true)}>
            Continuer
          </button>
        </>
      }
    >
      <span className="pn-input-label">À qui ?</span>
      <PlayerPicker load={searchPlayers} selectedId={target?.id} onPick={setTarget} empty="Aucun autre joueur n’a encore de personnage." />
    </Dialog>
  )
}

/* ---------- Jeter : quantité puis confirmation ---------- */
function DropDialog({ item, onDone, onClose }) {
  const [quantity, setQuantity] = useState(item.stackable ? item.quantity : 1)
  return (
    <ConfirmDialog
      title={`Jeter : ${item.name}`}
      icon="trash"
      tone="danger"
      confirmLabel="Jeter"
      onClose={onClose}
      onConfirm={async () => onDone(await dropItem(item.id, Number(quantity) || 1))}
      extra={
        item.stackable &&
        item.quantity > 1 && (
          <QuantityField
            label={item.cash ? 'Montant ($)' : 'Quantité'}
            unit={item.cash ? ' $' : ''}
            value={quantity}
            max={item.quantity}
            onChange={setQuantity}
          />
        )
      }
    >
      <p>
        L’objet tombe par terre. Tu peux le <strong>récupérer pendant 10 minutes</strong>, ensuite il disparaît.
      </p>
    </ConfirmDialog>
  )
}

/* ---------- Renommer : le vrai nom reste affiché dessous ---------- */
const NAME_MAX = 24

function RenameDialog({ item, onDone, onClose }) {
  const [name, setName] = useState(item.label)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async (value) => {
    setBusy(true)
    setError('')
    try {
      const [from, id] = item.worn ? ['worn', item.wearSlot] : [item.inBag ? 'bag' : 'inv', item.id]
      onDone(await renameItem(from, id, value))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  const typed = name.trim()
  return (
    <Dialog
      title={`Renommer : ${item.realName}`}
      icon="tag"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {item.label && (
            <button type="button" className="pn-ghost-button" onClick={() => save('')} disabled={busy}>
              Nom d’origine
            </button>
          )}
          <button type="submit" form="pn-rename" className="pn-button" disabled={busy || typed.length < 2 || typed === item.label}>
            {busy ? 'Un instant…' : 'Renommer'}
          </button>
        </>
      }
    >
      <form
        id="pn-rename"
        onSubmit={(e) => {
          e.preventDefault()
          save(typed)
        }}
      >
        <label className="pn-input-wrap">
          <span className="pn-input-label">Nouveau nom ({NAME_MAX} caractères maximum)</span>
          <input className="pn-input" value={name} maxLength={NAME_MAX} placeholder={item.realName} onChange={(e) => setName(e.target.value)} autoComplete="off" autoFocus />
        </label>
      </form>
      <p className="pn-muted">
        {item.stackable && item.quantity > 1 && 'Toute la pile prend ce nom. '}
        Le nom suit l’objet si tu le donnes ou si on te le prend, et son vrai nom reste visible. Il se perd dans le stockage d’une entreprise.
      </p>
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

// Un bot pas encore à jour n'envoie pas « label » : pas de bouton
function RenameButton({ item, onAction, acting }) {
  if (item.label === undefined) return null
  return (
    <button type="button" className="pn-action" onClick={() => onAction('rename', item)} disabled={acting}>
      <Icon name="tag" size={20} />
      Renommer
    </button>
  )
}

// Objet en grand : l'icône (ou la carte dessinée par le bot pour les papiers)
function ItemViewer({ item, onClose, onAction, acting, canBag }) {
  const visual = item.image ? (
    <img src={item.image} alt={item.name} />
  ) : item.icon ? (
    <img src={itemIconUrl(item.icon)} alt={item.name} />
  ) : (
    <span className="pn-item-fallback pn-item-fallback-lg">{item.name.slice(0, 2).toUpperCase()}</span>
  )
  return (
    <FloatingViewer visual={visual} wide={Boolean(item.image)} title={item.name} subtitle={item.label ? `${item.realName} · ${item.category}` : item.category} onClose={onClose}>
      <ul className="pn-viewer-facts">
        <li>
          <Icon name={item.cash ? 'cash' : 'grid'} size={16} />
          {quantityText(item)}
        </li>
        <li>
          <Icon name="weight" size={16} />
          {formatKg(item.weight)}
          {!item.cash && item.quantity > 1 && item.unitWeight != null && <small> ({formatKg(item.unitWeight)} l’unité)</small>}
        </li>
        {item.hunger > 0 && (
          <li>
            <Icon name="food" size={16} />+{item.hunger} % de faim
          </li>
        )}
        {item.bag && (
          <li>
            <Icon name="bag" size={16} />
            {item.bag.slots} cases et {formatKg(item.bag.maxWeight)} en plus une fois porté (faim et soif plus rapides)
          </li>
        )}
        {item.thirst > 0 && (
          <li>
            <Icon name="drop" size={16} />+{item.thirst} % de soif
          </li>
        )}
      </ul>
      <p className="pn-viewer-desc">{item.description}</p>
      {item.phone && !item.phone.blocked && (
        <p className="pn-viewer-note">
          {item.phone.own ? 'C’est ton téléphone.' : 'Ce n’est pas ton téléphone. Son propriétaire peut le bloquer en prenant un nouvel appareil.'}
        </p>
      )}

      {item.tablet && !item.tablet.blocked && (
        <p className="pn-viewer-note">
          {item.tablet.own ? 'C’est ton AfterPad : il affiche tout ton AfterPhone.' : 'Ce n’est pas ton AfterPad. Son propriétaire peut le verrouiller à distance.'}
        </p>
      )}

      {item.inBag ? (
        <>
          <div className="pn-viewer-actions">
            <button type="button" className="pn-action" onClick={() => onAction('bagTake', item)} disabled={acting}>
              <Icon name="undo" size={20} />
              Sortir du sac
            </button>
            <RenameButton item={item} onAction={onAction} acting={acting} />
          </div>
          <p className="pn-viewer-note">Pour le donner, le jeter ou l’utiliser, sors-le d’abord du sac.</p>
        </>
      ) : item.worn ? (
        <>
          <div className="pn-viewer-actions">
            <button type="button" className="pn-action" onClick={() => onAction('unequip', item)} disabled={acting}>
              <Icon name="undo" size={20} />
              Retirer
            </button>
            <RenameButton item={item} onAction={onAction} acting={acting} />
          </div>
          <p className="pn-viewer-note">Porté : {item.wearSlotName.toLowerCase()}. Retire-le pour le donner ou le jeter.</p>
        </>
      ) : item.document ? (
        <>
          <div className="pn-viewer-actions">
            <button type="button" className="pn-action" onClick={() => onAction('show', item)} disabled={acting}>
              <Icon name="eye" size={20} />
              Montrer à un joueur
            </button>
            <RenameButton item={item} onAction={onAction} acting={acting} />
          </div>
          <p className="pn-viewer-note">Tes papiers ne se donnent pas et ne se jettent pas.</p>
        </>
      ) : (
        <div className="pn-viewer-actions">
          {item.phone && !item.phone.blocked && (
            <button type="button" className="pn-action" onClick={() => onAction('phone', item)} disabled={acting}>
              <Icon name="phone" size={20} />
              {item.phone.own ? 'Ouvrir mon téléphone' : 'Ouvrir ce téléphone'}
            </button>
          )}
          {item.tablet && !item.tablet.blocked && (
            <button type="button" className="pn-action" onClick={() => onAction('pad', item)} disabled={acting}>
              <Icon name="pad" size={20} />
              {item.tablet.own ? 'Ouvrir mon AfterPad' : 'Ouvrir cet AfterPad'}
            </button>
          )}
          {item.vehicle && (
            <button type="button" className="pn-action" onClick={() => openAction('vehicles', { vehicleId: item.vehicle.id })}>
              <Icon name="car" size={20} />
              Voir le coffre
            </button>
          )}
          {item.property && (
            <button type="button" className="pn-action" onClick={() => openAction('properties', { propertyId: item.property.id })}>
              <Icon name="home" size={20} />
              Entrer avec cette clé
            </button>
          )}
          {item.itemId === 'facture' && (
            <button type="button" className="pn-action" onClick={() => window.dispatchEvent(new Event('pn-invoices-open'))}>
              <Icon name="eye" size={20} />
              Lire mes factures
            </button>
          )}
          {item.wearSlot && (
            <button type="button" className="pn-action" onClick={() => onAction('equip', item)} disabled={acting}>
              <Icon name="user" size={20} />
              Équiper ({item.wearSlotName.toLowerCase()})
            </button>
          )}
          {canBag && !item.bag && (
            <button type="button" className="pn-action" onClick={() => onAction('bagPut', item)} disabled={acting}>
              <Icon name="bag" size={20} />
              Ranger dans le sac
            </button>
          )}
          {item.usable && (
            <button type="button" className="pn-action" onClick={() => onAction('use', item)} disabled={acting}>
              <Icon name="use" size={20} />
              {item.opens ? 'Ouvrir' : 'Utiliser'}
            </button>
          )}
          {item.sellable && (
            <button type="button" className="pn-action" onClick={() => onAction('sell', item)} disabled={acting}>
              <Icon name="cash" size={20} />
              Vendre dans la rue
            </button>
          )}
          <button type="button" className="pn-action" onClick={() => onAction('give', item)} disabled={acting}>
            <Icon name="give" size={20} />
            Donner
          </button>
          <RenameButton item={item} onAction={onAction} acting={acting} />
          <button type="button" className="pn-action is-danger" onClick={() => onAction('drop', item)} disabled={acting}>
            <Icon name="trash" size={20} />
            Jeter
          </button>
        </div>
      )}
    </FloatingViewer>
  )
}

/* ---------- Sac : quantité à ranger ou à sortir ---------- */
function BagMoveDialog({ item, put, onDone, onClose }) {
  const [quantity, setQuantity] = useState(item.quantity)
  const qty = Number(quantity) || 1
  return (
    <ConfirmDialog
      title={put ? `Ranger : ${item.name}` : `Sortir : ${item.name}`}
      icon="bag"
      confirmLabel={put ? 'Ranger' : 'Sortir'}
      onClose={onClose}
      onConfirm={async () => onDone(put ? await putInBag(item.id, qty) : await takeFromBag(item.id, qty))}
      extra={
        <QuantityField
          label={item.cash ? 'Montant ($)' : 'Quantité'}
          unit={item.cash ? ' $' : ''}
          value={quantity}
          max={item.quantity}
          onChange={setQuantity}
        />
      }
    >
      <p>{put ? 'Combien en mettre dans ton sac ?' : 'Combien en remettre dans ton inventaire ?'}</p>
    </ConfirmDialog>
  )
}

/* ---------- Emplacement vide : choisir quoi porter ---------- */
function WearDialog({ slot, items, onPick, onClose }) {
  const choices = items.filter((i) => i.wearSlot === slot.id)
  return (
    <Dialog title={`Porter : ${slot.name.toLowerCase()}`} icon="user" onClose={onClose}>
      {choices.length === 0 ? (
        <p className="pn-muted">Tu n’as rien dans ton inventaire qui se porte à cet endroit.</p>
      ) : (
        <ul className="pn-wear-list">
          {choices.map((item) => (
            <li key={item.id}>
              <button type="button" className="pn-action" onClick={() => onPick(item)}>
                <span className="pn-wear-icon">
                  <ItemIcon item={item} />
                </span>
                {item.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}

// « dans 7 min » avant que l'objet jeté disparaisse
function minutesLeft(expiresAt, now) {
  const min = Math.max(0, Math.ceil((expiresAt - now) / 60000))
  return min <= 1 ? 'moins d’une minute' : `${min} min`
}

function InventoryPage({ session, arrival = 0, onNeeds, onChange, onOpenPhone, onOpenPad }) {
  const [selected, setSelected] = useState(null)
  const closeViewer = useCallback(() => setSelected(null), [])
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)

  // Faim / soif à jour dans tout le panel (accueil compris)
  const onNeedsRef = useRef(onNeeds)
  useEffect(() => {
    onNeedsRef.current = onNeeds
  })
  const load = useCallback(() => {
    loadPanelInventory()
      .then((next) => {
        setData(withCells(next))
        setError('')
        if (next.needs) onNeedsRef.current?.(next.needs)
      })
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false))
  }, [])
  useEffect(load, [load])
  const refresh = () => {
    setBusy(true)
    load()
  }

  /* ---------- Actions : donner, jeter, utiliser, récupérer ---------- */
  const [dialog, setDialog] = useState(null) // { kind: 'give' | 'drop' | 'show', item }
  const [acting, setActing] = useState(false)
  const [toast, setToast] = useState(null) // { text, error? }
  const toastTimer = useRef(null)
  const showToast = (text, isError = false) => {
    clearTimeout(toastTimer.current)
    setToast({ text, error: isError })
    toastTimer.current = setTimeout(() => setToast(null), 5000)
  }
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  // Réponse du bot : message + inventaire à jour (quiet : le geste suffit, pas de message)
  const applyResult = (result, { quiet = false } = {}) => {
    setDialog(null)
    setSelected(null)
    if (result.inventory) setData(withCells(result.inventory))
    if (result.inventory?.needs) onNeeds?.(result.inventory.needs)
    onChange?.() // téléphone donné, jeté ou récupéré : l'onglet Téléphone suit
    if (!quiet) showToast(result.message)
  }

  // Les appels partent l'un après l'autre : on peut ranger vite sans mélanger les réponses
  const queue = useRef({ tail: Promise.resolve(), pending: 0 })
  const enqueue = (call) => {
    const q = queue.current
    q.pending += 1
    const reply = q.tail.then(call).finally(() => {
      q.pending -= 1
    })
    q.tail = reply.catch(() => {})
    return reply
  }

  // Un joueur vient de me donner un objet : il apparaît dans sa case, sans fermer ce qui est ouvert
  const seenArrival = useRef(arrival)
  useEffect(() => {
    if (arrival <= seenArrival.current) return
    seenArrival.current = arrival
    enqueue(loadPanelInventory)
      .then((next) => {
        if (queue.current.pending === 0) setData(withCells(next))
      })
      .catch(() => {})
  }, [arrival])

  // Manger, boire, ouvrir une caisse : l'animation part quand le bot a accepté
  const [consumed, setConsumed] = useState(null) // { key, item, from, to } (from, to : jauges avant et après)
  const endConsumed = useCallback(() => setConsumed(null), [])
  const consume = async (item) => {
    const from = session?.needs
    const result = await consumeItem(item.id)
    // Un kit de réparation ou un bandage ne se croque pas
    const eaten = item.opens || item.hunger > 0 || item.thirst > 0
    if (eaten && !reducedMotion()) setConsumed({ key: Date.now(), item, from, to: result.inventory?.needs })
    return result
  }

  const onAction = async (kind, item) => {
    if (kind === 'phone') {
      setSelected(null)
      onOpenPhone(item.phone)
      return
    }
    if (kind === 'pad') {
      setSelected(null)
      onOpenPad(item.tablet)
      return
    }
    const many = item.stackable && item.quantity > 1
    if ((kind === 'bagPut' || kind === 'bagTake') && many) {
      setSelected(null)
      setDialog({ kind, item })
      return
    }
    if (!['use', 'equip', 'unequip', 'bagPut', 'bagTake'].includes(kind)) {
      setSelected(null)
      setDialog({ kind, item })
      return
    }
    setActing(true)
    try {
      if (kind === 'equip') applyResult(await enqueue(() => equipItem(item.id)))
      else if (kind === 'unequip') applyResult(await enqueue(() => unequipItem(item.wearSlot)))
      else if (kind === 'bagPut') applyResult(await enqueue(() => putInBag(item.id, 1)))
      else if (kind === 'bagTake') applyResult(await enqueue(() => takeFromBag(item.id, 1)))
      else applyResult(await enqueue(() => consume(item)))
    } catch (e) {
      showToast(e.message, true)
    } finally {
      setActing(false)
    }
  }

  // Clic sur un emplacement de la silhouette : l'objet porté en grand, ou les objets à porter là
  const pickBodySlot = (slot) => {
    if (slot.item) {
      setSelected({ ...slot.item, id: `worn-${slot.id}`, worn: true, wearSlot: slot.id, wearSlotName: slot.name, quantity: 1, weight: slot.item.unitWeight })
    } else {
      setDialog({ kind: 'wear', slot })
    }
  }

  // Sac : tout déposer dans le stockage de son entreprise
  const emptyToStorage = async () => {
    setActing(true)
    try {
      applyResult(await enqueue(emptyBag))
    } catch (e) {
      showToast(e.message, true)
    } finally {
      setActing(false)
    }
  }

  /* ---------- Glisser-déposer : cases ↔ personnage ↔ sac ↔ barre du bas ---------- */
  const stageRef = useRef(null)
  const landQuietly = useCellMotion(stageRef)

  // Changer de case : visible tout de suite, enregistré derrière
  const moveCell = (box, item, to) => {
    setData((d) =>
      box === 'bag' ? { ...d, bag: { ...d.bag, items: moveTo(d.bag.items, item.id, to) } } : { ...d, items: moveTo(d.items, item.id, to) },
    )
    enqueue(() => (box === 'bag' ? moveBagItem : moveItem)(item.id, to))
      .then((result) => {
        // D'autres déplacements attendent : seule la dernière réponse compte
        if (queue.current.pending === 0) setData(withCells(result.inventory))
      })
      .catch((e) => {
        showToast(e.message, true)
        load()
      })
    return { land: `${box}:${to}` }
  }

  // Action vérifiée par le bot : l'objet attend sur place, puis se pose (ou revient si c'est refusé)
  const transfer = async (call, options) => {
    setActing(true)
    try {
      const result = await enqueue(call)
      landQuietly()
      applyResult(result, options)
      return true
    } catch (e) {
      showToast(e.message, true)
      return false
    } finally {
      setActing(false)
    }
  }

  const accepts = ({ from, item, slot }, zone) => {
    const [box, place] = zone.split(':')
    if (box === 'inv') return true
    if (box === 'body') return from === 'body' ? slot.id === place : from === 'inv' && item.wearSlot === place
    if (box === 'bag') return from === 'bag' || (from === 'inv' && !item.document && !item.bag)
    return from === 'inv' // barre du bas
  }
  // Lâché n'importe où sur le personnage : l'objet va à l'emplacement où il se porte
  const zoneOfArea = ({ from, item }, area) => (area === 'body' && from === 'inv' && item.wearSlot ? `body:${item.wearSlot}` : null)

  // Pourquoi l'objet ne va pas là
  const refusal = ({ from, item }, box) => {
    if (from === 'bag') return 'Sors-le d’abord du sac, vers tes cases.'
    if (from === 'body') return 'Remets-le d’abord dans tes cases.'
    if (box === 'body') return item.wearSlot ? `${item.name} va dans la case « ${item.wearSlotName} ».` : `${item.name} ne se porte pas.`
    return item.document ? 'Tes papiers restent dans ton inventaire.' : 'Un sac ne se range pas dans un sac.'
  }

  const onDrop = (payload, zone) => {
    const { from, item, slot } = payload
    const [box, place] = zone.split(':')
    if (!accepts(payload, zone)) {
      showToast(refusal(payload, box), true)
      return null
    }
    const to = place === undefined ? undefined : Number(place)

    if (box === 'act') {
      if (place === 'use') return { land: zone, vanish: true, done: transfer(() => consume(item)) }
      setDialog({ kind: place, item })
      return { land: zone, vanish: true }
    }
    if (box === 'body') {
      return from === 'body' ? null : { land: zone, done: transfer(() => equipItem(item.id)) }
    }
    if (box === from) return to === item.cell || to === undefined ? null : moveCell(box, item, to)
    if (box === 'bag') {
      const land = to === undefined ? 'bag' : `bag:${landingCell(data.bag.items, item, to)}`
      return { land, vanish: to === undefined, done: transfer(() => putInBag(item.id, item.quantity, to), { quiet: true }) }
    }
    const land = `inv:${landingCell(data.items, item, to)}`
    const call = from === 'body' ? () => unequipItem(slot.id, to) : () => takeFromBag(item.id, item.quantity, to)
    return { land, done: transfer(call, { quiet: true }) }
  }
  const { drag, dragProps, dropProps, ghostRef } = useItemDrag({ accepts, zoneOfArea, onDrop, disabled: acting })

  const recover = async (drop) => {
    setActing(true)
    try {
      applyResult(await enqueue(() => recoverDrop(drop.id)))
    } catch (e) {
      showToast(e.message, true)
      load()
    } finally {
      setActing(false)
    }
  }

  // Compte à rebours des objets jetés (rafraîchi toutes les 20 s)
  const [now, setNow] = useState(() => Date.now())
  const drops = (data?.drops || []).filter((d) => d.expiresAt > Math.max(now, Date.now()))
  useEffect(() => {
    if (!data?.drops?.length) return undefined
    const timer = setInterval(() => setNow(Date.now()), 20000)
    return () => clearInterval(timer)
  }, [data])

  const ratio = data ? Math.min(1, data.weight / data.maxWeight) : 0
  const level = ratio >= 0.9 ? 'is-full' : ratio >= 0.7 ? 'is-high' : ''

  return (
    <section className="pn-page">
      <Banner id="inventory">
        <button type="button" className="pn-icon-button" onClick={refresh} disabled={busy} title="Actualiser">
          <Icon name="refresh" size={20} className={busy ? 'pn-spin' : ''} />
        </button>
      </Banner>

      {error && (
        <div className="pn-notice">
          <p>{error}</p>
        </div>
      )}
      {!data && !error && <p className="pn-loading">Chargement…</p>}

      {data && (
        <>
          <NeedsNote session={session} />
          <div className="pn-inv-stats">
            <div className="pn-stat pn-stat-weight">
              <span className="pn-stat-label">
                <Icon name="weight" size={16} />
                Poids
              </span>
              <strong>
                {formatKg(data.weight)} <small>/ {formatKg(data.maxWeight)}</small>
              </strong>
              <span
                className={`pn-weight-bar ${level}`}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={data.maxWeight}
                aria-valuenow={data.weight}
                aria-label="Poids porté"
              >
                <span style={{ width: `${ratio * 100}%` }} />
              </span>
            </div>
            <div className="pn-stat">
              <span className="pn-stat-label">
                <Icon name="cash" size={16} />
                Liquide
              </span>
              <strong>{formatMoney(data.cash * 100)}</strong>
            </div>
            <div className="pn-stat pn-stat-needs">
              <NeedsGauges session={session} />
            </div>
          </div>

          {/* Inventaire (15 cases) | personnage et ce qu'il porte | sac de sport */}
          <div className="pn-inv-stage" ref={stageRef}>
            <section className="pn-inv-pockets" aria-label="Inventaire" data-drop-area="inv">
              <ul className="pn-inv-grid">
                {toCells(data.items, data.maxSlots).map((item, i) =>
                  item ? (
                    <li key={item.id} data-flip={`inv:${item.id}`} {...dropProps(`inv:${i}`)}>
                      <button
                        type="button"
                        className={`pn-item ${item.document ? 'is-document' : ''}`}
                        {...dragProps({ from: 'inv', item })}
                        onClick={() => setSelected(item)}
                        aria-label={`Voir ${item.name} en grand`}
                        title={item.name}
                      >
                        <span className="pn-item-icon">
                          <ItemIcon item={item} />
                        </span>
                        <span className="pn-item-name">{item.name}</span>
                        <span className="pn-item-meta">
                          {quantityText(item)}
                          {item.weight > 0 && <> · {formatKg(item.weight)}</>}
                        </span>
                      </button>
                    </li>
                  ) : (
                    <li key={`empty-${i}`} {...dropProps(`inv:${i}`)}>
                      <span className="pn-item is-empty" />
                    </li>
                  ),
                )}
              </ul>
            </section>

            {data.body && <BodySilhouette body={data.body} onPick={pickBodySlot} onPhoto={() => setDialog({ kind: 'photo' })} dragProps={dragProps} dropProps={dropProps} />}

            <BagPanel
              bag={data.bag}
              rate={data.needs?.rate || 1}
              acting={acting}
              onEmpty={emptyToStorage}
              onPick={(item) => setSelected({ ...item, inBag: true })}
              hovered={drag?.phase === 'drag' && drag.over === 'bag' && accepts(drag.payload, 'bag')}
              dragProps={dragProps}
              dropProps={dropProps}
            />
          </div>

          {drops.length > 0 && (
            <section className="pn-drops" aria-label="Objets jetés">
              <h2>
                <Icon name="hourglass" size={20} />
                Jetés récemment
              </h2>
              <ul>
                {drops.map((d) => (
                  <li key={d.id} className="pn-drop">
                    <span className="pn-item-icon pn-drop-icon">
                      <ItemIcon item={d} />
                    </span>
                    <span className="pn-drop-text">
                      <strong>{amountText(d, d.quantity)}</strong>
                      <small>Disparaît dans {minutesLeft(d.expiresAt, Math.max(now, Date.now()))}</small>
                    </span>
                    <button type="button" className="pn-action" onClick={() => recover(d)} disabled={acting}>
                      <Icon name="undo" size={18} />
                      Récupérer
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="pn-footnote">
            Touche un objet pour le voir en grand ou le renommer. Glisse-le (au doigt, garde l’appui un instant) vers une autre case, vers le
            personnage pour l’équiper, vers le sac pour le ranger, ou vers le bas de l’écran pour l’utiliser, le donner ou le jeter.
          </p>
        </>
      )}

      {selected && <ItemViewer item={selected} onClose={closeViewer} onAction={onAction} acting={acting} canBag={Boolean(data?.bag)} />}
      {(dialog?.kind === 'bagPut' || dialog?.kind === 'bagTake') && (
        <BagMoveDialog item={dialog.item} put={dialog.kind === 'bagPut'} onDone={applyResult} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'give' && <GiveDialog item={dialog.item} onDone={applyResult} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'rename' && <RenameDialog item={dialog.item} onDone={applyResult} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'show' && <ShowDialog item={dialog.item} onDone={applyResult} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'wear' && (
        <WearDialog
          slot={dialog.slot}
          items={data?.items || []}
          onPick={(item) => {
            setDialog(null)
            onAction('equip', item)
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'photo' && (
        <Suspense fallback={null}>
          <BodyPhotoDialog
            current={data.body.photo}
            onSaved={(photo) => {
              setData((old) => ({ ...old, body: { ...old.body, photo } }))
              setDialog(null)
            }}
            onClose={() => setDialog(null)}
          />
        </Suspense>
      )}
      {dialog?.kind === 'sell' && (
        <StreetSale item={dialog.item} onSold={(out) => setData(withCells(out.inventory))} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'drop' && <DropDialog item={dialog.item} onDone={applyResult} onClose={() => setDialog(null)} />}

      {drag?.phase === 'drag' && drag.payload.from === 'inv' && <DragDock item={drag.payload.item} dropProps={dropProps} />}
      <DragGhost drag={drag} ghostRef={ghostRef} accepted={Boolean(drag?.over) && accepts(drag.payload, drag.over)} />

      {consumed && <ConsumeFx {...consumed} onEnd={endConsumed} />}

      {toast && (
        <div className={`pn-toast ${toast.error ? 'is-error' : ''}`} role="status">
          <Icon name={toast.error ? 'warning' : 'check'} size={18} />
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fermer le message">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </section>
  )
}

export default InventoryPage
