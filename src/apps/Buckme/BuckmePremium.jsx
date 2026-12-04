/* =========================================
   BUCKME — AVANTAGES PREMIUM
   Le texte des avantages se modifie dans buckmeService.js (PREMIUM_PERKS).
   ========================================= */

import buckmeCard from '../../assets/buckme/buckme-compte-courant.png'
import { PREMIUM_PERKS, getAccount, getHolderName } from './buckmeService'
import { PageHeader } from './BuckmeParts'

const sinceFormat = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
})

export function PremiumPage({ onBack }) {
  const account = getAccount()

  return (
    <>
      <PageHeader title="Avantages" onBack={onBack} />

      <div className="buckme-home-visual buckme-home-card-image buckme-premium-card">
        <img src={buckmeCard} alt="Carte Buckme Premium" />
      </div>

      <section className="buckme-premium-status">
        <div>
          <span>Titulaire</span>
          <strong>{getHolderName()}</strong>
        </div>
        <div>
          <span>Membre depuis</span>
          <strong>{sinceFormat.format(account.createdAt)}</strong>
        </div>
      </section>

      <ul className="buckme-perks">
        {PREMIUM_PERKS.map((perk) => (
          <li key={perk.title}>
            <span className="buckme-perk-icon" aria-hidden="true">
              {perk.icon}
            </span>
            <div>
              <strong>{perk.title}</strong>
              <p>{perk.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
