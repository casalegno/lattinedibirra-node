// useRef conserva il percorso della foto, useState aggiorna il codice mostrato.
import { useRef, useState } from 'react'
// Le icone distinguono la scansione dalla foto destinata alla scheda.
import { ScanBarcode, Camera, Plus } from 'lucide-react'
// all carica le opzioni dei menu, sendPhoto invia il file multipart.
import { all, sendPhoto } from '../../services/client'
// L'hook ignora i risultati se il modulo è già stato chiuso.
import useRequest from '../../hooks/useRequest'
// La struttura di base comprende nome e pulsante Salva.
import EntryForm from './EntryForm'
// Lo stile suggerisce il colore iniziale della birra.
import StyleColor from './StyleColor'
// React Select permette di cercare una voce digitando parte del nome.
import Select from 'react-select'

// Ogni riga collega la rotta GET al campo numerico della POST e alla sua etichetta.
const relations = [
  ['breweries', 'birrificio_id', 'Birrificio'],
  ['locations', 'location_id', 'Location'],
]
// La lista limita i file proposti dal browser. Il backend controlla i byte effettivi.
const formats = 'image/jpeg,image/png,image/webp'

// Definire la funzione fuori dal componente evita una nuova richiesta a ogni tasto premuto.
/**
 * Carica in parallelo i birrifici, le location e gli stili per i menu della birra.
 *
 * Chi la chiama? BeerForm passa la funzione a useRequest senza eseguirla.
 * L'effetto di useRequest invoca loadOptions(limited) al montaggio e quando cambia limited.
 *
 * @param {boolean} limited - Se vero, i menu sono nascosti e si evitano le tre richieste.
 * @returns {Promise<{breweries?: object[], locations?: object[], styles?: object[]}>} Opzioni per risorsa o oggetto vuoto.
 * @see ../../hooks/useRequest.js
 * @see useRequest in BeerForm (../../hooks/useRequest.js)
 */
async function loadOptions(limited) {
  // La modifica ridotta non presenta menu e non richiede dati aggiuntivi.
  if (limited) return {}
  // Promise.all avvia le tre letture in parallelo e mantiene l'ordine iniziale.
  const entries = await Promise.all(
    [
      ...relations.map(
        /**
         * Estrae il percorso della risorsa.
         * @param {Array} entry - Tupla con route.
         * @returns {string}
         * @see loadOptions → map
         */
        ([route]) => route,
      ),
      'styles',
    ].map(
      /**
       * Abbina il percorso ai record scaricati.
       * @param {string} route - Percorso API.
       * @returns {Promise<Array>}
       * @see loadOptions → map
       */
      async (route) => [route, await all(route)],
    ),
  )
  // Convertiamo le coppie in un oggetto, così options.styles contiene gli stili.
  return Object.fromEntries(entries)
}

/**
 * Mostra i campi della birra e affida l'invio a EntryForm.
 *
 * Chi lo usa? App.jsx sceglie BeerForm tramite forms[page] e lo rende come <Form>
 * per le pagine "beers" e "beer-edit". React richiama il componente quando cambiano
 * le proprietà o lo stato. Il pulsante + richiama onAdd senza smontare BeerForm.
 *
 * @component
 * @param {object} props - Proprietà ricevute da App.
 * @param {string} [props.initialCode] - Codice proposto dopo una scansione dal catalogo.
 * @param {object|null} [props.record] - Birra da modificare oppure null per la creazione.
 * @param {boolean} [props.limited] - Limita la modifica a foto, prezzo e data di acquisto.
 * @param {Record<string, Array<{id: number, nome: string}>>} [props.created] - Nuove opzioni raggruppate per risorsa.
 * @param {(resource: string) => void} [props.onAdd] - App.switchDialog apre il dialog della risorsa scelta.
 * @param {boolean} props.busy - App lo attiva durante una richiesta per evitare invii doppi.
 * @param {(action: () => Promise<void>) => Promise<void>} props.run - Funzione di App che esegue l'operazione e gestisce gli errori.
 * @param {(row: object) => void} props.onSaved - EntryForm la chiama con il record restituito dal server.
 * @returns {import('react').ReactElement} Modulo o messaggio di caricamento o errore.
 * @see ../../App.jsx
 * @see App — selezione dinamica del modulo (../../App.jsx)
 * @see RelationEditor — Form per la voce scelta (./RelationEditor.jsx)
 */
export default function BeerForm({
  initialCode = '',
  record = null,
  limited = false,
  created = {},
  onAdd,
  ...props
}) {
  // In attesa delle risposte usiamo un oggetto vuoto come valore iniziale.
  const {
    data: options = {},
    pending,
    error,
  } = useRequest(loadOptions, limited)
  // Lo stesso input accetta sia il testo digitato sia il risultato della scansione.
  const [code, setCode] = useState(record?.codice ?? initialCode)
  // Un ref mantiene il percorso se la POST della birra fallisce dopo l'upload.
  const uploaded = useRef(null)

  /**
   * Legge un codice da una foto e aggiorna il campo codice della birra.
   *
   * Chi la chiama? React esegue scan tramite onChange del selettore di file
   * "Leggi codice da una foto". Il campo foto della birra ha un gestore separato.
   *
   * @param {import('react').ChangeEvent<HTMLInputElement>} event - Evento che contiene il file scelto.
   * @returns {void} La richiesta asincrona viene affidata a props.run.
   * @see BeerForm — onChange del file destinato alla scansione
   */
  function scan(event) {
    // files è una lista. Qui interessa soltanto il primo elemento.
    const file = event.target.files[0]
    // Ripuliamo il selettore per consentire di riprovare anche con la stessa foto.
    event.target.value = ''
    // Se l'utente ha annullato la selezione, terminiamo senza contattare il server.
    if (!file) return
    // Usiamo la gestione comune di caricamento ed errori.
    props.run(
      /**
       * Legge il codice dalla foto senza archiviarla.
       * @returns {Promise<void>}
       * @see App.run (../../App.jsx) — azione passata da scan
       */
      async () => {
        // La rotta di scansione legge i pixel senza salvare il file.
        const { codice } = await sendPhoto(file, 'photos/scan')
        // I QR possono contenere più testo dei 250 caratteri ammessi dal catalogo.
        if (codice.length > 250)
          throw new Error('Il codice supera i 250 caratteri consentiti.')
        // Manteniamo il valore come stringa per preservare gli zeri iniziali.
        setCode(codice)
      },
    )
  }

  /**
   * Converte i campi numerici e aggiunge foto_path dopo l'eventuale caricamento.
   *
   * Chi la chiama? BeerForm passa prepare a EntryForm come proprietà. Dentro submit,
   * la funzione asincrona eseguita da run attende prepare(data, form) prima di inviare il JSON.
   *
   * @param {Record<string, string|number>} data - Oggetto aggiornato direttamente, senza crearne una copia.
   * @param {FormData} form - Campi originali da cui leggere il file scelto.
   * @returns {Promise<void>} Si risolve quando i dati sono pronti per POST o PATCH.
   * @see ./EntryForm.jsx
   * @see EntryForm — submit attende la funzione passata da BeerForm (./EntryForm.jsx)
   */
  async function prepare(data, form) {
    // FormData restituisce testo. Prisma si aspetta numeri per gli ID, il prezzo e il grado.
    for (const field of [
      'birrificio_id',
      'location_id',
      'stile_id',
      'abv',
      'prezzo_acquisto',
    ]) {
      // La presenza della chiave distingue lo zero da un campo lasciato vuoto.
      if (field in data) data[field] = Number(data[field])
    }
    // Il file della scheda ha un campo distinto da quello usato per la scansione.
    const photo = form.get('foto')
    // Un selettore vuoto produce un File senza nome.
    if (photo?.name) {
      // Riutilizziamo un caricamento riuscito se l'utente corregge solo altri campi.
      if (!uploaded.current)
        uploaded.current = (await sendPhoto(photo, 'photos')).foto_path
      // Nel JSON della birra salviamo il percorso relativo ricevuto dal backend.
      data.foto_path = uploaded.current
    }
  }

  // Montiamo i menu solo con le opzioni disponibili, così defaultValue trova gli ID salvati.
  if (record && pending) return <p>Caricamento…</p>
  // Senza le opzioni un salvataggio potrebbe cancellare i collegamenti originali.
  if (record && error) return <p role="alert">{error}</p>

  // I campi senza value vengono gestiti direttamente dal browser fino all'invio.
  return (
    <>
      <EntryForm
        {...props}
        resource="beers"
        prepare={prepare}
        pending={pending}
        record={record}
        limited={limited}
      >
        {!limited && (
          <>
            {/* Birrificio e location sono due selettori indipendenti. */}
            {relations.map(
              /**
               * Genera il menu e il pulsante della relazione.
               * @param {Array} entry - Tupla con route, name, label.
               * @returns {import('react').ReactElement}
               * @see BeerForm → map
               */
              ([route, name, label]) => {
                // Le nuove voci e quelle già presenti hanno entrambe i campi id e nome.
                const additions = created[route] ?? []
                // Ordiniamo una copia, così i dati ricevuti dal server rimangono invariati.
                const choices = [...additions, ...(options[route] ?? [])].sort(
                  /**
                   * Confronta i nomi delle due opzioni.
                   * @param {object} a - Primo termine.
                   * @param {object} b - Secondo termine.
                   * @returns {number}
                   * @see BeerForm → sort
                   */
                  (a, b) => a.nome.localeCompare(b.nome, 'it'),
                )
                // In modifica partiamo dal valore salvato. Dopo il + scegliamo la nuova voce.
                const selectedId = additions[0]?.id ?? record?.[name]
                // React Select richiede l'intero oggetto come valore iniziale.
                const initial =
                  choices.find(
                    /**
                     * Identifica il record preselezionato.
                     * @param {object} item - Elemento da valutare.
                     * @returns {boolean}
                     * @see BeerForm → find
                     */
                    (item) => item.id === selectedId,
                  ) ?? null
                return (
                  <div key={name} className="beer-relation">
                    <label htmlFor={name}>{label}</label>
                    <div className="relation-row">
                      {/* La key ricrea solo il select interessato per applicare il nuovo defaultValue. */}
                      <Select
                        key={selectedId ?? 'empty'}
                        className="relation-select"
                        classNamePrefix="relation"
                        inputId={name}
                        name={name}
                        options={choices}
                        defaultValue={initial}
                        // La ricerca usa il nome visibile, mentre FormData riceve soltanto l'ID.
                        getOptionLabel={
                          /**
                           * Mostra il nome e lo usa per la ricerca.
                           * @param {object} item - Elemento da valutare.
                           * @returns {string}
                           * @see BeerForm → Select.getOptionLabel
                           */
                          (item) => item.nome
                        }
                        getOptionValue={
                          /**
                           * Converte l’ID per il campo del form.
                           * @param {object} item - Elemento da valutare.
                           * @returns {string}
                           * @see BeerForm → Select.getOptionValue
                           */
                          (item) => String(item.id)
                        }
                        isClearable
                        isLoading={pending}
                        placeholder="Seleziona…"
                        loadingMessage={
                          /**
                           * Mostra il testo di attesa.
                           * @returns {string}
                           * @see BeerForm → Select.loadingMessage
                           */
                          () => 'Caricamento…'
                        }
                        noOptionsMessage={
                          /**
                           * Segnala la ricerca senza risultati.
                           * @returns {string}
                           * @see BeerForm → Select.noOptionsMessage
                           */
                          () => 'Nessun risultato'
                        }
                      />
                      {/* type button impedisce che il + invii il modulo della birra. */}
                      {onAdd && (
                        <button
                          type="button"
                          className="primary"
                          aria-label={'Aggiungi ' + label.toLowerCase()}
                          aria-controls={'dialog-' + route}
                          aria-haspopup="dialog"
                          disabled={pending || props.busy}
                          onClick={
                            /**
                             * Apre il dialog per la relazione mancante.
                             * @returns {void}
                             * @see BeerForm → onClick
                             */
                            () => onAdd(route)
                          }
                        >
                          <Plus aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              },
            )}
            <StyleColor
              styles={options.styles}
              initialStyleId={record?.stile_id ?? record?.stile?.id ?? ''}
              initialColor={record?.colore ?? ''}
            />
            {/* step ammette incrementi di un centesimo come nello schema del backend. */}
            <div className="pair">
              <label>
                Gradazione (%)
                <input
                  type="number"
                  step=".01"
                  min="0"
                  max="100"
                  name="abv"
                  defaultValue={record?.abv ?? ''}
                />
              </label>
              <label>
                Formato
                <input
                  placeholder="33 cl"
                  name="formato"
                  defaultValue={record?.formato ?? ''}
                />
              </label>
            </div>
          </>
        )}
        <div className="pair">
          <label>
            Prezzo (€)
            <input
              type="number"
              min="0"
              step=".01"
              max="99999999.99"
              name="prezzo_acquisto"
              defaultValue={record?.prezzo_acquisto ?? ''}
            />
          </label>
          <label>
            Data di acquisto
            <input
              type="date"
              name="data_acquisto"
              defaultValue={record?.data_acquisto?.slice(0, 10) ?? ''}
            />
          </label>
        </div>
        {!limited && (
          <>
            <label>
              Codice
              <input
                name="codice"
                value={code}
                onChange={
                  /**
                   * Conserva il codice come testo.
                   * @param {import('react').ChangeEvent<HTMLInputElement>} event - Evento del controllo.
                   * @returns {void}
                   * @see BeerForm → onChange
                   */
                  (event) => setCode(event.target.value)
                }
                maxLength={250}
              />
            </label>
            <label className="pick">
              <ScanBarcode />
              Leggi codice da una foto
              <input
                type="file"
                accept={formats}
                disabled={props.busy}
                onChange={scan}
              />
            </label>
          </>
        )}
        {/* Se cambia il file, invalidiamo il percorso precedente anche quando il nome coincide. */}
        <label>
          <span>
            <Camera /> Foto della birra
          </span>
          <input
            type="file"
            name="foto"
            accept={formats}
            disabled={props.busy}
            onChange={
              /**
               * Invalida la foto caricata in precedenza.
               * @returns {void}
               * @see BeerForm → onChange
               */
              () => {
                uploaded.current = null
              }
            }
          />
        </label>
        {!limited && (
          <label>
            Descrizione
            <textarea
              maxLength={10000}
              name="descrizione"
              defaultValue={record?.descrizione ?? ''}
            />
          </label>
        )}
      </EntryForm>
      {pending && <p>Caricamento…</p>}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
