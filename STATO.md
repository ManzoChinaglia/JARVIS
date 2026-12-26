# Stato dei lavori — JARVIS

Una pagina: com'è oggi, cosa è aperto. I diari e i piani chiusi sono in `STORIA.md` (in fondo quelli fino al 25/12/2026).

## Per il CEO
<!-- le legge il cruscotto: «- quando | cosa | spiegazione», parole semplici, la più vicina per prima; una cosa fatta si toglie -->
- Adesso | La Giornata rifatta: Schierala così, campo, Panchina | È online: provarla sul telefono e dire cosa non va.
- 4 gennaio, dopo le partite | Dati di lega della prossima giornata | Risultati e formazioni delle due leghe.
- Più avanti | Ritocchi grafici | Uno stemma mancante e piccoli difetti.

## Prossimo
<!-- pannello «Punti aperti»: max 3 punti, una riga ciascuno; si aggiorna a fine sessione -->
Stato: attivo
1. **Dati di lega della G17** (si gioca il 2-3 gennaio): risultati e formazioni di entrambe le leghe
2. **Schermata Giornata**: la seconda versione (carta, campo, panchina) è online dal 26/12 sera: la prova il CEO
3. **Ritocchi**: una squadra della QI senza stemma, avversari senza modello, difetti grafici minori

## Ricalibrazione dei pesi (25/12/2026, chiusa)
Dati: Serie A G1-G16 complete, probabili d'epoca G5-G16, storico dal 2015. Regola: si sceglie sulle stagioni 2019-24, si conferma su
2024-27, l'unità è la giornata, e si adotta solo se l'intervallo al 95% esclude lo zero. «Banco» = punti veri delle formazioni
consigliate alle 20 squadre delle due leghe in 12 giornate (230 casi). n.d. = non distinguibile dal caso.

| Voce | Prima → provato | Esito fuori campione | Deciso |
|---|---|---|---|
| Coefficienti del fantavoto atteso | K 5 → 12, LAMBDA 10 → 1, stagioni vecchie dimezzate ogni 3 anni, stagione in corso dentro | errore −0,0027 [−0,0049, −0,0006], giù in tutte e tre le stagioni; banco +0,15 punti a giornata [+0,02, +0,29] | **adottati** |
| Gli stessi, senza la stagione in corso | | errore −0,0015 n.d.; banco −0,04 [−0,29, +0,22] | no |
| `PESI` di ripiego | P 1,0 D 0,8 C 0,4 A 0,8 → 0,50 0,16 0,17 0,33 | errore meglio, ordine n.d.; oggi toccano 0 giocatori | no |
| Peso della titolarità | 1,6 → da 0 a 6,4 | 0-0,8 n.d.; 2,4 e oltre peggiora | resta 1,6 |
| B2, compagni di chi manca | voce in più | D, C, A n.d.; P peggiora | no |
| B3, valore atteso vero | sostituto al posto di chi non gioca | +0,31 [−0,00, +0,62] n.d.; coi pesi nuovi +0,05 n.d. | no |
| News contro sole probabili | infortunio, convocati, conferenza, «qualsiasi» | a parità di percentuale 0-0,3% dell'errore; banco −0,05 [−0,21, +0,11] n.d. | no |

- Effetto in pratica: piccolo. Cambiano 35 formazioni su 230; sulle due squadre dell'utente la G17 resta identica.
- `dati/squadre-voti.json` (scritto da `modello.py`) ricorda in che squadra era ognuno in ogni giornata: così un trasferimento a gennaio
  non rovina le partite già giocate. Il banco usa le rose di oggi: vale per confrontare due pesi, non per dire «Jarvis batte i manager».
- Come si rifà (solo dal PC, serve numpy): `prove/epoca.py` ricostruisce i dati com'erano prima di ogni giornata, `prove/pesi.py` misura i
  pesi, `prove/assenti.py` B2, `prove/news.py` le news, `prove/backtest.js` il banco (`--confronta` per la differenza con l'incertezza).
  Ha senso rifarla a fine stagione, non prima: con 12 giornate sotto 0,2-0,3 punti non si vede nulla.

## Migliorie approvate dal CEO (25/12/2026, pubblicate la sera stessa)
1. **Cambi di club a gennaio**: fatta. `aggiorna.py` registra in `listone.json` il cambio (`prima`) e chi lascia la Serie A (`via`);
   l'app usa il club di oggi per la prossima partita e quello di allora per le giornate passate; chi è andato via non viene proposto.
2. **Probabili fresche nell'ultima ora**: fatta. Negli ultimi 70 minuti prima della scadenza il giro leggero si rilancia da solo ogni 10
   minuti (job «ancora» di `probabili.yml`, ultimo controllo a 6 minuti). Senza Apps Script, nessuna autorizzazione. **Da guardare su
   GitHub alla prima giornata** (G17): la catena vera non si può provare dal PC.
3. **Avviso quando un titolare salta**: fatta. «Carnesecchi salta, dentro Sportiello» col motivo, anche se l'undici è già cambiato, e di
   nuovo a ogni ricaduta; gli stati stanno in `consigli.json` (`modulo`, `stati`), tenuti da `notifiche.js` solo fino alla scadenza.
4. **Chiusura di giornata in un giro solo**: fatta, `schiera.py --cosa-serve` e `--tutto` (PROCEDURE.md); primo uso vero con la G17.

Scartata dal CEO (25/12): elenco degli svincolati di gennaio; li vede già su Leghe, sarebbe una funzione temporanea.
**Come l'app presenta i consigli** (CEO: conta «quale giocatore mi propone e per quale motivo», non il fantavoto atteso). Scelto il Campo con
dentro «Testa a testa»; panchina «Chi entra, e per chi». Via libera al codice il 25/12 sera, giudizio definitivo provandola. Indicazioni del CEO:
- «nel campo metterei un font diverso e forse un colore diverso per staccare meglio tra il nome del giocatore e la scritta sotto»; «vorrei il
  campo un po' più figo da vedere anche con le magliette»; «le altre sezioni come base non mi sembrano male»; «ricordiamoci sempre di seguire
  lo stile che c'è attualmente nell'app». Tasto «Panchina» accanto a Campo e Lista: sì.
- Caratteri già nell'app; giallo e verde solo per gli stati; prato, luce, stoffa e ombre curati senza appesantire lo scorrimento (375x812).
- Avversario sul campo con la sigla. Motivi che si capiscono da soli: «tre voti sopra il 9», non «10, 9,5 e 10,5».
- Visto il Campo nuovo (25/12): «i riquadri sono troppo pesanti, bisogna un po' alleggerire la grafica e riportarla con lo stile liquid glass di
  prima». Quindi ogni riquadro usa il vetro dell'app (`--vetro-*`), mai placche nere piene; vale anche per testa a testa, panchina e scheda.
- Il motivo decisivo si vede subito. Bastoni-Kamara e Baturina-Bernardeschi verificati: il consiglio regge, modello non toccato. Se il titolare
  non gioca entra comunque la riserva, quindi conta chi rende di più quando gioca (su 8 giornate +1,02 punti [+0,37, +1,67] a scambio, n=370).
- Campo **approvato dal CEO il 26/12**: «si jarvis così va bene» (vale per la grafica, non per il push). Il campo è il metro delle altre schermate.
- **Pubblicata il 26/12** (CEO: «Si pubblica, poi la provo un po' e ti faccio sapere»): Campo, Lista, Panchina («Chi entra, e per chi»), Testa a testa, scheda del giocatore, avviso
  «X salta». Criteri approvati dal CEO in `criteri/giornata-viste.md`, copioni accanto. Grafica di prima: commit `7f489f5`.
- Come si legge: chi è a rischio ha pillola gialla e perché (`percheRischio`); l'indisponibile apre la stessa scheda degli altri (`vociKo`);
  il testo sul browser vale per ogni browser dell'iPhone (il CEO usa Chrome).
- **Seconda fetta della Giornata (dal parere del CEO del 26/12 sera, «mi piace e non ho visto bug»)**: via la Lista; carta «Schierala così» compatta e
  da toccare, attaccata al campo (dubbi e scelte vicine, la scelta cambia il campo e resta per lega); campo scuro «Nome sull'erba» senza riquadri;
  Panchina per reparto con avversario, casa o fuori e ▲●▼; via il riquadro grande del conto alla rovescia, il tasto del calendario in fondo. Il modulo
  compatto non si tocca. Criteri approvati `criteri/giornata-schierala.md`. **Fatta e unita in `main` locale (`4a3eca9`; ramo `giornata-risposta`,
  `_worktree/JARVIS-viste`)**: 686/686 e 49/49, 17 copioni, riletta da Neon e corretta; MANZO al primo giro bocciato (5 difetti, corretti), al secondo PROMOSSO con riserva (un testo su tre righe, poi corretto). Mai provati: rete spenta, scadenza passata (brief
  `claude-global/_ripresa-26-12/jarvis/ripresa/M-SCHIERALA.md`, foto e prove nella scratchpad), foto mandate al CEO il 26/12. **Online dal 26/12 sera, col sì del CEO.** Pubblicata in un commit solo, senza `criteri/giornata-schierala*`: quei copioni nominano giocatori delle rose, che nel repo pubblico stanno solo cifrate. Restano nella storia locale (`eaceeb3`): **mai un push diretto di `main` locale** finché non si decide dove tenerli. Dopo il suo ok:
  togliere, chiedendo, le quattro copie `_worktree/JARVIS-*`; poi P103 in una sessione nuova.
- Mai provati: iPhone vero; catena dell'ultima ora e chiusura di giornata (si guardano alla G17, 2-3 gennaio).
Da togliere quando si tocca la scheda Lega: «La forza delle rose, per fantamedia» (superata dalla classifica vera).

## Aperto
- Giornata, difetti minori lasciati da MANZO (promossa con riserva, 26/12): la scheda di una riserva non dice perché sta fuori (Palmisani «In
  panchina», «Titolare al 91%»); scorrendo la scheda la X esce dallo schermo ed è piccola (34 px), come prima in tutti i fogli dell'app.
- Sicurezza (revisione del 26/12: pubblicabile), rinforzi piccoli: `t.perc` forzato a numero in `style="width"`; `re.fullmatch` sulla data di
  rientro in `aggiorna.py`; `Object.hasOwn` nei lookup di `MAGLIE`; `err.message` con `textContent` in `carica()`.
- «Com'è andata» ricalcola il punteggio di Jarvis col modulo scelto adesso: cambiando modulo per la prossima cambia anche quello della giornata
  passata (visto da MANZO il 26/12, è così da prima). Da legare al modulo di allora.
- Sfida in tempo reale: mai visto se Leghe mostra la formazione avversaria **prima** della scadenza; guardarlo alla prossima.
- «Il tuo modo di scegliere» descrive soltanto; se farlo pesare sul consiglio lo decide l'utente. Soglie e frasi da rivedere ora che
  le giornate vere sono più di 6.
- Da una sessione cloud, vedere se fantacalcio.it si apre (domini aggiunti il 23/10); poi aggiornare CLAUDE.md e la skill `dubbio`.
- Grafica, difetti minori del 04/11: pallini della Rosa, bordi oro sui dubbi, proporzioni a 1280.
- Il segreto GitHub dell'archivio privato scade il 01/09/2027: rinnovarlo prima.
- Google AI Pro (sì dell'utente il 13/12, 0 € in più, niente dati sensibili): agente browser per importare le formazioni, mai aggirando
  accessi o controlli anti-bot; Deep Research e NotebookLM a mano; Apps Script come orologio per i feed pubblici.
- Fine stagione: la 2026-27 in `STAGIONI` di `storico.py`. Rose dopo la sosta e a gennaio.

## In produzione, da sapere
- I giri di GitHub partono meno del previsto; li sveglia la routine cloud «Jarvis: sveglia del giro leggero» (ogni ora, ramo
  `claude/sveglia`). In 2 giornate su 12 le probabili salvate erano comunque vecchie di circa 3 ore all'inizio delle partite.
- Dopo un `git pull` sempre `node scripts/lucchetto.js apri` prima di `chiudi`; dopo ogni import `chiudi` prima di `schiera.py`.
- Notifiche solo con Web Push: se smettono, si riattivano dalla campanella.
