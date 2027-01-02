import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { WORK } from '../actions/workList'
import { actionsAccess, tradeCash, tradeCashMove, tradeCatalogue, tradeManager } from '../panelApi'
import BillingApp from './BillingApp'
import BuckmeApp from './BuckmeApp'
import { CustomsApp, PricesApp, ToolsApp } from './GarageApps'
import { CashApp, TeamApp } from './OfficeApps'
import TabletShell from './Shell'
import TradeCatalogue from './TradeCatalogue'
import { RequestsApp, SaleApp, StockApp, SuppliersApp } from './TradeDesk'
import { COURT_APPS, GOV_APPS, LAWYER_APPS, POLICE_APPS, TAXI_APPS, appsOf } from './tradeApps'
import { iconFor } from './jobIcon'
import { sectionsFor } from './layout'
import { loadTrade, tradeHome } from './tradeHome'

// La carte est lourde : chargée seulement pour Rydeme
const TaxiApps = lazy(() => import('./TaxiApps'))
const PoliceApps = lazy(() => import('./PoliceApps')) // seulement pour le VDPD
const GovApps = lazy(() => import('./GovApps')) // seulement pour le gouvernement
const CourtApps = lazy(() => import('./CourtApps')) // seulement pour la cour
const LawyerApps = lazy(() => import('./LawyerApps')) // seulement pour les cabinets d'avocats

/* =========================================
   LA TABLETTE DE TOUTES LES ENTREPRISES (sauf concessionnaire : ../dealership/Tablet.jsx)
   Client  : le catalogue, sans les quantités.
   Équipe  : l'accueil (tradeHome.jsx), puis les rubriques du métier (layout.jsx). Les écrans
             suivent ce que fait le secteur et les droits du joueur (tradeApps.jsx).
   Qui vend quoi à qui : AfterBot src/trade/market.js. Droits vérifiés par le serveur.
   ========================================= */

// hiring : { list, open } candidatures que le patron peut lire (jobs/CompanySpace.jsx)
export default function TradeTablet({ companyId, client = false, start, theme, hiring, onClose }) {
  const load = useCallback(() => (client ? tradeCatalogue : loadTrade)(companyId), [client, companyId])
  const sections = useCallback((data) => sectionsFor(data.company.sector, appsOf(data)), [])
  const [work, setWork] = useState(null) // ce que mon poste permet de produire
  useEffect(() => {
    if (client) return
    actionsAccess()
      .then((a) => {
        const id = (a.work?.actions || []).find((x) => WORK[x])
        if (id) setWork({ id, title: WORK[id].title })
      })
      .catch(() => {}) // le geste reste dans l'onglet Actions
  }, [client])
  const home = (h) => tradeHome({ ...h, companyId, apps: appsOf(h.data), work, hiring, onClose })
  return (
    <TabletShell label="Tablette de l’entreprise" load={load} sections={sections} home={home} icon={iconFor(theme)} client={client} start={start} theme={theme} onClose={onClose}>
      {({ open, show, ...app }) => {
        const { data, preset, run } = app
        const common = { ...app, companyId }
        return (
          <>
            {open === 'catalogue' && <TradeCatalogue {...common} onSell={(id) => show('sale', id)} />}
            {open === 'stock' && <StockApp key={preset} {...common} onBuy={(id) => show('suppliers', id)} />}
            {open === 'suppliers' && <SuppliersApp key={preset} {...common} />}
            {open === 'requests' && <RequestsApp {...common} />}
            {open === 'sale' && <SaleApp key={preset} {...common} />}
            {open === 'billing' && <BillingApp companyId={companyId} run={run} />}
            {open === 'buckme' && data.buckme && <BuckmeApp companyId={companyId} run={run} />}
            {open === 'customs' && <CustomsApp {...common} />}
            {open === 'tools' && <ToolsApp {...common} />}
            {open === 'prices' && <PricesApp {...common} />}
            {TAXI_APPS.includes(open) && (
              <Suspense fallback={<p className="dt-note">Chargement…</p>}>
                <TaxiApps app={open} show={show} {...common} />
              </Suspense>
            )}
            {POLICE_APPS.includes(open) && (
              <Suspense fallback={<p className="dt-note">Chargement…</p>}>
                <PoliceApps key={`${open}-${preset}`} app={open} show={show} onClose={onClose} {...common} />
              </Suspense>
            )}
            {GOV_APPS.includes(open) && (
              <Suspense fallback={<p className="dt-note">Chargement…</p>}>
                <GovApps key={open} app={open} run={run} />
              </Suspense>
            )}
            {COURT_APPS.includes(open) && (
              <Suspense fallback={<p className="dt-note">Chargement…</p>}>
                <CourtApps key={open} app={open} run={run} />
              </Suspense>
            )}
            {LAWYER_APPS.includes(open) && (
              <Suspense fallback={<p className="dt-note">Chargement…</p>}>
                <LawyerApps key={open} app={open} run={run} />
              </Suspense>
            )}
            {open === 'cash' && data.me.isLead && (
              <CashApp companyId={companyId} run={run} read={tradeCash} move={tradeCashMove} text="L’argent des ventes, qui paie les fournisseurs" />
            )}
            {open === 'team' && data.me.isBoss && (
              <TeamApp data={data} run={run} set={(id, on) => tradeManager(companyId, id, on)} worker="Employé"
                note="Un responsable change le catalogue et les prix, commande chez les fournisseurs, répond aux commandes et voit la caisse. Les autres employés vendent au prix du catalogue." />
            )}
          </>
        )
      }}
    </TabletShell>
  )
}
