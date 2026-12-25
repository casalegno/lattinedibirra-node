/**
 * @file Riunisce le illustrazioni usate dal componente Can.
 * @see ../catalog/Can.jsx
 */
// Le esportazioni di ciascun gruppo diventano proprietà, per esempio animals.owl.
import * as animals from './animals'
// I paesaggi si importano allo stesso modo e possono essere usati separatamente.
import * as landscapes from './landscapes'

// Lo spread riunisce i componenti sotto le chiavi originali senza disegnarli tutti.
export const svgImage = { ...landscapes, ...animals }

// Queste sono le varianti attive nel catalogo. Per abilitarle tutte usa Object.keys(svgImage).
export const activeMotifs = ['wolf', 'bull', 'owl','mountains', 'sun', 'waves', 'forest']
