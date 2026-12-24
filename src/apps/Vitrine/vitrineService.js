import { apiFetch } from '../../system/api'

/* =========================================
   VITRINE — LIAISON AVEC LE SERVEUR
   Tout vient d'AfterBot (src/vitrine/) : catalogues, prix, droits et commandes sont
   ceux des tablettes d'entreprise. Rien n'est gardé dans le téléphone.
   Les prix sont en dollars ; les soldes (Buckme, caisse) en centimes.
   ========================================= */

const post = (path, body = {}) => apiFetch(`/vitrine${path}`, { method: 'POST', body })

// { companies, orders, wallet, works }
export const loadHome = () => apiFetch('/vitrine')
export const loadCatalogue = (companyId) => apiFetch(`/vitrine/companies/${Number(companyId)}`)
export const sendOrder = (companyId, body) => post(`/companies/${Number(companyId)}/order`, body)
export const cancelOrder = (id) => post(`/orders/${Number(id)}/cancel`)
export const payOrder = (id) => post(`/orders/${Number(id)}/pay`)

// Acheter pour son entreprise : { work } (null sans entreprise)
export const loadWork = () => apiFetch('/vitrine/work')
export const sendWorkOrder = (body) => post('/work/order', body)
export const cancelWorkOrder = (id) => post(`/work/orders/${Number(id)}/cancel`)

export const usd = (dollars) => `${Number(dollars || 0).toLocaleString('fr-FR')} $`
export const count = (n) => Number(n || 0).toLocaleString('fr-FR')
export const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const when = (ms) => new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const plural = (n, word) => `${count(n)} ${word}${n > 1 ? 's' : ''}`
