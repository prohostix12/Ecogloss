import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In dev, /api and /media are proxied to Django so the browser stays same-origin.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
      '/media': 'http://localhost:8000',
    },
  },
})
