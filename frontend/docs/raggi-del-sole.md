> Aggiornamento. Ora la costante `rayRadius` è in [sun.jsx](../src/components/svg/sun.jsx). I riferimenti di riga sotto descrivono la versione precedente.

Ho modificato `Can.jsx`, accorciato i raggi del sole e inserito un commento didattico sopra ogni elemento SVG attivo.

## Il cerchio ed il rettangolo

Entrambi sono elementi grafici SVG che servono a comporre l'etichetta della lattina.

Per comprenderli è importante conoscere una regola fondamentale degli SVG: gli elementi vengono disegnati nell'ordine in cui sono dichiarati. Gli ultimi si sovrappongono ai precedenti.
1. Riga 190 — Il cerchio
<circle cx="110" cy="124" r="26" fill={p[3]} />
Rappresenta il sole sullo sfondo del paesaggio della lattina.

| Attributo | Valore | Significato |
|---|---|---|
| `cx` | 110 | Coordinata orizzontale del centro |
| `cy` | 124 | Coordinata verticale del centro |
| `r` | 26 | Raggio del cerchio |
| `fill` | `p[3]` | Quarto colore della palette |


Il diametro sarà quindi di 52 unità.

Subito dopo trovi la tua istruzione:
{svgImage[svgNames]}
Il paesaggio viene disegnato sopra il cerchio, coprendone eventualmente una parte e producendo l'effetto del sole dietro le montagne o le onde.

Se elimini il cerchio, scompare il sole di sfondo.
2. Riga 249 — Il rettangolo
```jsx
<rect x="66" y="166" width="88" height="20" fill={p[1]} />
```
Serve a creare una fascia uniforme sulla quale scrivere la gradazione alcolica.

| Attributo | Valore | Significato |
|---|---|---|
| `x` | 66 | Posizione orizzontale iniziale |
| `y` | 166 | Posizione verticale iniziale |
| `width` | 88 | Larghezza |
| `height` | 20 | Altezza |
| `fill` | `p[1]` | Colore principale della lattina |


Occupa esattamente tutta la larghezza del corpo della lattina.

Subito dopo hai inserito:
```jsx
<text
  x="110"
  y="180"
  textAnchor="middle"
  fontSize="9"
  fill={p[3]}
>
  {beer.abv} %
</text>```
Il rettangolo copre eventuali parti del paesaggio sottostante e garantisce la leggibilità del testo.

3. Come si sovrappongono graficamente
Immagina la lattina composta da diversi livelli, come in Photoshop.
```
            ┌───────────────┐
            │   ✦  ✦  ✦     │
            │    GUINNESS   │
            │    BIRRA      │
            │               │
            │       ☀       │ ← Cerchio riga 190
            │     /‾‾\      │
            │  /‾\    /‾\   │ ← svgImage[svgNames]
            │ /   \__/   \  │
            ├───────────────┤
            │     5.2 %     │ ← Rettangolo riga 249
            ├───────────────┤
            │    N° 051     │
            └───────────────┘
```

4. Una considerazione sulla tua modifica
Ho visto che hai introdotto:
{svgImage[svgNames]}
Se vuoi rendere ogni illustrazione completamente indipendente, puoi spostare il cerchio all'interno dei singoli disegni che ne hanno bisogno.

Ad esempio:
```jsx
const svgImage = {
  montagne: (
    <g>
      {/* Sole dietro le montagne */}
      <circle cx="110" cy="124" r="26" fill={p[3]} />

      {/* Disegno delle montagne */}
      <path d="..." fill={p[2]} />
    </g>
  ),

  mare: (
    <g>
      {/* Sole più piccolo e spostato a destra */}
      <circle cx="125" cy="115" r="15" fill={p[3]} />

      {/* Disegno delle onde */}
      <path d="..." fill={p[2]} />
    </g>
  ),
}
```
In questo modo potrai decidere per ogni paesaggio se avere il sole, quanto grande e in quale posizione.

Il rettangolo della riga 249 lo manterrei invece nella struttura comune, perché la gradazione alcolica dovrà essere leggibile indipendentemente dal disegno scelto.



### Come regolare la lunghezza dei raggi

Alla **riga 35** ho introdotto una costante dedicata.

```jsx
// Distanza dal centro del sole al bordo esterno di ogni raggio.
const rayRadius = 34

// In SVG la coordinata Y cresce verso il basso.
const rayTipY = 124 - rayRadius
```

Ora puoi modificare direttamente `rayRadius`.

| Valore | Risultato |
|---|---|
| `44` | Lunghezza originale |
| `34` | Lunghezza attuale |
| `30` | Raggi più corti |
| `25` | Raggi ancora più corti |

Il percorso SVG utilizza automaticamente il valore calcolato.

```jsx
d={`M109 117L106 ${rayTipY}H114L111 117Z`}
```

### Commenti aggiunti

Ho spiegato anche tutti gli altri elementi SVG, compresi:

- Montagne, sole, onde e foresta.
- Coordinate e tracciati `path`.
- Gradienti e singoli punti colore `stop`.
- Ombre e riflessi metallici.
- Ritaglio della sagoma `clipPath`.
- Rettangoli, cerchi e testi.
- Trasformazioni `rotate` e `translate`.

**Verifica completata:** in Chrome rimangono 6 unità di spazio tra la scritta BIRRA e i raggi del sole. La compilazione è riuscita.
