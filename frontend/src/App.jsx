// useState conserva i dati, useEffect sincronizza la pagina con il browser.
import { useState, useEffect } from 'react'
// La spunta accompagna i messaggi di conferma.
import { Check } from 'lucide-react'
// Il client gestisce HTTP, paginazione e sessione.
import { api, all } from './services/client'
// Gli hook raggruppano le letture asincrone e i criteri del catalogo.
import useRequest from './hooks/useRequest'
import useCatalog from './hooks/useCatalog'
// La barra superiore e la finestra sono condivise tra tutte le schermate.
import Header from './components/layout/Header'
import Dialog from './components/layout/Dialog'
// La griglia apre il dettaglio della birra selezionata.
import Catalog from './components/catalog/Catalog'
// Il lettore è pubblico come la ricerca per codice.
import BarcodeScanner from './components/catalog/BarcodeScanner'
import BeerDetail from './components/catalog/BeerDetail'
// Questi componenti gestiscono l'accesso e il menu personale.
import LoginForm from './components/account/LoginForm'
import Account from './components/account/Account'
// Il modulo pubblico raccoglie soltanto nome e telefono.
import AccessForm from './components/account/AccessForm'
// Il pannello riservato elenca gli utenti e riutilizza lo stesso modulo per crearli e modificarli.
import { UserTable } from './components/account/AdminMenu'
import UserForm from './components/account/UserForm'
// Ogni risorsa ha il proprio modulo di inserimento.
import BeerForm from './components/forms/BeerForm'
import BreweryForm from './components/forms/BreweryForm'
import LocationForm from './components/forms/LocationForm'
// Seleziona un birrificio o una location prima di aprirne il modulo di modifica.
import RelationEditor from './components/forms/RelationEditor'

// Una sola tabella fornisce i titoli sia ai pulsanti sia alle finestre.
const labels = {
  scan: 'Leggi codice',
  login: 'Accedi',
  account: 'Area personale',
  request: 'Richiedi accesso',
  approve: 'Registra utente',
  users: 'Gestione utenti',
  'new-user': 'Aggiungi utente',
  'edit-user': 'Modifica utente',
  beers: 'Aggiungi birra',
  'beer-edit': 'Modifica birra',
  breweries: 'Aggiungi birrificio',
  locations: 'Aggiungi location',
  'edit-brewery': 'Gestione birrificio',
  'edit-location': 'Gestione location',
  'manage-beers': 'Gestione birre',
}
// Questa mappa permette di scegliere il componente in base al nome della risorsa.
const forms = {
  beers: BeerForm,
  'beer-edit': BeerForm,
  breweries: BreweryForm,
  locations: LocationForm,
}
// Le tre pagine di gestione condividono il selettore amministrativo.
const editors = {
  // La risorsa individua il modulo e la proprietà identifica la relazione nella birra.
  'manage-beers': { resource: 'beers' },
  'edit-brewery': { resource: 'breweries', field: 'birrificio' },
  'edit-location': { resource: 'locations', field: 'location' },
}
// Il catalogo è consultabile anche senza autenticazione.
/**
 * Scarica tutte le pagine del catalogo pubblico senza richiedere il login.
 * @returns {Promise<object[]>}
 * @see useRequest in App (./hooks/useRequest.js)
 */
const loadBeers = () => all('beers', false)

// App coordina solo le informazioni che devono essere condivise fra più schermate.
/**
 * Coordina il catalogo, il profilo e la navigazione fra le finestre.
 * @returns {import('react').ReactElement}
 * @see main — root.render(<App />) (./main.jsx)
 */
export default function App() {
  // Cambiare tentativo chiede all'hook di ripetere la GET dopo un errore.
  const [attempt, setAttempt] = useState(0)
  // Il valore di riserva evita di chiamare filter su undefined durante il caricamento.
  const {
    data: initial = [],
    pending,
    error: loadError,
  } = useRequest(loadBeers, attempt)
  // Le birre appena registrate compaiono subito prima delle righe iniziali.
  const [added, setAdded] = useState([])
  // La lista combinata resta separata dai dati originali ricevuti dalla GET.
  // Le medie cambiano senza spostare la birra in cima al catalogo.
  const [ratings, setRatings] = useState({})
  // Manteniamo gli aggiornamenti separati per tipo perché i due ID possono coincidere.
  const [relations, setRelations] = useState({ birrificio: {}, location: {} })
  const beers = [
    ...added,
    ...initial.filter(
      /**
       * Esclude le birre già aggiornate in memoria.
       * @param {object} row - Record corrente.
       * @returns {boolean}
       * @see App → filter
       */
      (row) =>
        !added.some(
          /**
           * Confronta gli ID delle due versioni.
           * @param {object} item - Elemento da valutare.
           * @returns {boolean}
           * @see App → some
           */
          (item) => item.id === row.id,
        ),
    ),
  ].map(
    /**
     * Integra la media e le relazioni aggiornate.
     * @param {object} row - Record corrente.
     * @returns {object}
     * @see App → map
     */
    (row) => ({
      ...row,
      ...ratings[row.id],
      // Ogni birra collegata riceve la stessa modifica, comprese quelle appena inserite.
      birrificio: relations.birrificio[row.birrificio_id] ?? row.birrificio,
      location: relations.location[row.location_id] ?? row.location,
    }),
  )
  // Il profilo è null per i visitatori.
  const [user, setUser] = useState(null)
  // Una stringa vuota significa che non è aperta alcuna finestra.
  const [page, setPage] = useState('')
  // Una richiesta e un account possono avere lo stesso ID. La pagina distingue i due casi.
  const [selectedUser, selectUser] = useState(null)
  // Ricordiamo la gestione di origine senza cambiare il percorso di chi arriva dallo scanner.
  const [returnPage, setReturnPage] = useState('')
  // Chiudendo una finestra secondaria si torna al pannello che l'ha aperta.
  const parentPage = {
    request: 'login',
    approve: 'account',
    users: 'account',
    'edit-brewery': 'account',
    'edit-location': 'account',
    'manage-beers': 'account',
    'new-user': 'users',
    'edit-user': 'users',
  }[page]
  // Memorizziamo dove tornare dopo un login, ad esempio alla recensione.
  const [destination, setDestination] = useState('account')
  // La birra scelta resta disponibile anche quando il login sostituisce la scheda.
  const [current, setCurrent] = useState(null)
  // busy blocca i doppi invii, error mostra il problema del modulo attivo.
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // I messaggi temporanei sono visibili anche fuori dalla finestra.
  const [notice, notify] = useState('')
  // Il catalogo calcola i risultati usando anche le preferite locali.
  const catalog = useCatalog(beers, notify)
  // L'iniziale maiuscola permette di usare la variabile come tag JSX.
  const Form = forms[page]
  // La modifica delle relazioni è disponibile soltanto dal menu amministratore.
  const editor = user?.ruolo === 'admin' && editors[page]
  // La pagina resta "beers" mentre cambia soltanto la finestra visibile.
  const [secondary, setSecondary] = useState('')
  // Conserviamo solo le nuove opzioni salvate sul server. I campi della birra restano nel DOM.
  const [created, setCreated] = useState({})

  // Una stringa vuota riporta alla birra anche dopo Escape o un clic su Chiudi.
  /**
   * Mostra il modulo secondario mantenendo montati i campi della birra.
   * @param {string} resource - breweries o locations per aprire il modulo, stringa vuota per tornare alla birra.
   * @returns {void}
   * @see BeerForm — onAdd (./components/forms/BeerForm.jsx)
   * @see App — onClose e onSaved dei dialog secondari
   */
  function switchDialog(resource) {
    // Gli errori riguardano il modulo che li ha generati.
    setError('')
    // La risorsa è anche la chiave del modulo da mostrare.
    setSecondary(resource)
  }

  // Il codice resta in App durante il login e si azzera a ogni nuova apertura ordinaria.
  const [initialCode, setInitialCode] = useState('')

  /**
   * Prepara la navigazione e ricorda la destinazione quando serve prima il login.
   * @param {string} target - Chiave della pagina da aprire.
   * @param {string} [code] - Codice da proporre nella nuova birra dopo la scansione.
   * @returns {void}
   * @see Header — onAccount (./components/layout/Header.jsx)
   * @see Catalog — onScan (./components/catalog/Catalog.jsx)
   * @see Dialog — onEdit (./components/layout/Dialog.jsx)
   * @see BarcodeScanner — onCreate (./components/catalog/BarcodeScanner.jsx)
   * @see LoginForm — onRequest (./components/account/LoginForm.jsx)
   * @see Account — pulsanti (./components/account/Account.jsx)
   * @see AdminMenu — gestione utenti (./components/account/AdminMenu.jsx)
   * @see RelationEditor — onAdd (./components/forms/RelationEditor.jsx)
   * @see App — manage, userSaved, relationSaved e detail
   */
  function open(target, code = '') {
    // Solo Aggiungi dentro un pannello di gestione deve tornare al relativo selettore.
    setReturnPage(editor?.resource === target ? page : '')
    // Una nuova pagina ricarica i menu dal server e riparte dalla finestra principale.
    setSecondary('')
    setCreated({})
    // Conserviamo il codice solo quando si accetta di inserire una nuova birra.
    setInitialCode(target === 'beers' ? code : '')
    // Un errore del modulo precedente non deve apparire sul nuovo.
    setError('')
    // Scheda, scansione e richiesta di accesso sono disponibili anche ai visitatori.
    if (!user && !['detail', 'scan', 'request'].includes(target)) {
      // Ricordiamo la destinazione richiesta prima di mostrare le credenziali.
      setDestination(target)
      // Il return interrompe la funzione e mantiene aperta la schermata di login.
      return setPage('login')
    }
    // Quando il profilo esiste si può passare direttamente al modulo.
    setPage(target)
  }

  // AdminMenu e UserTable passano la riga da mostrare nel modulo amministrativo.
  /**
   * Seleziona la richiesta o il profilo e apre la pagina amministrativa corrispondente.
   * @param {string} target - approve, new-user oppure edit-user.
   * @param {object|null} row - Richiesta o utente scelto, null per un nuovo account.
   * @returns {void}
   * @see AdminMenu — pulsante della richiesta (./components/account/AdminMenu.jsx)
   * @see UserTable — aggiunta e modifica (./components/account/AdminMenu.jsx)
   */
  function manage(target, row) {
    selectUser(row)
    open(target)
  }

  // Dopo il salvataggio ricarichiamo l'elenco di partenza rimontandone il componente.
  /**
   * Ricarica il pannello di origine e aggiorna il profilo se è cambiato quello corrente.
   * @param {object|null} row - Profilo salvato o null se la richiesta è stata scartata.
   * @returns {void}
   * @see UserForm — submit e discard tramite onDone (./components/account/UserForm.jsx)
   */
  function userSaved(row) {
    // Se l'amministratore cambia il proprio nome aggiorniamo anche l'intestazione.
    if (row?.id === user.id) setUser(row)
    selectUser(null)
    open(parentPage)
    notify(row ? 'Utente salvato' : 'Richiesta scartata')
  }

  /**
   * EntryForm richiama questa funzione dopo una PATCH riuscita da RelationEditor.
   * @param {object} row - Record aggiornato restituito dal server.
   * @returns {void}
   * @see RelationEditor — onSaved per birrifici e location (./components/forms/RelationEditor.jsx)
   * @see EntryForm — submit (./components/forms/EntryForm.jsx)
   */
  function relationSaved(row) {
    // Conserviamo anche le modifiche precedenti agli altri elementi del catalogo.
    const { field } = editor
    setRelations(
      /**
       * Conserva gli altri record aggiornati.
       * @param {object} old - Stato precedente.
       * @returns {object}
       * @see relationSaved → setRelations
       */
      (old) => ({
        ...old,
        [field]: { ...old[field], [row.id]: row },
      }),
    )
    // Torniamo al menu di partenza senza perdere filtri e preferite.
    open('account')
    notify(row.nome + ' · Modifiche salvate')
  }

  /**
   * Seleziona la birra e apre la scheda pubblica.
   * @param {object} beer - Record completo, incluse relazioni e voti.
   * @returns {void}
   * @see BeerCard — onDetail ricevuta da Catalog (./components/catalog/BeerCard.jsx)
   * @see BarcodeScanner — ricerca riuscita (./components/catalog/BarcodeScanner.jsx)
   * @see App — saved
   */
  function detail(beer) {
    // Salviamo l'intero record per evitare una richiesta al dettaglio protetto.
    setCurrent(beer)
    // React applica i due aggiornamenti nello stesso rendering.
    open('detail')
  }

  // Esci richiede al server di cancellare il cookie, inaccessibile a JavaScript.
  /**
   * Chiede di eliminare il cookie e aggiorna il profilo dopo la conferma.
   * @returns {void}
   * @see Account — pulsante Esci (./components/account/Account.jsx)
   */
  function logout() {
    // In caso di errore manteniamo la finestra aperta per permettere un nuovo tentativo.
    run(
      /**
       * Termina la sessione prima di pulire il profilo.
       * @returns {Promise<void>}
       * @see logout → run
       */
      async () => {
        // La risposta elimina il cookie anche se la sessione è già scaduta.
        await api('auth/logout', {}, false)
        // Aggiorniamo la pagina solo dopo la conferma del server.
        clearProfile()
      },
    )
  }

  // Una sessione scaduta richiede solo la pulizia dell'interfaccia.
  /**
   * Chiude i moduli privati e azzera il profilo locale.
   * @returns {void}
   * @see App — logout ed expired
   */
  function clearProfile() {
    // Chiudiamo anche l'eventuale modulo secondario.
    setSecondary('')
    selectUser(null)
    setUser(null)
    // La rimozione del dialog elimina anche i dati privati dei moduli.
    setPage('')
  }

  // Alla riapertura il browser invia automaticamente il cookie a /api/auth/me.
  useEffect(
    /**
     * Verifica il profilo e registra la scadenza della sessione.
     * @returns {Function}
     * @see App → useEffect
     */
    () => {
      // Ignoriamo le risposte che arrivano dopo lo smontaggio o un nuovo login.
      let active = true
      // Un 401 durante un'azione protetta richiede un nuovo accesso.
      /**
       * Riporta al catalogo pubblico quando il server rifiuta una sessione attiva.
       * @returns {void}
       * @see client — api emette expired (./services/client.js)
       * @see App — listener registrato da useEffect
       */
      function expired() {
        clearProfile()
        notify('Sessione scaduta. Accedi di nuovo.')
      }
      // Registriamo il gestore anche per le richieste successive al ripristino.
      window.addEventListener('expired', expired)
      // false evita un avviso di sessione scaduta ai visitatori senza cookie.
      if (!user)
        api('auth/me', undefined, false)
          .then(
            /**
             * Ripristina solo un profilo ancora attuale.
             * @param {object} profile - Profilo verificato.
             * @returns {void}
             * @see App → then
             */
            (profile) => {
              // Il backend verifica la firma e rilegge il ruolo dal database.
              if (active) setUser(profile)
            },
          )
          // Se la verifica fallisce il catalogo resta consultabile come visitatore.
          .catch(
            /**
             * Lascia il catalogo accessibile al visitatore.
             * @returns {void}
             * @see App → catch
             */
            () => {},
          )
      // React esegue la pulizia prima di ripetere l'effetto con il nuovo profilo.
      /**
       * Rimuove il listener e ignora risposte tardive.
       * @returns {void}
       * @see App → useEffect
       */
      return () => {
        active = false
        window.removeEventListener('expired', expired)
      }
    },
    [user],
  )

  // Il messaggio scompare automaticamente dopo tre secondi e mezzo.
  useEffect(
    /**
     * Programma la scomparsa della conferma.
     * @returns {Function|undefined}
     * @see App → useEffect
     */
    () => {
      // Senza testo non serve un timer.
      if (!notice) return
      // Memorizziamo il timer per poterlo annullare se arriva un altro messaggio.
      const timer = setTimeout(
        /**
         * Nasconde il messaggio dopo 3,5 secondi.
         * @returns {void}
         * @see App → setTimeout
         */
        () => notify(''),
        3500,
      )
      // La pulizia impedisce a un vecchio timer di cancellare un messaggio più recente.
      /**
       * Annulla il timer precedente.
       * @returns {void}
       * @see App → useEffect
       */
      return () => clearTimeout(timer)
    },
    [notice],
  )

  // Tutti i moduli usano questa funzione per gestire un invio asincrono.
  /**
   * Esegue una sola operazione per volta e rende visibili gli errori nel dialog attivo.
   * @param {() => Promise<void>} action - Funzione asincrona eseguita dopo il controllo di busy.
   * @returns {Promise<void>}
   * @see App — logout
   * @see AccessForm — submit (./components/account/AccessForm.jsx)
   * @see LoginForm — submit (./components/account/LoginForm.jsx)
   * @see UserForm — submit e discard (./components/account/UserForm.jsx)
   * @see BeerForm — scan (./components/forms/BeerForm.jsx)
   * @see EntryForm — submit (./components/forms/EntryForm.jsx)
   * @see Reviews — publish (./components/reviews/Reviews.jsx)
   */
  async function run(action) {
    // Se un invio è già in corso evitiamo di duplicare i dati.
    if (busy) return
    // I pulsanti ricevono busy come prop e si disabilitano.
    setBusy(true)
    // Rimuoviamo eventuali errori prima di riprovare.
    setError('')
    try {
      // Ogni modulo sceglie quale operazione passare a run.
      await action()
    } catch (problem) {
      // Il messaggio del client compare nella finestra attiva.
      setError(problem.message)
    } finally {
      // finally viene eseguito sia in caso di successo sia dopo un errore.
      setBusy(false)
    }
  }

  /**
   * Aggiorna il catalogo e apre il dettaglio della birra oppure torna al selettore di origine.
   * @param {object} row - Record restituito dalla POST o dalla PATCH.
   * @returns {void}
   * @see EntryForm — submit tramite onSaved (./components/forms/EntryForm.jsx)
   * @see RelationEditor — gestione birre (./components/forms/RelationEditor.jsx)
   */
  function saved(row) {
    // Il server restituisce la media aggiornata anche dopo una modifica.
    if (page === 'beer-edit' || page === 'manage-beers')
      setRatings(
        /**
         * Rimuove la media locale ormai sostituita dal server.
         * @param {object} old - Stato precedente.
         * @returns {object}
         * @see saved → setRatings
         */
        (old) => ({ ...old, [row.id]: undefined }),
      )
    // Dopo la creazione di una birra apriamo il dettaglio con i dati confermati.
    if (page === 'beers' || page === 'beer-edit' || page === 'manage-beers') {
      // Lo spread crea una nuova lista con il record più recente per primo.
      setAdded(
        /**
         * Porta in testa il record salvato.
         * @param {object[]} previous - Elenco prima della modifica.
         * @returns {object[]}
         * @see saved → setAdded
         */
        (previous) => [
          row,
          ...previous.filter(
            /**
             * Scarta la versione precedente della birra.
             * @param {object} item - Elemento da valutare.
             * @returns {boolean}
             * @see saved → filter
             */
            (item) => item.id !== row.id,
          ),
        ],
      )
      // Rimuoviamo eventuali filtri che nasconderebbero la nuova birra.
      catalog.switchTab(false, 'recent')
      // Mostriamo la nuova scheda senza ricaricare il catalogo.
      detail(row)
    } else {
      // Riapriamo il selettore amministrativo con l'elenco aggiornato, se presente.
      setPage(returnPage)
      setReturnPage('')
    }
    // La conferma usa il nome restituito dal database.
    notify(row.nome + ' · Salvataggio completato')
  }

  // Un solo messaggio viene mostrato nel punto accessibile della pagina attiva.
  const message = notice && (
    <div role="status">
      <Check />
      {notice}
    </div>
  )
  // La barra e il catalogo restano montati anche quando cambia il contenuto del dialog.
  return (
    <>
      <Header
        user={user}
        favorites={catalog.favorites}
        onTab={
          /**
           * Attiva il catalogo o le preferite.
           * @param {boolean} value - Se vero attiva le preferite.
           * @returns {void}
           * @see App → Header.onTab
           */
          (value) => catalog.switchTab(value)
        }
        onAccount={
          /**
           * Apre il menu personale.
           * @returns {void}
           * @see App → Header.onAccount
           */
          () => open('account')
        }
      />
      <Catalog
        catalog={catalog}
        beers={beers}
        pending={pending}
        error={loadError}
        retry={
          /**
           * Ripete il caricamento del catalogo.
           * @returns {void}
           * @see App → Catalog.retry
           */
          () =>
            setAttempt(
              /**
               * Incrementa il numero del tentativo.
               * @param {number} n - Valore corrente.
               * @returns {number}
               * @see App → setAttempt
               */
              (n) => n + 1,
            )
        }
        onScan={
          /**
           * Apre la lettura del codice.
           * @returns {void}
           * @see App → Catalog.onScan
           */
          () => open('scan')
        }
        onDetail={detail}
      />
      {/* Con una nuova key React riparte da una finestra vuota e azzera lo scorrimento. */}
      {page ? (
        <Dialog
          key={page}
          id={'dialog-' + page}
          active={!secondary}
          busy={busy}
          editable={
            page === 'detail' &&
            Boolean(user) &&
            (user.ruolo === 'admin' || current.created_by === user.id)
          }
          title={labels[page] || current?.nome}
          onClose={
            /**
             * Ripristina la pagina di provenienza.
             * @returns {void}
             * @see App → Dialog.onClose
             */
            () => {
              // Evitiamo di trattenere i dati della persona selezionata dopo la chiusura.
              selectUser(null)
              setError('')
              // Consumiamo il ritorno una sola volta per evitare un ciclo tra menu e gestione.
              setPage(parentPage ?? returnPage)
              setReturnPage('')
            }
          }
          onEdit={
            /**
             * Apre la modifica della birra corrente.
             * @returns {void}
             * @see App → Dialog.onEdit
             */
            () => open('beer-edit')
          }
        >
          {page !== 'detail' && <h2>{labels[page]}</h2>}
          {/* Il login dalla scheda deve riportare alla stessa birra. */}
          {/* Il login è richiesto solo se si conferma la creazione di una birra. */}
          {page === 'scan' && (
            <BarcodeScanner
              onDetail={detail}
              onCreate={
                /**
                 * Precompila il codice nella nuova birra.
                 * @param {string} code - Codice letto.
                 * @returns {void}
                 * @see App → BarcodeScanner.onCreate
                 */
                (code) => open('beers', code)
              }
            />
          )}
          {page === 'detail' && (
            <BeerDetail
              beer={current}
              onRating={
                /**
                 * Sincronizza dettaglio e catalogo.
                 * @param {object} summary - Media e numero di voti.
                 * @returns {void}
                 * @see App → Reviews.onRating tramite BeerDetail
                 */
                (summary) => {
                  // Aggiorniamo la scheda aperta e la sua copia nel catalogo.
                  setCurrent({ ...current, ...summary })
                  setRatings(
                    /**
                     * Aggiorna solo la media della birra aperta.
                     * @param {object} old - Stato precedente.
                     * @returns {object}
                     * @see App → setRatings
                     */
                    (old) => ({ ...old, [current.id]: summary }),
                  )
                }
              }
              user={user}
              busy={busy}
              run={run}
              notify={notify}
              onLogin={
                /**
                 * Conserva la scheda come destinazione dopo il login.
                 * @returns {void}
                 * @see App → BeerDetail.onLogin
                 */
                () => {
                  setDestination('detail')
                  setPage('login')
                }
              }
            />
          )}
          {page === 'login' && (
            <LoginForm
              busy={busy}
              run={run}
              onRequest={
                /**
                 * Apre la richiesta pubblica.
                 * @returns {void}
                 * @see App → LoginForm.onRequest
                 */
                () => open('request')
              }
              onLogin={
                /**
                 * Registra il profilo e riprende la navigazione.
                 * @param {object} profile - Profilo verificato.
                 * @returns {void}
                 * @see App → LoginForm.onLogin
                 */
                (profile) => {
                  setUser(profile)
                  setPage(destination)
                }
              }
            />
          )}
          {page === 'request' && (
            <AccessForm
              busy={busy}
              run={run}
              onSent={
                /**
                 * Conferma la richiesta e torna al login.
                 * @returns {void}
                 * @see App → AccessForm.onSent
                 */
                () => {
                  // Conserviamo la destinazione del login, ad esempio la scheda della birra.
                  setPage('login')
                  notify('Richiesta inviata all’amministratore')
                }
              }
            />
          )}
          {user?.ruolo === 'admin' && page === 'users' && (
            <UserTable manage={manage} />
          )}
          {user?.ruolo === 'admin' &&
            ['approve', 'new-user', 'edit-user'].includes(page) && (
              <UserForm
                page={page}
                row={selectedUser}
                user={user}
                busy={busy}
                run={run}
                onDone={userSaved}
              />
            )}
          {page === 'account' && (
            <Account
              manage={manage}
              user={user}
              labels={labels}
              open={open}
              logout={logout}
            />
          )}
          {editor && (
            <RelationEditor
              resource={editor.resource}
              Form={forms[editor.resource]}
              busy={busy}
              run={run}
              onSelect={
                /**
                 * Azzera gli errori della voce precedente.
                 * @returns {void}
                 * @see App → RelationEditor.onSelect
                 */
                () => setError('')
              }
              addLabel={labels[editor.resource]}
              onAdd={
                /**
                 * Apre il modulo vuoto della risorsa.
                 * @returns {void}
                 * @see App → RelationEditor.onAdd
                 */
                () => open(editor.resource)
              }
              onSaved={editor.resource === 'beers' ? saved : relationSaved}
            />
          )}
          {/* Form identifica il modulo scelto fra birra, birrificio e location. */}
          {Form && (
            <Form
              {...(page === 'beers' && { created, onAdd: switchDialog })}
              initialCode={initialCode}
              record={page === 'beer-edit' ? current : null}
              limited={page === 'beer-edit' && user.ruolo !== 'admin'}
              busy={busy}
              run={run}
              onSaved={saved}
            />
          )}
          {!secondary && error && <p role="alert">{error}</p>}
          {message}
        </Dialog>
      ) : (
        message
      )}
      {/* Le tre finestre sono sorelle. Chiudendo la prima non nascondiamo le altre. */}
      {page === 'beers' &&
        ['breweries', 'locations'].map(
          /**
           * Prepara un dialog per ciascuna risorsa secondaria.
           * @param {string} resource - Risorsa del dialog.
           * @returns {import('react').ReactElement}
           * @see App → map
           */
          (resource) => {
            // Riutilizziamo gli stessi moduli disponibili nell'area personale.
            const RelatedForm = forms[resource]
            // Solo una finestra alla volta può ricevere input.
            const active = secondary === resource
            return (
              <Dialog
                key={resource}
                id={'dialog-' + resource}
                active={active}
                title={labels[resource]}
                busy={busy}
                onClose={
                  /**
                   * Torna alla birra senza salvare la voce.
                   * @returns {void}
                   * @see App → Dialog.onClose
                   */
                  () => switchDialog('')
                }
              >
                <h2>{labels[resource]}</h2>
                {/* Smontiamo solo il modulo secondario per svuotarlo dopo salvataggio o annullamento. */}
                {active && (
                  <RelatedForm
                    busy={busy}
                    run={run}
                    onSaved={
                      /**
                       * Seleziona la nuova opzione e ripristina la birra.
                       * @param {object} row - Record corrente.
                       * @returns {void}
                       * @see App → EntryForm.onSaved
                       */
                      (row) => {
                        // Il primo elemento sarà selezionato al ritorno nella birra.
                        setCreated(
                          /**
                           * Conserva le opzioni aggiunte durante la compilazione.
                           * @param {object} old - Stato precedente.
                           * @returns {object}
                           * @see App → setCreated
                           */
                          (old) => ({
                            ...old,
                            [resource]: [row, ...(old[resource] ?? [])],
                          }),
                        )
                        // La birra è ancora montata e conserva anche la foto scelta.
                        switchDialog('')
                      }
                    }
                  />
                )}
                {active && error && <p role="alert">{error}</p>}
              </Dialog>
            )
          },
        )}
    </>
  )
}
