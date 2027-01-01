// Menus du panel : cartes de l'accueil, barre de vignettes et bandeau des pages (dossier nav/)
// - text : petite phrase du bandeau
// - art : image (public/portal/<art>.webp, et son décor <art>-fond.webp) ; tone : couleur du menu
// - frame : cadrage. --wh, --wx : taille et place du personnage dans la carte ; --fh, --fx, --ft : son visage dans la vignette
export const PAGES = [
  { id: 'home', label: 'Accueil', icon: 'home', text: 'Ton personnage en un coup d’œil.' },
  { id: 'inventory', label: 'Inventaire', icon: 'bag', text: 'Ce que tu portes sur toi', art: 'candidature', tone: '#ff6b9d', frame: { '--wh': '122%', '--wx': '-46%', '--fx': '-43%' } },
  { id: 'jobs', label: 'Métiers', icon: 'briefcase', text: 'Ton travail et les entreprises', art: 'entreprise', tone: '#ff9753', frame: { '--wh': '126%', '--fx': '-52%' } },
  { id: 'actions', label: 'Actions', icon: 'bolt', text: 'ATM, soins et chat RP', art: 'illegal', tone: '#f8c330', frame: { '--wh': '126%', '--fx': '-52%' } },
  { id: 'map', label: 'Carte', icon: 'map', text: 'Leonida, ses quartiers et ses entreprises', art: 'general', tone: '#2ad6c1', frame: { '--wh': '126%', '--fx': '-48%' } },
  { id: 'wiki', label: 'Wiki', icon: 'book', text: 'Règlement, lore et dossiers', art: 'lore', tone: '#8890f5', frame: { '--wh': '88%', '--wx': '-46%', '--fh': '215%', '--fx': '-25%', '--ft': '-32%' } },
  { id: 'staff', label: 'Staff', icon: 'shield', text: 'Les outils de l’équipe After Story', art: 'police', tone: '#5ca9f9', frame: { '--wh': '122%', '--fx': '-50%' } },
]

// Ces deux menus ouvrent un appareil par-dessus le panel, pas une page
export const DEVICES = {
  phone: { id: 'phone', label: 'Téléphone', icon: 'phone', art: 'lexique', tone: '#48d882', frame: { '--wh': '126%', '--fx': '-36%' } },
  pad: { id: 'pad', label: 'AfterPad', icon: 'pad', art: 'civil', tone: '#ad93fa', frame: { '--wh': '122%', '--wx': '-56%', '--fx': '-57%' } },
}

// Menus dans l'ordre de l'accueil : les pages, le téléphone, l'AfterPad (s'il existe), puis le Staff
export function menusFor({ staff, pad }) {
  const pages = PAGES.filter((p) => p.id !== 'home' && p.id !== 'staff')
  return [...pages, DEVICES.phone, pad && DEVICES.pad, staff && PAGES.find((p) => p.id === 'staff')].filter(Boolean)
}

// Menus RP, fermés hors session (le serveur refuse aussi)
export const RP_IDS = ['inventory', 'jobs', 'actions']
