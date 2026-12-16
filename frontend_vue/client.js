// La sessione termina chiudendo la scheda. Nessuna password viene memorizzata.
export const session = {
  get token() {
    return sessionStorage.getItem('token')
  },
  set token(value) {
    value
      ? sessionStorage.setItem('token', value)
      : sessionStorage.removeItem('token')
  },
}

// Il browser aggiunge il boundary multipart quando il corpo contiene una foto.
export async function api(path, data, authenticated = true) {
  const headers = {}
  if (authenticated && session.token)
    headers.Authorization = 'Bearer ' + session.token
  const file = data instanceof FormData
  if (data && !file) headers['Content-Type'] = 'application/json'
  const response = await fetch('/api/' + path, {
    headers,
    method: data ? 'POST' : 'GET',
    body: file ? data : JSON.stringify(data),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401 && authenticated) {
      session.token = null
      window.dispatchEvent(new Event('expired'))
    }
    const messages = {
      401: authenticated
        ? 'Sessione scaduta. Accedi di nuovo.'
        : 'Credenziali non valide.',
      409: 'Nome o codice già presente nel catalogo.',
      429: 'Troppi tentativi. Riprova tra un minuto.',
    }
    throw new Error(
      messages[response.status] || body.error || 'Servizio non disponibile.',
    )
  }
  return body
}

// Il backend restituisce fino a 100 record alla volta, senza conteggio totale.
export async function all(path, authenticated = true) {
  const rows = []
  const separator = path.includes('?') ? '&' : '?'
  while (true) {
    const page = await api(
      path + separator + 'limit=100&offset=' + rows.length,
      undefined,
      authenticated,
    )
    rows.push(...page)
    if (page.length < 100) return rows
  }
}
