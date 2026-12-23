/* Tatouages du visage, dessinés à l'encre sur la peinture de la peau.
   Chaque dessin est dans son repère : 1 unité = la taille du motif, y vers le haut. */

const star = (g, n = 5, inner = 0.42) => {
  g.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / n
    const r = i % 2 ? inner : 1
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  g.closePath()
}
const text = (g, value, font) => {
  g.scale(1, -1)
  g.font = font
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(value, 0, 0)
}
const drop = (g) => {
  g.beginPath()
  g.moveTo(0, 1)
  g.bezierCurveTo(0.15, 0.4, 0.62, 0, 0.62, -0.4)
  g.bezierCurveTo(0.62, -1.2, -0.62, -1.2, -0.62, -0.4)
  g.bezierCurveTo(-0.62, 0, -0.15, 0.4, 0, 1)
}

const DRAW = {
  teardrop: (head) => [[head.eyeX + 0.1, head.eyeY - 0.25, 0.058, 0, (g) => { drop(g); g.fill() }]],
  teardrops: (head) => [0, 1, 2].map((i) => [-head.eyeX - 0.1 - i * 0.055, head.eyeY - 0.23 - i * 0.095, 0.045, 0, (g) => { drop(g); if (i === 2) { g.lineWidth = 0.22; g.stroke() } else g.fill() }]),
  cross: () => [[-0.5, -0.24, 0.12, 0.1, (g) => { g.fillRect(-0.14, -1.1, 0.28, 2.1); g.fillRect(-0.62, 0.2, 1.24, 0.28) }]],
  star: () => [[0.52, 0.29, 0.09, 0.15, (g) => { star(g); g.fill() }], [0.62, 0.13, 0.05, 0.4, (g) => { star(g); g.lineWidth = 0.2; g.stroke() }]],
  dollar: () => [[0.52, -0.24, 0.13, -0.15, (g) => text(g, '$', '900 2px Georgia, serif')]],
  heart: (head) => [[-head.eyeX - 0.13, head.eyeY - 0.25, 0.055, 0.1, (g) => {
    g.beginPath()
    g.moveTo(0, -1)
    g.bezierCurveTo(-1.6, 0.2, -0.8, 1.3, 0, 0.5)
    g.bezierCurveTo(0.8, 1.3, 1.6, 0.2, 0, -1)
    g.fill()
    g.globalCompositeOperation = 'source-over'
    g.strokeStyle = 'rgba(255,225,210,.85)'
    g.lineWidth = 0.16
    g.beginPath()
    g.moveTo(0.05, 0.6)
    g.lineTo(-0.25, 0.2)
    g.lineTo(0.2, -0.1)
    g.lineTo(-0.05, -0.7)
    g.stroke()
  }]],
  barbed: () => [[0, 0.5, 1, 0, (g) => {
    g.lineWidth = 0.011
    for (const o of [0, Math.PI]) {
      g.beginPath()
      for (let x = -0.62; x <= 0.62; x += 0.02) g.lineTo(x, 0.016 * Math.sin(x * 26 + o) - x * x * 0.12)
      g.stroke()
    }
    g.lineWidth = 0.012
    for (let x = -0.55; x <= 0.56; x += 0.121) {
      const y = -x * x * 0.12
      g.beginPath()
      g.moveTo(x - 0.028, y + 0.042)
      g.lineTo(x + 0.028, y - 0.042)
      g.moveTo(x + 0.028, y + 0.042)
      g.lineTo(x - 0.028, y - 0.042)
      g.stroke()
    }
  }]],
  script: () => [[0.02, 0.47, 0.15, 0, (g) => text(g, 'Vice', 'italic 700 1.5px "Brush Script MT", "Segoe Script", Georgia, cursive')]],
  web: () => [[-0.52, 0.36, 0.2, 0, (g) => {
    g.lineWidth = 0.055
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(Math.cos(a), Math.sin(a))
      g.stroke()
    }
    for (const r of [0.3, 0.58, 0.86]) {
      g.beginPath()
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const m = a - Math.PI / 8
        if (!i) g.moveTo(r, 0)
        else g.quadraticCurveTo(Math.cos(m) * r * 0.78, Math.sin(m) * r * 0.78, Math.cos(a) * r, Math.sin(a) * r)
      }
      g.stroke()
    }
  }]],
  crown: (head) => [[head.eyeX + 0.12, head.eyeY - 0.26, 0.07, -0.1, (g) => {
    g.beginPath()
    for (const [x, y] of [[-1, -0.6], [-1.1, 0.7], [-0.5, 0.05], [0, 0.95], [0.5, 0.05], [1.1, 0.7], [1, -0.6]]) g.lineTo(x, y)
    g.closePath()
    g.lineWidth = 0.2
    g.stroke()
  }]],
  bolt: () => [[-0.54, -0.24, 0.13, -0.15, (g) => {
    g.beginPath()
    for (const [x, y] of [[0.25, 1.1], [-0.6, -0.1], [-0.05, -0.1], [-0.3, -1.1], [0.65, 0.25], [0.08, 0.25]]) g.lineTo(x, y)
    g.closePath()
    g.fill()
  }]],
  dots: (head) => [0, 1, 2].map((i) => [head.eyeX + 0.24 + [0, 0.05, 0.025][i], head.eyeY - 0.08 + [0, 0, 0.05][i], 0.02, 0, (g) => { g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill() }]),
  palm: () => [[0.5, -0.24, 0.14, 0.05, (g) => {
    g.lineWidth = 0.14
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(-0.25, -1.1)
    g.quadraticCurveTo(0.12, -0.3, 0, 0.4)
    g.stroke()
    for (const a of [-0.2, 0.55, 1.2, 1.95, 2.6, 3.3]) {
      const x = Math.cos(a) * 0.85
      const y = 0.4 + Math.sin(a) * 0.55
      g.beginPath()
      g.moveTo(0, 0.4)
      g.quadraticCurveTo(x * 0.55, y + 0.38, x, y - 0.16)
      g.quadraticCurveTo(x * 0.45, y + 0.12, 0, 0.4)
      g.fill()
    }
  }]],
  lines: () => [[0.62, -0.22, 0.17, 0.1, (g) => {
    for (const [y, s] of [[0.75, 1], [0.25, 0.8], [-0.25, 0.85], [-0.75, 1]]) {
      g.beginPath()
      g.moveTo(0.35, y + 0.18)
      g.quadraticCurveTo(-0.2 * s, y + 0.15, -0.85 * s, y - 0.12)
      g.quadraticCurveTo(-0.1 * s, y - 0.02, 0.35, y - 0.16)
      g.fill()
    }
  }]],
}

export function drawTattoos(c, head, paint) {
  for (const id of c.tattoos) {
    for (const [x, y, size, rot, draw] of DRAW[id]?.(head) || []) {
      paint.at(x, y, (g) => {
        g.rotate(rot)
        g.scale(size, size)
        g.fillStyle = 'rgba(16,20,30,.86)'
        g.strokeStyle = 'rgba(16,20,30,.86)'
        g.lineJoin = 'round'
        draw(g)
      })
    }
  }
}
