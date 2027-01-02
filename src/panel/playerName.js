import { createContext, useContext } from 'react'

/* Prénom du personnage connecté, pour lui dire bonjour (accueil des tablettes). Vient de Panel.jsx. */
export const PlayerNameContext = createContext('')
export const useFirstName = () => useContext(PlayerNameContext).split(' ')[0] || ''
