import { createContext, useContext } from 'react'

/* Ce que chaque page staff peut demander au cadre (StaffPage.jsx) :
   staff, can     grade et droits
   go(page, at)   ouvrir une page ; at : { player, company, start, hit, game }
   act(id, at)    lancer une action (staffMap.js) ; sans joueur ni entreprise, on le demande d'abord
   toast(text)    message en haut de l'écran
   route          la page ouverte et ce qu'elle doit montrer
   training, train(on)   mode entraînement */
export const StaffContext = createContext(null)
export const useStaff = () => useContext(StaffContext)
