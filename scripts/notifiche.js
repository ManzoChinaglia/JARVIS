// Manda sull'iPhone gli stessi avvisi del pannello «Avvisi» di Jarvis.
//
// Gira nel workflow dopo lo script dei dati: esegue il codice dell'app (come le
// prove) sui dati appena scaricati e invia solo gli avvisi mai inviati prima,
// segnati in dati/notifiche.json (solo i codici degli avvisi, niente di segreto).
//
// Un solo canale: le notifiche di Jarvis (Web Push), che arrivano con l'icona di Jarvis
// e toccandole si apre l'app sulla Home. Servono l'iscrizione dell'iPhone
// (PUSH_ISCRIZIONE, l'utente la copia dall'app) e la chiave privata (PUSH_CHIAVE), tutte
// e due nei Secrets di GitHub; la chiave pubblica è CHIAVE_PUSH in index.html.
// Senza notifiche attive non invia e non segna niente, così appena si attivano arriva
// tutto; un invio fallito non viene segnato e si riprova al giro dopo. Un errore non
// fa mai fallire il giro.
//
// Prima di ogni scadenza salva anche l'undici consigliato in dati/consigli.json: dopo
// la giornata l'app lo confronta con i voti veri («com'è andata»). Lì tiene anche lo stato
// di chi è o è stato titolare, per avvisare quando salta o torna in dubbio.
//
// Uso: node scripts/notifiche.js   (con PROVA_NOTIFICHE=true aggiunge una notifica di prova)
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path'), vm = require('vm');

const REPO = path.join(__dirname, '..');
const REGISTRO = path.join(REPO, 'dati', 'notifiche.json');
const APP = 'https://manzochinaglia.github.io/JARVIS/';
const MASSIMO = 6;                                      // mai più di sei notifiche per giro

/* Il codice dell'app sui file di dati/, pronto per chiedergli gli avvisi e il consiglio.
   dati: file da sostituire (prove). */
async function appSuiDati({ repo = REPO, adesso = Date.now(), dati = {}, lega = null } = {}) {
  const html = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  const codice = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
  const VeraData = Date;
  class Orologio extends VeraData {
    constructor(...a) { a.length ? super(...a) : super(adesso); }
    static now() { return adesso; }
  }
  const nodi = {};
  const nodo = () => ({ textContent: '', innerHTML: '', value: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, click() {}, focus() {}, blur() {} });
  const ctx = {
    Date: Orologio, console: { log() {}, error() {}, warn() {} }, URLSearchParams, Promise, Object, String, Math, Set, JSON,
    setInterval() {}, setTimeout: () => 0, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} },
    location: { search: lega ? '?lega=' + lega : '', host: 'manzochinaglia.github.io', pathname: '/JARVIS/' },
    document: { getElementById: id => nodi[id] || (nodi[id] = nodo()), querySelector: () => nodo(), querySelectorAll: () => [] },
    fetch: async url => {
      const f = url.split('?')[0], nome = f.replace(/^dati\//, '');
      if (nome in dati) {
        const v = dati[nome];
        return v === null ? { ok: false, status: 404 } : { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(v)) };
      }
      // qui il lucchetto è già aperto (lucchetto.js apri, nel workflow): l'app legge le copie in chiaro
      if (nome === 'lucchetto.json') return { ok: false, status: 404 };
      const p = path.join(repo, f);
      if (!fs.existsSync(p)) return { ok: false, status: 404 };
      const testo = fs.readFileSync(p, 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(testo) };
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  // il consiglio: undici e panchina della prossima giornata per ognuno dei cinque moduli,
  // solo prima della scadenza (dopo, resta l'ultimo salvato)
  vm.runInContext(codice + '\n;globalThis.__pronto = () => !!D && mia.length > 0;' +
                  'globalThis.__avvisi = () => avvisi(prossima());' +
                  'globalThis.__consiglio = () => { const g = prossima(), sc = scadenza(g); if (!sc || oggi() >= sc) return null;' +
                  ' const prima = modulo, calcola = () => { const undiciPer = {}, panchinaPer = {};' +
                  ' for (const m of Object.keys(MODULI)) { modulo = m; const u = undici(g);' +
                  ' undiciPer[m] = [].concat(u.P, u.D, u.C, u.A).map(p => p.id); panchinaPer[m] = panchina(g).map(p => p.id); }' +
                  ' return { undiciPer, panchinaPer }; };' +
                  // dal 15/09/2026 anche col calcolo di prima, per il confronto in «Quanto si avvicina Jarvis»
                  ' const nuovo = calcola(); let vecchio = null;' +
                  ' if (D.mod) { CALCOLO_VECCHIO = true; try { vecchio = calcola(); } finally { CALCOLO_VECCHIO = false; } }' +
                  ' modulo = prima; return { giornata: g[0], sa: g[1], undici: nuovo.undiciPer, panchina: nuovo.panchinaPer,' +
                  ' modulo: moduloConsigliato(g),' +
                  ' giocatori: Object.fromEntries(mia.map(p => [p.id, [p.ruolo, statoConsiglio(p, g).s,' +
                  ' !!(D.prob && D.prob.giornata === g[1] && (D.prob.squadre || []).includes(p.club))]])),' +
                  ' undici_vecchio: vecchio && vecchio.undiciPer, panchina_vecchio: vecchio && vecchio.panchinaPer }; };' +
                  'globalThis.__salvati = giornate => { D.consigli = giornate; };', ctx);
  for (let i = 0; i < 100 && !ctx.__pronto(); i++) await new Promise(r => setTimeout(r, 20));
  if (!ctx.__pronto()) throw new Error('l\'app non ha caricato i dati');
  return ctx;
}
async function avvisiDellApp(opzioni) { return (await appSuiDati(opzioni)).__avvisi(); }

/* lo stato di chi è o è stato titolare nel modulo consigliato, dal giro salvato (prima) a quello nuovo (c):
   n conta i passaggi da ok a non ok, per è chi è entrato al suo posto */
function aggiornaStati(prima, c) {
  const vecchi = (prima && prima.stati) || {};
  const undici = x => ((x && x.undici && x.undici[x.modulo]) || []).map(String);
  const ora = undici(c), era = undici(prima), stati = {};
  for (const id of new Set([...Object.keys(vecchi), ...ora])) {
    const v = vecchi[id];
    if (!c.giocatori[id]) continue;                                       // ceduto: non è più in rosa
    const [, s, visto] = c.giocatori[id];
    // le probabili che lo davano in forse (p) sparite per un giro: non è guarito, altrimenti al ritorno riavviserebbe
    if (!visto && s === 'ok' && v && v.s !== 'ok' && v.p) { stati[id] = v; continue; }
    const n = ((v && v.n) || 0) + (s !== 'ok' && (!v || v.s === 'ok') ? 1 : 0);
    stati[id] = { s, n, per: v && !ora.includes(id) && ora.includes(v.per) ? v.per : null, ...(visto ? { p: 1 } : {}) };
  }
  /* chi entra, uno a testa e dello stesso ruolo: prima a chi esce adesso, poi a chi ha perso il sostituto */
  const liberi = ora.filter(id => !era.includes(id) && !Object.values(stati).some(e => e.per === id));
  const senza = Object.keys(stati).filter(id => stati[id].s !== 'ok' && !stati[id].per && !ora.includes(id));
  for (const id of [...senza.filter(id => era.includes(id)), ...senza.filter(id => !era.includes(id) && vecchi[id] && vecchi[id].per)]) {
    const i = liberi.findIndex(x => c.giocatori[x][0] === c.giocatori[id][0]);
    if (i >= 0) stati[id].per = liberi.splice(i, 1)[0];
  }
  return stati;
}

/* l'undici consigliato di una giornata, per «com'è andata»: si sovrascrive a ogni giro
   finché non arriva la scadenza, così resta quello dell'ultimo giro prima */
function salvaConsiglio(file, c, adesso) {
  let reg = {};
  try { reg = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch (e) {}
  reg.giornate = reg.giornate || {};
  const stati = aggiornaStati(reg.giornate[String(c.giornata)], c);
  reg.giornate[String(c.giornata)] = Object.assign({ sa: c.sa, undici: c.undici, panchina: c.panchina, modulo: c.modulo, stati },
    c.undici_vecchio ? { undici_vecchio: c.undici_vecchio, panchina_vecchio: c.panchina_vecchio } : {},
    { salvato: new Date(adesso).toISOString() });
  reg.aggiornato = new Date(adesso).toISOString();
  fs.writeFileSync(file, JSON.stringify(reg));
}

/* le leghe di dati/leghe.json (senza il file: nessuna, si lavora sulla predefinita) */
function leggiLeghe(repo = REPO) {
  try { return JSON.parse(fs.readFileSync(path.join(repo, 'dati', 'leghe.json'), 'utf8')).leghe || []; } catch (e) { return []; }
}
/* un giro per ogni lega: la prima senza prefisso (come prima), le altre col proprio */
async function mainTutte(opzioni = {}) {
  const leghe = leggiLeghe(opzioni.repo || REPO);
  if (leghe.length < 2) return main(opzioni);
  const esiti = [];
  for (const [i, l] of leghe.entries()) {
    try { esiti.push(await main(Object.assign({}, opzioni, { lega: i === 0 ? null : l.id }))); }
    catch (e) { console.log(`[notifiche] lega ${l.id} fallita: ${e.message}`); }
  }
  return esiti;
}

function leggiRegistro(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { inviati: [] }; }
}
/* chiave pubblica delle notifiche: una sola copia, in index.html */
function chiavePubblica(repo = REPO) {
  const m = fs.readFileSync(path.join(repo, 'index.html'), 'utf8').match(/const CHIAVE_PUSH = '([A-Za-z0-9_-]+)'/);
  return m ? m[1] : null;
}
/* l'iscrizione copiata dall'app: JSON con indirizzo e chiavi, altrimenti niente */
function leggiIscrizione(testo) {
  if (!testo) return null;
  try {
    const s = JSON.parse(testo);
    return s && s.endpoint && s.keys && s.keys.p256dh && s.keys.auth ? s : null;
  } catch (e) { return null; }
}
/* impronta dell'iscrizione per il registro, che è pubblico: dice se è cambiata senza rivelarla */
const impronta = s => crypto.createHash('sha256').update(s.endpoint).digest('hex').slice(0, 12);

function opzioniPush(messaggio, { chiave, pubblica }) {
  return { vapidDetails: { subject: APP, publicKey: pubblica, privateKey: chiave },
           TTL: 24 * 3600, urgency: messaggio.livello === 'urgente' ? 'high' : 'normal' };
}
async function spedisciPush(iscrizione, messaggio, chiavi) {
  const webpush = require('web-push');                  // installato dal workflow solo per questo passo
  return webpush.sendNotification(iscrizione, JSON.stringify(messaggio), opzioniPush(messaggio, chiavi));
}

async function main({ iscrizione = process.env.PUSH_ISCRIZIONE,
                      chiave = process.env.PUSH_CHIAVE, prova = process.env.PROVA_NOTIFICHE === 'true',
                      spedisci = spedisciPush, adesso = Date.now(),
                      registro = REGISTRO, consigli, repo = REPO, dati = {}, lega = null } = {}) {
  const app = await appSuiDati({ repo, adesso, dati, lega });
  /* più leghe (07/10/2026): ogni lega ha i suoi consigli nella sua cartella e i suoi codici d'avviso
     (prefisso «<lega>:»), così un avviso uguale in due leghe non si perde; il titolo dice quale */
  const cfg = lega ? leggiLeghe(repo).find(l => l.id === lega) : null;
  // prima il consiglio con gli stati aggiornati, poi gli avvisi: se l'invio fallisce restano nel file
  const file = consigli || path.join(path.dirname(registro), cfg && cfg.cartella ? cfg.cartella : '', 'consigli.json');
  const c = app.__consiglio();
  if (c) salvaConsiglio(file, c, adesso);
  try { const { giornate } = JSON.parse(fs.readFileSync(file, 'utf8')); if (giornate) app.__salvati(giornate); } catch (e) {}
  const lista = app.__avvisi().map(a => lega ? Object.assign({}, a, { id: lega + ':' + a.id, titolo: (cfg ? cfg.nome : lega) + ' · ' + a.titolo }) : a);
  const reg = leggiRegistro(registro), gia = new Set(reg.inviati || []);
  let nuovi = lista.filter(a => !gia.has(a.id));
  if (prova) nuovi.unshift({ id: 'prova-' + new Date(adesso).toISOString(), livello: 'info', titolo: 'Notifica di prova',
                             testo: 'Le notifiche funzionano. Toccala: si apre Jarvis.' });
  nuovi = nuovi.slice(0, MASSIMO);

  const sub = leggiIscrizione(iscrizione), pubblica = chiavePubblica(repo);
  if (iscrizione && !sub) console.log('[notifiche] PUSH_ISCRIZIONE non è un\'iscrizione valida.');
  const daJarvis = !!(sub && chiave && pubblica) && reg.push_scaduta !== impronta(sub);
  if (!daJarvis) {
    console.log(`[notifiche] nessun canale impostato: ${nuovi.length} avvisi nuovi non inviati.`);
    return { inviati: [], nuovi, daJarvis: 0 };
  }

  const fatti = [];
  let scaduta = false;
  for (const a of nuovi) {
    if (scaduta) break;
    try {
      await spedisci(sub, { id: a.id, livello: a.livello, titolo: a.titolo, testo: a.testo }, { chiave, pubblica });
      fatti.push(a.id);
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) scaduta = true;
      else console.log(`[notifiche] notifica di Jarvis non inviata (${e.statusCode || e.message}): riprovo al prossimo giro.`);
    }
  }
  /* iscrizione chiusa: la si segna per non riprovarla a ogni giro e lo si dice una volta sola */
  if (scaduta) {
    reg.push_scaduta = impronta(sub);
    console.log("::warning::Jarvis: l'iPhone ha chiuso l'iscrizione alle notifiche. Apri Jarvis → campanella → «Attiva le notifiche» e aggiorna il Secret PUSH_ISCRIZIONE.");
  }
  if (fatti.length || scaduta) {
    reg.inviati = [...(reg.inviati || []), ...fatti].slice(-500);
    reg.aggiornato = new Date(adesso).toISOString();
    fs.writeFileSync(registro, JSON.stringify(reg));
  }
  console.log(`[notifiche] inviate ${fatti.length} su ${nuovi.length} nuove.`);
  return { inviati: fatti, nuovi, daJarvis: fatti.length };
}

if (require.main === module) {
  // le notifiche non devono mai far fallire il giro: i dati vanno salvati comunque
  mainTutte().catch(e => console.log('[notifiche] fallito:', e.message));
}
module.exports = { avvisiDellApp, appSuiDati, main, mainTutte, MASSIMO, opzioniPush, chiavePubblica, leggiIscrizione, aggiornaStati };
