// Il database può restituire la gradazione come stringa decimale.
// Il controllo == null copre anche undefined e mantiene visibile lo 0%.
/**
 * Formatta la gradazione alcolica per la scheda.
 * @param {object} beer - Birra da cui leggere il valore.
 * @returns {string}
 * @see BeerCard (../components/catalog/BeerCard.jsx)
 * @see BeerDetail (../components/catalog/BeerDetail.jsx)
 */
export const abv = (beer) =>
  beer.abv == null ? '' : Number(beer.abv).toLocaleString('it-IT') + '%'

// Un formato composto da sole cifre è espresso in centilitri. "33 cl" resta invariato.
/**
 * Formatta la capacità del contenitore per la scheda.
 * @param {object} beer - Birra da cui leggere il valore.
 * @returns {string}
 * @see BeerCard (../components/catalog/BeerCard.jsx)
 * @see BeerDetail (../components/catalog/BeerDetail.jsx)
 */
export const volume = (beer) =>
  /^\d+$/.test(beer.formato) ? beer.formato + ' cl' : beer.formato

// UTC conserva il giorno di acquisto anche quando il browser usa un altro fuso orario.
/**
 * Mostra una data italiana mantenendo il giorno UTC.
 * @param {string} value - Data ISO ricevuta dal server.
 * @returns {string}
 * @see AdminMenu (../components/account/AdminMenu.jsx)
 * @see BeerDetail (../components/catalog/BeerDetail.jsx)
 * @see Reviews (../components/reviews/Reviews.jsx)
 */
export const date = (value) =>
  new Date(value).toLocaleDateString('it-IT', { timeZone: 'UTC' })
