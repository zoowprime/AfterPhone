import { useState } from 'react'
import { Icon } from '../icons'
import AgencyTablet from './Tablet'

/* =========================================
   MÉTIERS → AGENCE (équipe de l'agence immobilière)
   Tout le travail se fait sur la tablette : biens, demandes, clés, achats au gouvernement.
   ========================================= */

export default function AgencySpace({ companyId, requests, onClosed }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="pn-staff-card">
      <header>
        <h3>
          <Icon name="home" size={20} /> La tablette de l’agence
        </h3>
        {requests > 0 && <span className="pn-badge is-gold">{requests} demande{requests > 1 ? 's' : ''} à traiter</span>}
      </header>
      <p className="pn-muted">Biens à vendre et à louer, demandes des clients, clés et serrures, achats au gouvernement, fournisseurs et caisse.</p>
      <div className="pn-staff-buttons">
        <button type="button" className="pn-button" onClick={() => setOpen(true)}>
          <Icon name="grid" size={18} /> Prendre la tablette
        </button>
      </div>
      {open && (
        <AgencyTablet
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
