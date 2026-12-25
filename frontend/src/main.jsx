/**
 * @file Avvia React e monta App nel nodo definito da index.html.
 * @see ../index.html
 */
// createRoot collega React a un elemento HTML già presente nella pagina.
import { createRoot } from 'react-dom/client'
// I font sono distribuiti con la webapp, senza richieste a servizi esterni.
import '@fontsource-variable/dm-sans/index.css'
// Barlow Condensed serve per le scritte sulle lattine illustrate.
import '@fontsource/barlow-condensed/latin-700.css'
// Manteniamo il foglio di stile comune per tutte le schermate.
import '../style.css'
// App è il componente da cui partono il catalogo e le finestre di dialogo.
import App from './App'

// Il nodo con id="app" si trova in index.html.
const root = createRoot(document.getElementById('app'))
// Il JSX <App /> chiede a React di costruire e aggiornare l'interfaccia.
root.render(<App />)
