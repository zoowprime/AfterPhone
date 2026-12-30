import { useEffect, useState } from 'react'
import Review from '../portal/Review'
import { loadPortal } from '../portal/portalApi'

// Candidatures et dossiers dans l'onglet Staff : le même écran que dans le Wiki
export default function StaffApplications({ onWaiting }) {
  const [portal, setPortal] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    loadPortal().then(setPortal).catch((e) => setError(e.message))
  }, [])
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!portal) return <p className="pn-loading">Chargement…</p>
  return (
    <div className="pn-review-tab">
      <Review forms={portal.forms} commentMax={portal.commentMax} onWaiting={onWaiting} />
    </div>
  )
}
