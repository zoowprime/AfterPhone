import { ICONS } from './tradeApps'

/* Le dessin du métier, en haut de sa tablette. Un métier sans dessin prend celui du bureau. */
const OWN = {
  hospital: <path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5V4z" />,
  police: <path d="M12 3.5 19.5 6v6c0 4.3-3 7.2-7.5 8.7-4.5-1.500-7.5-4.400-7.5-8.700V6L12 3.5z" />,
  farm: <path d="M5 19C5 10 10 5 19.5 4.5 20 14 15 19 8 18M5 20.5c1.5-5 4.5-8.5 9-10.5" />,
  metallurgy: <path d="M3.5 8H8v-1.5h12.5c-.5 3-2.5 4.8-5.5 5V15l2.5 4H7.5l2.5-4v-2.5C6.5 12.5 4 11 3.5 8z" />,
  fastfood: <path d="M4 10.5a8 6 0 0 1 16 0H4zM4 14h16M5 17.5h14a3 3 0 0 1-3 2.5H8a3 3 0 0 1-3-2.5z" />,
  store247: <path d="M5.5 8.5h13l1 11.5h-15l1-11.5zM8.8 11V7a3.2 3.2 0 0 1 6.4 0v4" />,
  liquor: <path d="M10 3.5h4v4.8c2 1 2.8 2.3 2.8 4.2v8H7.2v-8c0-1.9.8-3.2 2.8-4.2V3.5zM7.2 13.5h9.6" />,
  gunshop: <path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v4M12 18v4M2 12h4M18 12h4" />,
}
const SAME = { garage: 'tools', government: 'laws', justice: 'hearings', lawfirm: 'files', taxi: 'rides', dealership: 'customs', realestate: 'keys' }

export const iconFor = (sector) => OWN[sector] || ICONS[SAME[sector]] || ICONS.desk
