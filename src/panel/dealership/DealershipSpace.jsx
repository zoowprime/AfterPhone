import { useState } from 'react'
import { Icon } from '../icons'
import DealershipTablet from './Tablet'

/* =========================================
   MÉTIERS → CONCESSION (équipe du concessionnaire)
   Tout le travail se fait sur la tablette : catalogue, parc, commandes, ventes, registre.
   ========================================= */

export default function DealershipSpace({ companyId, onClosed }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="pn-staff-card">
      <header>
        <h3>
          <Icon name="car" size={20} /> La tablette de la concession
        </h3>
      </header>
      <p className="pn-muted">Catalogue, parc, commandes, ventes, registre des propriétaires et caisse.</p>
      <div className="pn-staff-buttons">
        <button type="button" className="pn-button" onClick={() => setOpen(true)}>
          <Icon name="grid" size={18} /> Prendre la tablette
        </button>
      </div>
      {open && (
        <DealershipTablet
          companyId={companyId}
          onClose={() => {
            setOpen(false)
            onClosed()
          }}
        />
      )}
    </section>
  )
}
