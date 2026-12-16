// I valori dei campi vengono convertiti nel formato previsto dalle API.
import { api } from '../../services/client'

// I tre moduli di creazione condividono nome, pulsante e gestione del salvataggio.
// children permette a ciascun modulo di aggiungere soltanto i propri campi.
export default function EntryForm({
  resource,
  busy,
  run,
  onSaved,
  children,
  prepare,
  pending,
}) {
  function submit(event) {
    // Gestiamo l'invio con fetch conservando la pagina corrente.
    event.preventDefault()
    // La lettura va eseguita mentre currentTarget indica ancora il modulo.
    const form = new FormData(event.currentTarget)
    // run intercetta sia i problemi di preparazione sia gli errori del server.
    run(async () => {
      // L'oggetto iniziale è vuoto per omettere i campi facoltativi non compilati.
      const data = {}
      // FormData restituisce una coppia nome e valore per ogni controllo con name.
      for (const [name, value] of form) {
        // I file sono gestiti separatamente. Qui puliamo solo le stringhe non vuote.
        if (typeof value === 'string' && value.trim()) data[name] = value.trim()
      }
      // required da solo accetta gli spazi. Dopo trim serve ancora un nome.
      if (!data.nome) throw new Error('Inserisci un nome.')
      // Solo il modulo della birra deve convertire numeri e caricare una foto.
      if (prepare) await prepare(data, form)
      // Usiamo il record restituito dal server, che comprende anche l'ID assegnato.
      onSaved(await api(resource, data))
    })
  }
  // Impediamo il doppio invio e aspettiamo eventuali opzioni in caricamento.
  return (
    <form onSubmit={submit}>
      <label>
        Nome *<input name="nome" required maxLength={250} />
      </label>
      {children}
      <button className="primary" disabled={busy || pending}>
        {busy ? 'Attendi…' : 'Salva'}
      </button>
    </form>
  )
}
