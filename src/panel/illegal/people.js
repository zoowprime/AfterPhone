import { illegalPeople } from '../panelApi'

// Recherche d'un joueur par son nom RP, pour BuyerField (../tablet/ui.jsx)
export const findPeople = (name) => illegalPeople(name).then((d) => ({ players: d.people.map((p) => ({ id: p.id, rpName: p.name })) }))
