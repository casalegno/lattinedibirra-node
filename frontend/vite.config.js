// defineConfig aiuta l'editor a suggerire le opzioni di Vite.
import { defineConfig } from 'vite'
// Il plugin trasforma JSX e aggiorna i componenti durante lo sviluppo.
import react from '@vitejs/plugin-react'

// API_TARGET permette di cambiare la porta del backend senza modificare il sorgente.
const target = process.env.API_TARGET || 'http://127.0.0.1:4000'
// Le stesse URL relative funzionano sia con Vite sia con il proxy del container.
export default defineConfig({
  // Attiviamo la trasformazione dei componenti React.
  plugins: [react()],
  // Solo le richieste API e le immagini passano al server Node.
  server: { proxy: { '/api': target, '/foto': target } },
})
