import imperialLogo from '../../assets/buckmeimperial/buckmeimperial-logo.png'
import proLogo from '../../assets/buckmepro/buckmepro-logo.png'

/* App « Buckme » des tablettes (écran : BuckmeApp.jsx). Elle n'existe que si le compte de
   l'entreprise est ouvert et que la banque y a donné accès au joueur : le serveur envoie alors
   buckme { plan: 'pro' | 'corporate' } (AfterBot src/trade/account.js). */

export const BUCKME_LOGOS = { pro: proLogo, corporate: imperialLogo }

// À ajouter aux apps d'une tablette : [] ou [l'app]
export const buckmeApps = (data) => (data.buckme
  ? [{ id: 'buckme', group: 'Direction', label: data.buckme.plan === 'pro' ? 'Buckme Pro' : 'Imperial', tone: `is-buckme-${data.buckme.plan}`, icon: <image href={BUCKME_LOGOS[data.buckme.plan]} x="-0.5" y="-0.5" width="25" height="25" /> }]
  : [])
