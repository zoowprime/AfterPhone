/* =========================================
   ÉCRAN D'APPEL PAR-DESSUS TOUT LE TÉLÉPHONE
   Affiché par App.jsx dès qu'un appel existe (sortant ou entrant),
   même si le téléphone est verrouillé ou une autre app ouverte.
   ========================================= */

import { useEffect, useState } from 'react'
import './Phone.css'
import CallScreen from './CallScreen'
import { dismissCall, getCall, subscribeCall } from './callService'

export default function CallOverlay({ onActiveChange }) {
  const [call, setCall] = useState(getCall)
  const [toast, setToast] = useState(null)

  useEffect(() => subscribeCall(() => setCall(getCall())), [])

  useEffect(() => {
    onActiveChange?.(Boolean(call))
  }, [call, onActiveChange])

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(id)
  }, [toast])

  if (!call) return null
  return (
    <div className="ph-app ph-call-layer">
      <CallScreen
        key={call.key}
        call={call}
        onClosed={dismissCall}
        onNotify={(text) => setToast({ text, id: Date.now() })}
      />
      {toast && (
        <div className="ph-toast" key={toast.id}>
          {toast.text}
        </div>
      )}
    </div>
  )
}
