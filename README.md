<div align="center">

<img src="./docs/assets/logo.svg" alt="Flurry Lane Logo" width="320" />

### Spala la neve nel quartiere 3D più accogliente del web

Un gioco **3D isometrico** rilassante ma avvincente ambientato al tramonto tra strade in porfido, villette in mattoni terracotta, panchine in legno e lanterne calde.  
Scolpisci la neve in tempo reale, concatena **combo fino a 10×**, sfonda cumuli profondi e potenzia il tuo spazzaneve con **effetti sonori synth procedurali** generati in Web Audio API.

<p>
  <a href="#caratteristiche-principali">Caratteristiche</a> ·
  <a href="#i-quartieri">Quartieri</a> ·
  <a href="#il-garage-potenziamenti">Garage</a> ·
  <a href="#comandi">Comandi</a> ·
  <a href="#avvio-locale">Avvio Locale</a> ·
  <a href="#pubblicare-su-github-pages">GitHub Pages</a>
</p>

<img src="./docs/assets/hero-crossing.jpg" alt="Flurry Lane — Maple Cobble Crossing" width="100%" />

</div>

---

## Caratteristiche Principali

**Flurry Lane** unisce la soddisfazione tattile di liberare strade innevate con un'estetica da diorama in miniatura curata nei dettagli:

- **Manto nevoso 3D deformabile in tempo reale** — Una griglia `76 × 76` si abbassa fisicamente sotto la lama curva, accumula morbidi argini ai bordi della carreggiata e spruzza fiocchi 3D su entrambi i lati, scoprendo asfalto, strisce e porfido.
- **Guida isometrica a 45° ultra-intuitiva** — Frecce e `WASD` seguono naturalmente gli assi stradali isometrici, con sterzata morbida, sospensioni a molla, ruote sterzanti e supporto completo a mouse/touch drag.
- **Moltiplicatori Combo fino a 10×** — Mantieni viva la scia di neve spalata per scalare i moltiplicatori mentre una scala pentatonica in stile marimba sale di tonalità con la tua serie.
- **Zero asset esterni, 100% procedurale** — Modelli 3D composti in Three.js, texture ad alta definizione su Canvas 2D (porfido, mattoni, asfalto, legno, neve scintillante) e motore audio synth in pura Web Audio API.
- **Salvataggio automatico locale** — Monete, record, quartiere raggiunto e tutti i potenziamenti restano salvati nel browser senza account né installazioni.

---

## Galleria di Gioco

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/lantern-square.jpg" alt="Lantern Park Square con cioccolata calda e cumuli profondi" width="100%" />
      <br />
      <sub><strong>Lantern Park Square</strong> — Sfonda i cumuli profondi e raccogli la cioccolata calda per ricaricare il Turbo Sale (+8s).</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/garage-plow.jpg" alt="Spazzaneve potenziato nel Garage di Flurry Lane" width="100%" />
      <br />
      <sub><strong>Plow Garage</strong> — Ogni upgrade modifica anche il modello 3D: lama più ampia, scarichi cromati e bordo riscaldato in rame.</sub>
    </td>
  </tr>
</table>

---

## I Quartieri

Raggiungi almeno l'**85%** di pulizia per sbloccare il quartiere successivo, oppure supera il **98%** per conquistare il bonus **Strada Impeccabile**! Dal quarto turno in poi il gioco prosegue con cicli invernali infiniti e ricompense crescenti.

| # | Quartiere | Descrizione | Durata | Obiettivo | Cumuli |
| :-: | :--- | :--- | :-: | :-: | :-: |
| **01** | **Maple Cobble Crossing** | Incrocio classico con marciapiedi in porfido, panchine angolari e 4 villette con camini fumanti | `100s` | `85%` | `6` |
| **02** | **Lantern Park Square** | Anello stradale continuo attorno al caffè centrale, ideale per lunghe serie combo senza interruzioni | `105s` | `85%` | `7` |
| **03** | **Terracotta Promenade** | Ampia piazza centrale in porfido collegata a quattro viali innevati ad alta densità di cumuli | `110s` | `85%` | `8` |
| **04+** | **Cicli Invernali Infiniti** | *Deep Winter*, *Starlight*, *Fireside*, *Frostberry*, *Pinecone* con bonus monete progressivo | `92s+` | `85–90%` | `6–8` |

---

## Il Garage (Potenziamenti)

Apri il **Plow Garage** in qualsiasi momento premendo `U` (o tra un turno e l'altro) e investi le monete raccolte in 5 potenziamenti da 5 livelli ciascuno:

| Potenziamento | Effetto di gioco | Modifica visiva 3D | Progressione (Liv. 0 → 5) | Costo base |
| :--- | :--- | :--- | :--- | :-: |
| **Wide Plow Blade** | Allarga la fascia di neve pulita ad ogni passata | La lama frontale 3D si estende fisicamente | `1.85m → 3.55m` | `85` |
| **Cozy V6 Engine** | Aumenta velocità massima, accelerazione e agilità | Compaiono doppi tubi di scarico cromati verticali | `100% → 170% coppia` | `95` |
| **Salt & Turbo Hopper** | Ricarica Turbo più rapida e scia di sale caldo più larga | Lampeggiante ambrato più brillante e ugello acceso | `1.0× → 2.4× boost` | `110` |
| **Combo Chain Timer** | Estende la finestra combo e moltiplica i guadagni | Scintille dorate ad ogni cambio di fascia | `2.6s → 5.35s durata` | `120` |
| **Heated Copper Edge** | Scioglie i cumuli profondi senza rallentare il mezzo | Il tagliente inferiore in rame si illumina di calore | `35% → 110% melt` | `135` |

---

## Sistema Combo & Audio Synth Procedurale

Ogni passata continua alimenta il moltiplicatore combo e guida in tempo reale il motore audio (`src/game/audio.ts`):

| Moltiplicatore | `1×` | `2×` | `3×` | `4×` | `5×` | `6×` | `8×` | `10× MAX` |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **Celle spalate in serie** | `0+` | `16+` | `45+` | `85+` | `140+` | `210+` | `300+` | `420+` |

- **Letto sonoro neve & motore** — Rumore rosa filtrato passa-banda modulato dalla neve effettivamente spalata + morbido ronzio triangolare/sinusoidale legato alla velocità.
- **Scala pentatonica marimba** — `C4 → C6`, sale di nota mentre cresce la combo per un feedback rilassante e musicale.
- **Effetti dedicati** — Sub-thump + shimmer sui cumuli profondi, arpeggi dorati al cambio combo, accordo caldo per la cioccolata calda e fanfara `Cmaj9` a fine turno.

---

## Comandi

| Input | Azione |
| :--- | :--- |
| `W A S D` / `Frecce` | Guida lungo gli assi isometrici a 45° del quartiere |
| `Click / Touch + Trascina` | Sterza lo spazzaneve verso il cursore o il dito |
| `Spazio` / `Shift` | Attiva il **Turbo Sale** (velocità extra + scia riscaldata) |
| `U` | Apri / chiudi il **Plow Garage** (`1`–`5` per acquisto rapido) |
| `Q` / `E` | Ruota l'inquadratura isometrica di 90° |
| `M` | Attiva / disattiva l'audio synth |
| `Esc` / `P` | Metti in pausa il turno |

---

## Architettura & Tecnologie

<details>
<summary><strong>Esplora la struttura del progetto</strong></summary>

```text
├── docs/                         # Minisito statico pronto per GitHub Pages (con soundboard & texture live)
│   ├── assets/                   # Immagini showcase, logo SVG e favicon
│   └── index.html                # Pagina vetrina autonoma
├── .github/workflows/pages.yml   # Deploy automatico GitHub Pages (minisito su / + gioco su /play/)
└── src/
    ├── game/
    │   ├── engine.ts             # Motore Three.js, griglia neve 76×76, fisica, particelle & loop GPU/SoftwareGL
    │   ├── models.ts             # Modelli 3D procedurali (spazzaneve, villette, alberi, panchine, lampioni)
    │   ├── districts.ts          # Layout dei quartieri e cicli invernali infiniti
    │   ├── textures.ts           # Generatori CanvasTexture PBR (porfido, mattoni, asfalto, legno, neve)
    │   ├── audio.ts              # Motore Web Audio API synth procedurale
    │   ├── storage.ts            # Persistenza automatica in localStorage
    │   └── types.ts              # Tipi, potenziamenti e formule di bilanciamento
    └── components/
        ├── TitleScreen.tsx       # Schermata iniziale con diorama 3D dal vivo
        ├── GameHud.tsx           # HUD a bassa occlusione con dock inferiore richiudibile
        ├── UpgradeModal.tsx      # Negozio Plow Garage
        └── ShiftModal.tsx        # Pausa e riepilogo fine turno
```

</details>

- **3D & Rendering**: Three.js (PBR `MeshStandardMaterial`, `RoomEnvironment` IBL, `InstancedMesh` particellari, rilevamento automatico Software WebGL)
- **Interfaccia**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Build & Tooling**: Vite 8

---

## Avvio Locale

```bash
# 1. Installa le dipendenze
npm install

# 2. Avvia il server di sviluppo su http://localhost:3000
npm run dev

# 3. Build di produzione
npm run build
```

---

## Pubblicare su GitHub Pages

Il repository include già sia il **minisito vetrina** in [`/docs`](./docs/index.html) (con immagini dal gioco, soundboard synth interattiva, texture procedurali live ed esploratore del Garage) sia il **workflow GitHub Actions** in [`.github/workflows/pages.yml`](./.github/workflows/pages.yml).

### Opzione A — Consigliata (Minisito su `/` + Gioco giocabile su `/play/`)
1. Effettua il push del progetto sul branch `main` del tuo repository GitHub.
2. Vai su **Settings → Pages → Build and deployment → Source** e seleziona **GitHub Actions**.
3. Al primo push su `main` (oppure avviando manualmente **Deploy Flurry Lane to GitHub Pages** nella scheda **Actions**), GitHub pubblicherà automaticamente il minisito e il gioco completo.

### Opzione B — Solo minisito statico (senza build)
1. Vai su **Settings → Pages → Source** e scegli **Deploy from a branch**.
2. Seleziona branch **`main`** e cartella **`/docs`**, quindi clicca **Save**.

---

<div align="center">
  <sub>Creato con Three.js, React, TypeScript e Web Audio API · Buona spalata su <strong>Flurry Lane</strong>!</sub>
</div>
