import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Panel from './panel/Panel.jsx'

// Écran principal : le panel After Story (le téléphone s'ouvre depuis le panel)
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Panel />
  </StrictMode>,
)
