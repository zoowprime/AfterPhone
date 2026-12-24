import { useState } from 'react'
import { clientOrder } from '../panelApi'
import { Empty, Group, PlateField, Sheet, count, day, usd } from './ui'

/* =========================================
   COMMANDES DES CLIENTS (app Vitrine du téléphone), sur toutes les tablettes
   Préparer : le stock est réservé et la facture remise, au prix que le client a vu.
   Refuser  : avec une réponse. Règles côté serveur (AfterBot src/vitrine/).
   reload : relit les données de la tablette après l'action.
   ========================================= */

const STATUS = { pending: 'En attente', billed: 'À payer', paid: 'Payée', refused: 'Refusée', cancelled: 'Annulée' }
export const waitingClients = (data) => (data.clientOrders || []).filter((o) => o.status === 'pending').length

export default function ClientOrders({ orders = [], companyId, stockOf, run, reload, colorMax }) {
  const [refusing, setRefusing] = useState(null)
  const [plating, setPlating] = useState(null)
  const act = (id, op, body) => run(async () => ({ ...(await clientOrder(companyId, id, op, body)), view: await reload() }))
  const todo = orders.filter((o) => o.status === 'pending')
  const past = orders.filter((o) => o.status !== 'pending')
  return (
    <>
      {!orders.length && <Empty title="Aucune commande de client">Les joueurs voient ton catalogue dans l’app Vitrine de leur téléphone, et commandent quand tu es ouvert.</Empty>}
      {todo.length > 0 && (
        <Group title="À préparer" note="Le client paie sa facture, puis reçoit sa commande.">
          {todo.map((o) => {
            const ready = o.lines.every((l) => stockOf(l.itemId) >= l.quantity)
            return (
              <ClientOrder key={o.id} order={o} stockOf={stockOf}>
                <span className="dt-buttons">
                  <button type="button" className="dt-button is-soft" onClick={() => setRefusing(o)}>Refuser</button>
                  <button type="button" className="dt-button" disabled={!ready} onClick={() => (o.kind === 'vehicle' ? setPlating(o) : act(o.id, 'prepare'))}>
                    {ready ? 'Préparer' : o.kind === 'vehicle' ? 'Pas sur le parc' : 'Stock insuffisant'}
                  </button>
                </span>
              </ClientOrder>
            )
          })}
        </Group>
      )}
      {past.length > 0 && (
        <Group title="Historique">
          {past.map((o) => <ClientOrder key={o.id} order={o} />)}
        </Group>
      )}
      {refusing && (
        <RefuseSheet text={`${refusing.customer} n’a rien payé.`} max={200} onClose={() => setRefusing(null)} onRefuse={(answer) => act(refusing.id, 'refuse', { answer })} />
      )}
      {plating && <PlateSheet order={plating} colorMax={colorMax} onClose={() => setPlating(null)} onSend={(body) => act(plating.id, 'prepare', body)} />}
    </>
  )
}

function ClientOrder({ order: o, stockOf, children }) {
  return (
    <article className="dt-order">
      <header>
        <span>
          <strong>{o.customer}</strong>
          <small>N° {o.id}, {day(o.createdAt)}</small>
        </span>
        <span className={`dt-state is-${o.status}`}>{STATUS[o.status]}</span>
      </header>
      <ul className="dt-lines">
        {o.lines.map((l) => {
          const have = stockOf ? stockOf(l.itemId) : l.quantity
          return (
            <li key={l.itemId} className={have < l.quantity ? 'is-short' : ''}>
              {count(l.quantity)} × {l.name}{have < l.quantity && o.kind !== 'vehicle' ? `, tu en as ${count(have)}` : ''}
            </li>
          )
        })}
        {o.color && <li>Couleur : {o.color}</li>}
      </ul>
      {o.note && <p>Message : {o.note}</p>}
      {o.answer && <p>Réponse : {o.answer}</p>}
      <header>
        <strong>{usd(o.total)}</strong>
        {children}
      </header>
    </article>
  )
}

export function RefuseSheet({ text, max, onClose, onRefuse }) {
  const [answer, setAnswer] = useState('')
  const refuse = async () => {
    if (await onRefuse(answer)) onClose()
  }
  return (
    <Sheet label="Refuser la commande" onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <h2>Refuser la commande</h2>
        </div>
        <p className="dt-text">{text}</p>
        <div className="dt-buttons" />
        <Group>
          <label className="dt-row is-column">
            <span>Explique pourquoi</span>
            <textarea rows={3} maxLength={max} value={answer} placeholder="Facultatif" onChange={(e) => setAnswer(e.target.value)} />
          </label>
        </Group>
        <button type="button" className="dt-button is-full" onClick={refuse}>Refuser</button>
      </div>
    </Sheet>
  )
}

function PlateSheet({ order: o, colorMax, onClose, onSend }) {
  const [plate, setPlate] = useState('')
  const [color, setColor] = useState(o.color)
  const send = async () => {
    if (await onSend({ plate, color })) onClose()
  }
  return (
    <Sheet label="Préparer le véhicule" onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <h2>{o.lines[0].name}</h2>
        </div>
        <p className="dt-text">Pour {o.customer}, {usd(o.total)}</p>
        <div className="dt-buttons" />
        <PlateField value={plate} onChange={setPlate} />
        <Group>
          <label className="dt-row">
            <span className="dt-row-text">Couleur</span>
            <input className="dt-input" value={color} maxLength={colorMax} onChange={(e) => setColor(e.target.value)} />
          </label>
        </Group>
        <button type="button" className="dt-button is-full" disabled={!plate.trim() || !color.trim()} onClick={send}>Remettre la facture</button>
      </div>
    </Sheet>
  )
}
