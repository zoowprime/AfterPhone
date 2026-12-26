// Icônes dessinées à la main (SVG) pour l'app Téléphone.
// Elles prennent la couleur du texte (currentColor).

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

export const StarIcon = ({ filled, size = 26 }) => (
  <svg {...base} width={size} height={size} fill={filled ? 'currentColor' : 'none'}>
    <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8Z" />
  </svg>
)

export const ClockIcon = ({ size = 26 }) => (
  <svg {...base} width={size} height={size}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)

export const PersonCircleIcon = ({ size = 26 }) => (
  <svg {...base} width={size} height={size}>
    <circle cx="12" cy="12" r="9.5" />
    <circle cx="12" cy="10" r="3.2" />
    <path d="M6.2 18.4c1.3-2.2 3.4-3.2 5.8-3.2s4.5 1 5.8 3.2" />
  </svg>
)

export const KeypadIcon = ({ size = 26 }) => (
  <svg {...base} width={size} height={size} fill="currentColor" stroke="none">
    {[5, 12, 19].map((y) =>
      [5, 12, 19].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y - 1} r="2" />),
    )}
    <circle cx="12" cy="23" r="1.6" />
  </svg>
)

export const VoicemailIcon = ({ size = 26 }) => (
  <svg {...base} width={size} height={size}>
    <circle cx="6.5" cy="12" r="4" />
    <circle cx="17.5" cy="12" r="4" />
    <path d="M6.5 16h11" />
  </svg>
)

export const PhoneIcon = ({ size = 24 }) => (
  <svg {...base} width={size} height={size} fill="currentColor" stroke="none">
    <path d="M6.6 3.2c.6-.5 1.5-.4 2 .2l2 2.6c.5.6.4 1.5-.1 2l-1.3 1.2c-.3.3-.4.8-.2 1.2.9 1.8 2.4 3.4 4.3 4.4.4.2.9.1 1.2-.2l1.2-1.3c.5-.6 1.4-.6 2-.1l2.6 2c.6.5.7 1.4.2 2l-1.3 1.6c-.8 1-2.2 1.4-3.4 1-5.4-1.6-9.4-5.6-11-11-.4-1.2 0-2.6 1-3.4Z" />
  </svg>
)

export const MessageIcon = ({ size = 22 }) => (
  <svg {...base} width={size} height={size} fill="currentColor" stroke="none">
    <path d="M12 3.5c5 0 9 3.3 9 7.5s-4 7.5-9 7.5c-1 0-2-.1-2.9-.4L4.5 20.5l1.2-3.6C4 15.5 3 13.4 3 11c0-4.2 4-7.5 9-7.5Z" />
  </svg>
)

export const MailIcon = ({ size = 22 }) => (
  <svg {...base} width={size} height={size}>
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="m4 7 8 6 8-6" />
  </svg>
)

export const InfoIcon = ({ size = 22 }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.7">
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 11v6" />
    <circle cx="12" cy="7.6" r=".6" fill="currentColor" />
  </svg>
)

export const SearchIcon = ({ size = 16 }) => (
  <svg {...base} width={size} height={size} strokeWidth="2.4">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m20 20-4.8-4.8" />
  </svg>
)

export const PlusIcon = ({ size = 24 }) => (
  <svg {...base} width={size} height={size} strokeWidth="2.4">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const ChevronLeftIcon = ({ size = 20 }) => (
  <svg {...base} width={size} height={size} strokeWidth="2.8">
    <path d="M15 4 7 12l8 8" />
  </svg>
)

export const SpeakerIcon = ({ size = 30 }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.8">
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z" fill="currentColor" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </svg>
)

export const MicOffIcon = ({ size = 30 }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.8">
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 4l16 16" />
  </svg>
)

export const AddPersonIcon = ({ size = 30 }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.8">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const PauseIcon = ({ size = 30 }) => (
  <svg {...base} width={size} height={size} fill="currentColor" stroke="none">
    <rect x="6" y="4.5" width="4" height="15" rx="1.2" />
    <rect x="14" y="4.5" width="4" height="15" rx="1.2" />
  </svg>
)

export const ShareIcon = ({ size = 22 }) => (
  <svg {...base} width={size} height={size}>
    <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
    <path d="M8 10.5H6.5a1.5 1.5 0 0 0-1.5 1.5v7a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" />
  </svg>
)

export const ChevronRightIcon = ({ size = 16 }) => (
  <svg {...base} width={size} height={size} strokeWidth="2.6">
    <path d="m9 4 8 8-8 8" />
  </svg>
)

export const ContactsIcon =({ size = 30 }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.8">
    <circle cx="12" cy="8.5" r="3.5" fill="currentColor" />
    <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5Z" fill="currentColor" />
  </svg>
)

export const AirDropIcon = ({ size = 22 }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.8">
    <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    <path d="M8.5 15.5a5 5 0 1 1 7 0M5.6 18.4a9 9 0 1 1 12.8 0" />
  </svg>
)

export const DeleteDigitIcon = ({ size = 30 }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.6">
    <path d="M8.5 5.5H20a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H8.5L2.5 12Z" fill="currentColor" stroke="none" />
    <path d="m11 9 6 6m0-6-6 6" stroke="#fff" />
  </svg>
)

export const CameraIcon = ({ size = 22 }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.8">
    <path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
)

export const OutgoingIcon = ({ size = 13 }) => (
  <svg {...base} width={size} height={size} strokeWidth="2.4">
    <path d="M7 17 17 7M9 7h8v8" />
  </svg>
)

/* Écussons des numéros de service : police (bouclier) et médecins (croix) */
export const ServiceIcon = ({ service, size = 24 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
    {service === 'hospital' ? (
      <path d="M9.2 3.5h5.6v5.7h5.7v5.6h-5.7v5.7H9.2v-5.7H3.5V9.2h5.7z" />
    ) : (
      <path d="M12 2.2 20 5v6.3c0 5-3.3 8.7-8 10.5-4.7-1.8-8-5.5-8-10.5V5zm0 4.6-1.4 2.9-3.2.4 2.3 2.2-.6 3.1L12 13.9l2.9 1.5-.6-3.1 2.3-2.2-3.2-.4z" fillRule="evenodd" />
    )}
  </svg>
)
