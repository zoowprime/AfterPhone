import { useEffect, useRef, useState } from 'react'
import { Avatar } from './ContactPages'
import { KeypadGrid } from './PhoneTabs'
import { addRecent, contactName, findContactByNumber, startCall } from './phoneService'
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
   ÉCRAN D'APPEL (audio seulement, pas de vidéo)
   SIMULÉ : l'appel « décroche » tout seul après
   quelques secondes, en attendant le serveur.
   ========================================= */

function CallScreen({ number, onEnded, onNotify }) {
  const contact = findContactByNumber(number)
  const [status, setStatus] = useState('calling') // calling | active | ended
  const [seconds, setSeconds] = useState(0)
  const [speaker, setSpeaker] = useState(false)
  const [muted, setMuted] = useState(false)
  const [onHold, setOnHold] = useState(false)
  const [showKeypad, setShowKeypad] = useState(false)
  const [tones, setTones] = useState('')
  const [closing, setClosing] = useState(false)
  const sessionRef = useRef(null)
  const secondsRef = useRef(0)

  useEffect(() => {
    sessionRef.current = startCall(number, { onAnswered: () => setStatus('active') })
    return () => sessionRef.current?.hangUp()
  }, [number])

  useEffect(() => {
    if (status !== 'active') return undefined
    const id = setInterval(() => {
      secondsRef.current += 1
      setSeconds(secondsRef.current)
    }, 1000)
    return () => clearInterval(id)
  }, [status])

  const hangUp = () => {
    if (status === 'ended') return
    sessionRef.current?.hangUp()
    addRecent({ number, direction: 'out', duration: secondsRef.current })
    setStatus('ended')
    // Petite pause « Appel terminé » puis l'écran se referme
    setTimeout(() => setClosing(true), 700)
  }

  const statusText =
    status === 'calling'
      ? 'Mobile · appel…'
      : status === 'ended'
        ? 'Appel terminé'
        : onHold
          ? 'En attente'
          : formatDuration(seconds)

  return (
    <div
      className={`ph-call ${closing ? 'is-closing' : ''}`}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && closing) onEnded()
      }}
    >
      {contact?.photo && (
        <div className="ph-call-backdrop" style={{ backgroundImage: `url(${contact.photo})` }} />
      )}

      <div className="ph-call-top">
        {contact?.photo && !showKeypad && <Avatar contact={contact} size={72} />}
        <h1 className="ph-call-name">{contact ? contactName(contact) : number}</h1>
        <span className="ph-call-status">
          {showKeypad && tones ? tones : statusText}
        </span>
      </div>

      {showKeypad ? (
        <div className="ph-call-keypad">
          <KeypadGrid dark onKey={(k) => setTones((t) => (t + k).slice(-16))} />
        </div>
      ) : (
        /* Panneau de 6 boutons (la vidéo est remplacée par « attente ») */
        <div className="ph-call-panel">
          <CallButton label="Haut-parleur" active={speaker} onClick={() => setSpeaker((v) => !v)}>
            <SpeakerIcon size={24} />
          </CallButton>
          <CallButton label="Silence" active={muted} onClick={() => setMuted((v) => !v)}>
            <MicOffIcon size={24} />
          </CallButton>
          <CallButton
            label="Attente"
            active={onHold}
            disabled={status !== 'active'}
            onClick={() => setOnHold((v) => !v)}
          >
            <PauseIcon size={24} />
          </CallButton>
          <CallButton
            label="Ajouter"
            dim
            onClick={() => onNotify("L'appel à plusieurs arrivera avec le serveur")}
          >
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

      <div className="ph-call-bottom">
        <span />
        <button
          type="button"
          className="ph-hangup"
          onClick={hangUp}
          disabled={status === 'ended'}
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
    </div>
  )
}

// dim = bouton grisé (fonction qui arrivera avec le serveur)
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
