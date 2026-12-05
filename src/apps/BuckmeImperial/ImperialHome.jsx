/* =========================================
   BUCK ME IMPERIAL — TABLEAU DE BORD
   Solde (masquable), évolution sur 30 jours, entrées/sorties du mois,
   synthèse du patrimoine et dernières opérations. Données réelles uniquement.
   ========================================= */

import logo from '../../assets/buckmeimperial/buckmeimperial-logo.png'
import {
  balanceSeries,
  contractTotals,
  flows,
  formatAccount,
  getAccount,
  getCards,
  getClientInfo,
  getTransactions,
  monthStart,
  unreadMessages,
} from './imperialService'
import { BalanceChart, Empty, Icon, Money, TxRow } from './ImperialParts'
import { CompanyLinks } from './ImperialCompany'
import AtmPin from '../../system/AtmPin'

function greeting() {
  const hour = new Date().getHours()
  return hour >= 18 || hour < 5 ? 'Bonsoir' : 'Bonjour'
}

const formatDate = (ms) =>
  new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function HomePage({ hidden, onToggleHidden, onLock, onBack, go, onOpenTx, onBanker, open, companies, onCompany }) {
  const totals = contractTotals()
  const unread = unreadMessages()
  const client = getClientInfo()
  const account = getAccount()
  const recent = getTransactions().slice(0, 5)
  const month = flows(monthStart())
  const points = balanceSeries(30)
  const activeCards = getCards().filter((c) => c.status !== 'lost' && c.status !== 'disabled').length

  return (
    <div className="bi-home">
      <header className="bi-home-header">
        <button type="button" className="bi-icon-button" onClick={onBack} aria-label="Retour à l'accueil du téléphone">
          <Icon name="back" size={18} />
        </button>
        <div className="bi-home-title">
          <img src={logo} alt="" />
          <span>BUCK ME IMPERIAL</span>
        </div>
        <button type="button" className="bi-icon-button" onClick={onLock} aria-label="Verrouiller l'app">
          <Icon name="lock" size={16} />
        </button>
      </header>

      <section className="bi-welcome">
        <p>{greeting()},</p>
        <h2>
          {client.firstName} {client.lastName}
        </h2>
      </section>

      <section className="bi-balance">
        <div className="bi-balance-top">
          <span>Compte Imperial · {formatAccount(account.number)}</span>
          <button
            type="button"
            className="bi-eye"
            onClick={onToggleHidden}
            aria-label={hidden ? 'Afficher les montants' : 'Masquer les montants'}
          >
            <Icon name={hidden ? 'eyeOff' : 'eye'} size={18} />
          </button>
        </div>
        <small>Solde disponible</small>
        <Money cents={account.balance} hidden={hidden} className="bi-balance-amount" />
        <BalanceChart points={points} hidden={hidden} />
        <div className="bi-balance-flows">
          <div>
            <small>Entrées ce mois</small>
            <Money cents={month.incoming} hidden={hidden} className="is-in" />
          </div>
          <div>
            <small>Sorties ce mois</small>
            <Money cents={month.outgoing} hidden={hidden} />
          </div>
        </div>
      </section>

      <section className="bi-actions">
        <button type="button" onClick={() => go('transfer')}>
          <Icon name="transfer" />
          <span>Virement</span>
        </button>
        <button type="button" onClick={() => go('accounts')}>
          <Icon name="accounts" />
          <span>Mes comptes</span>
        </button>
        <button type="button" onClick={() => open({ page: 'wealth' })}>
          <Icon name="chart" />
          <span>Patrimoine</span>
        </button>
        <button type="button" onClick={() => open({ page: 'messages' })} className="bi-action-badge">
          <Icon name="mail" />
          <span>Messages</span>
          {unread > 0 && <em>{unread}</em>}
        </button>
      </section>

      <section className="bi-panel">
        <h3 className="bi-panel-title">Synthèse</h3>
        <div className="bi-panel-row">
          <span>Disponible</span>
          <Money cents={account.balance} hidden={hidden} />
        </div>
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => open({ page: 'wealth' })}>
          <span>Épargne</span>
          {totals.savings ? <Money cents={totals.savings} hidden={hidden} /> : <strong className="bi-muted">Aucun contrat ›</strong>}
        </button>
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => open({ page: 'wealth' })}>
          <span>Placements</span>
          {totals.investment ? <Money cents={totals.investment} hidden={hidden} /> : <strong className="bi-muted">Aucun ›</strong>}
        </button>
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => go('cards')}>
          <span>Cartes IMPERIAL NOIR</span>
          <strong className={activeCards ? '' : 'bi-muted'}>
            {activeCards ? `${activeCards} carte${activeCards > 1 ? 's' : ''} ›` : 'Aucune carte ›'}
          </strong>
        </button>
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => open({ page: 'wealth' })}>
          <span>Crédits en cours</span>
          {totals.loan ? <Money cents={totals.loan} hidden={hidden} /> : <strong className="bi-muted">Aucun ›</strong>}
        </button>
      </section>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Dernières opérations</h3>
          {recent.length > 0 && (
            <button type="button" onClick={() => go('accounts')}>
              Tout voir
            </button>
          )}
        </div>
        {recent.length ? (
          <div className="bi-tx-list">
            {recent.map((tx) => (
              <TxRow key={tx.id} tx={tx} hidden={hidden} onOpen={onOpenTx} />
            ))}
          </div>
        ) : (
          <Empty>Aucune opération pour le moment.</Empty>
        )}
      </section>

      <section className="bi-panel">
        <div className="bi-panel-row">
          <span>Votre banquier</span>
          <strong>{client.advisor}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Client depuis le</span>
          <strong>{formatDate(client.activatedAt)}</strong>
        </div>
      </section>

      <AtmPin theme="imperial" />

      {/* Accès professionnels : chaque entreprise garde son propre compte */}
      <CompanyLinks companies={companies} onOpen={onCompany} />

      {onBanker && (
        <button type="button" className="bi-banker-entry" onClick={onBanker}>
          <Icon name="shield" size={18} />
          <span>Espace banquier Winchester</span>
          <span className="bi-chevron">›</span>
        </button>
      )}
    </div>
  )
}
