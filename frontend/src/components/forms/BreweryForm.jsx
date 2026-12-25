// Il componente comune gestisce il nome obbligatorio e la chiamata POST.
import EntryForm from './EntryForm'

// Lo spread inoltra le proprietà di controllo ricevute da App.
/**
 * Configura EntryForm per il birrificio con nome, città e nazione.
 *
 * Chi lo usa? App.jsx seleziona BreweryForm dalla voce "breweries" di forms.
 * Dall'area personale lo rende come <Form> e passa saved a onSaved.
 * Dal pulsante + di BeerForm lo rende come <RelatedForm> e passa una funzione
 * che aggiunge la nuova opzione al menu e riapre la birra.
 *
 * RelationEditor passa record per precompilare i campi e attivare la PATCH in EntryForm.
 *
 * @component
 * @param {object} props - Proprietà inoltrate a EntryForm tramite lo spread.
 * @param {object} [props.record] - Voce esistente selezionata dall'amministratore.
 * @param {boolean} props.busy - App lo attiva durante una richiesta per evitare invii doppi.
 * @param {(action: () => Promise<void>) => Promise<void>} props.run - Funzione di App che esegue l'operazione e gestisce gli errori.
 * @param {(row: object) => void} props.onSaved - EntryForm la chiama con il record restituito dal server.
 * @returns {import('react').ReactElement} Modulo collegato a POST e PATCH di /api/breweries.
 * @see ../../App.jsx
 * @see ./EntryForm.jsx
 * @see App — selezione dinamica del modulo (../../App.jsx)
 * @see RelationEditor — Form per la voce scelta (./RelationEditor.jsx)
 */
export default function BreweryForm(props) {
  // I due label diventano children di EntryForm. I name corrispondono alle colonne Prisma.
  return (
    <EntryForm {...props} resource="breweries">
      <label>
        Città
        <input name="citta" defaultValue={props.record?.citta ?? ''} />
      </label>
      <label>
        Nazione
        <input name="nazione" defaultValue={props.record?.nazione ?? ''} />
      </label>
    </EntryForm>
  )
}
