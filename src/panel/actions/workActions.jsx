import Kitchen from '../fastfood/Kitchen'
import FarmSpace from '../farm/FarmSpace'
import Laboratory from '../hospital/Laboratory'
import { MetalWork } from '../metal/MetalSpace'
import SurgeryPanel from './SurgeryPanel'
import WorkshopPanel from './WorkshopPanel'
import '../hospital/Hospital.css'

/* =========================================
   ÉCRANS DE PRODUCTION, un par action de workList.js
   La gestion (équipe, stock, ventes, prix) reste dans Métiers.
   Chaque écran reçoit { companyId, onToast, params }.
   ========================================= */

const Lab = (props) => (
  <div className="pn-hosp">
    <Laboratory {...props} />
  </div>
)

const SCREENS = {
  surgery: SurgeryPanel,
  lab: Lab,
  fields: (props) => <FarmSpace {...props} view="fields" />,
  livestock: (props) => <FarmSpace {...props} view="livestock" />,
  compost: (props) => <FarmSpace {...props} view="compost" />,
  kitchen: Kitchen,
  metal: MetalWork,
  workshop: WorkshopPanel,
}

export default function WorkScreen({ id, ...props }) {
  const Screen = SCREENS[id]
  return <Screen {...props} />
}
