// Il modulo comune contiene già l'unico campo richiesto per una location.
import EntryForm from './EntryForm'

// resource indica a EntryForm di inviare il nome a POST /api/locations.
export default function LocationForm(props) {
  return <EntryForm {...props} resource="locations" />
}
