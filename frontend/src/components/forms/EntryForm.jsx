// I valori dei campi vengono convertiti nel formato previsto dalle API.
import { api } from '../../services/client'

// I tre moduli di creazione condividono nome, pulsante e gestione del salvataggio.
// children permette a ciascun modulo di aggiungere soltanto i propri campi.
/**
 * Gestisce il modulo HTML comune e decide se creare o aggiornare un record.
 *
 * Chi lo usa? BeerForm, BreweryForm e LocationForm rendono <EntryForm>.
 * Ogni componente sceglie resource e può inserire altri campi tra i tag JSX.
 * React rende disponibili questi campi nella proprietà children.
 *
 * @component
 * @param {object} props - Configurazione ricevuta dal componente chiamante.
 * @param {'beers'|'breweries'|'locations'} props.resource - Percorso API senza il prefisso /api/.
 * @param {boolean} props.busy - App lo attiva durante una richiesta per evitare invii doppi.
 * @param {(action: () => Promise<void>) => Promise<void>} props.run - Funzione di App che esegue l'operazione e gestisce gli errori.
 * @param {(row: object) => void} props.onSaved - EntryForm la chiama con il record restituito dal server.
 * @param {import('react').ReactNode} [props.children] - Campi specifici aggiunti dal chiamante.
 * @param {(data: Record<string, string|number>, form: FormData) => Promise<void>} [props.prepare] - Preparazione fornita da BeerForm.
 * @param {boolean} [props.pending] - Blocca il salvataggio mentre si caricano i menu.
 * @param {object|null} [props.record] - Record originale usato per costruire la PATCH.
 * @param {boolean} [props.limited] - Nasconde il nome e ne esclude la validazione.
 * @returns {import('react').ReactElement} Modulo con pulsante Salva.
 * @see BeerForm (./BeerForm.jsx)
 * @see BreweryForm (./BreweryForm.jsx)
 * @see LocationForm (./LocationForm.jsx)
 */
export default function EntryForm({
  resource,
  busy,
  run,
  onSaved,
  children,
  prepare,
  pending,
  record = null,
  limited = false,
}) {
  /**
   * Raccoglie i campi e avvia il salvataggio della risorsa.
   *
   * Chi la chiama? React esegue submit attraverso onSubmit del form, anche quando
   * l'utente invia con Invio. Il gestore passa a run una funzione asincrona che
   * chiama prepare se presente, poi api e infine onSaved se il server conferma.
   *
   * @param {import('react').FormEvent<HTMLFormElement>} event - currentTarget identifica il modulo inviato.
   * @returns {void} Il gestore avvia run e lascia ad App la gestione degli errori.
   * @see ../../services/client.js
   * @see EntryForm — onSubmit del form
   */
  function submit(event) {
    // Gestiamo l'invio con fetch conservando la pagina corrente.
    event.preventDefault()
    // La lettura va eseguita mentre currentTarget indica ancora il modulo.
    const form = new FormData(event.currentTarget)
    // run intercetta sia i problemi di preparazione sia gli errori del server.
    run(
      /**
       * Prepara i campi e invia solo i dati validi.
       * @returns {Promise<void>}
       * @see App.run (../../App.jsx) — azione passata da submit
       */
      async () => {
        // L'oggetto iniziale è vuoto per omettere i campi facoltativi non compilati.
        const data = {}
        // FormData restituisce una coppia nome e valore per ogni controllo con name.
        for (const [name, value] of form) {
          // I file sono gestiti separatamente. Qui puliamo solo le stringhe non vuote.
          if (typeof value === 'string' && value.trim())
            data[name] = value.trim()
        }
        // required da solo accetta gli spazi. Dopo trim serve ancora un nome.
        if (!limited && !data.nome) throw new Error('Inserisci un nome.')
        // Solo il modulo della birra deve convertire numeri e caricare una foto.
        if (prepare) await prepare(data, form)
        // PATCH distingue un campo omesso (invariato) da null (valore cancellato).
        if (record) {
          // Consideriamo solo i controlli presenti nel modulo del ruolo corrente.
          for (const [name, value] of form) {
            // Il caricamento ha già tradotto il file nel campo foto_path.
            if (typeof value !== 'string') continue
            // Il browser mostra solo la parte della data precedente alla T del formato ISO.
            const original =
              name === 'data_acquisto'
                ? record[name]?.slice(0, 10)
                : record[name]
            // I decimali di Prisma possono arrivare come stringhe, ad esempio "3.50".
            const previous =
              original != null && typeof data[name] === 'number'
                ? Number(original)
                : original
            // Un valore vuoto cancella solo un dato che esisteva in precedenza.
            if (!value.trim() && original != null) data[name] = null
            // Escludiamo i campi invariati per non sovrascrivere modifiche concorrenti.
            if (data[name] === previous) delete data[name]
          }
          // L'API rifiuta un oggetto vuoto.
          if (!Object.keys(data).length)
            throw new Error('Nessuna modifica da salvare.')
        }
        // La modifica usa l'ID del record e PATCH; la creazione usa la risorsa e POST.
        const path = record ? resource + '/' + record.id : resource
        const method = record ? 'PATCH' : 'POST'
        // Usiamo il record restituito dal server, aggiornato oppure appena creato.
        onSaved(await api(path, data, true, method))
      },
    )
  }
  // Impediamo il doppio invio e aspettiamo eventuali opzioni in caricamento.
  return (
    <form onSubmit={submit}>
      {/* Nel modulo ridotto omettiamo il nome anche dai dati inviati. */}
      {!limited && (
        <label>
          Nome *
          <input
            name="nome"
            required
            maxLength={250}
            defaultValue={record?.nome || ''}
          />
        </label>
      )}
      {children}
      <button className="primary" disabled={busy || pending}>
        {busy ? 'Attendi…' : 'Salva'}
      </button>
    </form>
  )
}
