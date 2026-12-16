// Il database può restituire la gradazione come stringa decimale.
// Il controllo == null copre anche undefined e mantiene visibile lo 0%.
export const abv = (beer) =>
  beer.abv == null ? '' : Number(beer.abv).toLocaleString('it-IT') + '%'

// Un formato composto da sole cifre è espresso in centilitri. "33 cl" resta invariato.
export const volume = (beer) =>
  /^\d+$/.test(beer.formato) ? beer.formato + ' cl' : beer.formato

// UTC conserva il giorno di acquisto anche quando il browser usa un altro fuso orario.
export const date = (value) =>
  new Date(value).toLocaleDateString('it-IT', { timeZone: 'UTC' })
