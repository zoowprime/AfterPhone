import { useState } from 'react'
import { createPortal } from 'react-dom'
import TheatreViewer from '../hospital/TheatreViewer'
import { Icon } from '../icons'
import { friskOp, theatreAnswer } from '../panelApi'
import { openAction } from '../panelNav'
import { clockText, useSecondsLeft } from './usePanelLive'
import './LiveLayer.css'

/* =========================================
   DEMANDES EN DIRECT (coin de l'écran, même par-dessus le téléphone)
   - Fouille : accepter ou refuser, puis suivre ce qui est pris et y mettre fin.
   - Opération : accepter de la regarder ; elle s'ouvre alors en grand.
   - Vente de drogue signalée au VCPD : le secteur et l'heure, à chaque vente.
   - Braquage signalé au VCPD : le lieu, 20 secondes après son début, puis si la salle des coffres saute.
   - Cambriolage ou véhicule volé signalé : l'adresse, ou le modèle, la plaque et la direction du traceur.
   - Mention dans une action RP, si elle n'a pas déjà été vue dans le chat.
   ========================================= */

function Card({ tone, icon, title, children, actions, timer }) {
  return (
    <article className={`pn-live-card is-${tone}`}>
      <span className="pn-live-icon">
        <Icon name={icon} size={22} />
      </span>
      <div className="pn-live-text">
        <strong>{title}</strong>
        {children}
      </div>
      {timer}
      {actions && <div className="pn-live-actions">{actions}</div>}
    </article>
  )
}

function Timer({ expiresAt, now }) {
  return <span className="pn-live-timer">{clockText(useSecondsLeft(expiresAt, now))}</span>
}

const hour = (at) => new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
// Alerte du VCPD selon ce qui est signalé
const REPORT = {
  heist: { icon: 'warning', title: (a) => (a.door ? 'salle des coffres forcée' : 'braquage en cours') },
  burglary: { icon: 'home', title: () => 'cambriolage signalé' },
  car: { icon: 'car', title: (a) => (a.tracking ? 'véhicule volé localisé' : 'véhicule volé') },
  drug: { icon: 'shield', title: (a) => `vente de drogue à ${a.sectorName}` },
}
const reportOf = (a) => REPORT[a.kind] || REPORT.drug
const what = (t) => (t.cash ? `${t.quantity.toLocaleString('fr-FR')} $` : `${t.quantity} × ${t.name}`)

export default function LiveLayer({ live, onToast }) {
  const [busy, setBusy] = useState(false)
  const [closed, setClosed] = useState([]) // mentions fermées
  const [closedAlerts, setClosedAlerts] = useState({}) // secteur → dernière vente fermée ; la suivante rouvre la carte
  const [watchingId, setWatchingId] = useState(null)

  const act = async (fn) => {
    setBusy(true)
    try {
      await fn()
      return true
    } catch (e) {
      onToast(e.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const { frisk, invites, messages, alerts, me, now, seenId } = live
  const target = frisk?.role === 'target' ? frisk : null
  const mentions = live.watching ? [] : messages.filter((m) => m.id > seenId && m.target?.id === me && !closed.includes(m.id)).slice(-2)
  const shown = invites.filter((i) => i.id !== watchingId)
  const reports = alerts.filter((a) => closedAlerts[a.sector] !== a.at)
  const closeMention = (id) => setClosed((c) => [...c, id])

  const watch = async (invite) => {
    if (invite.watching || (await act(() => theatreAnswer(invite.id, 'accept')))) setWatchingId(invite.id)
  }

  return (
    <>
      {createPortal(
        <div className="pn-live" aria-live="polite">
          {target?.status === 'asked' && (
            <Card
              tone="frisk"
              icon="search"
              title={`${target.other} veut te fouiller`}
              timer={<Timer expiresAt={target.expiresAt} now={now} />}
              actions={
                <>
                  <button type="button" className="pn-button" disabled={busy} onClick={() => act(() => friskOp(target.id, 'accept'))}>
                    Accepter
                  </button>
                  <button type="button" className="pn-ghost-button" disabled={busy} onClick={() => act(() => friskOp(target.id, 'decline'))}>
                    Refuser
                  </button>
                </>
              }
            >
              <p>Si tu acceptes, ce joueur voit ton inventaire et peut prendre des objets.</p>
            </Card>
          )}
          {target?.status === 'open' && (
            <Card
              tone="frisk"
              icon="search"
              title={`${target.other} te fouille`}
              timer={<Timer expiresAt={target.expiresAt} now={now} />}
              actions={
                <button type="button" className="pn-ghost-button" disabled={busy} onClick={() => act(() => friskOp(target.id, 'close'))}>
                  Mettre fin à la fouille
                </button>
              }
            >
              {target.taken.length === 0 ? <p>Rien n’a été pris pour l’instant.</p> : <p>Pris : {target.taken.map(what).join(', ')}.</p>}
            </Card>
          )}
          {reports.map((a) => (
            <Card
              key={`${a.sector}-${a.at}`}
              tone="police"
              icon={reportOf(a).icon}
              title={`VCPD : ${reportOf(a).title(a)}`}
              actions={
                <button type="button" className="pn-link" onClick={() => setClosedAlerts((all) => ({ ...all, [a.sector]: a.at }))}>
                  Fermer
                </button>
              }
            >
              {a.kind === 'car' ? (
                <p>
                  <b>{a.sectorName}</b>, plaque <b>{a.plate}</b>. Volé ici : {a.area}. {a.toward ? `À ${hour(a.at)}, le traceur le donne vers ${a.toward}.` : `Signalé à ${hour(a.at)}.`}
                </p>
              ) : a.kind === 'heist' || a.kind === 'burglary' ? (
                <p>
                  <b>{a.sectorName}</b>, {a.area}. {a.type}. {a.kind === 'heist' ? 'Alarme' : 'Appel reçu'} à {hour(a.at)}.
                </p>
              ) : (
                <p>
                  Dernière vente à {hour(a.at)}. {a.count} ventes signalées dans ce secteur.
                </p>
              )}
            </Card>
          ))}
          {shown.map((i) => (
            <Card
              key={i.id}
              tone="theatre"
              icon="medical"
              title={i.forMe ? `${i.surgeon} va t’opérer` : `${i.surgeon} opère ${i.patient}`}
              actions={
                <>
                  <button type="button" className="pn-button" disabled={busy} onClick={() => watch(i)}>
                    {i.watching ? 'Reprendre le direct' : 'Voir l’opération'}
                  </button>
                  <button type="button" className="pn-ghost-button" disabled={busy} onClick={() => act(() => theatreAnswer(i.id, 'decline'))}>
                    {i.watching ? 'Quitter' : 'Non merci'}
                  </button>
                </>
              }
            >
              <p>
                {i.operation}, {i.hospital}. {i.watching ? 'Le direct continue.' : 'Veux-tu voir l’opération en temps réel ?'}
              </p>
            </Card>
          ))}
          {mentions.map((m) => (
            <Card
              key={m.id}
              tone={m.kind}
              icon="chat"
              title={`${m.author} ${m.kind === 'me' ? 'pense à toi' : 'agit envers toi'}`}
              timer={<Timer expiresAt={m.expiresAt} now={now} />}
              actions={
                <>
                  <button
                    type="button"
                    className="pn-mini"
                    onClick={() => {
                      closeMention(m.id)
                      openAction('rp', { target: { id: m.authorId, name: m.author } })
                    }}
                  >
                    Répondre
                  </button>
                  <button type="button" className="pn-link" onClick={() => closeMention(m.id)}>
                    Fermer
                  </button>
                </>
              }
            >
              <p className="pn-live-quote">
                <b>/{m.kind}</b> {m.text}
              </p>
            </Card>
          ))}
        </div>,
        document.querySelector('.pn-root') || document.body,
      )}
      {watchingId && (
        <TheatreViewer
          id={watchingId}
          onClose={() => setWatchingId(null)}
          onLeave={() => {
            act(() => theatreAnswer(watchingId, 'decline'))
            setWatchingId(null)
          }}
        />
      )}
    </>
  )
}
