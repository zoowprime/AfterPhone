/* Image d'un menu en deux calques : le décor, puis le personnage qui peut dépasser par le haut */
export default function Art({ name }) {
  return (
    <>
      <span className="pn-menu-scene" aria-hidden="true">
        <img src={`/portal/${name}-fond.webp`} alt="" draggable="false" />
      </span>
      <span className="pn-menu-who" aria-hidden="true">
        <img src={`/portal/${name}.webp`} alt="" draggable="false" />
      </span>
    </>
  )
}
