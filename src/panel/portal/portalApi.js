import { panelFetch } from '../panelApi'

/* =========================================
   WIKI ET CANDIDATURES
   Adresses à part du panel : un arrivant (pas encore whitelisté) y a accès,
   et le règlement se lit même sans connexion.
   Les questions des formulaires viennent du bot (AfterBot src/applications/forms.js).
   ========================================= */

const call = (path, options) => panelFetch(path, { ...options, base: '/api/portal' })

export const loadPortal = () => call('/me')
export const loadRules = () => panelFetch('/rules', { base: '/api' })
export const sendApplication = (kind, answers) => call(`/applications/${kind}`, { method: 'POST', body: { answers } })
export const withdrawApplication = (id) => call(`/applications/${id}/withdraw`, { method: 'POST' })

export const staffApplications = (status) => call(`/staff?status=${status}`)
export const decideApplication = (id, accept, comment) => call(`/staff/${id}/decide`, { method: 'POST', body: { accept, comment } })
export const giveRoleBack = (id) => call(`/staff/${id}/role`, { method: 'POST' })

/* ---------- Hall of Fame (AfterBot src/hall/) : lecture pour tous, le reste à partir de modérateur ---------- */
const hall = (path, body) => panelFetch(`/hall${path}`, { base: '/api', ...(body && { method: 'POST', body }) })

export const loadHall = () => hall('')
export const saveLegend = (id, fields) => hall(id ? `/${id}` : '', fields)
export const sendLegendPhoto = async (id, dataUrl) => hall(`/${id}/photo`, await (await fetch(dataUrl)).blob())
export const removeLegendPhoto = (id) => hall(`/${id}/photo/remove`, {})
export const moveLegend = (id, up) => hall(`/${id}/move`, { up })
export const deleteLegend = (id) => hall(`/${id}/delete`, {})
