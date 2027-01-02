import { Icon } from '../icons'
import { LOCKED, allowed } from './staffMap'
import { useStaff } from './staffContext'

/* Bouton réservé à certains grades : sans le droit, il reste visible avec un cadenas et dit pourquoi */
export default function StaffButton({ need = 'company', className = 'pn-mini', onClick, children, ...rest }) {
  const { staff, toast } = useStaff()
  const ok = allowed(staff, { need })
  return (
    <button type="button" {...rest} className={`${className} ${ok ? '' : 'sx-locked'}`} title={ok ? rest.title : LOCKED} disabled={ok && rest.disabled} onClick={ok ? onClick : () => toast(LOCKED)}>
      {children}
      {!ok && <Icon name="lock" size={15} />}
    </button>
  )
}
