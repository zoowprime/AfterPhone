/* Artwork en deux calques : le décor rose et mauve, puis le personnage détouré (public/portal/).
   Le décor reste toujours visible autour du personnage. */
export default function Artwork({ name, scene = true }) {
  return (
    <span className="pn-art" aria-hidden="true">
      {scene && <img className="pn-art-scene" src={`/portal/${name}-fond.webp`} alt="" />}
      <img className="pn-art-who" src={`/portal/${name}.webp`} alt="" />
    </span>
  )
}
