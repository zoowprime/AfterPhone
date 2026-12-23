import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Panel from './panel/Panel.jsx'
import OtherPhone from './system/OtherPhone.jsx'
import { isOtherPhone } from './system/handset'

// Écran principal : le panel After Story (le téléphone s'ouvre depuis le panel).
// ?phone=<n° d'appareil> : le téléphone d'un autre joueur, dans la fenêtre ouverte par le panel.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isOtherPhone ? <OtherPhone /> : <Panel />}
  </StrictMode>,
)
