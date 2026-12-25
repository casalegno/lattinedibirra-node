// path è relativo a /api/. Il terzo argomento permette di indicare una richiesta pubblica.
/**
 * Invia una richiesta relativa a /api e converte le risposte di errore in eccezioni.
 * @param {string} path - Percorso senza prefisso /api/.
 * @param {object|FormData} [data] - Corpo JSON o multipart.
 * @param {boolean} [authenticated] - Se vero un 401 segnala la scadenza della sessione.
 * @param {string} [method] - Verbo HTTP esplicito, per esempio PATCH o DELETE.
 * @returns {Promise<object|object[]>}
 * @see App (../App.jsx)
 * @see AccessForm (../components/account/AccessForm.jsx)
 * @see LoginForm (../components/account/LoginForm.jsx)
 * @see UserForm (../components/account/UserForm.jsx)
 * @see BarcodeScanner (../components/catalog/BarcodeScanner.jsx)
 * @see EntryForm (../components/forms/EntryForm.jsx)
 * @see Reviews (../components/reviews/Reviews.jsx)
 * @see all
 * @see sendPhoto
 */
export async function api(path, data, authenticated = true, method) {
  // La webapp richiede il cookie HttpOnly. La stessa intestazione identifica le scritture.
  const headers = { 'X-Session': 'cookie' }
  // FormData contiene il file originale. Il browser aggiunge i separatori multipart.
  const file = data instanceof FormData
  // Per gli altri moduli comunichiamo al server che riceverà un oggetto JSON.
  if (data && !file) headers['Content-Type'] = 'application/json'
  // await sospende questa funzione fino alla risposta, lasciando attiva la pagina.
  const response = await fetch('/api/' + path, {
    headers,
    // Il browser conserva e invia il cookie alle API servite dalla stessa origine.
    credentials: 'same-origin',
    // Il chiamante può scegliere PATCH; senza override, GET e POST restano i valori predefiniti.
    method: method || (data ? 'POST' : 'GET'),
    // Con undefined, JSON.stringify restituisce undefined e la GET resta senza corpo.
    body: file ? data : JSON.stringify(data),
  })
  // Un proxy potrebbe rispondere con una pagina di errore al posto del JSON.
  const body = await response.json().catch(
    /**
     * Usa un oggetto vuoto se manca una risposta JSON.
     * @returns {object}
     * @see api → catch
     */
    () => ({}),
  )
  // fetch risolve la Promise anche per un 401 o un 500. Controlliamo quindi ok.
  if (!response.ok) {
    // Solo un 401 su una rotta protetta invalida la sessione già aperta.
    if (response.status === 401 && authenticated) {
      // App ascolta questo evento per chiudere l'area riservata.
      window.dispatchEvent(new Event('expired'))
    }
    // Traduciamo i codici HTTP più comuni in messaggi utili per l'utente.
    const messages = {
      401: authenticated
        ? 'Sessione scaduta. Accedi di nuovo.'
        : 'Credenziali non valide.',
      // Durante una registrazione il conflitto riguarda il nome di accesso.
      409: /^(users|access-requests)(\/|$)/.test(path)
        ? 'Nome utente già in uso.'
        : 'Nome o codice già presente nel catalogo.',
      429: 'Troppi tentativi. Riprova tra un minuto.',
    }
    // throw passa il problema al catch del componente che ha avviato l'operazione.
    throw new Error(
      messages[response.status] || body.error || 'Servizio non disponibile.',
    )
  }
  // Il chiamante riceve direttamente i dati deserializzati.
  return body
}

// All'inizio non conosciamo il numero di pagine disponibili.
/**
 * Unisce pagine da cento record fino alla prima pagina incompleta.
 * @param {string} path - Risorsa con eventuali filtri.
 * @param {boolean} [authenticated] - Propaga ad api la gestione del 401.
 * @returns {Promise<object[]>}
 * @see loadBeers (../App.jsx)
 * @see requests (../components/account/AdminMenu.jsx)
 * @see users (../components/account/AdminMenu.jsx)
 * @see BeerForm (../components/forms/BeerForm.jsx)
 * @see RelationEditor (../components/forms/RelationEditor.jsx)
 * @see loadReviews (../components/reviews/Reviews.jsx)
 */
export async function all(path, authenticated = true) {
  // rows conterrà le righe già scaricate.
  const rows = []
  // Se esiste già ?beer_id=12, i parametri successivi iniziano con &.
  const separator = path.includes('?') ? '&' : '?'
  // Una pagina piena può essere seguita da altri risultati.
  while (true) {
    // L'offset coincide con il numero di righe che abbiamo già ricevuto.
    const page = await api(
      path + separator + 'limit=100&offset=' + rows.length,
      undefined,
      authenticated,
    )
    // Lo spread aggiunge le singole righe evitando array annidati.
    rows.push(...page)
    // Una pagina parziale o vuota indica la fine dell'elenco.
    if (page.length < 100) return rows
  }
}

// Scansione e salvataggio usano lo stesso formato multipart.
/**
 * Invia una foto come multipart per la scansione o il salvataggio.
 * @param {File} file - Immagine scelta nel modulo.
 * @param {string} route - photos oppure photos/scan.
 * @returns {Promise<object>}
 * @see scan (../components/forms/BeerForm.jsx)
 * @see prepare (../components/forms/BeerForm.jsx)
 */
export function sendPhoto(file, route) {
  // Creiamo l'equivalente di un modulo HTML con un campo file.
  const body = new FormData()
  // La chiave foto deve coincidere con quella attesa da Multer.
  body.append('foto', file)
  // Il chiamante sceglie photos oppure photos/scan.
  return api(route, body)
}
