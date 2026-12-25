# Stato dei lavori — JARVIS

Una pagina: com'è oggi, cosa è aperto. I diari e i piani chiusi sono in `STORIA.md` (in fondo quelli fino al 25/12/2026).

## Per il CEO
<!-- le legge il cruscotto: «- quando | cosa | spiegazione», parole semplici, la più vicina per prima; una cosa fatta si toglie -->
- Adesso | Le cinque migliorie di Jarvis | Scegliere quali costruire; la prima serve prima del 2 gennaio.
- 4 gennaio, dopo le partite | Dati di lega della prossima giornata | Risultati e formazioni delle due leghe.
- Più avanti | Ritocchi grafici | Uno stemma mancante e piccoli difetti.

## Prossimo
<!-- pannello «Punti aperti»: max 3 punti, una riga ciascuno; si aggiorna a fine sessione -->
Stato: attivo
1. **Dati di lega della G17** (si gioca il 2-3 gennaio): risultati e formazioni di entrambe le leghe
2. **Migliorie scelte dal CEO** tra le cinque proposte del 25/12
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

## Cinque proposte (25/12/2026: aspettano il sì del CEO, niente è costruito)
Due letture indipendenti (Opus e Neon) messe insieme; S = un pezzo, M = due o tre.
1. **Cambi di club a gennaio** (S, prima della G17). Oggi `aggiorna.py` aggiunge i giocatori nuovi ma non cambia mai il club di chi c'è
   già, e l'app legge il club dalle rose: chi si trasferisce prenderebbe partita e quote del club vecchio, chi va all'estero
   sembrerebbe schierabile.
2. **Probabili fresche nell'ultima ora** (S). Apps Script (già approvato il 13/12) come orologio al posto dei giri di GitHub: in 2 giornate
   su 12 l'ultima copia era di circa 3 ore prima.
3. **Avviso quando un titolare salta** (S). Oggi l'avviso parte solo per chi è ancora nell'undici consigliato: se Jarvis lo ha già tolto non
   dice niente, e chi torna in dubbio una seconda volta tace.
4. **Chiusura di giornata in un giro solo** (M). Classifica, risultati e formazioni di tutte e due le leghe con una conferma sola.
5. **Svincolati di gennaio** (M). Elenco dei liberi per ruolo e titolarità; serve solo se le leghe fanno il mercato di riparazione.
Da togliere: «La forza delle rose, per fantamedia» nella scheda Lega (media piatta di 25 giocatori, superata dalla classifica vera).

## Aperto
- Sfida in tempo reale: mai visto se Leghe mostra la formazione avversaria **prima** della scadenza; guardarlo alla prossima.
- «Il tuo modo di scegliere» descrive soltanto; se farlo pesare sul consiglio lo decide l'utente. Soglie e frasi da rivedere ora che
  le giornate vere sono più di 6.
- Da una sessione cloud, vedere se fantacalcio.it si apre (domini aggiunti il 23/10); poi aggiornare CLAUDE.md e la skill `dubbio`.
- Grafica, difetti minori del 04/11: pallini della Rosa, bordi oro sui dubbi, proporzioni a 1280.
- Il segreto GitHub dell'archivio privato scade il 01/09/2027: rinnovarlo prima.
- Google AI Pro (sì dell'utente il 13/12, 0 € in più, niente dati sensibili): agente browser per importare le formazioni, mai aggirando
  accessi o controlli anti-bot; Deep Research e NotebookLM a mano; Apps Script come orologio per i feed pubblici.
- `aggiorna.yml`: togliere il passo «Conserva i CSV delle quote» (la copia nell'archivio privato basta) e cancellare le copie già fatte.
- Fine stagione: la 2026-27 in `STAGIONI` di `storico.py`. Rose dopo la sosta e a gennaio.

## In produzione, da sapere
- I giri di GitHub partono meno del previsto; li sveglia la routine cloud «Jarvis: sveglia del giro leggero» (ogni ora, ramo
  `claude/sveglia`). In 2 giornate su 12 le probabili salvate erano comunque vecchie di circa 3 ore all'inizio delle partite.
- Dopo un `git pull` sempre `node scripts/lucchetto.js apri` prima di `chiudi`; dopo ogni import `chiudi` prima di `schiera.py`.
- Notifiche solo con Web Push: se smettono, si riattivano dalla campanella.
