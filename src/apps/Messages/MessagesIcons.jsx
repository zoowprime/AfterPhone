// Icônes propres à Messages (SVG dessinés à la main, couleur = currentColor).
// Les icônes communes (recherche, retour, téléphone…) viennent de Phone/PhoneIcons.

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

export const ComposeIcon = ({ size = 24 }) => (
  <svg {...base} width={size} height={size}>
    <path d="M20 13v5.5A2.5 2.5 0 0 1 17.5 21h-12A2.5 2.5 0 0 1 3 18.5v-12A2.5 2.5 0 0 1 5.5 4H11" />
    <path d="M17.6 3.4a2 2 0 0 1 2.9 2.9L12 14.8l-3.8.9.9-3.8Z" />
  </svg>
)

export const SendIcon = ({ size = 20 }) => (
  <svg {...base} width={size} height={size} fill="currentColor" stroke="none">
    <path d="M3.4 20.4 21 12.8c.8-.4.8-1.5 0-1.8L3.4 3.4c-.7-.3-1.4.3-1.2 1l1.9 6.4 8.4 1.2-8.4 1.2-1.9 6.4c-.2.7.5 1.3 1.2 1Z" />
  </svg>
)

export const SpotIcon = ({ size = 24 }) => (
  <svg {...base} width={size} height={size}>
    <path d="M12 21.5c4.3-4.4 7-8 7-11.5a7 7 0 1 0-14 0c0 3.5 2.7 7.1 7 11.5Z" />
    <circle cx="12" cy="10" r="2.6" />
  </svg>
)

export const GroupIcon = ({ size = 24 }) => (
  <svg {...base} width={size} height={size}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6" />
    <path d="M16 4.8a3.3 3.3 0 0 1 0 6.4M18 14.6c2 .6 3.2 2.4 3.6 5.4" />
  </svg>
)

export const DialIcon = ({ size = 24 }) => (
  <svg {...base} width={size} height={size} fill="currentColor" stroke="none">
    {[4, 11, 18].map((y) =>
      [5, 12, 19].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.9" />),
    )}
  </svg>
)

// ✓ envoyé / ✓✓ distribué
export const TicksIcon = ({ double, size = 16 }) => (
  <svg {...base} viewBox="0 0 20 12" width={size} height={size * 0.6} strokeWidth={1.7}>
    <path d="m1.5 6.5 3.2 3.2L11 2.5" />
    {double && <path d="m8.6 9.2.5.5L15.5 2.5" />}
  </svg>
)

export const CheckCircleIcon = ({ checked, size = 24 }) => (
  <svg {...base} width={size} height={size} strokeWidth={1.6}>
    {checked ? (
      <>
        <circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" />
        <path d="m7.5 12.3 3 3 6-6.3" stroke="#fff" strokeWidth={2.2} />
      </>
    ) : (
      <circle cx="12" cy="12" r="10" opacity=".45" />
    )}
  </svg>
)

export const CloseSmallIcon = ({ size = 12 }) => (
  <svg {...base} width={size} height={size} strokeWidth={3}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

export const TrashIcon = ({ size = 20 }) => (
  <svg {...base} width={size} height={size}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
  </svg>
)
