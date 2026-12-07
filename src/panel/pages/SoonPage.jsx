import { Icon } from '../icons'
import './SoonPage.css'

/* =========================================
   PAGE « BIENTÔT » (Métier, Actions, Staff pour l'instant)
   ========================================= */

function SoonPage({ page }) {
  return (
    <section className="pn-page">
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name={page.icon} size={28} />
          {page.label}
        </h1>
      </header>

      <div className="pn-soon">
        <span className="pn-soon-ring" aria-hidden="true">
          <Icon name={page.icon} size={56} />
        </span>
        <span className="pn-soon-badge">
          <Icon name="hourglass" size={16} />
          Bientôt
        </span>
        <p>{page.text}</p>
        <p className="pn-soon-sub">Cette section arrive dans une prochaine mise à jour.</p>
      </div>
    </section>
  )
}

export default SoonPage
