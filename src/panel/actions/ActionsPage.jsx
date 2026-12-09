import { useState } from 'react'
import { Icon } from '../icons'
import AtmMachine from './AtmMachine'
import '../staff/StaffPage.css'
import '../jobs/JobsPage.css'
import './ActionsPage.css'

/* =========================================
   ACTIONS RP : une carte par sous-catégorie (comme les entreprises dans Métiers)
   - ATM Buckme : le distributeur, comme /atm sur Discord
   ========================================= */

const CATEGORIES = [
  {
    id: 'atm',
    icon: 'cash',
    title: 'ATM Buckme',
    text: 'Distributeur : consulte tes comptes, retire ou dépose du liquide avec ton code ATM.',
  },
]

export default function ActionsPage({ onCashChange }) {
  const [open, setOpen] = useState(null)

  if (open === 'atm') {
    return (
      <section className="pn-page pn-staff pn-jobs pn-actions">
        <button type="button" className="pn-mini pn-job-back" onClick={() => setOpen(null)}>
          <span className="pn-job-back-arrow">
            <Icon name="chevron" size={16} />
          </span>{' '}
          Actions
        </button>
        <AtmMachine onQuit={() => setOpen(null)} onCashChange={onCashChange} />
      </section>
    )
  }

  return (
    <section className="pn-page pn-staff pn-jobs pn-actions">
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name="bolt" size={28} />
          Actions
        </h1>
      </header>
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="grid" size={20} /> Actions RP
          </h3>
        </header>
        <div className="pn-job-grid">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" className="pn-job-card" onClick={() => setOpen(c.id)}>
              <Icon name={c.icon} size={22} />
              <span>
                <strong>{c.title}</strong>
                <small>{c.text}</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          ))}
        </div>
      </section>
    </section>
  )
}
