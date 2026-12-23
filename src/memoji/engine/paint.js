import { AZ_MAX, Y_MAX } from './head'

/* =========================================
   PEINTURE — toile « dépliée » autour du visage
   u = angle autour de la tête, v = hauteur. On dessine en unités de tête :
   - point(x, y) : pixel d'un point du visage vu de devant ;
   - polar(az, y) : pixel d'un angle (degrés) et d'une hauteur ;
   - at(x, y, fn) : repère local posé sur la peau (1 unité = 1 tête, y vers le haut).
   ========================================= */

export class Paint {
  constructor(head, width = 2048, background = null) {
    this.head = head
    this.w = width
    this.h = width / 2
    this.el = document.createElement('canvas')
    this.el.width = this.w
    this.el.height = this.h
    this.ctx = this.el.getContext('2d', { willReadFrequently: !background })
    if (background) {
      this.ctx.fillStyle = background
      this.ctx.fillRect(0, 0, this.w, this.h)
    }
  }

  polar(az, y) {
    return [(0.5 + az / (2 * AZ_MAX)) * this.w, (0.5 - y / (2 * Y_MAX)) * this.h]
  }

  point(x, y) {
    const [u, v] = this.head.uvOf(x, y, this.head.surfaceZ(x, y, this.head.base))
    return [u * this.w, (1 - v) * this.h]
  }

  at(x, y, fn) {
    const { ctx } = this
    const e = 0.02
    const o = this.point(x, y)
    const a = this.point(x + e, y)
    ctx.save()
    ctx.transform((a[0] - o[0]) / e, 0, 0, -this.h / (2 * Y_MAX), o[0], o[1])
    fn(ctx)
    ctx.restore()
  }

  path(points, close = true) {
    const { ctx } = this
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    if (close) ctx.closePath()
    return ctx
  }

  // Tache douce
  blob(x, y, rx, ry, color, strength = 1) {
    this.at(x, y, (ctx) => {
      ctx.scale(rx, ry)
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, color(strength))
      g.addColorStop(0.45, color(strength * 0.7))
      g.addColorStop(1, color(0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, 1, 0, 7)
      ctx.fill()
    })
  }

  // Lecture rapide (0..1) du rouge × alpha, après dessin d'un masque blanc
  sampler() {
    const data = this.ctx.getImageData(0, 0, this.w, this.h).data
    const { w, h } = this
    return (u, v) => {
      const fx = Math.min(w - 1.001, Math.max(0, u * w - 0.5))
      const fy = Math.min(h - 1.001, Math.max(0, (1 - v) * h - 0.5))
      const x = fx | 0
      const y = fy | 0
      const tx = fx - x
      const ty = fy - y
      const g = (i, j) => data[((y + j) * w + x + i) * 4 + 3]
      return ((g(0, 0) * (1 - tx) + g(1, 0) * tx) * (1 - ty) + (g(0, 1) * (1 - tx) + g(1, 1) * tx) * ty) / 255
    }
  }
}
