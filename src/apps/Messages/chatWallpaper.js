/* Fond de discussion « doodle » : petits dessins au trait qui se répètent.
   Dessins originaux d'After Phone (aucune image reprise d'une autre app).
   La tuile SVG est transformée en image CSS (data URI). */

const doodles = [
  // étoile
  '<path d="M22 10l3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.6-6.2 3.6 1.4-7L12 17.3l7-.8Z"/>',
  // cœur
  '<path d="M88 28c-6-4.5-11-8.5-11-13.5a5.5 5.5 0 0 1 11-1.5 5.5 5.5 0 0 1 11 1.5c0 5-5 9-11 13.5Z"/>',
  // téléphone
  '<rect x="140" y="8" width="16" height="27" rx="3.5"/><path d="M145.5 30.5h5"/>',
  // nuage
  '<path d="M190 30h22a6 6 0 0 0 0-12 8.5 8.5 0 0 0-16.5-1.5A6.8 6.8 0 0 0 190 30Z"/>',
  // note de musique
  '<path d="M30 92V70l14-3v20"/><circle cx="26" cy="92" r="4"/><circle cx="40" cy="87" r="4"/>',
  // tasse
  '<path d="M72 72h18v11a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7Z"/><path d="M90 75h3a4 4 0 0 1 0 8h-3M77 62c0 3 3 3 3 6M84 62c0 3 3 3 3 6"/>',
  // avion en papier
  '<path d="M126 82l34-14-10 28-8-10Z"/><path d="M142 86l18-18"/>',
  // smiley
  '<circle cx="204" cy="80" r="12"/><path d="M198 84c3.5 4 8.5 4 12 0"/><path d="M199.5 76v1M208.5 76v1"/>',
  // lune
  '<path d="M30 150a14 14 0 1 0 14-18 11 11 0 0 1-14 18Z"/>',
  // appareil photo
  '<rect x="70" y="132" width="28" height="20" rx="4"/><circle cx="84" cy="142" r="5.5"/><path d="M78 132l2.5-4h7l2.5 4"/>',
  // éclair
  '<path d="M148 124l-11 18h9l-4 16 13-20h-9l5-14Z"/>',
  // bulle de discussion
  '<path d="M190 128h26a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4h-15l-7 6v-6h-4a4 4 0 0 1-4-4v-13a4 4 0 0 1 4-4Z"/>',
  // ballon
  '<circle cx="24" cy="198" r="10"/><path d="M24 208c-1.5 4 2 6 0 12"/>',
  // pizza
  '<path d="M68 190l28 0-14 28Z"/><path d="M70 194l24 0"/><circle cx="80" cy="200" r="1.6"/><circle cx="86" cy="206" r="1.6"/>',
  // casque audio
  '<path d="M134 214v-8a14 14 0 0 1 28 0v8"/><rect x="130" y="206" width="7" height="12" rx="2"/><rect x="159" y="206" width="7" height="12" rx="2"/>',
  // ampoule
  '<path d="M206 214a10 10 0 1 1 8 0v4h-8Z"/><path d="M207 222h6"/>',
  // petites étincelles
  '<path d="M55 45v6M52 48h6M118 50v5M115.5 52.5h5M175 105v6M172 108h6M55 120v5M52.5 122.5h5M115 175v6M112 178h6M178 180v5M175.5 182.5h5M232 52v5M229.5 54.5h5"/>',
]

const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
<g fill="none" stroke="#000" stroke-opacity=".09" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
${doodles.join('')}
</g></svg>`

export const chatWallpaper = `url("data:image/svg+xml,${encodeURIComponent(tile)}")`
