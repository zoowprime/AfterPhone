import { useEffect, useState } from 'react'
import { Avatar } from './ContactPages'
import { KeypadGrid } from './PhoneTabs'
import { contactName, findContactByNumber } from './phoneService'
import * as calls from './callService'
import {
  AddPersonIcon,
  ContactsIcon,
  KeypadIcon,
  MicOffIcon,
  PauseIcon,
  PhoneIcon,
  SpeakerIcon,
} from './PhoneIcons'

const formatDuration = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

/* =========================================
   ÉCRAN D'APPEL (voix seulement, pas de vidéo)
   Affiché par CallOverlay au-dessus de tout le téléphone.
   L'état de l'appel vient de callService.js (appel réel entre joueurs).
   ========================================= */

function CallScreen({ call, onClosed, onNotify }) {
  const contact = findContactByNumber(call.number)
  const photo = call.picture || contact?.photo
  const [now, setNow] = useState(Date.now())
  const [speaker, setSpeaker] = useState(false)
  const [showKeypad, setShowKeypad] = useState(false)
  const [tones, setTones] = useState('')
  const [closing, setClosing] = useState(false)

  // Chrono pendant l'appel
  useEffect(() => {
    if (call.status !== 'active') return undefined
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [call.status])

  // « Appel terminé » reste affiché un instant, puis l'écran se referme
  useEffect(() => {
    if (call.status !== 'ended') return undefined
    const id = setTimeout(() => setClosing(true), 1100)
    return () => clearTimeout(id)
  }, [call.status])

  const seconds = call.answeredAt ? Math.max(0, Math.floor((now - call.answeredAt) / 1000)) : 0
  const ringing = call.status === 'ringing'
  const statusText = {
    dialing: 'Mobile · appel…',
    calling: 'Mobile · appel…',
    ringing: call.service ? `Appel pour ${call.service.name} (${call.service.number})` : 'Appel entrant…',
    connecting: 'Connexion…',
    ended: call.endedText || 'Appel terminé',
  }[call.status] || (call.onHold ? 'En attente' : formatDuration(seconds))

  return (
    <div
      className={`ph-call ${closing ? 'is-closing' : ''}`}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && closing) onClosed()
      }}
    >
      {photo && (
        <div className="ph-call-backdrop" style={{ backgroundImage: `url(${photo})` }} />
      )}

      <div className="ph-call-top">
        {(photo || contact?.service) && !showKeypad && <Avatar contact={contact} picture={call.picture} size={72} />}
        <h1 className="ph-call-name">{contact ? contactName(contact) : call.number}</h1>
        <span className="ph-call-status">{showKeypad && tones ? tones : statusText}</span>
      </div>

      {ringing ? (
        <div className="ph-call-incoming-space" />
      ) : showKeypad ? (
        <div className="ph-call-keypad">
          <KeypadGrid dark onKey={(k) => setTones((t) => (t + k).slice(-16))} />
        </div>
      ) : (
        /* Panneau de 6 boutons (la vidéo est remplacée par « attente ») */
        <div className="ph-call-panel">
          <CallButton label="Haut-parleur" active={speaker} onClick={() => setSpeaker((v) => !v)}>
            <SpeakerIcon size={24} />
          </CallButton>
          <CallButton label="Silence" active={call.muted} onClick={calls.toggleMute}>
            <MicOffIcon size={24} />
          </CallButton>
          <CallButton
            label="Attente"
            active={call.onHold}
            disabled={call.status !== 'active'}
            onClick={calls.toggleHold}
          >
            <PauseIcon size={24} />
          </CallButton>
          <CallButton label="Ajouter" dim onClick={() => onNotify('Les appels à plusieurs ne sont pas disponibles')}>
            <AddPersonIcon size={24} />
          </CallButton>
          <CallButton label="Clavier" onClick={() => setShowKeypad(true)}>
            <KeypadIcon size={22} />
          </CallButton>
          <CallButton label="Contacts" dim onClick={() => onNotify('Disponible après la fin de l’appel')}>
            <ContactsIcon size={24} />
          </CallButton>
        </div>
      )}

      {ringing ? (
        <div className="ph-call-answer-row">
          <button type="button" className="ph-call-round is-decline" onClick={() => calls.hangUp()}>
            <span className="ph-hangup">
              <PhoneIcon size={34} />
            </span>
            <span>Refuser</span>
          </button>
          <button type="button" className="ph-call-round is-accept" onClick={calls.answer}>
            <span className="ph-accept">
              <PhoneIcon size={34} />
            </span>
            <span>Accepter</span>
          </button>
        </div>
      ) : (
        <div className="ph-call-bottom">
          <span />
          <button
            type="button"
            className="ph-hangup"
            onClick={() => calls.hangUp()}
            disabled={call.status === 'ended'}
            aria-label="Raccrocher"
          >
            <PhoneIcon size={36} />
          </button>
          {showKeypad ? (
            <button type="button" className="ph-call-hide" onClick={() => setShowKeypad(false)}>
              Masquer
            </button>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  )
}

// dim = bouton grisé (fonction non disponible)
function CallButton({ label, active, dim, disabled, onClick, children }) {
  return (
    <button
      type="button"
      className={`ph-call-btn ${active ? 'is-active' : ''} ${dim ? 'is-dim' : ''}`}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="ph-call-btn-circle">{children}</span>
      <span className="ph-call-btn-label">{label}</span>
    </button>
  )
}

export default CallScreen
