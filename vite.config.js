import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // En local, /api est redirigé vers le serveur d'AfterBot (port 3001)
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
