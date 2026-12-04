import { useRef, useState } from 'react'

/* =========================================
   CENTRE DE CONTRÔLE
   S'ouvre avec la petite barre sous le réseau et la batterie.
   - Mode sombre, silencieux, luminosité et volume agissent vraiment
     sur le téléphone ;
   - Wi-Fi, Bluetooth, avion, torche… sont décoratifs (simulés).
   ========================================= */

const Icon = ({ d, fill = false }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={fill ? 'is-fill' : ''}>
    <path d={d} />
  </svg>
)

const ICONS = {
  plane: 'M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0v5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z',
  cell: 'M5 18v-4M9.5 18v-7M14 18V8M18.5 18V5',
  wifi: 'M2.5 9a14 14 0 0 1 19 0M5.5 12.3a9.5 9.5 0 0 1 13 0M8.6 15.5a5 5 0 0 1 6.8 0M12 19h.01',
  bt: 'M7 7l10 10-5 4V3l5 4L7 17',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0',
  bellOff: 'M6 16V11a6 6 0 0 1 9.5-4.9M18 10.5V16l1.5 2h-15M10 20.5a2.2 2.2 0 0 0 4 0M3.5 3.5l17 17',
  rotate: 'M12 6.5a5.5 5.5 0 1 1-5.2 3.7M6.5 6v4.5H11M10 13h4v3.5h-4z',
  torch: 'M9 2.5h6l-1 5h-4zM10 7.5h4v13a2 2 0 0 1-4 0z',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M10 2.5h4',
  calc: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 6.5h8v3H8zM8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01',
  camera: 'M4 8h3.5l1.5-2.5h6L16.5 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  speaker: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  test: 'M12 3.5a5.5 5.5 0 0 0-5.5 5.5v4.5L5 16h14l-1.5-2.5V9A5.5 5.5 0 0 0 12 3.5zM10 19.5a2 2 0 0 0 4 0',
}

function Slider({ value, onChange, icon, label }) {
  const ref = useRef(null)

  const setFromEvent = (event) => {
    const box = ref.current.getBoundingClientRect()
    const ratio = 1 - (event.clientY - box.top) / box.height
    onChange(Math.min(1, Math.max(0, ratio)))
  }

  return (
    <div
      ref={ref}
      className="cc-slider"
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        setFromEvent(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) setFromEvent(e)
      }}
    >
      <span className="cc-slider-fill" style={{ height: `${value * 100}%` }} />
      <span className="cc-slider-icon"><Icon d={icon} /></span>
    </div>
  )
}

function Toggle({ on, onClick, icon, label, color = 'blue', wide = false }) {
  return (
    <button
      type="button"
      className={`cc-toggle cc-${color} ${on ? 'is-on' : ''} ${wide ? 'cc-wide' : ''}`}
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
    >
      <span className="cc-toggle-icon"><Icon d={icon} /></span>
      {wide && <span className="cc-toggle-label">{label}<small>{on ? 'Activé' : 'Désactivé'}</small></span>}
    </button>
  )
}

function ControlCenter({
  closing,
  onClose,
  theme,
  onToggleTheme,
  silent,
  onToggleSilent,
  brightness,
  onBrightness,
  volume,
  onVolume,
  onTestNotification,
}) {
  // Réglages décoratifs : simplement gardés le temps de la session
  const [radios, setRadios] = useState({ plane: false, cell: true, wifi: true, bt: true })
  const [rotation, setRotation] = useState(true)
  const [torch, setTorch] = useState(false)
  const flip = (key) => setRadios((r) => ({ ...r, [key]: !r[key] }))

  return (
    <div
      className={`control-center ${closing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="cc-grid" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
        <div className="cc-block cc-radios">
          <Toggle on={radios.plane} onClick={() => flip('plane')} icon={ICONS.plane} label="Mode Avion" color="orange" />
          <Toggle on={radios.cell} onClick={() => flip('cell')} icon={ICONS.cell} label="Données cellulaires" color="green" />
          <Toggle on={radios.wifi} onClick={() => flip('wifi')} icon={ICONS.wifi} label="Wi-Fi" />
          <Toggle on={radios.bt} onClick={() => flip('bt')} icon={ICONS.bt} label="Bluetooth" />
        </div>

        <div className="cc-block cc-now">
          <span className="cc-now-title">After Phone</span>
          <span className="cc-now-sub">Réseau 5G · Batterie 100 %</span>
          <button type="button" className="cc-test" onClick={onTestNotification}>
            <Icon d={ICONS.test} /> Notification test
          </button>
        </div>

        <Toggle on={rotation} onClick={() => setRotation((r) => !r)} icon={ICONS.rotate} label="Verrouillage de la rotation" color="red" />
        <Toggle on={silent} onClick={onToggleSilent} icon={silent ? ICONS.bellOff : ICONS.bell} label="Mode silencieux" color="red" />

        <Slider value={brightness} onChange={onBrightness} icon={ICONS.sun} label="Luminosité" />
        <Slider value={volume} onChange={onVolume} icon={ICONS.speaker} label="Volume" />

        <Toggle
          on={theme === 'dark'}
          onClick={onToggleTheme}
          icon={ICONS.moon}
          label="Mode sombre"
          color="white"
          wide
        />

        <Toggle on={torch} onClick={() => setTorch((t) => !t)} icon={ICONS.torch} label="Lampe torche" color="white" />
        <Toggle on={false} onClick={() => {}} icon={ICONS.timer} label="Minuteur" />
        <Toggle on={false} onClick={() => {}} icon={ICONS.calc} label="Calculatrice" />
        <Toggle on={false} onClick={() => {}} icon={ICONS.camera} label="Appareil photo" />
      </div>
    </div>
  )
}

export default ControlCenter
