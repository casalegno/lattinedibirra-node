// Conserviamo la voce scelta mentre l'amministratore compila il modulo.
import { useState } from 'react'
// Il menu con ricerca è lo stesso usato nella scheda della birra.
import Select from 'react-select'
// L'hook gestisce attesa ed errori durante il caricamento.
import useRequest from '../../hooks/useRequest'
// all segue la paginazione anche quando ci sono più di cento risultati.
import { all } from '../../services/client'

/**
 * useRequest chiama questa funzione quando App apre una delle tre finestre.
 * @param {'breweries'|'locations'|'beers'} resource - Risorsa da leggere tramite GET.
 * @returns {Promise<object[]>} Voci ordinate per nome, anche se prive di birre.
 * @see useRequest in RelationEditor (../../hooks/useRequest.js)
 */
async function loadOptions(resource) {
  // La lista restituita da all appartiene a questa finestra.
  const rows = await all(resource)
  return rows.sort(
    /**
     * Confronta i nomi delle voci in italiano.
     * @param {object} a - Primo termine.
     * @param {object} b - Secondo termine.
     * @returns {number}
     * @see loadOptions → sort
     */
    (a, b) => a.nome.localeCompare(b.nome, 'it'),
  )
}

/**
 * App rende questo selettore dai comandi amministrativi dell'area personale.
 * @param {object} props - Dati e funzioni passati da App.
 * @param {string} props.resource - Nome della risorsa usato nell'URL.
 * @param {import('react').ComponentType} props.Form - BreweryForm, LocationForm o BeerForm.
 * @param {boolean} props.busy - Blocca il menu durante il salvataggio.
 * @param {Function} props.run - Gestisce attesa ed errori di EntryForm.
 * @param {Function} props.onSaved - Aggiorna il catalogo con la risposta della PATCH.
 * @param {string} props.addLabel - Testo del pulsante di creazione.
 * @param {Function} props.onAdd - App apre il modulo vuoto della risorsa.
 * @param {Function} props.onSelect - Pulisce gli errori relativi alla scelta precedente.
 * @returns {import('react').ReactElement} Menu e modulo della voce scelta.
 * @see App — pannelli di gestione delle birre, dei birrifici e delle location (../../App.jsx)
 */
export default function RelationEditor({
  resource,
  Form,
  busy,
  run,
  onSaved,
  onSelect,
  addLabel,
  onAdd,
}) {
  // Carichiamo l'elenco completo a ogni apertura per includere anche le ultime aggiunte.
  const { data = [], pending, error } = useRequest(loadOptions, resource)
  // Prima della scelta non montiamo il modulo, evitando una creazione accidentale.
  const [record, setRecord] = useState(null)
  // L'etichetta identifica il menu anche per chi usa un lettore di schermo.
  const label = {
    breweries: 'Birrificio',
    locations: 'Location',
    beers: 'Birra',
  }[resource]

  return (
    <div className="account">
      {/* La creazione resta disponibile anche quando non ci sono record da selezionare. */}
      <button className="primary" disabled={busy} onClick={onAdd}>
        {addLabel}
      </button>
      {error && <p role="alert">{error}</p>}
      <div>
        <label htmlFor="edit-relation">{label}</label>
        <Select
          inputId="edit-relation"
          className="relation-select"
          classNamePrefix="relation"
          placeholder="Cerca per nome…"
          noOptionsMessage={
            /**
             * Segnala l’assenza di voci.
             * @returns {string}
             * @see RelationEditor → Select.noOptionsMessage
             */
            () => 'Nessun risultato'
          }
          options={data}
          // Il birrificio e il codice aiutano a distinguere birre omonime.
          getOptionLabel={
            /**
             * Distingue le birre anche tramite birrificio e codice.
             * @param {object} item - Elemento da valutare.
             * @returns {string}
             * @see RelationEditor → Select.getOptionLabel
             */
            (item) =>
              resource === 'beers'
                ? [item.nome, item.birrificio?.nome, item.codice]
                    .filter(Boolean)
                    .join(' · ')
                : item.nome
          }
          getOptionValue={
            /**
             * Usa l’ID come chiave del menu.
             * @param {object} item - Elemento da valutare.
             * @returns {string}
             * @see RelationEditor → Select.getOptionValue
             */
            (item) => String(item.id)
          }
          value={record}
          isLoading={pending}
          loadingMessage={
            /**
             * Indica che le opzioni sono in arrivo.
             * @returns {string}
             * @see RelationEditor → Select.loadingMessage
             */
            () => 'Caricamento…'
          }
          isDisabled={busy || Boolean(error)}
          onChange={
            /**
             * Seleziona la voce e cancella eventuali errori.
             * @param {object} item - Elemento da valutare.
             * @returns {void}
             * @see RelationEditor → Select.onChange
             */
            (item) => {
              // Cambiare voce azzera anche l'eventuale errore della precedente.
              onSelect()
              setRecord(item)
            }
          }
        />
      </div>
      {/* Cambiando ID React ricrea i campi con i valori della nuova voce. */}
      {record && (
        <Form
          key={record.id}
          record={record}
          busy={busy}
          run={run}
          onSaved={onSaved}
        />
      )}
    </div>
  )
}
