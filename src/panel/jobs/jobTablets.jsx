import DealershipTablet, { DEALER_APPS } from '../dealership/Tablet'
import AgencyTablet, { AGENCY_APPS } from '../realestate/Tablet'
import TradeTablet from '../tablet/TradeTablet'
import { tradeApp } from '../tablet/tradeApps'

/* La tablette de chaque métier : la concession et l'agence ont la leur, les autres partagent TradeTablet.
   start : id de l'app à ouvrir tout de suite (sinon l'accueil de la tablette). */

const OWN = {
  dealership: { Tablet: DealershipTablet, apps: DEALER_APPS },
  realestate: { Tablet: AgencyTablet, apps: AGENCY_APPS },
}

export const tabletApp = (sector, id) => (OWN[sector] ? OWN[sector].apps.find((a) => a.id === id) : tradeApp(id))

export function CompanyTablet({ sector, ...props }) {
  const Tablet = OWN[sector]?.Tablet || TradeTablet
  return <Tablet theme={sector} {...props} />
}
