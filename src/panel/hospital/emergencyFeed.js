import { createContext, useContext } from 'react'

/* =========================================
   URGENCES EN DIRECT (équipe de l'hôpital)
   useEmergencies(), n'importe où dans le panel, sans appel au serveur :
     list     urgences en cours : { id, x, y, place, at, expiresAt, takenBy, name }
     waiting  nombre d'urgences que personne n'a prises en charge
     woken    derniers réveils avec leurs indices · canWake  mon poste permet de réveiller
     script   geste proposé pour réveiller quelqu'un · now()  heure du serveur
   Vient de usePanelLive (AfterBot src/hospital/coma.js) ; Panel.jsx le distribue.
   ========================================= */

export const EmergencyContext = createContext(null)

const NONE = { list: [], waiting: 0, woken: [], canWake: false, script: '', now: () => Date.now() }

export const feedOf = (live) =>
  live.emergencies ? { ...live.emergencies, waiting: live.emergencies.list.filter((e) => !e.takenBy).length, now: live.now } : NONE

export const useEmergencies = () => useContext(EmergencyContext) || NONE
