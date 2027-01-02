import { useState } from 'react'
import { createPortal } from 'react-dom'
import TheatreViewer from '../hospital/TheatreViewer'
import { Icon } from '../icons'
import { emergencyTake, friskOp, policeTraceOp, policeValidate, theatreAnswer } from '../panelApi'
import { openAction, openEmergencies, openMap } from '../panelNav'
import NpcCards from './NpcCards'
import { clockText, useSecondsLeft } from './usePanelLive'
import './LiveLayer.css'

/* =========================================
   DEMANDES EN DIRECT (coin de l'écran, même par-dessus le téléphone)
   - Fouille : accepter ou refuser, puis suivre ce qui est pris et y mettre fin.
   - Opération : accepter de la regarder ; elle s'ouvre alors en grand.
   - Vente de drogue signalée au VDPD : le secteur et l'heure, à chaque vente.
   - Braquage signalé au VDPD : le lieu, 20 secondes après son début, puis si la salle des coffres saute.
   - Cambriolage ou véhicule volé signalé : l'adresse, ou le modèle, la plaque et la direction du traceur.
   Chaque alerte s'ouvre sur la carte et se valide ici ; validée par un agent, sa carte disparaît chez tous.
   - Position ou appel reçu au numéro du VDPD, placé sur la carte.
   - Téléphone tracé : consigne hors RP de partager sa position dans GTA 6.
   - Urgence de l'hôpital (en vert) : une personne dans le coma, avec le lieu et le temps restant.
   - Sortie du coma : qui m'a réveillé, ou personne.
   - Annonce du gouvernement ou nouvelle loi : une fois fermée, elle ne revient pas.
   - Habitant (PNJ) qui a besoin de mon entreprise : NpcCards.jsx.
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

// Annonces déjà fermées sur cet appareil (les dernières seulement)
const NEWS_KEY = 'pn-gov-news-closed'
const readClosedNews = () => {
  try {
    return JSON.parse(localStorage.getItem(NEWS_KEY)) || []
  } catch {
    return []
  }
}

function Timer({ expiresAt, now }) {
  return <span className="pn-live-timer">{clockText(useSecondsLeft(expiresAt, now))}</span>
}

const hour = (at) => new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
// Alerte du VDPD selon ce qui est signalé
const REPORT = {
  heist: { icon: 'warning', title: (a) => (a.door ? 'salle des coffres forcée' : 'braquage en cours') },
  burglary: { icon: 'home', title: () => 'cambriolage signalé' },
  car: { icon: 'car', title: (a) => (a.tracking ? 'véhicule volé localisé' : 'véhicule volé') },
  drug: { icon: 'shield', title: (a) => `vente de drogue à ${a.sectorName}` },
}
// Une alerte et ses cercles sur la carte partagent la même référence
const refOf = (a) => (a.kind === 'drug' || !a.kind ? `sale:${a.sector}` : a.sector)
const reportOf = (a) => REPORT[a.kind] || REPORT.drug
const what = (t) => (t.cash ? `${t.quantity.toLocaleString('fr-FR')} $` : `${t.quantity} × ${t.name}`)

export default function LiveLayer({ live, onToast }) {
  const [busy, setBusy] = useState(false)
  const [closed, setClosed] = useState([]) // mentions fermées
  const [closedAlerts, setClosedAlerts] = useState({}) // secteur → dernière vente fermée ; la suivante rouvre la carte
  const [closedNews, setClosedNews] = useState(readClosedNews)
  const closeNews = (id) => {
    const next = [...closedNews, id].slice(-20)
    setClosedNews(next)
    try {
      localStorage.setItem(NEWS_KEY, JSON.stringify(next))
    } catch { /* navigation privée : fermée jusqu’au rechargement */ }
  }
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

  const { frisk, invites, messages, alerts, dispatch, traced, emergencies, awake, news, me, now, seenId } = live
  const circles = dispatch || []
  const circlesOf = (a) => circles.filter((c) => c.ref === refOf(a))
  const target = frisk?.role === 'target' ? frisk : null
  const mentions = live.watching ? [] : messages.filter((m) => m.id > seenId && m.target?.id === me && !closed.includes(m.id)).slice(-2)
  const shown = invites.filter((i) => i.id !== watchingId)
  // Une alerte dont tous les cercles sont validés n'a plus rien à dire
  const reports = alerts.filter((a) => closedAlerts[a.sector] !== a.at && (!circlesOf(a).length || circlesOf(a).some((c) => !c.done)))
  // Positions reçues au numéro du VDPD : pas d'autre alerte que le cercle
  const calls = circles.filter((c) => c.kind === 'call' && !c.done && closedAlerts[c.id] !== c.lastAt)
  const patients = (emergencies?.list || []).filter((e) => !e.takenBy && !closedAlerts[`coma-${e.id}`])
  const closeAlert = (key, at) => setClosedAlerts((all) => ({ ...all, [key]: at }))
  const alertButtons = (spots, close) => {
    const todo = spots.filter((c) => !c.done).sort((x, y) => y.lastAt - x.lastAt)
    return (
      <>
        {todo.length > 0 && (
          <>
            <button type="button" className="pn-button" onClick={() => openMap({ alertId: todo[0].id })}>
              Carte
            </button>
            <button type="button" className="pn-ghost-button" disabled={busy} onClick={() => act(() => Promise.all(todo.map((c) => policeValidate(c.id))))}>
              Valider
            </button>
          </>
        )}
        <button type="button" className="pn-link" onClick={close}>
          Fermer
        </button>
      </>
    )
  }
  const closeMention = (id) => setClosed((c) => [...c, id])

  const watch = async (invite) => {
    if (invite.watching || (await act(() => theatreAnswer(invite.id, 'accept')))) setWatchingId(invite.id)
  }

  return (
    <>
      {createPortal(
        <div className="pn-live" aria-live="polite">
          {traced && (
            <Card
              tone="police"
              icon="target"
              title="Hors RP : partage ta position"
              timer={<Timer expiresAt={traced.expiresAt} now={now} />}
              actions={
                traced.status === 'asked' && (
                  <button type="button" className="pn-button" disabled={busy} onClick={() => act(() => policeTraceOp(traced.id, 'answer'))}>
                    C’est fait, je partage
                  </button>
                )
              }
            >
              {traced.status === 'asked' ? (
                <p>
                  Le VDPD localise le téléphone que tu as sur toi. Sur la carte de GTA 6, partage ta position avec <b>{traced.agent}</b> pendant {traced.minutes} minutes. Ton personnage n’en sait rien.
                </p>
              ) : (
                <p>
                  Garde ta position partagée avec <b>{traced.agent}</b> sur la carte de GTA 6 jusqu’à la fin du compte à rebours. Ton personnage n’en sait rien.
                </p>
              )}
            </Card>
          )}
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
                !target.forced && (
                  <button type="button" className="pn-ghost-button" disabled={busy} onClick={() => act(() => friskOp(target.id, 'close'))}>
                    Mettre fin à la fouille
                  </button>
                )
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
              title={`VDPD : ${reportOf(a).title(a)}`}
              actions={alertButtons(circlesOf(a), () => closeAlert(a.sector, a.at))}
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
          {calls.map((c) => (
            <Card key={c.id} tone="police" icon="pin" title={c.title} actions={alertButtons([c], () => closeAlert(c.id, c.lastAt))}>
              <p>
                <b>{c.place}</b>, à {hour(c.lastAt)}. {c.detail}
              </p>
            </Card>
          ))}
          {awake && !closedAlerts[`awake-${awake.id}`] && (
            <Card
              tone="medical"
              icon="medical"
              title="Tu te réveilles"
              actions={
                <button type="button" className="pn-link" onClick={() => closeAlert(`awake-${awake.id}`, 1)}>
                  Fermer
                </button>
              }
            >
              <p>
                {awake.by ? (
                  <>
                    <b>{awake.by}</b> est à côté de toi. Joue la suite des soins.
                  </>
                ) : (
                  'Aucun médecin n’est venu en 15 minutes. Le règlement demande une prise en charge avant de reprendre ta scène : appelle le 912.'
                )}{' '}
                Ton personnage a oublié les 15 minutes avant son coma.
              </p>
            </Card>
          )}
          {patients.map((e) => (
            <Card
              key={`coma-${e.id}`}
              tone="medical"
              icon="medical"
              title="Urgence : personne inconsciente"
              timer={<Timer expiresAt={e.expiresAt} now={now} />}
              actions={
                <>
                  <button type="button" className="pn-button" disabled={busy} onClick={async () => (await act(() => emergencyTake(e.id))) && openEmergencies()}>
                    Je m’en occupe
                  </button>
                  <button type="button" className="pn-ghost-button" onClick={() => openMap({ alertId: `coma-${e.id}` })}>
                    Carte
                  </button>
                  <button type="button" className="pn-link" onClick={() => closeAlert(`coma-${e.id}`, 1)}>
                    Fermer
                  </button>
                </>
              }
            >
              <p>
                <b>{e.place}</b>, à {hour(e.at)}.
              </p>
            </Card>
          ))}
          {news.filter((n) => !closedNews.includes(n.id)).slice(0, 1).map((n) => (
            <Card
              key={`gov-${n.id}`}
              tone={n.kind === 'urgent' ? 'gov-urgent' : 'gov'}
              icon={n.kind === 'economy' ? 'building' : 'gavel'}
              title={n.title}
              actions={
                <>
                  <button type="button" className="pn-button" onClick={() => { closeNews(n.id); if (n.kind === 'court') openAction('justice'); else openAction('government', { tab: n.kind === 'law' ? 'laws' : n.kind === 'tax' ? 'money' : n.kind === 'election' ? 'election' : 'news' }) }}>
                    {n.kind === 'law' ? 'Lire les lois' : n.kind === 'court' ? 'Suivre l’audience' : 'Voir'}
                  </button>
                  <button type="button" className="pn-link" onClick={() => closeNews(n.id)}>
                    Fermer
                  </button>
                </>
              }
            >
              <p>{n.body}</p>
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
          <NpcCards list={live.requests} now={now} onToast={onToast} />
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
