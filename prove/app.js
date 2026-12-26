// Prova dell'app: script estratto da index.html, finto DOM, fetch che legge
// da disco, orologio finto. Uso: node prove/app.js
process.env.TZ = 'Europe/Rome';   // la scadenza dipende dall'ora legale italiana
const fs = require('fs'), path = require('path'), vm = require('vm');
const REPO = process.argv[2] || path.join(__dirname, '..');
const html = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
const codice = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];

let esiti = 0, falliti = 0;
function verifica(nome, cond, dettaglio) {
  esiti++;
  if (!cond) falliti++;
  console.log((cond ? '  ok   ' : '  NO   ') + nome + (dettaglio !== undefined ? '  →  ' + dettaglio : ''));
}
const circa = (a, b) => Math.abs(a - b) < 1e-9;
// avversario della giornata 1 preso dai dati: i nomi delle squadre possono cambiare
const BASE0 = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'base.json'), 'utf8'));
const AVV1 = BASE0.g[0][3].map(([a, b]) => a === BASE0.me ? b : b === BASE0.me ? a : null).find(Boolean);

// dati: file di dati/ da sostituire con un oggetto finto, o con null per "assente"
// orari.json e infortuni.json veri vengono "aggiornati" al giorno simulato, così
// l'avviso dei dati vecchi non dipende dal giorno in cui si lanciano le prove
// memoria: il localStorage finto, da passare uguale per simulare la riapertura dell'app
async function avvia({ adesso, senzaOrari = false, dati = {}, search = '', sr, memoria = {}, nav, attendi = true }) {
  // senza dirlo, l'app parte senza il modello (dati/modello.json): le prove del calcolo di
  // prima restano quelle; il modello ha la sua sezione (32)
  // lucchetto non vero (sul PC c'è): le prove partono in chiaro; il
  // lucchetto ha la sua sezione (34)
  // e senza la formazione schierata vera (dati/formazioni.json): il giudizio «rivelato» ha la sua (35)
  dati = Object.assign({ 'modello.json': null, 'lucchetto.json': null, 'formazioni.json': null, 'quote.json': null, 'news.json': null }, dati);
  const RealDate = Date;
  const fisso = new RealDate(adesso).getTime();
  class FintaData extends RealDate {
    constructor(...a) { a.length ? super(...a) : super(fisso); }
    static now() { return fisso; }
  }
  const el = {};
  const nodo = id => el[id] || (el[id] = {
    id, textContent: '', innerHTML: '', value: '', style: {}, dataset: {}, hidden: false, attrs: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
                 toggle(c, v) { (v === undefined ? !this._s.has(c) : v) ? this._s.add(c) : this._s.delete(c); },
                 contains(c) { return this._s.has(c); } },
    addEventListener() {}, click() {}, focus() {}, blur() {}, querySelectorAll: () => [],
    offsetHeight: 0, getBoundingClientRect() { return { top: 0, bottom: 0 }; }
  });
  const vb = ['campo', 'panchina'].map(v => {
    const b = nodo('_vb_' + v); b.dataset.vista = v; return b;
  });
  const ctx = {
    Date: FintaData, console, URLSearchParams, Promise, Object, String, Math, Set, JSON,
    setInterval() {}, clearTimeout() {}, webkitSpeechRecognition: sr,
    scrollY: 0,
    scrollBy(x, y) { const dy = typeof x === 'object' ? (x.top || 0) : (y || 0); ctx.scrollY = Math.max(0, ctx.scrollY + dy); },
    scrollTo(x, y) { ctx.scrollY = Math.max(0, typeof x === 'object' ? (x.top || 0) : (y || 0)); },
    // solo l'attesa massima del listone (8 s) scatta davvero, subito
    setTimeout: (f, ms) => ms === 8000 ? setTimeout(f, 10) : 0,
    // il lavoro rimandato dopo il primo disegno (dopoIlPrimoDisegno) qui parte subito: il
    // setTimeout finto non esegue nulla, e senza questo il lavoro rimandato non verrebbe mai fatto
    requestIdleCallback: f => { f(); return 0; },
    localStorage: { getItem: k => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = String(v); } },
    location: { search, host: 'manzochinaglia.github.io', pathname: '/JARVIS/' },
    document: {
      documentElement: { style: { _p: {}, setProperty(k, v) { this._p[k] = String(v); }, getPropertyValue(k) { return this._p[k] || ''; } } },
      getElementById: nodo,
      querySelector: sel => sel === '#dietro g' ? nodo('_dietro_g') : nodo('_q'),
      querySelectorAll: sel => sel === '#viste button' ? vb : []
    },
    fetch: async url => {
      const f = url.split('?')[0], nome = f.replace(/^dati\//, '');
      if (senzaOrari && nome === 'orari.json') return { ok: false, status: 404 };
      if (nome === 'titolari-storico.json' && !(nome in dati)) return { ok: false, status: 404 };   // i dati veri cambiano ogni giornata
      if (nome === 'listone.json' && !(nome in dati)) return { ok: false, status: 404 };   // il listone vero cambia col mercato
      if (nome in dati) {
        const v = dati[nome];
        if (v === 'lento') return new Promise(() => {});
        return v === null ? { ok: false, status: 404 }
                          : { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(v)) };
      }
      const p = path.join(REPO, f);
      if (!fs.existsSync(p)) return { ok: false, status: 404 };
      const testo = fs.readFileSync(p, 'utf8');
      if (nome === 'orari.json' || nome === 'infortuni.json') {
        const o = JSON.parse(testo);
        o.aggiornato = new RealDate(fisso).toISOString();
        return { ok: true, status: 200, json: async () => o };
      }
      return { ok: true, status: 200, json: async () => JSON.parse(testo) };
    }
  };
  if (nav) ctx.navigator = nav;          // un iPhone finto, per il numero sull'icona
  Object.assign(ctx, { Response, TextDecoder });
  Object.assign(ctx, { TextEncoder, atob, btoa, crypto: require('crypto').webcrypto });   // per il lucchetto
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(codice + '\n;globalThis.__t={get D(){return D},get mia(){return mia},get PESI(){return PESI},' +
    'get players(){return players},get STIME(){return STIME},get CALCOLO_VECCHIO(){return CALCOLO_VECCHIO},' +
    'set CALCOLO_VECCHIO(v){CALCOLO_VECCHIO=v},attesoModello,cartaAtteso,get sblocca(){return sblocca},golDa,probabilitaSfida,suggerimentoSfida,totaliSquadra,esitoSfida,punteggioVecchio,contestoModello,avvisi,apriAvvisi,renderGiornata,' +
    'moduliSchierabili,mancaModulo,avvisoModuli,prossima,scadenza,orario,undici,quando,titolarita,forza,punteggio,avversarioClub,fmStimata,disponibile,panchina,' +
    'apriGiocatore,chiudiFogli,saltiAttivi,undiciConsiglio:typeof undiciConsiglio==="function"?undiciConsiglio:null,posizione,MAGLIE,undiciDi,avvisoPortiere,conModificatore,renderDifesa,bonusModificatore,modificatoreAtteso,votoAtteso,campioneVoti,campioneFantavoti,partitaCondivisa,esitoPartita,quotePartita,cento3,coloreClub,luceClub,esitiQuando,renderQuando,bloccoDifensivo,combinazioni,stimaVoti,arrotondaVoto,sfidaDati,dossierDi,pulito,stemma,coloreSquadra,oraPartita,comeAndata,apriComeAndata,chiudiSovra,stagione,renderStagione,apriProduttori,apriUndiciGiornata,scegliGiornata,MODULI,totaleModulo,moduloConsigliato,scegliModulo,get modulo(){return modulo},accuratezzaConsiglio,prossimi3,forma,movimentoLega,risultatoLega,forfaitLega,contributi,puntiUndici,scelte,apriScelte,get ME(){return ME},votoDi,golSubiti,aggiorna,andamento,clubA,probInviolata,bonusImbattuto,motivoCampo,cambiDi,confronto,chiEntra,conArticolo,magliaGrande,maglia,finalePartita,dubbioGiornata,get LEGA(){return LEGA},' +
    'titoloUndici:typeof titoloUndici==="function"?titoloUndici:null,rigaVista:typeof rigaVista==="function"?rigaVista:null,scegliVista:typeof scegliVista==="function"?scegliVista:null,toggleModuli:typeof toggleModuli==="function"?toggleModuli:null,' +
    'boxConfronto:typeof boxConfronto==="function"?boxConfronto:null,renderTesta:typeof renderTesta==="function"?renderTesta:null,scegliTesta:typeof scegliTesta==="function"?scegliTesta:null,' +
    'percheResta,' +
    'percheRischio:typeof percheRischio==="function"?percheRischio:null,alPerc:typeof alPerc==="function"?alPerc:null,vociKo:typeof vociKo==="function"?vociKo:null,cella:typeof cella==="function"?cella:null,postoVuoto:typeof postoVuoto==="function"?postoVuoto:null,' +
    'get testaId(){return typeof testaId!=="undefined"?testaId:null},' +
    'get vistaGiornata(){return typeof vistaGiornata!=="undefined"?vistaGiornata:null},get moduliAperti(){return typeof moduliAperti!=="undefined"?moduliAperti:null}};', ctx);
  await new Promise(r => setTimeout(r, 50));
  if (attendi && el['ics'] === undefined) throw new Error('avvio fallito: ' + (el['_q'] || {}).innerHTML);
  return { t: ctx.__t, el, doc: ctx.document, win: ctx };
}

(async () => {
  // Giornata 5 di Serie A: primo anticipo Monza-Sassuolo, ven 18/9 18:45 UTC = 20:45 in Italia
  console.log('\n1. Domenica 13 settembre, mezzogiorno');
  let { t, el, doc } = await avvia({ adesso: '2026-09-13T12:00:00+02:00' });
  let g = t.prossima();
  verifica('giornata di lega 1 (Serie A 5)', g[0] === 1 && g[1] === 5, 'G' + g[0] + ' / SA ' + g[1]);
  verifica('scadenza ven 18 set 20:30 ora italiana', t.scadenza(g).toISOString() === '2026-09-18T18:30:00.000Z', t.quando(t.scadenza(g)));
  const u = t.undici(g), n = u.P.length + u.D.length + u.C.length + u.A.length;
  verifica('undici completo, difesa a 4', n === 11 && u.D.length === 4, n + ' giocatori, ' + u.D.length + ' difensori');
  verifica('date dei dati leggibili in intestazione', !/Invalid/.test(el.stamp.textContent), el.stamp.textContent);
  verifica('link per iscriversi al calendario', el.ics.href === 'webcal://manzochinaglia.github.io/JARVIS/dati/jarvis.ics', el.ics.href);

  console.log('\n2. Venerdì 18 settembre, 20:00 (mezz\'ora alla scadenza)');
  ({ t, el } = await avvia({ adesso: '2026-09-18T20:00:00+02:00' }));
  verifica('scadenza ancora aperta a mezz\'ora', t.scadenza(t.prossima()) - new Date('2026-09-18T20:00:00+02:00') === 1800000);

  console.log('\n3. Venerdì 18 settembre, 20:31 (scaduta, giornata in corso)');
  ({ t, el } = await avvia({ adesso: '2026-09-18T20:31:00+02:00' }));
  g = t.prossima();
  verifica('resta la giornata 1', g[0] === 1, 'G' + g[0]);

  // ultima partita della SA 5: Milan-Lecce dom 20/9 18:45 UTC; la giornata cambia 2 ore dopo
  console.log('\n4. Cambio di giornata attorno all\'ultima partita');
  ({ t } = await avvia({ adesso: '2026-09-20T22:40:00+02:00' }));
  verifica('alle 22:40 di domenica è ancora la giornata 1', t.prossima()[0] === 1, 'G' + t.prossima()[0]);
  ({ t, el } = await avvia({ adesso: '2026-09-20T22:50:00+02:00' }));
  g = t.prossima();
  verifica('alle 22:50 passa alla giornata 2 (Serie A 6)', g[0] === 2 && g[1] === 6, 'G' + g[0] + ' / SA ' + g[1]);
  verifica('scadenza G2 sab 10 ott 14:45', t.scadenza(g).toISOString() === '2026-10-10T12:45:00.000Z', t.quando(t.scadenza(g)));

  // SA 9 infrasettimanale, dopo il ritorno all'ora solare (25 ottobre)
  console.log('\n5. Turno infrasettimanale dopo il cambio d\'ora');
  ({ t } = await avvia({ adesso: '2026-10-26T09:00:00+01:00' }));
  g = t.prossima();
  verifica('giornata di lega 5 (Serie A 9)', g[0] === 5 && g[1] === 9, 'G' + g[0] + ' / SA ' + g[1]);
  verifica('scadenza mar 27 ott 18:15 (ora solare)', t.scadenza(g).toISOString() === '2026-10-27T17:15:00.000Z', t.quando(t.scadenza(g)));

  console.log('\n6. Giornata senza orari ufficiali (Serie A 13)');
  const g13 = (await avvia({ adesso: '2026-09-13T12:00:00+02:00' })).t.D.g.find(x => x[1] === 13);
  // orari finti: la Serie A 13 senza orario ufficiale (nei dati veri ormai ce l'ha, e la prova non deve dipendere dal giorno)
  const orari13 = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'orari.json'), 'utf8'));
  orari13.giornate['13'] = Object.assign({}, orari13.giornate['13'], { ufficiale: false });
  const adesso13 = new Date(g13[2] + 'T09:00:00+01:00').getTime() - 5 * 86400000;
  orari13.aggiornato = new Date(adesso13).toISOString();
  ({ t, el } = await avvia({ adesso: adesso13, dati: { 'orari.json': orari13 } }));
  g = t.prossima();
  verifica('è la giornata con la Serie A 13', g[1] === 13, 'G' + g[0] + ' / SA ' + g[1]);
  verifica('nessuna scadenza inventata', t.scadenza(g) === null);

  console.log('\n7. orari.json assente');
  ({ t, el } = await avvia({ adesso: '2026-09-13T12:00:00+02:00', senzaOrari: true }));
  verifica('l\'app parte comunque', !!t.D && t.mia.length === 25, t.mia.length + ' giocatori in rosa');
  verifica('nessuna scadenza inventata', t.scadenza(t.prossima()) === null);
  verifica('giornata dal calendario', t.prossima()[0] === 1, 'G' + t.prossima()[0]);

  // da qui dati finti: i risultati non devono dipendere dal giorno in cui si prova
  const base = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'base.json'), 'utf8'));
  const clubs = [...new Set(base.p.map(a => a[2]))];
  const [d1, d2, d3] = base.p.filter(a => a[4] === base.me && a[3] === 'D').map(a => a[0]);
  const P = id => t.mia.find(p => p.id === id);
  const cognomeDi = p => p.nome.replace(/\s+\S{1,3}\.$/, '');
  const prob5 = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: 5, squadre: clubs,
                  titolari: { [d1]: 95 }, panchina: { [d2]: 40 } };
  const giovedi = '2026-09-17T12:00:00+02:00';

  console.log('\n8. Probabili della giornata giusta');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': prob5, 'squadre.json': null, 'infortuni.json': null } }));
  g = t.prossima();
  let x = t.titolarita(P(d1), g);
  verifica('titolare al 95%', x && x.stato === 't' && x.perc === 95, JSON.stringify(x));
  x = t.titolarita(P(d2), g);
  verifica('in panchina', x && x.stato === 'c', JSON.stringify(x));
  x = t.titolarita(P(d3), g);
  verifica('squadra pubblicata, giocatore assente: 0%', x && x.stato === 'r' && x.perc === 0, JSON.stringify(x));
  verifica('titolare al 95% vale +1,12', circa(t.punteggio(P(d1), g) - t.fmStimata(P(d1)), 1.12), (t.punteggio(P(d1), g) - t.fmStimata(P(d1))).toFixed(2));
  verifica('fuori dalle probabili vale −0,40', circa(t.punteggio(P(d3), g) - t.fmStimata(P(d3)), -0.4), (t.punteggio(P(d3), g) - t.fmStimata(P(d3))).toFixed(2));
  verifica('la rosa mostra la percentuale', el.rosa.innerHTML.includes('titolare 95%'));
  verifica('intestazione', /probabili del/.test(el.stamp.textContent), el.stamp.textContent);

  console.log('\n9. Probabili di un\'altra giornata, o nel vecchio formato');
  for (const [nome, file] of [['giornata 4', { ...prob5, giornata: 4 }],
                              ['vecchio formato', { aggiornato: '2026-09-13T00:00:00+00:00', stato: { [d1]: 't' } }]]) {
    ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': file, 'squadre.json': null } }));
    g = t.prossima();
    verifica(nome + ': nessuna titolarità inventata', t.mia.every(p => t.titolarita(p, g) === null));
    verifica(nome + ': punteggio = fantamedia stimata', t.mia.every(p => t.punteggio(p, g) === t.fmStimata(p)));
    verifica(nome + ': intestazione', /probabili non ancora uscite/.test(el.stamp.textContent), el.stamp.textContent);
  }

  console.log('\n10. Forza dell\'avversario');
  // tutte le squadre nella media: 1 gol fatto e 1 subito a partita, in entrambi gli anni
  const squadre = {};
  clubs.forEach(c => squadre[c] = { attuale: { casa: [2, 2, 2, 1], fuori: [2, 2, 2, 1] },
                                    precedente: { casa: [19, 19, 19, 5], fuori: [19, 19, 19, 5] } });
  const sq = { aggiornato: '2026-09-17T09:30:00+00:00', squadre,
               campionato_precedente: { casa: [190, 190, 190, 50], fuori: [190, 190, 190, 50] } };
  const senzaTit = { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': sq };
  ({ t, el } = await avvia({ adesso: giovedi, dati: senzaTit }));
  g = t.prossima();
  const att = t.mia.find(p => p.ruolo === 'A');
  const avvD = t.avversarioClub(P(d1).club, g[1]), avvA = t.avversarioClub(att.club, g[1]);
  // senza probabili la titolarità si stima dalle presenze: la si toglie per isolare l'avversario
  const tit = p => { const y = t.titolarita(p, g); return y ? -0.4 + 1.6 * y.perc / 100 : 0; };
  const base1 = p => t.fmStimata(p) + tit(p);
  verifica('avversario nella media: nessun effetto', circa(t.forza(P(d1), g).delta, 0) && circa(t.punteggio(P(d1), g), base1(P(d1))));
  // avversario che segna tanto e non subisce: 4 partite quest'anno, quindi 40% quest'anno e 60% l'anno scorso
  const forte = { attuale: { casa: [2, 6, 0, 2], fuori: [2, 6, 0, 2] },
                  precedente: { casa: [19, 38, 19, 5], fuori: [19, 38, 19, 5] }, modulo: '4-3-3' };
  squadre[avvD.avv] = forte; squadre[avvA.avv] = forte;
  ({ t, el } = await avvia({ adesso: giovedi, dati: senzaTit }));
  let f = t.forza(P(d1), g);
  verifica('difensore: l\'avversario segna 0,4·3 + 0,6·2 = 2,4', circa(f.val, 2.4), f.val);
  verifica('difensore: 0,8 · (1 − 2,4) = −1,12', circa(t.punteggio(P(d1), g) - base1(P(d1)), -1.12), (t.punteggio(P(d1), g) - base1(P(d1))).toFixed(2));
  verifica('campo dell\'avversario', f.campo === (avvD.casa ? 'fuori' : 'casa'), f.campo + (avvD.casa ? ' (noi in casa)' : ' (noi fuori)'));
  f = t.forza(att, g);
  verifica('attaccante: l\'avversario subisce 0,4·0 + 0,6·1 = 0,6', circa(f.val, 0.6), f.val);
  verifica('attaccante: 0,8 · (0,6 − 1) = −0,32', circa(t.punteggio(att, g) - base1(att), -0.32), (t.punteggio(att, g) - base1(att)).toFixed(2));
  verifica('motivo leggibile nella rosa', el.rosa.innerHTML.includes(avvD.avv + ' (4-3-3) segna 2,4 gol a partita'), avvD.avv);
  squadre[avvD.avv] = { ...forte, attuale: { casa: [5, 15, 0, 5], fuori: [5, 15, 0, 5] } };
  ({ t } = await avvia({ adesso: giovedi, dati: senzaTit }));
  verifica('dalla decima partita conta solo quest\'anno', circa(t.forza(P(d1), g).val, 3), t.forza(P(d1), g).val);
  squadre[avvD.avv] = { ...forte, neopromossa: true };
  ({ t, el } = await avvia({ adesso: giovedi, dati: senzaTit }));
  verifica('neopromossa segnalata come stima', el.rosa.innerHTML.includes('neopromossa, stima'));

  console.log('\n10bis. Presenze finché non escono le probabili');
  const uniformi = {};
  clubs.forEach(c => uniformi[c] = { attuale: { casa: [2, 2, 2, 1], fuori: [2, 2, 2, 1] },
                                     precedente: { casa: [19, 19, 19, 5], fuori: [19, 19, 19, 5] } });
  const sq2 = { ...sq, squadre: uniformi };
  // statistiche finte (01/12/2026): con quelle vere del giorno la rosa può non avere nessuno a 3 partite
  const stat10 = {};
  base.p.forEach(a => { stat10[a[0]] = [a[7], a[8], a[9], a[6]]; });
  for (let k = 0; k < 400; k++) stat10[900000 + k] = [0, 0, 0, 1];
  const mieiMovimento = base.p.filter(a => a[4] === base.me && a[3] !== 'P');
  stat10[mieiMovimento[0][0]] = [3, 6, 6.5, mieiMovimento[0][6]];
  stat10[mieiMovimento[1][0]] = [0, 0, 0, mieiMovimento[1][6]];
  const st10 = { aggiornato: '2026-09-17T08:00:00+00:00', giocatori: stat10 };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': sq2, 'statistiche.json': st10 } }));
  g = t.prossima();
  const reg = t.mia.find(p => p.pgv === 3), zero = t.mia.find(p => p.pgv === 0 && p.ruolo !== 'P');
  x = t.titolarita(reg, g);
  verifica('3 partite su 4: presenze al 75%', x && x.stato === 's' && x.perc === 75, JSON.stringify(x));
  verifica('vale come titolarità al 75%: +0,80', circa(t.punteggio(reg, g) - t.fmStimata(reg), 0.8), (t.punteggio(reg, g) - t.fmStimata(reg)).toFixed(2));
  if (zero) {
    x = t.titolarita(zero, g);
    verifica('0 partite su 4: pesa come fuori dalle probabili', x && x.perc === 0 && circa(t.punteggio(zero, g) - t.fmStimata(zero), -0.4),
             zero.nome + ' ' + JSON.stringify(x));
  }
  verifica('la rosa mostra le presenze', el.rosa.innerHTML.includes('presenze 3/4'));
  ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': prob5, 'infortuni.json': null, 'squadre.json': sq2 } }));
  verifica('uscite le probabili, contano solo quelle', t.mia.every(p => t.titolarita(p, g).stato !== 's'));
  ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': { ...prob5, squadre: [] }, 'infortuni.json': null, 'squadre.json': sq2 } }));
  verifica('squadra non ancora pubblicata: si resta sulle presenze', t.mia.every(p => t.titolarita(p, g).stato === 's'));

  console.log('\n10ter. Titolarità senza probabili: dalle probabili passate e dai posti del modulo');
  // d1 titolare al 90% nelle ultime due probabili, d2 in panchina al 50% (la più vecchia pesa meno: 3·90 + 2·90 su 5)
  const club1 = P(d1).club;
  const storicoFinto = { aggiornato: '2026-09-17T09:30:00+00:00', giornate: {
    3: { squadre: clubs, t: { [d1]: 90 }, p: { [d2]: 50 } }, 4: { squadre: clubs, t: { [d1]: 90 }, p: { [d2]: 50 } } } };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': null, 'titolari-storico.json': storicoFinto } }));
  g = t.prossima();
  x = t.titolarita(P(d1), g);
  verifica('titolare nelle ultime probabili: 90%, stima dallo storico', x && x.stato === 's' && x.storico === 2 && x.perc === 90, JSON.stringify(x));
  x = t.titolarita(P(d2), g);
  verifica('in panchina al 50%', x && x.perc === 50 && x.storico === 2, JSON.stringify(x));
  x = t.titolarita(P(d3), g);
  verifica('squadra pubblicata e giocatore assente: 0%', x && x.perc === 0, JSON.stringify(x));
  verifica('la rosa lo dice', el.rosa.innerHTML.includes('ultime probabili 90%'));
  // una giornata non ancora giocata non conta, e una squadra mai pubblicata resta sulle presenze
  const storicoFuturo = { giornate: { 5: storicoFinto.giornate[3], 6: { squadre: [], t: {}, p: {} } } };
  ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': sq2, 'titolari-storico.json': storicoFuturo, 'statistiche.json': st10 } }));
  x = t.titolarita(t.mia.find(p => p.pgv === 3), g);
  verifica('storico della giornata stessa o dopo: si resta sulle presenze', x && x.storico === undefined && x.perc === 75, JSON.stringify(x));
  // ballottaggi: tre attaccanti della stessa squadra al 100% e il 4-3-3 abituale (3 posti) → 300 su 3 posti, nessun tetto
  // con quattro al 100% il tetto è 3/4 = 75% ciascuno
  const attaccanti = t.players.filter(p => p.club === club1 && p.ruolo === 'A').slice(0, 4).map(p => p.id);
  if (attaccanti.length === 4) {
    const quattro = { giornate: { 4: { squadre: clubs, t: Object.fromEntries(attaccanti.map(i => [i, 100])), p: {} } } };
    const sq3 = { ...sq2, squadre: { ...uniformi, [club1]: { ...uniformi[club1], modulo: '4-3-3' } } };
    ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': sq3, 'titolari-storico.json': quattro } }));
    x = t.titolarita(t.players.find(p => p.id === attaccanti[0]), g);
    verifica('4 attaccanti al 100% per 3 posti: 75% ciascuno', x && x.perc === 75, JSON.stringify(x));
    const tre = { giornate: { 4: { squadre: clubs, t: Object.fromEntries(attaccanti.slice(0, 3).map(i => [i, 100])), p: {} } } };
    ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': sq3, 'titolari-storico.json': tre } }));
    x = t.titolarita(t.players.find(p => p.id === attaccanti[0]), g);
    verifica('3 attaccanti al 100% per 3 posti: restano al 100%', x && x.perc === 100, JSON.stringify(x));
  }

  console.log('\n11. Senza squadre.json');
  ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'squadre.json': null } }));
  g = t.prossima();
  verifica('nessuna forza inventata', t.mia.every(p => t.forza(p, g) === null));
  verifica('undici completo lo stesso', Object.values(t.undici(g)).flat().length === 11);

  console.log('\n11bis. Fantamedia stimata con poche partite');
  // sui dati di base.json: le statistiche del giorno si provano a parte (11quinquies)
  ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'squadre.json': null, 'statistiche.json': null } }));
  // retta fantamedia ~ quotazione per ruolo, pesata per partite: ricalcolata qui da zero
  const retta = r => {
    const gg = base.p.filter(a => a[3] === r && a[7] > 0), W = gg.reduce((s, a) => s + a[7], 0);
    const mq = gg.reduce((s, a) => s + a[7] * a[6], 0) / W, mf = gg.reduce((s, a) => s + a[7] * a[9], 0) / W;
    const b = Math.max(0, gg.reduce((s, a) => s + a[7] * (a[6] - mq) * (a[9] - mf), 0) /
                          gg.reduce((s, a) => s + a[7] * (a[6] - mq) ** 2, 0));
    return { a: mf - b * mq, b };
  };
  const R = { P: retta('P'), D: retta('D'), C: retta('C'), A: retta('A') };
  const attesa = a => (a[7] * a[9] + 5 * (R[a[3]].a + R[a[3]].b * a[6])) / (a[7] + 5);
  verifica('stessa stima calcolata da zero, per tutti i giocatori delle rose',
           base.p.every(a => circa(t.fmStimata(t.players.find(p => p.id === a[0])), attesa(a))), base.p.length + ' giocatori');
  const mai = t.players.filter(p => p.pgv === 0);
  verifica('chi non ha ancora giocato non vale 0', mai.every(p => t.fmStimata(p) > 3),
           mai.slice(0, 3).map(p => p.nome + ' ' + t.fmStimata(p).toFixed(2)).join(', '));
  verifica('pendenza della quotazione mai negativa', Object.values(t.STIME).every(s => s && s.b >= 0));
  const alto = t.mia.filter(p => p.pgv <= 1 && p.ruolo === 'A').sort((a, b) => b.quot - a.quot);
  if (alto.length > 1) verifica('a parità di partite conta la quotazione', t.fmStimata(alto[0]) > t.fmStimata(alto[alto.length - 1]) ||
                                alto[0].fm < alto[alto.length - 1].fm, alto.map(p => p.nome + ' q' + p.quot + ' ' + t.fmStimata(p).toFixed(2)).join(', '));

  console.log('\n11ter. Squalificati e dati vecchi');
  const indisp5 = { aggiornato: '2026-09-15T09:00:00+00:00', giornata: 5, squadre: [], titolari: {}, panchina: {},
                    indisponibili: { [d1]: { motivo: 'Squalificato' }, [d2]: { motivo: 'Infortunato', fino: '28/10' } } };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': indisp5, 'squadre.json': null, 'infortuni.json': null } }));
  g = t.prossima();
  verifica('lo squalificato non è disponibile e non entra nell\'undici', !t.disponibile(P(d1), g[2])
           && !Object.values(t.undici(g)).flat().includes(P(d1)));
  verifica('motivo nella rosa', el.rosa.innerHTML.includes('Squalificato, salta questa giornata'));
  verifica('infortunato dalla pagina di giornata, con la data', el.rosa.innerHTML.includes('Infortunato fino al 28/10'));
  verifica('«Fuori» con due o più: in Panchina le righe attenuate con data-id, senza data-ko-id',
           el.kobox === undefined && !/id="kobox"/.test(html)
           && el.panchina.innerHTML.includes('Fuori')
           && (el.panchina.innerHTML.match(/class="gv-riga pc-fuori" data-id="/g) || []).length === t.mia.filter(p => !t.disponibile(p, g[2])).length
           && !/data-ko-id|data-ko-tutti/.test(el.panchina.innerHTML));
  t.apriGiocatore(d1);
  const sko1 = el['foglio-corpo'].innerHTML;
  verifica('nella scheda dell\'indisponibile il motivo in grande e le righe Rientro/Salta/Senza l\'assenza, Fonti in calcolo',
           sko1.includes('Fuori: Squalificato') && sko1.includes('<span>Rientro</span>') && sko1.includes('nessuna data ufficiale')
           && sko1.includes('<span>Salta</span>') && sko1.includes('<span>Senza l\'assenza</span>')
           && sko1.indexOf('class="calcolo"') < sko1.indexOf('<span>Fonti</span>'));
  t.apriGiocatore(d2);
  const sko2 = el['foglio-corpo'].innerHTML;
  verifica('quello che le fonti non dicono si scrive che manca, e le fonti ci sono dentro Come l\'ha calcolato',
           sko2.includes('Fuori: Infortunato') && /fino al 28\/10/.test(sko2) && /non indicata dalle fonti/.test(sko2)
           && sko2.indexOf('class="calcolo"') < sko2.indexOf('<span>Fonti</span>'));
  t.chiudiFogli();
  ({ el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': { ...indisp5, indisponibili: { [d1]: { motivo: 'Squalificato' } } },
          'squadre.json': null, 'infortuni.json': null } }));
  verifica('con uno solo, sezione «Fuori» con una riga data-id e il tocco apre la scheda',
           (el.panchina.innerHTML.match(/class="gv-riga pc-fuori" data-id="/g) || []).length === 1
           && !/data-ko-id|data-ko-tutti/.test(el.panchina.innerHTML));
  verifica('solo indisponibili: le probabili risultano non uscite', /probabili non ancora uscite/.test(el.stamp.textContent), el.stamp.textContent);
  ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': { ...indisp5, giornata: 4 }, 'squadre.json': null, 'infortuni.json': null } }));
  g = t.prossima();
  verifica('squalifica di un\'altra giornata: disponibile', t.disponibile(P(d1), g[2]));
  const orariVeri = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'orari.json'), 'utf8'));
  ({ el } = await avvia({ adesso: '2026-09-20T12:00:00+02:00', dati: { 'orari.json': { ...orariVeri, aggiornato: '2026-09-13T08:00:00+00:00' } } }));
  verifica('script fermo da 7 giorni: avviso in rosso', /dati fermi da 7 giorni/.test(el.stamp.textContent)
           && el.stamp.classList.contains('vecchio'), el.stamp.textContent);
  ({ el } = await avvia({ adesso: '2026-09-20T12:00:00+02:00', dati: {
          'orari.json': { ...orariVeri, aggiornato: '2026-09-19T08:00:00+00:00' },
          'infortuni.json': { aggiornato: '2026-09-13T08:00:00+00:00', voci: {} } } }));
  verifica('infortuni fermi da 7 giorni', /infortuni fermi da 7 giorni/.test(el.stamp.textContent), el.stamp.textContent);
  ({ el } = await avvia({ adesso: '2026-09-20T12:00:00+02:00' }));
  verifica('dati freschi: nessun avviso', !el.stamp.classList.contains('vecchio'), el.stamp.textContent);

  console.log('\n11quater. Ordine della panchina');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': indisp5, 'squadre.json': null, 'infortuni.json': null } }));
  g = t.prossima();
  const banco = t.panchina(g), ordine = r => 'PDCA'.indexOf(r);
  verifica('per ruolo e, dentro il ruolo, dal punteggio più alto', banco.every((p, i) => i === 0
           || ordine(banco[i - 1].ruolo) < ordine(p.ruolo)
           || (banco[i - 1].ruolo === p.ruolo && t.punteggio(banco[i - 1], g) >= t.punteggio(p, g))), banco.map(p => p.ruolo + ' ' + p.nome).join(', '));
  const koN = t.mia.filter(p => !t.disponibile(p, g[2])).length;
  verifica('tutti gli altri disponibili, nessun indisponibile', banco.length === 25 - 11 - koN && banco.every(p => t.disponibile(p, g[2])),
           banco.length + ' in panchina, ' + koN + ' fuori');
  verifica('numerata per ruolo', /<span class="gv-ord">1°<\/span>/.test(el.panchina.innerHTML) && /<span class="gv-ord">2°<\/span>/.test(el.panchina.innerHTML));
  verifica('una carta coi reparti, rigaVista e maglia per ogni panchinaro', /class="carta gv-carta"/.test(el.panchina.innerHTML)
           && (el.panchina.innerHTML.match(/class="gv-riga res"/g) || []).length === banco.length
           && (el.panchina.innerHTML.match(/data-id="/g) || []).length >= banco.length, banco.length);

  console.log('\n11quinquies. Statistiche del giorno dalle pagine pubbliche');
  const stat = {};
  base.p.forEach(a => { stat[a[0]] = [a[7], a[8], a[9], a[6]]; });
  stat[d1] = [5, 6.5, 7.25, 21];
  for (let k = 0; k < 200; k++) stat[900000 + k] = [0, 0, 0, 1];   // il file vero ha tutta la Serie A
  ({ t } = await avvia({ adesso: giovedi, dati: { 'statistiche.json': { aggiornato: '2026-09-17T08:00:00+00:00', giocatori: stat },
                                                   'titolari.json': null, 'squadre.json': null } }));
  verifica('sostituiscono quelle di base.json', P(d1).pgv === 5 && P(d1).fm === 7.25 && P(d1).quot === 21,
           `${P(d1).nome}: ${P(d1).pgv} partite, FM ${P(d1).fm}, quotazione ${P(d1).quot}`);
  verifica('entrano nella fantamedia stimata', circa(t.fmStimata(P(d1)), (5 * 7.25 + 5 * (t.STIME.D.a + t.STIME.D.b * 21)) / 10));
  ({ t } = await avvia({ adesso: giovedi, dati: { 'statistiche.json': { aggiornato: 'x', giocatori: { [d1]: [9, 9, 9, 9] } },
                                                   'titolari.json': null, 'squadre.json': null } }));
  verifica('file sospetto (meno di 400 giocatori): restano quelle di base.json', P(d1).pgv === base.p.find(a => a[0] === d1)[7]);

  console.log('\n12. Siri non si usa');
  verifica('niente più domanda dall\'indirizzo (?q=), tolta nella pulizia', !/domandaDaIndirizzo|get\('q'\)/.test(html));

  console.log('\n13. Cinque moduli, e «Chiedi» non c\'è più');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': prob5, 'squadre.json': null, 'infortuni.json': null } }));
  g = t.prossima();
  verifica('sette moduli (dal 07/10/2026 anche 5-3-2 e 5-4-1): i tre con la difesa a quattro, 3-5-2, 3-4-3 e i due a cinque', Object.keys(t.MODULI).join() === '4-3-3,4-4-2,4-5-1,3-5-2,3-4-3,5-3-2,5-4-1'
           && Object.values(t.MODULI).every(q => 1 + q.D + q.C + q.A === 11));
  const tessMod = el.modulo.innerHTML;
  verifica('una tessera per modulo, col totale atteso', (tessMod.match(/<button data-m=/g) || []).length === 7
           && Object.keys(t.MODULI).every(m => tessMod.includes('<b class="mn">' + m + '</b>')));
  verifica('«NO MOD.» sulle due con la difesa a tre, e solo lì', (tessMod.match(/NO MOD\./g) || []).length === 2
           && /data-m="3-5-2"[^>]*>(?:(?!<button)[\s\S])*?class="nomod"/.test(tessMod) && /data-m="3-4-3"[^>]*>(?:(?!<button)[\s\S])*?class="nomod"/.test(tessMod));
  const cons = t.moduloConsigliato(g), totali = Object.keys(t.MODULI).map(m => t.totaleModulo(g, m).tot);
  verifica('«consigliato» sul modulo che rende di più, uno solo', (tessMod.match(/class="cons"/g) || []).length === 1
           && new RegExp('data-m="' + cons + '"[^>]*><i class="cons"').test(tessMod)
           && t.totaleModulo(g, cons).tot >= Math.max(...totali) - 1e-9, cons + ' ' + totali.map(x => x.toFixed(1)).join(' / '));
  for (const m of ['3-5-2', '3-4-3']) {
    const u = t.undiciDi(t.mia, g, m), q = t.MODULI[m];
    verifica(m + ': undici completo, tre difensori, i migliori per punteggio', u.P.length === 1 && u.D.length === 3 && u.C.length === q.C && u.A.length === q.A
             && t.mia.filter(p => p.ruolo === 'D' && t.disponibile(p, g[2]) && !u.D.includes(p))
                  .every(p => u.D.every(d => t.punteggio(d, g) >= t.punteggio(p, g))));
    verifica(m + ': niente modificatore nel totale', t.totaleModulo(g, m).mod === 0);
  }
  // 30/10/2026: pochi disponibili in un ruolo (QI G5: 2 centrocampisti). Mai un modulo incompleto consigliato se ce n'è uno completo
  {
    const cc = t.mia.filter(p => p.ruolo === 'C'), aa = t.mia.filter(p => p.ruolo === 'A'), out0 = new Map([...cc, ...aa].map(p => [p, p.out]));
    const fuori = l => l.forEach(p => { p.out = '31/12/2030'; }), riapri = () => out0.forEach((v, p) => { p.out = v; });
    fuori(cc.slice(3)); fuori(aa.slice(3));
    verifica('3 centrocampisti: chi ne chiede di più è fuori dai moduli che si possono scegliere', t.moduliSchierabili(g).every(m => t.MODULI[m].C <= 3)
             && t.moduliSchierabili(g).includes(t.moduloConsigliato(g)), t.moduliSchierabili(g).join(' '));
    t.scegliModulo('4-5-1');
    verifica('un modulo incompleto non si può scegliere', t.modulo !== '4-5-1');
    fuori(cc.slice(2));
    const s = t.moduliSchierabili(g), man = t.mancaModulo(g, t.moduloConsigliato(g));
    verifica('nessun modulo completo: restano quelli con meno posti vuoti', s.length > 0 && man.C === 1 && t.undiciDi(t.mia, g, s[0]).C.length === 2, s.join(' '));
    verifica('nessun modulo completo: l\'avviso dice chi manca', /^Nessun modulo completo: manca 1 centrocampista\./.test(t.avvisoModuli(g)), t.avvisoModuli(g));
    t.renderGiornata();
    verifica('il modulo scelto segue quelli possibili e il campo mostra il posto vuoto', s.includes(t.modulo) && (el.campo.innerHTML.match(/class="gioc vuoto"/g) || []).length === 1
             && (el.campo.innerHTML.match(/class="gioc/g) || []).length === 11 && /disabled/.test(el.modulo.innerHTML) && /Nessun modulo completo/.test(el['moduli-avviso'].innerHTML));
    const dubbio = cc[2], prob0 = t.D.prob;
    t.D.prob = { ...prob0, giornata: g[1], dubbi: { [dubbio.id]: 'in forte dubbio' } };
    verifica('chi è in dubbio resta schierabile anche con una data di rientro', t.disponibile(dubbio, g[2]) && t.avvisoModuli(g) === '', t.avvisoModuli(g));
    const nellUndici = [].concat(...Object.values(t.undici(g)))[1];
    t.D.prob = { ...prob0, giornata: g[1], squadre: [nellUndici.club], dubbi: { [nellUndici.id]: 'in forte dubbio' } };
    verifica('chi è in dubbio nell\'undici consigliato finisce negli avvisi', t.avvisi(g).some(a => a.titolo === nellUndici.nome + ' in dubbio' && /^In forte dubbio\. /.test(a.testo)));
    t.D.prob = prob0;
    riapri();
    t.renderGiornata();
    verifica('coi disponibili tornati niente avviso né tessere spente', t.avvisoModuli(g) === '' && !/disabled/.test(el.modulo.innerHTML));
    verifica('con la difesa a quattro nessuna nota sul portiere', t.conModificatore(t.modulo) && t.avvisoPortiere(g) === '', t.modulo);
  }
  t.scegliModulo('3-5-2');
  verifica('scelto il 3-5-2: la tessera si accende e il campo ha tre difensori', t.modulo === '3-5-2'
           && /data-m="3-5-2" class="on"/.test(el.modulo.innerHTML) && t.undici(g).D.length === 3);
  {
    const tops = [...el.campo.innerHTML.matchAll(/class="gioc[^"]*"[^>]*?style="left:[\d.]+%;top:([\d.]+)%/g)].map(m => +m[1]);
    const cinque = tops.slice(4, 9);     // portiere, tre difensori, poi i cinque di centrocampo
    verifica('file da cinque a zig-zag: due vicini non stanno mai alla stessa quota',
             cinque.length === 5 && cinque.every((y, k) => k === 0 || Math.abs(y - cinque[k - 1]) >= 10), cinque.join(' '));
    verifica('con una fila da cinque il campo è più alto: nessuna targhetta copre la maglia di sotto',
             /campo\.classList\.toggle\('cinque'/.test(html) && /#campo\.cinque\{aspect-ratio:358\/6\d\d;\}/.test(html));
    verifica('dietro le targhette le linee del campo si spengono', /<mask id="dietro"/.test(el.campo.innerHTML) && /<g mask="url\(#dietro\)">/.test(el.campo.innerHTML));
    verifica('nella fila da cinque i due bassi hanno la targhetta più larga', (el.campo.innerHTML.match(/class="gioc stretta giu"/g) || []).length === 2);
    verifica('file da tre alle stesse quote di sempre', tops.slice(1, 4).join(' ') === '60 62 60', tops.slice(1, 4).join(' '));
    const css = (html.match(/  #campo\{aspect-ratio[\s\S]*?\/\* barra in basso/) || [''])[0];
    const targaCss = (css.match(/#campo \.targa\{[^}]*\}/) || [''])[0];
    verifica('sul campo nessuna targhetta di vetro né riquadri ambrati, niente data-v, !important, backdrop-filter o infinite',
             !/--vetro-campo|data-v|!important|#campo \.av\b|#campo \.mo\b|#campo \.st\b|background-image:linear-gradient\(180deg,color-mix/.test(css)
             && !/--vetro-campo/.test(html)
             && /#campo\{[^}]*border:1px solid [^;]*var\(--oro\)[^;]*var\(--tema-b\)/.test(css)
             && !!targaCss && !/(?:background|border|box-shadow|padding|filter):/.test(targaCss)
             && /#campo \.targa::before\{/.test(css)
             && !/backdrop-filter/.test(css) && !/infinite/.test(css));
    const piano = el.campo.innerHTML.match(/<svg class="piano"[\s\S]*?<\/svg>/)?.[0] || '';
    const gFaro = (html.match(/<radialGradient id="gFaro"[\s\S]*?<\/radialGradient>/) || [''])[0];
    const gFondo = (html.match(/<linearGradient id="gFondo"[\s\S]*?<\/linearGradient>/) || [''])[0];
    verifica('erba verde bosco profondo, luce dorata leggera, parte alta scura come il resto, linee bianco caldo tenui',
             piano.includes('#10321E') && piano.includes('#0D2B19')
             && !piano.includes('gColpo') && !piano.includes('#1F6A36') && !piano.includes('#19592E')
             && piano.includes('#F7F2E4') && piano.includes('stroke-opacity=".28"')
             && gFaro.includes('#F7D98B') && !gFaro.includes('#F4FFD9')
             && /stop offset="0"[^>]*stop-opacity="\.\d+"/.test(gFondo));
  }
  verifica('con la difesa a tre niente riassunto del modificatore', !/Fascia più probabile/.test(el.difesa.innerHTML));
  t.scegliModulo('4-3-3');
  verifica('scheda Chiedi tolta: niente pagina, niente risposte, niente microfono', !/id="s-chiedi"/.test(html)
           && !/function rispondi|SpeechRecognition|id="esempi"/.test(html));

  console.log('\n14. Font ospitato nel repository');
  verifica('nessuna richiesta a Google Fonts', !/fonts\.(googleapis|gstatic)\.com/.test(html));
  const fonti = [...html.matchAll(/url\("(font\/[^"]+\.woff2)"\)/g)].map(m => m[1]);
  verifica('quattro file in locale: Barlow 600 e 700 (il 500 non lo usava nessuno), Big Shoulders e Space Grotesk variabili', fonti.length === 4 && !fonti.some(f => /condensed-500/.test(f)) && fonti.some(f => /big-shoulders/.test(f)) && fonti.some(f => /space-grotesk/.test(f)), fonti.join(', '));
  verifica('i file esistono e sono woff2', fonti.every(f => fs.existsSync(path.join(REPO, f)) &&
           fs.readFileSync(path.join(REPO, f)).subarray(0, 4).toString() === 'wOF2'));
  verifica('licenza inclusa', fs.existsSync(path.join(REPO, 'font', 'OFL.txt')));
  verifica('titolo disegnato: si vede uguale anche senza font', /<h1 class="titolo" aria-label="JARVIS"><svg viewBox="0 -10 2867 722"/.test(html)
           && /<path fill="url\(#gradTitolo\)" d="M14 520V451/.test(html));

  console.log('\n15. Identità Burkina Faso');
  const png = f => fs.existsSync(f) && fs.readFileSync(f).subarray(1, 4).toString() === 'PNG';
  verifica('icona per la Home', /<link rel="apple-touch-icon" href="img\/icona-180.png">/.test(html) && png(path.join(REPO, 'img', 'icona-180.png')));
  const manifesto = JSON.parse(fs.readFileSync(path.join(REPO, 'manifest.webmanifest'), 'utf8'));
  verifica('manifest con icone che esistono', /<link rel="manifest" href="manifest.webmanifest">/.test(html)
           && manifesto.icons.every(i => png(path.join(REPO, i.src))), manifesto.icons.map(i => i.src).join(', '));
  verifica('colori della bandiera', /--bf-rosso:#EF2B2D/.test(html) && /--bf-verde:#009E49/.test(html) && /--bf-stella:#FCD116/.test(html)
           && !/var\(--rosa\)/.test(html));
  const sfondo = path.join(REPO, 'img', 'sfondo.jpg');
  verifica('sfondo: lo stemma intero, leggero per l\'iPhone', fs.existsSync(sfondo) && fs.statSync(sfondo).size < 400000
           && /url\("img\/sfondo.jpg"\)/.test(html), fs.existsSync(sfondo) ? Math.round(fs.statSync(sfondo).size / 1024) + ' KB' : 'manca');
  verifica('Re Guyzo anche dentro l\'app (stemma)', /\(LEGA && LEGA\.stemma \|\| 'img\/icona-180\.png'\)/.test(html));

  console.log('\n16. Avvisi');
  // venerdì 18 settembre alle 10: scadenza alle 20:30 e un tuo difensore squalificato
  const datiAvvisi = { 'titolari.json': indisp5, 'squadre.json': null, 'infortuni.json': null };
  const memoria = {};
  ({ t, el } = await avvia({ adesso: '2026-09-18T10:00:00+02:00', dati: datiAvvisi, memoria }));
  g = t.prossima();
  let lista = t.avvisi(g);
  verifica('scadenza entro 24 ore: urgente', lista.some(a => a.id === 'scadenza-1-urgente' && a.livello === 'urgente'),
           lista.map(a => a.titolo).join(' | '));
  verifica('tuo giocatore squalificato', lista.some(a => a.id === 'fuori-' + d1 + '-5' && /Squalificato/.test(a.testo)));
  verifica('urgenti per primi', lista[0].livello === 'urgente');
  verifica('pallino con il numero dei nuovi', el['badge-avvisi'].textContent == lista.length && el['badge-avvisi'].classList.contains('on'),
           el['badge-avvisi'].textContent);
  t.apriAvvisi();
  verifica('aperta la scheda, il pallino sparisce', !el['badge-avvisi'].classList.contains('on'));
  ({ t, el } = await avvia({ adesso: '2026-09-18T10:05:00+02:00', dati: datiAvvisi, memoria }));
  verifica('riaprendo l\'app restano letti', !el['badge-avvisi'].classList.contains('on') && !/ nuovo/.test(el.avvisi.innerHTML));
  ({ t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': prob5, 'squadre.json': null, 'infortuni.json': null } }));
  verifica('probabili uscite', t.avvisi(t.prossima()).some(a => a.titolo === 'Probabili uscite'));
  ({ t } = await avvia({ adesso: '2026-10-20T12:00:00+02:00', dati: { 'orari.json': { ...orariVeri, aggiornato: '2026-10-10T08:00:00+00:00' } } }));
  lista = t.avvisi(t.prossima());
  verifica('dati fermi tra gli avvisi', lista.some(a => a.titolo === 'Dati fermi' && a.livello === 'urgente'));
  verifica('rose vecchie di 3 settimane: promemoria', lista.some(a => a.id.startsWith('rose-')));
  ({ t, el } = await avvia({ adesso: '2026-09-13T12:00:00+02:00', dati: { 'titolari.json': null, 'infortuni.json': null } }));
  ({ t } = await avvia({ adesso: '2026-09-18T18:00:00+02:00', dati: datiAvvisi }));
  verifica('sotto le 3 ore: ultima chiamata', t.avvisi(t.prossima()).some(a => a.id === 'scadenza-1-ultima' && /^Ultima chiamata/.test(a.titolo)));
  ({ t } = await avvia({ adesso: '2026-09-15T12:00:00+02:00', dati: { 'titolari.json': null, 'infortuni.json': null } }));
  verifica('il martedì: promemoria per le rose', t.avvisi(t.prossima()).some(a => a.id === 'rose-martedi-2026-09-15'));
  ({ t, el } = await avvia({ adesso: '2026-09-13T12:00:00+02:00', dati: { 'titolari.json': null, 'infortuni.json': null } }));
  verifica('niente da segnalare: tutto tranquillo',/tutto tranquillo/.test(el.avvisi.innerHTML) && !el['badge-avvisi'].classList.contains('on'),
           t.avvisi(t.prossima()).map(a => a.titolo).join(' | ') || 'nessun avviso');

  console.log('\n16bis. Chi salta o torna in dubbio, dagli stati salvati');
  {
    const consigli = stati => ({ giornate: { '1': { sa: 5, modulo: '4-3-3', stati } } });
    const con = async (stati, prob) => (await avvia({ adesso: '2026-09-18T10:00:00+02:00', dati: { ...datiAvvisi, 'titolari.json': prob, 'consigli.json': consigli(stati) } })).t;
    let t2 = await con({}, indisp5);
    const dentro = t2.undiciDi(t2.mia, t2.prossima(), '4-3-3').D[0];
    const suoi = x => x.avvisi(x.prossima()).filter(a => new RegExp('^(salta|dubbio|fuori)-' + d1 + '-').test(a.id));
    t2 = await con({ [d1]: { s: 'ko', n: 2, per: String(dentro.id) } }, indisp5);
    verifica('uscito: un avviso solo, «salta, dentro»', suoi(t2).length === 1 && suoi(t2)[0].id === 'salta-' + d1 + '-5-2' && suoi(t2)[0].livello === 'urgente'
             && suoi(t2)[0].titolo === t2.mia.find(p => p.id === d1).nome + ' salta, dentro ' + dentro.nome && /^Squalificato/.test(suoi(t2)[0].testo),
             suoi(t2).map(a => a.id + ' ' + a.titolo).join(' | '));
    t2 = await con({ [d1]: { s: 'ko', n: 1, per: null } }, indisp5);
    verifica('nessuno del ruolo entrato: «salta» e basta', suoi(t2).map(a => a.titolo).join() === t2.mia.find(p => p.id === d1).nome + ' salta');
    t2 = await con({ [d1]: { s: 'ko', n: 1, per: null } }, { ...indisp5, indisponibili: {} });
    verifica('rientrato: l\'avviso sparisce', suoi(t2).length === 0, suoi(t2).map(a => a.id).join());
    t2 = await con(undefined, indisp5);
    verifica('consiglio senza stati: come oggi', suoi(t2).map(a => a.id).join() === 'fuori-' + d1 + '-5');
  }

  console.log('\n17. Movimento e senza rete');
  ({ t, el } = await avvia({ adesso: '2026-09-18T10:00:00+02:00', dati: { 'titolari.json': prob5, 'squadre.json': null, 'infortuni.json': null } }));
  verifica('le maglie entrano al primo disegno', el.campo.classList.contains('entra'));
  el.campo.classList.remove('entra');
  t.renderGiornata();
  verifica('non rientrano a ogni aggiornamento del minuto', !el.campo.classList.contains('entra'));
  verifica('barre della titolarità in rosa', el.rosa.innerHTML.includes('class="barra b-t"><i style="width:95%">'));
  ({ el } = await avvia({ adesso: '2026-09-18T19:00:00+02:00' }));
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  verifica('senza rete: prima la rete, poi la copia salvata', /fetch\(r\)\.then/.test(sw) && /caches\.match\(chiave\)/.test(sw)
           && /index\.html/.test(sw) && /barlow-condensed-700\.woff2/.test(sw));
  verifica('service worker registrato solo se il browser lo supporta', /'serviceWorker' in navigator/.test(html));
  verifica('rispetta «Riduci movimento» dell\'iPhone', /prefers-reduced-motion: reduce/.test(html));
  verifica('cache nuova per i file fissi cambiati', /jarvis-4/.test(sw) && /img\/sfondo\.jpg/.test(sw) && !/stemma\.jpg|condensed-500/.test(sw));

  console.log('\n18. Campo, maglie e schede');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': prob5, 'squadre.json': null, 'infortuni.json': null } }));
  g = t.prossima();
  const clubSA = [...new Set(Object.values(base.f).flat(2))];
  verifica('ogni club di Serie A ha la sua maglia', clubSA.every(c => t.MAGLIE[c]),
           clubSA.filter(c => !t.MAGLIE[c]).join(', ') || clubSA.length + ' club');
  const celle = el.campo.innerHTML.match(/class="gioc[^"]*" data-id="\d+"/g) || [];
  verifica('in campo 11 maglie, ognuna tocca e apre la scheda', celle.length === 11, celle.length);
  verifica('piano del campo disegnato', /class="piano"/.test(el.campo.innerHTML));
  const quota = ['P', 'D', 'C', 'A'].map(r => t.posizione(r, 0, 1).y);
  verifica('dal portiere in basso all\'attacco in alto', quota.every((y, i) => i === 0 || y < quota[i - 1]), quota.join(' > '));
  for (const [r, n] of [['D', 4], ['C', 5], ['A', 3]]) {
    const pp = [...Array(n).keys()].map(k => t.posizione(r, k, n));
    verifica(r + ' a ' + n + ': dentro il campo e senza sovrapposizioni', pp.every(p => p.x >= 10 && p.x <= 90)
             && pp.every((p, k) => k === 0 || p.x - pp[k - 1].x >= 18), pp.map(p => p.x + '/' + p.y).join(' '));
  }
  t.apriGiocatore(P(d1).id);
  verifica('scheda del giocatore: nome, fantamedia e titolarità', el['foglio-corpo'].innerHTML.includes(P(d1).nome)
           && /fantamedia/.test(el['foglio-corpo'].innerHTML) && /Titolare al 95%/.test(el['foglio-corpo'].innerHTML)
           && el.foglio.classList.contains('aperto') && el.velo.classList.contains('aperto'));
  t.chiudiFogli();
  verifica('la scheda si chiude', !el.foglio.classList.contains('aperto') && !el.velo.classList.contains('aperto'));
  const barraSotto = (html.match(/<nav>[\s\S]*?<\/nav>/) || [''])[0];
  verifica('avvisi dalla campanella in alto: in basso restano 4 schede', /id="campanella"/.test(html)
           && (barraSotto.match(/data-s="/g) || []).length === 4 && !/data-s="avvisi"/.test(html));
  verifica('«aggiorna» dentro il pannello degli avvisi, non nell\'intestazione',
           /<aside class="foglio" id="pannello"[\s\S]*id="refresh"[\s\S]*?<\/aside>/.test(html)
           && !/id="refresh"/.test((html.match(/<header>[\s\S]*?<\/header>/) || [''])[0]));
  verifica('nel pannello il dettaglio dei dati', /probabili del/.test(el['stamp-dett'].textContent), el['stamp-dett'].textContent);
  const sig = (el['avv-stemma'].innerHTML.match(/>([^<>]*)<\/text>/) || [])[1];
  const imgAvv = /<image href="data:image\//.test(el['avv-stemma'].innerHTML);
  verifica('stemma dell\'avversario: il suo stemma o le iniziali', imgAvv || /^[A-Z0-9]{1,2}$/.test(sig || ''), imgAvv ? 'stemma' : sig);
  verifica('il tuo stemma è quello della lega (Burkina: dal 07/10/2026 il logo preso da Leghe)', /img\/stemma-bf\.png/.test(el['mio-stemma'].innerHTML), el['mio-stemma'].innerHTML.slice(0, 120));

  // il motivo sotto la maglia (25/12/2026), con dati finti messi a mano
  {
    const { t } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null,
                                                          'statistiche.json': null, 'voti.json': null } });
    const g5 = [1, 105, '2026-09-19', []], ID = 990001;
    t.D.g.unshift(g5);
    let p;
    // fv: le ultime giornate (101…), null = senza voto
    const prova = ({ fv = [], avv = 'Genoa', ...altro } = {}) => {
      p = { id: ID, nome: 'Finto F.', ruolo: 'A', club: 'Bologna', pgv: 0, quot: 1, fm: 6, ...altro };
      t.D.prob = null; t.D.sq = null; t.D.titStorico = null; t.D.orari = {}; t.D.voti = {};
      for (let sa = 101; sa <= 105; sa++) t.D.f[sa] = [['Bologna', avv]];
      fv.forEach((v, k) => { t.D.voti[101 + k] = v === null ? {} : { [ID]: [6, v] }; });
    };
    const testo = () => t.motivoCampo(p, g5).t;
    const debole = avv => {          // una squadra che segna poco e subisce tanto
      const s = { casa: [19, 15, 38], fuori: [19, 15, 38] }, zero = { casa: [0, 0, 0], fuori: [0, 0, 0] };
      t.D.sq = { squadre: { [avv]: { attuale: zero, precedente: s } }, campionato_precedente: { casa: [10, 13, 13], fuori: [10, 13, 13] } };
    };
    const probabili = x => { t.D.prob = { giornata: 105, squadre: ['Bologna'], titolari: {}, panchina: {}, ...x }; };

    prova();
    let errore = '', vuoto;
    try {
      vuoto = [testo()]; t.D.f[105] = []; t.D.voti = null; vuoto.push(testo());
    } catch (e) { errore = e.message; }
    verifica('motivo senza nessun dato: «gioca in casa», senza avversario niente, mai undefined',
             !errore && vuoto.join('|') === 'gioca in casa|', errore || JSON.stringify(vuoto));
    prova({ fv: [10, 10, null, null] });
    verifica('motivo: un senza voto non vale né 0 né un voto alto', testo() === 'due voti sopra il 9', testo());
    prova({ fv: [9, 9, 9, 9] });
    verifica('motivo: un 9 esatto non è «sopra il 9»', testo() === 'viene da un 9', testo());
    prova({ fv: [9.5, 12, 10, 6] });
    const tre = testo(); prova({ fv: [9.5, 12, 10, 13] });
    verifica('motivo: tre e quattro voti sopra il 9, entro 22 caratteri', tre === 'tre voti sopra il 9'
             && testo() === '4 voti sopra il 9', tre + ' / ' + testo());
    prova({ fv: [12, 12, 12, 6], ruolo: 'P' });
    verifica('motivo: per il portiere i voti sopra il 9 non contano', testo() === 'gioca in casa', testo());
    prova({ fv: [10, 10, 10, 10] });
    probabili({ dubbi: { [ID]: 'affaticato' } });
    let mo = t.motivoCampo(p, g5);
    verifica('motivo: in dubbio vince sui tre voti alti, ed è uno stato', mo.t === 'in dubbio' && mo.stato === true, JSON.stringify(mo));
    prova({ fv: [10, 10, 10, 10] });
    probabili({ titolari: { [ID]: 55 } });
    const b55 = testo(); probabili({ panchina: { [ID]: 80 } });
    const bp = testo(); probabili({ titolari: { [ID]: 91 } });
    verifica('motivo: «in bilico» sotto il 60% o in panchina, non con 91%', b55 === 'in bilico' && bp === 'in bilico'
             && testo() === '4 voti sopra il 9', [b55, bp, testo()].join(' / '));
    prova(); probabili({ titolari: { [ID]: 91 } });
    verifica('motivo: in mancanza d\'altro «titolare al 91%»', testo() === 'titolare al 91%', testo());
    prova({ fv: [null, null, 6, 7] });
    mo = t.motivoCampo(p, g5);
    prova({ fv: [null, null, 7] });
    verifica('motivo: «al rientro» con due senza voto e poi il voto; con tre sole giornate no',
             mo.t === 'al rientro' && mo.stato === true && testo() !== 'al rientro', mo.t + ' / ' + testo());
    const soglie = [['A', 5], ['C', 3], ['D', 2]].map(([ruolo, gol]) => {
      prova({ ruolo, gol }); const si = testo(); prova({ ruolo, gol: gol - 1 }); return si === 'già ' + gol + ' gol' && testo() === 'gioca in casa';
    });
    verifica('motivo: i gol in stagione, con la soglia di ogni ruolo', soglie.every(Boolean), soglie.join());
    prova({ rigS: 1, rigC: 1 }); const uno = testo(); prova({ rigS: 0, rigC: 2 });
    verifica('motivo: 1 rigore segnato su 1 calciato non basta, 2 calciati sì', uno === 'gioca in casa' && testo() === 'tira i rigori', uno + ' / ' + testo());
    prova({ fv: [8], ass: 4 }); const otto = testo(); prova({ fv: [7.5], ass: 4 }); const sette = testo();
    prova({ fv: [8, null], ass: 3 });
    verifica('motivo: l\'ultimo voto alto, poi gli assist (se l\'ultima è senza voto non «viene da»)',
             otto === 'viene da un 8' && sette === 'viene da un 7,5' && testo() === 'già 3 assist', [otto, sette, testo()].join(' / '));
    const art = (avv, ruolo) => { prova({ avv, ruolo }); debole(avv); return testo(); };
    const casi = [['Atalanta', 'A', 'Atalanta subisce tanto'], ['Inter', 'C', 'l\'Inter subisce tanto'], ['Udinese', 'D', 'l\'Udinese segna poco'],
                  ['Roma', 'A', 'la Roma subisce tanto'], ['Juventus', 'P', 'la Juventus segna poco'], ['Genoa', 'C', 'il Genoa subisce tanto']];
    const sbagliati = casi.filter(([a, r, atteso]) => art(a, r) !== atteso).map(([a, r]) => art(a, r));
    verifica('motivo: l\'articolo giusto, e il solo nome se non ci sta', !sbagliati.length, sbagliati.join(' / ') || casi.length + ' casi');
    const lunghi = Object.keys(t.MAGLIE).flatMap(c => ['P', 'A'].map(r => art(c, r)))
      .concat(Object.keys(t.MAGLIE).map(c => { prova({ avv: c }); return testo(); })).filter(x => !x || x.length > 22);
    verifica('motivo: per tutti i 20 club mai oltre 22 caratteri', !lunghi.length, lunghi.join(' / ') || '60 testi');
    const hvD = art('Hellas Verona', 'D'), hvP = art('Hellas Verona', 'P'), hvA = art('Hellas Verona', 'A');
    prova({ avv: 'Squadra Lunghissima', ruolo: 'A' }); debole('Squadra Lunghissima');
    const lungOff = testo();
    verifica('motivo: ripiego «subisce» mai per portieri/difensori (Hellas Verona) e mai undefined oltre 22 caratteri',
             hvD === 'gioca in casa' && hvP === 'gioca in casa' && hvA === 'Hellas Verona subisce'
             && lungOff === 'gioca in casa', [hvD, hvP, hvA, lungOff].join(' / '));
    prova(); debole('Genoa'); t.D.sq.squadre.Genoa.neopromossa = true;
    verifica('motivo: la stima di una neopromossa non si dice', testo() === 'gioca in casa', testo());
    prova({ fv: [10, 10, 10, 10] }); probabili({ dubbi: { [ID]: 'x' } });
    t.D.orari = { 105: { partite: [['Bologna', 'Genoa', '2026-09-19T16:00:00+00:00', 2, 1]] } };
    mo = t.motivoCampo(p, g5);
    verifica('motivo: a partita finita il risultato, niente stato', mo.t === 'finita 2–1' && !mo.stato, JSON.stringify(mo));
    verifica('maglia grande di un club che non conosco: neutra', t.magliaGrande('Chissà').includes('#3A4540')
             && t.magliaGrande('Venezia').includes('#1A1A1A') && !/<linearGradient|<radialGradient/.test(t.magliaGrande('Inter')));
  }
  {
    // coi dati veri: ogni motivo si ritrova nei dati del giocatore
    // all'ora delle ultime probabili vere, così titolarità e dubbi sono quelli di una giornata da giocare
    const oraVera = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'titolari.json'), 'utf8')).aggiornato;
    const { t, el } = await avvia({ adesso: oraVera });
    const g = t.prossima(), falsi = [];
    for (const p of t.mia) {
      const { t: x, stato } = t.motivoCampo(p, g), tit = t.titolarita(p, g), f = t.forza(p, g), m = t.avversarioClub(p.club, g[1]);
      const u = t.andamento(p).slice(-4), alti = u.filter(s => s.v && s.v[1] > 9).length, ult = u.length && u[u.length - 1].v;
      const n = +((x.match(/[\d,]+/) || [''])[0].replace(',', '.'));
      const vero = x === '' ? !m
        : x === 'in dubbio' ? !!t.dubbioGiornata(p, g[2])
        : x === 'in bilico' ? !!tit && (tit.stato === 'c' || tit.stato === 'r' || tit.perc < 60)
        : x === 'al rientro' ? u.length === 4 && !!ult && u.slice(0, 3).filter(s => !s.v).length >= 2
        : /voti sopra il 9$/.test(x) ? alti === ({ due: 2, tre: 3 }[x.split(' ')[0]] || 4)
        : /^già \d+ gol$/.test(x) ? p.gol === n
        : x === 'tira i rigori' ? p.rigC >= 2
        : /segna poco$|subisce/.test(x) ? !!f && !f.stima && f.delta >= 0.2 && x.includes(f.avv)
        : /^viene da un/.test(x) ? !!ult && ult[1] === n
        : /assist$/.test(x) ? p.ass === n
        : /^titolare al/.test(x) ? !!tit && tit.stato === 't' && tit.perc === n
        : x === 'gioca in casa' ? !!m && m.casa : x === 'gioca fuori' ? !!m && !m.casa
        : /^finita /.test(x) ? x === 'finita ' + t.finalePartita(p.club, g[1]) : false;
      if (!vero || x.length > 22 || stato !== /^in (dubbio|bilico)$|^al rientro$/.test(x)) falsi.push(p.id + ' ' + x);
    }
    verifica('motivo coi dati veri: nessuna frase che i dati non dicono', !falsi.length, falsi.join(' / ') || t.mia.length + ' giocatori');
    const celle = el.campo.innerHTML.match(/<button class="gioc[\s\S]*?<\/button>/g) || [];
    verifica('sotto ogni maglia nome sull\'erba e avversario (niente motivi a vista)', celle.length === 11
             && celle.every(c => /class="targa"><span class="nm[^"]*">[^<]+<\/span>(<span class="av2[^"]*">[^<]+<\/span>)?(<span class="cx"><svg[\s\S]*?<b>[A-Z]{3}<\/b><i>(casa|fuori)<\/i><\/span>)?<\/span>/.test(c))
             && !/class="(mo|st|av)\b/.test(el.campo.innerHTML));
    verifica('dal campo spariscono pallino, anello, stella e numero atteso', !/pallino|rischio|class="vl"|★|undefined|NaN/.test(el.campo.innerHTML));
    verifica('ogni maglia in campo dice chi, contro chi (in/fuori casa) e perché nell\'aria-label',
             celle.every(c => /aria-label="[^",]+, contro (il |la |l')[^",]+ (in|fuori) casa, [^"]+"/.test(c)));
  }
  {
    const { t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': { ...prob5, titolari: {}, panchina: Object.fromEntries(base.p.map(a => [a[0], 40])) },
                                                          'squadre.json': null, 'infortuni.json': null, 'orari.json': null } });
    verifica('chi è a rischio ha «!» ambra sulla maglia e stato in ambra sotto il nome',
             (el.campo.innerHTML.match(/<span class="segno"[^>]*>!<\/span>/g) || []).length === 11
             && (el.campo.innerHTML.match(/<span class="av2">in bilico<\/span>/g) || []).length === 11
             && !/class="(mo|st)\b/.test(el.campo.innerHTML), [...el.campo.innerHTML.matchAll(/class="av2[^"]*">([^<]*)/g)].map(m => m[1]).join(', '));
  }

  console.log('\n18bis. Campo sull\'erba: nomi senza riquadri, casi limite e stili a 375/320');
  {
    const campoCss = (html.match(/  #campo\{aspect-ratio[\s\S]*?\/\* barra in basso/) || [''])[0];
    const pareggiaSrc = (html.match(/function pareggiaTarghe\(\)\{[\s\S]*?\n\}/) || [''])[0];
    verifica('CSS #campo pulito: maglie grandi 76/64 (56/52 <=340px), nessuna regola duplicata da data-v, pareggiaTarghe senza minHeight',
             /#campo \.sagoma\{width:calc\(76px \* var\(--sc,1\)\); height:calc\(76px \* var\(--sc,1\)\);/.test(campoCss)
             && /#campo \.gioc\.stretta \.sagoma\{width:calc\(64px \* var\(--sc,1\)\); height:calc\(64px \* var\(--sc,1\)\);/.test(campoCss)
             && !/minHeight/.test(pareggiaSrc) && /querySelector\('#dietro g'\)/.test(pareggiaSrc) && /getBoundingClientRect\(\)\.width/.test(pareggiaSrc));
    verifica('.campo-voti e Rosa non toccati dalle regole #campo',
             /\.campo-voti \{|\.campo-voti\{/.test(html) || /\.campo-voti\.?/.test(html) && /\.rc \.sagoma\{width:48px;/.test(html) && /\.campo-voti \.voto\{/.test(html));

    ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': prob5, 'squadre.json': null, 'infortuni.json': null, 'voti.json': null } }));
    Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
    g = t.prossima();
    const tuttiTit = Object.fromEntries(t.mia.map(p => [p.id, 95]));
    t.D.prob = { ...prob5, titolari: tuttiTit };
    // Motivo nascosto dalla vista ma presente in aria-label con casa/fuori
    const pGol = t.undici(g).A[0];
    const golBk = pGol.gol;
    pGol.gol = 7;
    t.renderGiornata();
    const mGol = t.avversarioClub(pGol.club, g[1]);
    const cellaGol = (el.campo.innerHTML.match(new RegExp('<button class="gioc[^"]*" data-id="' + pGol.id + '"[\\s\\S]*?<\\/button>')) || [''])[0];
    verifica('motivo («già 7 gol») nascosto a vista ma tenuto nell\'aria-label con casa/fuori',
             !cellaGol.includes('già 7 gol</span>')
             && cellaGol.includes('aria-label="' + cognomeDi(pGol) + ', contro ' + t.conArticolo(mGol.avv) + (mGol.casa ? ' in casa' : ' fuori casa') + ', già 7 gol"')
             && !cellaGol.includes('class="segno"'));
    pGol.gol = golBk;

    // Caso cattivo 1: giocatore senza avversario (squadra che non gioca) -> niente riga vuota né undefined
    const pNoAvv = t.undici(g).D[0];
    const fBk = t.D.f[String(g[1])];
    t.D.f[String(g[1])] = fBk.filter(x => x[0] !== pNoAvv.club && x[1] !== pNoAvv.club);
    t.renderGiornata();
    const cellaNoAvv = (el.campo.innerHTML.match(new RegExp('<button class="gioc[^"]*" data-id="' + pNoAvv.id + '"[\\s\\S]*?<\\/button>')) || [''])[0];
    verifica('giocatore senza avversario: niente .cx vuota né undefined, aria-label pulito',
             !cellaNoAvv.includes('class="cx"') && !/undefined|NaN/.test(cellaNoAvv)
             && /aria-label="[^",]+(?:, [^"]+)?"/.test(cellaNoAvv) && !/aria-label="[^"]*,\s*,/.test(cellaNoAvv));
    t.D.f[String(g[1])] = fBk;

    // Caso cattivo 2: giornata finita -> etichetta «finita X–Y» visibile (senza ! né ambra) e in aria-label
    const orari5Bk = t.D.orari[String(g[1])];
    t.D.orari[String(g[1])] = { ...orari5Bk, partite: [[pNoAvv.club, 'Genoa', '2026-09-20T18:00:00Z', 2, 1]] };
    t.renderGiornata();
    const cellaFin = (el.campo.innerHTML.match(new RegExp('<button class="gioc[^"]*" data-id="' + pNoAvv.id + '"[\\s\\S]*?<\\/button>')) || [''])[0];
    verifica('giornata finita: «finita 2–1» resta visibile con .av2.fin (senza !) e in aria-label',
             cellaFin.includes('<span class="av2 fin">finita 2–1</span>') && !cellaFin.includes('class="segno"') && cellaFin.includes('finita 2–1"'), cellaFin);
    t.D.orari[String(g[1])] = orari5Bk;

    // Caso cattivo 3: posto vuoto senza riquadro pesante
    const vuotaHtml = t.postoVuoto('D', { x: 50, y: 65, w: 23, sc: 1 }, 1);
    verifica('posto vuoto: stile coerente con .targa senza sfondo/bordo, mantiene .gioc.vuoto e .buco',
             /class="gioc vuoto"/.test(vuotaHtml) && vuotaHtml.includes('<span class="buco">D</span>')
             && vuotaHtml.includes('<span class="targa"><span class="nm">Nessuno</span></span>'));

    // Caso cattivo 4 & 5: «Floriani Mussolini» in fila da 4 e da 5 (zig-zag stretta/giu), CSS 375 e 320 mai spezzato né tagliato
    const pD = t.undici(g).D[0], dNomeBk = pD.nome;
    pD.nome = 'Floriani Mussolini R.';
    t.renderGiornata();
    const cLungo4 = (el.campo.innerHTML.match(new RegExp('<button class="gioc[^"]*" data-id="' + pD.id + '"[\\s\\S]*?<\\/button>')) || [''])[0];
    t.scegliModulo('3-5-2');
    const u352 = t.undici(g);
    const c1 = u352.C[0], c2 = u352.C[1], c1Bk = c1.nome, c2Bk = c2.nome;
    c1.nome = 'Floriani Mussolini R.'; c2.nome = 'Floriani Mussolini G.';
    t.renderGiornata();
    const cellaC1 = (el.campo.innerHTML.match(new RegExp('<button class="gioc[^"]*" data-id="' + c1.id + '"[\\s\\S]*?<\\/button>')) || [''])[0];
    const cellaC2 = (el.campo.innerHTML.match(new RegExp('<button class="gioc[^"]*" data-id="' + c2.id + '"[\\s\\S]*?<\\/button>')) || [''])[0];
    const nmCss = (campoCss.match(/#campo \.nm\{[^}]*\}/) || [''])[0];
    const media340 = (campoCss.match(/@media \(max-width:340px\)\{[\s\S]*?\n  \}/) || [''])[0];
    verifica('«Floriani Mussolini» in fila da 4 e da 5 (zig-zag stretta/giu): classe .nm.lungo, intero, mai spezzato/tagliato, CSS <=340px',
             cLungo4.includes('<span class="nm lungo">Floriani Mussolini</span>') && !cLungo4.includes('stretta')
             && cellaC1.includes('class="gioc stretta"') && cellaC1.includes('<span class="nm lungo">Floriani Mussolini</span>')
             && cellaC2.includes('class="gioc stretta giu"') && cellaC2.includes('<span class="nm lungo">Floriani Mussolini</span>')
             && /white-space:\s*normal/.test(nmCss) && /overflow:\s*visible/.test(nmCss) && /overflow-wrap:\s*normal/.test(nmCss)
             && !/text-overflow:\s*ellipsis/.test(campoCss)
             && /#campo \.nm\.lungo\{font-size:13px;\}/.test(media340) && /#campo \.gioc\.stretta \.nm\.lungo\{font-size:11\.5px;\}/.test(media340));
    pD.nome = dNomeBk; c1.nome = c1Bk; c2.nome = c2Bk; t.scegliModulo('4-3-3');

    // Caso cattivo 6: un dubbio che è anche «entra lui» (vince l'ambra con «!», niente verde)
    const pEntra = t.undici(g).C[0], pOut = t.panchina(g).find(q => q.ruolo === 'C');
    const out6Bk = [pEntra.out, pEntra.motivo];
    pEntra.out = '31/12/2030'; pEntra.motivo = 'Distorsione';
    t.renderGiornata();
    const sost = t.undici(g).C.find(x => x.id === pOut.id);
    t.D.consigli = { [String(g[0])]: { modulo: t.modulo, stati: { [pEntra.id]: { s: 'ko', n: 1, per: String(pOut.id) } } } };
    t.D.prob = { ...prob5, titolari: tuttiTit, dubbi: { [pOut.id]: 'affaticamento' } };
    t.renderGiornata();
    const cellaDubEntra = sost ? (el.campo.innerHTML.match(new RegExp('<button class="gioc[^"]*" data-id="' + sost.id + '"[\\s\\S]*?<\\/button>')) || [''])[0] : '';
    verifica('un dubbio che è anche «entra lui»: resta «in dubbio» ambra con «!», niente «entra lui» verde',
             cellaDubEntra.includes('<span class="segno" aria-hidden="true">!</span>')
             && cellaDubEntra.includes('<span class="av2">in dubbio</span>')
             && !cellaDubEntra.includes('entra lui') && !cellaDubEntra.includes('av2 ok'));
    [pEntra.out, pEntra.motivo] = out6Bk; t.D.consigli = null; t.D.prob = null;
  }

  console.log('\n19. Notifiche di Jarvis');
  verifica('chiave pubblica delle notifiche nell\'app, una sola', (html.match(/const CHIAVE_PUSH = 'B[A-Za-z0-9_-]{86}'/g) || []).length === 1);
  verifica('service worker: mostra la notifica e al tocco apre Jarvis', /addEventListener\('push'/.test(sw) && /showNotification/.test(sw)
           && /addEventListener\('notificationclick'/.test(sw) && /openWindow\('\.\/'\)/.test(sw));
  verifica('pulsante per attivarle e codice da copiare nel pannello degli avvisi', /id="push-attiva"/.test(html)
           && /id="push-copia"/.test(html) && /PUSH_ISCRIZIONE/.test(html));
  const wf = fs.readFileSync(path.join(REPO, '.github', 'workflows', 'aggiorna.yml'), 'utf8');
  verifica('workflow: iscrizione e chiave dai Secrets, notifica di prova a richiesta', /secrets\.PUSH_ISCRIZIONE/.test(wf)
           && /secrets\.PUSH_CHIAVE/.test(wf) && /inputs\.prova/.test(wf) && /web-push@\d+\.\d+\.\d+/.test(wf));
  verifica('pannello pulito: il riquadro per attivarle è nascosto finché serve', /id="push-carta" hidden/.test(html)
           && /id="push-nota" hidden/.test(html) && /id="push-mostra"/.test(html));

  console.log('\n20. Numero sull\'icona di Jarvis');
  const numeri = [];
  const iphone = { setAppBadge: async n => { numeri.push(n); }, clearAppBadge: async () => { numeri.push(0); } };
  ({ t, el } = await avvia({ adesso: '2026-09-18T10:00:00+02:00', dati: datiAvvisi, memoria: {}, nav: iphone }));
  const daLeggere = t.avvisi(t.prossima()).length;
  verifica('l\'icona mostra quanti avvisi non hai letto', daLeggere > 0 && numeri[numeri.length - 1] === daLeggere, numeri.join(', '));
  t.apriAvvisi();
  verifica('aperti gli avvisi, il numero sparisce', numeri[numeri.length - 1] === 0);
  verifica('senza il supporto dell\'iPhone non succede niente', (await avvia({ adesso: giovedi, nav: {} })).t.avvisi !== undefined);
  verifica('service worker: ogni notifica aumenta il numero, che sopravvive alle copie vecchie',
           /setAppBadge/.test(sw) && /aumentaNumero\(\)/.test(sw) && /n !== CACHE && n !== NUMERO/.test(sw));

  console.log('\n21. Pulizia e statistiche nella scheda');
  verifica('niente più «tira giù per aggiornare»', !/id="tira"/.test(html) && !/Tira giù per aggiornare/.test(html));
  verifica('niente più «tocca un giocatore» sotto il campo', !/tocca un giocatore/.test(html));
  verifica('tornando nell\'app dopo mezz\'ora i dati si aggiornano da soli', /visibilitychange/.test(html) && /30\*60000/.test(html));
  const statB = {};
  base.p.forEach(a => { statB[a[0]] = [a[7], a[8], a[9], a[6], 0, 0, 0, 0, 0, 0]; });
  statB[d1] = [3, 6.5, 7.25, 21, 2, 0, 0, 3, 1, 0];
  for (let k = 0; k < 200; k++) statB[900000 + k] = [0, 0, 0, 1];
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'statistiche.json': { aggiornato: '2026-09-17T08:00:00+00:00', giocatori: statB },
                                                     'titolari.json': null, 'infortuni.json': null, 'squadre.json': sq2 } }));
  t.apriGiocatore(P(d1).id);
  let sch = el['foglio-corpo'].innerHTML;
  verifica('scheda: partite a voto su quelle della squadra, gol e assist', sch.includes('<b class="cond">3/4</b><span>partite a voto</span>')
           && sch.includes('<b class="cond">2</b><span>gol</span>') && sch.includes('<b class="cond">3</b><span>assist</span>'), P(d1).nome);
  verifica('cartellini e data delle statistiche', /1 ammonizione/.test(sch) && /Statistiche di fantacalcio\.it del/.test(sch));
  statB[d1] = [5, 6.5, 7.25, 21, 2, 0, 0, 3, 1, 0];            // statistiche più fresche dei risultati
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'statistiche.json': { aggiornato: '2026-09-17T08:00:00+00:00', giocatori: statB },
                                                     'titolari.json': null, 'infortuni.json': null, 'squadre.json': sq2 } }));
  t.apriGiocatore(P(d1).id);
  verifica('fonti non allineate: mai più partite a voto che partite della squadra',
           el['foglio-corpo'].innerHTML.includes('<b class="cond">5/5</b><span>partite a voto</span>'));
  statB[d1] = [3, 6.5, 7.25, 21, 2, 0, 0, 3, 1, 0];
  const portiere = t.mia.find(p => p.ruolo === 'P');
  t.apriGiocatore(portiere.id);
  sch = el['foglio-corpo'].innerHTML;
  verifica('per il portiere gol subiti e rigori parati', /<span>gol subiti<\/span>/.test(sch) && /<span>rigori parati<\/span>/.test(sch)
           && !/<span>assist<\/span>/.test(sch), portiere.nome);
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': null, 'statistiche.json': null } }));
  t.apriGiocatore(P(d1).id);
  verifica('senza i bonus della fonte un trattino, nessun numero inventato', el['foglio-corpo'].innerHTML.includes('<b class="cond">—</b><span>gol</span>'));

  console.log('\n22. La sfida della giornata e gli stemmi');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': prob5, 'infortuni.json': null, 'squadre.json': sq2 } }));
  g = t.prossima();
  const sf = t.sfidaDati(g);
  const tutti = u => [].concat(u.P, u.D, u.C, u.A);
  verifica('avversario della giornata, undici completi da entrambe le parti', sf.avv === AVV1
           && tutti(sf.mio.u).length === 11 && tutti(sf.loro.u).length === 11, sf.avv);
  verifica('tuo undici uguale a quello consigliato', tutti(sf.mio.u).map(p => p.id).join() === tutti(t.undici(g)).map(p => p.id).join());
  verifica('il loro è il migliore dei cinque moduli, modificatore compreso', sf.loro.u.D.length === t.MODULI[sf.loro.modulo].D
           && Object.keys(t.MODULI).every(m => { const u = t.undiciDi(t.players.filter(p => p.team === AVV1), g, m);
                const x = t.MODULI[m].D >= 4 && t.modificatoreAtteso(u.P[0], u.D, 250, g);
                return tutti(u).reduce((s, p) => s + t.punteggio(p, g), 0) + (x ? x.atteso : 0) <= sf.loro.vale + 1e-9; }), sf.loro.modulo);
  verifica('solo giocatori loro e disponibili', tutti(sf.loro.u).every(p => p.team === AVV1 && t.disponibile(p, g[2])));
  const cartaSfida = el.sfida.innerHTML;
  verifica('scheda della sfida: totali, verdetto, 22 giocatori da toccare', /Sulla carta/.test(cartaSfida)
           && (cartaSfida.match(/data-id="\d+"/g) || []).length === 22 && cartaSfida.includes(AVV1), (cartaSfida.match(/data-id/g) || []).length);
  const n1 = x => x.toFixed(1).replace('.', ',');
  verifica('un solo totale: tessera del modulo, intestazione della sfida e fascicolo coincidono', Math.abs(sf.mio.att.tot - t.totaleModulo(g, sf.mio.modulo).tot) < 1e-9
           && cartaSfida.includes('>' + n1(sf.mio.att.tot) + '<') && cartaSfida.includes('>' + n1(sf.loro.att.tot) + '<')
           && t.dossierDi(g).includes('io ' + n1(sf.mio.att.tot) + ' contro ' + n1(sf.loro.att.tot)));
  const dossier = t.dossierDi(g), righe1x2 = [...dossier.matchAll(/: 1 (\d+)% X (\d+)% 2 (\d+)%/g)];
  verifica('fascicolo: ogni 1X2 fa 100 e i totali hanno lo spazio', righe1x2.every(m => +m[1] + +m[2] + +m[3] === 100) && /Totali attesi: io /.test(dossier), righe1x2.length + ' partite');
  verifica('niente spiegazioni, solo i moduli', !/una stima di Jarvis/.test(cartaSfida) && /Tu 4-\d-\d · loro \d-\d-\d/.test(cartaSfida));
  const altre = [...new Set(t.players.map(p => p.team))].filter(x => x !== t.ME);
  verifica('nove avversari, nove colori diversi', new Set(altre.map(t.coloreSquadra)).size === altre.length, altre.length + ' squadre');
  verifica('stemmi in classifica e nel calendario', (el.squadre.innerHTML.match(/class="stemma"/g) || []).length === 10
           && /class="stemma"/.test(el.calendario.innerHTML));
  ({ t } = await avvia({ adesso: '2026-09-22T12:00:00+02:00', dati: { 'titolari.json': null, 'infortuni.json': null } }));
  const mar = t.avvisi(t.prossima()).find(a => a.id === 'rose-martedi-2026-09-22');
  verifica('dopo la prima giornata il martedì chiede i dati della lega: basta scrivere «dati di lega»',
           mar && mar.titolo === 'Dati della lega da aggiornare' && /«dati di lega»/.test(mar.testo) && /sul PC/i.test(mar.testo),
           mar && mar.titolo);

  console.log('\n23. Classifica della lega');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'lega.json': null } }));
  verifica('senza il file della lega nessuna classifica inventata', el.classifica.innerHTML === '');
  const squadreLega = [...new Set(base.p.map(a => a[4]))];
  const finta = squadreLega.map((s, k) => [k + 1, s, 1, k < 5 ? 1 : 0, 0, k < 5 ? 0 : 1, 2, 1, 1, k < 5 ? 3 : 0, 70.5 - k]);
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'lega.json': { aggiornato: '2026-09-22T10:00:00+00:00', classifica: finta } } }));
  const cla = el.classifica.innerHTML;
  verifica('classifica vera: 10 squadre in ordine, con stemma, punti e fantapunti', (cla.match(/class="stemma"/g) || []).length === 13
           && cla.indexOf(squadreLega[0]) < cla.indexOf(squadreLega[9]) && cla.includes('<i>FP</i><b>70,5</b>') && cla.includes('<i>G</i><b>1</b>'));
  verifica('la tua squadra in evidenza', new RegExp('<div class="team cl io"><span class="pos cond">\\d+</span>').test(cla));
  verifica('nessun credito mostrato', !/credit/i.test(cla));
  ({ el } = await avvia({ adesso: giovedi, dati: { 'lega.json': { aggiornato: '2026-09-14T10:00:00+00:00',
          classifica: squadreLega.map((s, k) => [k + 1, s, 0, 0, 0, 0, 0, 0, 0, 0, 0]) } } }));
  verifica('prima della prima giornata niente spiegazioni, solo la data', !/Si comincia/.test(el.classifica.innerHTML)
           && /Aggiornata lun 14 set/.test(el.classifica.innerHTML));

  console.log('\n24. Avvio, gesti, orari dei tuoi, formazione da copiare');
  const avvii = [...html.matchAll(/<link rel="apple-touch-startup-image" media="[^"]+" href="(img\/avvio\/[^"]+\.png)">/g)].map(m => m[1]);
  verifica('immagini d\'avvio per gli iPhone, e i file ci sono', avvii.length >= 10 && avvii.every(f => png(path.join(REPO, f))), avvii.length + ' immagini');
  const senzaSorprese = { 'titolari.json': null, 'infortuni.json': null };
  ({ t, el } = await avvia({ adesso: giovedi, dati: senzaSorprese }));
  verifica('la schermata d\'apertura sfuma quando i dati sono pronti', el.avvio.classList.contains('via'));
  verifica('gesti: pannelli da trascinare in giù, schede da scorrere', /function trascinaPerChiudere/.test(html)
           && /dataset\.verso/.test(html) && /changedTouches/.test(html));
  g = t.prossima();
  verifica('niente più «Copia la formazione» (sul telefono si fa prima a mano)', !/copia-formazione|testoFormazione/.test(html));
  verifica('barra come su iOS 26: lente di vetro da trascinare col dito, sempre grande e fissa',
           /setPointerCapture/.test(html) && /pointermove/.test(html) && !/classList\.toggle\('mini'/.test(html)
           && (html.match(/<nav>[\s\S]*?<\/nav>/)[0].match(/<span>(Giornata|Rosa|Stagione|Lega)<\/span>/g) || []).join() === '<span>Giornata</span>,<span>Rosa</span>,<span>Stagione</span>,<span>Lega</span>');
  const portiereU = t.undici(g).P[0];
  const conPartite = { ...orariVeri, aggiornato: '2026-09-17T08:00:00+00:00', giornate: { ...orariVeri.giornate,
    '5': { ...orariVeri.giornate['5'], partite: [[portiereU.club, 'Squadra finta', '2026-09-19T16:00:00+00:00']] } } };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { ...senzaSorprese, 'orari.json': conPartite } }));
  verifica('sotto la maglia l\'avversario: magliettina, sigla e casa/fuori, senza «vs» né «@»', /<span class="cx"><svg[\s\S]*?<b>[A-Z]{3}<\/b><i>(casa|fuori)<\/i><\/span>/.test(el.campo.innerHTML) && !/<em>(vs|@)<\/em>/.test(el.campo.innerHTML));
  verifica('«Quando giocano i tuoi»: la partita con i tuoi, senza ripetere la scadenza (è già in cima alla Giornata)',
           /Quando giocano i tuoi/.test(el.quando.innerHTML) && el.quando.innerHTML.includes(portiereU.nome)
           && !/Scadenza della formazione/.test(el.quando.innerHTML), portiereU.nome);
  verifica('per giorno, con le maglie delle squadre e quanti dei tuoi sono in campo', /class="qg-giorno"/.test(el.quando.innerHTML)
           && /class="maglia"/.test(el.quando.innerHTML) && /in campo|solo panchina/.test(el.quando.innerHTML));
  t.apriGiocatore(portiereU.id);
  verifica('nella scheda anche l\'orario', /sab 18:00/.test(el['foglio-corpo'].innerHTML));
  ({ el } = await avvia({ adesso: giovedi, dati: { ...senzaSorprese, 'orari.json': { ...orariVeri, aggiornato: '2026-09-17T08:00:00+00:00',
          giornate: { ...orariVeri.giornate, '5': { ...orariVeri.giornate['5'], partite: undefined } } } } }));
  verifica('senza gli orari delle partite nessun orario inventato', el.quando.innerHTML === '' && !/class="ora"/.test(el.campo.innerHTML));

  console.log('\n26. Liquid Glass');
  verifica('intestazione normale: niente capsula che si stringe scorrendo (non piaceva)', !/body\.scorso|'scorso'/.test(html));
  verifica('moduli a sette tessere (una riga sola) di vetro (la lente da trascinare è tolta)', /\.moduli\{display:grid; grid-template-columns:repeat\(7,1fr\)/.test(html)
           && !/moduli-cursore/.test(html) && /function scegliModulo/.test(html));
  verifica('selettore di lega: cambio con la schermata della lega nuova e scorrimento del dito, nel verso giusto', /function avvioLega/.test(html)
           && /@keyframes lega-entra/.test(html) && /box\.addEventListener\('touchend'/.test(html) && /jarvis-verso/.test(html));
  verifica('barra e pulsanti tinti coi colori di marca della lega', /nav\{[^}]*color-mix\(in srgb,var\(--tema-a\)/.test(html));
  verifica('pannelli di vetro staccati dai bordi', /\.foglio\{left:8px; right:8px/.test(html));
  verifica('pulsanti di vetro che si illuminano al tocco', /\.luce::after/.test(html) && /--gx/.test(html));

  console.log('\n27. Rosa: maglie per reparto, elenco e filtri');
  const memRosa = {};
  ({ t, el } = await avvia({ adesso: giovedi, memoria: memRosa, dati: { 'titolari.json': indisp5, 'squadre.json': null, 'infortuni.json': null } }));
  const tessere = r => (r.match(/<button class="rc/g) || []).length;
  verifica('vista con le maglie: 25 giocatori per reparto, e l\'elenco con i dettagli pronto', el.rosa.dataset.vista === 'maglie'
           && tessere(el.rosa.innerHTML) === 25 && (el.rosa.innerHTML.match(/<div class="riga/g) || []).length === 25, tessere(el.rosa.innerHTML));
  const squalificato = el.rosa.innerHTML.match(new RegExp('<button class="rc fuori" data-id="' + d1 + '"[\\s\\S]*?</button>'));
  verifica('chi è fuori è sbiadito, con il motivo', !!squalificato && /Squalificato/.test(squalificato[0]));
  verifica('filtri con il numero di giocatori', /Fuori<b>2<\/b>/.test(el['rosa-comandi'].innerHTML) && /Tutti<b>25<\/b>/.test(el['rosa-comandi'].innerHTML),
           el['rosa-comandi'].innerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  const tocca = ds => el['rosa-comandi'].onclick({ target: { closest: () => ({ dataset: ds }) } });
  tocca({ filtro: 'fuori' });
  verifica('filtro «Fuori»: solo i due fuori', tessere(el.rosa.innerHTML) === 2 && el.rosa.innerHTML.includes('data-id="' + d1 + '"'));
  tocca({ filtro: 'tutti' });
  tocca({ vista: 'elenco' });
  verifica('vista a elenco, ricordata sul telefono', el.rosa.dataset.vista === 'elenco' && memRosa['jarvis-rosa-vista'] === 'elenco');
  ({ el } = await avvia({ adesso: giovedi, memoria: memRosa }));
  verifica('riaprendo l\'app resta l\'elenco', el.rosa.dataset.vista === 'elenco');

  console.log('\n28. Voti: com\'è andata, andamento, calendario dei tuoi');
  const martedi = '2026-09-15T12:00:00+02:00';
  ({ t } = await avvia({ adesso: martedi, dati: { 'titolari.json': null, 'infortuni.json': null, 'voti.json': null } }));
  const portieri = t.mia.filter(p => p.ruolo === 'P');
  const sa4 = {};
  t.mia.filter(p => p.ruolo !== 'P' || p === portieri[0]).forEach((p, k) => { sa4[p.id] = [6 + (k % 3) * 0.5, 5 + (k % 6)]; });
  const conVoti = { 'titolari.json': null, 'infortuni.json': null, 'consigli.json': null,
                    'voti.json': { aggiornato: '2026-09-15T08:00:00+00:00', giornate: { '4': sa4 } } };
  ({ t, el } = await avvia({ adesso: martedi, dati: conVoti }));
  let ca = t.comeAndata();
  verifica('prima della lega: com\'è andata la giornata 4 di Serie A', ca && ca.sa === 4 && !ca.g
           && /Serie A, giornata 4/.test(el.comeandata.innerHTML));
  verifica('nella Giornata solo una riga, che invita ad aprire', /class="invito"/.test(el.comeandata.innerHTML)
           && !/class="vr/.test(el.comeandata.innerHTML) && /Il migliore dei tuoi: .*, [\d,]+</.test(el.comeandata.innerHTML));
  t.apriComeAndata();
  let sc = el['sovra-corpo'].innerHTML;
  verifica('toccandola si apre in sovraimpressione, con tutti i tuoi', el.sovra.classList.contains('aperto')
           && (sc.match(/class="vr[ "]/g) || []).length === t.mia.length, (sc.match(/class="vr[ "]/g) || []).length);
  const conMalus = t.mia.find(p => sa4[p.id] && sa4[p.id][1] < sa4[p.id][0]);
  const f1 = x => x.toFixed(1).replace('.', ',');
  verifica('ogni fantavoto spiegato: voto e bonus o malus', conMalus
           && sc.includes('voto ' + f1(sa4[conMalus.id][0]) + ' · −' + f1(sa4[conMalus.id][0] - sa4[conMalus.id][1]) + ' di malus'), conMalus && conMalus.nome);
  verifica('prima della lega: nessun totale, nessuna spiegazione', !/massimo|non era ancora iniziata|Come si legge|class="chip/i.test(sc));
  t.chiudiSovra();
  verifica('e si chiude', !el.sovra.classList.contains('aperto'));
  // la stagione, con gli stessi voti
  verifica('la stagione ha la sua scheda, e nella Rosa non c\'è più la riga', !/id="stagione"/.test(html) && /<section id="s-stagione">/.test(html)
           && /La stagione/.test(el['s-stagione'].innerHTML));
  const st = t.stagione(), sst0 = el['s-stagione'].innerHTML;
  const piuAlto = Math.max(...t.mia.map(p => sa4[p.id] ? sa4[p.id][1] : 0));
  verifica('chi produce: i primi cinque nella scheda, dal più prolifico', (sst0.match(/class="vr prod"/g) || []).length === 5
           && Math.abs(st.righe[0].tot - piuAlto) < 1e-9 && st.righe.every((x, i) => !i || st.righe[i - 1].tot >= x.tot)
           && sst0.includes('tutti i ' + t.mia.length + ' ›'), st.righe[0].p.nome);
  verifica('gol, assist e ammonizioni dei tuoi in fondo alla Rosa, non nella Stagione', ['Gol', 'Assist', 'Ammonizioni'].every(k => el['rosa-numeri'].innerHTML.includes(k))
           && !/La rosa in numeri/.test(sst0));
  t.apriProduttori();
  verifica('«tutti»: in sovraimpressione tutti i tuoi', (el['sovra-corpo'].innerHTML.match(/class="vr prod"/g) || []).length === t.mia.length);
  t.chiudiSovra();
  // giornata per giornata, da navigare
  const sa3 = {};
  t.mia.forEach((p, k) => { sa3[p.id] = [6, 4 + (k % 3)]; });
  ({ t, el } = await avvia({ adesso: martedi, dati: Object.assign({}, conVoti, { 'voti.json': { aggiornato: 'x', giornate: { '3': sa3, '4': sa4 } } }) }));
  const st2 = t.stagione();
  verifica('giornata per giornata: i migliori 11 di ogni giornata, reparto per reparto', st2.per.length === 2 && st2.per.every(x =>
           x.scelti.length === 11 && x.scelti.filter(p => p.ruolo === 'D').length === 4
           && Math.abs(x.tot - ['P', 'D', 'C', 'A'].reduce((s, r) => s + x.reparti[r], 0)) < 1e-9), st2.per.map(x => x.tot).join(' e '));
  const altraSt = st2.per[0].sa;
  sc = el['s-stagione'].innerHTML;
  verifica('prima della lega: il grafico ha solo le giornate da giocare, vuote', (sc.match(/class="lg-vuota"/g) || []).length === 8
           && !/lg-col fatta/.test(sc) && /0 di 34/.test(sc));
  verifica('e l\'affidabilità dice che non c\'è ancora niente', /Affidabilità di Jarvis/.test(sc) && /Ancora niente/.test(sc) && /<b>0<\/b> di 34/.test(sc));
  t.apriUndiciGiornata(altraSt);
  sc = el['sovra-corpo'].innerHTML;
  verifica('«gli 11 della giornata»: sul campo, una maglia col fantavoto per ognuno', /class="campo entra campo-voti"/.test(sc)
           && (sc.match(/<button class="gioc/g) || []).length === 11 && (sc.match(/class="voto fv-/g) || []).length === 11
           && !/Jarvis aveva anche|nel consiglio di Jarvis/.test(sc));
  t.chiudiSovra();
  ({ t, el } = await avvia({ adesso: martedi, dati: conVoti }));    // di nuovo una giornata sola, per le prove che seguono
  const QM = [{ D: 4, C: 3, A: 3 }, { D: 4, C: 4, A: 2 }, { D: 4, C: 5, A: 1 }];
  const meglioAtteso = Math.max(...QM.map(q => ['P', 'D', 'C', 'A'].reduce((s, r) => s + t.mia
    .filter(p => p.ruolo === r && sa4[p.id]).map(p => sa4[p.id][1]).sort((a, b) => b - a)
    .slice(0, r === 'P' ? 1 : q[r]).reduce((x, y) => x + y, 0), 0)));
  verifica('il migliore possibile con i voti veri, difesa a quattro', Math.abs(ca.migliore.tot - meglioAtteso) < 1e-9
           && ca.migliore.scelti.filter(p => p.ruolo === 'D').length === 4, ca.migliore.tot);
  verifica('prima della lega nessuna notifica dei voti', !t.avvisi(t.prossima()).some(a => a.id.startsWith('voti-')));
  const conVotoC = t.mia.find(p => p.ruolo === 'C' && sa4[p.id]);
  t.apriGiocatore(conVotoC.id);
  verifica('andamento nella scheda del giocatore', /Fantavoto giornata per giornata/.test(el['foglio-corpo'].innerHTML)
           && el['foglio-corpo'].innerHTML.includes('Ultime: ' + sa4[conVotoC.id][1].toFixed(1).replace('.', ',')), conVotoC.nome);
  const senzaVoto = portieri.find(p => !sa4[p.id] && t.avversarioClub(p.club, 4));
  if (senzaVoto) {
    t.apriGiocatore(senzaVoto.id);
    verifica('chi non ha preso voto: s.v.', /s\.v\./.test(el['foglio-corpo'].innerHTML), senzaVoto.nome);
  }
  verifica('com\'è andata sparisce dopo la scadenza della giornata dopo',
           !(await avvia({ adesso: '2026-09-18T21:00:00+02:00', dati: conVoti })).t.comeAndata());
  // giornata 1 di lega (Serie A 5): consiglio salvato, un difensore titolare senza voto
  const perRuolo = r => t.mia.filter(p => p.ruolo === r);
  const titolariG1 = [...perRuolo('P').slice(0, 1), ...perRuolo('D').slice(0, 4), ...perRuolo('C').slice(0, 3), ...perRuolo('A').slice(0, 3)];
  const panchinaG1 = t.mia.filter(p => !titolariG1.includes(p));
  const sa5 = {};
  t.mia.forEach((p, k) => { sa5[p.id] = [6, 6 + (k % 4)]; });
  delete sa5[titolariG1[1].id];
  const entra = panchinaG1.find(p => p.ruolo === 'D');
  const attesoJ = titolariG1.filter(p => sa5[p.id]).reduce((s, p) => s + sa5[p.id][1], 0) + sa5[entra.id][1];
  // senza il risultato vero della lega (dal 21/09 il file vero lo ha): qui si prova solo l'undici di Jarvis
  ({ t, el } = await avvia({ adesso: '2026-09-22T12:00:00+02:00', dati: { 'titolari.json': null, 'infortuni.json': null, 'lega.json': null,
          'voti.json': { aggiornato: 'x', giornate: { '4': sa4, '5': sa5 } },
          'consigli.json': { giornate: { '1': { sa: 5, undici: { '4-3-3': titolariG1.map(p => p.id) }, panchina: { '4-3-3': panchinaG1.map(p => p.id) } } } } } }));
  ca = t.comeAndata();
  verifica('giornata 1 di lega: l\'undici di Jarvis con la sostituzione della lega', ca && ca.g && ca.g[0] === 1 && ca.consiglio
           && Math.abs(ca.consiglio.tot - attesoJ) < 1e-9 && ca.consiglio.cambi === 1, ca && ca.consiglio && ca.consiglio.tot);
  verifica('nella Giornata una riga: l\'undici di Jarvis', /Con l'undici di Jarvis [\d,]+</.test(el.comeandata.innerHTML),
           (el.comeandata.innerHTML.match(/Con l'undici di Jarvis [^<]*/) || [])[0]);
  t.apriComeAndata();
  sc = el['sovra-corpo'].innerHTML;
  verifica('in sovraimpressione: l\'undici di Jarvis con la sostituzione, niente massimo', /Con l'undici di Jarvis \(4-3-3\)/.test(sc)
           && /1 titolare senza voto, sostituito dalla panchina/.test(sc) && !/massimo/i.test(sc)
           && (sc.match(/class="chip j"/g) || []).length === 11);
  // con il risultato vero, dal calendario di Leghe
  const conRisultato = { 'titolari.json': null, 'infortuni.json': null,
    'lega.json': { aggiornato: '2026-09-22T10:00:00+00:00', classifica: finta, risultati: { '1': [[AVV1, 66, t.ME, 70.5, 1, 2]] } },
    'voti.json': { aggiornato: 'x', giornate: { '4': sa4, '5': sa5 } },
    'consigli.json': { giornate: { '1': { sa: 5, undici: { '4-3-3': titolariG1.map(p => p.id) }, panchina: { '4-3-3': panchinaG1.map(p => p.id) } } } } };
  ({ t, el } = await avvia({ adesso: '2026-09-22T12:00:00+02:00', dati: conRisultato }));
  verifica('con il risultato di Leghe: il punteggio vero nella riga', /Finita 2-1, 70,5 a 66,0 · Jarvis [\d,]+</.test(el.comeandata.innerHTML),
           (el.comeandata.innerHTML.match(/Finita [^<]*/) || [])[0]);
  t.apriComeAndata();
  sc = el['sovra-corpo'].innerHTML;
  const scarto = attesoJ - 70.5;
  verifica('in sovraimpressione il risultato vero e, accanto, quanto avrebbe fatto Jarvis', sc.includes('70,5') && sc.includes('66,0')
           && sc.includes(AVV1) && sc.includes(f1(Math.abs(scarto)) + (scarto > 0 ? ' in più' : ' in meno')), f1(scarto));
  verifica('e la notifica «com\'è andata»', t.avvisi(t.prossima()).some(a => a.id === 'voti-5' && /^Giornata 1: com'è andata/.test(a.titolo)));
  // calendario dei tuoi
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': sq2 } }));
  g = t.prossima();
  const p3 = t.prossimi3(t.mia[0], g);
  verifica('calendario dei tuoi: i prossimi 3 avversari, dalla giornata che si gioca', p3.length === 3 && p3[0].sa === g[1]
           && p3.every(x => ['facile', 'media', 'dura', 'nd'].includes(x.livello)), p3.map(x => x.avv + ' ' + x.livello).join(', '));
  verifica('squadre tutte nella media: pallini gialli', p3.some(x => x.livello === 'media') && p3.every(x => x.livello === 'media' || x.livello === 'nd'));
  verifica('pallini sotto ogni maglia della rosa', (el.rosa.innerHTML.match(/class="cal3"/g) || []).length === 25);
  t.apriGiocatore(t.mia[0].id);
  verifica('nella scheda la riga «Prossime 3»', /Prossime 3/.test(el['foglio-corpo'].innerHTML));
  console.log('\n29. Tabellone e forma della lega');
  const sfidaG = gio => BASE0.g[gio - 1][3].find(([a, b]) => a === BASE0.me || b === BASE0.me);
  const risultatoG = (gio, fpMio, fpAvv, golMio = 1, golAvv = 1) => {
    const [a, b] = sfidaG(gio), casaMe = a === BASE0.me;
    return casaMe ? [a, fpMio, b, fpAvv, golMio, golAvv] : [a, fpAvv, b, fpMio, golAvv, golMio];
  };
  const vittoriaG1 = risultatoG(1, 70.5, 66, 2, 1), sconfittaG1 = risultatoG(1, 60, 75, 0, 3), pariG1 = risultatoG(1, 65, 65, 1, 1);
  const seiGiornate = { 1: [vittoriaG1], 2: [risultatoG(2, 60, 60, 1, 1)], 3: [risultatoG(3, 55, 65, 0, 2)],
    4: [risultatoG(4, 68, 50, 3, 1)], 5: [risultatoG(5, 72, 71, 1, 1)], 6: [risultatoG(6, 64, 64, 2, 2)] };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'lega.json': { aggiornato: 'x', classifica: finta, risultati: seiGiornate } } }));
  verifica('la forma: esiti delle ultime 5 giornate già giocate, dai gol come la classifica (72 a 71 ma 1-1 è un pari)',
           t.forma(t.ME).join('') === 'NPVNN', t.forma(t.ME).join(''));
  verifica('una squadra senza risultati: forma vuota, niente inventato', t.forma('Squadra Mai Vista').length === 0);
  verifica('i pallini della forma in classifica', (el.classifica.innerHTML.match(/class="forma"/g) || []).length > 0
           && /class="fp v"/.test(el.classifica.innerHTML) && /class="fp n"/.test(el.classifica.innerHTML)
           && /class="fp p"/.test(el.classifica.innerHTML));
  verifica('nel pallino la lettera: W vinta, = pari, L persa', />W<\/i>/.test(el.classifica.innerHTML) && />=<\/i>/.test(el.classifica.innerHTML)
           && />L<\/i>/.test(el.classifica.innerHTML));
  verifica('sotto ogni squadra il dettaglio con le intestazioni, e i punti in un riquadro loro',
           (el.classifica.innerHTML.match(/class="cl-st"/g) || []).length === finta.length
           && ['G', 'V', 'N', 'P', 'GF', 'GS', 'FP'].every(k => el.classifica.innerHTML.includes('<i>' + k + '</i>'))
           && (el.classifica.innerHTML.match(/<i>PT<\/i>/g) || []).length === finta.length);

  // il tabellone: il punteggio vero al posto di «VS» nella testata, finché resta questa la giornata mostrata
  ({ el } = await avvia({ adesso: '2026-09-20T22:40:00+02:00',
    dati: { 'lega.json': { aggiornato: 'x', classifica: finta, risultati: { 1: [vittoriaG1] } } } }));
  verifica('ancora giornata 1: il punteggio vero al posto di «VS»', el.vs.textContent === '70,5 - 66,0', el.vs.textContent);
  verifica('hai vinto: la testata festeggia', el['vs-riga'].classList.contains('vinta') && !el['vs-riga'].classList.contains('persa'));

  ({ el } = await avvia({ adesso: '2026-09-20T22:40:00+02:00',
    dati: { 'lega.json': { aggiornato: 'x', classifica: finta, risultati: { 1: [sconfittaG1] } } } }));
  verifica('hai perso: niente festeggiamento', el.vs.textContent === '60,0 - 75,0'
           && !el['vs-riga'].classList.contains('vinta') && el['vs-riga'].classList.contains('persa'), el.vs.textContent);

  ({ el } = await avvia({ adesso: '2026-09-20T22:40:00+02:00',
    dati: { 'lega.json': { aggiornato: 'x', classifica: finta, risultati: { 1: [pariG1] } } } }));
  verifica('pareggio: il punteggio si vede, né vinta né persa', el.vs.textContent === '65,0 - 65,0'
           && !el['vs-riga'].classList.contains('vinta') && !el['vs-riga'].classList.contains('persa'));

  ({ el } = await avvia({ adesso: '2026-09-20T22:50:00+02:00',
    dati: { 'lega.json': { aggiornato: 'x', classifica: finta, risultati: { 1: [vittoriaG1] } } } }));
  verifica('passata alla giornata 2, senza un suo risultato: torna «VS»', el.vs.textContent === 'VS'
           && !el['vs-riga'].classList.contains('vinta') && !el['vs-riga'].classList.contains('persa'), el.vs.textContent);

  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'lega.json': { aggiornato: 'x', classifica: finta, risultati: { 1: [risultatoG(1, 0, 70, 0, 3)] } } } }));
  verifica('non schierata (0 fantapunti): a tavolino, nessun risultato giocato nei confronti', t.risultatoLega(1) === null && !!t.forfaitLega(1) && el.vs.textContent === 'VS');
  ({ t } = await avvia({ adesso: giovedi, dati: { 'lega.json': { aggiornato: 'x', classifica: finta, risultati: { 1: [risultatoG(1, 70.5, 0, 3, 0)] } } } }));
  verifica('forfait dell avversario: il tuo risultato resta valido', !!t.risultatoLega(1) && t.risultatoLega(1).golMio === 3 && !t.forfaitLega(1));

  ({ el } = await avvia({ adesso: giovedi, dati: { 'lega.json': null } }));
  verifica('senza il file della lega: niente forma, niente tabellone', el.vs.textContent === 'VS' && el.classifica.innerHTML === '');

  // 22/09/2026: i posti guadagnati o persi rispetto alla giornata precedente (proposta dell'utente)
  const [T1, T2, T3] = squadreLega, restoLega = squadreLega.slice(3);
  const partitaMov = (casa, fuori, fpCasa, fpFuori) => [casa, fpCasa, fuori, fpFuori, 2, 0];
  const risMov = { 1: [partitaMov(T1, restoLega[0], 80, 10), partitaMov(T2, restoLega[1], 75, 10), partitaMov(T3, restoLega[2], 70, 10)],
    2: [partitaMov(restoLega[3], restoLega[4], 50, 40)] };
  const classificaMov = [[1, T2, 2, 2, 0, 0, 4, 0, 4, 6, 150], [2, T1, 2, 2, 0, 0, 4, 0, 4, 6, 145], [3, T3, 2, 1, 0, 1, 2, 1, 1, 3, 120]]
    .concat(restoLega.map((s, k) => [k + 4, s, 1, 0, 0, 1, 0, 2, -2, 0, 40]));
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'lega.json': { aggiornato: 'x', classifica: classificaMov, risultati: risMov } } }));
  const mov = t.movimentoLega();
  verifica('T2 ha scavalcato T1 tra la giornata prima e oggi: sale di 1, T1 scende di 1', mov[T2] === 1 && mov[T1] === -1,
           JSON.stringify(mov));
  verifica('T3 è rimasta al suo posto: 0, non «niente»', mov[T3] === 0);
  verifica('in classifica la freccia su (verde), giù (rossa) e pari (grigia)', /class="cl-mov su"/.test(el.classifica.innerHTML)
           && /class="cl-mov giu"/.test(el.classifica.innerHTML) && /class="cl-mov pari"/.test(el.classifica.innerHTML));
  verifica('accanto a chi sale c\'è ▲1, a chi scende ▼1', el.classifica.innerHTML.includes('▲1') && el.classifica.innerHTML.includes('▼1'));

  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'lega.json': { aggiornato: 'x', classifica: finta, risultati: { 1: [vittoriaG1] } } } }));
  verifica('con una sola giornata nessuna freccia: dato non inventato', Object.keys(t.movimentoLega()).length === 0
           && !/cl-mov/.test(el.classifica.innerHTML));

  console.log('\n30. Quanto si avvicina Jarvis (l\'accuratezza del consiglio)');
  const sa6 = {};
  t.mia.forEach((p, k) => { sa6[p.id] = [6, 5 + (k % 5)]; });
  const consigliG1 = { '1': { sa: 5, undici: { '4-3-3': titolariG1.map(p => p.id) }, panchina: { '4-3-3': panchinaG1.map(p => p.id) } } };
  const senzaConsiglio2 = { 'titolari.json': null, 'infortuni.json': null,
    'voti.json': { aggiornato: 'x', giornate: { '4': sa4, '5': sa5, '6': sa6 } },
    'consigli.json': null };
  ({ t, el } = await avvia({ adesso: giovedi, dati: senzaConsiglio2 }));
  verifica('senza nessun consiglio salvato: niente da valutare', t.accuratezzaConsiglio(t.stagione().per) === null);
  verifica('niente percentuale di Jarvis se non c\'è niente da valutare',
           /Ancora niente/.test(el['s-stagione'].innerHTML) && !/possibili<\/b>/.test(el['s-stagione'].innerHTML));
  // giornata 1: il consiglio salvato con la sostituzione della lega (sotto il massimo);
  // giornata 2: il consiglio coincide esattamente col migliore possibile, preso da lì
  const conSoloG1 = Object.assign({}, senzaConsiglio2, { 'consigli.json': { giornate: consigliG1 } });
  ({ t, el } = await avvia({ adesso: giovedi, dati: conSoloG1 }));
  const g2prima = t.stagione().per.find(x => x.g && x.g[0] === 2);
  verifica('giornata di lega senza un suo consiglio: nessun valore, non zero', g2prima && g2prima.consiglio === null);
  const consigliG1eG2 = Object.assign({}, consigliG1, { '2': { sa: 6,
    undici: { [g2prima.modulo]: g2prima.scelti.map(p => p.id) }, panchina: { [g2prima.modulo]: [] } } });
  const legaG1G2 = { aggiornato: 'x', classifica: finta, risultati: { 1: [risultatoG(1, 66, 68, 1, 1)], 2: [risultatoG(2, 70, 60, 2, 0)] } };
  ({ t, el } = await avvia({ adesso: giovedi, dati: Object.assign({}, senzaConsiglio2, { 'consigli.json': { giornate: consigliG1eG2 }, 'lega.json': legaG1G2 }) }));
  let s = t.stagione();
  const g1 = s.per.find(x => x.g && x.g[0] === 1), g2 = s.per.find(x => x.g && x.g[0] === 2);
  verifica('il consiglio di giornata 1: gli stessi punti visti in «Com\'è andata»', g1 && circa(g1.consiglio, attesoJ), g1 && g1.consiglio);
  verifica('il consiglio di giornata 2: coincide col massimo, preso da lì', g2 && circa(g2.consiglio, g2.tot), g2 && [g2.consiglio, g2.tot]);
  verifica('il consiglio non supera mai il massimo di quella giornata', s.per.filter(x => x.consiglio !== null).every(x => x.consiglio <= x.tot + 1e-9));
  const acc = t.accuratezzaConsiglio(s.per);
  verifica('l\'accuratezza: solo le giornate valutabili, sommate', acc && acc.n === 2
           && circa(acc.consiglio, g1.consiglio + g2.consiglio) && circa(acc.massimo, g1.tot + g2.tot)
           && circa(acc.media, 100 * (g1.consiglio + g2.consiglio) / (g1.tot + g2.tot)), acc);
  sc = el['s-stagione'].innerHTML;
  const corto = x => Math.abs(x - Math.round(x)) < 0.05 ? String(Math.round(x)) : f1(x);
  verifica('affidabilità: la percentuale, i punti su quelli possibili e le giornate calcolate',
           sc.includes(Math.round(acc.media) + '%') && sc.includes(corto(acc.consiglio) + ' su ' + corto(acc.massimo) + ' possibili')
           && /<b>2<\/b> di 34/.test(sc) && (sc.match(/<i class="fatta">/g) || []).length === 2 && /class="af-livello">indicativa/.test(sc));
  const ioF = finta.find(r => r[1] === t.ME);
  verifica('in lega: posizione, forma dai gol (pari e vittoria) e andamento', sc.includes('<div class="lg-pos cond">' + ioF[0] + '°</div>')
           && /<div class="lg-forma"><i class="n">=<\/i><i class="v">W<\/i><i class=""><\/i>/.test(sc) && /class="lg-trend"/.test(sc));
  verifica('in lega: vinte, pari, perse e gol in una riga a parte, sotto', sc.includes('Vinte <b>' + ioF[3] + '</b> · pari <b>' + ioF[4]
           + '</b> · perse <b>' + ioF[5] + '</b>') && sc.includes('Gol <b>' + ioF[6] + '</b> fatti · <b>' + ioF[7] + '</b> subiti'));
  verifica('il grafico: le due giornate di lega, colorate per esito, aperto sull\'ultima', (sc.match(/lg-col fatta/g) || []).length === 2
           && sc.includes('lg-col fatta sel" data-sa="' + g2.sa + '"') && /class="lg-bar n"/.test(sc) && /class="lg-bar v"/.test(sc)
           && (sc.match(/class="lg-jarvis"/g) || []).length === 2 && (sc.match(/class="lg-vuota"/g) || []).length === 6);
  verifica('tu, Jarvis e il massimo della giornata 2', sc.includes('Tu 70') && sc.includes('Jarvis ' + corto(g2.consiglio)) && sc.includes('Max ' + corto(g2.tot)));
  t.scegliGiornata(g1.sa);
  const cf1 = el['st-confronto'].innerHTML;
  verifica('toccando la giornata 1: tu, Jarvis, il massimo e le pillole', cf1.includes('Tu 66') && cf1.includes('Jarvis ' + corto(g1.consiglio))
           && cf1.includes(corto(g1.tot - 66) + ' punti lasciati in panchina')
           && (g1.consiglio > 66 ? cf1.includes('+' + corto(g1.consiglio - 66) + ' seguendo Jarvis') : true), cf1.match(/<span>[^<]*<\/span>/g));
  verifica('e sotto il risultato e i reparti in una barra', /<b class="n">1-1<\/b>/.test(el['st-giornata'].innerHTML) && /class="rp"/.test(el['st-giornata'].innerHTML)
           && el['st-grafico'].innerHTML.includes('lg-col fatta sel" data-sa="' + g1.sa + '"'));
  t.apriUndiciGiornata(g1.sa);
  sc = el['sovra-corpo'].innerHTML;
  const idG1 = titolariG1.map(p => p.id), presiG1 = g1.scelti.filter(p => idG1.includes(p.id)).length, altriG1 = titolariG1.filter(p => !g1.scelti.some(q => q.id === p.id));
  verifica('gli 11 della giornata 1: Jarvis e il tuo punteggio in cima, l\'anello su chi Jarvis aveva scelto',
           sc.includes('Jarvis ' + corto(g1.consiglio)) && sc.includes('Tu 66') && (sc.match(/class="gioc jarvis"/g) || []).length === presiG1
           && sc.includes('<b>' + presiG1 + ' su 11</b>'), presiG1 + ' su 11');
  verifica('e sotto le altre scelte di Jarvis, col loro voto', altriG1.length === 0 ? !/Jarvis aveva anche/.test(sc)
           : /Jarvis aveva anche/.test(sc) && altriG1.every(p => sc.includes('<button class="u11-alt" data-id="' + p.id + '"')), altriG1.length);
  t.apriUndiciGiornata(g2.sa);
  verifica('gli 11 della giornata 2, dove Jarvis ha preso il massimo: 11 su 11, nessun altro', el['sovra-corpo'].innerHTML.includes('<b>11 su 11</b>')
           && !/Jarvis aveva anche/.test(el['sovra-corpo'].innerHTML));
  t.scegliGiornata(4);   // Serie A 4: prima della lega, non è una colonna del grafico
  verifica('una giornata di sola Serie A non si sceglie', el['st-grafico'].innerHTML.includes('lg-col fatta sel" data-sa="' + g1.sa + '"'));
  t.chiudiSovra();

  console.log('\n31. Il modificatore di difesa (portiere + i 3 migliori difensori)');
  // la tabella della lega, agli estremi: gli scalini sono il punto delicato
  verifica('la tabella della lega, scalino per scalino',
           t.bonusModificatore(5.99) === 0 && t.bonusModificatore(6) === 1
           && t.bonusModificatore(6.24) === 1 && t.bonusModificatore(6.25) === 2
           && t.bonusModificatore(6.5) === 3 && t.bonusModificatore(6.74) === 3
           && t.bonusModificatore(6.75) === 4.5 && t.bonusModificatore(6.99) === 4.5
           && t.bonusModificatore(7) === 6 && t.bonusModificatore(9) === 6);
  verifica('i voti si simulano a mezzi punti, dentro la scala',
           t.arrotondaVoto(6.3) === 6.5 && t.arrotondaVoto(6.1) === 6 && t.arrotondaVoto(-3) === 1
           && t.arrotondaVoto(12) === 10);

  ({ t, el } = await avvia({ adesso: giovedi }));
  const gm = t.prossima();
  const dif = t.mia.filter(p => p.ruolo === 'D'), por = t.mia.filter(p => p.ruolo === 'P');
  verifica('con i voti veri il modificatore è misurabile', t.votoAtteso(dif[0]) !== null, t.votoAtteso(dif[0]));
  const m1 = t.modificatoreAtteso(por[0], dif.slice(0, 4));
  verifica('le probabilità delle fasce fanno uno', m1 && circa(m1.fasce.reduce((s, f) => s + f.prob, 0), 1), m1 && m1.fasce);
  verifica('stesso blocco, stesso risultato: il seme è fisso, non balla a ogni tocco',
           circa(t.modificatoreAtteso(por[0], dif.slice(0, 4)).atteso, m1.atteso), m1.atteso);

  // difesa a cinque: contano ancora solo i 3 migliori difensori (prima si toglieva solo il peggiore e la media usciva gonfiata)
  dif.forEach((p, k) => { p.mv = k < 3 ? 7.8 : 4.5; p.pgv = 10; });
  t.stimaVoti();
  const m3 = t.modificatoreAtteso(por[0], dif.slice(0, 3)), m5 = t.modificatoreAtteso(por[0], dif.slice(0, 5));
  verifica('con cinque difensori il modificatore conta i 3 migliori: i due più deboli non gonfiano la media',
           m3 && m5 && Math.abs(m5.media - m3.media) < 0.15, m3 && m5 && [m3.media, m5.media]);

  // un blocco modForte rende più di uno modDebole, e nessuno dei due è una certezza
  t.mia.forEach(p => { if (p.ruolo === 'D' || p.ruolo === 'P') { p.mv = 7.4; p.pgv = 10; } });
  t.stimaVoti();
  const modForte = t.modificatoreAtteso(por[0], dif.slice(0, 4));
  t.mia.forEach(p => { if (p.ruolo === 'D' || p.ruolo === 'P') p.mv = 5.4; });
  t.stimaVoti();
  const modDebole = t.modificatoreAtteso(por[0], dif.slice(0, 4));
  verifica('un blocco da voti alti rende più di uno da voti bassi',
           modForte.atteso > modDebole.atteso, [modForte.atteso, modDebole.atteso]);
  verifica('e non è mai una certezza: le fasce restano più di una',
           modForte.fasce.length > 1 || modDebole.fasce.length > 1, [modForte.fasce.length, modDebole.fasce.length]);

  /* il cuore della cosa: con quattro difensori il peggiore viene scartato, quindi UNO
     da bei bonus e voti scarsi è gratis (il suo voto cade), DUE no (il secondo entra
     nella media e costa uno scalino). Jarvis deve accorgersene da solo.
     Il portiere va rimesso a posto: resta nella media tutte le volte. */
  t.mia.forEach(p => {
    if (p.ruolo === 'D') { p.mv = 6.5; p.fm = 6; p.pgv = 10; }
    if (p.ruolo === 'P') { p.mv = 6.5; p.pgv = 10; }
  });
  const scarsi = dif.slice(0, 2);
  scarsi.forEach(p => { p.mv = 4.8; p.fm = 6.8; });   // voti pessimi, ma tanti bonus
  t.stimaVoti();
  const blo = t.bloccoDifensivo(t.mia.filter(p => t.disponibile(p, gm[2])), gm, 4);
  const buoni = t.mia.filter(p => p.ruolo === 'D' && scarsi.indexOf(p) < 0);
  const mod0 = t.modificatoreAtteso(por[0], buoni.slice(0, 4)).atteso;
  const mod1 = t.modificatoreAtteso(por[0], [scarsi[0]].concat(buoni.slice(0, 3))).atteso;
  const mod2 = t.modificatoreAtteso(por[0], scarsi.concat(buoni.slice(0, 2))).atteso;
  /* il secondo difensore da voti scarsi costa più del primo: il peggiore dei quattro
     viene scartato, quindi il primo se lo assorbe quasi tutto il conto, il secondo
     finisce dentro la media per forza. È la ragione per cui la difesa va scelta a
     blocco e non uno per uno, e vale sempre, non solo su questi numeri. */
  verifica('il secondo difensore da voti scarsi costa più del primo (il peggiore viene scartato)',
           mod0 - mod1 > 0 && mod1 - mod2 > mod0 - mod1,
           'primo −' + (mod0 - mod1).toFixed(2) + ', secondo −' + (mod1 - mod2).toFixed(2));
  verifica('e infatti non ne prende due', blo && blo.D.filter(p => scarsi.indexOf(p) >= 0).length <= 1,
           blo && blo.D.filter(p => scarsi.indexOf(p) >= 0).length + ' dei due nel blocco');
  // il blocco scelto non può rendere meno di quello preso uno per uno: quello è tra i candidati
  const naive = t.mia.filter(p => t.disponibile(p, gm[2]) && p.ruolo === 'D')
                     .sort((x, y) => t.punteggio(y, gm) - t.punteggio(x, gm)).slice(0, 4);
  const pnaive = t.mia.filter(p => t.disponibile(p, gm[2]) && p.ruolo === 'P')
                      .sort((x, y) => t.punteggio(y, gm) - t.punteggio(x, gm))[0];
  const totNaive = t.punteggio(pnaive, gm) + naive.reduce((s, p) => s + t.punteggio(p, gm), 0)
                   + t.modificatoreAtteso(pnaive, naive).atteso;
  verifica('il blocco scelto non rende mai meno di quello preso uno per uno',
           blo && blo.tot >= totNaive - 1e-9, blo && [blo.tot, totNaive]);
  verifica('e l\'undici resta legale: un portiere, quattro difensori',
           (u2 => u2.P.length === 1 && u2.D.length === 4
                  && Object.values(u2).flat().length === 11)(t.undici(gm)));

  ({ t, el } = await avvia({ adesso: giovedi }));
  const mOgg = t.modificatoreAtteso(t.undici(t.prossima()).P[0], t.undici(t.prossima()).D);
  verifica('nella Giornata un riassunto: il modificatore atteso e la fascia più probabile (B5)',
           /class="invito"/.test(el.difesa.innerHTML) && /La difesa: \+?\d+,\d atteso/.test(el.difesa.innerHTML)
           && /Fascia più probabile/.test(el.difesa.innerHTML), (el.difesa.innerHTML.match(/La difesa: [^<]*/) || [])[0]);
  verifica('il banner mostra il numero calcolato, non un altro', el.difesa.innerHTML.includes(mOgg.atteso.toFixed(1).replace('.', ',')), mOgg.atteso);
  t.scegliModulo('3-5-2');
  verifica('cambiando modulo il banner si aggiorna da solo: con la difesa a tre sparisce', el.difesa.innerHTML === '');
  t.scegliModulo('4-4-2');
  verifica('e con la difesa a quattro torna, col numero di quell\'undici', /La difesa: \+?\d+,\d atteso/.test(el.difesa.innerHTML));
  verifica('il banner non si apre al tocco: niente vista del consiglio', typeof t.apriConsiglio === 'undefined');

  // senza voti non si inventa nulla: si torna alla scelta di prima
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'voti.json': null } }));
  verifica('senza voti il riquadro della difesa non compare, invece di mostrare zero',
           el.difesa.innerHTML === '', JSON.stringify(el.difesa.innerHTML));
  verifica('senza voti il modificatore resta spento, niente incertezza inventata',
           t.votoAtteso(t.mia.find(p => p.ruolo === 'D')) === null
           && t.bloccoDifensivo(t.mia, t.prossima(), 4) === null);
  verifica('e l\'undici si forma lo stesso, come prima',
           (u3 => u3.P.length === 1 && u3.D.length === 4
                  && Object.values(u3).flat().length === 11)(t.undici(t.prossima())));

  console.log('\n32. Il fantavoto atteso (dati/modello.json)');
  const m31 = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'modello.json'), 'utf8'));
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31 } }));
  g = t.prossima();
  const d31 = t.mia.find(p => p.ruolo === 'D' && t.disponibile(p, g[2]));
  const a31 = t.attesoModello('fantavoto', d31, g);
  verifica('fantavoto atteso dal modello, con la sua incertezza', a31 && a31.media > 3 && a31.media < 10 && a31.sd > 0.3 && a31.sd < 3,
           a31 && d31.nome + ' ' + a31.media.toFixed(2) + ' ± ' + a31.sd.toFixed(2));
  verifica('la scomposizione torna: base + casa + avversario + squadra',
           a31 && circa(a31.parti.base + a31.parti.casa + a31.parti.avv + a31.parti.squadra, a31.media));
  const tit31 = t.titolarita(d31, g);
  verifica('punteggio = fantavoto atteso + titolarità, come prima',
           circa(t.punteggio(d31, g), a31.media + (tit31 ? -0.4 + 1.6 * tit31.perc / 100 : 0)));
  t.CALCOLO_VECCHIO = true;
  const v31 = t.punteggio(d31, g);
  t.CALCOLO_VECCHIO = false;
  verifica('il calcolo di prima resta, per il confronto', circa(v31, t.punteggioVecchio(d31, g)) && !circa(v31, t.punteggio(d31, g)),
           v31.toFixed(2) + ' prima, ' + t.punteggio(d31, g).toFixed(2) + ' ora');
  const p31 = t.mia.find(p => p.ruolo === 'P');
  verifica('voto dei portieri: dove il modello non batte il calcolo di prima, resta quello',
           m31.voto.P.usa || t.attesoModello('voto', p31, g) === null);
  const vd31 = t.votoAtteso(d31, g), avd31 = t.attesoModello('voto', d31, g);
  verifica('voto dei difensori dal modello (va al modificatore)', !m31.voto.D.usa || (vd31 && avd31 && circa(vd31.media, avd31.media)),
           vd31 && vd31.media.toFixed(2));
  const u31 = t.undici(g);
  verifica('undici completo, difesa a quattro', [].concat(u31.P, u31.D, u31.C, u31.A).length === 11 && u31.D.length === 4);
  t.apriGiocatore(d31.id);
  verifica('nella scheda il fantavoto atteso, quanto balla e il perché', /Fantavoto atteso, se gioca/.test(el['foglio-corpo'].innerHTML)
           && /±/.test(el['foglio-corpo'].innerHTML) && /base \d/.test(el['foglio-corpo'].innerHTML));
  const m31b = JSON.parse(JSON.stringify(m31));
  m31b.fantavoto.A.usa = false;
  ({ t } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31b } }));
  const at31 = t.mia.find(p => p.ruolo === 'A');
  verifica('in un ruolo dove il modello non ha battuto il calcolo di prima, si usa quello', circa(t.punteggio(at31, g), t.punteggioVecchio(at31, g)));
  // «Quanto si avvicina Jarvis»: il consiglio del modello e quello del calcolo di prima
  const ids31 = r => t.mia.filter(p => p.ruolo === r).map(p => p.id);
  const und31 = [...ids31('P').slice(0, 1), ...ids31('D').slice(0, 4), ...ids31('C').slice(0, 3), ...ids31('A').slice(0, 3)];
  const vec31 = [...ids31('P').slice(1, 2), ...ids31('D').slice(1, 5), ...ids31('C').slice(1, 4), ...ids31('A').slice(1, 4)];
  const v5 = {};
  t.mia.forEach((p, k) => { v5[p.id] = [6, 6 + (k % 3)]; });
  ({ t, el } = await avvia({ adesso: '2026-09-22T12:00:00+02:00', dati: { 'modello.json': m31, 'titolari.json': null, 'infortuni.json': null,
          'voti.json': { aggiornato: 'x', giornate: { '5': v5 } },
          'consigli.json': { giornate: { '1': { sa: 5, undici: { '4-3-3': und31 }, undici_vecchio: { '4-3-3': vec31 } } } } } }));
  const x31 = t.stagione().per.find(x => x.g && x.g[0] === 1), acc31 = t.accuratezzaConsiglio(t.stagione().per);
  const somma31 = l => l.reduce((s, id) => s + v5[id][1], 0);
  verifica('per ogni giornata anche il consiglio del calcolo di prima', x31 && circa(x31.consiglio, somma31(und31))
           && circa(x31.consiglioPrima, somma31(vec31)), x31 && (x31.consiglio + ' e ' + x31.consiglioPrima));
  verifica('e nell\'accuratezza il totale del calcolo di prima (per tarare i pesi)', acc31 && circa(acc31.prima, somma31(vec31)));

  console.log('\n33. La probabilità di vincere la sfida (B3)');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31 } }));
  g = t.prossima();
  verifica('i gol con le fasce della lega: 1° a 66, poi uno ogni 5', t.golDa(65.5) === 0 && t.golDa(66) === 1 && t.golDa(70.5) === 1
           && t.golDa(71) === 2 && t.golDa(86) === 5 && t.golDa(101) === 8);
  const ps33 = t.probabilitaSfida(g);
  verifica('vittoria, pareggio e sconfitta: probabilità che sommano a 1', ps33 && [ps33.vittoria, ps33.pareggio, ps33.sconfitta].every(x => x >= 0 && x <= 1)
           && circa(ps33.vittoria + ps33.pareggio + ps33.sconfitta, 1),
           ps33 && [ps33.vittoria, ps33.pareggio, ps33.sconfitta].map(x => Math.round(100 * x) + '%').join(' / '));
  verifica('totali credibili: fantavoti degli undici più il modificatore', ps33 && ps33.mio > 55 && ps33.mio < 85 && ps33.loro > 55 && ps33.loro < 85,
           ps33 && ps33.mio.toFixed(1) + ' contro ' + ps33.loro.toFixed(1));
  t.stimaVoti();
  const ps33b = t.probabilitaSfida(g);
  verifica('ripetibile: ricalcolata da capo dà gli stessi numeri', ps33b && ps33b.vittoria === ps33.vittoria && ps33b.pareggio === ps33.pareggio);
  // un attaccante peggiore *se gioca* al posto del primo (la simulazione suppone che giochino
  // tutti: la titolarità resta nel consiglio, e scegliere per punteggio prendeva uno migliore in
  // campo ma a rischio panchina): la media dei totali scende. La vittoria invece può anche salire,
  // se quello nuovo balla di più, ed è proprio il punto di B3: quello che non può succedere è che
  // con meno punti, sugli stessi campioni, si vinca di più
  const fv33 = p => (t.attesoModello('fantavoto', p, g) || {}).media;
  // (nell'undici gli attaccanti non sono per forza i migliori se giocano: fuori quello col
  // fantavoto atteso più alto, dentro l'attaccante del listone col più basso: un panchinaro della
  // rosa può valere quasi uguale, e con i voti al mezzo punto la differenza sparisce (28/10/2026,
  // Maldini 6,73 per Esposito 6,77 dava totali identici)
  const u33 = ps33.s.mio.u, per33 = (a, b) => fv33(a) - fv33(b);
  const fuori33 = u33.A.slice().sort(per33).pop();
  const peggio33 = t.players.filter(p => p.ruolo === 'A' && !u33.A.includes(p) && fv33(p) !== undefined).sort(per33)[0];
  const tm33 = peggio33 ? t.totaliSquadra(Object.assign({}, u33, { A: u33.A.map(p => p === fuori33 ? peggio33 : p) }), g, 2000) : null;
  const media33 = x => x.reduce((a, b) => a + b, 0) / x.length;
  verifica('se l\'undici peggiora, la media dei totali scende', peggio33 && tm33 && fv33(peggio33) < fv33(fuori33) && media33(tm33) < ps33.mio,
           peggio33 && peggio33.nome + ' per ' + fuori33.nome + (tm33 ? ': ' + media33(tm33).toFixed(2) + ' contro ' + ps33.mio.toFixed(2) : ''));
  verifica('e con meno punti sugli stessi campioni la vittoria non sale', t.esitoSfida(ps33.tm.map(x => x - 3), ps33.tl).vittoria <= ps33.vittoria);
  verifica('nella sfida le probabilità vere al posto della barra «sulla carta»', /Vinci il <b>\d+%<\/b> · pareggi il \d+% · perdi il \d+%/.test(el.sfida.innerHTML)
           && /sf-barra tre/.test(el.sfida.innerHTML));
  t.chiudiSovra();
  const sug33 = t.suggerimentoSfida(g);
  verifica('il suggerimento, se c\'è: stesso ruolo, dalla panchina, conviene davvero', sug33 === null || (sug33.entra.ruolo === sug33.fuori.ruolo
           && 'CA'.includes(sug33.entra.ruolo) && !u33[sug33.entra.ruolo].includes(sug33.entra) && sug33.guadagno >= 0.02
           && /Per battere/.test(el.sfida.innerHTML)), sug33 ? sug33.entra.nome + ' per ' + sug33.fuori.nome + ', +' + Math.round(100 * sug33.guadagno) : 'nessuno');
  ({ t, el } = await avvia({ adesso: giovedi }));
  verifica('senza modello niente probabilità: resta il verdetto sulla carta', t.probabilitaSfida(t.prossima()) === null
           && /Sulla carta/.test(el.sfida.innerHTML) && !/Vinci il/.test(el.sfida.innerHTML));

  console.log('\n34. Il lucchetto');
  const L34 = require(path.join(REPO, 'scripts', 'lucchetto.js'));
  const aspetta = ms => new Promise(r => setTimeout(r, ms));
  const PW34 = 'una password di prova per jarvis';
  const { lk: lk34, chiave: ch34 } = await L34.nuovoLucchetto(PW34, 1000);
  const modello34 = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'modello.json'), 'utf8'));
  const chiusi34 = { 'lucchetto.json': lk34, 'modello.json': modello34, 'base.json': null, 'lega.json': null, 'consigli.json': null };
  chiusi34[L34.chiusoDi('base.json')] = JSON.parse(await L34.chiudi(ch34, 'base.json', fs.readFileSync(path.join(REPO, 'dati', 'base.json'), 'utf8')));
  const mem34 = {};
  ({ t, el } = await avvia({ adesso: giovedi, dati: chiusi34, memoria: mem34, attendi: false }));
  for (let i = 0; i < 100 && !t.sblocca; i++) await aspetta(10);
  verifica('col lucchetto e senza chiave: la schermata della password, nessun dato', !!el.lucchetto && el.lucchetto.hidden === false && !t.D);
  verifica('password sbagliata: resta chiuso', await t.sblocca('non è questa la password') === false
           && /Non è la password giusta/.test(el['lucchetto-nota'].textContent) && !t.D);
  verifica('password giusta: si apre', await t.sblocca(PW34) === true);
  for (let i = 0; i < 300 && !(t.D && el.ics); i++) await aspetta(10);
  const tutti34 = u => [].concat(u.P, u.D, u.C, u.A).map(p => p.id).join(',');
  const g34 = t.prossima(), und34 = tutti34(t.undici(g34));
  const t034 = (await avvia({ adesso: giovedi, dati: { 'modello.json': modello34 } })).t;
  verifica('i dati chiusi si aprono uguali: stesso undici che in chiaro', !!t.D && t.mia.length === 25 && el.lucchetto.hidden === true
           && und34 === tutti34(t034.undici(t034.prossima())));
  verifica('sul telefono resta la chiave, mai la password', !!mem34['jarvis-chiave'] && !Object.values(mem34).some(v => v.includes(PW34)));
  ({ t, el } = await avvia({ adesso: giovedi, dati: chiusi34, memoria: mem34 }));
  verifica('riaprendo l\'app non la richiede', !!t.D && (el.lucchetto === undefined || el.lucchetto.hidden !== false));

  console.log('\n35. Il giudizio «rivelato»: le tue scelte contro quelle di Jarvis');
  // tutto costruito qui: Jarvis 4-3-3, tu 3-5-2; diversi solo C4 e C5 (tuoi), D4 e A3 (suoi)
  const r35 = rr => t.mia.filter(p => p.ruolo === rr);
  const [P35, D35, C35, A35] = ['P', 'D', 'C', 'A'].map(r35);
  const jv35 = [P35[0], ...D35.slice(0, 4), ...C35.slice(0, 3), ...A35.slice(0, 3)];
  const tu35 = [P35[0], ...D35.slice(0, 3), ...C35.slice(0, 5), ...A35.slice(0, 2)];
  const ids35 = l => l.map(p => p.id), panca35 = l => ids35(t.mia.filter(p => !l.includes(p)));
  const voti35 = { [C35[3].id]: [7, 7], [C35[4].id]: [5, 5], [D35[3].id]: [6.5, 6.5], [A35[2].id]: [7, 10] };
  const sa35 = k => BASE0.g[k][1];
  const votiDi35 = () => { const v = {}; t.mia.forEach(p => { v[p.id] = voti35[p.id] || [6, 6]; }); return v; };
  const consiglio35 = k => ({ sa: sa35(k), undici: { '4-3-3': ids35(jv35) }, panchina: { '4-3-3': panca35(jv35) } });
  const formazione35 = (modulo, l) => ({ modulo, titolari: ids35(l), panchina: panca35(l) });
  const dati35 = (n, { formazioni = true, mio = 66, fz } = {}) => {
    const g = [...Array(n).keys()];
    return { 'titolari.json': null, 'infortuni.json': null,
      'voti.json': { aggiornato: 'x', giornate: Object.fromEntries(g.map(k => [String(sa35(k)), votiDi35()])) },
      'consigli.json': { giornate: Object.fromEntries(g.map(k => [String(k + 1), consiglio35(k)])) },
      'formazioni.json': formazioni ? { giornate: Object.fromEntries(g.map(k => [String(k + 1), fz || formazione35('3-5-2', tu35)])) } : null,
      'lega.json': { aggiornato: 'x', classifica: finta, risultati: Object.fromEntries(g.map(k => [String(k + 1), [risultatoG(k + 1, mio, 60, 2, 1)]])) } };
  };
  const dopoG1 = '2026-09-22T12:00:00+02:00';
  ({ t, el } = await avvia({ adesso: dopoG1, dati: dati35(1) }));
  let x35 = t.scelte(1, sa35(0));
  verifica('diversi solo quelli che l\'altro non aveva: i tuoi C4 e C5, i suoi D4 e A3', x35
           && ids35(x35.soloTu.map(c => c.p)).join() === [C35[3].id, C35[4].id].join()
           && ids35(x35.soloJv.map(c => c.p)).join() === [D35[3].id, A35[2].id].join(), x35 && x35.soloTu.map(c => c.p.nome));
  verifica('le tue scelte: 12 contro 16,5, cioè −4,5; i totali tornano (66 contro 70,5)', circa(x35.delta, -4.5) && circa(x35.resto, 0)
           && circa(x35.tuTot, 66) && circa(x35.jvTot, 70.5) && x35.modulo === '3-5-2' && x35.moduloJ === '4-3-3', [x35.tuTot, x35.jvTot, x35.delta]);
  verifica('stessi punti di «Com\'è andata» per Jarvis', circa(t.comeAndata().consiglio.tot, x35.jvTot));
  t.apriComeAndata();
  sc = el['sovra-corpo'].innerHTML;
  verifica('in «Com\'è andata»: «Dove non eravate d\'accordo», i due moduli, i quattro nomi e i totali', /Dove non eravate d'accordo<small class="sc-mod">3-5-2 · 4-3-3/.test(sc)
           && [C35[3], C35[4], D35[3], A35[2]].every(p => sc.includes('data-id="' + p.id + '">' + p.nome)) && sc.includes('>12,0<') && sc.includes('>16,5<'));
  verifica('e chi ha pesato: il migliore che non hai schierato', sc.includes('Il migliore che non hai schierato: <b>' + A35[2].nome + '</b>, 10,0'));
  verifica('il riquadro sta dopo l\'undici di Jarvis e prima del migliore e del peggiore',
           sc.indexOf('Con l\'undici di Jarvis') < sc.indexOf('Dove non eravate') && sc.indexOf('Dove non eravate') < sc.indexOf('Il migliore<'));
  verifica('in «Tutti i tuoi» accanto a «Jarvis» anche «Tu»: 11 e 11', (sc.match(/class="chip tu"/g) || []).length === 11
           && (sc.match(/class="chip j"/g) || []).length === 11);
  verifica('punteggio vero uguale ai fantavoti con la difesa a 3: nessuna nota in più', !/Il tuo punteggio vero ha/.test(sc));
  ({ t, el } = await avvia({ adesso: dopoG1, dati: dati35(1, { mio: 67 }) }));
  t.apriComeAndata();
  verifica('se il punteggio vero è diverso lo dice, senza dare la colpa al modificatore con la difesa a 3',
           /Il tuo punteggio vero ha \+1,0 rispetto a questi fantavoti\./.test(el['sovra-corpo'].innerHTML));
  ({ t, el } = await avvia({ adesso: dopoG1, dati: dati35(1, { formazioni: false }) }));
  t.apriComeAndata();
  verifica('senza la formazione schierata «Com\'è andata» resta com\'era', !/Dove non eravate/.test(el['sovra-corpo'].innerHTML)
           && !/chip tu/.test(el['sovra-corpo'].innerHTML) && /Con l'undici di Jarvis/.test(el['sovra-corpo'].innerHTML));
  ({ t, el } = await avvia({ adesso: dopoG1, dati: dati35(1, { fz: formazione35('4-3-3', jv35) }) }));
  t.apriComeAndata();
  verifica('stessi 11 di Jarvis: lo dice e basta', /Avete schierato gli stessi 11\./.test(el['sovra-corpo'].innerHTML));
  // un titolare in comune senza voto: entra un panchinaro diverso per te e per Jarvis
  const d135 = D35[0], dFuori = D35.filter(p => !tu35.includes(p) && !jv35.includes(p));
  const v35b = votiDi35(); delete v35b[d135.id]; v35b[dFuori[0].id] = [8, 8]; v35b[dFuori[1].id] = [5, 5];
  const panJ = [dFuori[0].id, ...panca35(jv35).filter(i => i !== dFuori[0].id)], panT = [dFuori[1].id, ...panca35(tu35).filter(i => i !== dFuori[1].id)];
  const dati35b = Object.assign(dati35(1), { 'voti.json': { aggiornato: 'x', giornate: { [sa35(0)]: v35b } },
    'consigli.json': { giornate: { '1': { sa: sa35(0), undici: { '4-3-3': ids35(jv35) }, panchina: { '4-3-3': panJ } } } },
    'formazioni.json': { giornate: { '1': { modulo: '3-5-2', titolari: ids35(tu35), panchina: panT } } } });
  ({ t, el } = await avvia({ adesso: dopoG1, dati: dati35b }));
  x35 = t.scelte(1, sa35(0));
  verifica('cambi dalla panchina diversi su un titolare in comune: a parte, e i totali tornano lo stesso', circa(x35.resto, -3)
           && circa(x35.tuTot - x35.jvTot, x35.delta + x35.resto), [x35.delta, x35.resto]);
  t.apriComeAndata();
  verifica('e lo dice sotto', /−3,0 per te dai cambi dalla panchina dei titolari in comune/.test(el['sovra-corpo'].innerHTML));
  const cu35 = t.contributi(ids35(jv35), panJ, sa35(0)).find(c => c.p.id === d135.id);
  verifica('chi è senza voto vale il panchinaro che entra, come nel calcolo di prima', cu35 && cu35.senza && cu35.entra.id === dFuori[0].id && cu35.fv === 8
           && circa(t.puntiUndici(ids35(jv35), panJ, sa35(0)).tot, x35.jvTot) && t.puntiUndici(ids35(jv35), panJ, sa35(0)).cambi === 1);

  // la stagione: il bilancio e il tuo modo di scegliere
  ({ t, el } = await avvia({ adesso: giovedi, dati: dati35(1) }));
  sc = el['s-stagione'].innerHTML;
  verifica('in «Tu, Jarvis e il massimo» il bilancio: Jarvis 1–0, un pallino J, −4,5 in totale', /chi ha scelto meglio<\/span><b class="cond">Jarvis 1–0<\/b>/.test(sc)
           && /<div class="lg-forma sc-pallini"><i class="p">J<\/i>(<i><\/i>){7}<\/div>/.test(sc) && /in totale<\/span><b class="cond giu">−4,5<\/b>/.test(sc));
  verifica('il blocco nuovo sotto: 1 di 6 giornate, niente tendenze inventate', /Il tuo modo di scegliere<small>1 di 6 giornate/.test(sc)
           && /Servono almeno 6 giornate con la tua formazione/.test(sc) && !/cambiati in/.test(sc));
  t.apriScelte();
  verifica('«tutte le tue scelte»: giornata per giornata, col punteggio', /Giornata 1 · tu 66, Jarvis 70,5/.test(el['sovra-corpo'].innerHTML));
  ({ t, el } = await avvia({ adesso: giovedi, dati: dati35(1, { formazioni: false }) }));
  sc = el['s-stagione'].innerHTML;
  verifica('senza formazioni: il bilancio c\'è (viene dal punteggio vero), l\'elenco delle scelte no, e 0 di 6',
           /Jarvis 1–0/.test(sc) && !/data-scelte/.test(sc) && /0 di 6 giornate/.test(sc));
  ({ t, el } = await avvia({ adesso: giovedi, dati: dati35(5) }));
  verifica('con 5 giornate ancora niente tendenze', /5 di 6 giornate/.test(el['s-stagione'].innerHTML) && !/cambiati in/.test(el['s-stagione'].innerHTML));
  ({ t, el } = await avvia({ adesso: giovedi, dati: dati35(6) }));
  sc = el['s-stagione'].innerHTML;
  const modo35 = sc.slice(sc.indexOf('Il tuo modo di scegliere'));
  verifica('con 6 giornate le tendenze: reparto per reparto, i tuoi contro i suoi', /Il tuo modo di scegliere<small>6 giornate/.test(sc)
           && /<b>Difensori<\/b><small>cambiati in 6 giornate su 6/.test(modo35) && modo35.includes('−39,0')
           && /<b>Centrocampisti<\/b><small>cambiati in 6 giornate su 6/.test(modo35) && modo35.includes('+72,0')
           && /<b>Attaccanti<\/b>/.test(modo35) && modo35.includes('−60,0') && !/<b>Portieri<\/b>/.test(modo35));
  verifica('i moduli usati e chi tieni anche quando Jarvis no', modo35.includes('3-5-2 6 volte')
           && modo35.includes(C35[3].nome + ' (6 su 6)') && modo35.includes(C35[4].nome + ' (6 su 6)'));
  verifica('e il bilancio su tutte: Jarvis 6–0, −27 in totale', /Jarvis 6–0/.test(sc) && /−27,0<\/b>/.test(sc));



  console.log('\n36. Le quote (dati/quote.json): serie «con quote» e «senza quote»');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31, 'quote.json': null } }));
  g = t.prossima();
  const d36 = t.mia.find(p => p.ruolo === 'D' && t.disponibile(p, g[2])), m36 = t.avversarioClub(d36.club, g[1]);
  const base36 = t.attesoModello('fantavoto', d36, g);
  verifica('senza quote.json il modello è quello di sempre, identico', base36 && base36.quote === false && base36.senza === null
           && circa(base36.media, a31.media));
  const fq36 = (casa, trasf, h, a) => ({ aggiornato: 'x', giornate: { [String(g[1])]: [[casa, trasf, h, a, 'fixtures']] } });
  const quote36 = m36.casa ? fq36(d36.club, m36.avv, 1.9, 0.8) : fq36(m36.avv, d36.club, 0.8, 1.9);
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31, 'quote.json': quote36 } }));
  g = t.prossima();
  const q36 = t.attesoModello('fantavoto', d36, g);
  verifica('con le quote della sua partita: serie con quote, e il valore senza quote resta a disposizione',
           q36 && q36.quote === true && circa(q36.senza, a31.media) && !circa(q36.media, a31.media),
           q36 && a31.media.toFixed(2) + ' → ' + q36.media.toFixed(2));
  verifica('la scomposizione torna anche con le quote (avversario a 0: lo fanno i gol attesi)',
           circa(q36.parti.base + q36.parti.casa + q36.parti.avv + q36.parti.squadra, q36.media) && q36.parti.avv === 0);
  const altra36 = JSON.parse(JSON.stringify(quote36));
  altra36.giornate[String(g[1])][0][0] = 'Altra'; altra36.giornate[String(g[1])][0][1] = 'Altra2';
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31, 'quote.json': altra36 } }));
  g = t.prossima();
  const x36 = t.attesoModello('fantavoto', d36, g);
  verifica('quote di un\'altra partita: niente ripiego, resta la serie senza quote', x36 && x36.quote === false && circa(x36.media, a31.media));
  const mNo36 = JSON.parse(JSON.stringify(m31));
  mNo36.fantavoto_quote.D.usa = false;
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': mNo36, 'quote.json': quote36 } }));
  g = t.prossima();
  const n36 = t.attesoModello('fantavoto', d36, g);
  verifica('un ruolo dove le quote non battono la serie senza quote non le usa (usa = false)', n36 && n36.quote === false && circa(n36.media, a31.media));
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31, 'quote.json': quote36 } }));
  g = t.prossima();
  const html36 = t.cartaAtteso(d36, g);
  verifica('con le quote la scheda non mostra un «avversario» che non esiste (0 per costruzione)',
           html36.includes('partita (quote)') && !html36.includes('>avversario'));
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31, 'quote.json': null } }));
  g = t.prossima();
  verifica('con le quote la scheda dice «senza quote → con quote» coi due valori; senza quote nessuna riga',
           html36.includes('senza quote <b>' + a31.media.toFixed(2).replace('.', ',')) && html36.includes('→ con quote'));
  verifica('senza quote la scheda mostra avversario e squadra come sempre',
           t.cartaAtteso(d36, g).includes('avversario') && !t.cartaAtteso(d36, g).includes('partita (quote)'));
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31, 'quote.json': quote36 } }));
  g = t.prossima();
  t.CALCOLO_VECCHIO = true;
  t.CALCOLO_VECCHIO = false;
  verifica('il consiglio usa la serie con quote: il punteggio segue il fantavoto atteso con quote',
           Math.abs(t.punteggio(d36, g) - t.attesoModello('fantavoto', d36, g).media) < 1.3 && t.attesoModello('fantavoto', d36, g).quote === true
           && t.punteggio(d36, g) !== t.punteggioVecchio(d36, g));
  t.CALCOLO_VECCHIO = true;
  verifica('il calcolo di prima non usa le quote', circa(t.punteggio(d36, g), t.punteggioVecchio(d36, g)));
  t.CALCOLO_VECCHIO = false;
  verifica('il file del modello ha le due serie, stesse voci', ['fantavoto_quote', 'voto_quote'].every(k => m31[k] && ['P', 'D', 'C', 'A'].every(r => m31[k][r].coef.length === m31.voci.length)));
  console.log('\n37. «Ragiona con Claude»: il fascicolo del bottone');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31 } }));
  g = t.prossima();
  const dos = t.dossierDi(g, 'Meglio il 3-5-2 o il 4-3-3?');
  verifica('il fascicolo apre con la riga di riconoscimento e porta il dubbio', dos.startsWith('JARVIS · DOSSIER v3') && dos.includes('Meglio il 3-5-2 o il 4-3-3?'));
  verifica('niente undefined né NaN, e sta in meno di 4.000 caratteri', !/undefined|NaN/.test(dos) && dos.length < 4000, dos.length + ' caratteri');
  const u37 = t.undiciDi(t.mia, g, t.modulo), tit37 = [].concat(u37.P, u37.D, u37.C, u37.A);
  verifica('ci sono tutti gli undici dell\'undici dell\'app', tit37.length === 11 && tit37.every(p => dos.includes(p.nome)));
  verifica('dice se la formazione avversaria è stimata (non ancora vera)', dos.includes('STIMATA') && !dos.includes('formazione VERA'));
  verifica('senza dubbio scritto non lo inventa, con dubbio lo porta', !t.dossierDi(g, '  ').includes('Il mio dubbio') && t.dossierDi(g, 'x?').includes('Il mio dubbio: x?'));
  console.log('\n38. Fascicolo v2: i fatti a 360° per Claude');
  const r38 = tit37[0], r38b = tit37[1];
  r38.rigS = 2; r38.rigC = 3; r38b.rigS = 0; r38b.rigC = 0;
  const dos38 = t.dossierDi(g, '');
  verifica('i rigori della stagione solo per chi ne ha calciati', dos38.includes(r38.nome + ' (') && dos38.includes('rigori 2/3')
           && !dos38.split('\n').find(l => l.includes(' ' + r38b.nome + ' (')).includes('rigori'));
  verifica('gli ultimi fantavoti, al massimo 3, come numeri o sv',
           dos38.split('\n').filter(l => l.includes('ultimi fv')).every(l => /ultimi fv (\d+(,\d+)?|sv)( (\d+(,\d+)?|sv)){0,2}(,|$)/.test(l)));
  verifica('rigioca solo se entro 4 giorni', (dos38.match(/rigioca tra (\d+) gg/g) || []).every(x => +x.match(/\d+/)[0] <= 4));
  verifica('ancora niente undefined né NaN, sotto i 5.000 caratteri', !/undefined|NaN/.test(dos38) && dos38.length < 5000, dos38.length + ' caratteri');
  delete r38.rigS; delete r38.rigC; delete r38b.rigS; delete r38b.rigC;
  const prima38 = t.D.news, L = 'https://www.fantacalcio.it/news/x';
  t.D.news = { giocatori: { [String(r38.id)]: [['2026-10-22', ['infortunio'], L + '1'], ['2026-10-21', [], L + '2'], ['2026-10-20', ['conferenza'], L + '3']] },
               squadre: { [r38.club]: [['2026-10-21', ['conferenza'], L + '4']] } };
  const dos38n = t.dossierDi(g, '');
  verifica('le news del giocatore: al massimo 2, con data, tag e link', dos38n.includes('news: 22/10 infortunio ' + L + '1 · 21/10 ' + L + '2') && !dos38n.includes(L + '3'));
  verifica('le news del club, una per club', dos38n.includes('News dei club: ' + r38.club + ' 21/10 conferenza ' + L + '4'));
  t.D.news = null;
  verifica('senza news il fascicolo non cambia', !/news/i.test(t.dossierDi(g, '')));
  t.D.news = prima38;
  const inc = dos38.split('Incastro (partite con almeno 2 giocatori della sfida):\n')[1], righeInc = inc ? inc.split('\n').filter(l => l.startsWith('- ')) : [];
  const stessoClub = tit37.some((p, i) => tit37.findIndex(q => q.club === p.club) !== i && t.avversarioClub(p.club, g[1]));
  verifica('incastro: c\'è se due dei miei giocano la stessa partita, righe «- Casa-Fuori: io ...; loro ...»',
           (!stessoClub || righeInc.length > 0) && righeInc.every(l => /^- \S.*-.+: (io|loro) .+$/.test(l)), righeInc.length + ' partite');
  console.log('\n39. Fascicolo v3: le due leghe insieme');
  const mem39 = {};
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31 }, memoria: mem39 }));
  g = t.prossima();
  const b39 = mem39['jarvis-sfida-bf'] ? JSON.parse(mem39['jarvis-sfida-bf']) : null;
  verifica('disegnando la Giornata la lega lascia i suoi due undici, per giornata di Serie A', b39 && b39.sa === g[1] && b39.io.length === 11 && b39.loro.length === 11);
  const senza39 = t.dossierDi(g, '');
  verifica('senza l\'altra lega: una riga che dice di aprirla, nessuna sezione vuota', /Altra lega \(.+\): non ho i suoi undici/.test(senza39) && !senza39.includes('Incastro tra le due leghe'));
  const io39 = b39.io.slice(0, 3);
  mem39['jarvis-sfida-qi'] = JSON.stringify({ sa: g[1], g: 3, id: 'qi', lega: 'Fantalega QI', squadra: 'IO', avv: 'LORO', modulo: '4-4-2', loroModulo: '4-3-3',
                                              vero: true, io: io39, loro: b39.loro.slice(0, 2), vinco: 48, ora: Date.now() });
  const con39 = t.dossierDi(g, ''), inc39 = (con39.split('Incastro tra le due leghe (partite con giocatori in tutte e due):\n')[1] || '').split('\n').filter(l => l.startsWith('- '));
  verifica('con l\'altra lega: i suoi undici, vero o stimato, e la probabilità di vittoria', con39.includes('Altra lega (QI): Fantalega QI') && con39.includes('vinco 48%') && con39.includes('Loro là (4-3-3, formazione VERA)'));
  verifica('incastro tra le leghe: righe «- Casa-Fuori: BF io ...; QI io ...» con tutte e due le leghe', inc39.length > 0 && inc39.every(l => /^- \S.*-.+: /.test(l) && l.includes('BF ') && l.includes('QI ')), inc39.length + ' partite');
  verifica('i controlli da fare sul web citano i club delle due leghe', /Da controllare sul web.*coppe/.test(con39) && io39.every(x => con39.split('Da controllare sul web')[1].includes(x[2])));
  mem39['jarvis-sfida-qi'] = JSON.stringify({ sa: g[1] - 1, io: io39, loro: [] });
  verifica('l\'altra lega di un\'altra giornata non vale', t.dossierDi(g, '').includes('non ho i suoi undici'));
  verifica('niente undefined né NaN', !/undefined|NaN/.test(con39), con39.length + ' caratteri');

  console.log('\n40. La partita di Serie A condivisa nella simulazione (26/10/2026)');
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31 } }));
  g = t.prossima();
  // quote per tutte le partite dei club della mia rosa: in casa 1,9 gol attesi, fuori 0,8
  const part40 = new Map();
  t.mia.forEach(p => { const m = t.avversarioClub(p.club, g[1]); if(m) part40.set(m.casa ? p.club + '|' + m.avv : m.avv + '|' + p.club, 1); });
  const quote40 = { aggiornato: 'x', giornate: { [String(g[1])]: [...part40.keys()].map(k => k.split('|').concat([1.9, 0.8, 'fixtures'])) } };
  const media40 = x => x.reduce((a, b) => a + b, 0) / x.length;
  const sd40 = x => { const m = media40(x); return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length); };
  const corr40 = (x, y) => { const mx = media40(x), my = media40(y); let s = 0; for(let i = 0; i < x.length; i++) s += (x[i] - mx) * (y[i] - my);
    return s / x.length / (sd40(x) * sd40(y)); };
  // due compagni di squadra con il modello, per misurare quanto si muovono insieme
  const conMod40 = p => t.votoAtteso(p, g) && t.attesoModello('fantavoto', p, g);
  // (di movimento: due portieri dello stesso club non giocano insieme)
  const mov40 = p => p.ruolo !== 'P' && conMod40(p);
  const club40 = [...new Set(t.mia.map(p => p.club))].find(c => t.mia.filter(p => p.club === c && mov40(p)).length >= 2);
  const [pa40, pb40] = t.mia.filter(p => p.club === club40 && mov40(p));
  const indip40 = corr40(t.campioneFantavoti(pa40, 2000, g), t.campioneFantavoti(pb40, 2000, g));
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': m31, 'quote.json': quote40 } }));
  g = t.prossima();
  const qa40 = t.mia.find(p => p.id === pa40.id), qb40 = t.mia.find(p => p.id === pb40.id);
  const va40 = t.campioneVoti(qa40, 2000, g), fa40 = t.campioneFantavoti(qa40, 2000, g), fb40 = t.campioneFantavoti(qb40, 2000, g);
  const corrCon40 = corr40(fa40, fb40);
  verifica('senza quote due compagni sono indipendenti, con le quote si muovono insieme', Math.abs(indip40) < 0.08 && corrCon40 > 0.05,
           qa40.ruolo + qb40.ruolo + ': ' + indip40.toFixed(3) + ' → ' + corrCon40.toFixed(3));
  const at40 = t.attesoModello('fantavoto', qa40, g), vt40 = t.votoAtteso(qa40, g);
  verifica('media e ballo del giocatore restano quelli del modello', Math.abs(media40(fa40) - at40.media) < 0.15 && Math.abs(sd40(fa40) - at40.sd) < 0.2
           && Math.abs(media40(va40) - vt40.media) < 0.1, media40(fa40).toFixed(2) + '±' + sd40(fa40).toFixed(2) + ' contro ' + at40.media.toFixed(2) + '±' + at40.sd.toFixed(2));
  const pc40 = t.partitaCondivisa(qa40.club, g, 2000), m40 = t.avversarioClub(qa40.club, g[1]);
  verifica('i gol estratti hanno la media dei gol attesi e il club giusto in casa', pc40 && Math.abs(media40(pc40.f)) < 0.1 && Math.abs(media40(pc40.s)) < 0.1
           && pc40.lf === (m40.casa ? 1.9 : 0.8));
  t.stimaVoti();
  const fa40b = t.campioneFantavoti(t.mia.find(p => p.id === pa40.id), 2000, g);
  verifica('ripetibile: ricalcolata da capo dà gli stessi campioni', fa40b && fa40b.every((x, i) => x === fa40[i]));
  t.CALCOLO_VECCHIO = true;
  const vec40 = corr40(t.campioneVoti(qa40, 2000, g), t.campioneVoti(qb40, 2000, g));
  verifica('col calcolo di prima niente partita condivisa', t.partitaCondivisa(qa40.club, g, 2000) === null && Math.abs(vec40) < 0.08);
  t.CALCOLO_VECCHIO = false;
  const e40 = t.esitoPartita(1.9, 0.8);
  verifica('esito 1X2 dai gol attesi: somma 1, favorita chi ha più gol attesi', circa(e40.uno + e40.x + e40.due, 1) && e40.uno > 0.55 && e40.due < 0.2
           && e40.risultato === '1-0' && circa(e40.inviolataCasa, Math.exp(-0.8)), Math.round(100 * e40.uno) + '/' + Math.round(100 * e40.x) + '/' + Math.round(100 * e40.due) + ' ' + e40.risultato);
  const ps40 = t.probabilitaSfida(g);
  verifica('la sfida con la partita condivisa: probabilità valide', ps40 && circa(ps40.vittoria + ps40.pareggio + ps40.sconfitta, 1),
           ps40 && Math.round(100 * ps40.vittoria) + '%');
  const dos40 = t.dossierDi(g, '');
  verifica('nel fascicolo gli esiti delle partite: 1X2, gol attesi, più probabile, porta inviolata',
           /Esiti delle partite[^\n]*\n- \S.*: 1 \d+% X \d+% 2 \d+%, gol attesi .+, più probabile \d+-\d+, porta inviolata /.test(dos40) && !/undefined|NaN/.test(dos40));
  const q40 = t.D.quote[String(g[1])];
  delete t.D.quote[String(g[1])]; t.SFIDE = {}; t.PARTITE = {};
  verifica('senza quote della giornata il fascicolo lo dice', /quote della giornata non ancora uscite/.test(t.dossierDi(g, '')));
  t.renderQuando(g);
  const qs40 = el.quando.innerHTML;
  verifica('«Quando giocano i tuoi» senza quote: avviso e niente esiti', /qe-avviso/.test(qs40) && !/class="qd"/.test(qs40));
  t.D.quote[String(g[1])] = q40;
  t.renderQuando(g);
  // con i dati veri la giornata provata può avere partite già finite (Duello col punteggio): valgono tutte e due
  const qc40 = el.quando.innerHTML, nq40 = (qc40.match(/class="qd( fin)?"/g) || []).length;
  verifica('«Quando giocano i tuoi» con le quote: esiti Duello sotto le partite, niente avviso',
           nq40 > 0 && !/qe-avviso/.test(qc40) && (/inviolata \d+%/.test(qc40) && /(più probabile|prima del fischio:) <b>\d+-\d+<\/b>/.test(qc40)
           || /prevista <b>\d+-\d+<\/b>/.test(qc40)) && !/undefined|NaN/.test(qc40), nq40 + ' partite');
  const pq40 = q40[0], fin40 = t.esitiQuando(pq40[0], pq40[1], [], g[1], [2, 6]), pari40 = t.esitiQuando(pq40[0], pq40[1], [], g[1], [1, 1]);
  verifica('partita finita: punteggio al centro, in chiaro chi ha vinto (tutti e due se pari), quote di prima nel piede',
           /class="qd fin"/.test(fin40) && /<b>2<\/b>[\s\S]*finale[\s\S]*<b>6<\/b>/.test(fin40) && /qd-lato dx[^"]*vince/.test(fin40) && !/qd-lato sx[^"]*vince/.test(fin40)
           && /prima del fischio 1 \d+% · X \d+% · 2 \d+%, prevista <b>\d+-\d+<\/b>/.test(fin40) && !/<small>/.test(fin40.split('qd-x')[0])
           && /qd-lato sx[^"]*vince/.test(pari40) && /qd-lato dx[^"]*vince/.test(pari40));
  const scuri40 = Object.keys(t.MAGLIE).filter(c => { const m = /rgb\((\d+),(\d+),(\d+)\)|#(\w\w)(\w\w)(\w\w)/.exec(t.coloreClub(c));
    const v = m[1] ? [m[1], m[2], m[3]].map(Number) : [m[4], m[5], m[6]].map(h => parseInt(h, 16));
    return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255 <= 0.22; });
  const c40 = [[0.454, 0.276, 0.27], [0.333, 0.333, 0.334], [0.5, 0.5, 0], [0.004, 0.006, 0.99]].map(x => t.cento3(...x));
  verifica('percentuali 1X2 e sfida: sempre 100 in tutto', c40.every(r => r[0] + r[1] + r[2] === 100), c40.map(r => r.join('/')).join(' '));
  const lum40 = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; };
  const chiari40 = Object.keys(t.MAGLIE).filter(c => /^#/.test(t.coloreClub(c)) && lum40(t.coloreClub(c)) > 0.85);
  verifica('luce delle carte: i club bianchi in ardesia, gli altri col loro colore; barre e pallini invariati',
           chiari40.includes('Udinese') && chiari40.includes('Parma')
           && Object.keys(t.MAGLIE).every(c => t.luceClub(c) === (chiari40.includes(c) ? '#6F8190' : t.coloreClub(c))), chiari40.join(' '));
  verifica('i colori dei club negli esiti si leggono sul fondo scuro', !scuri40.length, scuri40.length + ' scuri');

  console.log('\n41. Portiere imbattuto (04/11/2026): +1 della lega, che i fantavoti di fantacalcio.it non contano');
  const pp41 = t.mia.find(p => p.ruolo === 'P'), dd41 = t.mia.find(p => p.ruolo === 'D');
  t.D.voti['99'] = { [pp41.id]: [6, 5], [dd41.id]: [6, 6] };
  t.D.orari['99'] = { partite: [[pp41.club, dd41.club === pp41.club ? 'ZZZ' : dd41.club, '2026-01-01T00:00:00Z', 2, 0]] };
  const zero41 = t.votoDi(pp41, 99), dif41 = t.votoDi(dd41, 99);
  t.D.orari['99'].partite[0][4] = 1;
  const uno41 = t.votoDi(pp41, 99);
  t.D.orari['99'].partite[0].splice(3);
  const nongioc41 = t.votoDi(pp41, 99);
  delete t.D.voti['99']; delete t.D.orari['99'];
  verifica('la lega ha il bonus in dati/leghe.json', t.bonusImbattuto() === 1, t.LEGA.id);
  verifica('voto vero: +1 al portiere a porta inviolata, niente con un gol subito o senza risultato, niente ai difensori',
           zero41[1] === 6 && zero41[0] === 6 && uno41[1] === 5 && nongioc41[1] === 5 && (dd41.club === pp41.club || dif41[1] === 6),
           [zero41, uno41, nongioc41, dif41].map(x => x.join('/')).join(' '));
  const pa41 = t.mia.filter(p => p.ruolo === 'P').map(p => [p, t.attesoModello('fantavoto', p, g)]).find(x => x[1]);
  if (pa41) {
    const a = pa41[1], pi = t.probInviolata(pa41[0].club, g[1]), x = a.parti;
    verifica('atteso del portiere: più il bonus per la probabilità di porta inviolata, con la sua pillola',
             circa(x.imbattuto, pi) && pi > 0.05 && pi < 0.8 && Math.abs(a.media - (x.base + x.casa + x.avv + x.squadra + x.imbattuto)) < 1e-9
             && /imbattuto \+/.test(t.cartaAtteso(pa41[0], g)), 'p inviolata ' + pi.toFixed(2));
    const c41 = t.campioneFantavoti(pa41[0], 4000, g), m41 = c41 && c41.reduce((s, v) => s + v, 0) / c41.length;
    verifica('nelle simulazioni il fantavoto del portiere tiene la media col bonus', c41 && Math.abs(m41 - a.media) < 0.15,
             m41 && m41.toFixed(2) + ' contro ' + a.media.toFixed(2));
  } else verifica('un portiere con il modello per provare l\'atteso', false);
  console.log('\n42. Club di oggi e di allora (listone.json)');
  {
  const bf42 = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'base.json'), 'utf8'));
  // cambi: {id: {squadra, prima, via}}; il resto del listone è uguale a base.json, più voci finte oltre le 400
  const altre = Array.from({ length: 200 }, (_, k) => ({ id: 900000 + k, nome: 'Finto' + k, squadra: clubs[k % clubs.length] }));
  const listone = (cambi = {}) => bf42.p.map(a => Object.assign({ id: a[0], nome: a[1], squadra: a[2] }, cambi[a[0]])).concat(altre);
  const oraVera = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'orari.json'), 'utf8'));
  const orariCon = modifica => { const o = JSON.parse(JSON.stringify(oraVera)); modifica(o.giornate); return o; };
  const avvDi = (f, sa, c) => (f[sa].find(m => m.includes(c)) || []).find(x => x !== c);
  const nomi = u => [].concat(u.P, u.D, u.C, u.A).map(p => p.id);
  const ott = '2026-10-15T12:00:00+02:00';                       // giornata in corso: Serie A 7
  const fermo = { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': null, 'titolari-storico.json': null, 'voti.json': null };
  ({ t } = await avvia({ adesso: ott, dati: fermo }));
  g = t.prossima();
  const tizio = t.undici(g).A[0], vecchio = tizio.club;
  const nuovo = clubs.find(c => c !== vecchio && avvDi(bf42.f, 7, vecchio) !== c);
  const base42 = JSON.parse(JSON.stringify(bf42));
  const togli = (sa, c) => base42.f[sa] = base42.f[sa].filter(m => !m.includes(c));
  togli(4, vecchio); togli(5, nuovo);                            // il vecchio riposa nella 4, il nuovo nella 5
  const passato = { '4': { [tizio.id]: [6, 6] }, '5': { [tizio.id]: [6, 9] }, '6': { [tizio.id]: [6, 7] } };
  const storico = { giornate: { '6': { squadre: [vecchio], t: { [tizio.id]: 90 }, p: {} } } };
  ({ t, el } = await avvia({ adesso: ott, dati: { ...fermo, 'base.json': base42, 'voti.json': { giornate: passato }, 'titolari-storico.json': storico,
    'listone.json': listone({ [tizio.id]: { squadra: nuovo, prima: [[vecchio, '2026-10-14']] } }) } }));
  g = t.prossima();
  let q = P(tizio.id);
  t.apriGiocatore(q.id);
  const scheda = el['foglio-corpo'].innerHTML, avv7 = avvDi(bf42.f, 7, nuovo);
  verifica('trasferito: club, avversario di oggi e scheda della squadra nuova',
           q.club === nuovo && t.avversarioClub(q.club, g[1]).avv === avv7 && scheda.includes('<div class="gio-sub">' + nuovo + ' ·') &&
           scheda.includes(' ' + avv7), q.club + ' contro ' + avv7);
  verifica('la maglia è quella della squadra nuova', scheda.includes(t.MAGLIE[nuovo][1]), nuovo);
  const and = t.andamento(q).map(x => x.sa).join(',');
  verifica('andamento: le giornate giocate con la vecchia (anche se la nuova riposava, non se riposava la vecchia)', and === '5,6', and);
  const tit42 = t.titolarita(q, g);
  verifica('titolarità dalle probabili passate: conta la squadra di allora', tit42 && tit42.stato === 's' && tit42.storico === 1 && tit42.perc === 90, JSON.stringify(tit42));
  const p3 = t.prossimi3(q, g).map(x => x.avv).join(', ');
  verifica('prossime 3: avversari della squadra nuova', p3 === [7, 8, 9].map(sa => avvDi(bf42.f, sa, nuovo)).join(', '), p3);

  // 2. portiere: il +1 guarda i gol subiti dalla squadra di allora
  const port = t.mia.find(p => p.ruolo === 'P'), pv = port.club;
  const pn = clubs.find(c => c !== pv && ![5, 6].some(sa => avvDi(bf42.f, sa, pv) === c));
  const gol = (gg, sa, c, n) => gg[sa].partite.forEach(m => { if (m[0] === c) m[4] = n; if (m[1] === c) m[3] = n; });
  const orariP = orariCon(gg => { gol(gg, 5, pn, 2); gol(gg, 5, pv, 0); gol(gg, 6, pn, 0); gol(gg, 6, pv, 1); });
  ({ t } = await avvia({ adesso: ott, dati: { ...fermo, 'orari.json': orariP, 'voti.json': { giornate: { '5': { [port.id]: [6, 6] }, '6': { [port.id]: [6, 6] } } },
    'listone.json': listone({ [port.id]: { squadra: pn, prima: [[pv, '2026-10-14']] } }) } }));
  const v5 = t.votoDi(P(port.id), 5), v6 = t.votoDi(P(port.id), 6);
  verifica('portiere trasferito: imbattuto secondo la squadra di allora', v5[1] === 7 && v6[1] === 6, v5.join('/') + ' ' + v6.join('/'));

  // 3. cambio visto a giornata in corso (SA 5 iniziata venerdì 18, cambio visto domenica 20)
  const inCorso = { ...fermo, 'listone.json': listone({ [tizio.id]: { squadra: nuovo, prima: [[vecchio, '2026-09-20']] } }) };
  const orariLunghi = orariCon(gg => gg['5'].fine = '2026-09-22T18:45:00+00:00');
  const live = { ...inCorso, 'orari.json': orariLunghi };
  ({ t } = await avvia({ adesso: '2026-09-20T22:50:00+02:00', dati: live }));
  q = P(tizio.id);
  verifica('giornata in corso al momento del cambio: ancora il club vecchio, dalla successiva il nuovo',
           t.prossima()[1] === 5 && q.club === vecchio && t.clubA(q, 6) === nuovo && t.prossimi3(q, t.prossima())[1].avv === avvDi(bf42.f, 6, nuovo),
           'SA ' + t.prossima()[1] + ' ' + q.club + ' poi ' + t.clubA(q, 6));
  orariLunghi.giornate['5'].fine = oraVera.giornate['5'].fine;    // orari nuovi: la giornata in corso è la successiva
  await t.aggiorna(true);
  verifica('aggiorna(): cambiata la giornata in corso, cambia il club', t.prossima()[1] === 6 && q.club === nuovo, 'SA ' + t.prossima()[1] + ' ' + q.club);

  // 4. due cambi, A→B→A; il giorno di Roma dell'inizio, e a pari giorno vale il club nuovo
  const orari4 = orariCon(gg => gg['8'].inizio = '2026-10-23T22:30:00+00:00');   // a Roma è il 24
  ({ t } = await avvia({ adesso: ott, dati: { ...fermo, 'orari.json': orari4,
    'listone.json': listone({ [tizio.id]: { squadra: vecchio, prima: [[vecchio, '2026-09-19'], [nuovo, '2026-10-16']] } }) } }));
  const giro = [4, 5, 6, 7].map(sa => t.clubA(P(tizio.id), sa));
  verifica('due cambi: prima, in mezzo e dopo', giro.join() === [vecchio, vecchio, nuovo, vecchio].join(), giro.join(' '));
  ({ t } = await avvia({ adesso: ott, dati: { ...fermo, 'orari.json': orari4,
    'listone.json': listone({ [tizio.id]: { squadra: nuovo, prima: [[vecchio, '2026-10-24']] } }) } }));
  verifica('conta il giorno di Roma: 22:30 UTC del 23 è già il 24', t.clubA(P(tizio.id), 8) === nuovo && t.clubA(P(tizio.id), 7) === vecchio, t.clubA(P(tizio.id), 8));

  // 5. chi ha lasciato la Serie A
  const NV = 'Non è più in Serie A';
  const inf42 = { aggiornato: '2026-09-17T09:30:00+00:00', voci: {} };
  bf42.p.filter(a => a[4] !== bf42.me).slice(0, 6).forEach(a => inf42.voci[a[0]] = { rientro: '30/11/2026', motivo: 'x' });
  ({ t } = await avvia({ adesso: giovedi, dati: { ...fermo } }));
  const via = t.undici(t.prossima()).C[0].id;
  const prob42 = { ...prob5, titolari: { [via]: 95 }, panchina: {}, dubbi: { [via]: 'in dubbio' } };
  for (const [nome, inf] of [['solo via', null], ['via e infortunato', { ...inf42, voci: { ...inf42.voci, [via]: { rientro: '30/10/2026', motivo: 'lesione' } } }]]) {
    ({ t, el } = await avvia({ adesso: giovedi, dati: { ...fermo, 'titolari.json': prob42, 'infortuni.json': inf,
      'listone.json': listone({ [via]: { via: true } }) } }));
    g = t.prossima();
    const fuori = () => !t.disponibile(P(via), g[2]) && !nomi(t.undici(g)).includes(via) && !t.panchina(g).some(p => p.id === via);
    verifica(nome + ': fuori da undici e panchina, anche se in dubbio', fuori());
    t.apriGiocatore(via);
    const ko = el['foglio-corpo'].innerHTML, av = t.avvisi(g).find(a => a.id === 'fuori-' + via + '-' + g[1]);
    verifica(nome + ': scheda e avviso col motivo, rientro non previsto, niente «Diagnosi», «Salta» né «Senza l\'assenza»',
             el.panchina.innerHTML.includes(NV) && ko.includes('Fuori: ' + NV) && ko.includes('non previsto')
             && !/<span>Diagnosi<\/span>|<span>Salta<\/span>|<span>Senza l'assenza<\/span>|undefined|null|fino al/.test(ko)
             && !ko.includes('In dubbio') && av && av.testo === NV + '.',
             av && av.testo);
    t.chiudiFogli();
    verifica(nome + ': motivo nell\'elenco della rosa', el.rosa.innerHTML.includes('<span class="ko">' + NV + '</span>'));
    if (inf) {
      inf.voci = inf42.voci;               // il nuovo elenco infortuni non lo ha più
      await t.aggiorna(true);
      verifica('dopo aggiorna() è ancora fuori', P(via).out === null && fuori() && el.panchina.innerHTML.includes(NV));
    }
  }

  // 6. senza un listone buono, o senza cambi: tutto come oggi
  const foto = x => JSON.stringify([x.mia.map(p => [p.id, p.club, x.punteggio(p, x.prossima())]), nomi(x.undici(x.prossima()))]);
  const come = foto((await avvia({ adesso: giovedi })).t);
  const cambio = { [via]: { squadra: nuovo, prima: [[vecchio, '2026-09-01']], via: true } };
  for (const [nome, file] of [['assente', null], ['di 10 voci', listone(cambio).filter(v => v.id === via).concat(listone().slice(0, 10).filter(v => v.id !== via).slice(0, 9))],
                              ['non una lista', { voci: listone(cambio) }], ['senza quel giocatore', listone(cambio).filter(v => v.id !== via)],
                              ['senza cambi', listone()], ['con voci rotte', listone().concat([null, 5, {}])], ['che non risponde', 'lento']]) {
    ({ t } = await avvia({ adesso: giovedi, dati: { 'listone.json': file } }));
    verifica('listone ' + nome + ': come oggi', foto(t) === come);
  }

  // 7. giornata senza orari: la data del calendario, o il club di oggi
  ({ t, el } = await avvia({ adesso: ott, senzaOrari: true, dati: { ...fermo, 'voti.json': { giornate: { '1': { [tizio.id]: [6, 6] }, '6': { [tizio.id]: [6, 6] } } },
    'listone.json': listone({ [tizio.id]: { squadra: nuovo, prima: [[vecchio, '2026-10-12']] } }) } }));
  q = P(tizio.id);
  t.apriGiocatore(q.id);
  const sa6 = bf42.g.find(x => x[1] === 6)[2], s7 = [t.clubA(q, 6), t.clubA(q, 1), t.clubA(q, 99)];
  verifica('senza orari: nessuna eccezione; data di lega, altrimenti club di oggi',
           s7.join() === [sa6 < '2026-10-12' ? vecchio : nuovo, nuovo, nuovo].join(), s7.join(' '));
  }

  console.log('\n43. I testi delle fonti non diventano mai markup');
  {
  const HTML = '<img src=x onerror=alert(1)>', VISTO = '‹img src=x onerror=alert(1)›';
  // il tag dell'attacco (<img src=x); la «Ragiona» ha la sua icona <img src="img/icona-180.png">, che è dell'app
  const nessunImg = () => Object.values(el).every(n => !String(n.innerHTML).includes('<img src=x'));
  const fermo = { 'titolari.json': null, 'infortuni.json': null, 'squadre.json': null, 'titolari-storico.json': null, 'voti.json': null };
  // 1. motivo di un infortunio
  const inf43 = { aggiornato: '2026-09-17T09:30:00+00:00', voci: { [d1]: { rientro: '30/11/2026', motivo: HTML } } };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { ...fermo, 'infortuni.json': inf43 } }));
  g = t.prossima();
  t.apriGiocatore(d1);
  verifica('infortunio con <img>: in rosa e nella scheda si legge il testo, nessun <img', el.rosa.innerHTML.includes(VISTO)
           && el['foglio-corpo'].innerHTML.includes(VISTO) && nessunImg());
  verifica('infortunio con <img>: negli avvisi il testo, non il tag', t.avvisi(g).some(a => String(a.testo).includes(VISTO))
           && !t.avvisi(g).some(a => String(a.testo).includes('<img src=x')),JSON.stringify(t.avvisi(g).map(a => a.testo)).slice(0, 120));
  // 2. dubbi e indisponibili in titolari.json
  const prob43 = { ...prob5, dubbi: { [d2]: HTML }, indisponibili: { [d3]: { motivo: HTML } } };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { ...fermo, 'titolari.json': prob43 } }));
  t.apriGiocatore(d2);
  const scheda2 = el['foglio-corpo'].innerHTML;
  verifica('dubbio con <img> nella scheda: testo leggibile', scheda2.includes('In dubbio: ' + VISTO) && !scheda2.includes('<img src=x'),scheda2.includes(VISTO));
  verifica('indisponibile con <img>: motivo in rosa come testo', el.rosa.innerHTML.includes(VISTO) && nessunImg());
  // 3. nome con " e <b>: la scheda e gli attributi restano interi
  const baseNome = JSON.parse(JSON.stringify(base));
  baseNome.p.find(a => a[0] === d1)[1] = 'Mario "Bo" <b>Rossi</b>';
  ({ t, el } = await avvia({ adesso: giovedi, dati: { ...fermo, 'base.json': baseNome } }));
  t.apriGiocatore(d1);
  const tuttoHtml = () => Object.values(el).map(n => String(n.innerHTML)).join('\n');
  verifica('nome con " e <b>: la scheda lo mostra intero', el['foglio-corpo'].innerHTML.includes('Mario ”Bo” ‹b›Rossi‹/b›'), el['foglio-corpo'].innerHTML.slice(0, 80));
  verifica('nome con " e <b>: nessun " né <b> crudo in nessun elemento', !tuttoHtml().includes('"Bo"') && !tuttoHtml().includes('<b>Rossi'));
  // 4. lo stesso arrivato con «Aggiorna i dati»
  const cinque = base.p.filter(a => a[4] === base.me).slice(0, 5).map(a => a[0]);
  const inf43b = { aggiornato: '2026-09-17T09:30:00+00:00', voci: Object.fromEntries(cinque.map(id => [id, { rientro: '30/11/2026', motivo: 'Lesione' }])) };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { ...fermo, 'infortuni.json': inf43b } }));
  inf43b.voci[d1] = { rientro: '30/11/2026', motivo: HTML };
  await t.aggiorna(true);
  verifica('Aggiorna i dati con <img>: in rosa il testo, nessun <img', el.rosa.innerHTML.includes(VISTO) && nessunImg());
  // 5. unità: valori veri e assenti passano uguali, e i caratteri pericolosi diventano simili
  const annidato = { a: [1, 'due', null, [true, { b: -3 }]], c: { d: 'e' }, n: 0.5 };
  verifica('pulito: null, numeri e booleani passano uguali', t.pulito(null) === null && t.pulito(0) === 0 && t.pulito(5.5) === 5.5 && t.pulito(false) === false);
  verifica('pulito: elenchi annidati senza caratteri pericolosi restano uguali',
           JSON.stringify(t.pulito(JSON.parse(JSON.stringify(annidato)))) === JSON.stringify(annidato));
  verifica('pulito: < > " diventano ‹ › ”, la & resta com\'è', t.pulito('<a "x">&amp;') === '‹a ”x”›&amp;', t.pulito('<a "x">&amp;'));
  verifica('pulito: anche dentro elenchi e oggetti annidati', t.pulito({ x: [{ y: '<i>' }] }).x[0].y === '‹i›');
  verifica('pulito: anche i nomi usati come chiavi', Object.keys(t.pulito({ '<b>Rossi': 1 }))[0] === '‹b›Rossi');
  }

  console.log('\n44. Testa a testa: chi è in bilico, chi entrerebbe e perché');
  {
  const gi44 = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'modello.json'), 'utf8'));
  const sporco = x => /undefined|NaN|null|Infinity/.test(JSON.stringify(x));
  // le partite già giocate in orari.json chiudono il confronto: nelle prove si toglie il risultato
  const senzaRisultati = () => Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  const numTxt = x => x.toFixed(1).replace('.', ',');
  // 1. senza modello, probabili e squadre, con pgv 0: nessun errore, nessun «undefined» né «NaN»
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': null, 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null } }));
  senzaRisultati(); g = t.prossima();
  t.mia.forEach(p => { p.pgv = 0; });
  let errore1 = null, testi1 = [];
  try {
    for (const { p, q } of t.cambiDi(g)) { const c = t.confronto(p, q, g); testi1.push([c.titolo, c.testo, ...c.righe.flatMap(r => [r.a, r.b]).filter(v => typeof v === "string")].join(" | ")); }
    for (const e of t.chiEntra(g)) testi1.push(e.q.nome);
  } catch (e) { errore1 = String(e); }
  verifica('senza modello, probabili, squadre, pgv 0: nessun errore né «undefined» nei testi', !errore1 && !testi1.some(sporco), errore1 || testi1.length + ' oggetti');
  // 2. 6,54 e 6,46 sono entrambi 6,5 (stesso club e ruolo: cambia solo la storia): la riga non è decisiva
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': gi44, 'titolari.json': null } }));
  senzaRisultati(); g = t.prossima();
  const coppia = () => { for (const a of t.players) for (const b of t.players)
    if (a !== b && a.club === b.club && a.ruolo === b.ruolo && a.ruolo !== 'P') return [a, b]; };
  const [c1, c2] = coppia();
  const qi = t.D.mod.qi_ruolo[c1.ruolo];
  t.D.mod.giocatori[String(c1.id)] = [20, 6.54, 6, 1, 1, 20, qi];
  t.D.mod.giocatori[String(c2.id)] = [20, 6.46, 6, 1, 1, 20, qi];
  c1.pgv = c2.pgv = 5; c1.fm = c2.fm = 6.5;
  const c6 = t.confronto(c1, c2, g);
  verifica('6,54 e 6,46 (6,5 e 6,5): la riga non è decisiva, «Si equivalgono»', c6.decisiva === null && c6.titolo === 'Si equivalgono', c6.titolo + ' / ' + c6.decisiva);
  // 3. la riga decisiva è sempre prima e con meglio 'a', su tutti i confronti titolare-panchina di oggi
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': gi44, 'titolari.json': null } }));
  senzaRisultati(); g = t.prossima();
  const u3 = t.undici(g), pan3 = t.panchina(g);
  let n3 = 0, bad3 = [];
  for (const r of ['P', 'D', 'C', 'A']) for (const p of u3[r]) for (const q of pan3.filter(x => x.ruolo === r)) {
    const c = t.confronto(p, q, g); n3++;
    if (c.decisiva && !(c.righe[0].k === c.decisiva && c.righe[0].meglio === 'a')) bad3.push(c.decisiva);
  }
  verifica('riga decisiva sempre prima e con meglio «a»', n3 > 0 && bad3.length === 0, n3 + ' confronti, errori ' + bad3.length);
  // 4. due titolari a rischio nello stesso ruolo: ciascuno con il suo cambio, il secondo panchinaro «se mancano tutti e due»
  const ruolo4 = ['D', 'C', 'A'].find(r => u3[r].length >= 2);
  const [a4, b4] = u3[ruolo4];
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               dubbi: { [a4.id]: 'in forte dubbio', [b4.id]: 'in forte dubbio' } };
  const pr4 = t.panchina(g).filter(q => q.ruolo === ruolo4), e4 = t.chiEntra(g).filter(x => x.q.ruolo === ruolo4);
  verifica('due titolari a rischio nello stesso ruolo: il primo panchinaro entra per entrambi, il secondo «insieme»',
           pr4.length >= 2 ? e4.length === 2 && e4[0].q.id === pr4[0].id && e4[0].per.length === 2 && e4[1].insieme === true && e4[1].q.id === pr4[1].id && e4[1].per.length === 2
                           : e4.length === 1 && e4[0].q.id === pr4[0].id && e4[0].per.length === 2 && !e4[0].insieme,
           ruolo4 + ': ' + pr4.length + ' in panchina, ' + e4.length + ' voci');
  verifica('due titolari a rischio nello stesso ruolo: entrambi i confronti con il primo panchinaro', t.cambiDi(g).filter(x => x.p.ruolo === ruolo4).every(x => x.q.id === pr4[0].id),
           t.cambiDi(g).filter(x => x.p.ruolo === ruolo4).length + ' confronti');
  // 5. la riserva indisponibile non viene mai proposta
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': gi44, 'titolari.json': null } }));
  senzaRisultati(); g = t.prossima();
  const escluso = t.panchina(g)[0];
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               indisponibili: { [escluso.id]: { motivo: 'Squalificato' } } };
  const propo = [...t.cambiDi(g).map(x => x.q), ...t.chiEntra(g).map(x => x.q)];
  verifica('la riserva indisponibile non viene mai proposta', !propo.some(q => q.id === escluso.id) && propo.every(q => t.disponibile(q, g[2])), escluso.nome.length + ' lettere, ' + propo.length + ' proposte');
  // 6. senza nessun rischio: al massimo due confronti, un ruolo ciascuno, mai il portiere
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': gi44, 'titolari.json': null } }));
  senzaRisultati(); g = t.prossima();
  const senza = t.cambiDi(g);
  verifica('senza rischi: al massimo due confronti, un ruolo ciascuno, mai il portiere',
           senza.length <= 2 && senza.every(x => x.p.ruolo !== 'P') && new Set(senza.map(x => x.p.ruolo)).size === senza.length, senza.map(x => x.p.ruolo).join(' '));
  // 6bis. contro decisiva forzata: «subisce» per centrocampisti e attaccanti, «segna» per portieri e difensori, con l'articolo
  for (const [R, verbo] of [['C', 'subisce'], ['D', 'segna']]) {
    ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': gi44, 'titolari.json': null } }));
    senzaRisultati(); g = t.prossima();
    const ps = t.players.filter(p => p.ruolo === R && t.forza(p, g));
    const x = ps[0], y = ps.find(p => t.forza(p, g).avv !== t.forza(x, g).avv), avvX = t.forza(x, g).avv, qi = t.D.mod.qi_ruolo[R];
    t.D.mod.giocatori[String(x.id)] = [20, 6.5, 6, 1, 1, 20, qi];
    t.D.mod.giocatori[String(y.id)] = [20, 6.5, 6, 1, 1, 20, qi];
    x.pgv = y.pgv = 5; x.fm = y.fm = 6.5;
    // l'avversario di x fuori dalla media: subisce tanto (C, A) o segna poco (P, D), così il contro conta
    const forte = R === 'D' ? [10, 0, 10, 5] : [10, 10, 30, 10];
    t.D.sq.squadre[avvX].attuale = { casa: forte, fuori: forte };
    const c = t.confronto(x, y, g);
    const xNBk = x.nome;
    x.nome = 'Cognome Lunghissimo C.';
    const cLungo = t.confronto(x, y, g);
    x.nome = xNBk;
    verifica(`contro decisiva per ${R}: «${verbo}», articolo, titolo col cognome e ripiego >32`, c.decisiva === 'contro' && c.testo.includes(verbo)
             && (cognomeDi(x).length + 25 <= 32 ? c.titolo === cognomeDi(x) + ' ha la partita più facile' : c.titolo === 'Partita più facile')
             && cLungo.titolo === 'Partita più facile'
             && c.testo.startsWith(t.conArticolo(avvX).replace(/^./, s => s.toUpperCase())), c.decisiva + ' / ' + c.titolo);
  }
  // 6ter. titolare decisiva: mai se tp.stato è 'c' o 'r'; titoli col nome ed eventuale ripiego >32 per contro, titolare e voto
  {
    ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': gi44, 'titolari.json': null } }));
    senzaRisultati(); g = t.prossima();
    const ps = t.players.filter(p => p.ruolo === 'D' && t.forza(p, g));
    const x = ps[0], y = ps.find(p => p !== x && p.club !== x.club);
    const qiD = t.D.mod.qi_ruolo.D;
    t.D.mod.giocatori[String(x.id)] = [20, 6.0, 6, 1, 1, 20, qiD];
    t.D.mod.giocatori[String(y.id)] = [20, 7.5, 6, 1, 1, 20, qiD];
    x.pgv = y.pgv = 5; x.fm = 6.0; y.fm = 7.5;
    t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [x.club, y.club],
                 titolari: {}, panchina: { [x.id]: 40 } }; // x è c (40%), y è r (0%) -> A<=B ma tp.stato==='c'
    const cC = t.confronto(x, y, g);
    verifica('titolare decisiva esclusa se tp.stato è c (in bilico)', cC.decisiva !== 'titolare' && !cC.testo.includes('È dato titolare al 40%'), cC.decisiva + ' / ' + cC.testo);
    t.D.prob.panchina = {}; t.D.prob.titolari = { [x.id]: 75, [y.id]: 55 };
    const xNomeBk = x.nome;
    x.nome = 'Baturina';
    const cTit = t.confronto(x, y, g);
    x.nome = 'Cognome Lunghissimo A.';
    const cTitLungo = t.confronto(x, y, g);
    x.nome = xNomeBk;
    verifica('titolare decisiva con tp.stato=t: «Baturina gioca più facilmente» e ripiego oltre 32 caratteri',
             cTit.decisiva === 'titolare' && cTit.titolo === 'Baturina gioca più facilmente'
             && cTitLungo.titolo === 'Gioca più facilmente', cTit.titolo + ' | ' + cTitLungo.titolo);
    // voto decisiva (difensore in campo con punteggio inferiore ma voto atteso maggiore) e ripiego >32
    const uV = t.undici(g), panV = t.panchina(g), dIn = uV.D[0], dPan = panV.find(q => q.ruolo === 'D');
    const [nInBk, fmInBk, fmPanBk, cInBk, cPanBk] = [dIn.nome, dIn.fm, dPan.fm, dIn.club, dPan.club];
    dIn.club = dPan.club; // stessa squadra -> stessa partita/forza
    t.D.mod.giocatori[String(dIn.id)] = [20, 6.2, 6.9, 0.3, 1, 20, qiD];
    t.D.mod.giocatori[String(dPan.id)] = [20, 6.6, 6.1, 0.3, 1, 20, qiD];
    dIn.pgv = dPan.pgv = 5; dIn.fm = 6.2; dPan.fm = 6.8;
    t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [dIn.club], titolari: { [dIn.id]: 90, [dPan.id]: 90 }, panchina: {} };
    dIn.nome = 'Wesley';
    const cVoto = t.confronto(dIn, dPan, g);
    dIn.nome = 'Cognome Lunghissimo B.';
    const cVotoLungo = t.confronto(dIn, dPan, g);
    dIn.nome = nInBk; dIn.fm = fmInBk; dPan.fm = fmPanBk; dIn.club = cInBk; dPan.club = cPanBk;
    verifica('voto decisiva: «Wesley alza il voto in difesa» e ripiego oltre 32 caratteri',
             cVoto.decisiva === 'voto' && cVoto.titolo === 'Wesley alza il voto in difesa'
             && cVotoLungo.titolo === 'Alza il voto in difesa', cVoto.titolo + ' | ' + cVotoLungo.titolo);
  }
  // 7. dati di oggi (26/12/2026, file veri): testi entro 130 caratteri, senza parole rotte, ogni decisiva con la sua frase
  const quoteVere = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'quote.json'), 'utf8'));
  ({ t, el } = await avvia({ adesso: '2026-12-26T12:00:00+01:00', dati: { 'modello.json': gi44, 'quote.json': quoteVere } }));
  g = t.prossima();
  const oggi = [];
  for (const { p, q } of t.cambiDi(g)) oggi.push({ p, q, c: t.confronto(p, q, g) });
  for (const e of t.chiEntra(g)) oggi.push({ entra: e });
  const confronti = oggi.filter(x => x.c);
  verifica('dati di oggi: testi entro 130 caratteri, nessun «undefined», «NaN» o «null»',
           confronti.every(x => x.c.testo.length <= 130 && x.c.titolo.length <= 32 && !sporco(x.c.testo)), confronti.map(x => x.c.testo.length).join(' '));
  // ogni decisiva dice il suo numero, preso dai dati
  const numeri = { anni: (p, q) => [numTxt(t.D.mod.giocatori[String(p.id)][1]), numTxt(t.D.mod.giocatori[String(q.id)][1])],
                   stagione: (p, q) => [numTxt(p.fm), numTxt(q.fm)] };
  const conNumeri = confronti.filter(x => numeri[x.c.decisiva]);
  verifica('dati di oggi: anni e stagione dicono i numeri veri di p e q',
           conNumeri.every(x => x.c.testo.includes(numeri[x.c.decisiva](x.p, x.q)[0]) && x.c.testo.includes(numeri[x.c.decisiva](x.p, x.q)[1])),
           conNumeri.length + ' decisive');
  // 8. centrocampisti e attaccanti «subisce», portieri e difensori «segna», con l'articolo giusto
  const contro = confronti.filter(x => x.c.decisiva === 'contro');
  verifica('dati di oggi: contro con il verbo giusto per ruolo e l\'articolo del club',
           contro.every(x => x.c.testo.includes(x.p.ruolo === 'P' || x.p.ruolo === 'D' ? 'segna' : 'subisce') && x.c.testo.startsWith(t.conArticolo(t.forza(x.p, g).avv).replace(/^./, s => s.toUpperCase()))),
           contro.length + ' decisive contro');
  verifica('dati di oggi: anni e stagione hanno per titolo il cognome di chi rende di più, o «Rende di più»',
           confronti.filter(x => ['anni', 'stagione'].includes(x.c.decisiva)).every(x => x.c.titolo === cognomeDi(x.p) + ' rende di più' || x.c.titolo === 'Rende di più'),
           confronti.filter(x => ['anni', 'stagione'].includes(x.c.decisiva)).length + ' casi');
  // chi entra è vuoto se e solo se nessun titolare è a rischio
  { const uu = t.undici(g), algunoRischio = [].concat(uu.P, uu.D, uu.C, uu.A).some(p => t.motivoCampo(p, g).stato);
    verifica('chi entra è vuoto se e solo se nessun titolare è a rischio', (t.chiEntra(g).length === 0) === !algunoRischio, t.chiEntra(g).length + ' voci'); }
  // con un titolare a rischio la seconda frase dice chi entra, e il titolo sta entro 26 caratteri
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': gi44, 'titolari.json': null } }));
  senzaRisultati(); g = t.prossima();
  const u44 = t.undici(g), pan44 = t.panchina(g), r44 = ['D', 'C', 'A'].find(r => u44[r].length >= 1 && pan44.some(q => q.ruolo === r));
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: { [u44[r44][0].id]: 'in forte dubbio' } };
  const q44 = pan44.find(q => q.ruolo === r44), c44 = t.confronto(u44[r44][0], q44, g);
  verifica('titolare a rischio: la seconda frase dice chi entra; titolo entro 32 caratteri', c44.testo.endsWith('Se non gioca, entra ' + cognomeDi(q44) + '.') && c44.titolo.length <= 32,
           c44.testo.length + ' caratteri');
  }

  console.log('\n45. Barra delle viste (Campo e Panchina)');
  {
  const senzaRisultati45 = () => Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  const sporco45 = s => /undefined|NaN|null/.test(String(s));
  const fermo45 = { 'modello.json': null, 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null, 'titolari-storico.json': null, 'voti.json': null };
  const mem45 = {};
  ({ t, el } = await avvia({ adesso: giovedi, dati: fermo45, memoria: mem45 }));
  senzaRisultati45(); t.renderGiornata(); g = t.prossima();

  // Stato iniziale: Campo visibile, Panchina nascosta, nessun #lista né tasto Lista, tessere modulo chiuse, #testa dopo #campo
  verifica('partenza: vista Campo, tessere modulo chiuse, #testa dopo #campo, niente #lista',
           t.vistaGiornata === 'campo' && t.moduliAperti === false
           && el.modulo && el.modulo.hidden === true && el['mod-apri'] && el['mod-apri'].getAttribute('aria-expanded') === 'false'
           && el['vista-campo'] && el['vista-campo'].hidden === false
           && el.lista === undefined && el['vista-panchina'] && el['vista-panchina'].hidden === true
           && !/id="lista"|data-vista="lista"|function renderLista|\.gv-st\.ok\b/.test(html)
           && !/\['avviso-salta'[^\]]*'lista'/.test(html)
           && /id="vista-campo"[\s\S]*id="campo"[\s\S]*<div id="testa"><\/div>/.test(html),
           'vista=' + t.vistaGiornata + ' modAperti=' + t.moduliAperti);

  // Caso 3: niente probabili, niente modello, niente squadre -> nessun undefined/NaN/null
  verifica('senza probabili/modello/squadre: nessun undefined, NaN o null in barra e Panchina',
           el['mod-etichetta'] && !sporco45(el['mod-etichetta'].textContent)
           && !sporco45(el.modulo.innerHTML) && !sporco45(el['moduli-avviso'].innerHTML)
           && el.panchina.innerHTML && !sporco45(el.panchina.innerHTML));

  // Caso 1: 0, 1, 4, 10 titolari a rischio e modulo con un posto vuoto
  const u45 = t.undici(g), tit45 = [].concat(u45.P, u45.D, u45.C, u45.A);
  const conRischi = n => {
    const dubbi = {};
    tit45.slice(0, n).forEach(p => { dubbi[p.id] = 'in dubbio'; });
    t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi };
    return t.titoloUndici ? t.titoloUndici(g) : null;
  };
  const t0 = conRischi(0), t1 = conRischi(1), t4 = conRischi(4), t10 = conRischi(10);
  verifica('titoloUndici: zero a rischio -> «Undici sicuri»', t0 === 'Undici sicuri', t0);
  verifica('titoloUndici: uno a rischio -> «Dieci sicuri, uno da guardare» (uno, non un/una)',
           t1 === 'Dieci sicuri, uno da guardare' && !/\buna?\b/.test(t1), t1);
  verifica('titoloUndici: quattro a rischio -> «Sette sicuri, quattro da guardare»',
           t4 === 'Sette sicuri, quattro da guardare', t4);
  verifica('titoloUndici: dieci a rischio -> «Uno sicuro, dieci da guardare»',
           t10 === 'Uno sicuro, dieci da guardare', t10);
  // Modulo con un posto vuoto (solo 2 centrocampisti disponibili -> nessun modulo completo, 10 presenti)
  const cc45 = t.mia.filter(p => p.ruolo === 'C'), outC45 = cc45.map(p => [p, p.out]);
  cc45.slice(2).forEach(p => { p.out = '31/12/2030'; });
  t.D.prob = null;
  t.renderGiornata();
  const tv0 = t.titoloUndici ? t.titoloUndici(g) : null;
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: { [t.undici(g).P[0].id]: 'in dubbio' } };
  const tv1 = t.titoloUndici ? t.titoloUndici(g) : null;
  // Caso 6: modulo non completo con le tessere chiuse -> l'avviso si legge
  t.renderGiornata();
  verifica('modulo con posto vuoto: titolo conta solo i presenti (10 sicuri / 9 e uno)',
           tv0 === 'Dieci sicuri' && tv1 === 'Nove sicuri, uno da guardare', tv0 + ' | ' + tv1);
  verifica('modulo incompleto con tessere chiuse: #moduli-avviso visibile e non dentro #modulo',
           el.modulo.hidden === true && /Nessun modulo completo/.test(el['moduli-avviso'].innerHTML));
  outC45.forEach(([p, v]) => { p.out = v; });
  t.D.prob = null;
  t.renderGiornata();

  // Apri/chiudi tessere modulo: scelto un modulo si richiudono
  if (el['mod-apri'] && el['mod-apri'].onclick) el['mod-apri'].onclick();
  verifica('tocco sul tasto modulo apre #modulo e aggiorna aria-expanded',
           t.moduliAperti === true && el.modulo.hidden === false && el['mod-apri'].getAttribute('aria-expanded') === 'true');
  t.scegliModulo('3-5-2');
  verifica('scelto un modulo: le tessere si richiudono e l\'etichetta si aggiorna',
           t.modulo === '3-5-2' && t.moduliAperti === false && el.modulo.hidden === true
           && el['mod-apri'].getAttribute('aria-expanded') === 'false'
           && el['mod-etichetta'].textContent === '3-5-2');

  // Valore «lista» ignorato: si resta su Campo; passaggio a Panchina aggiorna hidden e aria-pressed senza localStorage
  if (t.scegliVista) t.scegliVista('lista');
  verifica('scegliVista(\'lista\') resta su Campo, niente schermo vuoto',
           t.vistaGiornata === 'campo' && el['vista-campo'].hidden === false && el['vista-panchina'].hidden === true
           && el._vb_campo.getAttribute('aria-pressed') === 'true' && el._vb_panchina.getAttribute('aria-pressed') === 'false');
  if (t.scegliVista) t.scegliVista('panchina');
  verifica('passaggio a Panchina: hidden aggiornati, aria-pressed giusto, niente localStorage',
           t.vistaGiornata === 'panchina' && el['vista-campo'].hidden === true
           && el['vista-panchina'].hidden === false
           && el._vb_campo.getAttribute('aria-pressed') === 'false'
           && el._vb_panchina.getAttribute('aria-pressed') === 'true'
           && !Object.keys(mem45).some(k => /vista/i.test(k) && !/rosa/.test(k)));

  // Caso 4: aggiornamento del minuto con Panchina e tessere aperte -> restano
  if (el['mod-apri'] && el['mod-apri'].onclick) el['mod-apri'].onclick();
  t.renderGiornata();
  verifica('aggiornamento del minuto: vista Panchina e tessere aperte restano',
           t.vistaGiornata === 'panchina' && t.moduliAperti === true && el.modulo.hidden === false && el['vista-panchina'].hidden === false);

  // Caso 5: cambio modulo in Panchina -> aggiorna Panchina e al ritorno su Campo aggiorna anche il Campo
  t.scegliModulo('4-4-2');
  verifica('cambio modulo in Panchina: resta in Panchina e aggiorna #panchina',
           t.vistaGiornata === 'panchina' && el['vista-panchina'].hidden === false && el['vista-campo'].hidden === true
           && el.panchina.innerHTML.includes('gv-carta') && el['mod-etichetta'].textContent === '4-4-2');

  // Tornando al Campo pareggiaTarghe() rimisura e il campo ha il modulo 4-4-2 (4 difensori)
  el.campo.clientWidth = 358; el.campo.clientHeight = 580;
  el._dietro_g.innerHTML = 'vecchio';
  if (t.scegliVista) t.scegliVista('campo');
  verifica('ritorno su Campo dopo cambio modulo in Panchina: campo aggiornato (4 difensori) e pareggiaTarghe() rimisura',
           t.vistaGiornata === 'campo' && el['vista-campo'].hidden === false
           && t.undici(g).D.length === 4 && el['mod-etichetta'].textContent === '4-4-2'
           && el._dietro_g.innerHTML === '');
  t.scegliModulo('4-3-3');

  // Toccare un giocatore in Panchina apre la scheda
  const primoPan45 = t.panchina(g)[0];
  if (el.panchina.onclick) el.panchina.onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(primoPan45.id) } } : null } });
  verifica('tocco su una riga di Panchina apre la scheda del giocatore',
           el['foglio-corpo'].innerHTML.includes(primoPan45.nome));

  // Caso 7: giornata finita -> titolo «Giornata finita», Campo e Panchina mostrano il risultato
  t.D.orari = t.D.orari || {};
  const mFin45 = [];
  new Set(t.mia.map(p => p.club)).forEach(c => {
    const av = t.avversarioClub(c, g[1]);
    if (av) mFin45.push(av.casa ? [c, av.avv, '2026-09-20T18:00:00Z', 2, 1] : [av.avv, c, '2026-09-20T18:00:00Z', 0, 3]);
  });
  t.D.orari[String(g[1])] = { ufficiale: true, inizio: '2026-09-18T18:45:00Z', fine: '2026-09-20T18:45:00Z', partite: mFin45 };
  t.renderGiornata();
  verifica('giornata finita: nessuna riga nella carta, Campo e Panchina mostrano finita X–Y',
           t.titoloUndici(g) === 'Giornata finita' && !/data-riga/.test(el.risposta.innerHTML)
           && /finita \d+–\d+/.test(el.campo.innerHTML) && !/class="st"/.test(el.campo.innerHTML)
           && /finita \d+–\d+/.test(el.panchina.innerHTML) && !/class="gv-st"/.test(el.panchina.innerHTML));

  // Caso 9: nomi lunghi e club lungo (Fiorentina) in rigaVista, più CSS 320px
  const pLungo = { id: 999991, nome: 'Floriani Mussolini R.', club: 'Fiorentina', ruolo: 'D', pgv: 5, mv: 6, fm: 6.2, quot: 10 };
  const pLungo2 = { id: 999992, nome: 'Ekkelenkamp', club: 'Udinese', ruolo: 'C', pgv: 5, mv: 6.5, fm: 7, quot: 12 };
  const avFio = t.avversarioClub('Fiorentina', g[1]);
  const rLunga1 = t.rigaVista ? t.rigaVista(pLungo, g) : '';
  const rLunga2 = t.rigaVista ? t.rigaVista(pLungo2, g) : '';
  verifica('rigaVista con nomi lunghi («Floriani Mussolini», «Ekkelenkamp») e Fiorentina: interi e senza troncamenti',
           rLunga1.includes('Floriani Mussolini') && rLunga2.includes('Ekkelenkamp')
           && (!avFio || rLunga1.includes(avFio.avv.slice(0, 3).toUpperCase())));
  const gvCss = (html.match(/\/\* ---- barra delle viste ---- \*\/[\s\S]*?(?=\/\* ----)/) || [''])[0];
  verifica('CSS 320px: min-width:0 e a capo senza taglio',
           /min-width:\s*0/.test(gvCss) && /overflow-wrap:\s*break-word/.test(gvCss)
           && !/text-overflow:\s*ellipsis/.test(gvCss) && !/line-clamp/.test(gvCss));

  // Caso 8: seconda lega (?lega=qi) -> colori suoi, nessun colore fisso BF nel nuovo CSS
  ({ t, el, doc } = await avvia({ adesso: giovedi, search: '?lega=qi', dati: fermo45 }));
  const taQi = doc.documentElement.style.getPropertyValue('--tema-a'), tbQi = doc.documentElement.style.getPropertyValue('--tema-b');
  verifica('altra lega (?lega=qi): barra, Campo e Panchina funzionano, colori suoi e nessun colore fisso BF nel nuovo CSS',
           t.LEGA && t.LEGA.id === 'qi' && el.risposta.innerHTML.includes('Schierala così') && el.panchina.innerHTML.includes('Porta')
           && taQi && taQi !== '#EF2B2D' && tbQi && tbQi !== '#009E49'
           && !/#EF2B2D|#009E49|#FCD116|--bf-/.test(gvCss), (t.LEGA && t.LEGA.id) + ' ' + taQi + '/' + tbQi);

  // Caso 10, 11, 12 e struttura/stile
  const mainHtml = (html.match(/<section id="s-giornata"[\s\S]*?<\/section>/) || [''])[0];
  verifica('striscia scorrimento laterale: esclude .viste-barra',
           /closest\([^)]*\.viste-barra/.test(html));
  verifica('ordine HTML: #viste-barra prima delle viste; #difesa/#sfida/#ragiona/#quando fuori dalle viste',
           mainHtml.indexOf('id="viste-barra"') < mainHtml.indexOf('id="modulo"')
           && mainHtml.indexOf('id="modulo"') < mainHtml.indexOf('id="moduli-avviso"')
           && mainHtml.indexOf('id="moduli-avviso"') < mainHtml.indexOf('id="vista-campo"')
           && mainHtml.indexOf('id="vista-panchina"') < mainHtml.indexOf('id="difesa"')
           && mainHtml.indexOf('id="difesa"') < mainHtml.indexOf('id="sfida"')
           && mainHtml.indexOf('id="sfida"') < mainHtml.indexOf('id="ragiona"')
           && mainHtml.indexOf('id="ragiona"') < mainHtml.indexOf('id="quando"'));
  verifica('CSS [hidden] vince su #campo, #modulo e viste; nessun .modrow orfano',
           /\[hidden\]\{display:none !important;\}/.test(html) && !/\.modrow\b/.test(html));
  verifica('stile: liquid glass, Big Shoulders Display, Space Grotesk, --motivo, >=44px e niente nuovi filter/infinite',
           gvCss.includes('--vetro-liquido') && gvCss.includes('Big Shoulders Display') && gvCss.includes('Space Grotesk')
           && gvCss.includes('--motivo') && /min-height:\s*44px/.test(gvCss)
           && !/(?:^|[;\s{])filter\s*:/.test(gvCss) && !/infinite/.test(gvCss));
  }

  console.log('\n45b. La risposta in alto: «Schierala così» e le scelte');
  {
  const mod = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'modello.json'), 'utf8'));
  const fermo = { 'modello.json': null, 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null, 'titolari-storico.json': null, 'voti.json': null };
  const conMod = Object.assign({}, fermo, { 'modello.json': mod });
  const giov = '2026-09-17T12:00:00+02:00', mem = {};
  let g, u, win;
  const senzaFinali = () => Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  const dubbi = (...pp) => { t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: Object.fromEntries(pp.map(p => [p.id, 'in dubbio'])) }; t.renderGiornata(); };
  const apri = async (opz) => {
    ({ t, el, doc, win } = await avvia(Object.assign({ adesso: giov, dati: fermo, memoria: mem }, opz)));
    senzaFinali(); t.renderGiornata(); g = t.prossima();
  };
  const tocca = (dataset, attr) => el.risposta.onclick({ target: { closest: () => ({ dataset, hasAttribute: a => a === attr, getBoundingClientRect: () => ({ top: 0 }) }) } });
  const scegli = (p, q) => tocca({ scegli: p.id + ':' + q.id });
  const carta = () => el.risposta.innerHTML;
  const ids = x => [].concat(x.P, x.D, x.C, x.A).map(p => p.id);
  const inCampo = p => ids(t.undici(g)).filter(i => i === p.id).length;
  const sporco = s => /undefined|NaN|null/.test(String(s));

  await apri();
  const sez = (html.match(/<section id="s-giornata"[\s\S]*?<\/section>/) || [''])[0];
  verifica('#risposta subito prima della barra delle viste, via il titolo «Otto sicuri…»',
           /<div id="risposta"><\/div>\s*<div class="viste-barra" id="viste-barra">/.test(sez) && !/viste-titolo|titoloBarra/.test(html));
  verifica('testa della carta: «Schierala così» e scadenza con giorni e ore',
           carta().includes('Schierala così') && el['ri-sc'].textContent === 'entro ven 20:30 · 1 giorno e 8 ore' && !el['ri-sc'].classList.contains('ambra'), el['ri-sc'].textContent);
  dubbi();
  verifica('7. nessun dubbio e nessuna scelta: «Nessun dubbio», niente piede',
           carta().includes('Nessun dubbio') && !/data-torna|data-altri|ri-riga/.test(carta()));

  u = t.undici(g);
  const p = u.C[0], q = t.panchina(g).find(x => x.ruolo === 'C'), p2 = u.C[1];
  dubbi(p);
  const chiave = 'r' + q.id;
  verifica('riga del dubbio chiusa, senza tasti', carta().includes('data-riga="' + chiave + '" aria-expanded="false"') && !carta().includes('data-scegli'));
  tocca({ riga: chiave });
  verifica('il tocco apre la riga con i due tasti', carta().includes('aria-expanded="true"') && carta().includes('data-scegli="' + p.id + ':' + q.id + '" aria-pressed="false"')
           && carta().includes('data-scegli="' + p.id + ':' + p.id + '" aria-pressed="true"') && !sporco(carta()));
  const avvisiPrima = JSON.stringify([t.avvisi(g), t.saltiAttivi(g)]), consiglio = ids(t.undici(g)).join();
  scegli(p, q);
  verifica('scegliendo cambia l\'undici, il campo e la panchina; il consiglio resta',
           inCampo(q) === 1 && !inCampo(p) && el.campo.innerHTML.includes('data-id="' + q.id + '"') && !el.campo.innerHTML.includes('data-id="' + p.id + '"')
           && t.panchina(g).some(x => x.id === p.id) && ids(t.undiciConsiglio(g)).join() === consiglio);
  verifica('la riga resta ferma, coi tasti girati, «scelta tua» e «Torna al consiglio»',
           carta().includes('data-riga="' + chiave + '" aria-expanded="true"') && carta().includes('data-scegli="' + p.id + ':' + q.id + '" aria-pressed="true"')
           && carta().includes('scelta tua') && carta().includes('data-torna'));
  verifica('12. notifiche e «chi salta» identici con la scelta', JSON.stringify([t.avvisi(g), t.saltiAttivi(g)]) === avvisiPrima);
  verifica('la sfida segue la scelta', el.sfida.innerHTML.includes('data-id="' + q.id + '"') && !el.sfida.innerHTML.includes('data-id="' + p.id + '"'));
  t.apriGiocatore(q.id);
  const schQ = el['foglio-corpo'].innerHTML;
  t.apriGiocatore(p.id);
  const schP = el['foglio-corpo'].innerHTML;
  t.chiudiFogli();
  verifica('scheda: «Gioca, scelta tua» e «In panchina, scelta tua · Jarvis lo schiererebbe»',
           schQ.includes('Gioca, scelta tua') && schP.includes('In panchina, scelta tua') && schP.includes('Jarvis lo schiererebbe'));
  const cf = t.confronto(q, p, g);
  verifica('Testa a testa su una scelta: «Scelta tua», nessuna preferenza inventata', cf.titolo === 'Scelta tua' && cf.testo.startsWith('Jarvis schiererebbe ') && cf.decisiva === null, cf.titolo + ' | ' + cf.testo);
  scegli(p, q); scegli(p, q);
  verifica('11. tocchi ripetuti: una volta sola in campo', inCampo(q) === 1 && ids(t.undici(g)).length === 11);
  el.risposta.innerHTML = 'segno';
  t.renderGiornata();
  verifica('9. il ridisegno del minuto non riscrive la carta se non cambia nulla', carta() === 'segno');
  scegli(p, p);
  verifica('tasto del titolare: torna lui, via «Torna al consiglio»', inCampo(p) === 1 && !inCampo(q) && !carta().includes('data-torna') && carta().includes('aria-expanded="true"'));
  scegli(p, q);

  await apri();
  dubbi(p);
  verifica('la scelta resta dopo una ricarica', inCampo(q) === 1 && !inCampo(p));
  await apri({ search: '?lega=qi' });
  verifica('4. cambio lega: le scelte non passano all\'altra', ids(t.undici(g)).join() === ids(t.undiciConsiglio(g)).join() && !carta().includes('data-torna'));
  await apri();
  dubbi(p);
  const Q = t.mia.find(x => x.id === q.id), P = t.mia.find(x => x.id === p.id);
  Q.out = '31/12/2030'; t.renderGiornata();
  const senzaQ = !inCampo(q) && inCampo(p) === 1 && !carta().includes('data-torna');
  Q.out = null; t.renderGiornata();
  verifica('5. riserva indisponibile: scelta ignorata, non persa', senzaQ && inCampo(q) === 1);
  t.D.prob = null; P.out = '31/12/2030'; t.renderGiornata();
  const senzaP = !inCampo(p) && ids(t.undici(g)).join() === ids(t.undiciConsiglio(g)).join();
  P.out = null; dubbi(p);
  verifica('5. titolare tolto dal consiglio: ignorata, poi rivale', senzaP && inCampo(q) === 1 && !inCampo(p));

  const kS = Object.keys(mem).find(k => k.startsWith('jarvis-scelte-')), buona = mem[kS];
  mem[kS] = '{rotto'; await apri();
  const rotta = !inCampo(q);
  mem[kS] = JSON.stringify(Object.assign(JSON.parse(buona), { g: 99 })); await apri();
  const altraG = !inCampo(q);
  mem[kS] = '{"g":1,"s":[null,5]}'; await apri();
  verifica('6. JSON rotto, di un\'altra giornata o storto: come se non ci fosse', rotta && altraG && !inCampo(q) && /jarvis-scelte-./.test(kS));
  delete mem[kS];
  await apri();
  dubbi(p);
  const vietato = () => { throw new Error('negato'); };
  ({ t, el, win } = await avvia({ adesso: giov, dati: fermo }));
  win.localStorage = { getItem: vietato, setItem: vietato };
  senzaFinali(); t.renderGiornata(); g = t.prossima(); dubbi(p);
  scegli(p, q);
  verifica('6. localStorage negato: la scelta vale in memoria', inCampo(q) === 1 && !inCampo(p));

  await apri();
  u = t.undici(g);
  const qA = t.panchina(g).find(x => x.ruolo === 'A'), pA = u.A[2];
  scegli(pA, qA);
  t.scegliModulo('4-4-2');
  const fuoriModulo = ids(t.undici(g)).join() === ids(t.undiciConsiglio(g)).join();
  t.scegliModulo('4-3-3');
  verifica('3. cambio modulo: la scelta non vale, al ritorno rivale', fuoriModulo && inCampo(qA) === 1 && !inCampo(pA));
  tocca({}, 'data-torna');
  verifica('«Torna al consiglio» cancella le scelte', inCampo(pA) === 1 && !inCampo(qA) && !carta().includes('data-torna'));

  dubbi(p, p2);
  tocca({ riga: chiave });
  verifica('2. riga doppia: due coppie di tasti', (carta().match(/ri-tasti/g) || []).length === 2 && carta().includes('doppia'));
  scegli(p, q); scegli(p2, q);
  verifica('1-2. la stessa riserva entra per uno solo, i tasti lo mostrano',
           inCampo(q) === 1 && inCampo(p) === 1 && !inCampo(p2)
           && carta().includes('data-scegli="' + p.id + ':' + q.id + '" aria-pressed="false"') && carta().includes('data-scegli="' + p2.id + ':' + q.id + '" aria-pressed="true"'));

  /* 8. giornata iniziata: la scelta già fatta resta, non si propone né si disfa */
  const clubQ = t.mia.find(x => x.id === q.id).club;
  t.D.orari[String(g[1])].partite.forEach(m => { if (m[0] === clubQ || m[1] === clubQ) { m[3] = 1; m[4] = 0; } });
  t.renderGiornata();
  const ferma = inCampo(q) === 1 && !carta().includes('data-riga="' + chiave + '"') && !carta().includes(':' + q.id + '"') && !carta().includes('data-torna');
  tocca({}, 'data-torna');
  verifica('8. chi ha giocato non si propone né si scambia; la scelta fatta resta', ferma && inCampo(q) === 1);

  await apri({ adesso: '2026-09-18T15:00:00+02:00' });
  const sotto = el['ri-sc'].textContent === 'entro ven 20:30 · 5 h 30 min' && el['ri-sc'].classList.contains('ambra');
  await apri({ adesso: '2026-09-18T20:35:00+02:00' });
  const chiusa = el['ri-sc'].textContent === 'formazione chiusa' && !el['ri-sc'].classList.contains('ambra');
  await apri({ senzaOrari: true });
  verifica('scadenza: ambra sotto le 24 ore, chiusa, orari non disponibili a parole', sotto && chiusa && el['ri-sc'].textContent === 'scadenza: orari non disponibili', el['ri-sc'].textContent);

  delete mem[kS];
  await apri({ dati: conMod });
  u = t.undici(g);
  dubbi(u.P[0], u.D[0], u.C[0], u.A[0]);
  const righe = () => (carta().match(/data-riga=/g) || []).length;
  const n = righe(), altri = carta().match(/data-altri aria-expanded="false">(?:Altri (\d+) ballottaggi|Un altro ballottaggio)</);
  tocca({}, 'data-altri');
  verifica('fino a 4 righe, poi «Altri N»; prima i dubbi', n === 4 && !!altri && righe() === 4 + +(altri[1] || 1)
           && carta().indexOf('data-riga="r') < carta().indexOf('data-riga="s') && !sporco(carta()), n + ' + ' + (altri && altri[1]));

  /* 10. ruolo scoperto */
  t.mia.filter(x => x.ruolo === 'C').slice(2).forEach(x => { x.out = '31/12/2030'; });
  let err = null;
  try { t.D.prob = null; t.renderGiornata(); } catch (e) { err = String(e); }
  verifica('10. undici incompleto: la carta si disegna', !err && carta().includes('Schierala così') && !sporco(carta()), err);

  /* seconda lettura (26/12) */
  const pulisci = async opz => { delete mem[kS]; await apri(opz); u = t.undici(g); };
  const partita = x => t.D.orari[String(g[1])].partite.find(m => m[0] === x.club || m[1] === x.club);
  const inizia = x => { partita(x)[2] = '2026-09-17T09:00:00+00:00'; };
  const stessa = (a, b) => partita(a) === partita(b);
  const distinti = () => ids(t.undici(g)).length === 11 && new Set(ids(t.undici(g))).size === 11;
  let fuoco = null;
  const nodiFinti = sel => carta().includes(sel.slice(1, -1)) ? { sel, focus(o) { fuoco = [sel, o]; }, getBoundingClientRect: () => ({ top: 30 }),
    nextElementSibling: { classList: { add() {} } } } : null;
  const panca = r => t.panchina(g).filter(x => x.ruolo === r);

  await pulisci();
  let pc = u.C[0], qc = panca('C')[0];
  dubbi(pc); inizia(qc); t.renderGiornata();
  const nonOfferta = !carta().includes('data-riga="r' + qc.id + '"');
  partita(qc)[2] = null; t.renderGiornata();
  const senzaOra = carta().includes('data-riga="r' + qc.id + '"');
  inizia(qc); t.D.orari[String(g[1])].ufficiale = false; t.renderGiornata();
  verifica('2a. partita iniziata senza risultato: non si propone; senza orario non è iniziata',
           nonOfferta && senzaOra && carta().includes('data-riga="r' + qc.id + '"'), [nonOfferta, senzaOra].join());
  t.D.orari[String(g[1])].ufficiale = true; partita(qc)[2] = '2026-09-19T16:00:00+00:00';
  scegli(pc, qc); inizia(qc); t.renderGiornata();
  verifica('2a. scelta salvata su chi è in campo adesso: resta sul campo, non si disfa',
           inCampo(qc) === 1 && !inCampo(pc) && !carta().includes('data-torna'));
  await pulisci();
  pc = u.C[0]; qc = panca('C')[0]; inizia(qc);
  scegli(pc, qc);
  verifica('2a. tasto rimasto a schermo dopo il fischio d\'inizio: non cambia nulla', !inCampo(qc) && inCampo(pc) === 1);

  await pulisci();
  pc = u.C[0]; qc = panca('C')[0];
  let pc2 = u.C[1];
  scegli(pc, qc);
  const cf2 = t.confronto(pc2, pc, g);
  verifica('2b. «Scelta tua» solo sulla coppia scelta, nei due versi', cf2.titolo !== 'Scelta tua' && !cf2.testo.includes('Jarvis schiererebbe')
           && t.confronto(pc, qc, g).titolo === 'Scelta tua' && t.confronto(qc, pc, g).titolo === 'Scelta tua', cf2.titolo);

  await pulisci({ dati: conMod });
  let conVoto = 0, provate = 0;
  ['P', 'D'].forEach(r => t.mia.filter(d => d.ruolo === r).forEach(d => {
    t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: clubs, titolari: Object.fromEntries(t.mia.map(x => [x.id, x === d ? 5 : 95])), panchina: {}, dubbi: {} };
    t.undiciConsiglio(g)[r].forEach(f => {
      scegli(f, d);
      if (inCampo(d) === 1 && !inCampo(f)) { provate++; if (t.confronto(d, f, g).righe.some(x => x.k === 'voto')) conVoto++; }
      scegli(f, f);
    });
  }));
  verifica('2b. su una scelta nessuna riga del voto', provate > 0 && conVoto === 0, conVoto + ' su ' + provate);

  await pulisci();
  pc = u.C.find(a => u.C.some(b => !stessa(a, b) && panca('C').length && !stessa(a, panca('C')[0])));
  qc = panca('C')[0];
  pc2 = u.C.find(b => !stessa(pc, b));
  dubbi(pc, pc2); inizia(pc); t.renderGiornata();
  tocca({ riga: 'r' + qc.id });
  verifica('3. riga doppia con uno che ha giocato: l\'altro resta proposto',
           carta().includes('data-scegli="' + pc2.id + ':' + qc.id + '"') && !carta().includes('data-scegli="' + pc.id + ':'));

  await pulisci({ dati: conMod });
  dubbi(u.P[0], u.D[0], u.C[0], u.A[0]);
  el.risposta.querySelector = nodiFinti;
  fuoco = null; win.scrollY = 100;
  tocca({}, 'data-altri'); tocca({}, 'data-altri');
  verifica('4. «Altri»/«Meno» restano fermi sotto il dito', win.scrollY === 160 && fuoco && fuoco[0] === '[data-altri]', win.scrollY);
  u = t.undici(g);
  scegli(u.A[2], panca('A')[0]);
  doc.getElementById('viste-barra').getBoundingClientRect = () => ({ top: carta().includes('data-torna') ? 500 : 456 });
  fuoco = null; win.scrollY = 100;
  tocca({}, 'data-torna');
  verifica('4. «Torna al consiglio»: la barra del modulo non salta e il fuoco va a una riga',
           win.scrollY === 56 && fuoco && fuoco[0] === '[data-riga]' && fuoco[1].preventScroll, win.scrollY + ' ' + (fuoco && fuoco[0]));
  scegli(u.A[2], panca('A')[0]);
  let suCarta = null;
  el.risposta.querySelector = () => null;
  el.risposta.focus = o => { suCarta = o; };
  tocca({}, 'data-torna');
  verifica('4. niente a cui darlo: il fuoco va alla carta', !!suCarta && suCarta.preventScroll && el.risposta.attrs.tabindex === '-1');

  await pulisci();
  pc = u.C[0]; qc = panca('C')[0];
  dubbi(pc);
  el.risposta.querySelector = nodiFinti; el.risposta.contains = () => true;
  doc.activeElement = { dataset: { riga: 'r' + qc.id }, hasAttribute: () => false };
  fuoco = null; dubbi(pc, u.A[0]);
  verifica('4. giro del minuto col contenuto cambiato: il fuoco torna dov\'era',
           fuoco && fuoco[0] === '[data-riga="r' + qc.id + '"]' && fuoco[1].preventScroll);
  doc.activeElement = null;

  await pulisci();
  let letture = 0;
  win.localStorage = { getItem: k => { if (k.startsWith('jarvis-scelte-')) letture++; return null; }, setItem() {} };
  t.undici(g); t.undici(g); t.renderGiornata();
  verifica('5. senza scelte salvate non si rilegge la memoria', letture === 0, letture);
  pc = u.C[0]; qc = panca('C')[0];
  scegli(pc, qc);
  const dopoScelta = inCampo(qc) === 1;
  tocca({}, 'data-torna');
  verifica('5. dopo una scelta e un ritorno il valore è quello nuovo', dopoScelta && !inCampo(qc) && inCampo(pc) === 1);

  await pulisci();
  pc = u.C[0]; qc = panca('C')[0];
  scegli(pc, qc); dubbi(qc);
  t.apriGiocatore(qc.id);
  let sch = el['foglio-corpo'].innerHTML; t.chiudiFogli();
  verifica('6. entrato per scelta ma in dubbio: niente verde, il rischio è detto',
           sch.includes('gio-frase rischio">Gioca, scelta tua') && /in dubbio/i.test(sch) && !sch.includes('gio-frase ok'));

  await pulisci({ dati: conMod });
  const molti = () => dubbi(u.P[0], u.D[0], u.C[0], u.A[0]);
  molti();
  tocca({}, 'data-altri');
  const prima7 = carta().match(/data-riga="(r\d+)"/)[1];
  tocca({ riga: prima7 });
  dubbi();
  molti();
  verifica('7. sparite le righe: «Altri» torna chiuso e nessuna riga resta aperta',
           !carta().includes('data-altri aria-expanded="true"') && !carta().includes('data-riga="' + prima7 + '" aria-expanded="true"'));

  await pulisci();
  pc = u.C[0]; qc = panca('C')[0];
  dubbi(pc); tocca({ riga: (carta().match(/data-riga="(r\d+)"/) || [])[1] });
  verifica('8. percentuale assente: «non si sa», non «titolare»', carta().includes('<b>—</b><small>non si sa</small>') && !carta().includes('<b>—</b><small>titolare</small>'));
  await pulisci({ dati: { 'titolari.json': null, 'infortuni.json': null } });
  let dette = [];
  t.mia.forEach(a => t.mia.forEach(b => {
    const x = t.titolarita(a, g);
    if (a !== b && a.ruolo === b.ruolo && x && x.stato === 's') { const f = t.percheResta(a, b, g, 6, 7); if (/titolare/.test(f)) dette.push(f); }
  }));
  verifica('8. titolarità stimata: «stimato titolare», mai «è dato»', dette.length > 0 && dette.every(f => /: stimato titolare al/.test(f) && !f.includes('è dato')), dette.length);

  await pulisci({ dati: conMod });
  t.scegliModulo('3-4-3');
  u = t.undici(g);
  const altro = panca('P').find(x => x.id !== t.undiciDi(t.mia, g, '4-3-3').P[0].id);
  scegli(u.P[0], altro);
  const avvP = t.avvisoPortiere(g);
  verifica('9. l\'avviso parla del portiere in campo', avvP.startsWith('In porta ' + cognomeDi(altro) + ':'), avvP);
  t.scegliModulo('4-3-3');

  const bottoni = (html.match(/\.ri-piede button\{[^}]*\}/) || [''])[0];
  verifica('10. tasti del piede almeno 44×44, testo ancora ai due bordi',
           /min-width:44px/.test(bottoni) && /min-height:44px/.test(bottoni) && /text-align:left/.test(bottoni) && /\[data-torna\]\{[^}]*text-align:right/.test(html));

  await pulisci();
  pc = u.C[0]; pc2 = u.C[1]; qc = panca('C')[0];
  scegli(pc, qc); scegli(pc2, qc);
  verifica('11. stessa riserva su due posti di fila: va al posto nuovo, undici diversi',
           t.undici(g).C[1].id === qc.id && t.undici(g).C[0].id === pc.id && inCampo(qc) === 1 && distinti());
  dubbi(pc); tocca({ riga: 'r' + qc.id });
  el.risposta.innerHTML = 'segno';
  t.renderGiornata();
  const uguale = carta() === 'segno';
  dubbi(pc, u.A[0]);
  verifica('11. giro del minuto con una riga aperta: resta aperta', uguale && carta().includes('data-riga="r' + qc.id + '" aria-expanded="true"'));

  /* collaudo sulla carta (26/12) */
  const riga = k => (carta().match(new RegExp('<button type="button" class="ri-riga" data-riga="' + k + '"[\\s\\S]*?</button>')) || [''])[0];
  const lati = k => riga(k).split(/(?=<span class="ri-lato)/).filter(x => x.includes('<b>'));
  const lato = (k, x) => lati(k).find(h => h.includes('<b>' + cognomeDi(x))) || '';
  const punto = '<i class="ri-punto" role="img" aria-label="in dubbio"></i>';
  await pulisci();
  pc = u.C[0]; pc2 = u.C[1]; qc = panca('C')[0];
  let k = 'r' + qc.id;
  dubbi(pc, pc2);
  const intatta = riga(k);
  const versi = [[pc2, pc], [pc, pc2]].map(([via, resta]) => {
    scegli(via, qc);
    return lato(k, via).startsWith('<span class="ri-lato fuori">') && !lato(k, via).includes('ri-punto')
      && lato(k, resta).startsWith('<span class="ri-lato">') && lato(k, resta).includes(punto)
      && lato(k, qc).includes('<small><em>per ' + cognomeDi(via) + '</em></small>') && !riga(k).includes('scelta tua');
  });
  verifica('12. riga doppia: si vede chi esce, nei due versi', versi.join() === 'true,true'
           && /\.ri-lato\.fuori b\{color:var\(--dim\);?\}/.test(html) && /\.ri-n small\{[^}]*overflow-wrap:break-word/.test(html), versi.join());
  scegli(pc, pc);
  verifica('12. senza scelte la riga doppia è quella di prima', riga(k) === intatta && !riga(k).includes('fuori'));

  const frase = (q, x, y) => '<p class="ri-perche">' + cognomeDi(q) + ' è già in campo al posto di ' + cognomeDi(x) + ': se lo metti al posto di ' + cognomeDi(y) + ', rientra ' + cognomeDi(x) + '.</p><div class="ri-tasti">';
  const avvisi13 = () => (carta().match(/è già in campo al posto di/g) || []).length;
  tocca({ riga: k });
  if (!carta().includes('ri-det')) tocca({ riga: k });
  const nessuna = avvisi13() === 0;
  scegli(pc2, qc);
  verifica('13. riga doppia: avviso prima del tocco, una frase sola', nessuna && avvisi13() === 1 && carta().includes(frase(qc, pc2, pc)), avvisi13());
  dubbi(pc);
  if (!carta().includes('ri-det')) tocca({ riga: k });
  const altrove = avvisi13() === 1 && carta().includes(frase(qc, pc2, pc));
  scegli(pc, qc);
  verifica('13. scelta in un\'altra riga: avviso; sulla riga della scelta stessa no', altrove && avvisi13() === 0 && carta().includes('ri-det'), [altrove, avvisi13()].join());

  await pulisci();
  pc = u.C[0]; qc = panca('C')[0]; k = 'r' + qc.id;
  dubbi(pc); scegli(pc, qc);
  const sano = !lato(k, qc).includes('ri-punto');
  dubbi(pc, qc);
  verifica('15. entrato per scelta e a rischio: pallino ambra anche nella carta', sano && lato(k, qc).includes(punto) && lato(k, pc).includes(punto), riga(k).length);

  await pulisci({ dati: conMod });
  dubbi(u.P[0], u.D[0], u.C[0], u.A[0]);
  const tasto14 = (carta().match(/data-altri aria-expanded="false">([^<]*)</) || [])[1];
  verifica('14. il tasto dice «ballottaggi»', /^(Altri \d+ ballottaggi|Un altro ballottaggio)$/.test(tasto14) && /'Un altro ballottaggio'/.test(html), tasto14);
  delete mem[kS];
  }

  console.log('\n46. Testa a testa (pezzo 4a-2)');
  {
  const gi46 = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'modello.json'), 'utf8'));
  const senzaRis46 = () => Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  const sporco46 = s => /undefined|NaN|null/.test(String(s));
  const fermo46 = { 'modello.json': null, 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null, 'titolari-storico.json': null, 'voti.json': null };

  // Caso 3 + 0 rischi: con 0 rischi #testa è vuoto ma cambiDi() tiene il ripiego vicini per la scheda;
  // con 1 rischio senza probabili/modello/squadre/voti -> #testa reso e senza undefined/NaN/null
  ({ t, el } = await avvia({ adesso: giovedi, dati: fermo46 }));
  senzaRis46(); g = t.prossima();
  t.mia.forEach(p => { p.pgv = 0; });
  t.renderGiornata();
  verifica('nessun titolare a rischio (Undici sicuri): #testa assente ma cambiDi tiene vicini per la scheda',
           t.titoloUndici(g) === 'Undici sicuri' && el.testa.innerHTML === '' && t.cambiDi(g).length > 0,
           t.titoloUndici(g) + ' / cambi=' + t.cambiDi(g).length);
  const u0_46 = t.undici(g), r0_46 = ['D', 'C', 'A'].find(r => u0_46[r].length && t.panchina(g).some(q => q.ruolo === r));
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: { [u0_46[r0_46][0].id]: 'in dubbio' } };
  t.renderGiornata();
  verifica('senza modello/squadre/voti con 1 a rischio: #testa reso e senza undefined/NaN/null',
           el.testa && el.testa.innerHTML.includes('Testa a testa') && !sporco46(el.testa.innerHTML));
  t.D.prob = null;

  // Caso 2: nessuna riserva nel ruolo; cambiDi vuoto -> niente sezione, nessun errore
  const pan46 = t.panchina(g), outPan46 = pan46.map(p => [p, p.out]);
  pan46.forEach(p => { p.out = '31/12/2030'; });
  let err46_2 = null;
  try { t.renderGiornata(); } catch (e) { err46_2 = String(e); }
  verifica('nessuna riserva disponibile (cambiDi vuoto): #testa vuoto e nessun errore',
           !err46_2 && t.cambiDi(g).length === 0 && el.testa.innerHTML === '', err46_2 || 'cambi=' + t.cambiDi(g).length);
  outPan46.forEach(([p, v]) => { p.out = v; });

  // Un solo cambio -> niente linguette (role="tab"), una carta con h2, 2 button[data-id], in campo/in panchina
  const u46 = t.undici(g), tuttiPan46 = t.panchina(g);
  const salvoP46 = tuttiPan46.find(q => q.ruolo === 'P');
  const nascosti46 = tuttiPan46.filter(q => q !== salvoP46).map(q => [q, q.out]);
  nascosti46.forEach(([q]) => { q.out = '31/12/2030'; });
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: { [u46.P[0].id]: 'in dubbio' } };
  t.renderGiornata();
  verifica('un cambio solo: h2 e una carta, niente linguette role="tab" né role="tabpanel", due button[data-id]',
           t.cambiDi(g).length === 1 && el.testa.innerHTML.includes('<h2>Testa a testa</h2>')
           && (el.testa.innerHTML.match(/class="carta\b/g) || []).length === 1
           && !/role="tab"/.test(el.testa.innerHTML) && !/role="tabpanel"/.test(el.testa.innerHTML)
           && (el.testa.innerHTML.match(/<button[^>]*data-id="/g) || []).length === 2
           && el.testa.innerHTML.includes('in campo') && el.testa.innerHTML.includes('in panchina'));
  nascosti46.forEach(([q, v]) => { q.out = v; });

  // Due o più cambi + dati ricchi: linguette role="tab", tocco su tab e su button[data-id], ordine vero (Caso 13)
  ({ t, el } = await avvia({ adesso: giovedi, dati: { 'modello.json': gi46, 'titolari.json': null } }));
  senzaRis46(); g = t.prossima();
  const uR = t.undici(g);
  const dub46 = {};
  const r1 = ['D', 'C', 'A'].find(r => uR[r].length >= 1 && t.panchina(g).some(q => q.ruolo === r));
  const r2 = ['D', 'C', 'A'].find(r => r !== r1 && uR[r].length >= 1 && t.panchina(g).some(q => q.ruolo === r));
  const pA = uR[r1][0], pB = uR[r2][0];
  dub46[pA.id] = 'in dubbio'; dub46[pB.id] = 'in forte dubbio';
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: dub46 };
  t.renderGiornata();
  const c46 = t.cambiDi(g);
  const h46 = el.testa.innerHTML;
  verifica('più cambi: linguette role="tab" coi cognomi di cambiDi, id/aria-controls e tabpanel con id/aria-labelledby',
           c46.length >= 2 && (h46.match(/role="tab"/g) || []).length === c46.length
           && c46.every(x => h46.includes(cognomeDi(x.p)) && h46.includes('id="tat-tab-' + x.p.id + '"'))
           && (h46.match(/aria-controls="tat-panel"/g) || []).length === c46.length
           && /<div[^>]*role="tabpanel"[^>]*id="tat-panel"[^>]*aria-labelledby="tat-tab-/.test(h46)
           && h46.includes('aria-labelledby="tat-tab-' + t.testaId + '"')
           && (h46.match(/aria-selected="true"/g) || []).length === 1
           && !/role="tab"[^>]*data-id=/.test(h46));
  // 4+ cambi a rischio: niente taglio a 3, linguette quante i titolari a rischio con riserva
  const dub4Plus = {};
  ['P', 'D', 'C', 'A'].forEach(r => {
    if (t.panchina(g).some(q => q.ruolo === r)) uR[r].forEach(p => { if (Object.keys(dub4Plus).length < 4) dub4Plus[p.id] = 'in dubbio'; });
  });
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: dub4Plus };
  t.renderGiornata();
  const c4Plus = t.cambiDi(g);
  verifica('4+ titolari a rischio: cambiDi non taglia a 3 e le linguette tornano col numero di rischi',
           c4Plus.length >= 4 && (el.testa.innerHTML.match(/role="tab"/g) || []).length === c4Plus.length,
           'cambi=' + c4Plus.length);
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: dub46 };
  t.renderGiornata();

  // Tocco sui bottoni maglia apre la scheda del giocatore giusto
  const primo46 = c46[0];
  if (el.testa.onclick) {
    el.testa.onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(primo46.q.id) } } : null } });
  }
  verifica('tocco sulla maglia della riserva apre la scheda',
           el['foglio-corpo'].innerHTML.includes(primo46.q.nome));
  if (el.testa.onclick) {
    el.testa.onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(primo46.p.id) } } : null } });
  }
  verifica('tocco sulla maglia del titolare apre la scheda',
           el['foglio-corpo'].innerHTML.includes(primo46.p.nome));

  // Caso 4: apro la seconda linguetta, poi aggiorno (e sposto la posizione) -> resta per id; se sparisce torna alla prima
  const secondo46 = c46[1];
  if (el.testa.onclick) {
    el.testa.onclick({ target: { closest: sel => sel === '[data-tab-id]' ? { dataset: { tabId: String(secondo46.p.id) } } : null } });
  }
  verifica('tocco sulla seconda linguetta seleziona il secondo cambio per id',
           t.testaId === secondo46.p.id && el.testa.innerHTML.includes(cognomeDi(secondo46.q)));
  t.renderGiornata();
  verifica('aggiornamento del minuto con seconda linguetta aperta: resta su di lei',
           t.testaId === secondo46.p.id && el.testa.innerHTML.includes(cognomeDi(secondo46.q)));
  // Sposto il primo fuori rischio: il secondo diventa prima linguetta, ma resta selezionato lo stesso giocatore
  delete t.D.prob.dubbi[primo46.p.id];
  t.renderGiornata();
  verifica('cambio di posizione nelle linguette: la scelta resta per id del giocatore',
           t.testaId === secondo46.p.id && el.testa.innerHTML.includes(cognomeDi(secondo46.p)));
  // Rimuovo anche il secondo dai cambi a rischio (e metto un altro ruolo): se non c'è più torna al primo
  const r3 = ['P', 'D', 'C', 'A'].find(r => r !== primo46.p.ruolo && r !== secondo46.p.ruolo && uR[r].length && t.panchina(g).some(q => q.ruolo === r));
  const pC = uR[r3][0];
  t.D.prob.dubbi = { [pC.id]: 'in dubbio' };
  t.renderGiornata();
  verifica('se il cambio scelto non esiste più torna al primo',
           t.cambiDi(g).length === 1 && t.testaId === t.cambiDi(g)[0].p.id);

  // Caso 13 + boxConfronto: ordine vero (titolo+testo prima delle righe; decisiva prima fra le righe e una sola volta)
  // + righe: ultime (4 barrette, verdi >=6.5, – se null, altezza 3..14 anche con 18 e 2), contro (maglia + club), titolare a rischio in giallo
  const pCon = primo46.p.ruolo === 'P' ? secondo46.p : primo46.p;
  const qCon = primo46.p.ruolo === 'P' ? secondo46.q : primo46.q;
  const saArr = [1, 2, 3, 4];
  const fBackup = t.D.f, votiBackup = t.D.voti;
  t.D.f = Object.assign({}, t.D.f);
  t.D.voti = {};
  saArr.forEach(s => {
    t.D.f[String(s)] = [[pCon.club, 'Roma'], [qCon.club, 'Inter']];
    t.D.voti[String(s)] = {};
  });
  t.D.voti['1'][String(pCon.id)] = [6, 18];
  t.D.voti['2'][String(pCon.id)] = [5, 2];
  t.D.voti['3'][String(pCon.id)] = [6.5, 6.5];
  t.D.orari = t.D.orari || {};
  saArr.forEach(s => { if (!t.D.orari[String(s)]) t.D.orari[String(s)] = { ufficiale: true, inizio: '2026-08-20T18:00:00Z', fine: '2026-08-22T20:00:00Z', partite: [[pCon.club, 'Roma', '2026-08-20T18:00:00Z'], [qCon.club, 'Inter', '2026-08-20T18:00:00Z']] }; });
  t.D.prob.dubbi = { [pCon.id]: 'in dubbio' };
  const confObj = t.confronto(pCon, qCon, g);
  const boxHtml = t.boxConfronto ? t.boxConfronto(pCon, qCon, g) : '';
  const idxTit = boxHtml.indexOf(confObj.titolo), idxTxt = boxHtml.indexOf(confObj.testo);
  const idxRighe = boxHtml.indexOf('tat-righe');
  const decMatches = boxHtml.match(/tat-dec\b/g) || [];
  const labelMap = { titolare: 'titolare', anni: 'negli anni', stagione: "quest'anno", ultime: 'ultime 4', contro: 'contro', voto: 'voto atteso' };
  const decLabel = confObj.decisiva ? labelMap[confObj.decisiva] : null;
  const primaRigaHtml = (boxHtml.match(/class="tat-riga[^"]*"[\s\S]*?(?=class="tat-riga|$)/) || [''])[0];
  verifica('ordine vero: titolo e testo prima delle righe; decisiva prima fra le righe e una sola volta',
           idxTit >= 0 && idxTxt > idxTit && idxRighe > idxTxt
           && (confObj.decisiva ? decMatches.length === 1 && primaRigaHtml.includes('tat-dec') && primaRigaHtml.includes(decLabel)
                                : decMatches.length === 0),
           'decisiva=' + confObj.decisiva);
  verifica('boxConfronto rispetta le etichette di confronto e non inventa righe',
           confObj.righe.every(r => boxHtml.includes(labelMap[r.k]))
           && (confObj.righe.some(r => r.k === 'voto') === boxHtml.includes('voto atteso')));
  verifica('titolare a rischio: nella riga titolare c\'è il motivo in giallo (.tat-rischio) al posto della percentuale',
           /tat-rischio[^>]*>[^<]*in dubbio/.test(boxHtml) && !/tat-rischio[^>]*>\d+%/.test(boxHtml));
  t.D.prob.dubbi = { [pCon.id]: 'in dubbio', [qCon.id]: 'affaticato' };
  const boxHtmlEntrambi = t.boxConfronto ? t.boxConfronto(pCon, qCon, g) : '';
  verifica('riserva a rischio: anche la cella titolare della riserva mostra lo stato in giallo (.tat-rischio)',
           (boxHtmlEntrambi.match(/tat-rischio[^>]*>[^<]*in dubbio/g) || []).length === 2);
  t.D.prob.dubbi = { [pCon.id]: 'in dubbio' };
  verifica('ultime 4: 4 barrette proporzionali, verdi da 6,5 in su, – se null, altezza tra 3 e 20px con 18 e 2',
           boxHtml.includes('height:20px') && boxHtml.includes('height:3px')
           && boxHtml.includes('height:14px')
           && /tat-bar ok[^>]*><b>18<\/b>/.test(boxHtml)
           && /tat-bar ok[^>]*><b>6,5<\/b>/.test(boxHtml)
           && /tat-bar sv[^>]*><b>–<\/b>/.test(boxHtml)
           && !/tat-bar ok[^>]*><b>2<\/b>/.test(boxHtml));
  t.D.voti['1'][String(pCon.id)] = [6, 4.5];
  t.D.voti['2'][String(pCon.id)] = [6, 6];
  t.D.voti['4'][String(pCon.id)] = [6, 7.5];
  const boxHtmlProp = t.boxConfronto ? t.boxConfronto(pCon, qCon, g) : '';
  verifica('ultime 4: altezze proporzionali (4,5->6, 6->12, 6,5->14, 7,5->18)',
           boxHtmlProp.includes('height:6px') && boxHtmlProp.includes('height:12px')
           && boxHtmlProp.includes('height:14px') && boxHtmlProp.includes('height:18px'));
  const fp46 = t.forza(pCon, g), fq46 = t.forza(qCon, g);
  verifica('contro: magliettina e nome del club',
           (!fp46 || (boxHtml.includes(fp46.avv) && /tat-club[^>]*><svg class="maglia"/.test(boxHtml)))
           && (!fq46 || boxHtml.includes(fq46.avv)));

  // Caso senza decisiva («Si equivalgono»): nessuna riga ha tat-dec
  const sameA = t.players.find(x => x.ruolo === 'C' && x.club !== pCon.club), sameB = t.players.find(x => x.ruolo === 'C' && x !== sameA && x.club === sameA.club);
  if (sameA && sameB) {
    const qiC = t.D.mod.qi_ruolo.C;
    t.D.mod.giocatori[String(sameA.id)] = [20, 6.5, 6, 1, 1, 20, qiC];
    t.D.mod.giocatori[String(sameB.id)] = [20, 6.5, 6, 1, 1, 20, qiC];
    sameA.pgv = sameB.pgv = 5; sameA.fm = sameB.fm = 6.5;
    const eqHtml = t.boxConfronto ? t.boxConfronto(sameA, sameB, g) : '';
    verifica('senza decisiva («Si equivalgono»): nessuna riga evidenziata (.tat-dec)',
             eqHtml.includes('Si equivalgono') && !/tat-dec\b/.test(eqHtml));
  }
  t.D.f = fBackup; t.D.voti = votiBackup;

  // Caso 7: giornata finita -> Testa a testa non c'è
  const mFin46 = [];
  new Set(t.mia.map(p => p.club)).forEach(c => {
    const av = t.avversarioClub(c, g[1]);
    if (av) mFin46.push(av.casa ? [c, av.avv, '2026-09-20T18:00:00Z', 2, 1] : [av.avv, c, '2026-09-20T18:00:00Z', 0, 3]);
  });
  t.D.orari[String(g[1])] = { ufficiale: true, inizio: '2026-09-18T18:45:00Z', fine: '2026-09-20T18:45:00Z', partite: mFin46 };
  t.renderGiornata();
  verifica('giornata finita: sezione Testa a testa assente', el.testa.innerHTML === '');

  // Caso 8: seconda lega (?lega=qi) -> colori suoi, nessun colore fisso BF nel nuovo CSS
  ({ t, el } = await avvia({ adesso: giovedi, search: '?lega=qi', dati: fermo46 }));
  senzaRis46();
  { const gQi = t.prossima(), uQi = t.undici(gQi), rQi = ['D', 'C', 'A'].find(r => uQi[r].length && t.panchina(gQi).some(q => q.ruolo === r));
    t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: gQi[1], squadre: [], titolari: {}, panchina: {}, dubbi: { [uQi[rQi][0].id]: 'in dubbio' } }; }
  t.renderGiornata();
  const tatCss = (html.match(/\/\* ---- testa a testa ---- \*\/[\s\S]*?(?=\/\* ----)/) || [''])[0];
  verifica('altra lega (?lega=qi): Testa a testa funziona coi suoi colori, niente colori fissi BF nel CSS',
           t.LEGA && t.LEGA.id === 'qi' && el.testa.innerHTML.includes('Testa a testa')
           && el.testa.innerHTML.includes('--ca:') && el.testa.innerHTML.includes('--cb:')
           && tatCss.length > 0 && !/#EF2B2D|#009E49|#FCD116|--bf-/.test(tatCss),
           (t.LEGA && t.LEGA.id) + ' len=' + el.testa.innerHTML.length);

  // Caso 9 & 12: nomi lunghi («Floriani Mussolini», «Ekkelenkamp»), club lungo («Fiorentina») e 3-4 linguette a 320px
  t.mia[0].nome = 'Floriani Mussolini R.'; t.mia[0].club = 'Fiorentina';
  const pEkk = t.mia.find(p => p.ruolo === t.mia[0].ruolo && p !== t.mia[0]) || t.mia[1];
  pEkk.nome = 'Ekkelenkamp';
  const lHtml = t.boxConfronto ? t.boxConfronto(t.mia[0], pEkk, t.prossima()) : '';
  verifica('nomi lunghi («Floriani Mussolini», «Ekkelenkamp») e club «Fiorentina» interi senza troncamento',
           !t.mia[0].nome.includes('…') && lHtml.includes('tat-righe')
           && /min-width:\s*0/.test(tatCss) && /overflow-wrap:\s*break-word/.test(tatCss)
           && !/text-overflow:\s*ellipsis/.test(tatCss) && !/line-clamp/.test(tatCss));
  verifica('tre o quattro cambi a 320px: le linguette scorrono di lato senza tagliare i nomi',
           /\.tat-tabs\{[^}]*overflow-x:\s*auto/.test(tatCss) && /\.tat-tab\{[^}]*flex:\s*0 0 auto/.test(tatCss)
           && /\.tat-tab\{[^}]*white-space:\s*nowrap/.test(tatCss));

  // Caso 10 & 11: swipe escluso su .tat-tabs; sopra #testa non si muove; linguette sopra contenuto variabile e altezza stabile
  const mainH46 = (html.match(/<section id="s-giornata"[\s\S]*?<\/section>/) || [''])[0];
  verifica('striscia scorrimento laterale esclude .tat-tabs',
           /closest\([^)]*\.tat-tabs/.test(html));
  verifica('contenuto variabile sotto le linguette e sotto #campo: linguette prima di boxConfronto, #testa dopo #campo',
           mainH46.indexOf('id="campo"') < mainH46.indexOf('id="testa"')
           && /\.tat-tabs[\s\S]*tat-duello[\s\S]*boxConfronto/.test(html)
           && /scrollLeft/.test(html));

  // Stile: liquid glass, una sola sfocatura per carta, font giusti, #FFC145 rischio, --verde, >=11px, >=44px, niente filter/infinite
  verifica('stile: liquid glass senza vetro-dentro-vetro né placche nere, 78px/56px, font, colori, >=44px, no filter/infinite',
           tatCss.includes('--ca') && tatCss.includes('--cb') && tatCss.includes('--vetro-liquido')
           && !/backdrop-filter/.test(tatCss) && !/#0c0e0d/i.test(tatCss)
           && tatCss.includes('78px') && tatCss.includes('56px')
           && tatCss.includes('Big Shoulders Display') && tatCss.includes('Space Grotesk')
           && tatCss.includes('#FFC145') && tatCss.includes('var(--verde)')
           && /min-height:\s*44px/.test(tatCss)
           && !/(?:^|[;\s{])filter\s*:/.test(tatCss) && !/infinite/.test(tatCss));
  }

  console.log('\n47. Ritocchi Testa a testa e vista Panchina (pezzo 4b-1)');
  {
  const senzaRis47 = () => Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  const sporco47 = s => /undefined|NaN|null/.test(String(s));
  const fermo47 = { 'modello.json': null, 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null, 'titolari-storico.json': null, 'voti.json': null };
  const tatCss47 = (html.match(/\/\* ---- testa a testa ---- \*\/[\s\S]*?(?=\/\* ----)/) || [''])[0];
  const panCss47 = (html.match(/\/\* ---- barra delle viste ---- \*\/[\s\S]*?(?=\/\* ----)/) || [''])[0];
  const allCss47 = tatCss47 + '\n' + panCss47;

  // 0a, 0c, 0d: Testa a testa ritocchi CSS
  verifica('0a. Testa a testa: overflow-anchor:none su #testa e .tat-carta',
           /#testa\{[^}]*overflow-anchor:\s*none/.test(tatCss47) && /\.tat-carta\{[^}]*overflow-anchor:\s*none/.test(tatCss47));
  verifica('0c. .tat-tabs senza riquadro/fondo, filo sotto, pillola tonda per selezionato, compatta a 320px',
           !/\.tat-tabs\{[^}]*background:/.test(tatCss47)
           && /\.tat-tabs\{[^}]*border-bottom:/.test(tatCss47)
           && !/\.tat-tabs\{[^}]*border:/.test(tatCss47)
           && /\.tat-tab\{[^}]*border-radius:\s*99px/.test(tatCss47));
  verifica('0d. tinta club decisa in alto (74% e 46%) e sfuma a zero verso le righe',
           tatCss47.includes('74%') && tatCss47.includes('46%') && /radial-gradient/.test(tatCss47));

  // 0b: focus conservato sulla linguetta al tocco e al ridisegno del minuto
  ({ t, el, doc } = await avvia({ adesso: giovedi, dati: fermo47 }));
  senzaRis47(); g = t.prossima();
  const u47 = t.undici(g), pan47 = t.panchina(g);
  const rA47 = ['D', 'C', 'A'].find(r => u47[r].length >= 1 && pan47.some(q => q.ruolo === r));
  const rB47 = ['D', 'C', 'A'].find(r => r !== rA47 && u47[r].length >= 1 && pan47.some(q => q.ruolo === r));
  const pA47 = u47[rA47][0], pB47 = u47[rB47][0];
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               dubbi: { [pA47.id]: 'in dubbio', [pB47.id]: 'in dubbio' } };
  t.renderGiornata();
  let focusedTab = null;
  const tabMock = id => ({
    dataset: { tabId: String(id) },
    focus(opts) { focusedTab = { id: String(id), preventScroll: !!(opts && opts.preventScroll) }; }
  });
  el.testa.contains = node => !!(node && node.dataset && node.dataset.tabId);
  el.testa.querySelector = sel => {
    if (sel === '.tat-tab[aria-selected="true"]') return tabMock(t.testaId);
    return null;
  };
  doc.activeElement = tabMock(pA47.id);
  t.scegliTesta(pB47.id);
  verifica('0b. tocco su linguetta conserva il fuoco sulla linguetta scelta (con preventScroll)',
           focusedTab && focusedTab.id === String(pB47.id) && focusedTab.preventScroll === true, JSON.stringify(focusedTab));
  focusedTab = null;
  doc.activeElement = tabMock(pB47.id);
  // forza cambio dati al ridisegno del minuto -> riscrive innerHTML ma conserva focus sulla linguetta
  const fmPrima = pB47.fm, pgvPrima = pB47.pgv;
  pB47.fm = 9.99; pB47.pgv = 5;
  t.renderGiornata();
  pB47.fm = fmPrima; pB47.pgv = pgvPrima;
  verifica('0b. ridisegno del minuto con linguetta a fuoco conserva il fuoco su quella linguetta',
           focusedTab && focusedTab.id === String(pB47.id) && focusedTab.preventScroll === true, JSON.stringify(focusedTab));

  // Caso 1: 0, 1, 2, 3 rischi nello stesso ruolo -> titolo barra e carte chiEntra
  t.D.prob = null;
  t.renderGiornata();
  t.scegliVista('panchina');
  verifica('Caso 1 (0 rischi): nessuna carta chiEntra',
           !/pc-carta/.test(el.panchina.innerHTML));

  const ruolo3 = ['D', 'C', 'A'].find(r => u47[r].length >= 3 && pan47.filter(q => q.ruolo === r).length >= 2);
  const [t1, t2, t3] = u47[ruolo3];
  const [b1, b2] = pan47.filter(q => q.ruolo === ruolo3);

  // 1 rischio: il titolo usa chiEntra, ma le carte «per» in Panchina sono state tolte
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               dubbi: { [t1.id]: 'in dubbio' } };
  t.renderGiornata();
  verifica('Caso 1 (1 rischio): chiEntra segnala b1 per t1, nessuna carta pc-carta in Panchina',
           t.chiEntra(g).some(x => x.q.id === b1.id && x.per.some(p => p.id === t1.id))
           && !/pc-carta/.test(el.panchina.innerHTML)
           && el.panchina.innerHTML.includes(cognomeDi(b1))
           && el.panchina.innerHTML.includes(cognomeDi(t1)));

  // 2 rischi nello stesso ruolo -> chiEntra resta intatta
  t.D.prob.dubbi = { [t1.id]: 'in dubbio', [t2.id]: 'in dubbio' };
  t.renderGiornata();
  verifica('Caso 1 (2 rischi stesso ruolo): chiEntra restituisce 2 voci (b1 e b2 con insieme=true), nessuna carta pc-carta',
           t.chiEntra(g).length === 2
           && t.chiEntra(g).some(x => x.q.id === b2.id && x.insieme)
           && !/pc-carta/.test(el.panchina.innerHTML));

  // 3 rischi nello stesso ruolo -> chiEntra restituisce 2 voci
  t.D.prob.dubbi = { [t1.id]: 'in dubbio', [t2.id]: 'in dubbio', [t3.id]: 'in dubbio' };
  t.renderGiornata();
  verifica('Caso 1 (3 rischi stesso ruolo): chiEntra restituisce 2 voci (b2 per 3 titolari), nessuna carta pc-carta',
           t.chiEntra(g).length === 2
           && t.chiEntra(g).some(x => x.q.id === b2.id && x.per.length === 3)
           && !/pc-carta/.test(el.panchina.innerHTML));

  // Tocco su riserva e su titolare in Panchina apre la scheda
  el.panchina.onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(b1.id) } } : null } });
  verifica('tocco su q in Panchina apre la scheda di q', el['foglio-corpo'].innerHTML.includes(b1.nome));
  el.panchina.onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(t1.id) } } : null } });
  verifica('tocco su titolare in Panchina apre la scheda del titolare', el['foglio-corpo'].innerHTML.includes(t1.nome));

  // Caso 2: tutti i panchinari fuori, panchina vuota -> nessun errore, si vede «In campo» e «Fuori», non «In panchina»
  const panAll47 = t.panchina(g), outBackup47 = panAll47.map(p => [p, p.out, p.motivo]);
  panAll47.forEach(p => { p.out = '31/12/2030'; p.motivo = 'Infortunato'; });
  let err47_2 = null;
  try { t.renderGiornata(); } catch (e) { err47_2 = String(e); }
  verifica('Caso 2: tutti i panchinari fuori, panchina vuota -> nessun errore, si vede «In campo» e «Fuori», non «In panchina»',
           !err47_2 && t.panchina(g).length === 0 && el.panchina.innerHTML.includes('Fuori')
           && el.panchina.innerHTML.includes('In campo') && !el.panchina.innerHTML.includes('In panchina')
           && !el.panchina.innerHTML.includes('pc-carta'),
           err47_2 || 'ok');
  outBackup47.forEach(([p, o, m]) => { p.out = o; p.motivo = m; });

  // Caso 3: 0 indisponibili, 1 indisponibile, 5 indisponibili -> «Fuori» solo se serve, tocco apre apriGiocatore
  const koBackup47 = t.mia.map(p => [p, p.out, p.motivo]);
  t.mia.forEach(p => { p.out = null; p.motivo = null; });
  t.D.prob = null;
  t.renderGiornata();
  verifica('Caso 3 (0 indisponibili): sezione «Fuori» assente', !el.panchina.innerHTML.includes('>Fuori<'));

  const panSample = t.panchina(g).slice(0, 5);
  panSample[0].out = '31/12/2030'; panSample[0].motivo = 'Distorsione';
  t.renderGiornata();
  verifica('Caso 3 (1 indisponibile): sezione «Fuori» presente con 1 riga data-id',
           el.panchina.innerHTML.includes('>Fuori<')
           && (el.panchina.innerHTML.match(/class="gv-riga pc-fuori" data-id="/g) || []).length === 1);
  el.panchina.onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(panSample[0].id) } } : null } });
  verifica('Caso 3 (1 indisponibile): tocco sulla riga apre scheda giocatore con Distorsione e senza Diagnosi ripetuta',
           el.foglio && el.foglio.classList.contains('aperto') && el['foglio-corpo'].innerHTML.includes(panSample[0].nome)
           && el['foglio-corpo'].innerHTML.includes('Fuori: Distorsione')
           && !el['foglio-corpo'].innerHTML.includes('<span>Diagnosi</span>'));
  t.chiudiFogli();

  panSample.forEach((p, idx) => { p.out = '31/12/2030'; p.motivo = 'Motivo ' + (idx + 1); });
  t.renderGiornata();
  verifica('Caso 3 (5 indisponibili): sezione «Fuori» con 5 righe e il tocco sull\'ultima apre la sua scheda',
           (el.panchina.innerHTML.match(/class="gv-riga pc-fuori" data-id="/g) || []).length === 5);
  el.panchina.onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(panSample[4].id) } } : null } });
  verifica('Caso 3 (5 indisponibili): tocco apre scheda del giocatore giusto',
           el.foglio && el.foglio.classList.contains('aperto') && el['foglio-corpo'].innerHTML.includes(panSample[4].nome)
           && el['foglio-corpo'].innerHTML.includes('Fuori: Motivo 5'));

  // Caso 5: aggiornamento del minuto con scheda indisponibile o scheda normale aperta -> restano aperte
  t.renderGiornata();
  verifica('Caso 5a: aggiornamento del minuto con scheda indisponibile aperta -> resta aperta',
           el.foglio && el.foglio.classList.contains('aperto') && el['foglio-corpo'].innerHTML.includes(panSample[4].nome));
  t.chiudiFogli();
  t.apriGiocatore(panSample[0].id);
  t.renderGiornata();
  verifica('Caso 5b: aggiornamento del minuto con scheda aperta -> resta aperta',
           el.foglio && el.foglio.classList.contains('aperto') && el['foglio-corpo'].innerHTML.includes(panSample[0].nome));
  t.chiudiFogli();

  // Caso 4: niente probabili/modello/squadre e motivi/voti assenti -> nessun undefined, NaN, null
  panSample[1].motivo = null;
  t.mia.forEach(p => { p.pgv = 0; });
  t.renderGiornata();
  verifica('Caso 4: senza probabili/modello/squadre/motivo -> nessun undefined, NaN o null in #panchina',
           el.panchina.innerHTML.length > 0 && !sporco47(el.panchina.innerHTML) && !sporco47(el.risposta.innerHTML));
  koBackup47.forEach(([p, o, m]) => { p.out = o; p.motivo = m; });

  // Caso 14: motivo riserva coerente con etichetta; indisponibile solo in «Fuori»
  const resTest = t.panchina(g)[0];
  const indTest = t.panchina(g)[1];
  indTest.out = '31/12/2030'; indTest.motivo = 'Infortunato';
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [resTest.club],
               titolari: {}, panchina: { [resTest.id]: 40 },
               dubbi: { [t.undici(g)[resTest.ruolo][0].id]: 'in dubbio' } };
  t.renderGiornata();
  const indInReparti = el.panchina.innerHTML.split('Fuori')[0];
  verifica('Caso 14: indisponibile solo in «Fuori», mai fra reparti o carte; riserva in panchina ha pillola gialla «in bilico» non «titolare»',
           !indInReparti.includes('data-id="' + indTest.id + '"') && el.panchina.innerHTML.split('Fuori')[1].includes('data-id="' + indTest.id + '"')
           && /gv-st">in bilico</.test(el.panchina.innerHTML));

  // Caso 13: cambio modulo in Panchina -> carte, ordine e Fuori aggiornati senza tornare in cima
  const mPrima = t.modulo;
  const mAltro = mPrima === '4-3-3' ? '3-5-2' : '4-3-3';
  t.scegliModulo(mAltro);
  verifica('Caso 13: cambio modulo in Panchina aggiorna carte, ordine e Fuori e resta in Panchina',
           t.vistaGiornata === 'panchina' && t.modulo === mAltro && el.panchina.innerHTML.split('Fuori')[1].includes('data-id="' + indTest.id + '"')
           && !/window\.scrollTo/.test((html.match(/function scegliModulo[\s\S]*?\n\}/) || [''])[0])
           && !/window\.scrollTo/.test((html.match(/async function aggiorna[\s\S]*?\n\}/) || [''])[0]));

  // Caso 11: giornata finita -> titolo «Giornata finita», nessuna carta chiEntra, righe col risultato
  t.D.orari = t.D.orari || {};
  const mFin47 = [];
  new Set(t.mia.map(p => p.club)).forEach(c => {
    const av = t.avversarioClub(c, g[1]);
    if (av) mFin47.push(av.casa ? [c, av.avv, '2026-09-20T18:00:00Z', 2, 1] : [av.avv, c, '2026-09-20T18:00:00Z', 0, 3]);
  });
  t.D.orari[String(g[1])] = { ufficiale: true, inizio: '2026-09-18T18:45:00Z', fine: '2026-09-20T18:45:00Z', partite: mFin47 };
  t.renderGiornata();
  verifica('Caso 11: giornata finita in Panchina -> nessuna carta chiEntra, righe col risultato',
           t.titoloUndici(g) === 'Giornata finita'
           && !/pc-carta/.test(el.panchina.innerHTML)
           && /finita \d+–\d+/.test(el.panchina.innerHTML)
           && !/class="gv-st"/.test(el.panchina.innerHTML));

  verifica('Caso 12: titolo Testa a testa con clamp e min-height riservata',
           /#testa > h2\{[^}]*min-height:\s*1\.05em/.test(panCss47)
           && /#testa > h2\{[^}]*line-height:\s*1\.05/.test(panCss47));

  // Verifiche extra: CSS orfano rimosso (#kobox, .pb-*, .ko-conta), stile liquid glass, seconda lega, rigaPanchina rimossa
  verifica('pulizia orfani: nessun #kobox, .pb-reparto, .pb-riga, .ko-conta, rigaPanchina in index.html',
           !/id="kobox"/.test(html) && !/\.pb-reparto|\.pb-riga|\.ko-conta/.test(html) && !/function rigaPanchina/.test(html));
  verifica('stile Panchina: fonts, >=44px, no filter/infinite, no colori BF',
           panCss47.includes('#FFC145') && /min-height:\s*44px/.test(panCss47)
           && !/(?:^|[;\s{])filter\s*:/.test(panCss47) && !/infinite/.test(panCss47)
           && !/#EF2B2D|#009E49|#FCD116|--bf-/.test(allCss47));
  ({ t, el } = await avvia({ adesso: giovedi, search: '?lega=qi', dati: fermo47 }));
  senzaRis47(); t.renderGiornata(); t.scegliVista('panchina');
  verifica('altra lega (?lega=qi): Panchina funziona coi colori della lega',
           t.LEGA && t.LEGA.id === 'qi' && el.panchina.innerHTML.includes('gv-carta') && !sporco47(el.panchina.innerHTML));
  }

  console.log('\n47bis. Panchina In campo / In panchina, avversario ▲●▼ e via #cd');
  {
  const senzaRis47b = () => Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  const sporco47b = s => /undefined|NaN|null/.test(String(s));
  const fermo47b = { 'modello.json': null, 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null, 'titolari-storico.json': null, 'voti.json': null };

  // Caso 1: forza() === null -> nessun segno inventato, colonna allineata; squadra che non gioca -> span.gv-vs vuoto
  ({ t, el } = await avvia({ adesso: giovedi, dati: fermo47b }));
  senzaRis47b(); g = t.prossima(); t.renderGiornata(); t.scegliVista('panchina');
  const htmlNoSq = el.panchina.innerHTML;
  verifica('47bis-1a. senza squadre.json: nessun ▲/●/▼ inventato, nessun undefined, .gv-vs presente per allineamento',
           htmlNoSq.includes('In campo') && htmlNoSq.includes('In panchina')
           && htmlNoSq.includes('class="gv-vs"') && !/[▲●▼]/.test(htmlNoSq) && !sporco47b(htmlNoSq));

  const pNoPlay = t.undici(g).D[0], origClubNP = pNoPlay.club;
  pNoPlay.club = 'ClubInesistente';
  const rNoPlay = t.rigaVista(pNoPlay, g, 0, 'tit');
  pNoPlay.club = origClubNP;
  verifica('47bis-1b. squadra che non gioca: class="gv-riga tit", nessun undefined e <span class="gv-vs"></span> vuoto',
           rNoPlay.includes('class="gv-riga tit"') && rNoPlay.includes('<span class="gv-vs"></span>') && !sporco47b(rNoPlay), rNoPlay);

  // Caso 2: reparto senza riserve e panchina tutta vuota
  const u47b = t.undici(g), pan47b = t.panchina(g);
  const panP = pan47b.filter(p => p.ruolo === 'P'), bkP = panP.map(p => [p, p.out]);
  panP.forEach(p => { p.out = '31/12/2030'; });
  t.renderGiornata();
  const portaHtml = (el.panchina.innerHTML.match(/<div class="gv-rep"><div class="gv-rep-t">Porta<\/div>[\s\S]*?<\/div>(?=<div class="gv-rep">|$)/) || [''])[0];
  verifica('47bis-2a. reparto Porta senza riserve: mostra «In campo» e non «In panchina»',
           portaHtml.includes('In campo') && !portaHtml.includes('In panchina'));
  bkP.forEach(([p, o]) => { p.out = o; });

  const bkAll = pan47b.map(p => [p, p.out]);
  pan47b.forEach(p => { p.out = '31/12/2030'; });
  let errVuota = null;
  try { t.renderGiornata(); } catch (e) { errVuota = String(e); }
  verifica('47bis-2b. panchina vuota: nessun errore, «In campo» presente, «In panchina» assente, «Fuori» presente',
           !errVuota && el.panchina.innerHTML.includes('In campo') && !el.panchina.innerHTML.includes('In panchina')
           && el.panchina.innerHTML.includes('Fuori'), errVuota || 'ok');
  bkAll.forEach(([p, o]) => { p.out = o; });

  // Caso 3 & 4: segno ▲/●/▼ per ruolo con aria-label (difesa vs attacco) e dati reali
  const clubs47b = [...new Set(t.players.map(p => p.club))];
  const mkSq = (gf, gs) => {
    const squadre = {};
    clubs47b.forEach(c => squadre[c] = { attuale: { casa: [10, gf * 10, gs * 10, 0], fuori: [10, gf * 10, gs * 10, 0] },
                                         precedente: { casa: [19, 19, 19, 0], fuori: [19, 19, 19, 0] } });
    return { aggiornato: '2026-09-17T09:30:00+00:00', squadre,
             campionato_precedente: { casa: [190, 190, 190, 0], fuori: [190, 190, 190, 0] } };
  };
  ({ t, el } = await avvia({ adesso: giovedi, dati: { ...fermo47b, 'squadre.json': mkSq(0.2, 0.2) } }));
  senzaRis47b(); g = t.prossima(); t.renderGiornata();
  const rP0 = t.rigaVista(t.undici(g).P[0], g, 0, 'tit');
  const rD0 = t.rigaVista(t.undici(g).D[0], g, 0, 'tit');
  const rC0 = t.rigaVista(t.undici(g).C[0], g, 0, 'tit');
  const rA0 = t.rigaVista(t.undici(g).A[0], g, 0, 'tit');
  verifica('47bis-3a. avversario che segna e subisce 0,2 (media 1,0): P/D ▲ facile, C/A ▼ dura, con role="img" aria-label',
           rP0.includes('class="facile" role="img" aria-label="partita facile">▲</i>')
           && rD0.includes('class="facile" role="img" aria-label="partita facile">▲</i>')
           && rC0.includes('class="dura" role="img" aria-label="partita dura">▼</i>')
           && rA0.includes('class="dura" role="img" aria-label="partita dura">▼</i>'));

  ({ t } = await avvia({ adesso: giovedi, dati: { ...fermo47b, 'squadre.json': mkSq(2.0, 2.0) } }));
  senzaRis47b(); g = t.prossima();
  verifica('47bis-3b. avversario che segna e subisce 2,0 (media 1,0): P/D ▼ dura, C/A ▲ facile',
           t.rigaVista(t.undici(g).D[0], g, 0, 'tit').includes('aria-label="partita dura">▼</i>')
           && t.rigaVista(t.undici(g).A[0], g, 0, 'tit').includes('aria-label="partita facile">▲</i>'));

  ({ t } = await avvia({ adesso: giovedi, dati: { ...fermo47b, 'squadre.json': mkSq(1.0, 1.0) } }));
  senzaRis47b(); g = t.prossima();
  verifica('47bis-3c. avversario nella media (1,0): ● partita nella media con aria-label',
           t.rigaVista(t.undici(g).D[0], g, 0, 'tit').includes('role="img" aria-label="partita nella media">●</i>'));

  // Verifica su dati reali (squadre.json caricato da avvia): delta ha il segno giusto per ruolo
  ({ t, el } = await avvia({ adesso: giovedi }));
  g = t.prossima();
  const realAll = [].concat(Object.values(t.undici(g)).flat(), t.panchina(g));
  const realCheck = realAll.map(p => ({ p, f: t.forza(p, g) })).filter(x => x.f);
  const realOk = realCheck.length > 0 && realCheck.every(({ p, f }) =>
    (p.ruolo === 'P' || p.ruolo === 'D') ? f.dietro && Math.abs(f.delta - (f.media - f.val)) < 1e-9
                                         : !f.dietro && Math.abs(f.delta - (f.val - f.media)) < 1e-9);
  const esD = realCheck.find(x => x.p.ruolo === 'D' && Math.abs(x.f.delta) >= 0.2) || realCheck.find(x => x.p.ruolo === 'D');
  const esA = realCheck.find(x => x.p.ruolo === 'A' && Math.abs(x.f.delta) >= 0.2) || realCheck.find(x => x.p.ruolo === 'A');
  verifica('47bis-3d. dati reali: forza().delta coerente col ruolo (es. D e A)',
           realOk, [esD && (esD.p.ruolo+' vs '+esD.f.avv+' val='+esD.f.val.toFixed(2)+' med='+esD.f.media.toFixed(2)+' delta='+esD.f.delta.toFixed(2)),
                    esA && (esA.p.ruolo+' vs '+esA.f.avv+' val='+esA.f.val.toFixed(2)+' med='+esA.f.media.toFixed(2)+' delta='+esA.f.delta.toFixed(2))].filter(Boolean).join(' | '));

  // Caso 5: pillole di stato «in dubbio» (in campo) e «al rientro» (in panchina) restano visibili nella riga
  senzaRis47b();
  const tDub = t.undici(g).D[0], rDub = t.panchina(g).find(p => p.ruolo === 'D');
  const votiBk = t.D.voti;
  const sa4 = Object.keys(t.D.f || t.D.orari || {}).map(Number).sort((a, b) => a - b).filter(sa => t.avversarioClub(rDub.club, sa)).slice(0, 4);
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               dubbi: { [tDub.id]: 'in dubbio' } };
  t.D.voti = Object.fromEntries(sa4.map((sa, i) => [String(sa), Object.fromEntries(
    t.mia.filter(p => p !== rDub || i === 3).map(p => [String(p.id), [6.5, 6.5]]))]));
  t.renderGiornata();
  verifica('47bis-5. etichette di stato «in dubbio» (in campo) e «al rientro» (in panchina) restano nella riga',
           /<button[^>]*class="gv-riga tit"[^>]*>[\s\S]*?<span class="gv-st">in dubbio<\/span>/.test(el.panchina.innerHTML)
           && /<button[^>]*class="gv-riga res"[^>]*>[\s\S]*?<span class="gv-st">al rientro<\/span>/.test(el.panchina.innerHTML)
           && !/\.gv-riga\.(tit|res)\s+\.gv-st\s*\{[^}]*display:\s*none/.test(html),
           [tDub.id, rDub.id, sa4.join(',')].join(' | '));
  // Ordine per reparto, 1°/2° invariati (sui dati effettivamente disegnati)
  const bancoOrd = t.panchina(g).filter(p => p.ruolo === 'D');
  const dSec = (el.panchina.innerHTML.split('<div class="gv-rep-t">Difesa</div>')[1] || '').split('<div class="gv-rep">')[0];
  const dRes = (dSec.split('In panchina')[1] || '');
  const dIds = [...dRes.matchAll(/data-id="(\d+)"/g)].map(m => Number(m[1]));
  verifica('47bis-ord. In panchina conserva ordine per reparto e numerazione 1°/2°',
           dIds.length === bancoOrd.length && dIds.every((id, i) => id === bancoOrd[i].id)
           && dRes.includes('<span class="gv-ord">1°</span>') && (bancoOrd.length < 2 || dRes.includes('<span class="gv-ord">2°</span>')),
           dIds.join(',') + ' vs ' + bancoOrd.map(p => p.id).join(','));
  t.D.voti = votiBk;
  el.panchina.onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(tDub.id) } } : null } });
  verifica('47bis-tap. tocco su riga In campo apre scheda del giocatore', el['foglio-corpo'].innerHTML.includes(tDub.nome));
  t.chiudiFogli();

  // Caso 6: nessun rimando orfano a #cd, anello, cartaEntra, .pc-*; #ics dopo #quando; niente .replace('class="gv-riga'
  const senzaCd = !/id="(?:cd|cdk|cdstato|cdvis|cdq|cdt|barra-tempo|barra-tempo-i)"/.test(html)
    && !/getElementById\(['"](?:cd|cdk|cdstato|cdvis|cdq|cdt|barra-tempo|barra-tempo-i)['"]\)/.test(html)
    && !/function anello\(|function cartaEntra\(|\.pc-carte|\.pc-carta|\.countdown|\.barra-tempo|\.anelli\b|\.solo-lettura|@keyframes g-riempi|\.gv-av\b/.test(html)
    && !/\.replace\('class="gv-riga/.test(html)
    && /function chiEntra\(/.test(html);
  const icsPosOk = /<div id="quando"><\/div>\s*<a class="ics" id="ics" href="#">Aggiungi le scadenze al calendario<\/a>/.test(html)
    && /a\.ics\{[^}]*display:inline-flex/.test(html);
  verifica('47bis-6. pulizia #cd/anello/cartaEntra/.pc-* e #ics subito dopo #quando (chiEntra intatta, no .replace)',
           senzaCd && icsPosOk);

  // Caso 7: orari non disponibili -> #ics invariato
  ({ t, el } = await avvia({ adesso: '2026-09-13T12:00:00+02:00', senzaOrari: true }));
  verifica('47bis-7. orari.json assente: #ics mantiene link webcal',
           el.ics.href === 'webcal://manzochinaglia.github.io/JARVIS/dati/jarvis.ics');

  verifica('47bis-9. il ● «nella media»: classe sua, più chiaro e grande come ▲▼, colonne ferme',
           html.includes('<i class="pari" role="img" aria-label="partita nella media">●</i>')
           && /\.gv-vs i\.pari\{font-size:1[3-5]px; color:var\(--dim\);\}/.test(html));

  // Caso 8: CSS 320px per .gv-riga.tit/.res e .gv-vs
  const gvCss47b = (html.match(/\/\* ---- barra delle viste ---- \*\/[\s\S]*?(?=\/\* ----)/) || [''])[0];
  verifica('47bis-8. CSS Panchina: .gv-sez, .gv-riga.tit/.res con minmax(0,1fr), .gv-vs 4 colonne, min-height 44px',
           /\.gv-sez\{/.test(gvCss47b)
           && /\.gv-riga\.tit\{[^}]*minmax\(0,1fr\)/.test(gvCss47b)
           && /\.gv-riga\.res\{[^}]*minmax\(0,1fr\)/.test(gvCss47b)
           && /\.gv-vs\{[^}]*grid-template-columns:20px 30px 34px 11px/.test(gvCss47b)
           && /\.gv-riga\{[^}]*min-height:44px/.test(gvCss47b)
           && !/#EF2B2D|#009E49|#FCD116|--bf-/.test(gvCss47b));
  }

  console.log('\n48. Scheda del giocatore e avviso «X salta, entra Y» (pezzo 4b-2)');
  {
  verifica('0c. apriNonDisponibili rimossa da index.html',
           !/apriNonDisponibili/.test(html));
  verifica('0d. statoPush e suo commento dicono browser e non Safari; altri commenti Safari intatti',
           html.includes("Si attivano dall\\'icona di Jarvis sulla Home, non dal browser.")
           && html.includes("un link apre sempre il browser:")
           && html.includes("API di Safari (dal 2024)")
           && html.includes("requestIdleCallback c'è in Safari"));

  // --- Fetta 2: Scheda del giocatore (apriGiocatore) ---
  const senzaRis48 = () => Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  const sporco48 = s => /undefined|NaN|null/.test(String(s));
  const fermo48 = { 'modello.json': null, 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null, 'titolari-storico.json': null, 'voti.json': null };
  ({ t, el } = await avvia({ adesso: giovedi, dati: fermo48 }));
  senzaRis48(); g = t.prossima();

  // Caso 4: niente probabili/modello/squadre -> scheda senza undefined/NaN/null
  const u48 = t.undici(g), pan48 = t.panchina(g);
  const tit48 = u48.D[0], ris48 = pan48.find(q => q.ruolo === 'D');
  t.apriGiocatore(tit48.id);
  const sch48 = el['foglio-corpo'].innerHTML;
  verifica('Scheda Caso 4: senza probabili/modello/squadre nessun undefined, NaN o null',
           sch48.length > 0 && !sporco48(sch48));

  // Frase grande: in campo senza rischio -> «Gioca» + motivoCampo sotto; struttura e ordine con <details class="calcolo"> chiuso
  const moTit = t.motivoCampo(tit48, g).t;
  verifica('Scheda: titolare senza rischio mostra «Gioca» con motivoCampo sotto, poi stagione (tessere) e <details class="calcolo"> chiuso',
           sch48.includes('>Gioca<')
           && sch48.includes('<div class="gio-motivo">' + moTit.charAt(0).toUpperCase() + moTit.slice(1) + '</div>')
           && /<details class="calcolo"><summary>Come l'ha calcolato<\/summary>/.test(sch48)
           && !/<details class="calcolo"[^>]*open/.test(sch48)
           && sch48.indexOf('>Gioca<') < sch48.indexOf('class="gio-motivo"')
           && sch48.indexOf('class="gio-motivo"') < sch48.indexOf('class="tessere"')
           && sch48.indexOf('class="tessere"') < sch48.indexOf('class="calcolo"')
           && sch48.indexOf('class="calcolo"') < sch48.indexOf('Punteggio per il consiglio')
           && sch48.indexOf('class="calcolo"') < sch48.indexOf('Statistiche di fantacalcio.it'));
  // Motivo vuoto -> nessuna riga .gio-motivo
  const fBk48 = t.D.f[String(g[1])], stBk48 = [tit48.gol, tit48.ass, tit48.rigC];
  t.D.f[String(g[1])] = []; tit48.gol = 0; tit48.ass = 0; tit48.rigC = 0;
  t.apriGiocatore(tit48.id);
  verifica('Scheda: se motivoCampo è vuoto nessuna riga .gio-motivo',
           el['foglio-corpo'].innerHTML.includes('>Gioca<') && !el['foglio-corpo'].innerHTML.includes('gio-motivo'));
  t.D.f[String(g[1])] = fBk48; [tit48.gol, tit48.ass, tit48.rigC] = stBk48;

  // In campo a rischio: in dubbio / in bilico / al rientro -> «..., ma rischialo» e NON «Primo a entrare» (Caso 12)
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [],
               titolari: {}, panchina: {}, dubbi: { [tit48.id]: 'affaticamento' } };
  t.apriGiocatore(tit48.id);
  const schDub = el['foglio-corpo'].innerHTML;
  verifica('Scheda: titolare in dubbio mostra «In dubbio, ma rischialo», avviso fuori dal details, boxConfronto, aria-current sul titolare, mai Primo a entrare e niente .gio-motivo',
           schDub.includes('In dubbio, ma rischialo') && !schDub.includes('Primo a entrare')
           && !schDub.includes('gio-motivo')
           && schDub.includes('<i></i>Affaticamento</p>') && !schDub.includes('In dubbio: ')
           && schDub.includes('<h3 class="gio-sez">La sua stagione</h3>')
           && schDub.includes('class="gio-testa" style="--ca:')
           && new RegExp('data-id="' + tit48.id + '" aria-current="true"').test(schDub)
           && !new RegExp('data-id="' + ris48.id + '" aria-current="true"').test(schDub)
           && schDub.indexOf('<i></i>Affaticamento</p>') < schDub.indexOf('class="tessere"')
           && schDub.indexOf('tat-righe') > 0 && schDub.indexOf('tat-righe') < schDub.indexOf('class="tessere"'));

  // Anche in panchina come primo a entrare -> «Primo a entrare» + «Per X» + stesso boxConfronto del suo confronto
  t.apriGiocatore(ris48.id);
  const schEntra = el['foglio-corpo'].innerHTML;
  verifica('Scheda: riserva in chiEntra mostra «Primo a entrare», «Per <nome>», confronto e aria-current sulla riserva',
           schEntra.includes('Primo a entrare') && schEntra.includes('tat-righe')
           && new RegExp('data-id="' + ris48.id + '" aria-current="true"').test(schEntra)
           && !new RegExp('data-id="' + tit48.id + '" aria-current="true"').test(schEntra)
           && schEntra.includes('<div class="gio-motivo">Per ' + cognomeDi(tit48) + '</div>')
           && schEntra.includes(t.confronto(tit48, ris48, g).titolo));

  // Due titolari a rischio nello stesso ruolo -> Primo e Secondo a entrare con «Per Wesley e Bastoni»
  const panD48 = pan48.filter(q => q.ruolo === 'D');
  if (u48.D.length >= 2 && panD48.length >= 2) {
    t.D.prob.dubbi = { [u48.D[0].id]: 'affaticamento', [u48.D[1].id]: 'contusione' };
    const ceD = t.chiEntra(g).filter(x => x.q.ruolo === 'D');
    const attPer = 'Per ' + cognomeDi(ceD[0].per[0]) + ' e ' + cognomeDi(ceD[0].per[1]);
    t.apriGiocatore(panD48[0].id);
    const hP1 = el['foglio-corpo'].innerHTML;
    t.apriGiocatore(panD48[1].id);
    const hP2 = el['foglio-corpo'].innerHTML;
    verifica('Scheda: chiEntra con 2 a rischio -> Primo/Secondo a entrare e «Per A e B» con tutti i nomi',
             hP1.includes('>Primo a entrare<') && hP1.includes('<div class="gio-motivo">' + attPer + '</div>')
             && hP2.includes('>Secondo a entrare<') && hP2.includes('<div class="gio-motivo">' + attPer + '</div>'),
             attPer);
    t.D.prob.dubbi = { [tit48.id]: 'affaticamento' };
  }

  // Riserva NON in chiEntra -> «In panchina» + motivoCampo
  const altroRuolo = ['C', 'A'].find(r => pan48.some(q => q.ruolo === r));
  const risAltro = pan48.find(q => q.ruolo === altroRuolo);
  const moRis = t.motivoCampo(risAltro, g).t;
  t.apriGiocatore(risAltro.id);
  verifica('Scheda: riserva non in chiEntra mostra «In panchina» e motivoCampo sotto',
           el['foglio-corpo'].innerHTML.includes('In panchina') && !el['foglio-corpo'].innerHTML.includes('Primo a entrare')
           && el['foglio-corpo'].innerHTML.includes('<div class="gio-motivo">' + moRis.charAt(0).toUpperCase() + moRis.slice(1) + '</div>'));

  // Punto 10: riserva «In panchina» in dubbio o panchinara nelle probabili -> niente .gio-motivo duplicato; «Per ...» resta sempre
  t.D.prob.dubbi = { [tit48.id]: 'affaticamento', [risAltro.id]: 'lesione' };
  t.apriGiocatore(risAltro.id);
  verifica('Scheda: riserva «In panchina» in dubbio non duplica «In dubbio» in .gio-motivo',
           el['foglio-corpo'].innerHTML.includes('>In panchina<')
           && el['foglio-corpo'].innerHTML.includes('In dubbio: lesione')
           && !el['foglio-corpo'].innerHTML.includes('gio-motivo'));
  const fmRisBk = risAltro.fm, pgvRisBk = risAltro.pgv;
  risAltro.fm = 1; risAltro.pgv = 10;
  t.D.prob.dubbi = { [tit48.id]: 'affaticamento' };
  t.D.prob.squadre = [risAltro.club];
  t.D.prob.titolari = Object.fromEntries(t.mia.filter(x => x.club === risAltro.club && x !== risAltro).map(x => [x.id, 90]));
  t.D.prob.panchina = { [risAltro.id]: 40 };
  t.apriGiocatore(risAltro.id);
  verifica('Scheda: riserva «In panchina» panchinara nelle probabili non duplica «In bilico» in .gio-motivo',
           el['foglio-corpo'].innerHTML.includes('>In panchina<')
           && el['foglio-corpo'].innerHTML.includes('In panchina nelle probabili')
           && !el['foglio-corpo'].innerHTML.includes('gio-motivo'));
  risAltro.fm = fmRisBk; risAltro.pgv = pgvRisBk;
  t.D.prob.squadre = []; t.D.prob.titolari = {}; t.D.prob.panchina = {};
  if (u48.D.length >= 2 && panD48.length >= 2) {
    t.D.prob.dubbi = { [u48.D[0].id]: 'affaticamento', [u48.D[1].id]: 'contusione', [panD48[0].id]: 'botta' };
    const ceD2 = t.chiEntra(g).filter(x => x.q.ruolo === 'D');
    const attPer2 = 'Per ' + cognomeDi(ceD2[0].per[0]) + ' e ' + cognomeDi(ceD2[0].per[1]);
    t.apriGiocatore(panD48[0].id);
    verifica('Scheda: chiEntra con «Per A e B» lo conserva anche con avviso sotto',
             el['foglio-corpo'].innerHTML.includes('<div class="gio-motivo">' + attPer2 + '</div>')
             && el['foglio-corpo'].innerHTML.includes('In dubbio: botta'));
    t.D.prob.dubbi = { [tit48.id]: 'affaticamento' };
  }

  // In bilico (con avviso in panchina nelle probabili -> niente .gio-motivo; con titolare 55% senza confronto -> «Titolare al 55%»)
  const fmBil = tit48.fm, pgvBil = tit48.pgv;
  tit48.fm = 20; tit48.pgv = 10;
  t.D.prob.squadre = [tit48.club];
  t.D.prob.dubbi = {};
  t.D.prob.titolari = {};
  t.D.prob.panchina = { [tit48.id]: 40 };
  t.apriGiocatore(tit48.id);
  verifica('Scheda: titolare in bilico mostra «In bilico, ma rischialo», avviso in panchina nelle probabili fuori da details e niente .gio-motivo',
           el['foglio-corpo'].innerHTML.includes('In bilico, ma rischialo')
           && !el['foglio-corpo'].innerHTML.includes('gio-motivo')
           && el['foglio-corpo'].innerHTML.includes('In panchina nelle probabili')
           && el['foglio-corpo'].innerHTML.indexOf('In panchina nelle probabili') < el['foglio-corpo'].innerHTML.indexOf('class="calcolo"'));
  const panDBak = pan48.filter(q => q.ruolo === 'D').map(q => [q, q.out]);
  panDBak.forEach(([q]) => { q.out = '31/12/2030'; });
  t.D.prob.panchina = {};
  t.D.prob.titolari = { [tit48.id]: 55 };
  t.apriGiocatore(tit48.id);
  verifica('Scheda: «In bilico, ma rischialo» senza avviso né confronto mostra «Titolare al 55%»',
           el['foglio-corpo'].innerHTML.includes('In bilico, ma rischialo')
           && !el['foglio-corpo'].innerHTML.includes('tat-righe')
           && el['foglio-corpo'].innerHTML.includes('<div class="gio-motivo">Titolare al 55%</div>'));
  panDBak.forEach(([q, v]) => { q.out = v; });
  tit48.fm = fmBil; tit48.pgv = pgvBil;

  // Indisponibile -> «Fuori: motivo» senza .gio-motivo
  const koBack = [tit48.out, tit48.motivo];
  tit48.out = '31/12/2030'; tit48.motivo = 'Distorsione';
  t.apriGiocatore(tit48.id);
  verifica('Scheda: indisponibile mostra «Fuori: Distorsione» e nessuna .gio-motivo',
           el['foglio-corpo'].innerHTML.includes('Fuori: Distorsione') && !el['foglio-corpo'].innerHTML.includes('gio-motivo'));
  [tit48.out, tit48.motivo] = koBack;

  // Caso 13: giocatore «al rientro» indisponibile oppure titolare per mancanza di alternative
  const vBackup = t.D.voti;
  t.D.prob = null;
  t.D.voti = { '1': {}, '2': {}, '3': {}, '4': { [tit48.id]: [6, 6] } };
  t.D.f['1'] = [[tit48.club, 'Roma']]; t.D.f['2'] = [[tit48.club, 'Roma']]; t.D.f['3'] = [[tit48.club, 'Roma']]; t.D.f['4'] = [[tit48.club, 'Roma']];
  // 13a: al rientro E indisponibile -> «Fuori: ...», nessuna menzione di «al rientro» nella frase grande
  tit48.out = '31/12/2030'; tit48.motivo = 'Lesione';
  t.apriGiocatore(tit48.id);
  verifica('Caso 13a: «al rientro» ma indisponibile -> solo «Fuori: Lesione» senza «Al rientro, ma rischialo»',
           el['foglio-corpo'].innerHTML.includes('Fuori: Lesione') && !el['foglio-corpo'].innerHTML.includes('Al rientro, ma rischialo'));
  // 13b: al rientro e titolare: anche con confronto mostra .gio-motivo «Senza voto in 3 delle ultime 4»
  [tit48.out, tit48.motivo] = koBack;
  t.apriGiocatore(tit48.id);
  verifica('Caso 13b: «al rientro» titolare con confronto -> «Al rientro, ma rischialo» e .gio-motivo',
           t.motivoCampo(tit48, g).t === 'al rientro' && el['foglio-corpo'].innerHTML.includes('Al rientro, ma rischialo')
           && el['foglio-corpo'].innerHTML.includes('tat-righe')
           && el['foglio-corpo'].innerHTML.includes('<div class="gio-motivo">Senza voto in 3 delle ultime 4</div>'));
  panDBak.forEach(([q]) => { q.out = '31/12/2030'; });
  t.apriGiocatore(tit48.id);
  verifica('Caso 13c: «al rientro» senza confronto -> «Senza voto in 3 delle ultime 4»',
           !el['foglio-corpo'].innerHTML.includes('tat-righe')
           && el['foglio-corpo'].innerHTML.includes('<div class="gio-motivo">Senza voto in 3 delle ultime 4</div>'));
  panDBak.forEach(([q, v]) => { q.out = v; });
  t.D.voti = vBackup;

  // Caso 6: titolare di un'altra squadra, portiere, giocatore senza voti e giocatore non più in Serie A
  const altroTeam = t.players.find(p => p.team !== t.ME && !p.via);
  t.apriGiocatore(altroTeam.id);
  const schAltro = el['foglio-corpo'].innerHTML;
  verifica('Caso 6a: giocatore di un\'altra squadra -> niente frase né riga motivo né confronto, ma ha stagione e details',
           !/Gioca|rischialo|In panchina|Primo a entrare|Secondo a entrare|Fuori:|Finita /.test(schAltro)
           && !schAltro.includes('gio-motivo') && !schAltro.includes('tat-righe')
           && schAltro.includes('<h3 class="gio-sez">La sua stagione</h3>')
           && schAltro.includes('class="calcolo"'));
  const por48 = t.mia.find(p => p.ruolo === 'P');
  const pgvPor = por48.pgv;
  por48.pgv = 0;
  t.apriGiocatore(por48.id);
  const schPor = el['foglio-corpo'].innerHTML;
  verifica('Caso 6c: portiere senza voti -> numeri «—», gol subiti/rigori parati, nessun grafico né filo orfano',
           schPor.includes('gol subiti') && schPor.includes('rigori parati')
           && schPor.includes('<b class="cond">—</b><span>fantamedia</span>')
           && !schPor.includes('class="andamento"') && !schPor.includes('Fantavoto giornata per giornata'));
  por48.pgv = pgvPor;
  const viaBack = tit48.via;
  tit48.via = true;
  t.apriGiocatore(tit48.id);
  verifica('Caso 6b: giocatore non più in Serie A -> nessun consiglio inventato, dice fuori / non in Serie A',
           el['foglio-corpo'].innerHTML.includes('Fuori: Non è più in Serie A')
           && !/Gioca|rischialo|Primo a entrare|Secondo a entrare/.test(el['foglio-corpo'].innerHTML));
  tit48.via = viaBack;

  // Caso 7: a partita finita nessuna frase da previsione; ma se indisponibile vince «Fuori» (coerente con Panchina)
  t.D.orari = t.D.orari || {};
  const avTit = t.avversarioClub(tit48.club, g[1]);
  t.D.orari[String(g[1])] = { ufficiale: true, inizio: '2026-09-18T18:45:00Z', fine: '2026-09-20T18:45:00Z',
    partite: [[tit48.club, avTit ? avTit.avv : 'Roma', '2026-09-18T18:45:00Z', 2, 1]] };
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {}, dubbi: { [tit48.id]: 'in dubbio' } };
  t.apriGiocatore(tit48.id);
  const schFin = el['foglio-corpo'].innerHTML;
  verifica('Caso 7: a partita finita mostra «Finita 2–1» e nessuna frase/motivo da previsione o confronto',
           schFin.includes('Finita 2–1') && !schFin.includes('gio-motivo') && !/rischialo|>Gioca<|Primo a entrare|tat-righe/.test(schFin));
  t.D.prob = null;
  tit48.out = '31/12/2030'; tit48.motivo = 'Distorsione';
  t.apriGiocatore(tit48.id);
  verifica('Caso 7b: indisponibile con partita finita -> «Fuori: Distorsione» prima di «Finita», senza .gio-motivo',
           el['foglio-corpo'].innerHTML.includes('Fuori: Distorsione')
           && !el['foglio-corpo'].innerHTML.includes('Finita 2–1')
           && !el['foglio-corpo'].innerHTML.includes('gio-motivo'));
  [tit48.out, tit48.motivo] = koBack;
  senzaRis48(); t.D.prob = null;

  // Caso 5 e Caso 12: details resta aperto al minuto, riparte chiuso cambiando giocatore
  t.apriGiocatore(tit48.id);
  const detMock = { open: true };
  el['foglio-corpo'].querySelector = sel => sel === 'details.calcolo' ? detMock : null;
  t.renderGiornata();
  verifica('Caso 5: aggiornamento del minuto con scheda e details aperti -> restano aperti',
           el.foglio.classList.contains('aperto') && detMock.open === true && el['foglio-corpo'].innerHTML.includes(tit48.nome));
  t.chiudiFogli();
  t.apriGiocatore(risAltro.id);
  verifica('Caso 12: scheda riaperta su altro giocatore -> details riparte chiuso e ha il consiglio del nuovo',
           !/<details class="calcolo"[^>]*open/.test(el['foglio-corpo'].innerHTML)
           && el['foglio-corpo'].innerHTML.includes(risAltro.nome)
           && el['foglio-corpo'].innerHTML.includes('In panchina'));
  t.chiudiFogli();

  // --- Fetta 3: Avviso «X salta, entra Y» e pillola verde «entra lui» ---
  const mem48 = {};
  ({ t, el, doc } = await avvia({ adesso: giovedi, dati: fermo48, memoria: mem48 }));
  senzaRis48(); g = t.prossima();
  const uS = t.undici(g), panS = t.panchina(g);
  const rS1 = ['D', 'C', 'A'].find(r => uS[r].length >= 1 && panS.some(q => q.ruolo === r));
  const rS2 = ['D', 'C', 'A'].find(r => r !== rS1 && uS[r].length >= 1 && panS.some(q => q.ruolo === r));
  const pOut1 = uS[rS1][0], qIn1 = panS.find(q => q.ruolo === rS1);
  const pOut2 = uS[rS2][0], qIn2 = panS.find(q => q.ruolo === rS2);
  // Simuliamo: pOut1 e pOut2 erano titolari ok, ora saltano e entrano qIn1 e qIn2
  const outBkp = [pOut1.out, pOut1.motivo, pOut2.out, pOut2.motivo];
  pOut1.out = '31/12/2030'; pOut1.motivo = 'Distorsione';
  t.D.consigli = { [String(g[0])]: { modulo: t.modulo, stati: {
    [pOut1.id]: { s: 'ko', n: 1, per: String(qIn1.id) }
  } } };
  t.renderGiornata();

  // avvisi(g) ha esce e entra senza cambiare id, livello, titolo, testo
  const avSalta1 = t.avvisi(g).find(a => a.id === 'salta-' + pOut1.id + '-' + g[1] + '-1');
  verifica('Avviso: avvisi(g) aggiunge esce ed entra mantenendo id, livello, titolo e testo',
           avSalta1 && avSalta1.esce === pOut1.id && avSalta1.entra === qIn1.id
           && avSalta1.titolo === pOut1.nome + ' salta, dentro ' + qIn1.nome
           && avSalta1.livello === 'attenzione'
           && avSalta1.testo.length > 0);

  // Carta in cima alla Giornata con due maglie, freccia, «X salta, entra Y», motivo, tocco -> scheda di chi entra
  const saltaHtml1 = el['avviso-salta'] ? el['avviso-salta'].innerHTML : '';
  verifica('Avviso: carta #avviso-salta in cima con maglie, freccia, «X salta, entra Y» e motivo',
           saltaHtml1.includes('salta-carta')
           && saltaHtml1.includes(cognomeDi(pOut1) + ' salta, entra ' + cognomeDi(qIn1))
           && saltaHtml1.includes(avSalta1.testo)
           && saltaHtml1.includes('→')
           && (saltaHtml1.match(/class="maglia"/g) || []).length === 2);
  if (el['avviso-salta'] && el['avviso-salta'].onclick) {
    el['avviso-salta'].onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(qIn1.id) } } : null } });
  }
  verifica('Avviso: tocco sulla carta apre la scheda di chi entra',
           el['foglio-corpo'].innerHTML.includes(qIn1.nome));
  t.chiudiFogli();

  // Stato verde «entra lui» in campo senza «!», e se a rischio vince l'ambra con «!»
  verifica('Campo: chi è entrato per lui ha «entra lui» in verde senza «!»',
           /class="av2 ok">entra lui</.test(el.campo.innerHTML) && !/class="segno"/.test(el.campo.innerHTML));
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               dubbi: { [qIn1.id]: 'affaticato' } };
  t.renderGiornata();
  verifica('Campo: se chi entra è a sua volta a rischio, l\'ambra con «!» vince su «entra lui»',
           !/class="av2 ok">entra lui</.test(el.campo.innerHTML)
           && el.campo.innerHTML.includes('<span class="av2">in dubbio</span>')
           && el.campo.innerHTML.includes('<span class="segno" aria-hidden="true">!</span>'));
  t.D.prob = null;
  t.renderGiornata();

  // Modulo cambiato a mano: avvisi() resta sul modulo consigliato, renderSalta e «entra lui» guardano undici(g)
  // 1) «entra» esce dal campo (4-3-3 -> 3-5-2 su difensore): «X salta» e basta (apre X), poi rimesso com'era torna
  pOut1.out = outBkp[0]; pOut1.motivo = outBkp[1];
  const u433_5 = t.undiciDi(t.mia, g, '4-3-3'), pan433_5 = t.panchina(g);
  const dOut5 = u433_5.D[0], dOutBak5 = [dOut5.out, dOut5.motivo];
  dOut5.out = '31/12/2030'; dOut5.motivo = 'Distorsione';
  const u433Post = t.undiciDi(t.mia, g, '4-3-3');
  const dEntra5 = u433Post.D[3]; // 4o difensore: in 4-3-3 entra, in 3-5-2 è in panchina
  t.D.consigli = { [String(g[0])]: { modulo: '4-3-3', stati: { [dOut5.id]: { s: 'ko', n: 1, per: String(dEntra5.id) } } } };
  t.scegliModulo('4-3-3');
  t.renderGiornata();
  t.scegliModulo('3-5-2');
  const salta352 = el['avviso-salta'].innerHTML;
  verifica('Modulo cambiato a mano (entra fuori campo): mostra solo «X salta» senza freccia né entra lui, e avvisi() non cambia',
           salta352.includes(cognomeDi(dOut5) + ' salta') && !salta352.includes(', entra ') && !salta352.includes('→')
           && !/entra lui/.test(el.campo.innerHTML)
           && t.avvisi(g).some(a => a.esce === dOut5.id && a.entra === dEntra5.id));
  el['avviso-salta'].onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(dOut5.id) } } : null } });
  verifica('Modulo cambiato a mano: tocco su «X salta» solo apre la scheda di X',
           el['foglio-corpo'].innerHTML.includes(dOut5.nome));
  t.chiudiFogli();
  t.scegliModulo('4-3-3');
  verifica('Modulo rimesso com\'era (4-3-3): torna «X salta, entra Y» e stato verde «entra lui»',
           el['avviso-salta'].innerHTML.includes(cognomeDi(dOut5) + ' salta, entra ' + cognomeDi(dEntra5))
           && /class="av2 ok">entra lui</.test(el.campo.innerHTML));

  // 2) «esce» torna in campo col modulo cambiato (4-3-3 -> 4-5-1 su centrocampista) con due salti di cui uno solo ancora valido
  const u451_5 = t.undiciDi(t.mia, g, '4-5-1');
  const cEsce5 = u451_5.C[3]; // in 4-5-1 è in campo, in 4-3-3 (con 3 C) sta fuori se in panchina probabili
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [cEsce5.club], titolari: {}, panchina: { [cEsce5.id]: 40 } };
  const cEntra5 = t.undiciDi(t.mia, g, '4-3-3').C[2];
  t.D.consigli = { [String(g[0])]: { modulo: '4-3-3', stati: {
    [cEsce5.id]: { s: 'dubbio', n: 1, per: String(cEntra5.id) },
    [dOut5.id]: { s: 'ko', n: 1, per: String(dEntra5.id) }
  } } };
  t.scegliModulo('4-5-1');
  const salta451 = el['avviso-salta'].innerHTML;
  verifica('Due salti, uno solo valido in 4-5-1 (esce in campo sparisce): resta solo quello valido',
           !salta451.includes(cognomeDi(cEsce5) + ' salta')
           && salta451.includes(cognomeDi(dOut5) + ' salta, entra ' + cognomeDi(dEntra5))
           && (salta451.match(/class="salta-riga/g) || []).length === 1);
  // Con un solo salto il cui esce torna in campo -> carta scompare
  t.D.consigli[String(g[0])].stati = { [cEsce5.id]: { s: 'dubbio', n: 1, per: String(cEntra5.id) } };
  t.renderGiornata();
  verifica('Salto unico con esce ancora in campo -> nessuna carta #avviso-salta né entra lui',
           el['avviso-salta'].innerHTML === '' && !/entra lui/.test(el.campo.innerHTML));
  dOut5.out = dOutBak5[0]; dOut5.motivo = dOutBak5[1];
  t.D.prob = null;
  t.scegliModulo('4-3-3');
  pOut1.out = '31/12/2030'; pOut1.motivo = 'Distorsione';
  t.D.consigli = { [String(g[0])]: { modulo: t.modulo, stati: { [pOut1.id]: { s: 'ko', n: 1, per: String(qIn1.id) } } } };
  t.renderGiornata();

  // Caso 8: avviso già letto -> la carta resta (è lo stato, non la notifica)
  t.apriAvvisi();
  t.renderGiornata();
  verifica('Caso 8a: avviso già letto -> la carta #avviso-salta resta visibile',
           el['avviso-salta'] && el['avviso-salta'].innerHTML.includes(cognomeDi(pOut1) + ' salta, entra ' + cognomeDi(qIn1)));

  // Caso 8: due che saltano -> una carta sola con una riga ciascuno
  pOut2.out = '31/12/2030'; pOut2.motivo = 'Squalificato';
  t.D.consigli[String(g[0])].stati[pOut2.id] = { s: 'ko', n: 1, per: String(qIn2.id) };
  t.renderGiornata();
  const saltaHtml2 = el['avviso-salta'] ? el['avviso-salta'].innerHTML : '';
  verifica('Caso 8b: due che saltano -> una sola carta con due righe',
           (saltaHtml2.match(/class="carta salta-carta"/g) || []).length === 1
           && (saltaHtml2.match(/class="salta-riga/g) || []).length === 2
           && saltaHtml2.includes(cognomeDi(pOut1) + ' salta, entra ' + cognomeDi(qIn1))
           && saltaHtml2.includes(cognomeDi(pOut2) + ' salta, entra ' + cognomeDi(qIn2)));

  // Caso 8: titolare che salta senza sostituto nel ruolo -> «Wesley salta» e basta
  t.D.consigli[String(g[0])].stati = { [pOut1.id]: { s: 'ko', n: 1, per: null } };
  t.renderGiornata();
  const saltaHtmlSolo = el['avviso-salta'] ? el['avviso-salta'].innerHTML : '';
  verifica('Caso 8c: titolare che salta senza sostituto -> «X salta» e basta (niente entra né freccia)',
           saltaHtmlSolo.includes(cognomeDi(pOut1) + ' salta')
           && !saltaHtmlSolo.includes(', entra ')
           && !saltaHtmlSolo.includes('→')
           && (saltaHtmlSolo.match(/class="maglia"/g) || []).length === 1);

  // Caso 11: compensazione scorrimento tramite .sfida quando #avviso-salta compare, sparisce o resta uguale
  ({ t, el, doc, win } = await avvia({ adesso: giovedi, dati: fermo48 }));
  senzaRis48(); g = t.prossima();
  const u11 = t.undici(g), pan11 = t.panchina(g);
  const r11 = ['D', 'C', 'A'].find(r => u11[r].length >= 1 && pan11.some(q => q.ruolo === r));
  const p11 = u11[r11][0], q11 = pan11.find(q => q.ruolo === r11);
  const sGiornata = doc.getElementById('s-giornata');
  sGiornata.classList.add('on');
  const saltoPx = 124, sfidaDocTop = 380;
  let avvisoVisibileTop = -120;
  // Da vuoto #avviso-salta ha display:none (top=0, offsetHeight=0); da pieno ha top reale e altezza+margini = saltoPx
  Object.defineProperty(el['avviso-salta'], 'offsetHeight', { configurable: true, get: () => el['avviso-salta'].innerHTML ? saltoPx : 0 });
  el['avviso-salta'].getBoundingClientRect = () => {
    if (!el['avviso-salta'].innerHTML || !sGiornata.classList.contains('on')) return { top: 0, bottom: 0 };
    return { top: avvisoVisibileTop, bottom: avvisoVisibileTop + saltoPx };
  };
  const sfida11 = {
    getBoundingClientRect: () => {
      if (!sGiornata.classList.contains('on')) return { top: 0, bottom: 0 };
      const top = (sfidaDocTop + (el['avviso-salta'].innerHTML ? saltoPx : 0)) - win.scrollY;
      return { top, bottom: top + 60 };
    }
  };
  const origQS11 = doc.querySelector;
  doc.querySelector = sel => sel === '#s-giornata .sfida' ? sfida11 : origQS11(sel);
  let lastScrollByOpts = null;
  const origScrollBy = win.scrollBy;
  win.scrollBy = (x, y) => { lastScrollByOpts = typeof x === 'object' ? x : null; origScrollBy(x, y); };

  // 11a: in cima alla pagina (scrollY = 0), comparsa dell'avviso non sposta lo scorrimento
  win.scrollY = 0; lastScrollByOpts = null;
  p11.out = '31/12/2030'; p11.motivo = 'Distorsione';
  t.D.consigli = { [String(g[0])]: { modulo: t.modulo, stati: { [p11.id]: { s: 'ko', n: 1, per: String(q11.id) } } } };
  t.renderGiornata();
  verifica('Caso 11a: in cima alla pagina (scrollY=0), comparsa dell\'avviso non sposta lo scorrimento',
           el['avviso-salta'].innerHTML.includes('salta-carta') && win.scrollY === 0 && lastScrollByOpts === null, 'scrollY=' + win.scrollY);

  // Reset vuoto, poi 11b: pagina scorsa oltre (.sfida.top = -20 < 0), avviso vuoto (display:none -> top=0) compare (+124px)
  t.D.consigli = null; t.renderGiornata();
  win.scrollY = 400; lastScrollByOpts = null;
  t.D.consigli = { [String(g[0])]: { modulo: t.modulo, stati: { [p11.id]: { s: 'ko', n: 1, per: String(q11.id) } } } };
  t.renderGiornata();
  verifica('Caso 11b: pagina scorsa oltre, comparsa dell\'avviso compensa +124px con scrollBy instant',
           el['avviso-salta'].innerHTML.includes('salta-carta') && win.scrollY === 524
           && lastScrollByOpts && lastScrollByOpts.top === 124 && lastScrollByOpts.behavior === 'instant',
           'scrollY=' + win.scrollY + ', opts=' + JSON.stringify(lastScrollByOpts));

  // 11c: pagina scorsa oltre (.sfida.top = -20 < 0), l'avviso sparisce (-124px)
  lastScrollByOpts = null;
  t.D.consigli = null;
  t.renderGiornata();
  verifica('Caso 11c: pagina scorsa oltre, scomparsa dell\'avviso compensa -124px con scrollBy instant',
           el['avviso-salta'].innerHTML === '' && win.scrollY === 400
           && lastScrollByOpts && lastScrollByOpts.top === -124 && lastScrollByOpts.behavior === 'instant',
           'scrollY=' + win.scrollY + ', opts=' + JSON.stringify(lastScrollByOpts));

  // 11d: pagina scorsa ma .sfida visibile (scrollY = 100 -> top = 280 >= 0): comparsa non scorre
  win.scrollY = 100; lastScrollByOpts = null;
  t.D.consigli = { [String(g[0])]: { modulo: t.modulo, stati: { [p11.id]: { s: 'ko', n: 1, per: String(q11.id) } } } };
  t.renderGiornata();
  verifica('Caso 11d: avviso/sfida visibile (top >= 0), comparsa non sposta lo scorrimento',
           el['avviso-salta'].innerHTML.includes('salta-carta') && win.scrollY === 100 && lastScrollByOpts === null, 'scrollY=' + win.scrollY);

  // 11e: html uguale al minuto dopo con pagina scorsa oltre: nessuno scorrimento
  win.scrollY = 524; lastScrollByOpts = null;
  t.renderGiornata();
  verifica('Caso 11e: aggiornamento uguale al minuto dopo non sposta lo scorrimento',
           win.scrollY === 524 && lastScrollByOpts === null, 'scrollY=' + win.scrollY);

  // 11f: altra scheda aperta (#s-giornata nascosta -> .sfida.top = 0): nessuno scorrimento
  sGiornata.classList.remove('on');
  win.scrollY = 400; lastScrollByOpts = null;
  t.D.consigli = null;
  t.renderGiornata();
  verifica('Caso 11f: scheda diversa da Giornata aperta (top=0), nessuno scorrimento',
           el['avviso-salta'].innerHTML === '' && win.scrollY === 400 && lastScrollByOpts === null, 'scrollY=' + win.scrollY);

  doc.querySelector = origQS11;
  win.scrollBy = origScrollBy;
  p11.out = null; p11.motivo = null;

  // Verifiche extra: tocco nel confronto della scheda apre l'altro giocatore; seconda lega ?lega=qi; stile
  t.D.consigli = null;
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               dubbi: { [t.undici(g).D[0].id]: 'in dubbio' } };
  const titConf = t.undici(g).D[0], risConf = t.panchina(g).find(q => q.ruolo === 'D');
  t.apriGiocatore(titConf.id);
  if (el['foglio-corpo'].onclick) {
    el['foglio-corpo'].onclick({ target: { closest: sel => sel === '[data-id]' ? { dataset: { id: String(risConf.id) } } : null } });
  }
  verifica('Scheda: tocco sull\'avversario nel confronto (gio-vs) apre la sua scheda',
           el['foglio-corpo'].innerHTML.includes(risConf.nome) && el['foglio-corpo'].innerHTML.includes('Primo a entrare'));

  // Seconda lega (?lega=qi): scheda e avviso salta coi colori della lega
  ({ t, el } = await avvia({ adesso: giovedi, search: '?lega=qi', dati: fermo48 }));
  senzaRis48(); g = t.prossima();
  const uQ = t.undici(g), panQ = t.panchina(g);
  const rQ = ['D', 'C', 'A'].find(r => uQ[r].length >= 1 && panQ.some(q => q.ruolo === r));
  const pQ = uQ[rQ][0], qQ = panQ.find(q => q.ruolo === rQ);
  pQ.out = '31/12/2030'; pQ.motivo = 'Squalificato';
  t.D.consigli = { [String(g[0])]: { modulo: t.modulo, stati: { [pQ.id]: { s: 'ko', n: 1, per: String(qQ.id) } } } };
  t.renderGiornata();
  t.apriGiocatore(qQ.id);
  verifica('Seconda lega (?lega=qi): avviso salta e scheda funzionano senza undefined/NaN/null',
           t.LEGA && t.LEGA.id === 'qi'
           && el['avviso-salta'].innerHTML.includes(cognomeDi(pQ) + ' salta, entra ' + cognomeDi(qQ))
           && el['foglio-corpo'].innerHTML.includes('>Gioca<')
           && !sporco48(el['avviso-salta'].innerHTML) && !sporco48(el['foglio-corpo'].innerHTML));

  // Verifiche di struttura e stile
  const mainH48 = (html.match(/<section id="s-giornata"[\s\S]*?<\/section>/) || [''])[0];
  verifica('Ordine HTML: #avviso-salta in cima alla Giornata (dopo #comeandata, prima di .sfida)',
           mainH48.indexOf('id="comeandata"') < mainH48.indexOf('id="avviso-salta"')
           && mainH48.indexOf('id="avviso-salta"') < mainH48.indexOf('class="sfida"'));
  const gioCss48 = (html.match(/\/\* scheda del giocatore \*\/[\s\S]*?(?=\/\* ---- Liquid Glass)/) || [''])[0];
  const saltaCss48 = (html.match(/\/\* ---- avviso titolare salta ---- \*\/[\s\S]*?(?=\/\* ----)/) || [''])[0];
  const gioNewCss = (gioCss48.match(/\.gio-frase[\s\S]*?backdrop-filter:\s*none;\}/) || [''])[0];
  verifica('Stile scheda e avviso: liquid glass, no vetro-dentro-vetro su .calcolo .ga, Big Shoulders Display, Space Grotesk, >=44px, no filter/infinite, no --bf-',
           gioNewCss.includes('Big Shoulders Display') && gioNewCss.includes('Space Grotesk')
           && gioNewCss.includes('.gio-motivo') && gioNewCss.includes('var(--motivo)') && gioNewCss.includes('14px')
           && /min-height:\s*44px/.test(gioNewCss)
           && /\.calcolo \.ga\{[^}]*backdrop-filter:\s*none/.test(gioNewCss)
           && saltaCss48.includes('--vetro-liquido') && /min-height:\s*44px/.test(saltaCss48)
           && !/backdrop-filter/.test(saltaCss48)
           && !/(?:^|[;\s{])filter\s*:/.test(gioNewCss + saltaCss48) && !/infinite/.test(gioNewCss + saltaCss48)
           && !/#EF2B2D|#009E49|#FCD116|--bf-/.test(gioNewCss + saltaCss48));

  // Ritocchi grafici 1-9: vetro, titolo Testa a testa, 320px, viste-pill, stacchi, confronto, luci, text-wrap, scheda
  const tatCss48 = (html.match(/\/\* ---- testa a testa ---- \*\/[\s\S]*?(?=\/\* ----)/) || [''])[0];
  const visteCss48 = (html.match(/\/\* ---- barra delle viste ---- \*\/[\s\S]*?(?=\/\* ----)/) || [''])[0];
  verifica('Ritocchi 1-9 CSS: backwards, #testa > h2, 345px tat-tabs, viste-pill::before, gap:5px, tat-meno 700, luci, text-wrap, scheda senza riquadri',
           /section\.on > \*\{[^}]*backwards;/.test(html)
           && /#testa > h2\{/.test(visteCss48)
           && /@media \(max-width:345px\)\{[\s\S]*?\.tat-tabs\{margin:0 -8px 14px; gap:0;\}[\s\S]*?\.tat-tab\{padding:0 6px;\}[\s\S]*?\.tat-tab \.maglia\{width:16px; height:16px;\}/.test(tatCss48)
           && /\.viste-pill\{[^}]*isolation:isolate/.test(visteCss48)
           && /\.viste-pill::before\{[^}]*inset:3px 0/.test(visteCss48)
           && /\.viste-pill button\[aria-pressed="true"\]::before\{/.test(visteCss48)
           && /\.salta-chi\{[^}]*gap:5px/.test(saltaCss48)
           && /\.gv-chi\{[^}]*gap:5px/.test(visteCss48)
           && /\.tat-val\.tat-meno\{color:rgba\(241,243,239,\.72\); font-weight:700;\}/.test(tatCss48)
           && /\.tat-bars\{[^}]*gap:4px;[^}]*max-width:96px/.test(tatCss48)
           && /\.tat-bar i\{[^}]*max-width:18px/.test(tatCss48)
           && saltaCss48.includes('46%') && saltaCss48.includes('36%')
           && saltaCss48.includes('rgba(241,243,239,.85)')
           && /\.salta-tit\{[^}]*text-wrap:balance/.test(saltaCss48)
           && /\.salta-mo\{[^}]*text-wrap:pretty/.test(saltaCss48)
           && /\.tat-titolo\{[^}]*text-wrap:balance/.test(tatCss48)
           && /\.tat-testo\{[^}]*text-wrap:pretty/.test(tatCss48)
           && /#foglio \.qe-avviso\{[^}]*backdrop-filter:none/.test(gioCss48)
           && /#foglio \.andamento\{[^}]*border-top:1px solid var\(--line\)/.test(gioCss48)
           && /\.gio-testa\{[^}]*margin:-30px 0 12px; padding-right:48px;/.test(gioCss48)
           && /\.gio-testa::before\{[^}]*z-index:-1; pointer-events:none;[^}]*50%/.test(gioCss48)
           && /\.gio-vs-g\[aria-current="true"\]\{color:#fff;\}/.test(gioCss48));
  }

  console.log('\n49. Motivi in Panchina/Scheda, articolo alPerc, indisponibili in scheda e frase voto');
  {
  const fermo49 = { 'modello.json': null, 'titolari.json': null, 'squadre.json': null, 'infortuni.json': null, 'titolari-storico.json': null, 'voti.json': null };
  ({ t, el } = await avvia({ adesso: giovedi, dati: fermo49 }));
  Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  g = t.prossima();

  // 1. alPerc(n) su tutti i casi limite
  const casiArt = [[83, "all'83%"], [80, "all'80%"], [89, "all'89%"], [90, 'al 90%'], [8, "all'8%"], [11, "all'11%"],
                   [1, "all'1%"], [0, 'allo 0%'], [100, 'al 100%'], [75, 'al 75%'], [91, 'al 91%'], [18, 'al 18%']];
  verifica('alPerc: articoli giusti per 83, 80, 89, 90, 8, 11, 1, 0, 100, 75, 91, 18',
           !!t.alPerc && casiArt.every(([n, att]) => t.alPerc(n) === att),
           t.alPerc ? casiArt.map(([n]) => t.alPerc(n)).join(', ') : 'mancante');

  // motivoCampo con 83% e 90%, sotto 22 caratteri, e aria-label sicuro con apice
  const pArt = t.undici(g).D[0];
  const f49Bk = t.D.f[String(g[1])], artBk = [pArt.gol, pArt.ass, pArt.rigC];
  pArt.gol = 0; pArt.ass = 0; pArt.rigC = 0;
  t.D.f[String(g[1])] = [];
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [pArt.club], titolari: { [pArt.id]: 83 }, panchina: {} };
  const mc83 = t.motivoCampo(pArt, g);
  t.renderGiornata();
  verifica('motivoCampo: titolare all\'83% entro 22 caratteri e aria-label valido in Campo',
           mc83.t === "titolare all'83%" && mc83.t.length <= 22 && el.campo.innerHTML.includes('aria-label="'),
           mc83.t);
  t.D.f[String(g[1])] = f49Bk; [pArt.gol, pArt.ass, pArt.rigC] = artBk;

  // 2. percheRischio: diagnosi corta, con virgola, lunga con preposizione, lunga senza virgole, una parola, preposizione prima parola
  const pr = (dubbio, extra = {}) => {
    t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
                 dubbi: dubbio ? { [pArt.id]: dubbio } : {}, ...extra };
    return t.percheRischio ? t.percheRischio(pArt, g) : null;
  };
  const dBreve = pr('Affaticamento');
  const dVirgola = pr('Contusione alla caviglia, da valutare domani');
  const dPrep = pr('Lesione di grado intermedio del muscolo soleo della gamba destra');
  const dLungaNoVirg = pr('Infiammazione tendinea persistente muscolare bilaterale cronica');
  const dPrimaPrep = pr('A rischio per lungo problema muscolare articolare');
  const dAll = pr('Sovraccarico importante all\'adduttore destro da valutare');
  verifica('percheRischio (in dubbio): una parola, virgola, preposizione, lunga senza virgole, preposizione prima parola, all\'',
           dBreve === 'affaticamento'
           && dVirgola === 'contusione alla caviglia'
           && dPrep === 'lesione'
           && dLungaNoVirg === 'infiammazione tendinea persistente muscolare bilaterale cronica'
           && dPrimaPrep === 'a rischio per lungo problema muscolare articolare'
           && dAll === 'sovraccarico importante'
           && ![dBreve, dVirgola, dPrep, dLungaNoVirg, dPrimaPrep, dAll].some(x => /\.\.\.|…/.test(x)),
           [dBreve, dPrep, dPrimaPrep].join(' | '));

  // la fonte dice solo «in dubbio»: l'etichetta non si ripete come motivo, si dice quanto è titolare o niente
  const dGen = pr('In dubbio'), dGenT = pr('in dubbio.', { squadre: [pArt.club], titolari: { [pArt.id]: 65 } });
  t.apriGiocatore(pArt.id);
  const schGen = el['foglio-corpo'].innerHTML;
  const dGenC = pr('in dubbio', { squadre: [pArt.club], panchina: { [pArt.id]: 40 } });
  verifica('percheRischio: «in dubbio» senza diagnosi non si ripete, né in riga né nella scheda',
           dGen === '' && dGenT === 'titolare al 65%' && dGenC === 'in panchina nelle probabili'
           && !schGen.includes('qe-avviso') && /gio-motivo">Titolare al 65%/.test(schGen),
           [dGen, dGenT, dGenC, schGen.includes('qe-avviso')].join(' | '));

  // percheRischio (in bilico): stato c con perc presente, perc finito (8, 11, 0), titolarita nulla
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [pArt.club], titolari: {}, panchina: { [pArt.id]: 40 } };
  const bilC = t.percheRischio ? t.percheRischio(pArt, g) : null;
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [pArt.club], titolari: { [pArt.id]: 8 }, panchina: {} };
  const bil8 = t.percheRischio ? t.percheRischio(pArt, g) : null;
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [pArt.club], titolari: {}, panchina: {} };
  const bilR0 = t.percheRischio ? t.percheRischio(pArt, g) : null;
  t.D.prob = null;
  const nonRischio = t.percheRischio ? t.percheRischio(pArt, g) : null;
  verifica('percheRischio (in bilico e non a rischio): c con perc -> in panchina nelle probabili; perc 8 -> all\'8%; r -> allo 0%; non a rischio -> ""',
           bilC === 'in panchina nelle probabili' && bil8 === "titolare all'8%" && bilR0 === 'titolare allo 0%' && nonRischio === '',
           [bilC, bil8, bilR0, JSON.stringify(nonRischio)].join(' | '));

  // 3. Panchina: solo la pillola dello stato, il perché sta nella carta e nella scheda
  const u49 = t.undici(g), pan49 = t.panchina(g);
  const t49a = u49.D[0], t49b = u49.D[1], r49a = pan49.find(q => q.ruolo === 'D');
  const altriPanD = pan49.filter(q => q.ruolo === 'D' && q !== r49a).map(q => [q, q.out]);
  altriPanD.forEach(([q]) => { q.out = '31/12/2030'; });
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [r49a.club],
               titolari: Object.fromEntries(t.mia.filter(x => x.club === r49a.club && x !== r49a).map(x => [x.id, 90]).concat([[r49a.id, 11]])),
               panchina: {},
               dubbi: { [t49a.id]: 'Lesione di grado intermedio del muscolo soleo', [t49b.id]: 'affaticamento' } };
  t.renderGiornata();
  verifica('Panchina: pillola gialla senza motivo nascosto accanto; motivi solo in «Fuori»',
           el.panchina.innerHTML.includes('<span class="gv-st">in bilico</span></span>')
           && !el.panchina.innerHTML.split('>Fuori</div>')[0].includes('gv-mo')
           && !el.campo.innerHTML.includes('lesione'));
  altriPanD.forEach(([q, o]) => { q.out = o; });

  // entra lui NON ha gv-pq (in Campo)
  t.D.prob = null;
  const out49 = t.undici(g).C[0], in49 = t.panchina(g).find(q => q.ruolo === 'C');
  const out49Bk = [out49.out, out49.motivo];
  out49.out = '31/12/2030'; out49.motivo = 'Distorsione';
  t.D.consigli = { [String(g[0])]: { modulo: t.modulo, stati: { [out49.id]: { s: 'ko', n: 1, per: String(in49.id) } } } };
  t.renderGiornata();
  verifica('Campo: «entra lui» non mostra .gv-pq',
           el.campo.innerHTML.includes('<span class="av2 ok">entra lui</span>') && !el.campo.innerHTML.includes('gv-pq'));
  [out49.out, out49.motivo] = out49Bk; t.D.consigli = null;

  // 4. Scheda con «..., ma rischialo» e confronto: mostra .gio-motivo con alPerc; con avviso non duplica; testo intero in avviso
  const fmT49 = t49a.fm, pgvT49 = t49a.pgv;
  t49a.fm = 20; t49a.pgv = 10;
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [t49a.club], titolari: { [t49a.id]: 1 }, panchina: {} };
  t.apriGiocatore(t49a.id);
  verifica('Scheda: «In bilico, ma rischialo» CON confronto mostra .gio-motivo «Titolare all\'1%»',
           el['foglio-corpo'].innerHTML.includes('In bilico, ma rischialo')
           && el['foglio-corpo'].innerHTML.includes('tat-righe')
           && el['foglio-corpo'].innerHTML.includes("<div class=\"gio-motivo\">Titolare all'1%</div>"));
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               dubbi: { [t49a.id]: 'Lesione di grado intermedio del muscolo soleo' } };
  t.apriGiocatore(t49a.id);
  verifica('Scheda: in dubbio ha il testo intero in avviso e nessuna .gio-motivo',
           el['foglio-corpo'].innerHTML.includes('Lesione di grado intermedio del muscolo soleo')
           && !el['foglio-corpo'].innerHTML.includes('gio-motivo'));
  t49a.fm = fmT49; t49a.pgv = pgvT49; t.D.prob = null;

  // 5. Indisponibili: altra squadra (no Senza l'assenza), diagnosi diversa dalla frase grande, CSS .ko-* rimosso, gv-pq in CSS
  const altroKo = t.players.find(p => p.team !== t.ME && !p.via);
  const altroBk = [altroKo.out, altroKo.motivo];
  altroKo.out = '31/12/2030'; altroKo.motivo = 'Distorsione';
  t.apriGiocatore(altroKo.id);
  const schAltroKo = el['foglio-corpo'].innerHTML;
  verifica('Scheda indisponibile altra squadra: Diagnosi, Rientro, Salta presenti; niente Senza l\'assenza né frase squadra utente',
           schAltroKo.includes('<span>Diagnosi</span><b>Distorsione</b>')
           && schAltroKo.includes('<span>Rientro</span><b>31/12/2030')
           && schAltroKo.includes('<span>Salta</span>')
           && !schAltroKo.includes('Senza l\'assenza') && !schAltroKo.includes('Fuori:'));
  [altroKo.out, altroKo.motivo] = altroBk;

  // rientra prima della prossima giornata di lega dopo questa, ma questa la salta: niente «0 giornate di lega»
  const zeroBk = [altroKo.out, altroKo.motivo], indBk = t.D.prob;
  altroKo.out = g[2].split('-').reverse().join('/'); altroKo.motivo = 'Distorsione';
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               indisponibili: { [altroKo.id]: { motivo: 'Infortunato' } } };
  t.apriGiocatore(altroKo.id);
  verifica('Scheda indisponibile: con zero giornate saltate resta solo la data del rientro',
           el['foglio-corpo'].innerHTML.includes('<span>Rientro</span><b>'+altroKo.out+'</b>') && !/\b0 giornate di lega/.test(el['foglio-corpo'].innerHTML));
  [altroKo.out, altroKo.motivo] = zeroBk; t.D.prob = indBk;

  // Indisponibile della squadra utente con motivo != v.motivo -> Diagnosi presente; senza diagnosi né data -> entrambi mancanti
  const mioKo = t.panchina(g)[0], mioBk = [mioKo.out, mioKo.motivo];
  mioKo.out = null; mioKo.motivo = 'Lesione al polpaccio';
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [], titolari: {}, panchina: {},
               indisponibili: { [mioKo.id]: { motivo: 'Infortunato' } } };
  t.apriGiocatore(mioKo.id);
  const schMioDiff = el['foglio-corpo'].innerHTML;
  mioKo.motivo = null;
  t.apriGiocatore(mioKo.id);
  const schMioVuoto = el['foglio-corpo'].innerHTML;
  [mioKo.out, mioKo.motivo] = mioBk; t.D.prob = null;
  verifica('Scheda indisponibile utente: diagnosi diversa dal titolo si mostra; infortunato senza diagnosi né data mostra mancanze',
           schMioDiff.includes('Fuori: Infortunato') && schMioDiff.includes('<span>Diagnosi</span><b>Lesione al polpaccio</b>')
           && schMioVuoto.includes('non indicata dalle fonti') && schMioVuoto.includes('nessuna data ufficiale'));

  // 6. Frase voto in confronto + seconda lega ?lega=qi + pulizia CSS
  const mod49 = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'modello.json'), 'utf8'));
  ({ t, el } = await avvia({ adesso: '2026-12-26T12:00:00+01:00', dati: { 'modello.json': mod49 } }));
  g = t.prossima();
  const uV49 = t.undici(g), pV49 = t.panchina(g), dIn49 = uV49.D[0], dPan49 = pV49.find(q => q.ruolo === 'D');
  const qiD49 = t.D.mod.qi_ruolo.D;
  dIn49.club = dPan49.club;
  t.D.mod.giocatori[String(dIn49.id)] = [20, 6.2, 6.9, 0.3, 1, 20, qiD49];
  t.D.mod.giocatori[String(dPan49.id)] = [20, 6.6, 6.1, 0.3, 1, 20, qiD49];
  dIn49.pgv = dPan49.pgv = 5; dIn49.fm = 6.2; dPan49.fm = 6.8;
  t.D.prob = { aggiornato: '2026-09-17T09:30:00+00:00', giornata: g[1], squadre: [dIn49.club], titolari: { [dIn49.id]: 90, [dPan49.id]: 90 }, panchina: {} };
  const cV49 = t.confronto(dIn49, dPan49, g);
  verifica('Testa a testa frase voto: «Con la difesa a quattro contano i voti alti: da lui ci si aspetta …, da …»',
           cV49.decisiva === 'voto' && cV49.testo.startsWith('Con la difesa a quattro contano i voti alti: da lui ci si aspetta ')
           && cV49.testo.includes(', da ' + cognomeDi(dPan49) + ' '),
           cV49.testo);

  verifica('Pulizia CSS/JS: nessun apriFuori, cartaKo, data-ko-id, .ko-*, .gv-pq in index.html',
           !/function apriFuori|function cartaKo|data-ko-id|\.ko-carta|\.ko-voce|\.ko-scheda/.test(html)
           && !/gv-pq|gv-st-riga/.test(html));

  // Seconda lega (?lega=qi): indisponibile in Panchina + scheda
  ({ t, el } = await avvia({ adesso: giovedi, search: '?lega=qi', dati: fermo49 }));
  Object.values(t.D.orari || {}).forEach(o => (o.partite || []).forEach(m => { m[3] = null; m[4] = null; }));
  g = t.prossima();
  const koQ = t.panchina(g)[0];
  koQ.out = '31/12/2030'; koQ.motivo = 'Distorsione';
  t.renderGiornata();
  t.apriGiocatore(koQ.id);
  verifica('Seconda lega (?lega=qi): indisponibile con data-id in Fuori apre scheda senza errori',
           t.LEGA && t.LEGA.id === 'qi' && el.panchina.innerHTML.includes('pc-fuori" data-id="' + koQ.id + '"')
           && el['foglio-corpo'].innerHTML.includes('Fuori: Distorsione'));
  }

  console.log('\n' + (esiti - falliti) + '/' + esiti + ' verifiche superate');
  process.exit(falliti ? 1 : 0);
})().catch(e => { console.error('ERRORE', e); process.exit(2); });
