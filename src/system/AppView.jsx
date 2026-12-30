import Buckme from '../apps/Buckme/Buckme'
import Phone from '../apps/Phone/Phone'
import Messages from '../apps/Messages/Messages'
import Settings from '../apps/Settings/Settings'
import Snapmatic from '../apps/Snapmatic/Snapmatic'
import AfterStore from '../apps/AfterStore/AfterStore'
import InstalledApp from '../apps/AfterStore/InstalledApp'
import { appById } from '../apps/AfterStore/storeCatalog'
import { openChatWith } from '../apps/Messages/messagesService'

/* Contenu d'une app ouverte, le même sur AfterPhone et AfterPad.
   onLaunch(id) : ouvre une autre app sans Face ID ; onOpenApp(id) : avec, si elle est protégée. */
function AppView({ id, onHome, onLaunch, onOpenApp, onAuthorizeInstall, onStatusBarLight }) {
  if (id === 'buckme') return <Buckme onBack={onHome} />
  if (id === 'phone') {
    return (
      <Phone
        onMessage={(number) => {
          openChatWith(number)
          onLaunch('messages')
        }}
      />
    )
  }
  if (id === 'messages') return <Messages />
  if (id === 'settings') return <Settings onOpenApp={onOpenApp} />
  if (id === 'snapmatic') return <Snapmatic onStatusBarLight={onStatusBarLight} />
  if (id === 'afterstore') return <AfterStore onOpenApp={onOpenApp} onAuthorizeInstall={onAuthorizeInstall} />
  const app = appById(id)
  return app ? <InstalledApp app={app} onStatusBarLight={onStatusBarLight} onBack={onHome} /> : null
}

export default AppView
