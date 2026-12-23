import { useEffect, useState } from 'react'
import App from '../App'
import { checkSession } from './api'
import { reportPhoneGone } from './handset'

// Téléphone d'un autre joueur, seul dans sa fenêtre (ouverte par le panel).
// Ses données sont chargées avant d'afficher l'écran.
function OtherPhone() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    checkSession()
      .then((state) => (state === 'in' ? setReady(true) : reportPhoneGone('Tu n’es plus connecté.')))
      .catch((error) => reportPhoneGone(error.message))
  }, [])
  return ready ? <App /> : null
}

export default OtherPhone
