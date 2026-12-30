import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import Panel from './panel/Panel.jsx'
import OtherPhone from './system/OtherPhone.jsx'
import Pad from './pad/Pad.jsx'
import { isOtherPhone, isPad } from './system/handset'

// Écran principal : le panel After Story (le téléphone s'ouvre depuis le panel).
// ?phone=<n° d'appareil> : le téléphone d'un autre joueur, ?tablette=<n°> : un AfterPad,
// dans la fenêtre ouverte par le panel.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isPad ? <OtherPhone Screen={Pad} /> : isOtherPhone ? <OtherPhone Screen={App} /> : <Panel />}
  </StrictMode>,
)
