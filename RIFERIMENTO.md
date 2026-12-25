# Riferimento tecnico di Jarvis

Spostato da `CLAUDE.md` il 23/09/2026 (testo invariato). Da leggere **prima di modificare**
`index.html`, `scripts/` o il motore del consiglio; non serve a ogni sessione.

## Struttura

```
index.html              app completa (HTML, CSS, JS in un file solo)
font/                   Barlow Condensed woff2 (600, 700) + licenza OFL: niente dipendenze esterne
img/                    icona (Re Guyzo), sfondo (lo stemma), avvio/ (immagini d'avvio)
manifest.webmanifest    nome, colori e icone
sw.js                   service worker: prima la rete, poi la copia salvata (cache `jarvis-3`;
                        se cambia la lista dei file fissi, `jarvis-4`)
dati/base.json          rose, calendario lega, calendario Serie A, statistiche (chiuso)
dati/lega.json          classifica e risultati di lega (chiuso)
dati/consigli.json      l'undici consigliato salvato prima di ogni scadenza (chiuso)
dati/formazioni.json    la tua formazione schierata, giornata per giornata (chiuso)
dati/infortuni.json     automatico
dati/titolari.json      automatico: probabili della prossima giornata e indisponibili e dubbi (fantacalcio.it distingue chi è solo in dubbio)
dati/orari.json         automatico: orari, primo e ultimo calcio d'inizio, `partite`
dati/squadre.json       automatico: rendimento casa/fuori, quest'anno e l'anno scorso
dati/statistiche.json   automatico: partite, MV, FM, quotazioni, bonus; `iniziali`
dati/voti.json          automatico: voto e fantavoto di ogni giornata finita
dati/listone.json       elenco ufficiale coi cambi di club (`prima`, `via`), per gli script e per l'app
dati/notifiche.json     codici degli avvisi già inviati
dati/jarvis.ics         calendario da sottoscrivere sull'iPhone
dati/storico/           voti dal 2015-16, una stagione per file compresso (non per l'iPhone)
dati/modello.json       il modello del fantavoto atteso (B2); dal 13/10 anche le serie `fantavoto_quote`/`voto_quote` (con le quote)
dati/quote.json         gol attesi dalle quote per partita, per giornata di Serie A (scripts/quote.py; solo numeri ricavati)
dati/quote-storico.json.gz  lo stesso per le stagioni 2017-26, letto da scripts/modello.py (i CSV grezzi stanno solo in archivio/football-data/, fuori da Git)
dati/lucchetto.json     sale, iterazioni, prova cifrata
scripts/aggiorna.py     il giro automatico dei dati
scripts/importa_rose.py rose da Leghe (xlsx) in base.json
scripts/importa_lega.py classifica e risultati da Leghe in lega.json
scripts/importa_formazioni.py  la formazione schierata (testo di una pagina Leghe) in formazioni.json
scripts/notifiche.js    avvisi sull'iPhone (Web Push) e salvataggio del consiglio
scripts/storico.py      giro una tantum e ripartibile dello storico (B1)
scripts/modello.py      addestra il modello (B2), nel giro automatico
scripts/quote.py        scarica I1.csv e fixtures.csv di football-data (solo a mano, ogni download confermato), li conserva in archivio/football-data/, scrive quote.json; `--storico` ricostruisce quote-storico.json.gz
scripts/lucchetto.js    apri | chiudi | stato | inizia
archivio/               file di Leghe già importati, bundle della storia (solo PC, fuori da Git)
prove/                  prove automatiche
.github/workflows/      aggiorna.yml (quattro volte al giorno: dopo le probabili delle 11:30 e 19:30, e alle 14:15/15:15 per le quote del martedì),
                        prova.yml (a ogni push e pull request)
```

Codice e dati separati di proposito: non reincorporare i dati nell'HTML.

## Dati automatici (`scripts/aggiorna.py`)

- **Statistiche e quotazioni** dalle pagine pubbliche di fantacalcio.it (per Id dal link;
  ≥ 400 giocatori per scrivere), con gol, gol subiti, rigori parati, assist, cartellini e
  `iniziali` (quotazione iniziale, per il modello).
- **Voti** (`/voti-fantacalcio-serie-a/2026-27/N`): ogni giornata finita da ≥ 6 ore, voto
  e fantavoto della redazione Fantacalcio; riscaricata per tre giorni; < 200 voti non si
  salva. Dal 20/10/2026 anche nel giro leggero `probabili.yml` (`--solo-voti`, ogni 30
  minuti: solo le giornate finite da 6 ore a 3 giorni senza voti). `righe_voti()` legge anche l'Id dai link delle stagioni passate (`ID_GIOCATORE`).
- **Probabili** da fantacalcio-online (`/it/serie-a/2026-2027/probabili-formazioni/N-giornata`):
  percentuale media di quattro redazioni, e gli **indisponibili della giornata**; usate
  **solo se la giornata coincide** con quella mostrata. La pagina `consigli-fantacalcio/...`
  dà solo le formazioni tipo: mai per la titolarità.
- **Orari** da fixturedownload.com: partite a mezzanotte UTC = orario non ufficiale
  (`"ufficiale": false`, l'app scrive «orario non ancora ufficiale», non stima).
  **Scadenza della formazione: 15 minuti prima del primo anticipo.** La giornata mostrata
  passa alla successiva due ore dopo l'ultimo calcio d'inizio.
- **`jarvis.ics`**: una scadenza per giornata con orario ufficiale, avviso 2 ore prima, UID
  stabili; senza scadenze il file non si riscrive (l'iPhone cancellerebbe gli eventi).
- **Rendimento delle squadre** (`squadre.json`): casa e fuori; il peso di quest'anno cresce
  fino alla decima partita; le neopromosse usano la media delle tre retrocesse (segnalata
  come stima).
- **Dati vecchi**: nel workflow il salvataggio ha `if: always()` e il giro fallito è rosso;
  nell'app l'intestazione diventa rossa oltre 4 giorni (`GIORNI_VECCHI`).
- **Notifiche** (`scripts/notifiche.js`, nel workflow): esegue il codice dell'app sui dati
  nuovi, manda solo gli avvisi mai inviati (≤ 6 per giro). Canale principale **Web Push**
  (Secret `PUSH_ISCRIZIONE`, `PUSH_CHIAVE`; pubblica `CHIAVE_PUSH` in `index.html`; al tocco
  apre Jarvis); senza notifiche attive non invia e non segna niente. Mai iscrizione o
  chiave privata nei file; un errore non fa fallire il giro. Prova: Actions → *Aggiorna
  Jarvis* → *Run workflow* con la notifica di prova.

## L'app, pagina per pagina

Barra in basso: **Giornata · Rosa · Stagione · Lega**, stile Liquid Glass (lente
trascinabile), campanella degli avvisi in alto a destra. Le sezioni che chiedono spazio si
aprono in **sovraimpressione** (`apriSovra(k, titolo, html, testo)`: il quarto parametro
accende «Condividi» se c'è `navigator.share`); nella pagina resta una riga-invito.

- **Giornata**: conto alla rovescia con barra del tempo; in fondo alla sfida il bottone «Ragiona con Claude» (`renderRagiona`, fascicolo `dossierDi`; apre claude.ai/code, skill `dubbio`); testata con il punteggio vero al
  posto di «VS» quando c'è il risultato (`risultatoLega`); **cinque tessere dei moduli**
  (`renderModuli`, `disegnoModulo`, totale atteso con `totaleModulo`, nastrino
  «consigliato» con `moduloConsigliato`, «NO MOD.» sulle difese a tre; all'apertura resta
  4-3-3); il **campo** (proporzioni vere, `posizione()`, maglie SVG da `MAGLIE` — un club
  nuovo va aggiunto, una prova lo controlla); **panchina** per reparto (`rigaPanchina`);
  **non disponibili** (`cartaKo`, `apriNonDisponibili`: quello che le fonti non dicono è
  scritto che manca); **Quando giocano i tuoi** (`renderQuando`); **La sfida, sulla carta**
  (`sfidaDati`, `renderSfida`, con la probabilità di vittoria); **Il consiglio**
  (`apriConsiglio`: la difesa, la sfida, il perché dell'undici); **Com'è andata**
  (`comeAndata`, `apriComeAndata`; con la formazione schierata anche «Dove non eravate
  d'accordo», `htmlScelte`, e l'etichetta «Tu» accanto a «Jarvis»); in fondo «versione del …».
- **Scheda del giocatore** (`apriGiocatore`): statistiche, titolarità, partita, il riquadro
  del fantavoto atteso con ± e le sue voci (`cartaAtteso`), andamento (`graficoVoti`),
  prossimi 3 avversari (`prossimi3`).
- **Rosa**: vista maglie o elenco (`jarvis-rosa-vista`), filtri Tutti / Disponibili / In
  dubbio / Fuori (`statoRosa`), in fondo «La rosa in numeri» (`#rosa-numeri`).
- **Stagione** (`renderStagione`, `htmlStagione`): Affidabilità di Jarvis
  (`bloccoAffidabilita`, `accuratezzaConsiglio`, livelli in `LIVELLI_AFFIDABILITA`), In
  lega (`bloccoLega`, `posizioniLega`), Tu/Jarvis/massimo (`confrontoGiornata`, sotto il
  bilancio della stagione `bilancioScelte` e «tutte le tue scelte» `apriScelte`), Il tuo
  modo di scegliere (`bloccoModoScegliere`, tendenze solo da `SOGLIA_MODO` = 6 giornate), Giornate
  di lega (`graficoLega`, `stagioneSel`, `giornataLega`), Gli 11 della giornata
  (`apriUndiciGiornata`, `cellaVoto`), Chi produce (`apriProduttori`). Tocchi da
  `toccaStagione`; numeri interi senza «,0» (`numCorto`).
- **Lega**: classifica con la forma (`forma`, `esitoLega` dai gol, `pallinoForma`,
  `LETTERA_FORMA`: W verde, = giallo, L rosso), punti in `.cl-pt`, calendario, **Mercato**
  (`mercato`, `apriMercato`, disegnato dopo il primo disegno).
- **Avvisi** (campanella): stato dei dati, «Aggiorna i dati», elenco dal più urgente;
  numero sull'icona (Badging API, `numeroIcona`; cache `jarvis-numero` in `sw.js`).

**Grafica**: colori del Burkina Faso in `:root` (`--bf-rosso`, `--bf-verde`,
`--bf-stella`, accento `--accento`); titolo JARVIS in SVG; sfondo `img/sfondo.jpg` con velo
scuro; Liquid Glass (`--vetro-liquido`, `--vetro-bordo`, `--vetro-luce`, `--vetro-sfoca`)
su carte e riquadri; `.blocco.scuro` sulle zone chiare dello stemma; colori delle squadre
(`COLORI_SQUADRE`, per posizione alfabetica, lontani da oro, stella, rosso e verde) e
stemmi (`stemma`). Volti: Re Guyzo si vede, i ritratti dello stemma sono sfocati.
Animazioni solo CSS/JS, spente con «Riduci movimento»; gesti iPhone (trascinare per
chiudere, scorrere per cambiare scheda, non dal bordo). Le immagini d'avvio e l'icona
l'iPhone le riprende solo togliendo e rimettendo l'app sulla Home.

## Il motore del consiglio

- **Punteggio** = fantavoto atteso se gioca (`attesoModello`, da `dati/modello.json`) +
  titolarità (da −0,4 a +1,2, `−0,4 + 1,6·perc`; senza probabili si stima dalle presenze).
  Un ruolo usa il modello **solo se in verifica batte il calcolo di prima** (`usa` nel
  file); altrimenti, e senza il file, vale `punteggioVecchio` (fantamedia stimata
  `(partite·FM + 5·attesa)/(partite + 5)`, titolarità, avversario con `PESI`).
- **Modificatore di difesa** (configurazione «Consigliata»: portiere + i 3 migliori
  difensori, sulla **media voto**): `<6` → 0, `≥6` +1, `≥6,25` +2, `≥6,5` +3, `≥6,75` +4,5,
  `≥7` +6, in `MODIFICATORE` (unica fonte). Si **simula** (`modificatoreAtteso`, Monte
  Carlo a seme fisso) sul voto atteso (`votoAtteso(p, g)`, dal modello tranne che per i
  portieri) e la difesa si sceglie **a blocco** (`bloccoDifensivo`). Senza voti misurati
  resta spento. Cache `CAMPIONI` e `BLOCCHI`, svuotate da `stimaVoti()`.
- **Probabilità di vittoria** (`probabilitaSfida`, 2000 simulazioni a seme fisso): voto
  più bonus per ogni giocatore, modificatore per squadra, gol con `REGOLE_GOL` = **primo
  gol a 66, poi uno ogni 5** (verificato dall'utente). `suggerimentoSfida`: un cambio in C
  o A solo se la vittoria sale di ≥ 2 punti (`SOGLIA_SUGGERIMENTO`) e i due sono entro 0,5.
- **Partita condivisa** (dal 26/10/2026, `partitaCondivisa`): in ogni simulazione i gol di ogni partita di Serie A
  si estraggono una volta dalle quote (Poisson sui gol attesi di `quote.json`), uguali per tutti i giocatori dei due
  club e per tutte e due le squadre della sfida; voto e bonus si spostano con gli scarti dei gol fatti e subiti
  (`BETA_PARTITA`, misurati sullo storico 2017-26), il resto del ballo resta del giocatore (`parteGol`: media e
  ballo invariati). Senza quote o col calcolo di prima, giocatori indipendenti come prima. `esitoPartita`: 1X2,
  risultato più probabile e porta inviolata, nel fascicolo («Esiti delle partite»). Banco: `quote.py --calibra`.
- **Difesa a tre** (`conModificatore(mod)` falso): difensori uno per uno, niente
  modificatore. Migliore a posteriori (`miglioreUndici`) e mercato restano sui moduli a
  quattro (`MODULI_4`).
- **Panchina**: se un titolare non prende voto entra il primo panchinaro **dello stesso
  ruolo** nell'ordine inserito (`panchina(g)`, `puntiUndici`).
- **Mercato**: rosa sempre legale; 1 contro 1 **stesso ruolo**; 2 contro 2 con gli stessi
  due ruoli dati e ricevuti; un top (`intoccabili`) solo offrendone uno dei miei; alla pari
  a vista (quotazioni entro 15% o 2 punti; fantamedia non più bassa di 0,5); serve a tutti
  e due. Valore per la stagione (`valoreStagione` → `baseStagione`). Dettagli in STORIA.md.
- **Avvio**: il mercato va fuori dal primo disegno (`dopoIlPrimoDisegno`, con
  `requestIdleCallback`; nelle prove `setTimeout` non esegue niente, per questo c'è quello);
  i file di dati si leggono tutti insieme in `carica`.
- Noto e lasciato apposta: `PESI` pesa di più P e D anche col modificatore calcolato (non
  sposta le scelte; si ritara con l'autocalibrazione).

## Il cervello di Jarvis (B1–B5), in breve

- **B1** storico dei voti dal 2015-16 in `dati/storico/` (114.111 righe, `storico.py`; a
  fine stagione aggiungere la 2026-27 in `STAGIONI`).
- **B2** fantavoto atteso: `scripts/modello.py`, ridge per ruolo, voci in `VOCI`, verifica
  sulle ultime due stagioni, `dati/modello.json` riaddestrato a ogni giro. Dal 25/12/2026 impara anche dalla
  stagione in corso, le stagioni vecchie pesano la metà ogni 3 anni (`MEZZA_VITA`), `K` 12 e `LAMBDA` 1 (misure in
  STATO.md); la squadra di ognuno in ogni giornata sta in `dati/squadre-voti.json`.
- **B3** probabilità di vittoria e suggerimento per varianza (sopra).
- **B4** la voce dell'utente: fatta e **tolta**. Al suo posto il giudizio «rivelato» (dal
  23/09/2026): la formazione schierata (`dati/formazioni.json`) contro l'undici di Jarvis
  nello stesso modulo di «Com'è andata» (`scelte`, `contributi`: stessa regola dei cambi di
  `puntiUndici`, e i totali tornano sempre). Per ora **descrive soltanto**: se e come far
  pesare le tue abitudini sul consiglio si decide con l'autocalibrazione dei `PESI`.
- **B5** «Il consiglio» a tutto schermo, con il riassunto nella Giornata.

## Multilega (dal 07/10/2026)

- `dati/leghe.json`: configurazione pubblica di ogni lega (moduli, `soglie_gol`, modificatore difesa, cartella dati, ids Leghe, tema, stemma). Le regole stanno qui, mai nel codice. `bonus_imbattuto` (04/11/2026): +1 al portiere a porta inviolata, che `voti.json` non conta: lo aggiunge `votoDi` (gol da `orari.json`), l'atteso dei portieri ne mette la media (probabilità di porta inviolata) e le simulazioni lo legano ai gol subiti estratti.
- Cartelle: `dati/` = prima lega (BURKINA FASO), `dati/qi/` = Fantalega QI (BOCA NDUJORS). I dati da fonti pubbliche (Serie A, orari, infortuni) sono condivisi.
- `scripts/lega_cfg.py`: legge `leghe.json` per gli script. `scripts/crea_lega.py <id>` rigenera la base di una lega da `archivio/qi/` (rosters, `rose-asta.csv`, `calendario.json`).
- `--lega <id>` in `importa_lega.py`, `importa_formazioni.py`, `schiera.py` (senza l'opzione: prima lega).
- `scripts/lucchetto.js`: `PROTETTI` per ogni cartella di lega (AAD della seconda lega: `qi/base.json`).
- `scripts/notifiche.js`: `mainTutte()` fa un giro per lega (consigli in `dati/<lega>/consigli.json`, codici avvisi `qi:…`).
- `index.html`: `applicaLega()` (moduli, soglie gol, fasce del modificatore, tema, nome squadra, stemma), `montaSelettoreLega()` (fascia in cima); la lega si sceglie da `?lega=` o da `localStorage` `jarvis-lega`.
- Con la difesa a 5 il modificatore usa `treMigliori()` (3 migliori difensori).

## Totali attesi delle prove (al 25/12/2026)

`prove/app.js` 388/388; `prove/lega.py` 47/47 sul PC (con `archivio/`), meno su un clone pulito o nella CI (saltano le
prove sui file veri di Leghe: non è un guasto); `prove/script.py` 122/122, `prove/modello.py` 51/51, `prove/rose.py` 28/28,
`prove/notifiche.js` 26/26, `prove/lucchetto.js` 22/22, `prove/orari.py` 15/15, `prove/formazioni.py` 13/13,
`prove/privacy.py` 8/8. Le fallite si vedono come `NO`.

**Misure, non prove** (solo dal PC, con numpy; l'uso è nell'intestazione di ogni file; `--prova` le controlla su dati finti):
`prove/epoca.py` (9/9) ricostruisce da git i dati com'erano 15 minuti prima di ogni giornata; `prove/backtest.js` (36/36) conta i punti
veri delle formazioni consigliate e con `--confronta` dà la differenza con l'incertezza; `prove/pesi.py` (7/7) confronta i
coefficienti fuori campione; `prove/assenti.py` (6/6) misura i compagni di chi manca; `prove/news.py` (10/10) le news contro le probabili.

`prove/app.js` estrae lo `<script>` da `index.html`, lo esegue in Node con un finto DOM e una `fetch`
che legge da disco: **ogni funzione nuova aggiunge qui le sue verifiche**, e **ogni prova passa i
propri dati** invece di leggere i file veri che cambiano. Date con orologio finto e `TZ=Europe/Rome`.
