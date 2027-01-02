import { useEffect, useState } from 'react'
import { staffSectors } from '../panelApi'

/* Secteurs d'activité : icônes, choix « Classique », chargement de la liste (AfterBot src/company/sectors.js) */

// Icône d'un secteur quand on ne connaît que son id (onglet Métiers)
export const SECTOR_ICONS = {
  hospital: 'medical',
  farm: 'leaf',
  metallurgy: 'anvil',
  government: 'gavel',
  police: 'shield',
  justice: 'gavel',
  lawfirm: 'book',
  bank: 'bank',
  liquor: 'bottle',
  store247: 'bag',
  fastfood: 'food',
  gunshop: 'target',
  garage: 'wrench',
  dealership: 'car',
  realestate: 'key',
  taxi: 'taxi',
}
export const sectorIcon = (id) => SECTOR_ICONS[id] || 'briefcase'

export const CLASSIC = {
  id: '',
  name: 'Classique',
  icon: 'briefcase',
  description: 'Équipe, stock de 4 t et candidatures. Convient à tout commerce ou service.',
}

// Charge la liste une fois ; renvoie [] si le serveur ne répond pas
export function useSectors() {
  const [sectors, setSectors] = useState([])
  useEffect(() => {
    staffSectors()
      .then((d) => setSectors(d.sectors || []))
      .catch(() => setSectors([]))
  }, [])
  return sectors
}
