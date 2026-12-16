// Il componente comune gestisce il nome obbligatorio e la chiamata POST.
import EntryForm from './EntryForm'

// Lo spread inoltra le proprietà di controllo ricevute da App.
export default function BreweryForm(props) {
  // I due label diventano children di EntryForm. I name corrispondono alle colonne Prisma.
  return (
    <EntryForm {...props} resource="breweries">
      <label>
        Città
        <input name="citta" />
      </label>
      <label>
        Nazione
        <input name="nazione" />
      </label>
    </EntryForm>
  )
}
