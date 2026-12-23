import { useRef, useState } from 'react'
import PasscodePad from './PasscodePad'
import NotificationIcon from './NotificationIcon'
import { formatTime, useNow } from './clock'
import { CLOCK_COLORS, CLOCK_FONTS, getClockStyle, setClockStyle } from './systemService'

/* =========================================
   ÉCRAN VERROUILLÉ façon iOS
   - grande horloge + date ; appui long sur l'horloge = personnaliser
     (police et couleur, gardées dans systemService) ;
   - notifications de toutes les apps : glisser vers la gauche pour
     les effacer, toucher pour déverrouiller et ouvrir l'app ;
   - la barre du bas (App.jsx) déverrouille, avec le code s'il existe.
   ========================================= */

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

function timeAgo(at, now) {
  const minutes = Math.floor((now - at) / 60000)
  if (minutes < 1) return 'maintenant'
  if (minutes < 60) return `il y a ${minutes} min`
  const date = new Date(at)
  return formatTime(date)
}

/* ---------- Une notification (glisser à gauche pour effacer) ---------- */

function NotificationCard({ item, app, now, onOpen, onDismiss }) {
  const start = useRef(null)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const end = () => {
    if (!start.current) return
    const moved = start.current.moved
    start.current = null
    setDragging(false)
    if (dx < -90) {
      setLeaving(true)
      setTimeout(() => onDismiss(item.id), 280)
      return
    }
    setDx(0)
    if (!moved) onOpen(item)
  }

  return (
    <div className={`lock-notif-wrap ${leaving ? 'is-leaving' : ''}`}>
      <span className="lock-notif-clear" style={{ opacity: Math.min(1, -dx / 90) }}>
        Effacer
      </span>
      <div
        className={`lock-notif ${dragging ? 'is-dragging' : ''}`}
        style={{ transform: `translateX(${leaving ? -420 : Math.min(0, dx)}px)` }}
        role="button"
        tabIndex={0}
        aria-label={`${app.name} : ${item.title}. Glisser à gauche pour effacer.`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          start.current = { x: e.clientX, moved: false }
          setDragging(true)
        }}
        onPointerMove={(e) => {
          if (!start.current) return
          const delta = e.clientX - start.current.x
          if (Math.abs(delta) > 6) start.current.moved = true
          setDx(delta)
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onOpen(item)
          if (e.key === 'Delete' || e.key === 'Backspace') onDismiss(item.id)
        }}
      >
        <NotificationIcon item={item} app={app} />
        <div className="lock-notif-text">
          <div className="lock-notif-head">
            <strong>{item.title}</strong>
            <small>{timeAgo(item.at, now)}</small>
          </div>
          {item.body && <p>{item.body}</p>}
        </div>
      </div>
    </div>
  )
}

/* ---------- Personnalisation de l'horloge ---------- */

function ClockEditor({ style, onClose }) {
  return (
    <div className="lock-editor">
      <div className="lock-editor-head">
        <strong>Police et couleur</strong>
        <button type="button" onClick={onClose}>OK</button>
      </div>
      <div className="lock-editor-fonts">
        {CLOCK_FONTS.map((font) => (
          <button
            key={font.id}
            type="button"
            className={`lock-font-${font.id} ${style.font === font.id ? 'is-active' : ''}`}
            onClick={() => setClockStyle({ font: font.id })}
          >
            <span>12</span>
            <small>{font.label}</small>
          </button>
        ))}
      </div>
      <div className="lock-editor-colors">
        {CLOCK_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={style.color === color ? 'is-active' : ''}
            style={{ '--swatch': color }}
            onClick={() => setClockStyle({ color })}
            aria-label={`Couleur ${color}`}
          />
        ))}
      </div>
    </div>
  )
}

/* ---------- Écran verrouillé ---------- */

function LockScreen({
  wallpaper,
  leaving,
  showCode,
  notifications,
  appInfo,
  onDismiss,
  onClearAll,
  onOpenNotification,
  onCodeOk,
  onCodeCancel,
  checkCode,
  clockStyle = getClockStyle(),
}) {
  const now = useNow()
  const [editing, setEditing] = useState(false)
  const [torch, setTorch] = useState(false)
  const holdTimer = useRef(null)

  const date = capitalize(
    now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
  )

  const startHold = () => {
    clearTimeout(holdTimer.current)
    holdTimer.current = setTimeout(() => setEditing(true), 550)
  }
  const stopHold = () => clearTimeout(holdTimer.current)

  const visible = notifications.filter((n) => appInfo(n.app))

  return (
    <div
      className={`lock-screen ${leaving ? 'is-leaving' : ''} ${showCode ? 'is-code' : ''} ${editing ? 'is-editing' : ''}`}
      style={{ backgroundImage: wallpaper }}
    >
      {showCode ? (
        <div className="lock-code">
          <PasscodePad
            title="Saisissez le code"
            onComplete={(code) => {
              if (!checkCode(code)) return false
              onCodeOk()
              return true
            }}
            onCancel={onCodeCancel}
          />
        </div>
      ) : (
        <>
          <div
            className={`lock-clock lock-font-${clockStyle.font}`}
            style={{ color: clockStyle.color }}
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onContextMenu={(e) => {
              e.preventDefault()
              setEditing(true)
            }}
            title="Appui long pour personnaliser"
          >
            <div className="lock-date">{date}</div>
            <div className="lock-time">{formatTime(now)}</div>
          </div>

          {editing ? (
            <ClockEditor style={clockStyle} onClose={() => setEditing(false)} />
          ) : (
            <div className="lock-notifs">
              {visible.length > 0 && (
                <div className="lock-notifs-head">
                  <span>Notifications</span>
                  <button type="button" onClick={onClearAll}>Tout effacer</button>
                </div>
              )}
              {visible.map((item) => (
                <NotificationCard
                  key={item.id}
                  item={item}
                  app={appInfo(item.app)}
                  now={now.getTime()}
                  onOpen={onOpenNotification}
                  onDismiss={onDismiss}
                />
              ))}
            </div>
          )}

          <div className="lock-bottom">
            <button
              type="button"
              className={`lock-shortcut ${torch ? 'is-on' : ''}`}
              onClick={() => setTorch((t) => !t)}
              aria-label="Lampe torche"
              aria-pressed={torch}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2.5h6l-1 5h-4zM10 7.5h4v13a2 2 0 0 1-4 0z" /></svg>
            </button>
            <span className="lock-hint">Touchez la barre pour déverrouiller</span>
            <button type="button" className="lock-shortcut" aria-label="Appareil photo">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3.5l1.5-2.5h6L16.5 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" /></svg>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default LockScreen
