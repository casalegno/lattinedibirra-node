// Gli hook React conservano le scelte dell'utente anche quando si apre una finestra.
import { useState } from 'react'
// La stessa funzione read usata nei menu determina quali birre corrispondono.
import { fields } from '../components/catalog/Filters'

// La ricerca ignora maiuscole e accenti. NFD separa le lettere dai segni diacritici.
const normalize = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

// L'inizializzatore viene eseguito solo al primo rendering del catalogo.
function readSaved() {
  try {
    // Conserviamo la chiave già usata dalla versione precedente.
    const ids = JSON.parse(localStorage.getItem('savedBeers') || '[]')
    // Un valore scritto da un'altra pagina potrebbe avere una forma diversa.
    return Array.isArray(ids) ? ids : []
  } catch {
    // Il catalogo resta consultabile anche se il browser blocca la memoria locale.
    return []
  }
}

export default function useCatalog(beers, notify) {
  // La prima scheda mostra tutte le birre in ordine di inserimento.
  const [favorites, setFavorites] = useState(false)
  // Usiamo l'ID per mantenere la selezione anche quando cambiano i nomi.
  const [saved, setSaved] = useState(readSaved)
  // I filtri aggiuntivi compaiono nell'oggetto quando si sceglie un valore.
  const [query, setQuery] = useState({ search: '', sort: 'recent' })
  // Il primo gruppo contiene al massimo dodici schede.
  const [limit, setLimit] = useState(12)

  function toggle(id) {
    // Creiamo un nuovo array. React riconosce il cambiamento dal nuovo riferimento.
    const ids = saved.includes(id)
      ? saved.filter((item) => item !== id)
      : [...saved, id]
    // Aggiorniamo il cuore anche se il browser non consente il salvataggio.
    setSaved(ids)
    try {
      // localStorage conserva stringhe, quindi serializziamo la lista in JSON.
      localStorage.setItem('savedBeers', JSON.stringify(ids))
    } catch {
      // Avvisiamo che la preferenza andrà persa al prossimo aggiornamento.
      notify('Preferite disponibili solo fino al ricaricamento.')
    }
    // Ripartiamo dalla prima pagina quando cambia la selezione.
    setLimit(12)
  }

  function change(name, value) {
    // [name] usa il contenuto della variabile come chiave, ad esempio Paese.
    setQuery({ ...query, [name]: value })
    // Evitiamo di mostrare troppe schede dopo aver cambiato un filtro.
    setLimit(12)
  }

  function switchTab(onlyFavorites, sort = query.sort) {
    // Il valore booleano sceglie la scheda attiva nella barra superiore.
    setFavorites(onlyFavorites)
    // Sostituire l'oggetto rimuove i filtri lasciando l'ordinamento scelto.
    setQuery({ search: '', sort })
    // Ogni scheda riparte dal primo gruppo.
    setLimit(12)
  }

  // Calcoliamo il termine una sola volta prima di visitare tutte le birre.
  const term = normalize(query.search.trim())
  // filter produce una copia che possiamo ordinare senza modificare i dati ricevuti.
  const results = beers.filter((beer) => {
    // Per le preferite escludiamo le birre il cui ID non è stato salvato.
    if (favorites && !saved.includes(beer.id)) return false
    // Se anche un solo filtro attivo non corrisponde, scartiamo la riga.
    if (
      fields.some(({ name, read }) => query[name] && query[name] !== read(beer))
    )
      return false
    // join tollera i valori mancanti, ad esempio una birra priva di stile.
    return normalize(
      [beer.nome, beer.birrificio?.nome, beer.stile?.nome, beer.codice].join(
        ' ',
      ),
    ).includes(term)
  })
  // localeCompare ordina i nomi secondo le convenzioni italiane.
  if (query.sort === 'name')
    results.sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
  // ?? assegna -1 ai valori assenti, collocandoli dopo le birre analcoliche.
  if (query.sort === 'abv')
    results.sort((a, b) => (b.abv ?? -1) - (a.abv ?? -1))
  // La funzione more usa il valore precedente per mostrare altre dodici birre.
  return {
    favorites,
    saved,
    query,
    results,
    limit,
    change,
    toggle,
    switchTab,
    more: () => setLimit((n) => n + 12),
  }
}
