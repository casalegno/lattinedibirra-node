import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Il browser usa la stessa origine per interfaccia, richieste API e immagini.
const target = process.env.API_TARGET || 'http://127.0.0.1:4000'
export default defineConfig({
  plugins: [vue()],
  server: { proxy: { '/api': target, '/foto': target } },
})
