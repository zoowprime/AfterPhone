import { useEffect, useState } from 'react'
import Banner from '../nav/Banner'
import { Icon } from '../icons'
import { actionsAccess } from '../panelApi'
import AtmMachine from './AtmMachine'
import CardsPanel from './CardsPanel'
import CarePanel from './CarePanel'
import ComaPanel from './ComaPanel'
import CraftPanel from './CraftPanel'
import FriskPanel from './FriskPanel'
import RpChat from './RpChat'
import ContactsPanel from '../heist/ContactsPanel'
import GovernmentPanel from '../government/GovernmentPanel'
import JusticePanel from '../justice/JusticePanel'
import HeistPanel from '../heist/HeistPanel'
import WorkScreen from './workActions'
import PropertiesPanel from '../realestate/PropertiesPanel'
import VehiclesPanel from '../vehicles/VehiclesPanel'
import { WORK } from './workList'
import '../staff/StaffPage.css'
import '../jobs/JobsPage.css'
import './ActionsPage.css'

/* =========================================
   ONGLET ACTIONS : tout ce que mon personnage fait
   - Actions RP : le chat /me et /do, toujours visible à côté des cartes.
   - En ville : pour tout le monde (véhicules, propriétés, fouille, coma, ATM, carte bancaire, gouvernement, justice, braquage, contacts, soins).
   - Mon travail : la production de mon entreprise (hôpital, ferme, atelier…).
   - Illégal : la fabrication de ma faction, avec une tablette sur soi.
   Le serveur dit ce que j'ai le droit de voir (AfterBot src/actions/access.js).
   target : action à ouvrir directement (voir panelNav.js).
   ========================================= */

const CITY = {
  vehicles: { icon: 'car', title: 'Mes véhicules', text: 'Ouvre et ferme ton coffre, range ou reprends tes affaires.' },
  properties: { icon: 'home', title: 'Mes propriétés', text: 'Range tes affaires, fais faire des clés, suis ton loyer.' },
  frisk: { icon: 'search', title: 'Fouiller un joueur', text: 'Demande à voir son inventaire. Il peut refuser.' },
  coma: { icon: 'bed', title: 'Mettre dans le coma', text: 'Place l’endroit sur la carte, choisis le joueur et la raison. Les médecins sont prévenus.' },
  atm: { icon: 'cash', title: 'ATM Buckme', text: 'Consulte tes comptes, retire ou dépose du liquide avec ton code ATM.' },
  card: { icon: 'card', title: 'Carte bancaire', text: 'Paie par carte, retire du liquide, vois tes plafonds.' },
  government: { icon: 'building', title: 'Gouvernement', text: 'Lis les lois, vote aux élections, demande une licence d’entreprise.' },
  justice: { icon: 'gavel', title: 'Justice', text: 'Porte plainte, suis tes affaires, regarde les audiences en direct, trouve un avocat.' },
  heist: { icon: 'target', title: 'Braquage', text: 'Banques, bijouteries, épiceries. Une arme de poing sur toi, et sur place en jeu.' },
  contacts: { icon: 'call', title: 'Contacts', text: 'Tito donne des maisons à cambrioler, Marla des véhicules à voler. Leur numéro s’achète en RP.' },
  care: { icon: 'medical', title: 'Soins et factures', text: 'Paie tes factures d’hôpital et retrouve tes ordonnances.' },
}
const CRAFT = { icon: 'wrench', title: 'Fabrication', text: 'Transforme les matières de ta faction sur l’établi.' }

function Group({ title, note, items, onOpen }) {
  return (
    <section>
      <h2 className="pn-actions-group">
        {title}
        {note && <small>{note}</small>}
      </h2>
      <div className="pn-job-grid pn-actions-grid">
        {items.map(([id, a]) => (
          <button key={id} type="button" className="pn-job-card" onClick={() => onOpen(id)}>
            <span className="pn-tile-icon">
              <Icon name={a.icon} size={24} />
            </span>
            <span>
              <strong>{a.title}</strong>
              <small>{a.text}</small>
            </span>
            <Icon name="chevron" size={18} />
          </button>
        ))}
      </div>
    </section>
  )
}

export default function ActionsPage({ live, target, onCashChange, onToast }) {
  const [open, setOpen] = useState(target && target.id !== 'rp' ? target.id : null)
  const [access, setAccess] = useState(null)
  const [error, setError] = useState('')
  const params = target && target.id === open ? target.params : null

  // Relu à chaque retour sur la liste (embauche, tablette donnée…)
  useEffect(() => {
    if (open && access) return
    actionsAccess()
      .then((a) => {
        setAccess(a)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const back = () => {
    setOpen(null)
    window.scrollTo({ top: 0 })
  }
  const show = (id) => {
    setOpen(id)
    window.scrollTo({ top: 0 })
  }

  const work = access?.work
  const workItems = (work?.actions || []).filter((id) => WORK[id]).map((id) => [id, WORK[id]])

  if (open) {
    const job = WORK[open]
    const allowed = CITY[open] || (open === 'craft' ? access?.illegal : work?.actions.includes(open))
    const head = job || (open === 'craft' ? CRAFT : open === 'vehicles' && !params?.vehicleId ? CITY.vehicles : open === 'properties' && !params?.propertyId ? CITY.properties : ['heist', 'contacts', 'coma', 'government', 'justice'].includes(open) ? CITY[open] : null)
    return (
      <section className="pn-page pn-staff pn-jobs pn-actions">
        <button type="button" className="pn-mini pn-job-back" onClick={back}>
          <span className="pn-job-back-arrow">
            <Icon name="chevron" size={16} />
          </span>{' '}
          Actions
        </button>
        {head && (
          <header className="pn-page-head">
            <h1 className="pn-title pn-title-sm">
              <Icon name={head.icon} size={28} />
              {head.title}
            </h1>
          </header>
        )}
        {!allowed && !access && !error && <p className="pn-loading">Vérification de tes accès…</p>}
        {!allowed && (access || error) && (
          <div className="pn-notice">
            <p>{error || (open === 'craft' ? 'Il te faut une tablette sur toi et une faction qui a un business.' : 'Ton poste ne permet pas cette action.')}</p>
          </div>
        )}
        {open === 'vehicles' && <VehiclesPanel key={target?.n} params={params} onToast={onToast} />}
        {open === 'properties' && <PropertiesPanel key={target?.n} params={params} onToast={onToast} />}
        {open === 'frisk' && <FriskPanel live={live} onToast={onToast} />}
        {open === 'coma' && <ComaPanel onToast={onToast} />}
        {open === 'government' && <GovernmentPanel params={params} onToast={onToast} />}
        {open === 'justice' && <JusticePanel key={target?.n} params={params} onToast={onToast} />}
        {open === 'atm' && <AtmMachine onQuit={back} onCashChange={onCashChange} />}
        {open === 'card' && <CardsPanel onCashChange={onCashChange} />}
        {open === 'care' && <CarePanel />}
        {open === 'heist' && <HeistPanel onToast={onToast} onCashChange={onCashChange} />}
        {open === 'contacts' && <ContactsPanel onToast={onToast} onCashChange={onCashChange} />}
        {open === 'craft' && allowed && <CraftPanel onToast={onToast} params={params} />}
        {job && allowed && <WorkScreen id={open} companyId={work.id} onToast={onToast} params={params} />}
      </section>
    )
  }

  return (
    <section className="pn-page pn-staff pn-jobs pn-actions">
      <Banner id="actions" />
      <div className="pn-actions-layout">
        <RpChat live={live} target={target?.id === 'rp' ? target.params.target : null} />
        <div className="pn-actions-lists">
          {live.frisk?.role === 'by' && (
            <div className="pn-notice">
              <p>{live.frisk.status === 'open' ? `Tu fouilles ${live.frisk.other}.` : `${live.frisk.other} n’a pas encore répondu à ta demande de fouille.`}</p>
              <button type="button" className="pn-mini" onClick={() => show('frisk')}>
                Voir la fouille
              </button>
            </div>
          )}
          {workItems.length > 0 && <Group title="Mon travail" note={work.name} items={workItems} onOpen={show} />}
          {access?.illegal && <Group title="Illégal" note={`${access.illegal.faction}, ${access.illegal.business}`} items={[['craft', CRAFT]]} onOpen={show} />}
          <Group title="En ville" items={Object.entries(CITY)} onOpen={show} />
          {error && <p className="pn-dialog-error">{error}</p>}
        </div>
      </div>
    </section>
  )
}
