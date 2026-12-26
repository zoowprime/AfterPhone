/* =========================================
   CARTE : CLAVIER ET MANETTE
   Clavier (la place des touches compte, pas la lettre : ZQSD ou WASD) : flèches ou ZQSD pour bouger,
   + et - pour zoomer, A et E pour tourner. Les actions du HUD ont leur touche : KEYS.
   Manette, comme dans le jeu : stick gauche pour bouger, stick droit pour tourner et incliner, gâchettes
   pour zoomer, et les mêmes boutons que la liste d'actions.
   steer(mouvement) déplace la carte, rest() quand tout est relâché ; command(nom) lance une action.
   ========================================= */

const SPEED = 720 // pixels par seconde
const MOVES = {
  ArrowUp: ['y', -1], KeyW: ['y', -1],
  ArrowDown: ['y', 1], KeyS: ['y', 1],
  ArrowLeft: ['x', -1], KeyA: ['x', -1],
  ArrowRight: ['x', 1], KeyD: ['x', 1],
  Equal: ['zoom', 1], NumpadAdd: ['zoom', 1],
  Minus: ['zoom', -1], NumpadSubtract: ['zoom', -1],
  KeyQ: ['turn', -1], KeyE: ['turn', 1],
}
export const KEYS = { KeyR: 'recenter', KeyV: 'view', KeyF: 'mark', Enter: 'goal', KeyG: 'share', KeyL: 'legend', KeyI: 'info', Escape: 'back' }
const PAD = { 0: 'goal', 1: 'back', 2: 'mark', 3: 'info', 10: 'recenter', 11: 'view' }

const DEAD = 0.18
const stick = (value = 0) => (Math.abs(value) < DEAD ? 0 : (value - Math.sign(value) * DEAD) / (1 - DEAD))

const typing = (target) => target.closest?.('input, textarea, select, [contenteditable="true"]')
const covered = () => document.querySelector('[aria-modal="true"], dialog[open]')

export function createControls({ steer, rest, command }) {
  const held = new Set()
  const pressed = new Set()
  let pads = [...(navigator.getGamepads?.() || [])].filter(Boolean).length
  const speed = { x: 0, y: 0, zoom: 0, turn: 0, tilt: 0 }
  let frame = 0
  let before = 0
  let steering = false

  function tick(now) {
    const seconds = Math.min(0.05, (now - before) / 1000)
    before = now
    const wish = { x: 0, y: 0, zoom: 0, turn: 0, tilt: 0 }
    for (const code of held) {
      const [axis, way] = MOVES[code]
      wish[axis] += way
    }
    const pad = pads && !covered() && [...navigator.getGamepads()].find(Boolean)
    if (pad) {
      wish.x += stick(pad.axes[0])
      wish.y += stick(pad.axes[1])
      wish.turn += stick(pad.axes[2])
      wish.tilt += stick(pad.axes[3])
      wish.zoom += (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0)
      for (const [button, name] of Object.entries(PAD)) {
        const down = pad.buttons[button]?.pressed
        if (down && !pressed.has(button)) command(name)
        if (down) pressed.add(button)
        else pressed.delete(button)
      }
    }
    // Le départ et l'arrêt sont doux
    let moving = false
    for (const axis of Object.keys(speed)) {
      speed[axis] += (wish[axis] - speed[axis]) * Math.min(1, seconds * 11)
      if (Math.abs(speed[axis]) < 0.01 && !wish[axis]) speed[axis] = 0
      moving ||= speed[axis] !== 0
    }
    if (moving) {
      steer({
        x: speed.x * SPEED * seconds,
        y: speed.y * SPEED * seconds,
        zoom: speed.zoom * 2 * seconds,
        turn: speed.turn * 85 * seconds,
        tilt: speed.tilt * 45 * seconds,
      })
    } else if (steering) rest()
    steering = moving
    frame = moving || held.size || pads ? requestAnimationFrame(tick) : 0
  }

  const wake = () => {
    if (frame) return
    before = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function down(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || typing(event.target) || covered()) return
    if (MOVES[event.code]) {
      event.preventDefault()
      held.add(event.code)
      wake()
    } else if (KEYS[event.code] && !event.repeat) {
      // Entrée sur un bouton appuie sur ce bouton
      if (event.code === 'Enter' && event.target.closest?.('button, a, [role="button"]')) return
      if (event.code !== 'Escape') event.preventDefault()
      command(KEYS[event.code])
    }
  }
  const up = (event) => held.delete(event.code)
  const release = () => held.clear()
  const plug = () => {
    pads = [...navigator.getGamepads()].filter(Boolean).length
    wake()
  }

  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', release)
  window.addEventListener('gamepadconnected', plug)
  window.addEventListener('gamepaddisconnected', plug)
  if (pads) wake()
  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', release)
    window.removeEventListener('gamepadconnected', plug)
    window.removeEventListener('gamepaddisconnected', plug)
  }
}
