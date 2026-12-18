// Il modulo comune contiene già l'unico campo richiesto per una location.
import EntryForm from './EntryForm'

// resource indica a EntryForm di inviare il nome a POST /api/locations.
/**
 * Configura EntryForm per la location con il solo nome.
 *
 * Chi lo usa? App.jsx seleziona LocationForm dalla voce "locations" di forms.
 * Dall'area personale lo rende come <Form> e passa saved a onSaved.
 * Dal pulsante + di BeerForm lo rende come <RelatedForm> e passa una funzione
 * che aggiunge la nuova opzione al menu e riapre la birra.
 *
 * @component
 * @param {object} props - Proprietà inoltrate a EntryForm tramite lo spread.
 * @param {boolean} props.busy - App lo attiva durante una richiesta per evitare invii doppi.
 * @param {(action: () => Promise<void>) => Promise<void>} props.run - Funzione di App che esegue l'operazione e gestisce gli errori.
 * @param {(row: object) => void} props.onSaved - EntryForm la chiama con il record restituito dal server.
 * @returns {import('react').ReactElement} Modulo collegato a POST /api/locations.
 * @see ../../App.jsx
 * @see ./EntryForm.jsx
 */
export default function LocationForm(props) {
  return <EntryForm {...props} resource="locations" />
}
