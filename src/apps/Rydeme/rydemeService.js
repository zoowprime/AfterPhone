import { apiFetch } from '../../system/api'

/* =========================================
   RYDEME — LIAISON AVEC LE SERVEUR
   Tout vient d'AfterBot (src/taxi/) : distances par la route, prix, chauffeurs, courses.
   Rien n'est gardé dans le téléphone. Prix en dollars, solde Buckme en centimes.
   ========================================= */

const post = (path, body = {}) => apiFetch(`/taxi${path}`, { method: 'POST', body })

// { company, drivers, fares, ride, past, wallet, noteMax }
export const loadHome = () => apiFetch('/taxi')
export const askPrice = (trip) => post('/quote', trip)
export const orderRide = (body) => post('/rides', body)
export const cancelRide = (id) => post(`/rides/${Number(id)}/cancel`)
export const payRide = (id) => post(`/rides/${Number(id)}/pay`)
export const rateRide = (id, stars) => post(`/rides/${Number(id)}/rate`, { stars })

export const usd = (dollars) => `${Number(dollars || 0).toLocaleString('fr-FR')} $`
export const km = (meters) => `${(meters / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`
export const when = (ms) => new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
