import { staffCatalogue } from '../panelApi'

// Le vrai catalogue (lecture seule), chargé une fois : noms, icônes et poids des objets donnés en entraînement
let loading = null
export const itemsForTraining = () => {
  loading ||= staffCatalogue().then((d) => d.items).catch((e) => {
    loading = null
    throw e
  })
  return loading
}
