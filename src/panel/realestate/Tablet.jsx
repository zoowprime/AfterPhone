import { useCallback } from 'react'
import { estateCatalogue, estateManager, estateWork, tradeCash, tradeCashMove } from '../panelApi'
import BillingApp from '../tablet/BillingApp'
import BuckmeApp from '../tablet/BuckmeApp'
import { buckmeApps } from '../tablet/buckmeEntry'
import { CashApp, TeamApp } from '../tablet/OfficeApps'
import TabletShell from '../tablet/Shell'
import TradeCorner from '../tablet/TradeCorner'
import { ICONS } from '../tablet/tradeApps'
import CatalogueApp from './CatalogueApp'
import DealsApp from './DealsApp'
import KeysApp from './KeysApp'
import { HoldingsApp, StateApp } from './HoldingsApp'

/* =========================================
   LA TABLETTE DE L'AGENCE IMMOBILIÈRE (coquille : ../tablet/Shell.jsx)
   Client  : elle s'ouvre sur les biens libres, sa seule app.
   Équipe  : biens de l'agence, demandes et factures, clés et serrures ; biens du
             gouvernement et caisse pour la direction, équipe pour le patron.
             « Fournisseurs » (clés vierges, serrures) et « Réserve » sont celles de tous.
   Les droits sont vérifiés par le serveur (AfterBot src/realestate/).
   ========================================= */

export const AGENCY_APPS = [
  { id: 'catalogue', label: 'Vitrine', tone: 'is-night', icon: <path d="M4 11 12 4.5 20 11M6 9.6V20h12V9.6M10 20v-5.5h4V20" /> },
  { id: 'holdings', label: 'Nos biens', tone: 'is-green', icon: <path d="M4 20V8.5l6-3.5v15M10 20V9h10v11M3 20h18M13 12.5h1.5M16 12.5h1.5M13 16h1.5M16 16h1.5M6.7 10.5v.1M6.7 14v.1" /> },
  { id: 'deals', label: 'Demandes', tone: 'is-indigo', icon: <path d="M6 4h9.5L19 7.5V20H6V4zM9 9h6M9 12.5h7M9 16h4.5" /> },
  { id: 'keys', label: 'Clés', tone: 'is-orange', icon: <path d="M8.5 13.5a4.5 4.5 0 1 1 3.2-1.3L20 20.5M16.5 17l2-2M14 14.5l1.6-1.6M7.8 9h.1" /> },
  { id: 'state', label: 'Gouvernement', tone: 'is-brown', icon: <path d="M3.5 9 12 4l8.5 5h-17zM5.5 9v8M10 9v8M14 9v8M18.5 9v8M4 17h16M3 20h18" /> },
  { id: 'billing', group: 'Commerce', label: 'Factures', tone: 'is-blue', icon: ICONS.billing },
  { id: 'supplies', group: 'Commerce', label: 'Fournisseurs', tone: 'is-rose', icon: ICONS.suppliers },
  { id: 'reserve', group: 'Commerce', label: 'Réserve', tone: 'is-grey', icon: ICONS.stock },
  { id: 'cash', group: 'Direction', label: 'Caisse', tone: 'is-mint', lead: true, icon: <path d="M4 7.5h16v10H4v-10zM12 15a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 10v.1M17.5 15v.1" /> },
  { id: 'team', group: 'Direction', label: 'Équipe', tone: 'is-blue', boss: true, icon: <path d="M9 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM3.5 19c.3-3.2 2.5-5 5.5-5s5.2 1.8 5.5 5M15.5 5.5a3 3 0 0 1 0 5.7M17 14.2c2 .5 3.3 2.2 3.5 4.8" /> },
]

const asked = (data) => data.deals.filter((d) => d.status === 'asked').length
const appsOf = (data) => [...AGENCY_APPS.filter((a) => (!a.lead || data.me.isLead) && (!a.boss || data.me.isBoss)).map((a) => ({ ...a, badge: a.id === 'deals' ? asked(data) : 0 })), ...buckmeApps(data)]
function widget(data) {
  const rented = data.properties.filter((p) => p.lease).length
  return { title: data.company.name, value: data.properties.length, text: `bien${data.properties.length > 1 ? 's' : ''} à l’agence, ${rented} loué${rented > 1 ? 's' : ''}` }
}

export default function AgencyTablet({ companyId, client = false, start, onClose }) {
  const load = useCallback(() => (client ? estateCatalogue : estateWork)(companyId), [client, companyId])
  return (
    <TabletShell label="Tablette de l’agence immobilière" load={load} apps={appsOf} widget={widget} client={client} start={start} theme="realestate" onClose={onClose}>
      {({ open, show, ...app }) => {
        const { data, preset, run } = app
        const common = { ...app, companyId, onStart: (kind, propertyId) => show('deals', null, { kind, propertyId }) }
        return (
          <>
            {open === 'catalogue' && <CatalogueApp {...common} client={client} />}
            {open === 'holdings' && <HoldingsApp {...common} onState={() => show('state')} />}
            {open === 'deals' && <DealsApp key={preset ? `${preset.kind}${preset.propertyId}` : ''} {...common} />}
            {open === 'keys' && <KeysApp {...common} onSupplies={() => show('supplies')} />}
            {open === 'state' && <StateApp {...common} />}
            {open === 'billing' && <BillingApp companyId={companyId} run={run} />}
            {open === 'buckme' && data.buckme && <BuckmeApp companyId={companyId} run={run} />}
            {(open === 'supplies' || open === 'reserve') && <TradeCorner app={open === 'supplies' ? 'suppliers' : 'stock'} companyId={companyId} run={run} now={app.now} />}
            {open === 'cash' && data.me.isLead && (
              <CashApp companyId={companyId} run={run} read={tradeCash} move={tradeCashMove} text="Les ventes et les loyers, qui paient les achats au gouvernement" />
            )}
            {open === 'team' && data.me.isBoss && (
              <TeamApp data={data} run={run} set={(id, on) => estateManager(companyId, id, on)} worker="Agent"
                note="Un responsable achète au gouvernement, fixe les prix, négocie, met fin aux baux et voit la caisse. Les autres agents vendent et louent au prix affiché." />
            )}
          </>
        )
      }}
    </TabletShell>
  )
}
