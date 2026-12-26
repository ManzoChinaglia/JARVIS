Stato: APPROVATO (CEO, 26/12/2026: «I 6 controlli vanno bene»)
Data: 2026-12-26
Fetta: giornata-viste (scheda Giornata: Campo con «Testa a testa», Lista, Panchina, scheda del giocatore, avviso)

## Richieste del CEO, parola per parola
- R1: quello che conta è «quale giocatore mi propone e per quale motivo», non il fantavoto atteso.
- R2: «ricordiamoci sempre di seguire lo stile che c'è attualmente nell'app».
- R3: «i riquadri sono troppo pesanti, bisogna un po' alleggerire la grafica e riportarla con lo stile liquid glass di prima».
- R4: «nel campo metterei un font diverso e forse un colore diverso per staccare meglio tra il nome del giocatore e la scritta sotto».
- R5: motivi che si capiscono da soli: «tre voti sopra il 9», non «10, 9,5 e 10,5». Il motivo decisivo si vede subito.
- R6: tasto «Panchina» accanto a Campo e Lista: «sì». Campo (già fatto): «si jarvis così va bene».

Disegni scelti: Campo con dentro «Testa a testa»; panchina «Chi entra, e per chi»; scheda del giocatore che si apre col consiglio; avviso quando un titolare salta.

## Vale per ogni cattura di ogni copione
- `passi.jsonl`: nessun «non trovato» né «disattivato».
- `errori.txt`: nessun errore della pagina o della console (le richieste esterne bloccate non contano).
- Nel `.json` della cattura: niente `tagliati`, `sovrapposti`, `contrasto_basso`, scorrimento orizzontale.
- Nessun testo «undefined», «NaN», «null», «[object».
- La barra in basso («Giornata», «Rosa», «Stagione», «Lega») non nasconde l'ultimo contenuto a fine scorrimento.

## R1. Chi propone e perché
- **R1-B (copione 01).** Dato la Giornata a 375x812. Quando si apre. Allora il titolo dice in lettere quanti sono sicuri e quanti da guardare (o «Undici sicuri»); ogni maglia ha nome, sigla dell'avversario e sotto un motivo oppure un'etichetta di stato; nessun fantavoto atteso in vista.
- **R1-C1 (01, 04).** Dato il titolo «N sicuri, M da guardare». Quando si contano le etichette di dubbio sul campo e le linguette del «Testa a testa», anche dopo un cambio di modulo. Allora N+M fa 11, M coincide con entrambi i conteggi e nessuna linguetta è di un giocatore non in campo.
- **R1-C2 (07).** Dato la Panchina. Quando si scorre fino in fondo. Allora ogni carta «... per ...» ha chi entra, per chi e un motivo; chi entra non è fra gli undici del campo, chi esce sì; ogni riga dei reparti ha un motivo; chi è sotto «Fuori» dice perché e non compare né in campo né come sostituto. Se non serve nessuno il titolo è «Nessuno a rischio», senza carte vuote.
- **R1-C3 (08).** Dato la scheda di un giocatore. Quando si apre. Allora in cima c'è il consiglio («Gioca», «In dubbio, ma rischialo», «In panchina», «Primo a entrare» o «Fuori: ...») con una frase di motivo; «Come l'ha calcolato» è chiuso e il calcolo si vede solo dopo averlo toccato.
- **R1-C4 (12).** Dato la seconda lega (`?lega=qi`). Quando si aprono Campo e Panchina. Allora titolo, undici, motivi e carte sono di quella lega e nessun nome o avversario in testa resta della prima.

## R2. Lo stile dell'app
- **R2-B (02).** Dato la Giornata. Quando si passa fra «Campo», «Lista», «Panchina». Allora testata, tasto del modulo e i tre tasti sono uguali nelle tre viste, con gli stessi caratteri e la stessa barra in basso dell'app; una sola vista risulta selezionata.
- **R2-C1 (11).** A 1280x800, nelle tre viste, il contenuto non si stira in modo sproporzionato, maglie e testi restano vicini fra loro, niente si sovrappone.
- **R2-C2 (10).** A 320x690, nelle tre viste e nella scheda, tutti e tre i tasti stanno su una riga, nessun nome o motivo è troncato o sovrapposto, la «X» della scheda è raggiungibile.
- **R2-C3 (13).** Dato la Panchina aperta. Quando si va su «Rosa», «Stagione», «Lega» e si torna su «Giornata», due volte. Allora la Giornata si ripresenta intera, senza sezioni doppie né schede rimaste aperte, e la vista selezionata corrisponde al contenuto.
- **R2-C4 (05).** Dato la vista «Lista». Quando si cambia modulo. Allora resta la «Lista», aggiornata al nuovo modulo, con i reparti «Porta», «Difesa», «Centrocampo», «Attacco» e il numero di righe per reparto del modulo scelto.

## R3. Vetro leggero, riquadri non pesanti
- **R3-B (01, 07, 08).** Allora nelle foto i riquadri di testa a testa, panchina e scheda sono di vetro come quelli dell'app: si intravede lo sfondo, nessuna placca nera piena, bordi sottili.
- **R3-C1 (04).** Le tessere dei moduli sono chiuse in partenza; si aprono toccando il modulo, si richiudono ritoccandolo, senza restare sopra al campo; dopo la scelta si richiudono.
- **R3-C2 (08, 09).** Scheda aperta, chiusa, riaperta e richiusa: un solo velo, mai due schede impilate; alla chiusura si torna alla stessa vista e alla stessa posizione, senza sfondo scurito residuo e con i tasti che rispondono.
- **R3-C3 (03).** Tocchi ripetuti sullo stesso tasto («Panchina» tre volte, «Campo» tre volte, modulo quattro volte): niente contenuti duplicati, vuoti o più pesanti (riquadri sovrapposti).
- **R3-C4 (07).** Nella Panchina lunga, scorrendo su e giù, i testi restano leggibili sul vetro e passano puliti sotto la barra in basso.

## R4. Nome e scritta sotto
- **R4-B (01).** Allora nel campo il nome ha carattere, peso e colore chiaramente diversi dalla riga del motivo; le etichette di stato sono gialle o verdi, il resto no.
- **R4-C1 (10).** A 320x690 con quattro giocatori in riga, i nomi lunghi stanno nella loro targa senza tagli e il motivo va a capo senza toccare il vicino o la maglia sotto.
- **R4-C2 (04).** Con un altro modulo (righe da quattro o cinque) la stessa gerarchia resta e niente si sovrappone.
- **R4-C3 (12).** Con la seconda lega (altri nomi, altre lunghezze) lo stesso.

## R5. Motivi chiari, quello decisivo subito
- **R5-B (01).** Dato il «Testa a testa». Allora SUBITO sotto le due maglie («in campo» / «in panchina») ci sono titolo e frase col motivo, e le righe di confronto vengono dopo.
- **R5-C1 (06).** Quando si toccano le altre linguette, avanti e indietro. Allora maglie, nomi, titolo, frase e righe cambiano insieme (nessun testo del confronto precedente), il titolo nomina uno dei due e la linguetta attiva è una sola.
- **R5-C2 (01, 07).** Nessun motivo è un elenco di numeri (es. «10, 9,5 e 10,5»), una sigla o un valore interno; si capisce leggendolo da solo.
- **R5-C3 (01, 07, 08).** Nessun motivo o frase è tronco (puntini, parola a metà), ripetuto due volte o in disaccordo con l'etichetta (es. «sicuro» per chi è «in dubbio»).
- **R5-C4 (06, 08).** Dati mancanti nelle righe di confronto (voto non preso) mostrano «-», mai zero inventato o casella rotta.

## R6. Tasto «Panchina», Campo com'è
- **R6-B (02).** Toccando «Panchina» compare «Chi entra, e per chi» (o «Nessuno a rischio»); «Campo» riporta il campo com'era.
- **R6-C1 (02).** Giro Campo, Lista, Panchina, Campo, Lista, Campo: ogni ritorno mostra lo stesso contenuto della prima volta.
- **R6-C2 (02, 03).** Cambiando vista i tre tasti e il tasto del modulo non si spostano (stessa posizione nelle foto) e la pagina non salta.
- **R6-C3 (14).** La foto presa subito all'apertura e quella dopo 4 secondi, e quella dopo ricarica: testata, titolo e tasti nella stessa posizione; niente compare sopra spingendo giù il campo.
- **R6-C4 (05).** Cambio di modulo dalla Lista e ritorno al «Campo»: il campo mostra il nuovo modulo e il titolo corrisponde.

## Copertura che il collaudo deve raggiungere
Campo, «Testa a testa» con almeno due linguette, Lista, Panchina fino a «Fuori», scheda aperta con «Come l'ha calcolato», tessere dei moduli, seconda lega, 320x690, 375x812, 1280x800.

## Copertura che il pilota non raggiunge (la coprono prove/app.js)
- Titolare che salta: avviso «... salta, dentro ...» col motivo, sopra ai tasti; compare anche se l'undici è già cambiato e di nuovo a ogni ricaduta; la riserva porta «entra lui»; due salti insieme.
- Titolo «Undici sicuri» senza «Testa a testa»; «Nessuno a rischio» in Panchina; sezione «Fuori» vuota.
- Dati mancanti o vuoti: nessuna statistica, nessun motivo, avversario ignoto, panchina senza sostituto per un ruolo; niente dati inventati.
- Dati che arrivano tardi (il pilota non ritarda i file statici; il copione 14 è solo un controllo parziale).
- Tutti e sette i moduli; scheda in ognuno dei cinque consigli.

## Da giudicare all'utente
- Se il vetro è «leggero» quanto prima e se lo stile è quello dell'app.
- Se nome e motivo si staccano abbastanza; se prato e maglie sono «più fighi».
- Se i motivi convincono e si capiscono al primo sguardo.
- Scorrimento e peso sull'iPhone vero.

## Dubbi sulle etichette e sui copioni
- «4-3-3» è il modulo dei disegni: se i dati ne propongono un altro, il tocco risulta «non trovato».
- Linguette del testa a testa (06) e apertura scheda (08, 09, 10) si toccano a coordinate, perché i nomi cambiano coi dati: coordinate stimate dai disegni, da verificare sulle foto. Se mancano il bersaglio è il copione a doversi chiarire, non il criterio.
- La chiusura della scheda è scritta come «Chiudi» (nel disegno c'è solo la «X»).
- Il disegno del testa a testa mette la frase in fondo; vale la richiesta: subito sotto le maglie.
