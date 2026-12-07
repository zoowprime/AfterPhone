import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/* Fonds du panel : toutes les images de public/panel-bg (ajoutées ou
   retirées librement). Le module « virtual:panel-backgrounds » donne leur
   liste au panel, en local comme dans le site construit pour Render.
   Si une image existe en .webp et dans un autre format, seul le .webp sert. */
const BG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'public/panel-bg')
const BG_EXT = /\.(webp|avif|jpe?g|png)$/i
const VIRTUAL_ID = 'virtual:panel-backgrounds'
const RESOLVED_ID = `\0${VIRTUAL_ID}`

function listBackgrounds() {
  let files = []
  try {
    files = fs.readdirSync(BG_DIR).filter((name) => BG_EXT.test(name))
  } catch {
    return []
  }
  const byBase = new Map()
  for (const name of files.sort()) {
    const base = name.replace(BG_EXT, '').toLowerCase()
    const current = byBase.get(base)
    if (!current || /\.webp$/i.test(name)) byBase.set(base, name)
  }
  return [...byBase.values()].map((name) => `/panel-bg/${encodeURIComponent(name)}`)
}

function panelBackgrounds() {
  return {
    name: 'panel-backgrounds',
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : null),
    load: (id) => (id === RESOLVED_ID ? `export default ${JSON.stringify(listBackgrounds())}` : null),
    configureServer(server) {
      // Image ajoutée ou retirée pendant le dev : la liste se met à jour
      server.watcher.add(BG_DIR)
      const refresh = (file) => {
        if (!path.resolve(file).startsWith(BG_DIR)) return
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', refresh)
      server.watcher.on('unlink', refresh)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), panelBackgrounds()],
  server: {
    // En local, /api est redirigé vers le serveur d'AfterBot (port 3001)
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
