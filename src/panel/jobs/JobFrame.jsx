import { useState } from 'react'
import TabGlider from '../common/TabGlider'
import { Icon } from '../icons'
import { shapeOf } from '../iconShapes'
import { jobColors, jobStyle } from './jobStyles'
import './JobSpace.css'

/* =========================================
   LE CADRE D'UN MÉTIER, commun à toutes les entreprises et à la banque
   JobSpace   les couleurs du métier, la bannière, puis les onglets et leur contenu
     sector   donne les couleurs et le motif (jobStyles.js)
     banner   { icon, name, text, badges, actions }
     tabs     [{ id, label, icon, badge, group }] : rangés par groupe, dans l'ordre reçu
   Ordinateur : onglets en colonne à gauche, toujours visibles en défilant.
   Téléphone : quatre par ligne, sans rien de caché sur le côté.
   ========================================= */

export function JobBanner({ sector, icon, name, text, badges, actions }) {
  return (
    <header className={`pn-jobhead is-${jobStyle(sector).pattern}`} style={jobColors(sector)}>
      <div className="pn-jobhead-art" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">{shapeOf(icon)?.shape}</svg>
      </div>
      <span className="pn-jobhead-icon"><Icon name={icon} size={40} app /></span>
      <div className="pn-jobhead-text">
        <h1 className="pn-title pn-title-sm">{name}</h1>
        {text && <p>{text}</p>}
        {badges && <div className="pn-jobhead-badges">{badges}</div>}
      </div>
      {actions && <div className="pn-jobhead-actions">{actions}</div>}
    </header>
  )
}

export function JobSpace({ sector, banner, tabs, current, onTab, label, children }) {
  const groups = [...new Set(tabs.map((t) => t.group))]
  return (
    <div className="pn-jobspace" style={jobColors(sector)}>
      <JobBanner sector={sector} {...banner} />
      <div className="pn-jobspace-body">
        <nav className="pn-jobnav" aria-label={label}>
          <TabGlider animateBelow />
          {groups.map((g) => [
            <small key={g}>{g}</small>,
            ...tabs.filter((t) => t.group === g).map((t) => (
              <button key={t.id} type="button" className={`pn-jobtab ${current === t.id ? 'is-active' : ''}`} aria-current={current === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}>
                <Icon name={t.icon} size={20} />
                <span>{t.label}</span>
                {t.badge > 0 && <b>{t.badge}</b>}
              </button>
            )),
          ])}
        </nav>
        <div className="pn-jobspace-main">{children}</div>
      </div>
    </div>
  )
}

// Ouvert / fermé : l'équipe change l'état d'un geste, les autres le lisent
export function ServiceSwitch({ open, onToggle, what = 'service' }) {
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    setBusy(true)
    try {
      await onToggle(!open)
    } finally {
      setBusy(false)
    }
  }
  return (
    <button type="button" role="switch" aria-checked={open} aria-label={open ? `Fermer : ${what}` : `Ouvrir : ${what}`} className={`pn-jobswitch ${open ? 'is-on' : ''}`} disabled={busy} onClick={toggle}>
      <i aria-hidden="true" />
      <span>{open ? 'Ouvert' : 'Fermé'}</span>
    </button>
  )
}

export function OpenPill({ open }) {
  return <span className={`pn-job-pill ${open ? 'is-open' : 'is-closed'}`}>{open ? 'Ouvert' : 'Fermé'}</span>
}

export function BackButton({ onBack }) {
  return (
    <button type="button" className="pn-mini pn-job-back" onClick={onBack}>
      <span className="pn-job-back-arrow"><Icon name="chevron" size={16} /></span> Métiers
    </button>
  )
}
