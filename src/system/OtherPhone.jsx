import { useEffect, useState } from 'react'
import { checkSession } from './api'
import { reportPhoneGone } from './handset'

// Téléphone d'un autre joueur ou AfterPad (Screen), seul dans sa fenêtre ouverte par le panel.
// Ses données sont chargées avant d'afficher l'écran.
function OtherPhone({ Screen }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    checkSession()
      .then((state) => (state === 'in' ? setReady(true) : reportPhoneGone('Tu n’es plus connecté.')))
      .catch((error) => reportPhoneGone(error.message))
  }, [])
  return ready ? <Screen /> : null
}

export default OtherPhone
