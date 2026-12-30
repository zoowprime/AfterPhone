import { useEffect, useState } from 'react'
import { WORK } from '../actions/workList'
import { Icon } from '../icons'
import { actionsAccess, formatKg } from '../panelApi'
import { openAction } from '../panelNav'
import { formatWhen } from '../staff/staffText'
import { jobStyle } from './jobStyles'
import { tabletApp } from './jobTablets'

/* =========================================
   PREMIER ONGLET D'UN MÉTIER : tout ce qui sert souvent, à un clic
   - À faire      commandes, candidatures, stock presque plein (rien si tout est fait)
   - Les gestes   les actions permises par mon poste (le serveur donne la liste)
   - La tablette  ses apps, ouvertes directement
   - En bref      stock, équipe, dernière activité
   ========================================= */

export default function JobHome({ c, onTablet, onTab }) {
  const job = jobStyle(c.sector)
  const boss = c.role === 'boss'
  const [work, setWork] = useState([])
  useEffect(() => {
    let gone = false
    actionsAccess()
      .then((a) => !gone && setWork((a.work?.actions || []).filter((id) => WORK[id])))
      .catch(() => {}) // les gestes restent dans l'onglet Actions
    return () => { gone = true }
  }, [])

  const fill = Math.min(100, Math.round((c.stock.weight / c.stock.maxWeight) * 100))
  const cvs = c.applications.length
  const todo = [
    c.requests > 0 && { icon: 'bag', text: `${c.requests} ${job.todo[c.requests > 1 ? 1 : 0]}`, go: 'Ouvrir la tablette', run: () => onTablet(job.apps.find((id) => ['laws', 'rides', 'deals', 'requests'].includes(id))) },
    cvs > 0 && { icon: 'idcard', text: `${cvs} candidature${cvs > 1 ? 's' : ''} à lire`, go: 'Répondre', run: () => onTab('cv') },
    fill >= 90 && { icon: 'warning', text: `Stock rempli à ${fill} %`, go: 'Voir le stock', run: () => onTab('stock') },
  ].filter(Boolean)
  const apps = [...job.apps, ...(boss ? job.bossApps : [])].map((id) => tabletApp(c.sector, id)).filter(Boolean)
  const last = c.logs[0]

  return (
    <div className="pn-jobhome">
      {todo.length > 0 && (
        <ul className="pn-jobtodo" aria-label="À faire">
          {todo.map((t) => (
            <li key={t.text}>
              <button type="button" onClick={t.run}>
                <Icon name={t.icon} size={22} />
                <strong>{t.text}</strong>
                <span>{t.go}</span>
                <Icon name="chevron" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {work.length > 0 && (
        <div className="pn-jobwork">
          {work.map((id) => (
            <button key={id} type="button" onClick={() => openAction(id)}>
              <Icon name={WORK[id].icon} size={30} />
              <span>
                <strong>{WORK[id].title}</strong>
                <small>{WORK[id].text}</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          ))}
        </div>
      )}

      <section className="pn-staff-card pn-jobtablet">
        <header>
          <div>
            <h3>{job.tablet[0]}</h3>
            <p className="pn-muted">{job.tablet[1]}</p>
          </div>
          <button type="button" className="pn-mini" onClick={() => onTablet()}>
            <Icon name="grid" size={16} /> Tout voir
          </button>
        </header>
        <div className="pn-jobapps">
          {apps.map((a) => (
            <button key={a.id} type="button" onClick={() => onTablet(a.id)}>
              <span className={`dt-app-icon ${a.tone}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">{a.icon}</svg>
              </span>
              {a.label}
            </button>
          ))}
        </div>
      </section>

      <div className="pn-jobfacts">
        <button type="button" onClick={() => onTab('stock')}>
          <small>Stock</small>
          <strong>{formatKg(c.stock.weight)}</strong>
          <span className="pn-jobfacts-bar"><i style={{ width: `${fill}%` }} /></span>
          <small>sur {formatKg(c.stock.maxWeight)}</small>
        </button>
        <button type="button" onClick={() => onTab('team')}>
          <small>Équipe</small>
          <strong>{c.staff}</strong>
          <small>patron compris</small>
        </button>
        <button type="button" onClick={() => onTab('logs')}>
          <small>Dernière activité</small>
          <strong className="is-text">{last ? last.label : 'Aucune'}</strong>
          {last && <small>{last.actor ? `${last.actor}, ` : ''}{formatWhen(last.at)}</small>}
        </button>
      </div>
    </div>
  )
}
