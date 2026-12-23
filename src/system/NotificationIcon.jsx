import { useState } from 'react'
import { findContactByNumber } from '../apps/Phone/phoneService'

/* =========================================
   IMAGE D'UNE NOTIFICATION
   La photo de profil ou le Memoji de la personne, avec la petite icône de
   l'app dans le coin. Sinon la photo du contact, sinon l'icône de l'app.
   ========================================= */

function NotificationIcon({ item, app }) {
  const [broken, setBroken] = useState(false)
  const contactPhoto = item.from ? findContactByNumber(item.from)?.photo : null
  const picture = (!broken && item.avatar) || contactPhoto
  if (!picture) return <img className="notif-app-icon" src={app?.icon} alt="" draggable="false" />
  return (
    <span className="notif-person">
      <img className="notif-person-photo" src={picture} alt="" draggable="false" onError={() => setBroken(true)} />
      <img className="notif-person-app" src={app?.icon} alt="" draggable="false" />
    </span>
  )
}

export default NotificationIcon
