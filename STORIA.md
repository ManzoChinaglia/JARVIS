# Storia di Jarvis, fino al 21/09/2026

Copia integrale del CLAUDE.md com'era il 21/09/2026, prima dello snellimento: indagini,
scelte scartate e il perché di ogni decisione, con le date. **Non si carica a ogni
sessione**: si legge quando serve (prima di riaprire una questione, o per sapere come
mai qualcosa è fatto così). Le note storiche nuove si aggiungono in fondo, datate.
Le regole e lo stato di oggi stanno in CLAUDE.md, che vince in caso di contrasto.

---

## Il CLAUDE.md del 21/09/2026

Leggi questo file prima di toccare qualsiasi cosa.

## Cos'è Jarvis

Assistente personale di fantacalcio per **un solo utente**, stagione 2026/27.
Lega *Sborra league*, 10 squadre, formato **Classic con modificatore difesa**,
500 crediti, rose da 25 (3 portieri, 8 difensori, 8 centrocampisti, 6 attaccanti).
La squadra dell'utente è **BURKINA FASO**.

Applicazione web statica pubblicata su GitHub Pages, usata **dall'iPhone**,
aggiunta alla schermata Home. Nessun backend, nessuna chiave segreta nel codice:
il repository è pubblico.

Indirizzo: https://manzochinaglia.github.io/JARVIS/

## Regole del progetto, non negoziabili

1. **Cinque moduli: 4-3-3, 4-4-2, 4-5-1, 3-5-2, 3-4-3.** Fino al 21/09/2026 la difesa
   era sempre a quattro; da allora ci sono anche i due con la difesa a tre (scelta
   dell'utente), che la lega ammette ma **senza modificatore**: scatta solo con quattro
   difensori. La difesa a cinque no, per ora.
2. **Niente chiavi API nel codice.** Il repository è pubblico: qualunque chiave
   verrebbe trovata e usata a spese dell'utente.
3. **Nessun dato inventato.** Se una statistica non c'è, si dice che non c'è.
   Un consiglio sbagliato dato con sicurezza è peggio di nessun consiglio.
4. **Gli aggiornamenti automatici non devono mai svuotare i dati.**
   `scripts/aggiorna.py` scrive solo se il risultato supera un controllo di
   plausibilità; se la fonte cambia struttura, restano i dati precedenti.
5. **Tutto in italiano**: interfaccia, commenti, messaggi di commit.
6. **Provare prima di consegnare.** Questo progetto nasce dopo due app
   consegnate senza test sufficienti e rivelatesi difettose all'uso reale.

**Supabase, valutato e scartato (15/09/2026, lavoro da remoto).** L'utente ha
chiesto se integrarlo, per «alleggerire o boostare» il progetto, avendo già un
account. Controllato: `.git` pesa 3,2 MB con 47 commit, e `aggiorna.yml`
committa `dati/` solo se cambia qualcosa — la storia cresce di pochissimo,
niente da alleggerire oggi. In più richiederebbe una chiave (anche solo
«publishable», con RLS) lato client, contro la regola 2 qui sopra. Se un
giorno la storia diventasse davvero un problema, la via che resta senza
backend è spostare `dati/` su un branch separato azzerato periodicamente
(commit orfano), non Supabase. Non riaprire senza un problema vero da
risolvere.

**xG e statistiche avanzate, cercate e non trovate (15/09/2026, lavoro da
remoto).** L'utente voleva portare Jarvis al livello delle analisi moderne
(xG e simili). Verificate le fonti, una per una:
- **Understat**: il `robots.txt` vieta la raccolta automatica. Escluso — è un no
  del sito, non un ostacolo tecnico da aggirare.
- **FBref**: risponde **403 alle richieste automatiche** (anche al solo
  `robots.txt`). Protezione anti-bot, e un runner GitHub Actions ha un IP da
  datacenter: inaffidabile per un giro schedulato.
- **football-data.org** (gratuito, con chiave): niente xG, solo risultati e
  classifiche, roba che abbiamo già.
- Tutto il resto che si trova è commerciale a pagamento (Sportmonks, TheStatsAPI,
  FootyStats) o attori Apify che raschiano Understat, quindi col divieto a monte.

Conclusione: **xG vero, gratuito e lecitamente automatizzabile per la Serie A non
esiste.** E soprattutto **non è il dato che serve qui**: al fantacalcio il
bersaglio è il *fantavoto*, cioè voto del giornalista più bonus. xG prevede solo
la seconda metà, e solo per chi segna; 16 dei 25 giocatori della rosa sono
difensori e centrocampisti, il cui fantavoto è dominato dal voto. Con il
modificatore difesa il voto pesa ancora di più. La strada giusta non è comprare
xG, è costruire il suo equivalente su misura — il **fantavoto atteso** — sullo
storico dei voti. Non riaprire la caccia alle fonti xG senza un motivo nuovo.

**Lo storico dei voti, verificato e disponibile (15/09/2026).** L'archivio dei
voti di fantacalcio.it — la fonte che `aggiorna.py` già raschia ogni giorno per la
giornata corrente — è pubblico, senza login, e i menù di stagione arrivano indietro
fino al **2015/16**. Sono ~38 giornate × ~290 giocatori × 11 stagioni ≈ **120.000
righe giocatore-partita**. È la materia prima per il fantavoto atteso: il parser
c'è (`righe_voti`, che dal 15/09 legge l'Id anche dai link delle stagioni passate)
e il giro si fa con `scripts/storico.py`. Vedi B1 più sotto.

## Lavoro da remoto (sessioni cloud)

Dal 15/09/2026. Oltre a Claude Code sul PC, il progetto si porta avanti anche
da una sessione Claude nel cloud, da remoto: stesso repository, stesse regole
sopra, ma **senza poter fare push**.

Sul perché, con precisione (verificato il 15/09/2026, prima era scritto in modo
sbagliato): **GitHub in lettura si raggiunge benissimo** da una sessione cloud —
`git clone`, `git fetch` e `git ls-remote` su questo repository funzionano, ed è
pubblico. Quello che manca sono le **credenziali** per scrivere: nessun helper è
configurato, e un token non va chiesto né fatto passare per la chat. Push dunque
solo da Claude Code, che gira nativo su Windows e vede le credenziali di sistema.

La conseguenza utile: una sessione cloud **non deve tirare a indovinare sullo
stato del progetto**. Può clonare `origin/main` e guardare com'è messo davvero,
e soprattutto può **provare che le proprie patch si applichino pulite** su un
clone fresco prima di consegnarle, invece di dire «dovrebbero applicarsi». Fatto
per le prime 13 patch il 15/09: applicate in ordine su `c5ea986`, esito 0, e
tutte le prove verdi sul clone.

- La sessione cloud clona il repository e lavora su un branch
  `claude-cloud/<data>`, mai su `main` direttamente.
- Ogni intervento finito aggiorna anche **questo file** nello stesso commit,
  con una nota datata nella sezione giusta, come per ogni altra modifica:
  CLAUDE.md resta l'unica fonte di verità sullo stato del progetto, letta da
  chi riprende il lavoro — sul PC o da un'altra sessione cloud.
- Il lavoro si consegna come patch (`git format-patch`), da salvare in
  `remoto/patch/`: fuori da Git (come `archivio/`), è solo smistamento, non
  fa parte della storia del progetto.
- Con Claude Code: si applicano le patch in ordine (`git am
  remoto/patch/*.patch`), si fa push, poi si ripulisce `remoto/patch/` — le
  patch hanno già fatto il loro lavoro, restano solo i commit veri.
- Se una sessione cloud riparte e trova un proprio branch precedente non
  ancora applicato (la patch non è ancora arrivata su GitHub), lo dice
  invece di ripartire da capo o di rifare lo stesso lavoro.

**`remoto/patch/` è la cassetta della posta ufficiale** (regola dal 15/09/2026,
voluta dall'utente). Vale in tutte e due le direzioni:

- **Claude Code, a ogni inizio sessione, guarda lì dentro senza che glielo si
  chieda.** Se ci sono `.patch`, c'è lavoro svolto da remoto che non è ancora
  nella storia: si applica quello *prima* di mettersi a fare altro, altrimenti si
  lavora su una base vecchia e le patch poi non entrano più pulite. Cartella vuota
  = niente in sospeso, si procede normalmente.
- **La sessione cloud ce le scrive dentro da sé**, quando il computer dell'utente
  è collegato all'app Claude Desktop: non serve che l'utente scarichi niente a
  mano dalla chat. Se il computer non è collegato, restano i file in chat e la
  cartella la riempie l'utente.
- Le patch sono numerate e **vanno applicate in ordine**: sono commit consecutivi.
  Su conflitto: `git am --abort` e si riferisce, senza risolvere a naso.

**Regole di convivenza tra PC e cloud** (15/09/2026, concordate con l'utente dopo
la prima consegna da 14 patch):

- **Un solo cantiere per volta sugli stessi file.** Prima che una sessione cloud
  cominci, il lavoro del PC è già su GitHub; finché ci sono patch in cassetta, sul
  PC non si tocca il codice. In parallelo si lavora solo su file diversi (per
  esempio il PC su `scripts/`, il cloud su `index.html`), e in questo file ognuno
  scrive nella sezione del proprio lavoro: così `git am` entra pulito anche quando
  tutti e due toccano CLAUDE.md.
- **Con le patch, una nota di consegna** (`remoto/patch/CONSEGNA.md`): commit di
  partenza, elenco delle patch, totali attesi delle prove, e cosa è stato
  verificato davvero e cosa no. Claude Code la legge prima di `git am` e confronta
  i totali.
- **Chi fa cosa lo decide la rete.** Dal cloud fantacalcio.it, i feed degli orari
  e Leghe non si raggiungono: tutto ciò che scarica dati veri (`aggiorna.py`, lo
  storico dei voti, la routine «dati di lega», le formazioni dal Chrome) si fa dal
  PC. Al cloud: logica dell'app, grafica, prove, documentazione, analisi sui dati
  già su GitHub.
- **Il ritorno, dal PC al cloud**: tutto finisce su GitHub, che la sessione cloud
  rilegge ripartendo da `origin/main`. I messaggi puntuali (una patch che non
  entra, e perché) passano dall'utente o da una nota in `remoto/`, fuori da Git,
  che il cloud legge quando il PC è collegato.
- **`dati/` non si tocca mai da una patch**: lo riscrive il giro automatico tre
  volte al giorno.

**Trappola dei fine riga (CRLF), vista davvero il 15/09/2026.** Il repository sta
in una cartella OneDrive su Windows. Può capitare di trovare `git status` con
*tutti* i file modificati — `index.html`, `CLAUDE.md`, `prove/`, tutto — e un
diff con lo stesso identico numero di righe aggiunte e tolte. **Non è lavoro
perso e non è un conflitto: è solo il fine riga**, i file riscritti in CRLF
mentre in Git stanno in LF. Come accertarlo in un colpo:

```
git diff --ignore-cr-at-eol --stat     # se non stampa nulla: solo fine riga
```

Se non stampa nulla, il contenuto è identico e si ripulisce con `git restore .`
senza perdere niente. **Da fare prima di `git am`**: con l'albero sporco le patch
non si applicano. Dal 15/09 `.gitattributes` normalizza a LF per prevenirlo (con
l'eccezione di `dati/*.ics`, che per RFC 5545 vuole CRLF davvero).

Altra cosa vista lo stesso giorno: una sessione cloud che tocca il repository
attraverso il ponte del desktop **non può cancellare file** nella cartella
collegata, se l'utente non glielo concede. Git ci lascia allora un
`.git/index.lock` che blocca ogni operazione di scrittura. Lo si toglie da
Claude Code, che gira nativo e non ha quella restrizione. Meglio ancora: dalla
sessione cloud non si lanciano comandi git che scrivono, dentro quella cartella —
lì si consegnano file e basta, il git lo fa Claude Code.

## Il lucchetto (i dati della lega chiusi a chiave)

Dal 16/09/2026, scelta dell'utente («proteggerle senza inficiare Jarvis»). Il
repository è pubblico: i dati **della lega** — rose e calendario (`base.json`),
classifica e risultati (`lega.json`) e i consigli salvati (`consigli.json`) — ci stanno
solo **chiusi a chiave**, in
`dati/<nome>.chiuso.json`. I dati presi da fonti pubbliche (voti, statistiche, orari,
probabili, infortuni, squadre, storico, modello) restano in chiaro: sono pubblici
comunque, e così prove e sessioni cloud continuano a lavorarci.

- **Cifratura**: AES-GCM a 256 bit, IV casuale, il nome del file come dato associato
  (un file chiuso non si spaccia per un altro); chiave dalla password con
  PBKDF2-SHA256, 600.000 iterazioni, sale in `dati/lucchetto.json` (pubblico, con una
  «prova» cifrata per riconoscere la password giusta). Stesso formato in
  `scripts/lucchetto.js` (Node, `crypto.webcrypto`) e in `index.html` (Web Crypto di
  Safari): nessuna libreria.
- **La password** la sceglie e la conosce solo l'utente, almeno 12 caratteri (i file
  chiusi restano pubblici per sempre: una password corta si indovinerebbe). Sta in tre
  posti, messi da lui: l'app Password dell'iPhone (Jarvis, dopo la prima volta, tiene la
  chiave derivata, mai la password); il Secret `JARVIS_CHIAVE` su GitHub; sul PC il file
  `C:\Users\<utente>\.jarvis-chiave` (fuori dal repository e da OneDrive; va bene anche
  il `.txt` del Blocco note) o la variabile `JARVIS_CHIAVE`. **Mai in chat, mai nel
  codice, mai stampata**: Claude lancia gli script che la leggono da lì, senza vederla.
- Le copie in chiaro (`dati/base.json` …) sono in `.gitignore`: stanno solo sul PC e
  dentro i giri di GitHub. `node scripts/lucchetto.js apri` le ricrea dalle copie
  chiuse, `chiudi` richiude solo quelle cambiate (IV nuovo = file diverso = commit
  inutile), `stato` dice com'è messo, `inizia` una volta sola. `apri` non sovrascrive un
  file in chiaro cambiato dopo l'ultima chiusura (lavoro non ancora chiuso) senza `--forza`.
- **Sul PC, sempre**: dopo `git pull`, `apri`; dopo ogni import dei dati della lega
  (rose, «dati di lega»), `chiudi` prima del commit. Nel commit vanno solo le copie chiuse.
- Nei giri di GitHub: `aggiorna.yml` apre all'inizio e richiude prima
  del salvataggio (verificato sul primo giro vero, commit del 16/09 alle 12:45); `prova.yml` apre prima delle prove. Senza `dati/lucchetto.json`
  questi passi non fanno niente.
- Nell'app: all'avvio legge `dati/lucchetto.json`; se c'è, apre i file protetti con la
  chiave tenuta sul telefono (`chiaveSalvata`), altrimenti (o se la password è cambiata)
  mostra «Jarvis è chiuso a chiave» (`chiediPassword`, con i campi che l'iPhone
  riconosce per salvare la password). Nelle prove e in `notifiche.js` il lucchetto non si
  vede (`lucchetto.json` assente per finta): leggono le copie in chiaro.
- `dati/jarvis.ics` resta in chiaro (il Calendario dell'iPhone non sa aprire il
  lucchetto): da oggi senza il nome dell'avversario.
- `prove/privacy.py` controlla che i file in chiaro della lega non siano nella storia,
  che il lucchetto pubblico abbia solo sale, iterazioni e prova, e che **nei file
  pubblici non compaia il nome di nessun'altra squadra** (codice, prove, documenti,
  calendario). Per questo le prove ricavano i nomi dai dati (`base['g']`), e qui si
  scrive «una squadra», mai il nome.
- **Sessioni cloud**: senza la password non vedono i dati della lega, e le prove che li
  leggono (quasi tutte quelle dell'app) non girano. O l'utente mette `JARVIS_CHIAVE`
  nelle variabili d'ambiente della sessione cloud (dalle impostazioni, mai in chat), o
  il cloud si limita a codice e documenti e le prove le fa il PC prima del push.
- **La storia di git è stata azzerata il 16/09/2026** (scelta dell'utente): conservava
  le versioni in chiaro di prima del lucchetto (rose, classifica e calendario di
  settembre, e questo file con qualche nome). Ora su GitHub si parte da un commit solo,
  con un push forzato. La storia di prima sta solo sul PC, in
  `archivio/storia-fino-al-2026-09-16.bundle` (`git clone` del file per riaverla).
  **Azzerata una seconda volta il 17/09/2026**, sempre su scelta dell'utente: dentro il
  commit di ripartenza c'era ancora `prove/dati/classifica-prova.xlsx` con i nomi veri
  (vedi «Dal telefono, senza PC»). Copia di quella storia in
  `archivio/storia-fino-al-2026-09-17.bundle`.
  GitHub può tenere per un po' i commit vecchi raggiungibili dal loro codice, e una
  sessione cloud con un clone di prima deve ripartire da un clone nuovo.
- Stato: **attivo dal 16/09/2026** (Secret e file sul PC messi dall'utente, `inizia`
  fatto, file in chiaro tolti con `git rm --cached`). Verificato lo stesso giorno: la
  password del PC apre i file pubblicati su GitHub, e le prove su GitHub aprono il
  lucchetto col Secret. Al primo tentativo dall'iPhone l'utente non entrava (file e
  codice pubblicati erano a posto, provati da un browser): la schermata ora ha «Mostra»
  per vedere la password scritta, niente maiuscole automatiche né correttore, il campo
  non si svuota dopo un errore, e un errore di Safari si scrive invece di restare fermi
  su «Apro…».

## Struttura

```
index.html              app completa (HTML, CSS, JS in un file solo)
font/                   Barlow Condensed in woff2 (600 e 700) e la sua licenza (OFL): da Google Fonts
                        sull'iPhone non si caricava, non reintrodurre dipendenze esterne
img/                    icona per la Home (Re Guyzo, dallo stemma), sfondo (lo stemma intero), avvio/ (immagini d'avvio)
manifest.webmanifest    nome, colori e icone dell'app per iPhone e browser
sw.js                   service worker: l'app funziona anche senza rete, con l'ultima copia
dati/base.json          rose, calendario lega, calendario Serie A, statistiche
dati/infortuni.json     aggiornato automaticamente
dati/titolari.json      aggiornato automaticamente: probabili della prossima giornata, in percentuale
dati/orari.json         aggiornato automaticamente: orario di ogni partita, primo e ultimo calcio d'inizio
dati/squadre.json       aggiornato automaticamente: rendimento casa/fuori, quest'anno e l'anno scorso
dati/jarvis.ics         generato dallo script: calendario da sottoscrivere sull'iPhone
dati/statistiche.json   aggiornato automaticamente: partite, MV, FM e quotazioni dalle pagine pubbliche
dati/listone.json       elenco ufficiale, usato dagli script
scripts/aggiorna.py     scarica infortuni, probabili, orari, rendimento delle squadre e statistiche
scripts/importa_rose.py aggiorna le rose di base.json dal file dell'app di Leghe, dopo scambi o mercato
scripts/importa_lega.py classifica della lega in dati/lega.json, dal file di Leghe (routine «dati di lega»)
scripts/notifiche.js    manda sull'iPhone gli avvisi nuovi: da Jarvis (Web Push) o con ntfy (gira nel workflow)
dati/notifiche.json     codici degli avvisi già inviati, per non mandarli due volte
dati/lega.json          classifica della lega (a mano, con la routine «dati di lega»)
dati/voti.json          aggiornato automaticamente: voto e fantavoto di ogni giornata di Serie A finita
dati/consigli.json      l'undici consigliato, salvato dal giro automatico prima di ogni scadenza
dati/storico/           lo storico dei voti dal 2015-16, una stagione per file compresso (B1, non per l'iPhone)
scripts/storico.py      giro una tantum e ripartibile che riempie dati/storico/ (voti, quotazioni, calendari)
scripts/modello.py      addestra il modello del fantavoto atteso (B2) e scrive dati/modello.json, nel giro automatico
dati/modello.json       il modello: pesi per ruolo, verifica, e per ogni giocatore delle rose la parte che dipende solo da lui
dati/lucchetto.json     il lucchetto: sale, iterazioni e una prova cifrata (pubblico, niente di segreto)
dati/*.chiuso.json      base, lega e consigli chiusi a chiave: col lucchetto, nel repository ci sono solo questi
scripts/lucchetto.js    apre e chiude i dati della lega (stato | apri | chiudi | inizia)
archivio/               file di rose, calendario e classifica già importati (solo sul PC, escluso da Git)
prove/                  prove automatiche (vedi «Come si prova»)
.github/workflows/aggiorna.yml   esegue lo script tre volte al giorno, dopo gli aggiornamenti
                                 delle probabili delle 11:30 e delle 19:30 (orari nel file)
```

Codice e dati sono separati di proposito. Non reincorporare i dati nell'HTML.

## Identificativi

Ogni giocatore ha l'**Id ufficiale del listone Fantacalcio** (campo `Id`,
es. Svilar = 5841). È la chiave che unisce rose, statistiche, infortuni e
probabili formazioni. Non introdurre altri identificativi: un disallineamento
qui ha già rotto un'app precedente in modo silenzioso.

## Dati che si aggiornano a mano

Solo le **rose**, che cambiano con scambi e mercato (soste per le nazionali,
gennaio). Dopo uno scambio l'utente scarica il file delle rose dal sito di Leghe
Fantacalcio, sul PC (dall'app dell'iPhone non si esporta niente;
«rivoluzione-fantacalcio-rosters-<numero>.xlsx», finisce nella
cartella Download) e dice «rose aggiornate». Si lancia prima
`python scripts/importa_rose.py --prova` (mostra gli scambi senza scrivere),
poi senza `--prova`; poi prove, commit e push come sempre. Il file usato passa
da Download a `archivio/rose` (escluso da Git): la cartella resta pulita e non si
cancella niente. I vecchi file dei primi giorni (`archivio/vecchi`) sono andati nel
Cestino di Windows il 14/09/2026, con l'ok dell'utente.

Il file dell'app ha un blocco per squadra (nome, «costo», 25 giocatori in ordine
P, D, C, A, riga «totale») e **niente Id**: le squadre si riconoscono dai
giocatori in comune con la rosa attuale (almeno 13), perché i nomi possono
cambiare: il 13/09/2026 quattro erano diversi dal calendario di settembre e, su
scelta dell'utente, da allora Jarvis usa i nomi dell'app (`--nomi-app`, per
esempio una squadra ha preso il nome che ha nell'app); i giocatori dal nome, prima
nella rosa attuale, poi nel listone (dove ogni nome è unico). Si accetta anche
`rose.csv`, che ha l'Id. Controlli: 10 squadre da 25 (3/8/8/6), ruoli coerenti,
nessun giocatore in due squadre. Serve `openpyxl` (`pip install openpyxl`), solo
sul PC. Dal 15/09/2026 `prove/privacy.py` controlla che in `dati/` non finisca
mai un nome «grezzo»: le uniche squadre ammesse sono quelle di `dati/base.json`.

La lega è privata (per renderla pubblica andrebbe rifatta): le rose richiedono il
login, e Claude non fa accessi con la password dell'utente (nemmeno tramite uno
script, nemmeno se cifrata, nemmeno con token o cookie copiati).

**Routine «dati di lega» (dal 14/09/2026, provata):** l'utente scrive «dati di
lega» (o «rose aggiornate»); Claude usa il **Chrome dell'utente** (estensione
Claude in Chrome) dove l'utente è **già collegato** a Leghe: niente password e
niente password salvate; se Leghe chiede l'accesso, lo fa l'utente. Ogni download
va confermato dall'utente. In Leghe solo lettura. Pagine e pulsanti:
- rose: `/rivoluzione-fantacalcio/view/rosters/<id>` → «Esporta XLSX»
  (`rivoluzione-fantacalcio-rosters-<numero>.xlsx`)
- calendario: `/rivoluzione-fantacalcio/calendario` → «SCARICA ORA»
  (`Calendario_Sborra-league.xlsx`)
- classifica: `/rivoluzione-fantacalcio/classifica` → «SCARICA ORA»
  (`Classifica_Sborra-league.xlsx`: Pos, Squadra, G, V, N, P, Gf, Gs, Dr, Pt.,
  Pt. Totali, con i nomi dell'app)

I pulsanti si cliccano sulle coordinate (il clic sul riferimento dell'albero non
scarica). Durante «Esporta XLSX» non fare screenshot per ~15 secondi: il 14/09 la
pagina si è bloccata ed è servita una scheda nuova. Poi `importa_rose.py --prova`
(e senza, se ci sono scambi) e `importa_lega.py`: classifica in `dati/lega.json`,
mostrata nella scheda Lega, e — dal 15/09/2026, vedi «Risultati, forma e
tabellone» più sotto — anche i risultati delle giornate già giocate, dallo
stesso calendario. Il file e il calendario scaricato insieme passano in
`archivio/lega`, con la data nel nome. I crediti rimasti (500 − totale nel file
delle rose) all'utente non interessano: non si mostrano (scelta del 14/09/2026).

**Dal telefono, senza PC (dal 14/09/2026):** Chrome sull'iPhone scarica i file di
Leghe (l'app di Leghe no). In Jarvis, scheda Lega → «Importa da Leghe»:
`leggiXlsx` apre lo .xlsx (è uno zip di XML) con `DecompressionStream`, senza
librerie; `classificaDaRighe` fa gli stessi controlli di `importa_lega.py`;
`importaClassifica` salva sul telefono (localStorage `jarvis-lega`, origine
«telefono»). Vale la più recente tra quella del telefono e `dati/lega.json`. Le
rose restano col PC: servono anche alle notifiche, che girano su GitHub. File di
prova: lo costruisce al momento `prove/app.js` (`xlsxProva`, uno zip minimo col solo
foglio), con numeri inventati e i nomi presi dai dati chiusi. Fino al 16/09/2026 stava nel
repository (`prove/dati/classifica-prova.xlsx`) con i nomi veri dentro, e nessun controllo
lo vedeva: tolto, e `prove/privacy.py` ora apre anche i file Office tracciati.

**Statistiche e quotazioni non si aggiornano più a mano**: lo script le prende
una volta al giorno dalle pagine pubbliche di fantacalcio.it
(`dati/statistiche.json`, abbinate per Id dal link del giocatore, almeno 400
giocatori per scrivere) e l'app le applica sopra `base.json`. L'esportazione
«Lista calciatori» non serve più (quella del 12/09 era filtrata su 5 squadre).
Dalla stessa pagina arrivano, dal 14/09/2026, gol, gol subiti, rigori parati,
assist, ammonizioni ed espulsioni (in coda a ogni riga di `statistiche.json`):
se cambiano solo quelle colonne si salvano le statistiche principali, senza bonus.
Dal 15/09/2026 `statistiche.json` ha anche `iniziali`, la quotazione iniziale di ogni
giocatore: la usa il modello (B2), perché quella attuale si muove con il rendimento.

## Scadenza formazione

Regola della lega: **un quarto d'ora prima del primo anticipo della giornata di
Serie A**. Gli orari vengono da `dati/orari.json`, che lo script popola dal feed
pubblico di fixturedownload.com. La fonte mette a mezzanotte UTC le partite
senza orario ufficiale: quelle giornate sono salvate come `"ufficiale": false`,
senza orario, e l'app scrive «orario non ancora ufficiale» invece di stimare.
La giornata mostrata passa alla successiva due ore dopo l'ultimo calcio d'inizio.

## Risultati, forma e tabellone

Dal 15/09/2026. La routine «dati di lega» (sopra) legge anche il calendario
scaricato insieme alla classifica: le giornate già giocate finiscono in
`dati/lega.json` → `risultati`, `{"<giornata>": [[casa, fantapunti, fuori,
fantapunti, gol casa, gol fuori], ...]}` (`scripts/importa_lega.py`,
`leggi_calendario` + `risultati_da_calendario`). Un aggiornamento non svuota mai
le giornate già salvate: si legge il `lega.json` esistente e si aggiungono solo
le giornate nuove (upsert). Il calendario può usare nomi diversi da quelli
dell'app per più squadre insieme, non solo una come nella classifica: si
ricavano dalla posizione di ogni partita, confrontata con `dati/base.json`
(`mappa_nomi_calendario`); una squadra nota trovata dove non ci si aspettava è
un errore vero (calendario cambiato), non una ridenominazione. Un calendario non
leggibile non blocca la classifica, che si salva comunque.

**Il formato del «risultato» (i gol), verificato il 21/09/2026** sul calendario
scaricato dopo la prima giornata vera: il file di Leghe lo scrive come Jarvis si
aspettava, e l'import ha letto le 5 partite della giornata 1 con fantapunti e gol
(la partita dell'utente: 66 contro 68, 1-1). Si accetta solo un risultato scritto
«N-N»; se un giorno cambiasse, l'import dei risultati si ferma con un messaggio
chiaro invece di indovinare. Due prove di `prove/app.js` leggevano il `lega.json`
vero e si sono rotte appena ha avuto dati veri: ora passano i loro dati, e ogni
prova nuova deve fare lo stesso.

**Forma** (`forma` in `index.html`): gli esiti (V/N/P) delle ultime 5 giornate
di lega già giocate per una squadra, dalla più vecchia alla più recente,
**dai gol, come la classifica** (`esitoLega`; dal 21/09/2026: prima dai fantapunti, e il
1-1 della giornata 1, 66 a 68, usciva come sconfitta); senza gol, dai fantapunti. In
classifica, sotto ogni squadra, come pallini con la lettera dentro (`pallinoForma`,
`LETTERA_FORMA`, scelta dell'utente del 21/09): **W** verde, **=** giallo, **L** rosso;
tratteggiati quelli ancora da giocare, fino a 5. Sotto il nome il dettaglio con le sue
piccole intestazioni (G, V, N, P, GF, GS, e staccati FP, i fantapunti totali), e a destra i
punti in un riquadro di vetro loro (`.cl-pt`, dorato per la tua squadra): prima punti e
fantapunti stavano uno sopra l'altro e si confondevano. Proposta ancora aperta: accanto
alla posizione una freccia con i posti guadagnati o persi dalla giornata prima.

**Tabellone**: nella testata della Giornata, il punteggio vero al posto di
«VS» (`renderGiornata`, `risultatoLega(g[0])`), con un festeggiamento se hai
vinto (`.vs-riga.vinta`, animazione `festeggia`) e un colore spento se hai
perso. Resta finché quella resta la giornata mostrata: passata alla giornata
successiva (di solito senza ancora un suo risultato) torna «VS» da solo.

Non ancora fatto: leggere dal Chrome dell'utente la formazione schierata in
ogni giornata, per «La stagione» (vedi «Stato dei lavori», aperti, punto 1). Provato il
21/09/2026: **tutte le pagine «Formazioni» di Leghe rispondevano 404**, sia
`/rivoluzione-fantacalcio/formazioni`, sia `/formazioni/1` (il titolo della giornata nel
calendario), sia `/formazioni/?t=<id squadra>` (i nomi delle squadre nella partita del
calendario), aprendole e anche cliccandole dal sito. Da riprovare più avanti; se restano
rotte, chiedere all'utente dove le vede lui (l'app di Leghe non esporta niente).

## Calendario

`dati/jarvis.ics` si sottoscrive dall'iPhone con il link nell'app (`webcal://`).
Lo genera lo script a ogni giro: una scadenza per ogni giornata di lega con
orario ufficiale, 15 minuti prima del primo anticipo, con un avviso 2 ore prima
(scelta dell'utente). Dal 16/09/2026 il titolo non ha il nome dell'avversario
(«Schiera la formazione · G1»): il file è pubblico e il Calendario dell'iPhone non sa
aprire il lucchetto. Il promemoria settimanale per esportare la Lista calciatori
è stato tolto il 13/09/2026, su richiesta dell'utente: le statistiche ora sono
automatiche.

Le giornate senza orario ufficiale non ci sono: arrivano da sole quando la Lega
fissa gli orari. Gli UID sono stabili, così un orario cambiato aggiorna l'evento
invece di duplicarlo. Se non c'è nessuna scadenza il file non si riscrive,
altrimenti l'iPhone cancellerebbe gli eventi. Il file va servito con fine riga
CRLF: `.gitattributes` impedisce a Git di convertirlo.

## Grafica

- Colori della bandiera del Burkina Faso in `:root` (`--bf-rosso`, `--bf-verde`,
  `--bf-stella`); l'accento dell'app (`--accento`) è il giallo della stella.
  «BURKINA FASO» è rosso sopra e verde sotto, con la stella gialla.
- Il titolo JARVIS è un disegno SVG: le lettere di Barlow Condensed tracciate con
  fonttools, così si vede uguale anche se il font non si carica.
- In fondo alla schermata Giornata «versione del …» (da `document.lastModified`):
  dice se l'iPhone ha l'ultima versione o una copia vecchia.
- Icona per la Home: **Re Guyzo**, il busto dorato in basso nello stemma
  (`img/icona-180.png`, `img/icona-512.png`, `manifest.webmanifest`). La stessa
  immagine è lo stemmino accanto a BURKINA FASO. iOS non
  aggiorna l'icona da solo: bisogna togliere Jarvis dalla Home e rimetterlo.
- Sfondo: `img/sfondo.jpg`, lo stemma intero adattato allo schermo dell'iPhone
  (1080 × 2340, sopra e sotto la tinta scura della foto). Un velo scuro in CSS
  tiene leggibile il testo; lo sfondo si muove lentissimo.
- **Volti nel repository, che è pubblico** (scelta dell'utente del 14/09/2026,
  che sostituisce quella del 13/09): Re Guyzo si vede, i due ritratti dello
  stemma sono sfocati. La foto originale e l'altra foto restano solo sul PC.
- Le schede sono «vetro» (`--vetro`, con la sfocatura di ciò che sta dietro)
  sopra lo stemma.
- **Colori delle squadre** (`COLORI_SQUADRE`, `coloreSquadra`): una tavolozza fissa di
  10 colori assegnati per posizione alfabetica, non per nome (cambia da solo se una
  squadra cambia nome). Rifatta il 15/09 (lavoro da remoto, dopo una revisione grafica
  vera: la pagina renderizzata in un browser con Playwright, non letta dal CSS) perché
  tre colori cadevano troppo vicini ai colori con un significato nell'app — oro
  dell'accento e della stella, rosso e verde di forma e disponibilità — e su un
  controllo con le 10 squadre vere una usciva con un ambra quasi identico
  all'oro. La nuova tavolozza tiene ogni colore lontano da quei quattro.
- **Mercato, «per loro» sempre verde** (15/09, stesso giro): `perMe` e `perLoro` sono
  sempre ≥ 0 quando arrivano fin qui (`mercato()` scarta prima gli scambi che non
  convengono a uno dei due), ma un valore vicino allo zero restava bianco invece che
  verde: sembrava sfavorevole anche quando l'offerta era onesta. Ora sempre verde.
- **Condividi** (15/09, lavoro da remoto, scelta dell'utente — sfruttare l'iPhone 16
  Pro/iOS 26): `navigator.share()` (Web Share API, in Safari iOS anche da app
  installata da iOS 12.2), foglio nativo di condivisione dell'iPhone. Pulsante nella
  sovraimpressione (`apriSovra`, quarto parametro `testo`), acceso solo dove c'è
  qualcosa di sensato da mandare — «Com'è andata» e «La stagione» — e solo se il
  browser sa condividere (`condividi-sovra` resta `hidden` senza `navigator.share`,
  niente pulsante morto). «Mercato» non ha un testo da condividere: scelta di scopo,
  non dimenticanza. Verificato con Playwright: nascosto senza `navigator.share`,
  visibile simulandolo.
- **Cambio giornata in «La stagione», con dissolvenza** (15/09, stesso giro):
  `document.startViewTransition()` (Safari dal 2024, iOS 26 la ha) al posto dello
  scatto secco del grafico. `#st-grafico` ha un `view-transition-name` tutto suo e
  `::view-transition-group(root)` è azzerato, altrimenti l'intera schermata (testata,
  barra di navigazione) entrerebbe nella stessa dissolvenza invece del solo grafico.
  Rispetta «riduci movimento» (media query estesa anche agli pseudo-elementi della
  View Transition, che «*» non prende). Senza l'API (Safari più vecchio) l'aggiornamento
  resta immediato, mai un errore. Verificato: la funzione esiste in Chromium, nessun
  errore in console al cambio giornata.
- **Riquadro «La difesa», rifatto a righe** (15/09, lavoro da remoto, su richiesta
  dell'utente). La prima versione aveva una barra unica a segmenti e la legenda
  sotto: sei fasce, tre colori soli, e l'occhio doveva accoppiare segmento e
  percentuale da sé. Ora una riga per fascia, con etichetta e percentuale accanto
  alla propria barra — nessun accoppiamento da fare. **Una tinta sola** (l'oro),
  accesa sulla fascia più probabile e spenta sulle altre: la storia è dove cadi,
  non sei categorie da distinguere; l'ordine delle righe (dal +6 allo zero) porta
  già il senso di «più in alto è meglio». Le barre restano in scala assoluta
  (0-100%), non normalizzate al massimo: così si vede anche *quanto* sei sparso,
  cioè quanto è prevedibile la difesa. Ci sono sempre tutte e sei le fasce, anche
  quelle mai uscite nelle simulazioni: uno zero lì è un'informazione, non un buco.
  Il separatore disegnato tra i segmenti della vecchia barra è sparito: tra le
  barre va uno spazio, non un bordo.
- **`.blocco` è un velo bianco, non scuro** (15/09, lavoro da remoto): sta bene
  sulle zone scure dello sfondo, ma il riquadro «La difesa» cade sul centro chiaro
  dello stemma e il testo si perdeva (visto renderizzato, non dedotto dal CSS).
  Per quel riquadro c'è `.blocco.scuro`, con base scura e sfocatura. Se un domani
  altre schede finiscono su zone chiare, la stessa classe è già pronta; non è stata
  applicata a tutte per non cambiare l'aspetto dell'app intera senza chiederlo.
- **Panchina, indisponibili e «Quando giocano i tuoi», rifatti** (17/09/2026, scelta
  dell'utente, decisi su mockup). Il 16/09 una sessione cloud aveva compattato la panchina
  togliendo troppo (niente avversario, titolarità, gare, andamento) e scritto qui che
  indisponibili e partite per giorno «non erano voluti»: **era un equivoco**, l'utente li
  voleva, purché con le informazioni complete. Ora:
  - **panchina** (`rigaPanchina`): un riquadro di vetro per reparto (`.pb-reparto`, appena
    dorato), sigla del ruolo nel suo colore; per ognuno ordine d'ingresso, maglia, partita
    e orario, titolarità con barra, avversario colorato (duro rosso, morbido verde, con il
    dato in breve), e a destra il **fantavoto atteso se gioca ± quanto balla** (senza il
    modello la fantamedia), sotto fantamedia, gare e le ultime quattro giornate. Niente
    scritte di spiegazione («atteso se gioca», «entra il 1°»: tolte su richiesta).
  - **non disponibili** (`cartaKo`, `apriNonDisponibili`): il motivo sempre in vista, i
    dettagli si aprono toccando (diagnosi, rientro con le giornate di lega saltate, partita,
    «senza l'assenza» cioè il suo atteso contro il meno forte dei titolari del ruolo, atteso
    se giocasse, fonti con la data). Quello che le fonti non dicono è **scritto che manca**:
    l'utente non deve sentire il bisogno di controllare altrove. Uno solo sta nella pagina;
    con due o più una riga che apre la sovraimpressione. Si ridisegna solo se cambia, così
    un dettaglio aperto non si richiude all'aggiornamento del minuto.
  - **quando giocano i tuoi** (`renderQuando`): per giorno, con un colore leggero per giorno
    (`COLORI_GIORNI`, sull'etichetta e sull'orario), le maglie delle due squadre, i tuoi in
    oro se nell'undici, «N in campo» o «solo panchina», e la partita con tre o più titolari
    appena dorata. Il riquadro della scadenza in cima è stato tolto lo stesso giorno, su
    richiesta dell'utente: ripeteva il conto alla rovescia, che è già la prima cosa della
    Giornata. Non rimetterlo.
- **Liquid Glass ovunque** (17/09/2026, scelta dell'utente): `.carta`, `.lista`, `.blocco`,
  `.invito` e i riquadri nuovi usano lo stesso vetro della barra (`--vetro-liquido`,
  `--vetro-bordo`, `--vetro-luce`, `--vetro-sfoca`: più trasparente, sfocatura 22 px con
  saturazione, riflesso in alto). `.blocco.scuro` resta più opaco: cade sul centro chiaro
  dello stemma.
- **Sfocatura vetro (`backdrop-filter`), lasciata com'è** (15/09, stesso giro): idea
  valutata insieme alle altre due ma non applicata. Su iPhone più vecchi molte
  sfocature sovrapposte possono pesare sul render, ma sull'iPhone 16 Pro dell'utente
  (chip A18 Pro) non c'è un problema vero da correggere — cambiare qualcosa che non è
  rotto, sulla base di un timore generico e non di un rallentamento osservato, sarebbe
  stato un dato inventato.

## Campo, maglie e schede

Il campo ha le proporzioni di uno vero (68 × 100, `LINEE_CAMPO`) e l'erba a
strisce; i giocatori sono posizionati in percentuale da `posizione()`: portiere
in basso, attacco in alto, terzini, mezzali ed esterni un po' più avanti. Ogni
giocatore è una maglia disegnata in SVG con i colori di casa del suo club
(`MAGLIE` in `index.html`: tinta unita, righe, metà o croce), la fantamedia in
un'etichetta dorata, un pallino (verde titolare, giallo in dubbio, rosso fuori
dalle probabili) e un anello rosso che pulsa per chi rischia. Un club che non è
in `MAGLIE` ha la maglia grigia: quando sale una neopromossa va aggiunto (una
prova lo controlla sui club del calendario).

Toccando un giocatore, in campo o in una lista, sale la sua scheda
(`apriGiocatore`): fantamedia, media voto, quotazione, partite a voto su quelle
della sua squadra, gol e assist (per i portieri gol subiti e rigori parati),
cartellini, punteggio del consiglio, titolarità, partita e avversario, e la data
delle statistiche. Fantavoto atteso e punteggio del consiglio stanno in un riquadro di vetro
(`cartaAtteso`, 21/09/2026: prima i pezzi della scomposizione uscivano dalla riga): il
valore con ±, il perché in pillole (base in oro, verdi le voci che aiutano, rosse quelle
che tolgono) e sotto il punteggio per il consiglio con una riga che dice cos'è. Senza i bonus della fonte compare un trattino. Sotto il campo
nessuna scritta «tocca un giocatore»: per l'utente è intuitivo (14/09/2026).

**Il modulo** (21/09/2026, scelta dell'utente su mockup, «cinque tessere»): sopra il
campo cinque tessere di vetro (`renderModuli`), una per modulo di `MODULI`, ognuna con la
formazione disegnata in piccolo coi colori dei ruoli (`disegnoModulo`, `COLORI_RUOLO`),
il nome e il **totale atteso** (`totaleModulo`: fantavoto atteso degli undici, senza
modello la fantamedia stimata, più il modificatore atteso). Su quella che rende di più
il nastrino verde «consigliato» (`moduloConsigliato`; a parità vince la prima). Le due
con la difesa a tre sono appena azzurre e hanno «NO MOD.» in maiuscolo; nessuna legenda
dei colori (tolta su richiesta). Si sceglie toccando: la lente da trascinare di prima non
c'è più. All'apertura resta 4-3-3, anche se il consigliato è un altro: la scelta è
dell'utente. Perché è nato: alla giornata 1 l'utente ha perso il modificatore senza
saperlo (conta il voto, non il fantavoto), e voleva vedere a colpo d'occhio quanto vale
ogni modulo.

Con la difesa a tre (`conModificatore(mod)` falso): `undiciDi` sceglie i difensori uno per
uno (niente `bloccoDifensivo`), `bloccoDifesa`/«La difesa» spariscono, `totaliSquadra`
non aggiunge il modificatore (serve `cd.length >= 4`). I conti che non simulano il
modificatore — il migliore a posteriori (`miglioreUndici`, quindi «Com'è andata» e «La
stagione») e il mercato (`migliori11`, `valore11`) — restano sui soli moduli a quattro
(`MODULI_4`): senza il modificatore la difesa a tre sembrerebbe sempre meglio, ed è
falso. Per l'avversario in «La sfida» il modulo si sceglie coi punteggi più il
modificatore atteso (`vale`), così un 3-4-3 vince solo se rende davvero di più.

## Rosa

Due viste (la scelta resta sul telefono, `jarvis-rosa-vista`): **maglie** per
reparto, tre per riga, ognuna con colori del club, fantamedia, pallino della
titolarità, avversario e orario; chi è fuori è sbiadito, con il motivo
(`magliaRosa`); oppure **elenco** con i dettagli (titolarità, avversario, barre).
Filtri con il numero di giocatori: Tutti, Disponibili, In dubbio, Fuori
(`statoRosa`: fuori se non disponibile, in dubbio se in panchina, fuori dalle
probabili o sotto il 60%). Toccando maglia o riga sale la scheda del giocatore.
Scelta dell'utente del 15/09/2026.

## La sfida e gli stemmi

Sotto il campo, «La sfida, sulla carta» (`sfidaDati`, `renderSfida`): il tuo
undici contro il migliore dell'avversario della giornata, calcolato con lo stesso
motore sulle rose (`undiciDi`; per loro il modulo che rende di più tra i cinque,
modificatore compreso), reparto per reparto, con la somma dei punteggi del consiglio e
un verdetto «sulla carta», e sotto i due moduli. Toccando un nome si apre la scheda
del giocatore.

Stemmi (`stemma`): uno scudo per squadra, con Re Guyzo per BURKINA FASO e, per le
altre, le iniziali su un colore tutto suo (`COLORI_SQUADRE`, assegnati in ordine
alfabetico: dieci squadre, dieci colori). Sono nella testata della giornata, nella
sfida, in classifica e nel calendario. Scelti dall'utente il 14/09/2026.

## Orari dei tuoi

`orari.json` ha, per ogni giornata con orario ufficiale, anche `partite`:
`[casa, fuori, calcio d'inizio]` in ordine di orario (dal 14/09/2026). L'app lo usa
(`oraPartita`, `oraBreve`) sotto ogni maglia («sab 18:00»), nella scheda del
giocatore e in «Quando giocano i tuoi» (`renderQuando`): le partite dove gioca
almeno un tuo giocatore disponibile, per giorno, in oro chi è
nell'undici (dal 17/09/2026, vedi «Grafica»). Senza orari ufficiali non si mostra niente.

«Copia la formazione» è stata tolta il 14/09/2026, lo stesso giorno in cui era
nata: per l'utente è più veloce passare da un'app all'altra, e Leghe non riceve
formazioni da altre app (sull'iPhone un'app web non può compilarne un'altra).

## Voti, com'è andata, calendario dei tuoi, mercato

Dal 15/09/2026 (quattro idee approvate dall'utente, fatte tutte insieme):
- **Voti**: `aggiorna.py` (`voti`, `voti_giornata`) scarica la pagina pubblica dei
  voti di ogni giornata di Serie A finita da almeno 6 ore
  (`/voti-fantacalcio-serie-a/2026-27/N`): per Id, dal link del giocatore, voto e
  fantavoto della redazione Fantacalcio (i primi della riga; seguono altre
  redazioni). Per tre giorni dalla fine si riscarica (i voti si assestano); una
  giornata con meno di 200 voti non si salva; il file si riscrive solo se cambia.
- **Consiglio salvato**: `notifiche.js`, a ogni giro prima della scadenza, salva in
  `dati/consigli.json` undici e panchina della giornata per i cinque moduli; dopo la
  scadenza resta quello dell'ultimo giro prima.
- **Com'è andata** (`comeAndata`, in cima alla Giornata): l'ultima giornata con i
  voti, fino alla scadenza della successiva. Nella pagina una riga sola; toccandola,
  in sovraimpressione (`apriComeAndata`): per le giornate di lega in cima il
  risultato vero della tua sfida (`risultatoLega`, da `dati/lega.json` → `risultati`,
  appena l'import del calendario c'è) e, accanto, «con l'undici di Jarvis» nel modulo
  scelto (`puntiUndici`, con la regola della lega: chi non prende voto lascia il
  posto al primo panchinaro dello stesso ruolo) e quanto in più o in meno; poi il
  migliore e il peggiore e tutti i tuoi con voto e bonus o malus (`spiegaVoto`: «voto
  6,5 · +3,5 di bonus»), con il segno «Jarvis» su chi era nell'undici consigliato.
  Prima della lega niente totali (scelta dell'utente: non servono). Il «massimo
  possibile» (`miglioreUndici`) non si mostra più: resta per la verifica dei `PESI`
  (B4, livello 4). Per le giornate di lega arriva la notifica «Giornata N: com'è andata».
- **Andamento** (`graficoVoti` nella scheda, `miniLinea` nell'elenco della Rosa):
  fantavoto giornata per giornata; «s.v.» se la sua squadra ha giocato e lui non ha
  preso voto.
- **Calendario dei tuoi** (`prossimi3`, `pallini3`): i prossimi 3 avversari sotto
  ogni maglia della Rosa e nella scheda del giocatore, verde facile, giallo nella
  media, rosso difficile, con lo stesso calcolo dell'avversario nel consiglio
  (`forzaSa`).
- **Mercato, sulla carta** (`mercato`, nella scheda Lega), rifatto il 15/09 perché
  il primo proponeva di prendere senza dare («quella squadra non mi darebbe mai
  Malen»), e di nuovo lo stesso giorno perché «ragiona troppo per numeri»: deve
  pensare come una persona in un fantacalcio vero («quella squadra non mi darà mai
  uno dei suoi due top attaccanti per Hermoso»). **La rosa resta legale** (regola
  corretta il 15/09, lavoro da remoto: la lega è ad asta a ruoli, rosa fissa 3
  portieri-8 difensori-8 centrocampisti-6 attaccanti, uguale su tutte e 10 le
  squadre in `dati/base.json` — verificato sui dati veri, non un'ipotesi. Prima
  qui c'era scritto «1 contro 1 anche tra ruoli diversi»: sbagliato, un pezzo
  solo per lato non può cambiare la composizione senza sbilanciare la rosa):
  **1 contro 1 sempre stesso ruolo**; **2 contro 2 stessi due ruoli dati e
  ricevuti** (uguali, D+D per D+D, o diversi, C+A per C+A, mai un ruolo che
  compare solo da un lato) — è così che un top di un reparto si scambia con un
  top di un altro reparto, col secondo giocatore di ogni lato scelto apposta a
  pareggiare il ruolo, non a caso. Un top (`intoccabili`: i due più quotati di
  ogni reparto, il portiere più quotato, i tre più quotati della rosa) **si può
  chiedere solo offrendone anche uno dei miei** (prima era sempre escluso: troppo
  rigido, un top per un top è una proposta vera); alla pari a vista, perché
  l'altro guarda quotazione e fantamedia (quotazioni entro il 15% o 2 punti, e chi
  dai non ha una fantamedia vera più bassa di oltre 0,5); serve a tutti e due (il
  tuo undici migliora di almeno 0,3, chi dai entra nel loro undici e il loro non
  peggiora). Prima gli scambi di esuberi (chi prendi da loro non giocava). Il valore è per la
  stagione (`valoreStagione`: fantamedia stimata e presenze, `presenze`; niente
  calendario), gli undici con `migliori11` (e, per fare in fretta, `perReparto`,
  `valore11`, `valoreDopo`). Anche **2 contro 2** (scelta dell'utente del 15/09): somme
  delle quotazioni vicine (15% o 3 punti), fantamedia vera media non più bassa di 0,5,
  il tuo undici migliora di almeno 0,5 e di almeno 0,2 più del miglior scambio singolo
  **legale** (stesso ruolo) tra quegli stessi giocatori che si potrebbe fare davvero
  (alla pari e buono anche per loro): il 15/09 il confronto con tutti i singoli, anche
  quelli impossibili, non lasciava passare nessun 2 contro 2, mentre spesso il secondo
  giocatore serve proprio a pareggiare le quotazioni. Al massimo 4 singoli e 3 doppi,
  mai lo stesso giocatore chiesto due volte; il risultato si tiene in memoria
  (`mercatoMemo`) finché non cambiano i dati o la giornata. Nella pagina una riga; in
  sovraimpressione (`apriMercato`) per ogni scambio chi dai e chi prendi, «per te» e
  «per loro», chi entra negli undici e la tabella voce per voce (per i 2 contro 2 i due
  insieme), in due gruppi: «1 contro 1» e «2 contro 2».
- **La stagione** — dal 21/09/2026 è **una scheda sua**, al posto di «Chiedi» (vedi la
  sezione «La scheda Stagione» più sotto); quello che segue è il motore, ancora valido.
  (`stagione`): in cima il
  grafico giornata per giornata dei fantapunti dei tuoi migliori 11 (`graficoStagione`:
  una colonna per giornata, ★ sulla migliore, linea della media), che si tocca per
  aprire sotto la giornata (`scegliGiornata`, `dettaglioGiornata`: totale, «la
  migliore»/«la peggiore», porta, difesa, centrocampo, attacco e gli 11 con voto e
  bonus; frecce per le altre). Poi gol, assist, ammonizioni dei tuoi e «chi produce»,
  i fantapunti di ognuno in tutte le giornate, con media e bonus e malus. Scelta dell'utente: con le formazioni vere
  («Stato dei lavori», aperti, punto 1) dirà anche chi era schierato e chi ha prodotto il totale vero.
  **«Quanto si avvicina Jarvis»** (lavoro da remoto, 15/09/2026, uno dei consigli
  proposti dalla sessione cloud e approvati dall'utente insieme agli altri tre di
  questo elenco): per ogni giornata di lega con un consiglio salvato (`dati/consigli.json`,
  già scritto da `notifiche.js` a ogni giro, vedi sopra), `stagione()` calcola anche i
  punti che avrebbe fatto quell'undici (`puntiUndici`, stessa regola della lega di
  «Com'è andata») accanto al massimo possibile di quella giornata; in
  `dettaglioGiornata` una riga in più («Il consiglio di Jarvis: X, Y in meno del
  massimo»); in cima alla sovraimpressione un blocco riassuntivo
  (`accuratezzaConsiglio`) con consigliato, massimo possibile e vicinanza in
  percentuale su tutte le giornate valutabili. Niente dato nuovo da raccogliere: i
  file `dati/consigli.json` e `dati/voti.json` accumulano già tutta la stagione da
  soli, qui è solo una lettura in più di dati che ci sono già — e proprio per questo
  serve all'autocalibrazione dei `PESI` (B4, livello 4), per vedere a occhio quanto Jarvis si
  avvicina prima di cambiare i pesi.

**Sovraimpressione** (15/09/2026, scelta dell'utente, da usare per ogni sezione che
chiede spazio): nella pagina solo una riga-invito (`invito`); toccandola la sezione
si apre a tutto schermo (`apriSovra`, `chiudiSovra`), con l'app sfocata dietro, che
si chiude con la X, trascinando in giù o con Esc. Un giocatore toccato lì apre la sua
scheda sopra. Niente da incastrare nella pagina: più spazio, più chiarezza.

**Niente tutorial** (15/09/2026, scelta dell'utente): «quando mi sono chiare non
servono». Solo scritte con uno scopo (date dei dati, errori, dati che mancano). Tolti
«Come si legge», introduzioni, legenda sotto il campo, note della sfida, «in
grassetto chi è nell'undici», spiegazione dei pallini, istruzioni sotto «Importa da
Leghe», «Si comincia…» in classifica, messaggio iniziale di Chiedi. Non rimetterne.

## Movimento e senza rete

Animazioni con solo CSS e JavaScript (scelta dell'utente, niente framework):
le linee del campo si tracciano e le maglie cadono in campo dal portiere
all'attacco (solo quando l'undici cambia: il campo si ridisegna solo se qualcosa
è cambiato e, finita l'entrata, la classe `entra` si toglie), barra del tempo
sotto il conto alla rovescia (verde, gialla nell'ultimo giorno, rossa nelle
ultime 3 ore) con un riflesso che scorre, il numero che scatta quando cambia,
stella che brilla, sfondo che respira, campanella che suona con avvisi nuovi,
cursori che scorrono (barra in basso e modulo), pannelli che salgono dal basso,
blocchi che salgono uno dopo l'altro cambiando scheda, barre che crescono,
segnaposto che luccicano durante il caricamento. Con «Riduci movimento»
dell'iPhone si spengono tutte. «Tira giù per aggiornare» è stato tolto il
14/09/2026 (all'utente disturbava): i dati si aggiornano da soli all'apertura, al
ritorno della rete e tornando nell'app dopo mezz'ora; a mano, dalla campanella.

Gesti da iPhone (14/09/2026): i pannelli si chiudono trascinandoli in giù
(`trascinaPerChiudere`); scorrendo a destra o a sinistra si cambia scheda (non dal
bordo, che su iPhone serve per tornare indietro, e non sul campo), e i contenuti
entrano dal lato verso cui ci si sposta (`data-verso`). All'apertura `#avvio`
ripete l'immagine d'avvio dell'iPhone (`img/avvio/`, una per schermo, con i
`media` in `index.html`, ridotte a 256 colori) e sfuma quando i dati sono pronti.
L'iPhone prende le immagini d'avvio solo aggiungendo di nuovo l'app alla Home.

Barra in basso in stile **Liquid Glass di iOS 26** (richiesta dell'utente,
14/09/2026): vetro chiaro con riflessi (anche campanella e selettore del modulo);
la «lente» della scheda attiva si trascina col dito da una scheda all'altra
(Pointer Events con `setPointerCapture`) e si allarga mentre la tieni; al rilascio,
o con un tocco semplice, si va alla scheda sotto il dito. La barra resta sempre
grande e fissa: il restringimento scorrendo è stato tolto lo stesso giorno, su
richiesta dell'utente. La rifrazione
vera del vetro sul web non si può fare (Safari non applica filtri SVG allo sfondo):
la lente la imita con sfocatura, saturazione, luminosità e riflessi.

Stesso stile, scelto dall'utente per il resto dell'app: tessere di vetro per il
modulo (dal 21/09, prima una lente da trascinare), pannelli di vetro staccati dai bordi,
pulsanti di vetro che si illuminano nel punto toccato (`.luce`, `--gx`/`--gy`). Il
vetro va sui controlli che galleggiano, non sui contenuti. L'intestazione a
capsula che si stringeva scorrendo è stata tolta lo stesso giorno (non piaceva):
JARVIS scorre con la pagina.

`sw.js` è il service worker: **prima la rete, poi la copia salvata**. Con la rete
pagina e dati sono sempre freschi (mai una versione vecchia); senza rete si usa
l'ultima copia e l'intestazione scrive «senza rete». Se si cambia la lista dei
file fissi, cambiare anche il nome della cache (ora `jarvis-3`, poi `jarvis-4`).

## Avvisi e notifiche

Gli avvisi si aprono dalla **campanella in alto a destra**, con il pallino rosso
dei nuovi (fino al 14/09/2026 erano la quinta scheda in basso, che sull'iPhone
finiva fuori schermo). Sale un pannello: in cima lo stato dei dati e il pulsante
«Aggiorna i dati», poi l'elenco, dal più urgente: scadenza (3 giorni prima, sotto le 24 ore, «ultima chiamata» sotto le
3 ore), dati fermi, tuoi giocatori che saltano la giornata, probabili uscite,
giocatori dell'undici in panchina o fuori nelle probabili, il martedì il
promemoria per le rose (o le rose ferme da più di 3 settimane). Aperto il
pannello, gli avvisi diventano letti (salvati nel telefono con localStorage).

**Numero sull'icona** (Badging API, per le app della Home con il permesso delle
notifiche): l'app lo imposta al numero di avvisi non letti (`numeroIcona`) e lo
azzera aprendo il pannello; ad app chiusa `sw.js` lo aumenta di uno a ogni
notifica. Il numero condiviso sta nella cache `jarvis-numero`, che il service
worker non cancella quando cambia `CACHE`.

Le **stesse** notifiche arrivano sull'iPhone ad app chiusa: `scripts/notifiche.js`
gira nel workflow dopo lo script dei dati, esegue il codice dell'app sui dati
appena scaricati e invia solo gli avvisi mai inviati (codici in
`dati/notifiche.json`), al massimo 6 per giro. Due canali:

- **notifiche di Jarvis** (Web Push, dal 14/09/2026, scelta dell'utente): arrivano
  con l'icona di Jarvis e **toccandole si apre l'app sulla Home**. Con un link,
  anche da ntfy, l'iPhone apre sempre Safari: un'app della Home si apre solo dalle
  sue notifiche. Si attivano una volta dal pannello Avvisi («Attiva le notifiche»,
  solo dall'icona sulla Home, iOS 16.4 o più recente): l'iPhone dà un'iscrizione
  che l'utente copia nel Secret `PUSH_ISCRIZIONE`. Con le notifiche attive il
  riquadro si nasconde (pannello pulito, scelta dell'utente del 14/09): resta in
  fondo la riga «Non arrivano più?», che lo riapre. La chiave privata VAPID sta solo
  nel Secret `PUSH_CHIAVE` (generata da Claude e data in chat, mai scritta in un
  file); la pubblica è `CHIAVE_PUSH` in `index.html`. Se si rigenerano le chiavi
  cambiano tutte e due e va rifatta l'iscrizione. Il workflow installa `web-push`
  (3.6.7) solo per questo passo; `sw.js` mostra la notifica (`push`) e al tocco
  apre Jarvis (`notificationclick`).
- **ntfy**, di riserva (open source, niente account): se le notifiche di Jarvis
  non sono attive, se un invio fallisce, o se l'iPhone chiude l'iscrizione (404 o
  410: allora arriva anche «Riattiva le notifiche di Jarvis», una volta sola; nel
  registro resta solo un'impronta dell'iscrizione, per riprovare quando cambia).
  L'argomento sta solo nel Secret `NTFY_ARGOMENTO` e nell'app ntfy del telefono.

Argomento, iscrizione e chiave privata **mai nel codice o nei file**. Senza
nessun canale non invia e non segna niente; un errore non fa mai fallire il giro.
Per provare: Actions → *Aggiorna Jarvis* → *Run workflow*, con «Manda anche una
notifica di prova».

## La scheda Stagione (al posto di «Chiedi»)

«Chiedi» è stata **tolta il 21/09/2026**, su scelta dell'utente: non la usava e non gli
aggiungeva niente. Via la pagina, le domande pronte, `rispondi` e tutto il riconoscimento
vocale; restano `num`, `cognome` e `breve`, che servono altrove. Le sue risposte erano
tutte già visibili nella Giornata, nella Rosa e nelle schede dei giocatori.

Al suo posto la scheda **Stagione** (barra in basso: Giornata · Rosa · Stagione · Lega,
icona a colonne), approvata su mockup lo stesso giorno. La riga «La stagione» in cima alla
Rosa non c'è più. Rifatta lo stesso giorno su un secondo mockup («poco grafica, troppo
testo»), e questo è l'ordine di oggi (`renderStagione` → `htmlStagione`, in `#s-stagione`):
- **Affidabilità di Jarvis** (`bloccoAffidabilita`, voluta dall'utente come prima cosa):
  un anello con la percentuale (`accuratezzaConsiglio`: punti del consiglio salvato sui
  migliori 11 a posteriori), accanto «70 su 77 possibili», e un livello: **indicativa**
  sotto le 5 giornate calcolate, **attendibile** da 5, **solida** da 15
  (`LIVELLI_AFFIDABILITA`: soglie scelte da Claude e approvate, non misurate). Sotto lo
  «stato di ingestione»: «Giornate calcolate N di 34», una tacca per giornata di lega
  (accese quelle calcolate, un po' più chiare la 5ª e la 15ª). Senza giornate: «Ancora
  niente», anello vuoto.
- **In lega** (`bloccoLega`): la posizione grande, i punti, i pallini della forma dai gol
  (`formaGol`; tratteggiati quelli da giocare), V N P coi gol e una linea della posizione
  giornata per giornata (`posizioniLega`: ricostruita dai risultati, 3 punti a vittoria, a
  parità vale chi ha più fantapunti; l'ultima è quella vera di Leghe).
- **Tu, Jarvis e il massimo** (`confrontoGiornata`, della giornata scelta): una barra con
  tre segni e due pillole, «+4 seguendo Jarvis» e «11 punti lasciati in panchina». Solo
  per le giornate di lega con il risultato importato.
- **Giornate di lega** (`graficoLega`): una colonna per giornata di lega, il tuo punteggio
  vero colorato per esito (verde, giallo, rosso), dietro il massimo tratteggiato in verde,
  una tacca dorata dove sarebbe arrivato Jarvis; le giornate da giocare vuote (almeno 8
  colonne, poi quelle giocate più 3). Aperto sull'ultima giocata (`stagioneSel`); toccando
  una colonna cambiano grafico, confronto e sotto (`giornataLega`): risultato, i reparti dei
  migliori 11 in una barra coi colori dei ruoli, e «gli 11 della giornata ›». Le giornate di
  sola Serie A prima della lega non sono più nel grafico: servono ancora a «Chi produce».
- **Gli 11 della giornata** (`apriUndiciGiornata`, rifatta su mockup il 21/09 sera: «meno
  letterale, più d'effetto, come la prima pagina»): in sovraimpressione il totale grande con
  le pillole «Jarvis 70» e «Tu 66 · 1-1», poi i migliori 11 **sul campo** come nella
  Giornata (`cellaVoto`: maglia, fantavoto sulla maglia verde da 7, bianco, rosso sotto il 6,
  e il bonus o malus in punti, «+3», senza icone: il file dei voti dice quanto, non per
  cosa), con l'**anello dorato** su chi era anche nel consiglio di Jarvis (nel modulo
  scelto), «N su 11 erano nel consiglio di Jarvis» e «Jarvis aveva anche» con le altre sue
  scelte e il loro voto. Tolti l'elenco scritto e i riquadri dei reparti (già nella barra)
  e il calcolo di prima, che resta nei dati (`accuratezzaConsiglio().prima`) per tarare i
  `PESI`.
- **Chi produce**: i primi cinque; «tutti i 25 ›» apre l'elenco intero in sovraimpressione
  (`apriProduttori`, con il testo da condividere).

«La rosa in numeri» (gol, assist, ammonizioni) è in fondo alla scheda **Rosa**
(`#rosa-numeri`), su scelta dell'utente. La nota col calcolo di prima è tolta: il confronto
resta nella giornata aperta («Con il calcolo di prima»).

I tocchi passano da `toccaStagione` (colonna o freccia, «tutti», «gli 11», giocatore). I
numeri interi si scrivono senza «,0» (`numCorto`). **Da fare con l'utente**: snellire le
altre pagine dove ripetono cose che ora stanno qui (ne ha parlato lui, 21/09).

## Dati vecchi

Lo script può fallire senza che nessuno lo veda. Due difese:
- nel workflow il salvataggio ha `if: always()` e lo script non ha più
  `continue-on-error`: i dati buoni si salvano comunque, ma il giro risulta
  rosso su GitHub, che di norma avvisa per email
- nell'app l'intestazione diventa rossa se `orari.json` (riscritto a ogni giro)
  o gli infortuni hanno più di 4 giorni (`GIORNI_VECCHI`)

## Siri

Non si usa: il 14/09/2026 l'utente ha deciso di rinunciare a Siri («Jarvis ha
tutto»). La guida del README e la risposta alla domanda nell'indirizzo (`?q=`)
sono state tolte nella pulizia dello stesso giorno.

## Probabili formazioni

Vengono dalla pagina per giornata di fantacalcio-online
(`/it/serie-a/2026-2027/probabili-formazioni/N-giornata`): per ogni giocatore la
percentuale media di quattro redazioni (Fantacalcio.it, Gazzetta, SOS Fanta, Sky).
Lo script scarica la giornata di Serie A della prossima giornata di lega e salva
in `dati/titolari.json` anche il numero della giornata e le squadre già
pubblicate. L'app usa le percentuali **solo se la giornata coincide** con quella
mostrata; altrimenti scrive «probabili non ancora uscite».

La stessa pagina elenca gli **indisponibili della giornata** (infortunati e
squalificati, a volte con «fino al»), anche giorni prima delle probabili: lo
script li salva in `titolari.json` e scrive il file se ci sono le probabili di
almeno una squadra o almeno 5 indisponibili. La pagina degli infortuni non
riporta gli squalificati. Nell'app chi è indisponibile per la giornata non viene
consigliato, con il motivo.

La pagina `/it/consigli-fantacalcio/probabili-formazioni-serie-a` contiene le
formazioni tipo di stagione: serve solo per il modulo abituale, mai per la
titolarità. Fino al 13 settembre 2026 lo script la usava per errore come probabili.

## Consiglio di formazione

**Dal 15/09/2026 il punteggio viene dal modello** (B2, scelta dell'utente): fantavoto
atteso se gioca (`attesoModello`, da `dati/modello.json`) più la titolarità, come
prima. Il calcolo descritto qui sotto (fantamedia stimata, titolarità, `PESI`) resta
come `punteggioVecchio`: vale per un ruolo dove il modello non ha battuto quel
calcolo nella verifica, quando manca il file, e per il confronto in «Quanto si
avvicina Jarvis». Vedi B2 più sotto.

Il calcolo di prima parte dalla **fantamedia stimata** e aggiunge:
- **titolarità**: da −0,4 (fuori dalle probabili) a +1,2 (titolare sicuro), in
  proporzione alla percentuale. Finché le probabili della sua squadra non escono
  si stima dalle presenze (partite giocate su quelle della squadra, «presenze
  3/3»): senza, chi non ha mai giocato entrerebbe nell'undici solo per la
  quotazione
- **avversario, nel campo in cui gioca** (casa e fuori separati): per portiere e
  difensori quanti gol segna, per centrocampisti e attaccanti quanti ne subisce,
  come differenza dalla media del campionato scorso nello stesso campo,
  moltiplicata per `PESI` in `index.html`. Portiere e difensori pesano di più per
  porta inviolata e modificatore difesa.

**Il modificatore di difesa, calcolato** (15/09/2026, lavoro da remoto). La lega
usa la configurazione «Consigliata»: **portiere + i 3 migliori difensori**, sulla
**media voto** (tabella confermata dall'utente con una schermata delle
impostazioni). Gli scalini: `<6` → 0, `≥6` → +1, `≥6,25` → +2, `≥6,5` → +3,
`≥6,75` → +4,5, `≥7` → +6. Sono in `MODIFICATORE` in `index.html`, unica fonte di
verità (le due liste piatte accanto ne derivano, servono solo alla velocità).

Fino a oggi il modificatore non era calcolato: viveva come costante scritta a mano
in `PESI` (`D:0.8`), cioè «i difensori contano un po' di più». Adesso:
- **vive sui voti, non sui fantavoti**: un difensore da gol e assist ma voti
  mediocri non aiuta il modificatore, uno da 6,5 fisso sì. `votoAtteso()` stima il
  voto (media del giocatore mescolata con quella del ruolo, come per la
  fantamedia) e quanto balla (`BALLO`, misurato sui voti veri di tutta la lega
  messi insieme: con poche giornate il singolo non basta). **Senza voti misurati
  resta spento e l'undici si forma come prima**: niente incertezza inventata.
- **dal 15/09/2026 il voto atteso viene dal modello** (B2): `votoAtteso(p, g)` usa
  `attesoModello('voto', …)` con la partita e l'incertezza del giocatore, per i ruoli
  dove il modello batte il calcolo di prima; per i portieri no, resta quello sopra.
- **si simula invece di fare la media** (`modificatoreAtteso`, Monte Carlo con
  seme fisso, così lo stesso undici non balla da un tocco all'altro e le prove
  sono ripetibili). Sugli scalini la media è bugiarda: un blocco «da 2,8» non
  prende mai 2,8, prende +2 o +3. Quello che conta è con che probabilità.
- **la difesa si sceglie a blocco, non uno per uno** (`bloccoDifensivo`): vince la
  combinazione col totale più alto, fantapunti dei singoli più modificatore
  atteso. Candidati: i migliori per punteggio uniti ai migliori per voto atteso,
  perché uno «specialista del voto» va guardato anche se per fantamedia non
  spicca.
- Il riquadro **«La difesa»** ha l'atteso, la distribuzione per fascia e quanto
  manca allo scalino sopra — l'informazione che fa davvero cambiare un difensore.
  Dal 15/09/2026 sera sta nella vista «Il consiglio» (B5); nella Giornata ne resta
  il riassunto.

Una cosa contro-intuitiva, misurata e non supposta: con quattro difensori il
peggiore viene **scartato**, quindi verrebbe da pensare che uno da voti scarsi sia
gratis. Non lo è: costa comunque (circa 0,6 sui dati veri di settembre) perché una
volta su cinque non è lui il peggiore e il suo voto entra nella media. Il secondo
costa quasi il doppio. È la ragione per cui la scelta a blocco batte quella uno
per uno, ed è verificata in `prove/app.js` come invariante, non come numero fisso.

**Doppio conteggio, noto e lasciato lì apposta:** `PESI` continua a pesare di più
portiere e difensori anche per il modificatore, che ora è calcolato a parte. Non
sposta le scelte (il peso è uguale per tutti i difensori e il loro numero è fisso),
e ritoccarlo a sentimento sarebbe inventare un numero: si ritara quando il modello
dello storico darà coefficienti veri. Per questo il modificatore si mostra in un
riquadro suo e non è sommato nei totali già visibili.

**Velocità:** la ricerca a blocco costa ~6,5 ms a freddo e ~0,3 ms quando è già in
memoria (misurato, non stimato). Ci si arriva separando la **ricerca** (poche
simulazioni: il confronto tra combinazioni usa gli stessi campioni, quindi è
appaiato) dal **numero mostrato** (più simulazioni, una volta sola sul vincitore),
tenendo i campioni in `CAMPIONI` e i blocchi già risolti in `BLOCCHI` — tutti
svuotati da `stimaVoti()` quando i dati cambiano.

**L'avvio: il mercato fuori dal primo disegno** (16/09/2026, lavoro da remoto, su
segnalazione dell'utente «l'avvio è un po' troppo lento»). Col profilatore, la funzione
più cara dell'apertura era `ruoli2`, cioè il **mercato**: `renderMercato` girava dentro
il primo disegno e calcolava tutti gli scambi possibili fra le dieci rose (~150 ms) solo
per riempire il cartellino «N scambi alla pari» — in una scheda, la Lega, che all'apertura
non stai guardando. Ora passa da `dopoIlPrimoDisegno` e arriva un attimo dopo.

Misurato con la rete simulata (mediana di 5-7 aperture, fino al momento in cui l'undici è
in pagina): in locale **598 → 321 ms**, 4G buono (80 ms / 25 Mbps) **925 → 668**, 4G
lento (80 ms / 4 Mbps) **1779 → 1501**, rete lenta (150 ms / 10 Mbps) **1340 → 1090**.

Due strade **provate e scartate**, per non rifarle:
- *Leggere gli 11 file di dati in parallelo invece che in fila.* Scartata il 16/09 (±30 ms,
  «l'avvio è limitato dalla CPU»), **ripresa e fatta il 17/09/2026** dopo che l'utente
  trovava l'avvio ancora lento. Rimisurata dal PC: il disegno costa in tutto ~25 ms, il
  tempo va nei file. Con un server locale che ritarda ogni risposta di 80 ms (la rete del
  telefono): gli 11 file in fila ~1,03 s, insieme ~0,19 s; nell'apertura vera la finestra
  dei dati è passata **da 1,08 a 0,32 s**. In `carica` i file pubblici partono subito,
  quelli chiusi (rose, classifica, consigli) insieme appena c'è la chiave. La misura del
  16/09 era probabilmente falsata dal limitatore di rete del browser, che strozza anche
  le connessioni in parallelo.
- *Ricomprimere `img/icona-180.png`* (71 KB, alfa sprecata, scaricata due volte). A
  tavolozza scende a 29 KB con uno scarto medio dell'1%, ma su 767 KB totali e con
  l'avvio limitato dalla CPU sarebbe un guadagno da briciole in cambio di un'immagine
  degradata. Se un giorno servisse, il numero è quello.

Attenzione, per chi tocca il rinvio: nelle prove il finto ambiente ha `setTimeout: () => 0`,
uno stub che **non esegue nulla**. Perciò `dopoIlPrimoDisegno` usa `requestIdleCallback`
(Safari dalla 16.4) e le prove ne forniscono uno che parte subito; senza, il mercato non
verrebbe mai disegnato lì e la verifica «nella Lega solo una riga, che invita ad aprire»
fallirebbe senza una ragione visibile.

**Campione piccolo:** a settembre ogni squadra ha giocato 3-4 partite e ogni
statistica di forma è rumore. Il peso di quest'anno cresce in modo lineare fino
alla decima partita giocata; prima si mescola con la stagione precedente. Le
neopromosse non hanno la Serie A dell'anno scorso: si usa la media delle tre
retrocesse, e l'app la segnala come stima. I dati sono in `dati/squadre.json`,
calcolati dai risultati del feed di fixturedownload.com.

**Fantamedia stimata:** con poche partite la fantamedia è rumore, e chi non ha
ancora giocato avrebbe 0. Si parte dalla fantamedia attesa per la quotazione del
listone (una retta per ruolo, ricalcolata a ogni caricamento sulle rose, pesata
per partite giocate; se la pendenza viene negativa vale la media del ruolo) e ci
si avvicina alla fantamedia vera: `(partite·FM + 5·attesa) / (partite + 5)`.
Nelle liste si mostra la fantamedia vera; la scheda del giocatore mostra anche
quella usata per il consiglio.

Il modulo abituale dell'avversario si mostra, ma non entra nel punteggio.

**Panchina:** nella lega, se un titolare non prende voto, entra il primo
panchinaro dello stesso ruolo nell'ordine inserito (regola confermata
dall'utente). `panchina(g)` ordina per ruolo e, dentro il ruolo, per punteggio;
l'app la mostra numerata e «chi schiero?» la riassume.

**Da NON fare:** punteggi basati sul duello individuale (tizio marca caio su
quella fascia). Il dato pubblico non dice in modo affidabile chi occupa quale
lato, e il risultato sarebbe una precisione finta.

## Da fare: il cervello di Jarvis (piano preparato il 15/09/2026)

Piano concordato con l'utente in una sessione cloud e **lasciato da fare a Claude
Code sul PC**. Qui c'è tutto il necessario per eseguirlo senza rifare le indagini:
quelle sono già state fatte e i risultati stanno in «xG e statistiche avanzate» e
«Lo storico dei voti» più sopra. Leggerli prima di cominciare.

L'ordine sotto è anche l'ordine di esecuzione: B1 è la fondazione, B2 e B3 ci
stanno sopra, B4 è indipendente e può andare quando si vuole.

### B1 — Lo storico dei voti (la fondazione)

L'archivio di fantacalcio.it arriva al 2015/16, pubblico e senza login (verificato
il 15/09). ~120.000 righe giocatore-partita.

- **Verificato dal PC il 15/09/2026, prima del giro intero** (su 2024-25 G20,
  2021-22 G10, 2015-16 G1): le pagine vecchie hanno la stessa struttura di quelle
  correnti **tranne il link del giocatore**, che finisce con la stagione
  (`.../musso/2792/2021-22`): il parser di prima ci leggeva 0 voti, quindi «cambia
  solo l'indirizzo» non era vero. Corretto con `ID_GIOCATORE` in `aggiorna.py`; la
  lettura delle righe ora è `righe_voti()`, usata sia da `voti_giornata()` (per
  l'app, invariata) sia dallo storico. Ogni riga ha anche squadra, ruolo e **gli 8
  bonus e malus della giornata** (`BONUS_VOTI`: gol, gol subiti, autoreti, rigori
  segnati, sbagliati e parati, assist, migliore in campo), anche nella stagione in
  corso: per B3 le frequenze dei bonus non vanno più ricavate dai totali di
  stagione. Il `robots.txt` di fantacalcio.it non vieta le pagine dei voti
  (controllato lo stesso giorno).
- **Id stabili tra le stagioni, verificato**: sulle tre giornate di prova tutti gli
  Id presenti anche nel listone di oggi (170, 83 e 13) portano allo stesso
  giocatore nel link, nessun Id riusato per un altro. `storico.py` stampa alla
  fine, per ogni stagione, quanti giocatori con voto sono ancora nel listone di oggi.
- **`scripts/storico.py`** (fatto il 15/09): giro una tantum, **ripartibile** (salta
  le giornate già prese e salva dopo ognuna, così un'interruzione non fa
  ricominciare), educato con la fonte (2 secondi tra le richieste; 418 pagine, ~20
  minuti). Stesso controllo di plausibilità di `voti()`: sotto 200 voti la giornata
  non si salva. `--prova <stagione> <giornata>` legge una giornata e non scrive
  niente. Provato in `prove/script.py` (6quater) con pagine finte.
- Dove sta: **una stagione per file, compresso** (`dati/storico/<stagione>.json.gz`),
  per ogni giornata e ogni Id una riga nell'ordine di `CAMPI` (voto, fantavoto,
  ruolo, squadra, poi i bonus). Lo zip non contiene date né nomi di file: lo stesso
  contenuto dà sempre lo stesso file, e le stagioni chiuse si scrivono una volta e
  non gonfiano la storia di git. Lo storico grezzo **non va servito all'iPhone**:
  resta materia prima per l'addestramento.
- **Giro completo fatto il 15/09/2026**: 11 stagioni, 418 giornate su 418, nessuna
  saltata, **114.111 righe giocatore-partita**, 548 KB in tutto, nessun voto fuori
  scala. Giocatori con voto ancora nel listone di oggi, stagione per stagione: 28
  (2015-16), 35, 46, 58, 77, 87, 128, 157, 209, 271, 336 (2025-26). Per rifare una
  stagione (un file rovinato) basta `python scripts/storico.py <stagione>`, che
  riparte da dove era arrivato; a fine 2026-27 va aggiunta estendendo `STAGIONI`.

### B2 — Il fantavoto atteso (l'equivalente dell'xG, su misura)

Non si compra xG (vedi sopra il perché): si costruisce il bersaglio giusto.
Dato giocatore, ruolo, avversario, casa/fuori, forma e squadra intorno →
**distribuzione** del fantavoto, non un numero solo.

- **Avversario e casa/fuori delle partite passate** (verificato dal PC il 15/09/2026):
  lo storico ha solo la squadra di ogni giocatore; i calendari stanno nel feed di
  fixturedownload già usato per gli orari (`/feed/json/serie-a-<anno>`), che c'è
  **dal 2017-18 al 2025-26** (380 partite a stagione, con risultato). Il 2015-16 e
  il 2016-17 no (404): per quelle due stagioni niente avversario, restano buone per
  la storia del giocatore. Due trappole viste: il `RoundNumber` del feed non è
  sempre la giornata ufficiale (nel 2017-18 le partite rinviate stanno in una
  «giornata 39» o in giornate da 11-12 partite: abbinare squadra e giornata solo se
  l'abbinamento è unico, e scartare gli altri, che sono pochi), e una partita del
  2023-24 non ha risultato (Sassuolo–Frosinone, giornata 28). I nomi del feed vanno
  tradotti in quelli di fantacalcio.it: `AC Milan`→`Milan`, `Inter Milan` e
  `Internazionale`→`Inter`, `Hellas Verona`→`Verona`, `Chievoverona`→`Chievo`,
  `Spal`→`SPAL` (confronto fatto stagione per stagione dal 2017-18 al 2023-24; oggi
  `SQUADRE` in `aggiorna.py` ha solo `Internazionale`, perché serve alla stagione in
  corso).
- Addestramento **nelle GitHub Actions**, non sul telefono. Nel repository finisce
  solo il modello addestrato (`dati/modello.json`, qualche decina di coefficienti);
  l'app li applica offline, all'istante.
- Preferire un modello **lineare/ridge** a una foresta o simili: l'app deve poter
  dire *perché* («titolarità +0,8, avversario −0,3»), e una scatola nera non lo sa
  fare. Con un bersaglio così rumoroso la differenza di accuratezza è piccola, la
  differenza di spiegabilità è tutta.
- **Innesto già pronto**: `votoAtteso(p)` in `index.html` restituisce
  `{media, sd}`. Tutto il resto (`campioneVoti`, `modificatoreAtteso`,
  `bloccoDifensivo`) passa da lì e non sa da dove venga la stima. Sostituire il
  corpo di `votoAtteso` con il modello **non tocca nient'altro**: è il punto di
  innesto pensato apposta il 15/09.
- Con lo storico, `BALLO` smette di essere una dispersione unica per tutta la lega
  e diventa **per giocatore** (chi è regolare e chi è una lotteria). È il salto di
  qualità vero per B3.
- Onestà obbligatoria: niente numero secco con aria sicura. Il calcio è
  genuinamente casuale e anche l'xG vero di Opta, su una partita, ha barre
  d'errore larghe. Mostrare l'incertezza, non nasconderla.
- **Fatto il 15/09/2026** (scelte dell'utente: il modello sostituisce il calcolo di
  prima, quotazioni storiche di tutte le stagioni, scomposizione nella scheda):
  - dati: `storico.py` aggiunge a ogni stagione `quotazioni` ({Id: [iniziale, finale,
    ruolo]}, 630-684 a stagione) e `partite` (il calendario col risultato, dal
    2017-18); `aggiorna.py` salva la quotazione iniziale di oggi in
    `statistiche.json` → `iniziali`.
  - `scripts/modello.py`: un modello lineare (ridge, Python puro) per ruolo, per il
    fantavoto e per il voto, con le voci `VOCI`: storia del giocatore (media pesata
    sulle ultime ~33 presenze, peso `W/(W+K)`), quotazione iniziale (conta per chi ha
    poca storia), in casa, avversario, attacco e difesa della propria squadra —
    misurati **esattamente** come `forzaSa`/`perPartita` nell'app, così i pesi valgono
    dentro l'app. Solo informazioni note prima della partita (provato in
    `prove/modello.py`). La forma recente è stata misurata e lasciata fuori: non predice.
  - verifica automatica sulle ultime due stagioni contro un'imitazione del calcolo di
    prima, quotazione compresa. Il 15/09 la correlazione col fantavoto vero, modello
    contro prima: P .217/.203, D .189/.131, C .197/.183, A .165/.154, e l'errore è più
    basso in tutti i ruoli. Per il voto dei portieri no (.019/.095). Regola scritta nel
    file (`usa`): **un ruolo usa il modello solo se in verifica batte il calcolo di
    prima**, e si ricalcola a ogni addestramento.
  - incertezza: il ballo del giocatore mescolato con quello del ruolo, con `n0`
    presenze «di fiducia» ricavate da quanto il ballo si conserva tra le stagioni
    (fantavoto C .49, A .47, P .33, D .24; voto dei portieri .08).
  - `dati/modello.json` (~13 KB): pesi, verifica e per ognuno dei 250 giocatori delle
    rose [peso della storia, media fantavoto, media voto, ballo fantavoto, ballo voto,
    presenze, quotazione iniziale]. Si riaddestra a ogni giro automatico (passo
    «Aggiorna il modello del fantavoto», ~2 secondi); si riscrive solo se cambia e solo
    se plausibile, altrimenti resta quello di prima.
  - nell'app: `attesoModello(quale, p, g)` (base del giocatore più la partita),
    `punteggio` = fantavoto atteso + titolarità, `votoAtteso(p, g)` dal modello (va al
    modificatore), `punteggioVecchio` e `CALCOLO_VECCHIO` per il calcolo di prima. Nella
    scheda del giocatore «Fantavoto atteso, se gioca» con ± e la scomposizione (base,
    in casa, avversario, squadra). Il consiglio salvato da `notifiche.js` ha anche
    `undici_vecchio`, e «Quanto si avvicina Jarvis» mostra il calcolo di prima accanto.
  - misurato, da ricordare: i `PESI` di prima sopravvalutavano l'avversario (per gol a
    partita: D 0,8 → 0,16 nel modello, P 1,0 → 0,50, A 0,8 → 0,31, C 0,4 → 0,16), e il
    giocare in casa, che prima non contava, vale +0,14/+0,18.
  - chiuso il 15/09 sera: anche il mercato (`valoreStagione` → `baseStagione`, il
    fantavoto atteso senza la partita; nella tabella «Base Jarvis» con la fantamedia
    vera sotto) e «come sta X» in «Chiedi» («atteso se gioca 6,41 ± 1,2», Chiedi tolta il
    21/09) usano il modello. `fmStimata` resta solo nel calcolo di prima.

### B3 — Centrocampo e attacco: **probabilità di vittoria**, non punti attesi

L'utente ha chiesto se si può fare per C e A quello che si è fatto per la difesa.
**Lo stesso algoritmo no, e la ragione è matematica**: il modificatore esiste
perché una regola di lega fa passare una statistica *di gruppo* (media voto di
portiere + 3 difensori) attraverso una funzione *a scalini*. Questo rende la scelta
non separabile: i 4 difensori migliori presi uno per uno non sono il blocco
migliore. Per centrocampo e attacco **non c'è nessuna regola di gruppo**: ogni
fantavoto si somma per conto suo, e con una somma di termini indipendenti prendere
i migliori uno per uno **è già la scelta ottima**. Un «algoritmo a blocco» lì
sarebbe scenografia.

Quello che invece è vero e non sfruttato: **è sbagliato l'obiettivo**. Jarvis
massimizza i punti attesi, ma alla giornata non vinci facendo più punti in media —
vinci battendo *quel* preciso avversario. Le due cose divergono appena conta la
varianza:
- se sei dato avanti, ti serve il **pavimento**: gente regolare, ridurre la
  probabilità di crollare;
- se sei dato sotto, i punti attesi non servono a niente: ti serve il **soffitto**,
  perché le uniche strade che portano alla vittoria sono le code.

**Massimizzare la probabilità di vittoria non è separabile** (quanta varianza
conviene dipende dall'undici intero contro quell'avversario): qui un giro sulle
combinazioni ci sta, come per la difesa, ma con un altro obiettivo.

Come farlo, con quello che c'è già:
- Serve la distribuzione del **fantavoto**, non del voto. Scomporre:
  `fantavoto = voto + bonus`. Il voto è già modellato (`votoAtteso`); i bonus sono
  eventi discreti, e le frequenze stanno in `dati/statistiche.json`
  (`[partite, MV, FM, quotazione, gol, gol subiti, rigori parati, assist,
  ammonizioni, espulsioni]`). Con 3 giornate sono frequenze fragili: **è B1 che le
  rende solide**, quindi B3 va fatto dopo, o fatto prima segnalando l'incertezza.
- L'undici avversario c'è già: `sfidaDati(g)` costruisce il suo migliore e i due
  totali.
- Simulare i due totali con la macchina già scritta (`casuale` col seme fisso,
  `campioneVoti` da estendere al fantavoto) e contare le vittorie.

Il guadagno più immediato e onesto: in `renderSfida` la barra della sfida usa oggi
`Math.max(10, Math.min(90, 50 + diff*4))`, con il commento che ammette «la barra
esagera il vantaggio, per vederlo». **È un segnaposto dichiarato: lì va la
probabilità di vittoria vera.** E il consiglio per C e A diventa «massimizza la
probabilità di vincere», che a volte dirà di lasciare in panchina chi ha la
fantamedia più alta — e avrà ragione, sapendo spiegare perché.

**Fatto il 15/09/2026 sera** (scelte dell'utente: suggerimento, non cambio automatico
dell'undici; niente fattore campo; le fasce dei gol da leggere su Leghe):
- `probabilitaSfida(g)`: 2000 simulazioni (`SIMULAZIONI`, semi fissi: ripetibile) dei
  due undici di `sfidaDati`; per ogni giocatore il voto (`campioneVoti`, lo stesso del
  modificatore) più i bonus (`campioneFantavoti`: media e ampiezza che rendono giusti
  fantavoto atteso e ballo del modello); per ogni squadra il suo modificatore; i gol
  con `golDa` e `REGOLE_GOL`. Esito: vittoria, pareggio, sconfitta. Solo col modello.
- **`REGOLE_GOL` = primo gol a 66, poi uno ogni 5** (66, 71, 76, … 101 per l'8°):
  verificato dall'utente nelle impostazioni della lega su Leghe il 15/09/2026, con
  una schermata. La prima stima era «ogni 6»: sbagliata.
- si suppone che giochino tutti gli undici: la titolarità resta nel consiglio.
- in «La sfida» la barra a tre colori (vinci, pareggi, perdi) al posto di quella che
  esagerava il vantaggio (che resta solo senza modello), e «Vinci il 45% · pareggi il
  25% · perdi il 31%» (dati del 15/09, contro l'avversario della giornata 1, con le
  fasce vere; con «ogni 6» era 42/28/30).
- la simulazione suppone che giochino tutti: un giocatore «peggiore» nel consiglio può
  non esserlo nella simulazione, se lo è solo per la titolarità (il 15/09 Neres: 6,98
  contro 7,57 di Maldini nel consiglio, ma 6,69 contro 6,61 se gioca). Le prove
  controllano la media dei totali, non la vittoria, che può salire anche con un
  giocatore peggiore se balla di più.
- `suggerimentoSfida(g)`: un panchinaro di C o A al posto di un titolare dello stesso
  ruolo, solo se la vittoria sale di almeno 2 punti (`SOGLIA_SUGGERIMENTO`), il motivo
  è la varianza (da favorito il più regolare, da sfavorito quello che balla di più) e
  i due sono vicini nel punteggio del consiglio (entro 0,5, titolarità compresa: mai
  uno che rischia di non giocare). Confronti sugli stessi campioni. Il 15/09 nessuno.
- veloce: ~3 ms la probabilità, ~2 ms il suggerimento (misurato nell'anteprima).

### B4 — La voce dell'utente: **rimossa** (16/09/2026, scelta dell'utente)

Fatta la mattina del 16/09 (livelli 1 e 2) e tolta lo stesso giorno, dopo che l'utente
l'ha provata: «il riquadro del mio peso specifico sulla scelta non mi convince, voglio
toglierlo definitivamente ripulendo tutto». La ragione merita di restare scritta, perché
vale anche per idee future: chiedeva un giudizio **a mano, giocatore per giocatore, prima
di ogni giornata**. Scaricava cioè sull'utente il lavoro di insegnare a Jarvis una cosa
che Jarvis può osservare da sé.

**Fatto (sessione cloud, 16/09):** tolta tutta dall'app. Il riquadro nella scheda, il
blocco in «Il consiglio», il pollice dentro `punteggio`, la riga «tuo pollice» nel perché
dell'undici, le note nelle righe, il caricamento di `voce.json`, l'invio su ntfy
(`argomentoVoce`), il rientro in `aggiorna`, il gestore dei tocchi, gli stili, e
`voce.json` fuori da `PROTETTI`. Attenzione a una trappola incontrata facendolo:
`SENZA_POLLICE` è scritto tutto maiuscolo e sfugge a un `grep` di «pollice» senza `-i`.

**Finito sul PC, 16/09 sera:** tolti `scripts/voce.js`, `.github/workflows/voce.yml`,
`prove/voce.js`, `dati/voce.chiuso.json`, il passo in `prova.yml`, `voce.json` da
`PROTETTI` (in `lucchetto.js` e `privacy.py`) e da `.gitignore`, `mandaUno` in
`notifiche.js` (serviva solo alla risposta), l'argomento ntfy in `lucchetto.js` e la sua
prova, il finto ntfy in `prove/app.js`, le righe di questo file. In `aggiorna.py` e
`rose.py` non c'era niente: lì «voce» è solo il nome di una variabile. La nota dell'utente
arrivata su GitHub è in `archivio/voce/` (solo sul PC). **La derivazione della chiave del
lucchetto resta a 512 bit** anche se la seconda metà non serve più: cambiarla cambierebbe
la chiave dei file già chiusi. Sul telefono non c'è niente da togliere: l'argomento ntfy
veniva calcolato dalla password e non è mai stato registrato nell'app ntfy; in
`localStorage` può restare `jarvis-voce`, che l'app non legge più.

**Al suo posto, un'idea dell'utente, da valutare quando ci saranno i dati.** Invece di un
giudizio dichiarato prima, un giudizio **rivelato dopo**: quando Jarvis scarica la
giornata giocata, confronta l'undici che aveva proposto con quello davvero schierato, e
impara da dove l'utente diverge. Non costa niente a chi gioca. Due vincoli, da tenere
bene in vista prima di entusiasmarsi:

1. **Il dato non c'è ancora.** Jarvis non sa quale formazione è stata schierata: leggerla
   dal Chrome dell'utente è già nei lavori aperti e non è fatto. Senza, il confronto non
   ha ingressi.
2. **Le scelte non sono indipendenti dal consiglio.** L'utente sceglie *dopo* aver visto
   Jarvis. Se lo segue quasi sempre non c'è divergenza da cui imparare; quando diverge, lo
   fa spesso per ragioni che Jarvis non può vedere (una notizia, un'ultima ora). Il segnale
   utile non è «stavolta avevi torto», è «su questo tipo di situazione l'utente mi scavalca
   sistematicamente, e ha ragione» — e si vede su molte giornate, non su una.

Quindi stessa tempistica dell'autocalibrazione dei `PESI` (non prima di fine novembre), e
stessa avvertenza: prima di allora non direbbe nulla di sensato.

### B5 — Una vista sola per tutto il consiglio

Richiesta dell'utente: raccogliere queste viste (difesa, centrocampo/attacco, il
ragionamento dietro l'undici) in **una sovraimpressione a tutto schermo**, con lo
stesso stile ed effetti delle altre — sfondo sfocato dietro, come «Com'è andata»,
«Mercato» e «La stagione».

Non serve inventare nulla: `apriSovra(k, titolo, html, testo)` fa già esattamente
questo, e il quarto parametro accende il pulsante di condivisione nativo. Il
riquadro «La difesa» oggi sta nella schermata Giornata (`renderDifesa`, contenitore
`#difesa`): decidere con l'utente se **spostarlo** dentro la vista nuova o
**lasciarne un riassunto** nella Giornata con il resto nella sovraimpressione — la
seconda probabilmente è meglio, il modificatore atteso è informazione da colpo
d'occhio.

**Fatto il 15/09/2026 sera** (scelta dell'utente: riassunto più vista). Nella
Giornata, al posto del riquadro, una riga-invito in `#difesa` (`renderDifesa`):
«Il consiglio · La difesa: +2,0 atteso · Fascia più probabile +2 (32%)»; senza
voti misurati, «Il perché dell'undici»; senza né difesa né probabilità, niente.
Toccandola, `apriConsiglio()` apre «Il consiglio» (giornata e modulo) con tre blocchi:
- **La difesa**: il riquadro di prima, uguale, da `bloccoDifesa(g)` (`{m, alta, html}`).
- **La sfida**: barra a tre colori, «Vinci il X% · pareggi il Y% · perdi il Z%» e il
  suggerimento se c'è, da `probabilitaHtml(g)` — la stessa funzione che usa
  `renderSfida`, così i due punti non possono dire cose diverse. Senza modello il
  blocco non c'è.
- **Il perché dell'undici** (`righePerche(g)`): per ogni titolare, reparto per
  reparto, il punteggio del consiglio scomposto — base, in casa, avversario, squadra
  e la titolarità col suo contributo (`−0,4 + 1,6·perc`, lo stesso di `punteggio`);
  senza modello il motivo in breve (`breve`). Toccando un nome sale la scheda.

Con il pulsante di condivisione: undici, modificatore atteso e probabilità in testo.
I contributi che arrotondano a zero si scrivono «0,0» senza segno (anche nella
scheda del giocatore): «−0,0» sembrava un malus.

## Stato dei lavori (aggiornato al 21/09/2026)

**Per chi riprende, sul PC o da una sessione cloud (Cowork)**: leggere prima questa
sezione, poi «Il lucchetto» e «Lavoro da remoto». La storia di git è ripartita il 16/09
da un commit solo: **una sessione cloud deve clonare da capo `origin/main`**, un clone o
un branch di prima non combacia più. Senza la password il cloud non vede i dati della
lega e le prove che li leggono non girano (quasi tutta `prove/app.js`): o l'utente mette
`JARVIS_CHIAVE` nelle variabili d'ambiente della sessione cloud (dalle impostazioni, mai
in chat), o il cloud lavora su codice, grafica e documenti e le prove le fa il PC prima
del push. `remoto/patch/` resta la cassetta della posta.

### Fatto (pubblicato e verificato)
- **B1** lo storico dei voti dal 2015-16 (`dati/storico/`, 114.111 righe).
- **B2** il fantavoto atteso: `scripts/modello.py` → `dati/modello.json`, riaddestrato a
  ogni giro; lo usano consiglio, voto del modificatore e mercato.
- **B3** la probabilità di vittoria nella sfida (fasce dei gol della lega: 1° a 66, poi
  uno ogni 5, verificate dall'utente) e il suggerimento per varianza.
- **B5** «Il consiglio» a tutto schermo (difesa, sfida, perché dell'undici); nella
  Giornata il riassunto.
- **B4, livelli 1 e 2** (la tua voce): fatti e **tolti** il 16/09 su scelta dell'utente,
  dall'app (patch 0015, cloud) e da tutto il resto (PC). Vedi la sezione B4.
- **Il lucchetto**, attivo: dati della lega cifrati, nomi delle altre squadre fuori dai
  file pubblici (controllato da `prove/privacy.py`, dal 16/09 sera anche dentro i file
  Excel), storia azzerata (copia sul PC).
- **Avvio più svelto**: il mercato fuori dal primo disegno (patch 0016) e, il 17/09, i file
  di dati letti tutti insieme (da 1,08 a 0,32 s con la rete del telefono).
- **Grafica del 17/09**: panchina per reparto con maglie e fantavoto atteso, indisponibili
  con dettagli da aprire, partite per giorno, Liquid Glass ovunque (vedi «Grafica»).
- **21/09**: cinque moduli (3-5-2 e 3-4-3, senza modificatore) con le tessere, il totale
  atteso e «consigliato»; «Chiedi» tolta, al suo posto la scheda Stagione (vedi «Campo,
  maglie e schede» e «La scheda Stagione»).
- Verificato il 16/09: le prove su GitHub aprono il lucchetto col Secret; l'utente è
  entrato dall'iPhone con la password; **il primo giro di `aggiorna.yml` col lucchetto
  (12:45) ha aperto e richiuso**, e nel commit non c'era nessun file della lega in chiaro.
  Le patch 0015-0017 provate sul PC coi dati veri, compresa la parte che il cloud non
  poteva coprire (mercato, import della classifica).

### Aperti, in ordine
(elenco del 17/09; punti 1, 2 e 3 chiusi — vedi le note datate più sotto, 22/09/2026)
1. ~~**La formazione schierata** dal Chrome dell'utente, per «La stagione»~~ — trovata e
   scaricabile dal 22/09/2026 sera (`scripts/importa_formazioni.py`, note più sotto);
   manca solo chi la userà davvero (B4, il giudizio «rivelato», ancora un'idea).
2. **Snellire le pagine** che ripetono quello che ora sta nella scheda Stagione (per
   esempio la classifica nella Lega, o i totali in «Com'è andata»): da decidere con
   l'utente, con un mockup.
3. **Il parere dell'utente** su com'è andata, andamento e calendario dei tuoi (funzioni
   del 15/09; il mercato è già stato rivisto), su «Il consiglio», sull'avvio e sulla
   panchina nuova, e sulla scheda col fantavoto atteso.
4. **La grafica**: panchina, indisponibili, «Quando giocano i tuoi» e Liquid Glass ovunque
   rifatti il 17/09 (vedi «Grafica»); altre migliorie si concordano, con un mockup prima
   di scrivere il codice (l'utente vuole vederlo e decidere in corso d'opera).

### Da vedere nel tempo
- **B4, livello 4: l'autocalibrazione dei `PESI`**, non prima di mezza stagione (fine
  novembre 2026). Materiale già raccolto da solo: «Quanto si avvicina Jarvis» in «La
  stagione» e i consigli salvati, anche col calcolo di prima. Assorbe il vecchio lavoro
  «verificare i pesi del consiglio».
- **Il modello (B2)** si riaddestra da solo: ogni tanto guardare la verifica in
  `dati/modello.json` (`usa` per ruolo: un ruolo usa il modello solo se batte il calcolo
  di prima).
- **Fine stagione 2026-27**: aggiungere la stagione allo storico (`STAGIONI` in
  `scripts/storico.py`).
- **Rose**: dopo scambi e mercato (soste, gennaio) la routine «rose aggiornate» dal PC,
  poi `chiudi`.
- **Cambiare la password del lucchetto**: oggi non c'è un comando (`inizia` rifiuta se il
  lucchetto c'è già). Se servirà: un `cambia` in `lucchetto.js` che apre con la vecchia e
  richiude tutto con la nuova, poi la nuova nei tre posti.
- **Il giudizio «rivelato»** (l'idea dell'utente al posto della voce, vedi B4): imparare
  da dove l'undici schierato si discosta da quello proposto. Non prima di avere la
  formazione schierata e un po' di giornate: stessa tempistica dell'autocalibrazione.

## Come si prova

Le prove sono in `prove/` e vanno lanciate prima di ogni consegna (dal
15/09/2026 girano anche da sole, a ogni push e pull request:
`.github/workflows/prova.yml`):

```
node scripts/lucchetto.js apri     # col lucchetto: prima le copie in chiaro
node prove/lucchetto.js
node prove/app.js
python prove/orari.py
python prove/script.py
python prove/rose.py
python prove/lega.py
node prove/notifiche.js
python prove/privacy.py
python prove/modello.py
```

**Il totale delle verifiche cambia col posto, ed è giusto così** (accertato il
15/09/2026). Alcune prove girano solo se ci sono i file veri esportati da Leghe,
che stanno in `archivio/` e sono fuori da Git. Quindi:

- **sul PC dell'utente** (che ha `archivio/`): `prove/app.js` 311/311 e
  `prove/lega.py` 34/34 (dal 21/09: «Chiedi» tolta ha portato via le sue verifiche,
  i moduli e la scheda Stagione ne hanno aggiunte)
- **su un clone pulito o nella CI** (senza `archivio/`): 310/310 e 31/31, perché
  saltano «il file vero di Leghe si legge uguale (solo sul PC)» e le tre di
  `lega.py` sulla stessa cosa
- `prove/privacy.py` 5/5 finché il lucchetto non è attivo, 8/8 dopo (le tre sul
  lucchetto); `prove/lucchetto.js` 22/22

Un numero più basso lì **non è un guasto**: è una prova saltata perché manca il
file, non una fallita. Le fallite si contano a parte e si vedono come `NO`.

`prove/app.js` segue il metodo usato finora, da mantenere: estrae il blocco
`<script>` da `index.html`, lo esegue in Node con un finto DOM e una `fetch`
che legge i file da disco, e verifica i risultati reali (undici generato,
risposte alle domande, conteggi, scadenze). Ogni nuova funzione aggiunge qui
le sue verifiche. `prove/orari.py` e `prove/script.py` provano lo script con
fonti finte che imitano le pagine vere. Ha già intercettato
un errore sugli identificativi e una funzione cancellata per sbaglio.
Per le date usare un orologio finto e `TZ=Europe/Rome`: la scadenza dipende
dall'ora legale.

Lo script si prova in locale con Python 3.14, la stessa versione del workflow.
Sul PC `python3` è solo l'alias del Microsoft Store e non parte: si usa `python`.
Sul PC dell'utente Norton Antivirus intercetta le connessioni HTTPS con un suo
certificato, che Python non riconosce: si lancia con il pacchetto `truststore`,
senza toccare lo script.

```
python -c "import truststore, runpy; truststore.inject_into_ssl(); runpy.run_path('scripts/aggiorna.py', run_name='__main__')"
```

---

## Note aggiunte dopo il 21/09/2026

- **22/09/2026**: freccia dei posti guadagnati o persi in classifica (proposta
  dell'utente del 21/09). `movimentoLega()` ricostruisce la posizione «di prima» con lo
  stesso calcolo di `posizioniLega` (punti poi fantapunti) fino alla penultima giornata, e
  la confronta con la posizione vera di oggi (`D.lega.classifica`). Con una sola giornata
  non c'è un «prima»: niente freccia, invece di inventarlo. L'utente ha chiuso senza altro
  lavoro i punti «snellire le pagine» (visto l'app, va bene così) e «il parere
  dell'utente» (risultato ottimo); la grafica resta aperta solo se lui chiede qualcosa di
  preciso. Resta aperta solo la formazione schierata da Leghe (pagine «Formazioni» 404 dal
  21/09), da cui dipende il giudizio «rivelato».
- **22/09/2026 sera**: trovata la formazione schierata, dal Chrome dell'utente. Il link
  «Formazioni» del menu in alto resta 404 (confermato cliccandolo direttamente dal sito,
  non solo indovinando indirizzi), ma il dato c'è altrove: Dashboard → Menu → «Ultimi
  risultati» → clic sulla giornata, pagina `.../view/competition/748699/round/<giornata>`
  (748699 è l'id di questa lega su Leghe). Mostra il modulo e i titolari con ruolo, voto e
  fantavoto per entrambe le squadre della partita, giornata per giornata; sotto c'è
  «Panchina», da aprire per i cambi. Manca ancora lo script che scarica e salva questo
  dato: rimandato su richiesta dell'utente, si riparte da qui quando serve.
- **22/09/2026, tardi**: costruito `scripts/importa_formazioni.py`. Con `get_page_text`
  (non `javascript_tool`: leggere `outerHTML`/`textContent` dentro `ui-match-player` dà
  sempre `[BLOCKED: Cookie/query string data]`, anche togliendo ogni URL dal risultato —
  non capito perché, presa la via che funziona) il testo dell'`<article>` è già ben
  fatto: nome, proprietario e modulo di una squadra, poi punteggio e «-», poi nome,
  proprietario e modulo dell'altra; poi tutti i titolari della prima squadra (nome, voto,
  fantavoto — anche «s.v.»), poi tutti quelli della seconda; «Panchina»; poi la panchina
  di entrambe, un nome senza voto per chi non è entrato. Le due squadre non sono sempre
  nello stesso ordine (l'ho verificata: `round/1` mostrava prima l'avversario), quindi
  l'intestazione si riconosce dal modulo (o «Non schierata»), non dalla posizione. Niente
  ruolo nel testo: si ricava da `base.json` (nome nella tua rosa, come le rose). Niente
  voto/fantavoto salvato: c'è già in `dati/voti.json` per Id e giornata, ripeterlo qui
  sarebbe dato duplicato. Solo la tua squadra: l'idea è il giudizio «rivelato» su di te,
  non scoutare gli altri, e `dati/formazioni.json` con gli avversari sarebbe stato un
  altro file da proteggere col lucchetto per niente. Provato sul testo vero di `round/1`:
  gli Id tornano esatti (controllati a mano contro la rosa). `round/2` (non ancora
  giocata dalla lega vera) mostra «Non schierata» per entrambe e «Formazione non
  inserita»: lo script si ferma con un messaggio, non scrive niente (coerente con la
  regola 4). Il file è entrato nel lucchetto (`PROTETTI` in `lucchetto.js`,
  `prove/privacy.py`, `.gitignore`): dopo `chiudi`, la prova di privacy è tornata a 8/8
  solo una volta che `dati/formazioni.chiuso.json` è tracciato da Git (prima, appena
  scritto e non ancora aggiunto, dà 7/8 — non un guasto, il controllo guarda `git
  ls-files`). Non ancora agganciato a niente: va richiamato a mano, giornata per
  giornata, finché non nasce il giudizio «rivelato» che lo userà davvero.
- **23/09/2026**: proposto di far partire «dati di lega» e la formazione schierata da
  soli, appena il PC è acceso — scartato: la regola 9 (non negoziabile) vieta di
  salvare un token o un cookie per accedere a Leghe senza conferma, e non c'è modo di
  "aprire Chrome da solo" senza aggirarla. Deciso invece: a ogni inizio sessione sul PC,
  Claude controlla se una giornata sembra pronta (`orari.json` finita da ≥ 2 ore, non
  ancora in `lega.json` o `formazioni.json`) e lo **propone** — resta l'utente a
  confermare. Tolto anche «Importa da Leghe» sul telefono (bottone, `leggiXlsx`,
  `classificaDaRighe`, `importaClassifica`, localStorage `jarvis-lega`): con «dati di
  lega» dal PC ormai consolidato, l'utente ha detto di non usarlo più — tolto codice,
  CSS e i 10 test di `prove/app.js` che lo coprivano (`xlsxProva` compresa), non solo
  nascosto.
- **23/09/2026, il giudizio «rivelato» (B4)**: due giri di mockup. Il primo, tre proposte
  staccate (A in «Com'è andata», B un bilancio nella Stagione, C «Jarvis impara da te»);
  guardando l'app vera si è visto che «Tu, Jarvis e il massimo» faceva già metà di B, quindi
  nel secondo giro (le due schermate vere, parti nuove tratteggiate) B è diventato
  un'aggiunta a quel blocco invece di un doppione. L'utente ha scelto A+B+C, con C impostato
  subito ma muto fino a 6 giornate («con poche giornate sarebbe rumore»). Scelte:
  - **Stesso modulo e stessi conti dell'app**: il consiglio si confronta nel modulo di
    «Com'è andata» (`modulo`, all'apertura 4-3-3), coi fantavoti e la regola della panchina
    di `puntiUndici`, senza modificatore. Il primo mockup diceva Jarvis 71 (col +1 del
    modificatore del 4-3-3), l'app diceva 70: vale l'app, così i numeri coincidono ovunque.
    Se il punteggio vero è diverso dai fantavoti lo dice una nota sotto (con la difesa a 4
    «il modificatore di difesa», con la difesa a 3 senza dare colpe).
  - **Per reparto, non a coppie**: con moduli diversi le coppie mischiavano i ruoli
    (Perrone contro Maldini); due colonne, tu | Jarvis, e i totali.
  - **I totali tornano sempre**: `contributi` dà i punti titolare per titolare (chi è senza
    voto vale il panchinaro che entra); se un titolare in comune prende un cambio diverso
    per te e per Jarvis (panchine in ordine diverso), la differenza è una riga a parte.
    `puntiUndici` ora si appoggia a `contributi` (stessi risultati, 306 prove invariate).
  - **Il bilancio della stagione** usa il punteggio vero contro il consiglio, gli stessi
    numeri della pillola «seguendo Jarvis»: c'è anche senza le formazioni; senza, manca solo
    «tutte le tue scelte».
  - **C descrive soltanto**: reparti (in quante giornate hai cambiato i giocatori di Jarvis,
    i tuoi contro i suoi), moduli usati, chi tieni in almeno metà delle giornate. Non tocca
    il consiglio: se farlo, con l'autocalibrazione.
  Visto nell'anteprima coi dati veri della giornata 1: tu 22,5 contro 26,5 di Jarvis sugli
  scambi (i 4 punti di «Com'è andata»), «Il migliore che non hai schierato: Maldini, 10,0».


## 23/09/2026 — dettagli tolti da CLAUDE.md nell'alleggerimento

- **Lucchetto, dettagli**: AES-GCM 256, IV casuale, nome del file come dato associato; chiave da
  PBKDF2-SHA256, 600.000 iterazioni, sale e «prova» in `dati/lucchetto.json` (pubblico). Stesso
  formato in `scripts/lucchetto.js` e in `index.html` (Web Crypto). La derivazione resta a 512 bit:
  cambiarla cambierebbe la chiave dei file già chiusi. Storia di git azzerata il 16 e il 17/09
  (dati in chiaro); copie in `archivio/storia-fino-al-2026-09-1{6,7}.bundle`; un clone di prima non
  combacia più. Manca un comando per cambiare password (`inizia` rifiuta se il lucchetto c'è): se
  servirà, un `cambia` che apre con la vecchia e richiude con la nuova.
- **Service worker**: cache `jarvis-3`; se cambia la lista dei file fissi, `jarvis-4`.
- **Fine riga (CRLF)**: la cartella era su OneDrive, da cui i falsi «tutto modificato»; ora Jarvis sta in `Progetti\` (fuori da OneDrive), ma il controllo resta valido se capita.

## 13/10/2026 — Passo 2 del cervello calcistico (valore atteso con sostituto): provato e scartato
- **Prova** (`prove/backtest.js`): per ogni rosa delle due leghe (10 + 10 squadre) e per le giornate con probabili d'epoca (Serie A 5 e 6; BF 5 e 6, QI 6, QI 5 come extra) si sceglie l'undici consigliato nei 7 moduli e si conta il punteggio vero con le regole delle leghe (5 cambi, pari ruolo, ordine panchina, 0 se non entra nessuno, modificatore difesa). 60 squadre-giornata (30 con probabili d'epoca, 30 «senza», cioè come oggi per la 7), differenze a coppie, versione `f9d28e9` (passo 1) contro l'esperimento.
- **Misura di P(voto) dalle probabili** (SA 5-6, 285 giocatori in rosa): titolari ≥90% → 97-98% con voto, 75-89% → 88-94%, 50-74% → 75-88%; in panchina 50%+ → 80-93%, 25-49% → 52%, <25% → 0; fuori dalle probabili 3-6%. Portiere in panchina: mai in campo (0 su 25). Per chi è titolare nelle probabili q = P(entra | non titolare) ≈ 0,5 in ogni fascia (la percentuale delle probabili sottostima il voto). Per il portiere in panchina q = 0.
- **Esito**: il passo 2 NON migliora. Modulo consigliato: −1,43 ± 0,51 con la formula dei commit di prima; −0,83 ± 0,50 con P(voto) misurata a ritroso sulle sole giornate precedenti (fuori campione); +0,17 ± 0,41 con q calibrata sulle giornate stesse (tetto massimo, cioè pari). Lo stesso a modulo fisso: tra −0,4 e +0,0. Con le probabili d'epoca (P accurata) il nuovo calcolo alla pari o poco meglio; senza probabili (P stimata dalle ultime probabili) peggio. Con 60 squadre-giornata tutto il resto è rumore: non si cercano varianti della formula. Gli «n=420» del confronto sono i 7 moduli delle stesse 60 squadre-giornata, non indipendenti.
- **Sintomo «G7 sul 5-4-1»**: era un difetto, non un effetto: `sostituto()` usava il modulo scelto (4-3-3) e non quello valutato, e col 5-4-1 il sostituto di D e C era un titolare (contato due volte). Corretto passando `mod`, sui dati veri di oggi i sette moduli sono tutti entro 1 punto (fra 70,9 e 71,5): nessuna spinta verso il 5-4-1. Sparisce comunque col ritorno al passo 1.
- **Decisione**: ripristinato il calcolo del passo 1 (`index.html` e `prove/app.js` di `f9d28e9`; 341/341). L'esperimento resta nella storia di git (commit «Esperimento passo 2…» e i due precedenti). Per rifarlo con più giornate: stesso test al passo 6 (ricalibrazione, fine novembre), con il tetto della calibrazione in-sample come riferimento (`INS=1`).
- **Limite**: `modello.json` e `squadre.json` contengono già le giornate provate: i numeri assoluti sono ottimisti, il confronto tra versioni regge. Probabili d'epoca = ultima versione prima delle partite.
- **Idea dell'utente (13/10)**: lo storico del singolo giocatore conta (la Serie A sta cambiando: più gol, meno 0-0), serve conoscenza calcistica ampia (avversario, tattiche, moduli). Nel modello c'è già la storia pluriennale (`DECAD`); il buco misurato è che la stagione in corso pesa poco. È il passo 3 (media delle ultime 5, peso della stagione in corso) e il 4 (quote, che incorporano il cambio di ritmo del campionato): si misurano col `prove/backtest.js`.

## 13/10/2026 — Passo 3 del cervello calcistico (forma della stagione in corso): misurato e scartato
- **Prova**: copia di `scripts/modello.py` fuori dal progetto con due voci in più nel ridge, come scarto dalla storia pesata (`DECAD`): «ultime 5» = lam × (media delle ultime 5 presenze − media storica), da 3 presenze; «stagione» = lam × (media della stagione in corso − media storica) × ns/(ns+5). Tutto noto prima della partita. Verifica come `--verifica`: addestra fino al 2023-24, esame su 2024-25 e 2025-26.
- **Esito, stagioni intere** (fantavoto, corr / rmse; base → u5 → stagione → entrambe): P 0,217/1,500 sempre uguale; D 0,189 → 0,189 → 0,186 → 0,186; C 0,197 → 0,198 → 0,199 → 0,199 (rmse 1,358 → 1,357); A 0,165 → 0,158 → 0,162 → 0,159. Voto: C +0,006/0,008, A −0,008/−0,010, D +0,002. `DECAD` 0,99 / 0,97 / 0,95 / 0,92 / 0,88 / 0,80: fantavoto piatto (A 0,162-0,165, C 0,192-0,197, D 0,184-0,189); 0,97 resta tra i migliori.
- **Esito, solo prime 8 presenze della stagione** (il caso della G7, dove la storia vecchia pesa di più): uguale. Fantavoto A 0,145 (base) → 0,138 / 0,135 / 0,133; C 0,203 → 0,204; D 0,185 → 0,183. `DECAD` 0,80: C 0,207, A 0,145, D 0,180. Nessun guadagno su più ruoli.
- **Coefficienti** (tutto lo storico, fantavoto): «stagione» 0,18-0,34 per D/C/A, «ultime 5» ~0. Nell'addestramento la stagione in corso qualcosa dice, fuori campione no: il peso che le dà già `DECAD` (≈ 33 presenze) basta. Con correlazione ~0,2 il fantavoto di una giornata è soprattutto rumore: 6 partite di media 5,75 (Pellegrino) hanno un errore di ±0,8, quindi il modello fa bene a tirarle verso la storia.
- **Livello del campionato** (gol a partita, quota di 0-0): 2017-18 2,68/7,4%; 2019-20 3,04/5,5%; 2020-21 3,06; 2022-23 2,56; 2023-24 2,61; 2024-25 2,56/7,6%; **2025-26 2,43/9,5%** (meno gol e più 0-0 di tutta la serie). 2026-27 finora 2,84 su 58 partite (errore ±0,2: compatibile col caso). Media fantavoto per stagione stabile, 6,10-6,17. Errore medio del modello nelle stagioni di prova: portieri +0,10, altri ruoli entro ±0,04. Uno spostamento uguale per tutti non cambia quali undici schierare.
- **Decisione**: niente nel modello. Backtest non fatto (differenze alla terza cifra invisibili su 60 squadre-giornata). L'idea dell'utente («conoscenza calcistica ampia»: avversario, crisi, tattica) passa al passo 4, le quote, che riassumono quello che i voti passati non vedono.

## 13/10/2026 — Passo 4 del cervello calcistico (le quote): R0 e misura, migliora
- **R0 di football-data.co.uk** (letto il 13/10): file Serie A per stagione con risultati, statistiche e quote (1X2, più/meno 2,5, handicap asiatico) e `fixtures.csv` delle prossime partite. Nessuna licenza scritta: «My data is free»; l'avviso legale parla solo di scommesse. `robots.txt`: aperto a tutti gli agenti generici, blocca i crawler AI (GPTBot, ClaudeBot, Claude-Web, Anthropic-AI…, commento «Block major AI training models»). L'utente ha deciso di procedere: uso personale, modello lineare, script con user agent normale, non addestramento di un'AI. Conseguenza: **i CSV grezzi non entrano mai nel repository pubblico** (redistribuzione senza permesso); in `dati/` solo numeri ricavati. Quote raccolte il venerdì entro le 17 UK per il weekend, il martedì entro le 13 per i turni infrasettimanali.
- **Download** (confermato dall'utente): `mmz4281/<stagione>/I1.csv`, 2017-18…2026-27, 10 file CSV di testo, 29-196 KB, pesi uguali a quelli dichiarati dal server. Copie in `archivio/football-data/` (fuori da Git) con `patch.py` e `patch2.py`, che costruiscono la copia sperimentale di `modello.py` (in `patch2.py` il percorso dei CSV punta alla scratchpad della sessione: da cambiare).
- **Unione con `dati/storico/`**: chiave (stagione, casa, trasferta), unica correzione di nome Spal → SPAL; 0 partite non abbinate, gol uguali in 3418 su 3420 (Roma-Torino 2020-21 3-1 contro 3-2 nello storico, Venezia-Monza 2024-25 1-0 contro 0-0), quote mancanti in 2 partite. Colonne: quote medie pre-chiusura `AvgH/D/A`, `Avg>2.5`/`Avg<2.5` dal 2019-20, `BbAv*` nel 2017-19; **mai le colonne di chiusura** (`…C…`), che l'app non avrebbe.
- **Gol attesi**: margine tolto normalizzando; totale T dal più/meno 2,5 (somma di due Poisson = Poisson(T)), divisione tra casa e trasferta dall'1X2 (P(1) − P(2)), entrambe per bisezione. Controlli: Roma-Torino 2,42-1,05; partita alla pari 1,34-1,34; media 2025-26 2,53 attesi contro 2,43 veri.
- **Voci**: «attacco quote» = gol attesi propri − media del campionato (stagione prima, nel campo giusto), «difesa quote» = media − gol attesi dell'avversario. Variante «sost» (al posto di avversario/attacco/difesa) e «agg» (in aggiunta).
- **Esito** (`--verifica`, esame su 2024-25 e 2025-26; corr base → sost → agg): fantavoto P 0,217 → 0,266 → 0,267, D 0,189 → 0,210 → 0,213, C 0,197 → 0,213 → 0,214, A 0,165 → 0,190 → 0,194 (rmse in calo in tutti i ruoli, A 1,986 → 1,975); voto D 0,193 → 0,231, C 0,199 → 0,223, A 0,139 → 0,175, P 0,019 → 0,033. Prime 8 presenze della stagione: fantavoto P 0,227 → 0,268, D 0,185 → 0,207, C 0,203 → 0,221, A 0,145 → 0,171. È il guadagno più grande mai misurato sul modello (il passo 3 si muoveva alla terza cifra). «sost» e «agg» quasi uguali.
- **Decisione**: si integra (piano in STATO.md, passo 4), poi il backtest delle formazioni G5-G6 con le quote d'epoca. Il limite di `modello.json` (contiene già le giornate provate) resta.

## 13/10/2026 (sera) — Passo 4, integrazione delle quote: cosa si è fatto e come è andata la prova
- **Contratti.** `dati/quote.json` = `{aggiornato, giornate: {sa: [[casa, trasf, gol attesi casa, gol attesi trasf, fonte]]}}`, solo numeri ricavati; la giornata si trova dalla coppia (casa, trasferta) in `orari.json` (unica in una stagione: niente date, per fusi orari e rinvii). `dati/quote-storico.json.gz` = per stagione `[casa, trasf, λ casa, λ trasf]` 2017-26: serve a `modello.py` su GitHub Actions (dove `archivio/` non c'è); fuori da `dati/storico/` perché `stagioni_storico()` legge tutti i `*.json.gz` di quella cartella (il primo tentativo ha rotto proprio lì).
- **Due serie in `modello.json`**: `fantavoto`/`voto` come prima; `fantavoto_quote`/`voto_quote` con le stesse 8 voci (avversario = 0, «attacco/difesa squadra» = gol attesi dalle quote rispetto alla media del campionato scorso nel campo giusto, come in `patch2.py` variante «sost»). Addestrata solo sulle partite che hanno le quote (97% circa); `usa` per ruolo = in verifica, sulle stesse partite, batte la serie senza quote. L'app sceglie per partita; senza quote per quella partita, serie di sempre (nessun ripiego mai provato).
- **Verifica storica** (2024-25 e 2025-26, `modello.py --verifica`): identica a quella di STORIA passo 4 (P 0,217 → 0,267, D 0,189 → 0,210, C 0,197 → 0,213, A 0,165 → 0,190; voto D 0,193 → 0,231, A 0,139 → 0,175); `usa` vero per tutti i ruoli.
- **Fuori campione sulla stagione in corso** (G1-G6 2026-27, 1234 presenze con voto, modello addestrato fino al 2025-26, quote vere d'epoca; script a perdere): fantavoto corr senza → con P 0,314 → 0,317 (n 112), D 0,164 → 0,169 (414), C 0,106 → 0,129 (419), A 0,181 → 0,177 (289); voto P −0,051 → 0,043, D 0,212 → 0,217, C 0,103 → 0,145, A 0,195 → 0,197. Segno quasi sempre positivo ma guadagno molto più piccolo di quello storico (0,02-0,05): con 112-419 righe per ruolo l'errore standard di una correlazione è ~0,05, quindi non si distingue né dal guadagno storico né da zero.
- **Backtest delle formazioni G5-G6** (`prove/backtest.js`, `index.html` di prima contro nuovo, `--confronta`): Modulo consigliato −0,28 ± 0,48 fantapunti a squadra-giornata (60 squadre-giornata; G5-G6 con probabili d'epoca −0,38 ± 0,68, senza −0,18 ± 0,69), tutti i moduli −0,40 ± 0,13 (errore standard sottostimato: le formazioni sono correlate). Come per i passi 2 e 3: con 60 campioni l'esito si perde nel rumore, ma di guadagno visibile non c'è. **Il backtest non può giudicare il passo 4 così com'è costruito (corretto in serata dopo la revisione):** `squadre.json` contiene già le giornate provate. Per il passo 2 era innocuo (le due versioni lo leggevano allo stesso modo); qui no: il calcolo di prima (`contestoModello`) prende forza d'attacco e difesa da `D.sq`, quindi i gol veri di G5-G6 entrano un po' nella previsione di G5-G6 stessa, mentre `contestoQuote` usa solo quote pre-partita e `campionato_precedente`, senza fuga. La fuga vale qualche decimo di fantavoto per gli attaccanti di squadre che segnano molto: lo stesso ordine del −0,28. Quindi quel numero non dice nulla né pro né contro le quote.
- **Lettura valida (fuori campione)**: il controllo `oos.py` sul fantavoto di G1-G6 2026-27 (1234 righe, `ora` costruito progressivamente, quote vere pre-partita, nessuna fuga) mostra la serie con quote pari o meglio della serie senza in 6 celle su 8 (P +0,003, D +0,005, C +0,023, A −0,004 in correlazione): guadagno piccolo, nessuna certezza. Sullo storico (migliaia di righe) il guadagno è reale. Da rifare al passo 6 (ricalibrazione di fine novembre, più giornate). **Se la serie con quote guidi il consiglio non è deciso: lo decide l'utente** (oggi il codice la usa per le partite che hanno quote).

## 17/10/2026 — «Ragiona con Claude» (non è la vecchia «Chiedi»)

Un bottone in Giornata che passa il fascicolo di Jarvis a una chat Claude Code (skill `dubbio`). **Non riapre «Chiedi»** (scheda tolta il 21/09, decisione chiusa in CLAUDE.md: era una pagina di domande dentro l'app, l'utente non la usava): qui l'app non risponde, apre la chat. Scartati su richiesta dell'utente: campo del dubbio, incolla della scelta, parser SCELTA. L'app non può chiamare Claude (statica, nessuna chiave: regola 2).

## STATO.md com'era fino al 25/12/2026 (spostato qui intero quando STATO.md è tornato a una pagina)

**AGGIORNAMENTO 22/12:** dati di lega Serie A G16 importati a testo (classifiche + pagine `round/<N>?i=0..4`, aggiunte al calendario archiviato), formazioni comprese: BF G12 vinta 3-1 in casa (78 contro 69), ottava a 14 punti; QI G11 vinta 4-1 in casa (81 contro 66), BOCA terza a 19 punti. Rose no. Difetto trovato: `importa_formazioni.py` (`RE_VALORE`) non accettava un fantavoto negativo e si fermava; corretto lo stesso giorno con la sua prova. Prove: app 388/388, lega 47/47, formazioni 13/13, privacy 8/8, le altre verdi.

**AGGIORNAMENTO 18/12:** dati di lega Serie A G15 importati a testo (classifiche + pagine `round/<N>?i=0..4`, aggiunte al calendario archiviato dell'11/12), formazioni comprese: BF G11 pari 0-0 fuori (64,5 contro 56), ancora ultima a 11 punti; QI G10 vinta 5-0 fuori (85 contro 65), BOCA terza. Rose no. Lezione: dopo `importa_lega.py` serve `lucchetto.js chiudi` prima di `schiera.py`, che altrimenti si ferma. Prove: app 388/388, lega 47/47, formazioni 12/12, privacy 8/8, le altre verdi. Pushato col sì dell'utente («aggiornamento dell'app perché oggi devo schierare»).

**AGGIORNAMENTO 11/12:** dati di lega Serie A G14 importati a testo (classifica + partite dalle pagine `round/<N>?i=0..4`, aggiunte al calendario archiviato), formazioni comprese: BF G10 vinta 2-0 in casa (74 contro 65,5), ancora ultima a 10 punti; QI G9 pari 1-1 (68,5 contro 70,5), BOCA quarta. Rose no. Il Chrome dell'utente si è ricollegato solo dopo vari tentativi (estensione scollegata dall'account). Prove: app 388/388, lega 47/47, formazioni 12/12, privacy 8/8, le altre verdi. Pushato col sì dell'utente («aggiornami l'applicazione»).

**AGGIORNAMENTO 01/12:** mail «Run failed» ogni ora (dal 29/11) fermate: «Prova Jarvis» girava anche sui commit vuoti della sveglia (`claude/sveglia`) e falliva; ora `prova.yml` ignora quel ramo (`branches-ignore`). Causa del rosso: la prova 10bis cercava nella rosa vera un giocatore a 3 partite e con le statistiche del giorno non c'era più; ora usa statistiche finte (`st10`). Dati di lega G13 importati a testo (calendario scorso a passi), formazioni comprese: BF G9 persa 1-3 fuori (66,5 contro 76), ultima; QI G8 pari 1-1 (69 contro 68,5), BOCA quarta. Rose no. Prove: app 388/388, lega 47/47, formazioni 12/12, privacy 8/8.

**AGGIORNAMENTO 26/11:** dati di lega G12 importati a testo (classifica + giornata letta dalle pagine `round/<N>?i=0..4`, aggiunta al calendario archiviato), formazioni comprese: BF G8 persa 2-3 fuori casa (73 contro 80), ultima; QI G7 persa 4-5 (81,5 contro 85), BOCA quarta. Rose no. Prove: app 387/387, lega 47/47, formazioni 12/12, privacy 8/8.

**AGGIORNAMENTO 10/11:** dati di lega G11 importati, formazioni comprese (BF G7 vinta 4-1 fuori, 81,5 contro 67, ora nona; QI G6 persa 1-4, 69 contro 82, BOCA seconda); rose no. ntfy tolto da tutto il progetto (richiesta dell'utente): resta solo il Web Push; un invio fallito non si segna e si riprova, iscrizione chiusa dall'iPhone = `push_scaduta` + una riga `::warning::` nel giro di Actions (nessun altro avviso: se le notifiche smettono, riattivarle dalla campanella). Pushato (`aacea2b`), prove su GitHub verdi; Secret `NTFY_ARGOMENTO` cancellato il 10/11; l'app ntfy sull'iPhone la toglie l'utente. Prove: app 388/388, notifiche 26/26, script 122/122, lega 47/47, formazioni 12/12, privacy 8/8, le altre verdi.

**AGGIORNAMENTO 26/10 notte, Panchina (pushato `4601af0`):** Panchina rifatta sul riferimento Apple Sports: niente pillole, righe secondarie in testo tenue, colore su titolarità + pallino avversario, ordine e andamento neutri, FM e gare su due righe, «in casa/fuori» tolto (già detto da vs/a), schede dei reparti in vetro scuro (.92) perché lo stemma passava sotto le righe; intestazione lega line-height 1.15. MANZO: BOCCIATO per precollaudo falso (dichiarato «un solo colore», erano 3-4; catture su fondo nero invece che sopra lo stemma) → corretto; ricollaudo: PROMOSSO CON RISERVA (minori: riga larga a 1280 con voto lontano, barrette andamento piccole, sigle P/D/C/A sature, stemma appena in trasparenza). **Domani sera 27/10, quando escono le quote G9 e prima della giornata: Duello + i 4 difetti minori della Panchina.**

**PROSSIMA SESSIONE (26/10 tarda notte):** pushato (`cd52b30`). Fatto: riferimenti Apple Sports scaricati (3 immagini App Store, `archivio/riferimenti/apple-sports/`, solo PC); Sfida con barra di confronto per reparto (stile «Team Stats») e numeri allineati in basso; nomi interi su due righe in calendario, podio, classifica, rosa; «Non disponibili» riassunti per motivo. «8h 30m» tagliato = falso allarme (`#cdt` è solo per lettori di schermo; MANZO conferma). MANZO giro 3: BOCCIATO per precollaudo falso (podio con un nome tagliato: il pilota non vede i puntini, misurare a vista o con una sonda propria); corretto dopo, misura propria su 2 leghe × 2 misure × 4 schede = 0 tagli; ricollaudo solo se lo chiede l'utente. Restano aperti: Panchina e pannello interno del Duello rispetto al riferimento. `dati/modello.json` lo ricostruisce il workflow.

**AGGIORNAMENTO 26/10 sera (fine sessione):** dati di lega BF G4 / QI G3 importati e pushati (`979c2b0`). Totale unico (fantavoti + modificatore) in tessera, sfida, fascicolo. Difetti MANZO giro 2 corretti (stima grezza senza modello → BOCA ha la probabilità; 1X2 del fascicolo a 100; Duello opaco max 520px; nota sul campo; --dim schiarito). Commit locali `a295a58`, `7e28153` NON pushati. Collaudo MANZO giro 3 LANCIATO e non ancora tornato: se PROMOSSO, chiedere l'ok all'utente per il push; se BOCCIATO, fermarsi e portargli i difetti (max 2 giri, regola 12). Grafica direzione A (Apple Sports) scelta ma non iniziata: serve il sì dell'utente per scaricare 3-4 immagini di riferimento (solo PC).

**AGGIORNAMENTO 26/10 notte:** grafica direzione A (Apple Sports) applicata a Duello (sfumatura colori squadre, % a 40px) e Sfida (totali 44px, perdente al 50%) in index.html (+ righe Sfida in stile A, pallini forma e tasti Rosa a norma). MANZO bocciato 2 volte per precollaudo falso (criteri mai giudicati); commit voluto dall'utente senza MANZO, decide dalle catture. Push da fare con ok.

#### Per il CEO
<!-- le legge il cruscotto: «- quando | cosa | spiegazione», parole semplici, la più vicina per prima; una cosa fatta si toglie -->
- Rimandato, dal 7 dicembre | Ricalcolo dei pesi | Importante, non urgente: da fare prossimamente.
- Da fare, quando si gioca | Dati di lega della prossima giornata | Risultati e formazioni delle due leghe.
- Più avanti | Ritocchi grafici | Tre avversari senza modello e uno stemma mancante.

#### Prossimo
<!-- pannello «Punti aperti»: max 3 punti, una riga ciascuno; si aggiorna a fine sessione -->
Stato: attivo
1. **Dati di lega della G17**, quando si gioca: risultati e formazioni di entrambe le leghe
2. **Ricalibrazione dei PESI** con B2-B3 e misura delle news, rimandata dal 07/12
3. **Poi i ritocchi**: QI senza stemma, 3 avversari senza modello, difetti grafici minori
**Google AI Pro (approvato dall'utente il 13/12, voce per voce; 0 € extra, niente dati sensibili a Google; studio in `claude-global/studio-google-progetti.md`)**: agente browser di agy per importare le formazioni (mai aggirare login, anti-bot, CAPTCHA); Deep Research e NotebookLM a mano prima delle giornate; Apps Script come cron nel cloud (gratis, a PC spento) per i feed pubblici.
Scadenza: 07/12 (o la settimana dopo, scelta dell'utente 26/11): ricalibrazione dei PESI con B2-B3 e misura delle news, poi QI senza stemma e 3 avversari senza modello, poi difetti grafici minori; in quest'ordine di priorità
00. Moduli incompleti e dubbi (30/10): mai consigliato né selezionabile un modulo con posti vuoti se ce n'è uno completo; incrocio con fantacalcio.it (`dubbi_giornata`, `incrocia_dubbi`, campo `dubbi` in `titolari.json`), solo se le partite della pagina sono quelle della giornata. QI G5: Rabiot e Cacciamani schierabili col segno di rischio, Lobotka resta fuori, 4-3-3 da 72,0 con 11 giocatori. MANZO: tre giri, tutti BOCCIATO; il terzo solo per i decimali col punto in Rosa Elenco e Lega, più riquadro in scheda per chi è in panchina e Rabiot assente dagli Avvisi: tutti corretti, non ricollaudati. Sistemati anche i minori: nota sul portiere con la difesa a tre (`avvisoPortiere`), «in panchina, impiego N%», margine di «−1 posto». Grafica non giudicata: mancano i riferimenti scelti con l'utente per Giornata e Rosa. Sul PC la lettura diretta dà errore di certificato (Norton, probabile): provata sull'HTML vero scaricato con curl. Giro vero su GitHub verificato il 30/10: 13 in dubbio, nessun errore. Punti chiusi, resta solo la scelta dei riferimenti grafici.
0b. 04/11: prove sul telefono CHIUSE (provate dall'utente: due leghe dallo stesso posto, «Ragiona con Jarvis», tutto ok). Grafica: riferimento per Giornata e Rosa scelto con l'utente = Apple Sports (stesse 3 immagini di Panchina e Duello). Ritocchi (13a62cd): numeri del campo neutri (prima colorati dalla fantamedia di stagione, non dal numero mostrato), «NO MOD.» grigio, scadenza sotto gli anelli su una riga, tessere della Rosa su fondo pieno con voto neutro e pallini smorzati. I 4 difetti minori della Panchina risultano già corretti il 28/10 (b3f1f81, 4618082). Collaudo MANZO 04/11: BOCCIATO (gravità 3, «brilla ancora tutto»: oro col bagliore, fascia e barra rossoverdi, stemma illustrato di sfondo, bottone sfumato); corretti dopo il verdetto badge CONSIGLIATA oro e titolo «La rosa in numeri» a sinistra. Identità tenuta per scelta dell'utente e pubblicata (04/11); restano i difetti minori (pallini Rosa saturi, bordi oro sui dubbi, proporzioni a 1280). Rapporto nella scratchpad della sessione 1db848a8. Punti «più avanti» (ricalibrazione pesi, squadra QI senza stemma, 3 avversari QI senza modello) a fine novembre, scelta dell'utente.
0a. Dati di lega G10 importati il 04/11 (BF G6 persa 1-4, 70,5 contro 85, ultima in classifica; QI G5 pari 1-1, 70 contro 69, BOCA prima), formazioni comprese, rose no. Calendario BF: la pagina tiene nel testo solo le giornate vicine allo schermo (lettura a passi, PROCEDURE.md); la G6 riletta così coincide con quella ricostruita dalla pagina della giornata. Prove: formazioni 12/12, app 384/384, lega 47/47, privacy 8/8.
0. Controlli dati del 04/11. (a) Portiere imbattuto: FATTO il 04/11. Le due leghe danno +1 al portiere a porta inviolata, `voti.json` no (Okoye 9,5 contro 10,5; Palmisani 6 contro 7). Ora `bonus_imbattuto: 1` in `dati/leghe.json`; `votoDi` aggiunge il +1 coi gol di `orari.json` (vale per «Com'è andata», Stagione, scelte); l'atteso dei portieri ha +1 × probabilità di porta inviolata (quote, se no media stagione) con la sua pillola; nelle simulazioni il bonus segue i gol subiti estratti. Non coperto (raro): portiere sostituito sullo 0. Prove app 388/388, altre suite verdi. (b) Gol G8-G10 in `orari.json`: 10/10, chiuso. (c) Riserva del giro completo: funziona (03/11 17:45 ha rilanciato il giro delle 13:15), MA GitHub fa partire `probabili.yml` solo 3-8 volte al giorno invece di 48, da metà ottobre in poi (03/11: 02:12, 09:59, 17:44): probabili, voti e riserva arrivano a ore di distanza. RISOLTO il 04/11: routine cloud di Claude «Jarvis: sveglia del giro leggero» (trig_01CPhtydYRdx5d5GJ3AyiK7K, Haiku, ogni ora 08:05-21:05 ora italiana) spinge un commit vuoto sul ramo `claude/sveglia`, che fa partire `probabili.yml` (trigger push, lavora su main). Prima prova 03/11 23:47: run partito, esito success. Niente attività pianificata sul PC (scelta dell'utente). (d) BOCA QI G5: sostituzioni giuste (Tiago Gabriel per Dimarco s.v., Davis K. per Romero D. senza voto, primi del ruolo in panchina), 59+5+5+1 = 70.
1. Commit 825a5e3 (28/10, locale): Duello con il risultato delle partite finite («FIN. 2–6», acceso l'esito vero, pronostico «prima del fischio»; gol in `orari.json` da fixturedownload), Sfida a fondo pieno (stemma non più sotto), riserva del giro completo in `probabili.yml` (lancia `aggiorna.yml` se l'ultimo orario è passato da 90 min senza giro; orari da tenere uguali ai cron). Collaudo MANZO: PROMOSSO CON RISERVA (5 criteri su 5); minori corretti nel commit dopo, non ricollaudati: Panchina, rosa e scheda con «finita 1–3» e senza le previsioni a partita finita, riga «modificatore difesa» nella Sfida (i reparti ora sommano al totale), pareggio acceso più marcato. Minore 3 fatto in 6ac462e: a partita finita il Duello mette il punteggio al centro come Apple Sports (maglia, gol grandi, «finale», nomi accesi dal risultato, percentuali nel piede); MANZO PROMOSSO CON RISERVA, minori sistemati subito dopo: nomi solo nel titolo, alone chiaro sulle maglie scure, percentuali con 1/X/2 (non ricollaudati). Pushato il 28/10.
2. Chiuso il 04/11: la riserva del giro completo rilancia davvero (vedi 0c).
3. Chiusi il 28/10: totale tessera vs sfida (già unico da `a295a58`: fantavoti attesi + modificatore ovunque, misurato 4-3-3 72,1 = Sfida 72,1); simulatore esiti G8 rifatto coi risultati veri (quote pre-partita di `quote.json`): esito più probabile 8/10, esatti 0/10, Brier 0,413 (G7 7/10, 0,572; media storica 0,567), in linea; 28/10 nessun giro programmato fino alle 14:51 UTC, lanciato a mano (verde).

##### Note dal vecchio «Prossimo» (fino al 26/10)
1. Formazioni G8 definitive importate il 23/10 (BF 4 4-3-3 con Perrone, QI 3 4-4-2 con Rowe). Dopo le partite della G8 (dom 25/10): «dati di lega» per entrambe (QI: `importa_lega.py --lega qi <classifica.txt> <calendario.txt>`, PROCEDURE.md). Poi: verificare da una sessione cloud che si apra www.fantacalcio.it (domini aggiunti dall'utente il 23/10) e solo allora aggiornare CLAUDE.md e skill dubbio. «Ragiona con Jarvis» v3 FATTO 23/10 (`6154f2b`, prove 359/359): il fascicolo porta l'altra lega (salvata in localStorage quando si apre la sua Giornata, accoppiata per giornata di Serie A) e l'incastro tra le leghe, più i controlli da fare sul web; la skill dubbio ha il modo di ragionare concordato (verdetto prima, quote 1X2, scommessa/protezione, coperture tra leghe). Da provare sull'iPhone: aprire tutte e due le leghe nello stesso posto (app Home e Safari hanno memorie separate).
2. Cervello calcistico a 360°: fase A + news PUSHATI il 22/10 (`8dca4de`, giro manuale verde). Il 23/10 dopo il giro delle 19:45: controllare che `statistiche.json` abbia i rigori (12 campi). B1 scartato; B2-B3 alla ricalibrazione di fine novembre.
3. Simulatore degli esiti / partita condivisa (26/10, commit locale, NON pushato): push solo col sì dell'utente (cambia il consiglio: QI G8 modulo 5-3-2 → 4-3-3; G9 ancora senza quote). Prova G8 «come se non giocata»: I1.csv scaricato il 26/10 00:22 arriva solo al 19/10 (G7): football-data aggiunge la G8 in settimana, riscaricare e rifare. Prova G7 «come se non giocata» (26/10, ultime 10 partite in archivio, λ dalle quote pre-partita): esito più probabile 7/10, risultato esatto 1/10 (Roma-Genoa 2-0), Brier 0.571 (media storica 0.567); sbagliate Venezia-Napoli 1-0, Udinese-Lecce 0-3, Juventus-Lazio 0-3. In linea col banco, nessuna sorpresa. quote.py --calibra: frecce tolte dalle stampe (crash su console Windows). **MANZO 26/10: BOCCIATO** (esiti visibili solo negli appunti; G9 senza quote; BOCA senza probabilità; totali incoerenti tra chip/sfida/dossier, preesistente). Quote G9: non è un guasto, fixtures.csv di football-data alle 00:34 del 26/10 elenca ancora la G8; il workflow le prende appena escono. Fatto: dossier dice «quote della giornata non ancora uscite» (app 368/368). Mockup `archivio/mockup/esiti-1.html` (fuori da git; `?d=A` barra 1X2, `B` dal lato dei tuoi con porta inviolata, `C` pillole, `vuoto` avviso senza quote), 2 giri di cattura col pilota. Utente 26/10: base B, «grafica un po' basic» → aggiunte `?d=B1` (Tabellone: righe 1/X/2 con barra nel colore squadra, scudo Lucide per l'inviolata, oro se ho P/D) e `?d=B2` (Duello: numeri grandi ai lati, barra a 3 colori squadra, inviolate sotto); 2 giri, nessun difetto del pilota. **Scelta B2 «Duello» (26/10), messa nell'app** (`esitiQuando`, `coloreClub`, CSS `.qd*`, avviso `.qe-avviso` senza quote). BOCA senza probabilità: causa vera = `modello.json` copriva solo le rose BF; ora `modello.py` aggiunge le rose delle altre leghe (`altre_rose`, numeri BF identici, 250→285 giocatori); nella sfida una nota elenca chi resta senza modello. Prove app 371/371, script 120/120, modello 27/27, privacy 8/8. Copia di prova `archivio/mockup/app-g8.html` (orologio al 23/10, fuori da git). **Ricollaudo MANZO giro 1: BOCCIATO** (esiti nell'app ok, BOCA ok, Duello ok; restano: totali incoerenti, tessera 71,4 = fantavoto del modello contro sfida 80,2 = somma di `punteggio`, e probabilità da modello che contraddice i totali della sfida; grafica senza riferimenti scelti; fondo illustrato che passa sotto il Duello; 45+28+28=101 corretto con `cento3`, prove 372/372). Decisioni all'utente: quale totale mostrare, riferimenti grafici. Riferimenti reali (Sofascore, FotMob, Apple Sports) non ancora scelti con l'utente. **Banco «Jarvis contro le quote» (26/10, 2729 partite fuori campione 1920-2627):** nessun segnale batte le quote pre-chiusura (riposo, finalizzazione, fase di stagione, neopromosse peggiorano; chiusura −1,2e-3 Brier non significativo; xG solo 70 partite, da rifare con 2 stagioni). Unico scarto costante: favorito forte in trasferta sottoquotato (prevista 0,62, vera 0,69, 8 stagioni su 8) e vittoria in casa sopravvalutata di 1-3 punti: piccolo, non dimostrato fuori campione. Script in scratchpad (non conservati). Sezione sotto. (Prima qui: «Ragiona con Jarvis» del 17/10, non verificato sull'iPhone se il link apre l'app Claude e la copia negli appunti)

Altri punti aperti: grafica wow e sfida in tempo reale pushate (`657ecee`), resta la prova sul telefono; sfida in tempo reale: non provato che Leghe mostri l'avversario PRIMA della scadenza (verificare alla prossima; nessun automatismo, lo legge Claude quando l'utente scrive «formazione schierata»); una squadra della QI senza stemma; probabili: i 15 non abbinati controllati il 17/10, listone completo (603 = pagina quotazioni), 13 non sono nel listone ufficiale (non acquistabili), Fernandez A. del Venezia non verificabile; Romero D. del Parma ora abbinato con alias (fonte «ROMERO J»), dal 17/10.

(al 17/10/2026 sera — campo ridisegnato con avversario, consiglio ridotto al solo banner del modificatore (non cliccabile; vista e `apriConsiglio` tolti), mercato tolto, stemmi delle altre squadre come data URI in `dati/lega.json` → `stemmi` (cifrato; `importa_lega.py` li conserva), podio in Lega; prove 339/339)

#### SIMULATORE DEGLI ESITI DI SERIE A — idea dell'utente (Opus, 26/10/2026), aspetta la sua decisione

**Richiesta (26/10):** Jarvis calcola anche gli esiti delle partite di Serie A (simulazione su un campione), lo si
prova su una giornata già giocata e, se ci va vicino, diventa un peso per i singoli giocatori.
**Cosa c'è già:** gol attesi da 1X2 e Over/Under 2,5 (`lambda_da_quote`, `dati/quote.json`, storico 2017-26), serie
«con quote» del modello tenuta per ruolo solo se `--verifica` migliora; simulazione della sfida (`probabilitaSfida`,
2000 giri) e suggerimento pavimento/soffitto da favorito/sfavorito (B3).
**Cosa manca:** la simulazione estrae voti e bonus **indipendenti per giocatore** (`campioneVoti`, `campioneFantavoti`,
seme per id): non c'è un risultato della partita condiviso dai compagni di squadra.
**Misura sullo storico (26/10, 2017-26, scarto dal fantavoto medio stagionale del giocatore, coppie di compagni nella
stessa partita):** correlazione D-P 0,23, D-D 0,14, C-D 0,11, A-A 0,11, A-C 0,11, A-P 0,05. Nelle formazioni vere
(BF G1-G4, QI G1-G3) le coppie della stessa squadra sono 1-5, quindi la varianza del totale sale del 2-10%
(stima con correlazione media 0,11): sotto la soglia di 1,1 concordata con l'advisor, salvo la BF della G1.
L'utente ha scelto di farlo lo stesso («anche se pesa poco»).
**Fatto il 26/10 (non pushato, aspetta l'ok):** dallo storico, regressione dello scarto di voto e fantavoto sui gol
fatti e subiti della squadra (fantavoto per gol fatto/subito: A +0,91/−0,08, C +0,46/−0,15, D +0,24/−0,27, P 0/−1,13);
dopo i gol la correlazione fra compagni resta ~0 (−0,15/+0,01): i gol spiegano tutto. In `index.html` `partitaCondivisa`,
`parteGol`, `esitoPartita`, `quotePartita`, `BETA_PARTITA` (dettagli in RIFERIMENTO.md); fascicolo con «Esiti delle
partite». `quote.py --calibra`: 3478 partite 2017-27, Brier 1X2 dai gol attesi 0,5669, quote nude 0,5653, sole
frequenze 0,6547; esito più probabile 55%; gol casa attesi 1,52 veri 1,46 (leggera sovrastima), porta inviolata
nelle fasce 10-30% sovrastimata di 2-3 punti. G8 provata come se non giocata: archivio quote fermo al 13/10, va
riscaricato I1 (download da confermare) per vederla. Effetto sulla sfida BF G8 (banco con dati veri al 24/10, 20.000 simulazioni): vinco
46,0 → 45,7%, pari 25,5 → 25,9%, perdo 28,5 → 28,4%; ballo del totale 5,60 → 5,94; correlazione fra i due totali
−0,003 → +0,026 (5 partite in comune); nessun suggerimento in tutti e due i casi. Con 2000 simulazioni (quelle
mostrate) il rumore è ±1 punto: il salto 24,9 → 27,5 dei pareggi visto a 2000 era rumore. Consiglio: BF G8 e G9
uguali; QI G8 modulo consigliato 5-3-2 → 4-3-3 (modificatore col blocco difensivo correlato). QI G8: nel banco la probabilità non esce né prima né dopo (3 avversari senza modello: Hainaut, Comuzzo,
Adopo), da controllare. Prove: app 367/367, script 120/120, tutte le altre verdi. MANZO: il pilota c'è (~/.claude/manzo/pilota_web.py, 24/10, sezione in CLAUDE.md);
primo collaudo lanciato il 26/10.

#### CERVELLO A 360° — piano (Opus, 22/10/2026; si esegue con Sonnet)

**Richiesta dell'utente (22/10):** Jarvis deve avere conoscenza calcistica a 360°, da chiudere il prima possibile.
**Atlante fuori da Jarvis (deciso con l'utente, 22/10):** `calcio-atlante` esiste (R2 fatto, 70,7/100) ma sono eventi
Wyscout 2017-18 su come si muove il pallone; non dice chi gioca oggi, chi è in forma, chi tira i rigori. Resta a THE CLUB.

**Diagnosi (inventario 22/10):** il motore (`modello.py`, `VOCI`) sa solo storia del fantavoto, quotazione, casa,
avversario, attacco/difesa squadra (o quote), più la titolarità dalle probabili. **Non sa:** chi tira i rigori (la colonna
«Rig» delle statistiche è scartata in `statistiche()`; lo storico 2015-26 ha invece `Rigori segnati/sbagliati` per partita),
forma recente leggibile, turno infrasettimanale e coppe (turnover), allenatore/crisi, piazzati. Il fascicolo
(`dossierDi`, v1) passa a Claude solo atteso e % di gioco; la skill `dubbio` dice già di cercare sul web, ma senza un
elenco fisso di cosa controllare. Con 60 squadre-giornata il backtest non vede effetti piccoli: tutto ciò che non si
può misurare va **a Claude come fatto**, non nel motore.

**Divisione:** numeri nel motore solo se migliorano `modello.py --verifica` (storico di 11 stagioni); il resto è
contesto per Claude (fascicolo + skill), che ragiona con l'utente e verifica sul web.

**Fase A — subito, prima della G8 (solo dati pubblici già nel repo):**
- A1. Fascicolo v2 (`dossierDi`): per ogni giocatore dell'undici e della panchina gli ultimi 3 voti (da `voti.json`),
  rigori della stagione se ne ha calciati, e una riga in testa sul calendario del club (giorni alla partita dopo: G9 è
  un turno infrasettimanale dal 27/10 → rischio turnover). Prova in `prove/app.js`.
- A2. Skill `dubbio`: elenco fisso dei controlli a 360° sul nodo della scelta (rigorista e piazzati, turnover per coppe e
  infrasettimanali, allenatore/crisi/esonero, motivazioni di classifica, squalifiche e diffidati, condizioni dopo la
  nazionale), con fonte e ora.
- A3. `statistiche()`: tenere anche «Rig» (segnati/calciati) per giocatore, senza cambiare gli indici di oggi; prova in
  `prove/`. Serve ad A1 e a B1.

**Fase B — numeri, con misura:**
- B1. Voce «rigorista» in `modello.py`: quota dei rigori della squadra calciati dal giocatore nella storia pesata
  (dallo storico). Si tiene solo se `--verifica` migliora (fantavoto per ruolo, soprattutto C e A). Al locale (dati sul PC).
- B2. Indisponibile → compagni di reparto (ipotesi del 17/10), al backtest.
- B3. Passo 2 (valore atteso vero) e news rifatti alla ricalibrazione dei PESI di fine novembre, con più giornate.

**Fatto il 22/10 (non pushato, aspetta l'ok):** A1 fascicolo v2 (`dossierDi`: «ultimi fv», «rigori S/C», «rigioca tra N gg»
se ≤ 4; visto sui dati veri di entrambe le leghe, nessun undefined), A2 sezione «I controlli a 360°» nella skill, A3
`statistiche()` aggiunge in fondo `[rigori segnati, calciati]` (da «S / C»), l'app li legge con `v.length>=12`.
I rigori nel fascicolo compaiono dopo il primo giro di `aggiorna.yml` successivo al push. Prove: app 348/348, script
115/115, privacy 8/8. Il service worker prende la pagina sempre dalla rete: nessun cambio di cache.
**B1 CHIUSO 22/10, scartato** (il locale Bonsai non ha prodotto nulla in 4 min, fatto dal cloud e poi tolto): quota
pesata dei rigori della squadra calciati dal giocatore, calcolata prima di ogni giornata, come voce in più. `--verifica` su
2024-25 e 2025-26 (92.770 righe): fantavoto C 0,197 → 0,199, A 0,165 → 0,166, D 0,189 → 0,188, P uguale; con quote
C 0,213 → 0,215, A 0,190 → 0,193. Differenze alla terza cifra: non si tiene. Probabile perché il rigorista ha già il
fantavoto alto nella sua storia. Il rigorista resta un fatto per Claude (fascicolo v2 e skill), non un numero del motore.
**A4 news nel fascicolo, fatto 22/10 (in chiaro, decisione dell'utente: dati pubblici).** `aggiorna.py --news conoscenza/news`
(passo di `aggiorna.yml` dopo le quote, mai bloccante) scrive `dati/news.json`: ultimi 3 giorni dell'archivio privato,
solo `[data, tag, link]` (link solo fantacalcio.it), max 3 per giocatore (tutti i giocatori, non solo le rose) e per
squadra (le news senza giocatori). Mai titoli né testi. Il fascicolo mette per giocatore «news: GG/MM tag link» (max 2)
e una riga «News dei club» (1 per club dell'undici): Claude apre i link. Visto sui dati veri: BF 6 righe news, QI 3,
nessun undefined, ~4.100 caratteri. Prove: app 351/351, script 119/119, privacy 8/8.
**Chiuso quando:** A1-A3 in produzione prima della G8 e B1 misurato (tenuto o scartato). B2-B3 restano alla
ricalibrazione. **Fuori:** Atlante, xG, riassunti delle news dal locale (più avanti).

#### Voti in ritardo dopo la giornata (20/10/2026)
Dopo l'import G7 «Com'è andata», Stagione (Tu/Jarvis/massimo, Gli 11, Affidabilità, Chi produce) e il grafico dei voti restavano alla G6: non era l'import, mancavano in `dati/voti.json` i voti della G7 di Serie A. `voti()` li scarica solo 6 ore dopo l'ultimo calcio d'inizio (19/10 18:45 UTC → dal 20/10 00:45 UTC); l'ultimo giro completo era delle 22:37 del 19/10 e quello delle 10:45 UTC del 20/10 GitHub lo stava ritardando (il giro delle 17:45 del 19/10 è partito alle 22:37). Risolto lanciando a mano *Aggiorna Jarvis* dal cloud (`3f8450e`, 288 voti della G7). **Per velocizzare (fatto, provato su Actions il 20/10, run 39417391755 verde):** `aggiorna.py --solo-voti` (`voti_mancanti()`: giornate finite da 6 ore a 3 giorni senza voti) nel giro leggero `probabili.yml` ogni 30 minuti; salva e manda le notifiche se cambiano `titolari.json` o `voti.json`. Se le probabili falliscono, lucchetto e salvataggio dei voti partono lo stesso (`89636bc`). Prove: script 114/114, tutte verdi. Di riserva resta: Actions → *Aggiorna Jarvis* → *Run workflow*.

#### Dati di lega G7 (20/10/2026, fatto)
**Lettore QI e giornate di lega (20/10/2026, fatto):** `importa_lega.py` legge anche il testo delle pagine (`leggi_testo_classifica`, `leggi_testo_calendario`, stessi controlli, testi copiati in archivio); `leggi_calendario` vuole le giornate della lega (`len(base['g'])`, BF 34, QI 33). `leghe.json`: BF `prima_giornata_serie_a: 5`. `schiera.mancanti()` controlla le 2 ore sulla giornata di Serie A = lega + prima − 1; controllo a inizio sessione corretto in CLAUDE.md e PROCEDURE.md. Prove: lega 47/47 (testo, main, mancanti), tutte verdi. Pushato (al 22/10 `main` allineato a `origin/main`).

BF: classifica e risultati fino alla giornata di lega 3, rose senza cambi; un'altra squadra ora si chiama diversamente su Leghe (mappata da sola; il 20/10 Jarvis ha adottato il nome nuovo nei dati chiusi). Formazione BF giornata 3 c'era già (16/10). QI: classifica e risultati fino alla giornata 2 letti dal testo delle pagine («Scarica ora» non scarica, vedi PROCEDURE.md); formazione giornata 2 importata (4-3-3); rose senza cambi. `importa_rose.py`: nuovo formato del sito `Rose_<slug>.xlsx` (`blocchi_sito`) e `--lega`. Prove: rose 28/28, app 344/344, tutte verdi.

#### «Ragiona con Jarvis» (17/10/2026, fatto)

L'app è statica senza backend né chiave API: non può chiamare Claude. **Soluzione scelta dall'utente: solo un bottone** (Giornata, sotto la sfida, `#ragiona`). Copia negli appunti il fascicolo (`dossierDi(g)`: regole della lega, moduli e valori, undici consigliato con fantavoti e probabilità di giocare, panchina, avversario vero o stimato, probabilità di vittoria) e apre `https://claude.ai/code`. In chat, sessione Code sul repo JARVIS (anche a PC spento): incolla, manda gli screen di Leghe (formazioni vere, tempo reale) e ragiona con la skill `.claude/skills/dubbio/SKILL.md` (autosufficiente, nel cloud solo ragionamento: niente commit, niente decifratura). Di riserva Remote Control verso il PC acceso. Scartato su richiesta: campo del dubbio, incolla della scelta, parser SCELTA.

**Dati nel fascicolo:** escono solo per mano dell'utente verso il suo account Claude, mai in un URL. **Ogni tocco apre una nuova sessione cloud** (da telefono non si cancellano, solo archiviano). **Idea per dopo:** cronologia delle scelte contro il risultato vero (giudizio «rivelato», STORIA.md B4).

#### MULTILEGA — cantiere aperto, URGENTE (prima giornata della nuova lega: 6ª di Serie A, ~10/10/2026)

**Decisioni dell'utente (07/10):** una sola app con selettore di lega; il Burkina abilita anche i moduli
con difesa a 5 (5-3-2, 5-4-1) → ora **7 moduli** per entrambe; oro e liquid glass restano, cambiano
logo/colori di marca (tema bordeaux/blu/oro dallo stemma di BOCA NDUJORS: da decidere insieme, con mockup);
repo pubblico + lucchetto: si resta così (Pages è pubblico anche con repo privato, il lucchetto servirebbe
comunque; da verificare i piani GitHub solo se l'utente lo chiede). Le regole della nuova lega **possono
ancora cambiare** (l'utente è admin per la prima volta; «switch Plus» da lui già disattivato) → tutto in
`dati/leghe.json`, mai nel codice.

**La nuova lega:** Fantalega QI (Leghe, id 886465, slug `fantalega-qi`), competizione «QI VINCE?», 10 squadre,
la squadra dell'utente è **BOCA NDUJORS** (I Piccanti). Classic, 500 crediti, rosa 3/8/8/6, panchina 14 libera,
dalla 6ª alla 38ª di Serie A (33 giornate lega, calendario all'italiana), 3-1-0, nessun fattore campo,
modificatore difesa uguale al Burkina (≥4 difensori, portiere incluso), bonus/malus standard.
**Soglie gol: 66, 72, 76, 80, 84… (+4)** (non più «66 + passo 5»). Stemma: PNG 256×256 (bordeaux/blu/oro,
corona e foglie d'alloro) in `archivio/qi/stemma.png`. Nomi di altre squadre/manager: MAI in file pubblici.

**Fatto (commit locale `6b55825`, NON pushato):**
- `dati/leghe.json` (config pubblica: moduli, soglie_gol, modificatore, cartella, ids Leghe) e `scripts/lega_cfg.py`.
- Prima lega = `dati/` come prima; nuova lega = `dati/qi/` (base.json già creata e **chiusa**: `dati/qi/base.chiuso.json`,
  250 giocatori con Id, calendario 33 giornate). `scripts/crea_lega.py <id>` la rigenera da `archivio/qi/`
  (rosters xlsx, rose-asta.csv per gli Id, calendario.json: letto dalla pagina perché «Scarica ora» non scarica).
- `lucchetto.js`: PROTETTI per ogni cartella di lega (AAD = `qi/base.json`).
- `index.html`: `applicaLega()` (moduli, soglie gol, fasce modificatore, tema `--tema-a/--tema-b/--sfondo`,
  nome squadra, stemma da `LEGA.stemma`), scelta lega da `?lega=` o `localStorage 'jarvis-lega'`, caricamento per cartella,
  7 moduli (tessere 4 per riga: **da vedere su mockup**). `prove/app.js` 327/329 (le 2 rosse c'erano già: date delle prove).
- Fix workflow job falliti (08/10…): checkout `ref: main`, concurrency, conflitto di salvataggio = avviso, non errore (`8d40d0d`, pushato).

**Fatto il 07/10 sera (non committato, in attesa dell'ok):**
- Selettore di lega in cima (`#lega-chip` + `montaSelettoreLega()` in `index.html`): pillola a destra del sottotitolo,
  menu a vetro con le due leghe, salva `jarvis-lega` e ricarica. Verificato in anteprima (mobile, `?lega=qi`).
- Tema QI in `leghe.json` (`tema {a:#B3173F, b:#2347A8}`, `stemma img/stemma-qi.png`): nome squadra e stemma cambiano.
  **Da decidere con l'utente**: lo sfondo (resta quello con la figura del Burkina) e il simbolo accanto al nome (★).
- `importa_formazioni.py` e `schiera.py` con `--lega <id>` (moduli validi ora 7); `importa_lega.py` con `--lega` (fatto io: Bonsai non ha prodotto nulla).
- `notifiche.js`: `mainTutte()` un giro per lega (consigli in `dati/<lega>/consigli.json`, codici avvisi `qi:…`, titolo con
  il nome della lega); prova nuova «seconda lega». `aggiorna.py` non cambia (Serie A condivisa); `jarvis.ics` resta quello della prima lega.
- CLAUDE.md: regola 1 a sette moduli e sezione multilega. Prove: app 327/329 (2 rosse di prima), notifiche 27/27, il resto verde.

**Fatto il 07/10 notte (pushato):** BF: stemma = logo preso da Leghe (`img/stemma-bf.png`, 256 px), sfondo senza sfocatura sui due ritratti
(volti del logo 256 px ingranditi e fusi in `img/sfondo.jpg`: morbidi, l'originale non è sul PC). QI: `img/sfondo-qi.jpg` con lo stemma, peperoncino infiammato al posto della ★,
nome in rosa/azzurro chiari (`tema.nome_a/nome_b`) per leggersi. Selettore rifatto: fascia a vetro nei colori della lega + menu a schede. Tessere dei moduli più snelle.
**Bug trovato e corretto:** con la difesa a 5 il modificatore toglieva solo il peggiore e dividendo per 4 la media usciva gonfiata (5-3-2 e 5-4-1 sempre consigliati): ora `treMigliori()` (3 migliori difensori). Prova nuova in `prove/app.js` (328/330, 2 rosse di prima).

**Fatto l'08/10:** stemma QI nitido (originale 1600 px ritagliato dal marmo: `archivio/qi/stemma-originale.png` e `stemma-ritagliato.png`, solo PC), `img/sfondo-qi.jpg` e `img/stemma-qi.png` rifatti (approvati dall'utente). `aggiorna.py`: `get()` con 3 tentativi sui timeout e `guasto()` (un guasto di sola rete non fa fallire il job: era la causa delle mail di errore, fixturedownload.com in timeout). Controllo job: `aggiorna.yml` copre già le due leghe (Serie A condivisa; titolari dal calendario della prima lega, che include tutte le giornate della seconda; `jarvis.ics` = stesse scadenze; notifiche per lega; `git add dati/` copre `dati/qi/`).

**Fatto l'08/10 (grafica, approvata dall'utente):** tessere dei moduli su una riga (7), tutte uguali; «NO MOD.» (blu) e «CONSIGLIATA» (verde) come pillole sul bordo alto; peperoncino QI ridisegnato con fiamme animate; stella del Burkina sfaccettata (`STELLA`); barra e pulsanti di vetro tinti coi colori di marca (`--tema-a/b`, `color-mix`); selettore di lega con sfumata e swipe (`vai()`, `--verso`, `jarvis-verso`). Scartato: pallino «da schierare» per lega (stesse scadenze, formazione non visibile prima della giornata). Prove: app 332/332.

**Da fare, in ordine:**
1. (fatto 08/10) tema QI e 7 moduli.
2. (fatto) `importa_lega.py --lega qi`: da provare sui file veri della prima giornata.
3. RIFERIMENTO.md (multilega) e, se serve, `aggiorna.yml` (nessun passo nuovo: `git add dati/` copre `dati/qi/`).
4. Prima partita: ricavare con `schiera.py --lega qi` la formazione di BOCA NDUJORS dalla giornata 1 (dopo la scadenza).
5. (fatto) commit e push. Prossima sessione: consigli grafici proposti all'utente (tema di lega su barra/pulsanti, transizione e swipe nel selettore, pallino «da schierare» per lega, sfondi più nitidi se si trovano gli originali, griglia moduli a 7 colonne) — scegliere con lui, con mockup.
**Attenzione:** dopo un `git pull` fare SEMPRE `node scripts/lucchetto.js apri` PRIMA di `chiudi`, altrimenti `chiudi`
ricifra copie in chiaro vecchie sopra i file chiusi più nuovi (successo oggi con consigli.chiuso.json, ripristinato).

#### AGGIORNAMENTI PIÙ FITTI + ARCHIVIO NEWS — piano (Opus, 09/10/2026; si esegue con Sonnet)

**Richiesta dell'utente (09/10):** probabili lette di continuo (cambiano in fretta); news di stampa raccolte in un
repository di conoscenza calcistica, dall'inizio di questo campionato in poi. Repo privato e Chrome approvati.
Pesi: «valutiamo l'utilizzo», quindi per ora non si tocca il consiglio.

**Verificato il 09/10 (curl, senza login):**
- `fantacalcio.it/probabili-formazioni-serie-a`: le percentuali sono nell'HTML grezzo («aggiornate in tempo reale»).
  robots.txt vieta `/homesheet` e `/probabiliformazioniseriea` (la home): **usare solo questa pagina, mai la home**.
- fantacalcio-online (la fonte di oggi) fa già la media di **Fantacalcio.it, Gazzetta, SOS Fanta, Sky**.
  Fantacalcio.it non va aggiunto come 5ª voce (conterebbe due volte). Serve solo come segnale più fresco, se serve.
- News: `fantacalcio.it/news/calcio-italia?page=N` è il flusso fitto (convocati, ultime, infortuni: ~2 pagine al giorno,
  pag. 10 = 02/10). `.../serie-a` ha solo le cronache delle partite. Link con data e id: `/news/calcio-italia/09_10_2026/<slug>-<id>`.
  La sitemap non serve (punta a host interni `awslocal`).

**Pezzo 1 — probabili fitte (prima: la QI parte il 10/10):**
- `aggiorna.py --solo-titolari`: scarica solo le probabili e le notifiche. Niente modello, voti, statistiche.
  Esce subito se non si è nella **finestra della giornata**, calcolata da `orari.json` (dalla vigilia alla scadenza),
  così prende anche i turni infrasettimanali.
- Nuovo workflow (o job) con cron ogni 30 minuti a minuti dispari (`7,37 * * * *`: GitHub ritarda :00/:30), stesso
  gruppo `concurrency`, commit solo se `dati/titolari.json` cambia.
- Da controllare: `notifiche.js` deve mandare **un avviso per cambio** di titolarità, non uno per giro.
- Prove: `prove/` verdi più una prova della finestra (dentro/fuori/infrasettimanale). Il giro completo 3 volte al giorno resta com'è.
- **Fatto il 09/10 (non pushato, aspetta l'ok):** `aggiorna.py --solo-titolari` (`giornata_in_finestra`: da 36 h prima del primo calcio a 1 h dopo, da `orari.json`, nessun lucchetto), `.github/workflows/probabili.yml` (cron `7,37 * * * *`, stesso gruppo `concurrency`; lucchetto, notifiche e commit solo se `titolari.json` cambia), id dell'avviso «Probabili uscite» ridotto a «alcune/tutte» (prima uno per ogni squadra nuova). Prove: script 83/83, app 332/332, notifiche 27/27. **Listone (09/10 sera, commit locale, non pushato):** `aggiorna_listone()` all'inizio del giro completo aggiunge dalle quotazioni di fantacalcio.it i giocatori arrivati dopo l'asta (69 subito: Alaba, Darmian, Leao, Lukaku…; nome senza «*», squadra dal link, mai toccati gli Id vecchi). Non abbinati nelle probabili: 23 → 17 (restano nomi che la fonte delle quotazioni non ha, es. Israel, Dabo). Prove: script 86/86. **Da fare dopo il push del pezzo 1:** `gh workflow run probabili.yml` due volte e leggere il log (la prima scrive o dice «nessun cambiamento», la seconda deve dire «nessun cambiamento»); la prova in locale non è possibile (Norton blocca il certificato della fonte). Limite noto: un giocatore che torna dubbio dopo essere stato titolare non rinnova l'avviso (un avviso per giocatore e giornata).

**Pezzo 2 — archivio news: FATTO il 10/10/2026.** Repo privato `ManzoChinaglia/JARVIS-conoscenza` (ramo `master`, copia locale in `JARVIS\conoscenza` dal 04/12, ignorata dal git di JARVIS, stesso percorso del giro di GitHub). `scripts/news.py`: legge `news/calcio-italia?page=N`, annota squadre/giocatori (listone di JARVIS da raw GitHub o `$JARVIS_DATI`; cognome condiviso conta solo se la squadra è citata) e tag (parole chiave, 8 etichette: poco precise, sono per cercare), salva in `news/AAAA/MM/GG.jsonl` (idempotente per id). Workflow `news.yml`: ogni 6 ore (`17 */6`), prime 4 pagine, commit solo se cambia; a mano con campo `da` per l'arretrato. Prova: `python prove/lista.py` (parser su pagina vera, annotazione, salvataggio, arresto su pagina ripetuta). **Arretrato girato su Actions:** 72 pagine, 1355 notizie dal 21/08 al 09/10, nessun errore. Limite: la data è quella nel link; il tag `conferenza` non scatta se manca «conferenza/dichiarazioni» nel titolo.
- Repo **privato** `JARVIS-conoscenza` (ManzoChinaglia), separato da JARVIS, che è pubblico.
- Formato v1, un file per giorno, `news/AAAA/MM/GG.jsonl`. Una riga per notizia: `id, data, titolo, sommario`
  (l'occhiello della lista), `link, squadre, giocatori` (Id del listone via `norm()`/`trova()` di `aggiorna.py`),
  `tag` (parole chiave: infortunio, squalifica, convocati, mercato, ballottaggio…). **Niente testo integrale**
  (copyright) e **niente LLM nella v1**: Groq ha un limite di 200k token al giorno.
- Arretrato: pagine all'indietro fino al giorno prima della 1ª giornata (da `orari.json`), con una pausa tra le richieste.
  Poi un giro al giorno in GitHub Actions nel repo privato.
- Chi lo legge: Claude e le analisi sul PC. **L'app pubblica mai**: al massimo segnali derivati (es. «2 notizie di
  infortunio in 48 h»), mai testo di articoli.
- Più avanti, facoltativo: riassunti fatti dal modello locale sul PC, non da Groq.

**Pezzo 3 — pesi (solo valutazione, insieme alla ricalibrazione dei PESI di fine novembre):**
domanda da misurare: «un segnale delle news (infortunio/ballottaggio) prevede chi non parte titolare meglio delle sole
probabili?». Fino a quella prova non si costruisce nulla nel motore.

#### CERVELLO CALCISTICO — piano (Opus, 13/10/2026; si esegue con Sonnet)

**Richiesta dell'utente (13/10):** Jarvis ragiona «solo a numeri». Esempio: BF giornata 7, 4-3-3 con Pellegrino **e** Beto
(alternativi nella Fiorentina) contro il Como, con la Fiorentina in crisi. L'utente pensava di collegarlo all'Atlante di THE CLUB.

**Perché NON l'Atlante (per ora):** l'Atlante (`THE CLUB/docs/realismo.md`) è fatto di eventi e tracking di stagioni vecchie
e partite d'esempio: dice come si gioca il calcio, non chi gioca oggi né chi è in forma. Non esiste ancora (R0 non partito).
Resta in coda per Jarvis solo se un giorno ne esce un ingresso concreto (es. xG per tipo di tiro); oggi nessuno.

**Diagnosi misurata sull'app (13/10, G7, probabili non ancora uscite):**
- Pellegrino 7,81 e Beto 7,33 nel punteggio: entrambi tra i 3 attaccanti. Senza probabili `titolarita()` usa le presenze
  (`pgv` su partite della squadra): **chi entra dalla panchina conta come titolare** (Pellegrino 6/6 = 100%, Beto 4/6 = 67%).
- Il fantavoto atteso **ignora quasi la stagione in corso**: Pellegrino ha media voto 5,75 ma `base` 6,57 (storia
  pluriennale con `DECAD` 0,97 ≈ 33 presenze, più la quotazione). Contro il Como: avversario −0,07, squadra −0,04: la crisi
  della Fiorentina e la forza del Como quasi non si vedono (con 6 partite l'anno scorso pesa ancora il 40%, `perPartita`).
- La titolarità entra come somma (−0,4…+1,2), non come probabilità di giocare: due alternativi al 50% valgono quasi come due titolari.

**Passi, in ordine (ognuno con prova in `prove/` e con la verifica sullo storico dove si può):**
1. **FATTO 13/10 (commit locale, da pushare):** `registra_storico()` in `aggiorna.py` → `dati/titolari-storico.json` (G5-G6 recuperate dal git; si riempie a ogni giro); in `index.html` `titolaritaStorico()` (media pesata 3-2-1 delle ultime 3 probabili, «ultime probabili X%») e tetto dei posti del modulo abituale (`tenutiInsieme`, ballottaggi). Effetto G7: Beto fuori dal 4-3-3, Pellegrino resta al 67%. Prove: app 341/341, script 89/89. Limite: la fonte delle statistiche non dà le partite da titolare, quindi si usano le probabili (previsioni, non formazioni vere). Originale: **Titolarità senza probabili:** da presenze a **partite da titolare** (o minuti), se la fonte delle statistiche li dà
   (controllare `statistiche()` in `aggiorna.py`); altrimenti dalla storia delle probabili nel git di `dati/titolari.json`.
   Più la regola dei **ballottaggi**: due della stessa squadra e ruolo che si alternano non si contano titolari entrambi.
2. **CHIUSO 13/10, scartato: non migliora il backtest** (Modulo consigliato: −0,83 ± 0,50 fantapunti a squadra-giornata fuori campione, +0,17 ± 0,41 anche calibrando sulle stesse giornate; 60 squadre-giornata). Tornato al calcolo del passo 1 (`index.html` e `prove/app.js` di `f9d28e9`, 341/341). Misure, esito e sintomo del 5-4-1 (difetto di `sostituto`, ora moot) in **STORIA.md, 13/10/2026**. Il banco di prova è `prove/backtest.js` (`--confronta` per le differenze a coppie); l'esperimento resta nella storia di git. Rifare il test al passo 6.
   Originale: **Valore atteso vero:** punteggio = P(gioca) × fantavoto atteso + (1 − P) × chi entra dalla panchina, invece della somma.
   Si verifica sulle giornate salvate (consigli contro formazioni e voti veri, 2 leghe).
3. **CHIUSO 13/10, scartato: non abbassa l'errore** (`modello.py --verifica` su 2024-25 e 2025-26). Le voci «media delle ultime 5» e «stagione in corso», da sole o insieme, e `DECAD` da 0,99 a 0,80 spostano correlazione e rmse solo alla terza cifra, anche sulle sole prime 8 presenze della stagione (il caso della G7); attaccanti un po' peggio. Backtest delle formazioni non fatto: differenze così piccole non si vedono su 60 squadre-giornata (±0,5) e integrarle in `index.html` costerebbe codice per misurare rumore. Nessun file del progetto toccato tranne STATO e STORIA. Numeri in **STORIA.md, 13/10/2026 (passo 3)**.
   Originale: **Forma della stagione in corso:** misurare sullo storico (le stagioni tenute da parte in `modello.py --verifica`) se una
   voce «media delle ultime 5» e un peso della stagione in corso più alto abbassano l'errore. Si tiene solo se migliora.
4. **MISURATO 13/10: le quote MIGLIORANO il modello, da integrare (prossima sessione).** R0 fatto: nessuna licenza scritta («My data is free»); `robots.txt` aperto ai programmi generici ma blocca i crawler AI (ClaudeBot compreso, «Block major AI training models»): l'utente ha deciso di procedere (uso personale, modello lineare, non addestramento). **CSV grezzi MAI nel repository pubblico**: stanno in `archivio/football-data/` (I1 2017-18…2026-27, più `patch.py`/`patch2.py` dell'esperimento); in `dati/` solo numeri ricavati. Gol attesi per squadra dalle quote medie pre-chiusura (`Avg*`, `BbAv*` fino al 2018-19; mai le `C` di chiusura): totale dal più/meno 2,5, divisione dall'1X2. Verifica (fantavoto, corr): P 0,217 → 0,266, D 0,189 → 0,210, C 0,197 → 0,213, A 0,165 → 0,190; voto D/C/A +0,02-0,04; uguale sulle prime 8 presenze. «Al posto» di avversario/attacco/difesa ≈ «in aggiunta». Dettagli in STORIA.md 13/10 (passo 4).
   **Piano di integrazione (da fare, poi backtest):** (a) `scripts/quote.py` (truststore, controllo di plausibilità): scarica `I1.csv` della stagione e `fixtures.csv`, calcola i gol attesi, scrive `dati/quote.json` (giornata, casa, trasferta, gol attesi: solo numeri ricavati); storico 2017-26 calcolato una volta da `archivio/` in un file ricavato che legge `modello.py`; (b) **DECISO (Opus 13/10): due serie di coefficienti in `modello.json`**, «con quote» (variante «sost»: voci «attacco quote», «difesa quote» al posto di avversario/attacco/difesa) e «senza quote» (quella di oggi); l'app sceglie partita per partita secondo cosa c'è, `usa` calcolato per ognuna. Senza quote (quasi tutta la settimana) l'app resta identica a oggi: niente ripiego mai provato. Verifica divisa per stagione già fatta: il guadagno c'è sia nel 2024-25 (fantavoto P 0,233 → 0,301, A 0,177 → 0,198) sia nel 2025-26 (P 0,198 → 0,232, A 0,147 → 0,180), in tutti i ruoli; (c) `index.html` legge `dati/quote.json`; (d) backtest G5-G6 con le quote d'epoca del file 2026-27; (e) orari: quote del venerdì entro le 17 UK (18 in Italia), martedì entro le 13 per i turni infrasettimanali: il giro di `aggiorna.yml` delle 19:45 (ora legale; 18:45 con la solare, cioè 17:45 UK) cade dopo le quote e prima dell'anticipo delle 20:45: va bene; con l'ora solare il margine è stretto (le quote «entro» le 17 UK). Prima di allora vale la serie «senza quote»; (f) il workflow automatico scarica da GitHub Actions: va bene (user agent normale), ma decidere con l'utente.
   **Indicazioni dell'utente (13/10):** (g) mostrare sempre la differenza «senza quote → con quote» (come nell'esempio di Bonny e Martinez L. in STORIA, passo 4), con le quote aggiornate; (h) le quote si agganciano alle partite del calendario Serie A che c'è già (`dati/orari.json`: giornata, casa, trasferta), niente calendario nuovo; (i) **sul PC si conservano tutti i file scaricati, mai cancellare i vecchi**: ogni `fixtures.csv` e `I1.csv` salvato in `archivio/football-data/` con data e ora nel nome, per avere lo storico e l'evoluzione delle quote (fuori da Git).
   **FATTO 13/10 sera (non committato, aspetta l'ok):** (a) `scripts/quote.py` (offline provato sul file 2026-27; il download `I1.csv` + `fixtures.csv` aspetta l'ok dell'utente; copie in `archivio/football-data/` come `<nome>_AAAA-MM-GG_HHMM.csv`, mai sovrascritte) → `dati/quote.json` (60 partite G1-G6, aggancio per coppia casa-trasferta a `orari.json`, nomi tutti corrispondenti) e `dati/quote-storico.json.gz` (2017-26, per `modello.py` su Actions; NON in `dati/storico/`: il glob delle stagioni lo leggerebbe). (b) `modello.py`: `fantavoto_quote`/`voto_quote` accanto alle serie di sempre (che non cambiano), `verifica_quote` a coppie sulle stesse partite, `usa` per ruolo; riproduce i numeri di STORIA (P 0,217 → 0,267, D 0,189 → 0,210, C 0,197 → 0,213, A 0,165 → 0,190). `index.html`: `contestoQuote`, `attesoModello` sceglie la serie per partita e restituisce `quote` e `senza`; senza quote.json o per una partita senza quote l'app è identica a prima. Prove: app 350/350, modello 27/27, script 102/102 (le 13 nuove di quote.py scritte dal cloud: Bonsai in 50 min non aveva prodotto nulla), privacy 8/8; `quote.py` non svuota mai `quote.json` (unisce per coppia) e parte anche con truststore/runpy. **(c) mockup mostrato 13/10, in attesa della scelta (A riga sotto le pillole, B nella testata).** (d) backtest sulle formazioni G5-G6 (−0,28 ± 0,48) **non valido**: `squadre.json` contiene i gol delle giornate provate e il calcolo di prima li usa (fuga a favore del vecchio), le quote no; vale solo il controllo fuori campione su G1-G6 (1234 righe, nessuna fuga): con quote pari o meglio in 6 celle su 8, guadagno piccolo (P +0,003, D +0,005, C +0,023, A −0,004). Scheda: con le quote niente pillola «avversario» (vale 0), al suo posto «partita (quote)». **Da fare:** scelta del mockup e grafica; download di `fixtures.csv` con l'ok; **DECISO 13/10 (utente): la serie con quote guida il consiglio** (era la scelta da fare;  guadagno di modello piccolo, non misurabile sulle formazioni); al primo download leggere gli avvisi (colonne `Avg*` di fixtures.csv non verificate: se mancano, tutto «senza quote» in silenzio); **CHIUSO 14/10 (mockup A fatto, download fatto, serie con quote nel consiglio, commit a286689).**
   **(f) DECISO 14/10 (utente): opzione 1, Actions scarica le quote da sola** (il PC non deve essere acceso). `python scripts/quote.py --automatico` (giro di `aggiorna.yml`): se una partita inizia entro 72 ore (orari veri di `orari.json`) scarica `I1.csv` e `fixtures.csv`, aggiorna `dati/quote.json` e conserva i CSV, con data e ora d'Italia nel nome, nel repo privato `ManzoChinaglia/JARVIS-conoscenza` (ramo `master`, cartella `football-data/`, segreto `CONOSCENZA_TOKEN`) e in un artefatto di 90 giorni; copia identica all'ultima = niente di nuovo. Un guasto (rete, blocco del sito, token scaduto) è solo un avviso, mai un giro rosso. Sul PC i CSV arrivano con `git pull` in `Progetti\JARVIS-conoscenza\football-data\` (il potatore non li tocca; i vecchi in `JARVIS\archivio\football-data\` restano). Prove: script 108/108. **Da fare dall'utente:** token fine-grained GitHub limitato a `JARVIS-conoscenza` (Contents: read/write) salvato come segreto `CONOSCENZA_TOKEN` nel repo JARVIS, con scadenza 01/09/2027 (rinnovare prima). Poi ok a commit/push e a un giro manuale (`workflow_dispatch`): prima del 16/10 alle 18:45 UTC deve saltare (nessuna partita entro 72 ore), dopo scaricare e archiviare; leggere il log una volta (colonne `Avg*` di `fixtures.csv` verificate: ci sono).
   Originale: **Forza delle partite «ad ampio spettro» (le quote):** le quote dei bookmaker riassumono tutto (forma, infortuni, crisi,
   tattica). Fonte candidata: football-data.co.uk (storico Serie A con quote, file delle prossime partite). Prima R0 come per
   THE CLUB: licenza e condizioni scritte, download controllato. Poi una voce «gol attesi dalle quote» in `modello.py`,
   verificata sullo storico 2015-2026: si tiene solo se batte la forza da gol fatti/subiti.
5. **Le news (JARVIS-conoscenza):** il «Pezzo 3» anticipato: misurare se `ballottaggio`/`infortunio` prevedono chi non parte
   titolare meglio delle sole probabili. Solo misura; nel motore solo se predice.
6. **Ricalibrazione dei PESI** a fine novembre, come già previsto, con i passi sopra dentro.
**Dopo:** grafica «wow» (liquid glass mantenuto, ispirazione dal lavoro di THE CLUB), cantiere a sé con mockup prima.

**Verificato il 17/10:** probabili ogni 30 min (`probabili.yml`) già in produzione e verdi; quote automatiche funzionanti (segreto `CONOSCENZA_TOKEN` presente, CSV archiviati in JARVIS-conoscenza); Form regole QI chiuso dall'utente. **Passo 5 misurato (17/10):** tra i probabili titolari (soglia 60-80%) con una news d'infortunio nei 3-5 giorni prima, restano senza voto 1 su 9-23 (4-11%) contro il 5-8% senza news: nessun segnale, ma campione minuscolo (G5-G6, proxy = nessun voto). Non si tocca il motore; rifare con più giornate alla ricalibrazione di fine novembre.
#### GRAFICA «WOW» — piano (Opus, 17/10/2026; si esegue con Sonnet)

**Scelta dell'utente (17/10):** direzione **A «Notte di gala»** tra tre (B Medaglia, C Lavagna viva scartate).
Mockup: `archivio/mockup/wow-1.html` (fuori da git: contiene i nomi degli avversari; `?d=A`, `?lega=qi`), servito da
`jarvis-chiaro` (porta 8766) come `/archivio/mockup/wow-1.html`.

**Il linguaggio A (vale per ogni parte):**
- Buio con la luce che cade dall'alto: alone dei colori di lega in cima (`--tema-b` al 22%), sfondo con lo stemma più spento
  (opacità ~0,28), vignetta in basso. Carte di vetro scure (sfuma dall'alto al basso, raggio 26) con un filo di luce di 1 px in cima.
- Caratteri: Big Shoulders Display **pieno 800-900** per nomi e titoli, **sottile 300** per numeri grandi (voti, punteggi, percentuali,
  ore); Space Grotesk per le cifre piccole; Barlow Condensed maiuscoletto spaziato per le etichette, col loro punto d'oro acceso.
  Il nome della tua squadra nei colori `nome_a/nome_b`, l'avversario sottile e grigio.
- Oro solo per ciò che conta: anello della vittoria che si riempie (1,6 s, punto acceso in testa), tessera consigliata con riflesso
  che passa (5 s), voti sottili oro sul campo. Punto verde che respira (3 s) accanto all'aggiornamento.
- Campo notturno: **in prospettiva** (trapezio, fasce che si allargano verso il basso, maglie lontane più piccole, stessa proiezione per campo e maglie), linee che brillano nel `--tema-b`; sotto ogni maglia solo un'ombra scura (niente pozza di luce, niente anelli dorati); voto **sotto il nome** in Big Shoulders 300 (verde ≥7, bianco 6-7, rosso <6, stellina sul migliore), mai in pillola; niente linee tratteggiate; maglie che cadono in sequenza con rimbalzo.
- Restano (già approvati): 7 tessere su una riga, pillole NO MOD./CONSIGLIATA, peperoncino/stella animati, selettore con swipe,
  tema per lega. QI senza percentuali: «pari / sulla carta» nell'anello, mai numeri inventati.

**Passi, in ordine:**
1. **[FATTO e APPROVATO 17/10 sul giro 3: `archivio/mockup/wow-3.html`, riferimento unico per il codice]** **Giro 2 dei mockup** (stesso file o `wow-2.html`, dati veri, entrambe le leghe): le altre schermate in stile A
   (Rosa, Stagione, Lega, selettore aperto, lucchetto, panchina, «La sfida», «Quando giocano», «Il consiglio», scheda giocatore)
   e le micro-parti con tutti gli stati: carta della scadenza **aperta** (conto alla rovescia) e scaduta, tessera giocatore
   (titolare/in dubbio/fuori), tessera modulo (4 stati), campanella, barra in basso. Scelta dell'utente prima del codice.
   Decisioni del giro 3 (utente, 17/10): icona unica dell'app e del lucchetto = Re Guyzo (`img/icona-180.png`); **schermata di cambio lega** col proprio stemma
   (tondo), nome a lettere che compaiono, onde di luce, barra di caricamento, nei colori della lega di destinazione (oggi esce sempre Re Guyzo: da correggere);
   testata nuova (medaglione Re Guyzo con anello d'oro, JARVIS con riflesso, pillola LIVE, campanella SVG che suona, badge che pulsa); tessera modulo con
   linea di stacco tra modulo e punteggio; carta scadenza **senza icona calendario**: aperta = tre anelli giorni/ore/minuti + barra con punta luminosa + badge APERTA,
   chiusa = ora grande + badge CHIUSO (mai la scritta «scaduta»); classifica con **stemmi ufficiali scaricati da Leghe** dove esistono, iniziali altrimenti
   (da fare: scaricarli nello script di import, con controllo download); bottoni (primario oro con riflesso, vetro con bordo di luce, pressione con rimbalzo);
   barra in basso con pillola liquida che scorre e si allunga, icone SVG; schermate che entrano in sequenza; tutto fluido, `prefers-reduced-motion` ferma le animazioni.
2. **[FATTO 17/10, da provare sul telefono dall'utente: caratteri, blocco CSS «Notte di gala» in fondo a `<style>` (filo di luce, etichetta col punto, bottoni, tab con lente oro), testata con medaglione, scadenza ad anelli (`anello()`), moduli con stacco, campo in prospettiva con voto sotto il nome (`pianoCampo()`/`prospettiva()`), schermata di cambio lega con stemma e colori di destinazione (`avvioLega()` + `sessionStorage jarvis-tr`); prove 352/352. RESTA: stemmi ufficiali delle altre squadre nella classifica (vedi sotto: va deciso dove tenerli, perché i loghi possono contenere nomi di altre squadre e il repo è pubblico)]** **Fondamenta in `index.html`**: token CSS nuovi accanto a quelli di oggi; caratteri **in locale** (Big Shoulders Display
   300/800/900 e Space Grotesk, licenza OFL, cartella `font/`, cache del service worker se c'è); componenti riusabili:
   `anello()` SVG, filo di luce, pozza di luce, etichetta col punto. Prima cercare cosa esiste già (regola 7).
3. **Schermate una alla volta**, Giornata per prima, ognuna vista nell'anteprima 390×844 in tutte e due le leghe e approvata.
4. **Prestazioni iPhone:** non impilare `backdrop-filter` (una carta di vetro = un filtro), animazioni solo su transform/opacity,
   `prefers-reduced-motion` le ferma. Prove `prove/app.js` sempre verdi; residui CSS tolti nello stesso lavoro.

#### Storico recente
- **21/11/2026 — rose aggiornate (Opus):** scaricate da Leghe le rose di entrambe le leghe; QI con due scambi (uno è dell'utente: entrano Schmid, Simeone, Birindelli; escono Bremer, Bernardeschi, Mendy P.), Rivoluzione senza cambi. Prove rose, privacy, lega e lucchetto verdi, push b01c096. Il consiglio lo calcola l'app dalle rose; `consigli.json` (archivio di «com'è andata») si riscrive al giro prima della scadenza.
- **21/11/2026 pomeriggio — scambio in Rivoluzione (Opus):** l'utente prende Bernardeschi, Mota, Rowe e cede Esposito Se., Fazzini, Perrone; rose di Rivoluzione riscaricate e importate (6 movimenti, 250 giocatori), prove lucchetto, rose, privacy, lega e app verdi. Lezione: dopo `git pull` va fatto `lucchetto.js apri` prima di `chiudi`, altrimenti si richiudono copie in chiaro vecchie sopra i consigli del giro automatico (successo e corretto).

**Fatto il 13/10 (non committato):** (1) «Tu, Jarvis e il massimo»: con Tu e Max vicini le etichette si sovrapponevano; ora `.cf.vicini` porta quella del massimo su una seconda riga. (2) «Il migliore che non hai schierato» non conta più chi è senza voto (prima Robinson s.v. prendeva l'8 di Mendy, il panchinaro che entra): `meglio()` in `htmlScelte`. Prove 334/334.
**Aperti (richiesta utente 13/10):** (a) Jarvis ragiona solo a numeri: consiglia insieme due giocatori che nella realtà sono alternativi (Pellegrino+Beto contro il Como) → collegare all'Atlante del calcio di THE CLUB (da pianificare con Opus); (b) grafica «wow» mantenendo il liquid glass.

**Fatto il 13/10:** dati di lega importati (BF giornate 1-2, QI giornata 1, formazioni). Regola «a tavolino» (3-0 a chi non schiera, solo BF): `forfait` in `leghe.json`, `forfaitLega()` in `index.html`; il tuo forfait non conta come risultato giocato. `prove/app.js` 334/334.

**Fatto il 26/09: riquadro «In lega» (Stagione) sistemato.** Le cifre «0V 1N 0P · gol 1-1»
stavano sulla stessa riga dei pallini e finivano sotto il grafico: ora sono una riga a parte,
per esteso («Vinte · pari · perse», «Gol fatti · subiti»). Il grafico dell'andamento compare
dalla seconda giornata (con una sola era un punto e basta) e le etichette 1°/ultimo non si
sovrappongono più alle linee. `prove/app.js` 329/329 (1 nuova).

**Fatto il 22/09:** la freccia dei posti guadagnati o persi in classifica (`movimentoLega`
in `index.html`, confronta con la giornata prima; senza almeno due giornate non compare,
niente inventato). Chiusi anche: lo snellimento delle pagine (l'utente ha visto l'app e va
bene così), il parere dell'utente sulle sezioni (risultato ottimo) e altre migliorie di
grafica non richieste (l'utente le chiede lui quando gli vengono in mente).

**Fatto il 22/09 sera: lo script della formazione schierata.**
`scripts/importa_formazioni.py` legge il testo di una pagina
`.../view/competition/748699/round/<giornata>` (catturato da Claude col Chrome
dell'utente, `get_page_text`) e salva in `dati/formazioni.json` (ora nel lucchetto, come
base/lega/consigli): modulo e Id dei titolari e della panchina della tua sola squadra
(niente voto/fantavoto, già in `dati/voti.json`; niente avversari, non serve scoutarli).
Provato sul testo vero della giornata 1 (Id corretti, verificati a mano) e con
`prove/formazioni.py` (10/10, dalla rosa vera ma con pagine fabbricate: squadra in un
ordine o nell'altro, formazione non ancora inserita, nome sconosciuto, modulo che non
torna con i titolari, senza «Panchina», rosa non di 25). Aggiunto a `PROTETTI` in
`scripts/lucchetto.js` e a `prove/privacy.py`; `dati/formazioni.json` in `.gitignore`.
**Resta da fare**: non è ancora usato da niente (B4, il giudizio «rivelato», è
un'idea, non ancora costruita) — per ora si può richiamare la routine («formazione
schierata») giornata per giornata quando serve. Non ancora automatizzato dentro
`aggiorna.py` (il giro automatico non ha un Chrome collegato a Leghe).

**Fatto il 24/09: «formazione schierata» in un solo giro.** `scripts/schiera.py`:
`--mancanti` elenca le giornate finite e già in `lega.json` senza la tua formazione; `schiera.py N=file ...`
fa apri → import (anche più giornate, recupero dopo un salto) → chiudi → prove, senza
commit. Resta una sola conferma dell'utente per il giro (regola 9 invariata: Chrome suo,
sola lettura). Vedi PROCEDURE.md.

**Fatto il 23/09:** il controllo automatico a inizio sessione sul PC (CLAUDE.md, «Dati a
mano»): Claude propone «dati di lega»/«formazione schierata» quando una giornata sembra
pronta, invece di aspettare che l'utente lo chieda — resta lui a confermare (regola 9,
niente automazione vera: scartata, vedi STORIA.md 23/09). Tolto «Importa da Leghe» sul
telefono (non serviva più): bottone, CSS, funzioni (`leggiXlsx`, `classificaDaRighe`,
`importaClassifica`) e i 10 test che li coprivano in `prove/app.js` — non solo nascosto.
`prove/app.js` ora 306/306 (era 316/316, meno i 10 di quel bottone).

**Fatto il 23/09: il giudizio «rivelato» (B4)**, su mockup approvati dall'utente, dentro
le schermate che c'erano (niente tolto o cambiato, solo aggiunto):
- «Com'è andata»: «Dove non eravate d'accordo» (reparto per reparto, tu | Jarvis, totali)
  ed etichetta «Tu» accanto a «Jarvis» in «Tutti i tuoi».
- Stagione: sotto «Tu, Jarvis e il massimo» il bilancio della stagione (chi ha scelto
  meglio, pallini T/J/=, punti totali, «tutte le tue scelte ›»); blocco nuovo «Il tuo modo
  di scegliere»: fino a 6 giornate con la formazione mostra solo «n di 6», poi reparti,
  moduli e chi tieni anche quando Jarvis no.
- Per ora descrive soltanto: non tocca il consiglio. `prove/app.js` 328/328 (22 nuove).

**Fatto il 23/09 sera: workflow «Aggiorna Jarvis» fallito** per un 404 passeggero della
fonte infortuni (fantacalcio-online.com); `scripts/aggiorna.py` ora fa 3 tentativi (5 s di
pausa) su quel download. Rilancio a mano verde, prove e pagine verdi. Se rifallisce: la
fonte è davvero cambiata, vedere `[infortuni]` nel log.

**Aperto:** niente sul motore. Il giudizio «rivelato» cresce da solo, a patto di importare
la formazione ogni giornata (il controllo a inizio sessione lo ricorda).

**In lista, non prima di fine asta Fantalab:** Jarvis multi-lega. L'utente ha un'asta
nuova in arrivo su una lega a 10 su Fantalab (erano 8 fino al 25/09) (stesse regole di Rivoluzione Fantacalcio:
Classic + modificatore difesa; modificatore gol diverso, stesse 10 squadre). Non un
nuovo Jarvis: la stessa app, un selettore di lega in cima (mockup approvato il
23/09/2026, artifact `jarvis_switcher_lega`) che cambia solo il set di dati caricato
(`dati/base.json` ecc. → equivalenti per l'altra lega); motore e UI restano gli stessi.
Da guardare quando si riprende: se `REGOLE_GOL` va parametrizzato per lega (il
modificatore gol della lega Fantalab è diverso) e come tenere separati i lucchetti/le
chiavi delle due leghe.

**Da vedere nel tempo:** autocalibrazione dei `PESI` (non prima di fine novembre 2026, sui
consigli salvati e «Quanto si avvicina Jarvis»; lì si decide anche se far pesare sul
consiglio «Il tuo modo di scegliere»; da rivedere le sue soglie e frasi con 6+ giornate vere); ogni tanto la verifica in
`dati/modello.json`; fine stagione: la 2026-27 nello storico; rose dopo soste e gennaio.
