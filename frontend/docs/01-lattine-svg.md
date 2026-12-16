# 1 · Come nasce la lattina SVG

[Indice](README.md) · [Lezione successiva](02-primi-passi.md)

Una lattina del catalogo può essere una fotografia o un disegno costruito dal browser. La decisione avviene in [frontend/src/components/catalog/Can.jsx](../src/components/catalog/Can.jsx). Quando manca la foto, React inserisce un elemento `<svg>` direttamente nella pagina. Il disegno nasce dai valori della birra e non crea file sul disco o record aggiuntivi nel database.

![Tre esempi. Con il nome Aurora e gli ID 51, 50 e 49 cambiano le palette e compaiono montagne, sole e onde](lattine.svg)

La tavola mostra tre esempi didattici prodotti con lo stesso componente. La prima parola del nome rimane «Aurora». L'ID determina sia il numero stampato sia la grafica. Il font può variare in base al lettore Markdown.

## Dove guardare nel progetto

| Domanda | Sorgente | Cerca nel file |
| --- | --- | --- |
| Chi passa i dati della birra? | [BeerCard.jsx](../src/components/catalog/BeerCard.jsx) e [BeerDetail.jsx](../src/components/catalog/BeerDetail.jsx) | `<Can beer={beer} />` |
| Quale immagine viene mostrata? | [Can.jsx](../src/components/catalog/Can.jsx#L17) | `photo`, `broken`, `onError` |
| Dove sono definite le sfumature? | [Can.jsx](../src/components/catalog/Can.jsx#L49) | `defs`, `metal`, `shine` |
| Dove si disegnano i tre paesaggi? | [Can.jsx](../src/components/catalog/Can.jsx#L110) | `i % 3`, `translate`, `rotate` |
| Chi stabilisce le dimensioni sullo schermo? | [style.css](../style.css#L257) | `.art`, `.art svg`, `.panel > .art` e regole per smartphone |
| Dove arriva il carattere dell'etichetta? | [main.jsx](../src/main.jsx) | `barlow-condensed` |

## Dal record alla grafica

Immagina che il genitore scriva `<Can beer={{ id: 51, nome: 'Aurora Chiara', foto_path: null }} />`. Le graffe esterne introducono JavaScript nel JSX, quelle interne delimitano l'oggetto. Nel componente, `function Can({ beer })` estrae la proprietà chiamata `beer`.

1. Il componente controlla che `foto_path` sia un percorso locale ammesso, per esempio `/foto/aurora.webp`. Con un percorso valido mostra `<img>`. Il browser può rimandare il download tramite `loading="lazy"`.
2. Se il caricamento fallisce, `onError` invoca `setBroken(true)`. React riesegue il componente e passa al ramo SVG. Con `foto_path: null` il disegno compare subito.
3. Il titolo sulla lattina deriva da `beer.nome.split(' ')[0].toUpperCase().slice(0, 16)`. Ottieni la prima parola, in maiuscolo, fino a 16 caratteri. Il nome completo rimane nella scheda.
4. `String(beer.id).padStart(3, '0')` trasforma 51 in `051`. Un ID di quattro cifre resta intero.

### Calcolare l'indice a mano

Estratto da [Can.jsx](../src/components/catalog/Can.jsx#L24).

```js
// % restituisce il resto della divisione. L'indice finale è compreso fra 0 e 7.
const i = (59 - (beer.id % 8)) % 8
// Questa riga seleziona un array di quattro colori.
const p = palettes[i]
```

| ID | Resto ID % 8 | Indice i | i % 3 | Motivo |
| ---: | ---: | ---: | ---: | --- |
| 51 | 3 | 0 | 0 | Montagne e alberi |
| 50 | 2 | 1 | 1 | Sole e colline |
| 49 | 1 | 2 | 2 | Onde e uccelli |
| 43 | 3 | 0 | 0 | Montagne e alberi |

Il 59 è una scelta grafica. Sottrarre il resto cambia l'ordine delle palette. L'ID 43 differisce da 51 di otto unità e riceve gli stessi colori. L'ordine nell'elenco, il grado alcolico e lo stile non intervengono. Per aggiungere nuove palette sostituisci entrambi gli 8 con `palettes.length` e assicurati che la sottrazione sia positiva. Cambiare il divisore modifica anche la grafica dei record esistenti.

| Colore per ID 51 | Uso |
| --- | --- |
| `p[0]` → `#e5d7ee` | Sfondo del contenitore HTML |
| `p[1]` → `#532680` | Corpo della lattina e parti scure |
| `p[2]` → `#fab5c2` | Paesaggio e decorazioni |
| `p[3]` → `#f8e98c` | Testi, disco solare e filetti |

## Leggere il disegno dall'alto verso il basso

SVG usa coordinate. `viewBox="0 0 220 230"` definisce un foglio largo 220 unità e alto 230. Il punto (0, 0) è nell'angolo superiore sinistro. Aumentando x vai a destra, aumentando y scendi. La verticale centrale passa per x = 110. Il corpo inizia a 66 ed è largo 88, quindi il centro è 66 + 44 = 110. Il CSS adatta il foglio alla scheda.

Il browser sovrappone gli elementi nell'ordine in cui compaiono nel JSX.

| Ordine | Elemento | Effetto |
| --- | --- | --- |
| 1 | `<defs>` | Prepara sfumature e sagoma senza dipingerle direttamente |
| 2 | `<ellipse>` con sfocatura | Appoggia la lattina su un'ombra morbida |
| 3 | Due `<rect>` con `metal` | Disegna i bordi d'alluminio sopra e sotto |
| 4 | `<g clipPath=...>` | Limita i disegni successivi al profilo del corpo |
| 5 | Fondo, filetti, testi e paesaggio | Compone l'etichetta |
| 6 | Fascia inferiore e numero | Copre il fondo del paesaggio e rende leggibile l'ID |
| 7 | Rettangolo con `shine` | Sovrappone luci e ombre anche alle scritte, suggerendo una superficie curva |

### Come si legge la sagoma

Nel [ritaglio del corpo](../src/components/catalog/Can.jsx#L69) trovi questo tracciato.

```text
M66 31 Q66 27 73 18 H147 Q154 27 154 31 V195 L148 205 H72 L66 195 Z
```

- `M66 31` sposta la punta della matita sul lato sinistro.
- `Q66 27 73 18` curva verso (73, 18) passando sotto l'influenza del punto di controllo (66, 27).
- `H147` traccia il bordo orizzontale. La seconda `Q` arrotonda la spalla destra.
- `V195` scende lungo il fianco. `L`, `H` e `L` costruiscono la base rastremata.
- `Z` chiude il contorno tornando al punto iniziale.

Il riferimento `url(#...)` cerca una definizione SVG nella pagina. `useId()` fornisce un prefisso diverso a ogni istanza. Se apri una birra, la sua miniatura e il suo dettaglio possono convivere con lo stesso `beer.id`. I riferimenti di ciascun disegno restano distinti.

### Tre disegni con poche istruzioni

**Montagne.** I profili sono percorsi sovrapposti. `map` ripete una sagoma di abete in sette posizioni. Con `x = 66`, `128 + (66 % 15)` vale 134. Il primo albero viene quindi spostato con `translate(66 134)`.

**Sole.** Una forma stretta viene ripetuta venti volte attorno a (110, 124). Poiché 360 ÷ 20 = 18, ogni raggio ruota di altri 18 gradi. Un cerchio pieno nasconde le estremità interne.

**Onde.** Sette copie dello stesso tracciato scendono di sei unità per volta. `n % 2` alterna due colori. Il comando `T` riflette il punto di controllo della curva precedente e mantiene il profilo ondulato.

## Laboratorio di cinque minuti

Nella versione di esercizio del prossimo capitolo, disegna le tre birre con `Can` e modifica una sola cosa alla volta.

1. Cambia l'ID 51 in 43. Verifica che cambi il numero e rimanga lo stesso paesaggio.
2. Nella variante del sole sostituisci 20 con 12 e 18 con 30. Se cambi solo il primo valore, i raggi non coprono l'intero giro.
3. Nascondi temporaneamente il rettangolo finale con `shine`. Guarda le fasce verticali sparire. Ripristinalo e confronta il risultato.
4. Imposta `foto_path: '/foto/inesistente.webp'`. In DevTools → Rete vedrai la richiesta fallita. In Elementi troverai un `svg` al posto di `img`.

[Prosegui con la prima pagina React →](02-primi-passi.md)
