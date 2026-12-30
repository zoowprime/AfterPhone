import { useCallback } from 'react'
import { dealerCash, dealerCashMove, dealerCatalogue, dealerManager, dealerWork } from '../panelApi'
import BillingApp from '../tablet/BillingApp'
import BuckmeApp from '../tablet/BuckmeApp'
import { buckmeApps } from '../tablet/buckmeEntry'
import { CashApp, TeamApp } from '../tablet/OfficeApps'
import TabletShell from '../tablet/Shell'
import TradeCorner from '../tablet/TradeCorner'
import { waitingClients } from '../tablet/ClientOrders'
import { ICONS } from '../tablet/tradeApps'
import CatalogueApp from './CatalogueApp'
import { OrdersApp, RegistryApp, SaleApp, StockApp } from './WorkApps'

/* =========================================
   LA TABLETTE DU CONCESSIONNAIRE (coquille : ../tablet/Shell.jsx)
   Client  : elle s'ouvre sur le catalogue, sa seule app.
   Équipe  : catalogue, parc, commandes, vente, registre ; caisse pour la direction,
             équipe pour le patron. « Fournisseurs » et « Réserve » (kits, repas) sont
             celles de toutes les entreprises.
   Les droits sont vérifiés par le serveur (AfterBot src/dealership/).
   ========================================= */

export const DEALER_APPS = [
  { id: 'catalogue', label: 'Catalogue', tone: 'is-night', client: true, icon: <path d="M5 4.5h5.5A2.5 2.5 0 0 1 13 7v13a2.5 2.5 0 0 0-2.5-2H5v-13.5zM21 4.5h-5.5A2.5 2.5 0 0 0 13 7v13a2.5 2.5 0 0 1 2.5-2H21v-13.5z" transform="translate(-1 0)" /> },
  { id: 'stock', label: 'Parc', tone: 'is-green', icon: <path d="M4 15.5v-2.2c0-.9.6-1.6 1.5-1.8l1.3-.3 1.7-3.4c.4-.8 1.1-1.3 2-1.3h4.2c.9 0 1.7.5 2.1 1.3l1.6 3.4 1.3.3c.8.2 1.3.9 1.3 1.7v2.3c0 .6-.4 1-1 1h-1.2a2 2 0 0 1-4 0H9.2a2 2 0 0 1-4 0H5c-.6 0-1-.4-1-1zM7.5 11h9" /> },
  { id: 'orders', label: 'Commandes', tone: 'is-orange', icon: <path d="M12 3.5 20 8v8.5l-8 4.5-8-4.5V8l8-4.5zM4.2 8.2 12 12.5l7.8-4.3M12 12.5V21M8 5.8l8 4.4" /> },
  { id: 'sale', label: 'Vente', tone: 'is-indigo', icon: <path d="M8.5 13.5a4.5 4.5 0 1 1 3.2-1.3L20 20.5M16.5 17l2-2M14 14.5l1.6-1.6M7.8 9h.1" /> },
  { id: 'billing', group: 'Commerce', label: 'Factures', tone: 'is-blue', icon: ICONS.billing },
  { id: 'supplies', group: 'Commerce', label: 'Fournisseurs', tone: 'is-rose', icon: ICONS.suppliers },
  { id: 'reserve', group: 'Commerce', label: 'Réserve', tone: 'is-brown', icon: ICONS.stock },
  { id: 'registry', label: 'Registre', tone: 'is-grey', icon: <path d="M6 4h9.5L19 7.5V20H6V4zM9 9h6M9 12.5h7M9 16h4.5" /> },
  { id: 'cash', group: 'Direction', label: 'Caisse', tone: 'is-mint', lead: true, icon: <path d="M4 7.5h16v10H4v-10zM12 15a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 10v.1M17.5 15v.1" /> },
  { id: 'team', group: 'Direction', label: 'Équipe', tone: 'is-blue', boss: true, icon: <path d="M9 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM3.5 19c.3-3.2 2.5-5 5.5-5s5.2 1.8 5.5 5M15.5 5.5a3 3 0 0 1 0 5.7M17 14.2c2 .5 3.3 2.2 3.5 4.8" /> },
]

const waiting = (list) => list.filter((x) => x.status === 'pending')
function appsOf(data) {
  const { me, sales, orders } = data
  const badges = { sale: waiting(sales).length + waitingClients(data), orders: waiting(orders).length }
  return [...DEALER_APPS.filter((a) => (!a.lead || me.isLead) && (!a.boss || me.isBoss)).map((a) => ({ ...a, badge: badges[a.id] })), ...buckmeApps(data)]
}
function widget(data) {
  const next = waiting(data.orders).sort((a, b) => a.eta - b.eta)[0]
  const at = next && new Date(next.eta - data.offset).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return { title: data.company.name, value: data.parked, text: `sur le parc, ${next ? `prochaine livraison à ${at}` : 'rien en route'}` }
}

export default function DealershipTablet({ companyId, client = false, start, onClose }) {
  const load = useCallback(() => (client ? dealerCatalogue : dealerWork)(companyId), [client, companyId])
  return (
    <TabletShell label="Tablette du concessionnaire" load={load} apps={appsOf} widget={widget} client={client} start={start} theme="dealership" onClose={onClose}>
      {({ open, show, ...app }) => {
        const { data, preset, run } = app
        const common = { ...app, companyId, onSell: (model) => show('sale', null, model), onOrder: (model) => show('orders', null, model) }
        return (
          <>
            {open === 'catalogue' && <CatalogueApp {...common} />}
            {open === 'stock' && <StockApp {...common} />}
            {open === 'orders' && <OrdersApp key={preset} {...common} />}
            {open === 'sale' && <SaleApp key={preset} {...common} />}
            {open === 'registry' && <RegistryApp companyId={companyId} sales={data.sales} />}
            {open === 'billing' && <BillingApp companyId={companyId} run={run} />}
            {open === 'buckme' && data.buckme && <BuckmeApp companyId={companyId} run={run} />}
            {(open === 'supplies' || open === 'reserve') && <TradeCorner app={open === 'supplies' ? 'suppliers' : 'stock'} companyId={companyId} run={run} now={app.now} />}
            {open === 'cash' && data.me.isLead && (
              <CashApp companyId={companyId} run={run} read={dealerCash} move={dealerCashMove} text="L’argent des ventes, qui paie les commandes" />
            )}
            {open === 'team' && data.me.isBoss && (
              <TeamApp data={data} run={run} set={(id, on) => dealerManager(companyId, id, on)} worker="Vendeur"
                note="Un responsable modifie le catalogue, commande des véhicules, négocie les prix et voit la caisse. Les autres employés vendent au prix du catalogue." />
            )}
          </>
        )
      }}
    </TabletShell>
  )
}
