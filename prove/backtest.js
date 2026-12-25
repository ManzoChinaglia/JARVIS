// Backtest senza fuga di informazione: per ogni giornata già giocata Jarvis consiglia con i soli dati che aveva
// prima del primo calcio d'inizio, poi si contano i punti veri. Serve a confrontare due versioni del calcolo.
// Uso:  node prove/backtest.js <cartella epoca> <uscita.json> [index.html]   misura una versione
//       node prove/backtest.js --confronta <oggi.json> <candidato.json>      differenza, con l'incertezza
//       node prove/backtest.js --prova                                       le verifiche
// Cartella epoca: indice.json = {giornate: {"5": {taglio}}} e per ogni giornata di Serie A <k>/ i file di prima del taglio.
// Da dati/ di oggi vengono solo leghe.json, le rose (base.json, senza le statistiche) e, a scelte fatte, voti e gol di k.
process.env.TZ = 'Europe/Rome';
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const REPO = path.join(__dirname, '..'), INDEX = path.join(REPO, 'index.html');
const MODULI = ['4-3-3', '4-4-2', '4-5-1', '3-5-2', '3-4-3', '5-3-2', '5-4-1'];
const EPOCA = ['modello', 'squadre', 'statistiche', 'infortuni', 'titolari', 'listone', 'titolari-storico', 'voti', 'quote', 'orari'];
const leggi = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const dati = f => leggi(path.join(REPO, 'dati', f));
const media = a => a.reduce((s, x) => s + x, 0) / a.length;

// l'app in vm: finto DOM, orologio fermo a `ora`, e come rete solo i file di `file` (il resto 404)
async function avvia(lega, file, ora, html) {
  const codice = [...fs.readFileSync(html, 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
  const RealDate = Date;
  class FD extends RealDate { constructor(...a) { a.length ? super(...a) : super(ora); } static now() { return ora; } }
  const el = {};
  const nodo = id => el[id] || (el[id] = { id, textContent: '', innerHTML: '', value: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, addEventListener() {}, click() {}, focus() {}, blur() {} });
  const fetch = async url => {
    const v = file[url.split('?')[0].replace(/^dati\//, '')];
    return v ? { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(v)) } : { ok: false, status: 404 };
  };
  const ctx = { Date: FD, console, URLSearchParams, Promise, Object, String, Math, Set, JSON, setInterval() {}, setTimeout: () => 0, clearTimeout() {},
    requestIdleCallback: f => { f(); return 0; }, localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    location: { search: '?lega=' + lega, host: 'x', pathname: '/JARVIS/' }, document: { getElementById: nodo, querySelector: () => nodo('_q'), querySelectorAll: () => [] },
    fetch, Response, TextDecoder, TextEncoder, atob, btoa, crypto: require('crypto').webcrypto };
  ctx.window = ctx;
  vm.createContext(ctx); vm.runInContext(codice, ctx);
  await new Promise(r => setTimeout(r, 80));
  return { ev: s => vm.runInContext(s, ctx), fetch };
}

// l'app com'era un'ora prima del taglio della giornata k: un file che manca o che sa già di k ferma tutto
async function avviaEpoca(epoca, k, lega, regime, html = INDEX) {
  const file = {};
  for (const n of EPOCA) {
    try { file[n + '.json'] = leggi(path.join(epoca, String(k), n + '.json')); }
    catch (e) { throw new Error(`${n}.json mancante o illeggibile nella cartella epoca, giornata ${k}`); }
  }
  const fuga = n => new Error(`${n}.json dell'epoca, giornata ${k}: contiene già dati di quella giornata o successive`);
  if (Object.keys(file['voti.json'].giornate).some(g => +g >= k)) throw fuga('voti');
  if (Object.entries(file['orari.json'].giornate).some(([g, o]) => +g >= k && (o.partite || []).some(m => m[3] != null || m[4] != null))) throw fuga('orari');
  if (regime === 'senza') delete file['titolari.json'];
  const leghe = dati('leghe.json'), nome = leghe.leghe.find(l => l.id === lega).cartella + 'base.json', base = dati(nome);
  base.p.forEach(a => a.fill(0, 6, 10));   // quotazione, partite, MV e FM di oggi: valgono solo le statistiche d'epoca
  Object.assign(file, { 'leghe.json': leghe, [nome]: base });
  const app = await avvia(lega, file, new Date(leggi(path.join(epoca, 'indice.json')).giornate[k].taglio).getTime() - 3600000, html);
  // l'app cattura i suoi errori d'avvio e li scrive in pagina: senza questo controllo si misurerebbe un'app a metà
  if (!app.ev(`D && D.st_v !== undefined && !document.querySelector('main').innerHTML.includes('class="errore"')`))
    throw new Error(`l'app non parte o scarta statistiche.json, giornata ${k}`);
  return app;
}

// mette nell'app i voti e i gol veri della giornata k
function metti(app, k, voti, orario) {
  app.ev(`D.voti = Object.assign({}, D.voti, {${k}: ${JSON.stringify(voti)}}); D.orari = Object.assign({}, D.orari, {${k}: ${JSON.stringify(orario)}})`);
}

// 5 cambi, pari ruolo, primo della panchina con voto, modificatore; il voto (col portiere imbattuto) è quello dell'app
function punteggioReale(app, xi, panca, sa) {
  const tutti = app.ev('players'), chi = id => tutti.find(p => p.id === id), voto = p => app.ev('votoDi')(p, sa);
  const titolari = xi.map(chi), riserve = panca.map(chi), usati = new Set(), finali = [];
  let cambi = 0, tot = 0, vuoti = 0;
  titolari.forEach(p => {
    let q = p;
    if (!voto(q)) {
      q = cambi < 5 ? riserve.find(x => x.ruolo === p.ruolo && !usati.has(x.id) && voto(x)) : null;
      if (!q) { vuoti++; return; }
      usati.add(q.id); cambi++;
    }
    const v = voto(q);
    tot += v[1]; finali.push({ r: q.ruolo, voto: v[0] });
  });
  const dif = finali.filter(x => x.r === 'D').map(x => x.voto).sort((a, b) => b - a), por = finali.find(x => x.r === 'P');
  const mod = por && dif.length >= 3 && titolari.filter(p => p.ruolo === 'D').length >= 4
    ? app.ev('bonusModificatore')((por.voto + dif[0] + dif[1] + dif[2]) / 4) : 0;
  return { tot: tot + mod, fp: tot, mod, vuoti, cambi };
}

async function misura(epoca, { html = INDEX, squadre, veri = { voti: dati('voti.json').giornate, orari: dati('orari.json').giornate } } = {}) {
  const giornate = Object.keys(leggi(path.join(epoca, 'indice.json')).giornate).map(Number).sort((a, b) => a - b);
  const righe = [], scelte = [];
  for (const lega of ['bf', 'qi']) {
    const base = dati(dati('leghe.json').leghe.find(l => l.id === lega).cartella + 'base.json');
    const nomi = [...new Set(base.p.map(a => a[4]).filter(Boolean))].sort();
    for (const regime of ['con', 'senza']) {
      for (const sa of giornate.filter(k => base.g.some(g => g[1] === k))) {
        if (!veri.voti[sa] || !veri.orari[sa]) throw new Error(`voti o orari veri mancanti in dati/, giornata ${sa}`);
        const app = await avviaEpoca(epoca, sa, lega, regime, html), g = app.ev('D.g').find(x => x[1] === sa);
        // prima tutte le scelte di tutte le squadre...
        const fatte = nomi.map((nome, i) => ({ team: i + 1, nome })).filter(t => !squadre || squadre.includes(t.team)).map(({ team, nome }) => {
          app.ev(`mia = players.filter(p=>p.team===${JSON.stringify(nome)})`);
          const s = { lega, regime, sa, team, cons: app.ev('moduloConsigliato')(g), moduli: {} };
          for (const m of MODULI) {
            app.ev(`modulo = ${JSON.stringify(m)}`);   // la panchina dell'app lavora col modulo scelto
            const u = app.ev('undiciDi')(app.ev('mia'), g, m);
            s.moduli[m] = { xi: [].concat(u.P, u.D, u.C, u.A).map(p => p.id), panca: app.ev('panchina')(g).map(p => p.id) };
          }
          return s;
        });
        // ...solo dopo i voti e i gol veri
        metti(app, sa, veri.voti[sa], veri.orari[sa]);
        for (const s of fatte) {
          const r = { lega, regime, sa, team: s.team, cons: s.cons };
          for (const m of MODULI) r[m] = punteggioReale(app, s.moduli[m].xi, s.moduli[m].panca, sa).tot;
          r.reale = r[s.cons];
          righe.push(r); scelte.push(s);
        }
      }
    }
  }
  if (!righe.length) throw new Error('nessuna giornata dell\'epoca è nel calendario delle leghe');
  return { righe, scelte };
}

// t di Student al 95% (due code), da 1 a 30 gradi di libertà
const T95 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131,
  2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042];

// differenze a coppie candidato − oggi; l'unità è la giornata (le squadre della stessa giornata non sono indipendenti)
function confronta(A, B) {
  const chiave = r => [r.lega, r.regime, r.sa, r.team].join('|'), oggi = new Map(A.map(r => [chiave(r), r]));
  if (oggi.size !== A.length || new Set(B.map(chiave)).size !== B.length || A.length !== B.length || !B.every(r => oggi.has(chiave(r))))
    throw new Error('chiavi (lega, regime, giornata, squadra) diverse o doppie fra i due file: niente confronto');
  const d = B.map(r => { const a = oggi.get(chiave(r));
    return { lega: r.lega, regime: r.regime, sa: r.sa, consigliato: r.reale - a.reale, parita: media(MODULI.map(m => r[m] - a[m])) }; });
  const perGiornata = (righe, tipo) => [...new Set(righe.map(x => x.sa))].sort((a, b) => a - b)
    .map(sa => [sa, media(righe.filter(x => x.sa === sa).map(x => x[tipo]))]);
  const voci = [], giornate = {};
  for (const regime of [...new Set(d.map(x => x.regime))]) {
    const R = d.filter(x => x.regime === regime);
    giornate[regime] = { consigliato: perGiornata(R, 'consigliato'), parita: perGiornata(R, 'parita') };
    for (const lega of ['tutte', ...new Set(R.map(x => x.lega))]) {
      const L = R.filter(x => lega === 'tutte' || x.lega === lega);
      for (const tipo of ['consigliato', 'parita']) {
        const g = perGiornata(L, tipo).map(x => x[1]), k = g.length, diff = media(g);
        // ponytail: oltre 30 gradi si tiene il valore di 30 (2,042), intervallo appena più largo
        const h = k > 1 ? T95[Math.min(k - 1, T95.length) - 1] * Math.sqrt(g.reduce((s, x) => s + (x - diff) ** 2, 0) / (k - 1) / k) : null;
        const lo = h === null ? null : diff - h, hi = h === null ? null : diff + h;
        const meglio = L.filter(x => x[tipo] > 1e-9).length, peggio = L.filter(x => x[tipo] < -1e-9).length;
        voci.push({ regime, lega, tipo, k, diff, lo, hi, meglio, peggio, uguali: L.length - meglio - peggio,
          giudizio: lo > 1e-9 ? 'migliora' : h !== null && hi < -1e-9 ? 'peggiora' : 'non distinguibile' });
      }
    }
  }
  return { voci, giornate };
}

function fuoriDalRepo(file) {
  const dir = path.dirname(path.resolve(file));
  if (!fs.existsSync(dir)) throw new Error('la cartella dell\'uscita non esiste');
  const rel = path.relative(fs.realpathSync.native(REPO), path.join(fs.realpathSync.native(dir), path.basename(file)));
  if (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel))
    throw new Error('l\'uscita sta dentro il repository: scegli una cartella fuori');
}

async function principale([primo, secondo, terzo]) {
  if (primo === '--prova') return prova();
  if (primo === '--confronta') {
    const { voci, giornate } = confronta(leggi(secondo), leggi(terzo)), n = x => (x > 0 ? '+' : '') + x.toFixed(2);
    const nome = { consigliato: 'consigliato', parita: 'a parità di modulo' };
    voci.forEach(v => console.log(`${v.regime}/${v.lega}`.padEnd(12), nome[v.tipo].padEnd(19), `K=${v.k} diff=${n(v.diff)}`,
      v.lo === null ? 'intervallo non calcolabile (K=1)' : `[${n(v.lo)}, ${n(v.hi)}]`, `meglio/peggio/uguali=${v.meglio}/${v.peggio}/${v.uguali}`, v.giudizio));
    for (const [regime, g] of Object.entries(giornate))
      for (const [tipo, righe] of Object.entries(g)) console.log(`${regime}, ${nome[tipo]}, per giornata:`, righe.map(([sa, x]) => sa + ':' + n(x)).join(' '));
    return;
  }
  if (!primo || !secondo) throw new Error('uso: node prove/backtest.js <cartella epoca> <uscita.json> [index.html] | --confronta <oggi> <candidato> | --prova');
  fuoriDalRepo(secondo);
  const { righe } = await misura(primo, { html: terzo });
  fs.writeFileSync(secondo, JSON.stringify(righe));
  const agg = {};
  righe.forEach(r => { const k = r.lega + '/' + r.regime; (agg[k] = agg[k] || []).push(r); });
  for (const [k, v] of Object.entries(agg)) {
    console.log(k, 'n=' + v.length, 'consigliato=' + media(v.map(r => r.reale)).toFixed(2),
      MODULI.map(x => x + ':' + media(v.map(r => r[x])).toFixed(1)).join(' '));
  }
}

/* ---------- le verifiche ---------- */
async function prova() {
  let esiti = 0, falliti = 0;
  const verifica = (nome, cond, dettaglio) => {
    esiti++; if (!cond) falliti++;
    console.log((cond ? '  ok   ' : '  NO   ') + nome + (dettaglio !== undefined ? '  →  ' + dettaglio : ''));
  };
  const errore = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
  const caso = async (nome, f) => { try { await f(); } catch (e) { verifica(nome, false, e.stack.split('\n').slice(0, 2).join(' ')); } };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'backtest-'));
  const copia = x => JSON.parse(JSON.stringify(x));
  const K = 16;
  const veri = { voti: dati('voti.json').giornate, orari: dati('orari.json').giornate };

  // l'epoca finta per K: i file di oggi senza voti e gol da K in poi, le probabili d'epoca dallo storico
  const epocaFinta = (nome, cambia = {}) => {
    const radice = path.join(tmp, nome), dir = path.join(radice, String(K));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(radice, 'indice.json'), JSON.stringify({ giornate: { [K]: { taglio: veri.orari[K].inizio } } }));
    const f = Object.fromEntries(EPOCA.map(n => [n, dati(n + '.json')]));
    f.voti.giornate = Object.fromEntries(Object.entries(f.voti.giornate).filter(([g]) => +g < K));
    Object.entries(f.orari.giornate).forEach(([g, o]) => { if (+g >= K) (o.partite || []).forEach(m => { if (m.length >= 5) m[3] = m[4] = null; }); });
    const s = f['titolari-storico'].giornate[K];
    f.titolari = { aggiornato: veri.orari[K].inizio, giornata: K, squadre: s.squadre, titolari: s.t, panchina: s.p, indisponibili: {} };
    Object.entries(cambia).forEach(([n, fn]) => fn(f[n]));
    EPOCA.forEach(n => fs.writeFileSync(path.join(dir, n + '.json'), JSON.stringify(f[n])));
    return radice;
  };
  const epoca = epocaFinta('buona');
  const poche = { squadre: [1, 2] };
  let primo;

  await caso('1 fuga', async () => {
    primo = await misura(epoca, poche);
    const altri = copia(veri);
    Object.values(altri.voti[K]).forEach(v => { v[0] = 10 - v[0]; v[1] = 12 - v[1]; });
    altri.orari[K].partite.forEach(m => { m[3] = 3; m[4] = 3; });
    const dopo = await misura(epoca, Object.assign({ veri: altri }, poche));
    verifica('1 giro: due leghe, due regimi, due squadre', primo.righe.length === 8, primo.righe.length);
    verifica('1 voti e gol veri cambiati: modulo, undici e panchina identici', JSON.stringify(dopo.scelte) === JSON.stringify(primo.scelte) && primo.scelte.length === 8);
    verifica('1 ...e cambiano i punti', dopo.righe.some((r, i) => r.reale !== primo.righe[i].reale));
    for (const [n, fn] of [['voti', f => { f.giornate[K] = veri.voti[K]; }], ['orari', f => { f.giornate[K] = veri.orari[K]; }]]) {
      const m = await errore(() => misura(epocaFinta('fuga-' + n, { [n]: fn }), poche));
      verifica('1 epoca con ' + n + ' di k → errore', m.includes(n + '.json') && m.includes(String(K)), m);
    }
    const tolto = Object.keys(dati('statistiche.json').giocatori).find(id => dati('base.json').p.some(a => String(a[0]) === id));
    const app = await avviaEpoca(epocaFinta('senza-uno', { statistiche: f => { delete f.giocatori[tolto]; } }), K, 'bf', 'con');
    const p = app.ev(`players.find(p=>p.id===${tolto})`);
    verifica('1 chi manca nelle statistiche d\'epoca non prende quelle di base.json di oggi', !p.pgv && !p.mv && !p.fm && !p.quot, [p.pgv, p.mv, p.fm, p.quot].join('/'));
  });

  await caso('2 file mancante', async () => {
    for (const n of ['modello', 'titolari']) {
      const e = epocaFinta('manca-' + n); fs.unlinkSync(path.join(e, String(K), n + '.json'));
      const m = await errore(() => misura(e, poche));
      verifica('2 manca ' + n + '.json → errore con file e giornata', m.includes(n + '.json') && m.includes('giornata ' + K) && !m.includes(tmp), m);
    }
  });

  await caso('2 app rotta', async () => {
    const rotta = path.join(tmp, 'rotta.html');
    fs.writeFileSync(rotta, fs.readFileSync(INDEX, 'utf8').replace('function stimaVoti(){', "function stimaVoti(){ throw new Error('rotta');"));
    const m = await errore(() => misura(epoca, Object.assign({ html: rotta }, poche)));
    verifica('2 una versione che si rompe all\'avvio → errore, non numeri a metà', m.includes('giornata ' + K), m);
  });

  await caso('3 fuori elenco', async () => {
    const app = await avviaEpoca(epoca, K, 'bf', 'con');
    for (const n of ['lega.json', 'consigli.json', 'formazioni.json', 'news.json', 'lucchetto.json', 'qi/base.json']) {
      const r = await app.fetch('dati/' + n + '?cb=1');
      verifica('3 ' + n + ' → 404', r.status === 404, r.status);
    }
    const senza = await avviaEpoca(epoca, K, 'bf', 'senza');
    verifica('3 regime senza: titolari.json assente', app.ev('!!D.prob') && !senza.ev('D.prob'));
  });

  await caso('4 portiere', async () => {
    const app = await avviaEpoca(epoca, K, 'bf', 'con');
    const p = app.ev(`players.find(p=>p.ruolo==='P' && D.orari[${K}].partite.some(m=>m[0]===p.club || m[1]===p.club))`);
    const punti = (subiti, conVoto) => {
      const o = copia(veri.orari[K]);
      o.partite.forEach(m => { if (m[0] === p.club) m[4] = subiti; if (m[1] === p.club) m[3] = subiti; });
      metti(app, K, conVoto ? { [p.id]: [6, 6] } : {}, o);
      return punteggioReale(app, [p.id], [], K).tot;
    };
    verifica('4 imbattuto: un punto in più che col gol subito', punti(0, true) === 7 && punti(1, true) === 6, punti(0, true) + '/' + punti(1, true));
    verifica('4 senza voto niente punto', punti(0, false) === 0 && punti(1, false) === 0);
  });

  await caso('5 rinviata', async () => {
    const app = await avviaEpoca(epoca, K, 'bf', 'con');
    const [a, b, c] = app.ev(`(()=>{const d=players.filter(p=>p.ruolo==='D'), a=d[0], c=d.find(p=>p.club!==a.club), b=d.find(p=>p.club!==a.club && p.id!==c.id); return [a,b,c]})()`);
    metti(app, K, { [b.id]: [6, 6.5] }, veri.orari[K]);
    verifica('5 senza voto entra la panchina', punteggioReale(app, [a.id], [b.id], K).tot === 6.5);
    verifica('5 nessuno in panchina → 0', punteggioReale(app, [a.id], [c.id], K).tot === 0);
    const vuoti = copia(veri); vuoti.voti[K] = {};
    const r = (await misura(epoca, Object.assign({ veri: vuoti }, poche))).righe;
    verifica('5 giornata senza voti: tutti 0, nessun NaN', r.length === 8 && r.every(x => x.reale === 0 && MODULI.every(m => x[m] === 0)) && !/null|NaN/.test(JSON.stringify(r)));
  });

  const riga = (sa, team, reale, lega = 'bf') => Object.assign({ lega, regime: 'con', sa, team, cons: '4-3-3', reale }, Object.fromEntries(MODULI.map(m => [m, reale])));
  await caso('6 confronto', () => {
    const A = [riga(6, 1, 70), riga(6, 2, 65), riga(7, 1, 60), riga(7, 2, 80), riga(8, 1, 75), riga(8, 2, 66)];
    const uno = confronta(A, copia(A)).voci;
    verifica('6 con se stesso: 0, [0, 0], non distinguibile', uno.length > 0 && uno.every(v => v.diff === 0 && v.lo === 0 && v.hi === 0 && v.giudizio === 'non distinguibile'));
    const B = [riga(6, 1, 71), riga(6, 2, 66), riga(7, 1, 62), riga(7, 2, 82), riga(8, 1, 78), riga(8, 2, 69)];
    const v = confronta(A, B).voci[0];
    // medie di giornata 1, 2, 3: media 2, errore 1/√3, t(2) = 4,303
    verifica('6 media, intervallo e conteggi', v.k === 3 && v.diff === 2 && Math.abs(v.lo + 0.484) < 0.001 && Math.abs(v.hi - 4.484) < 0.001 && v.meglio === 6 && v.peggio === 0, JSON.stringify(v));
    const tanti = a => [].concat(...Array.from({ length: 10 }, (_, i) => a.map(r => Object.assign({}, r, { team: r.team + 100 * i }))));
    const w = confronta(tanti(A), tanti(B)).voci[0];
    verifica('6 dieci volte le stesse squadre non stringono l\'intervallo', w.k === 3 && Math.abs(w.lo - v.lo) < 1e-9 && Math.abs(w.hi - v.hi) < 1e-9);
    const s = confronta(A, A.map(r => Object.assign({}, r, riga(r.sa, r.team, r.reale + 5)))).voci[0];
    const g = confronta(B, A).voci[0];
    verifica('6 migliora e peggiora', s.giudizio === 'migliora' && g.diff === -2 && confronta(B, A.map(r => riga(r.sa, r.team, r.reale - 9))).voci[0].giudizio === 'peggiora', s.giudizio);
    const q = confronta(A.concat(A.map(r => riga(r.sa, r.team, r.reale, 'qi'))), B.concat(A.map(r => riga(r.sa, r.team, r.reale, 'qi'))));
    verifica('6 voci: per regime e per lega, consigliato e a parità di modulo', q.voci.length === 6 && q.voci[0].diff === 1 && q.voci.filter(x => x.lega === 'qi').every(x => x.diff === 0), q.voci.length);
  });

  await caso('7 chiavi', async () => {
    const A = [riga(6, 1, 70), riga(7, 1, 60)];
    for (const [nome, B] of [['una in meno', [A[0]]], ['una in più', A.concat(riga(8, 1, 50))], ['una diversa', [A[0], riga(7, 2, 60)]], ['una doppia', [A[0], A[0]]]]) {
      const m = await errore(() => confronta(A, B));
      verifica('7 ' + nome + ' → errore', /chiav/.test(m), m);
    }
  });

  await caso('8 memorie', async () => {
    const due = await misura(epoca, poche);
    verifica('8 due giri, stesso file byte per byte', JSON.stringify(due.righe) === JSON.stringify(primo.righe));
    const solo = await misura(epoca, { squadre: [2] });
    verifica('8 una squadra da sola = la stessa dopo un\'altra', JSON.stringify(solo.righe) === JSON.stringify(primo.righe.filter(r => r.team === 2)));
  });

  await caso('uscita', async () => {
    for (const f of ['fuga.json', 'prove/fuga.json']) {
      const m = await errore(() => fuoriDalRepo(path.join(REPO, f)));
      verifica('uscita dentro il repository (' + f + ') → errore', /repository/.test(m) && !m.includes(REPO), m);
    }
    verifica('uscita fuori dal repository va bene', !(await errore(() => fuoriDalRepo(path.join(tmp, 'u.json')))));
    const testo = JSON.stringify(primo.righe), nomi = new Set(dati('base.json').p.map(a => a[4]).filter(Boolean));
    verifica('uscita senza nomi di squadre né percorsi', ![...nomi].some(n => testo.includes(n)) && !testo.includes(os.userInfo().username));
  });

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('\n' + (esiti - falliti) + '/' + esiti + ' verifiche superate');
  process.exit(falliti ? 1 : 0);
}

principale(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
