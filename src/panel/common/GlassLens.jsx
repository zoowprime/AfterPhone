/* =========================================
   LOUPE DU VERRE LIQUIDE
   Filtre SVG utilisé par Glass.css (--pn-glass-lens) : près du bord d'une carte, le
   fond est décalé vers l'extérieur, comme à travers un verre épais.
   Chrome, Edge et Opera seulement : les autres navigateurs ne savent pas appliquer un
   filtre SVG à un arrière-plan. Ils gardent le verre sans la déformation.
   ========================================= */

const hasLens = () => Boolean(navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium'))

// Carte de déplacement : rouge = horizontal, vert = vertical, 128 = pas de décalage
const MAP = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
<defs>
<linearGradient id="x"><stop offset="0" stop-color="#f00"/><stop offset=".09" stop-color="#800000"/><stop offset=".91" stop-color="#800000"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="y" x2="0" y2="1"><stop offset="0" stop-color="#0f0"/><stop offset=".13" stop-color="#008000"/><stop offset=".87" stop-color="#008000"/><stop offset="1" stop-color="#000"/></linearGradient>
</defs>
<rect width="300" height="200" fill="url(#x)"/><rect width="300" height="200" fill="url(#y)" style="mix-blend-mode:screen"/>
</svg>`)}`

export default function GlassLens() {
  if (!hasLens()) return null
  return (
    <svg className="pn-lens" width="0" height="0" aria-hidden="true">
      <filter id="pn-lens" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
        <feImage href={MAP} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="0.14" xChannelSelector="R" yChannelSelector="G" />
        {/* Éclaircit les zones sombres du fond, retient les zones déjà vives */}
        <feComponentTransfer>
          <feFuncR type="gamma" exponent="0.62" amplitude="0.92" />
          <feFuncG type="gamma" exponent="0.62" amplitude="0.92" />
          <feFuncB type="gamma" exponent="0.62" amplitude="0.98" />
        </feComponentTransfer>
      </filter>
    </svg>
  )
}
