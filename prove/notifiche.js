// Prova di scripts/notifiche.js con un Web Push finto e dati controllati.
// Uso: node prove/notifiche.js
process.env.TZ = 'Europe/Rome';
const fs = require('fs'), os = require('os'), path = require('path');
const REPO = process.argv[2] || path.join(__dirname, '..');
const { main, MASSIMO, opzioniPush, chiavePubblica, aggiornaStati } = require(path.join(REPO, 'scripts', 'notifiche.js'));

let esiti = 0, falliti = 0;
function verifica(nome, cond, dettaglio) {
  esiti++;
  if (!cond) falliti++;
  console.log((cond ? '  ok   ' : '  NO   ') + nome + (dettaglio !== undefined ? '  →  ' + dettaglio : ''));
}

const base = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'base.json'), 'utf8'));
const orari = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'orari.json'), 'utf8'));
const miei = base.p.filter(a => a[4] === base.me);
const venerdi = new Date('2026-09-18T10:00:00+02:00').getTime();   // scadenza alle 20:30
const fuori = (quanti) => {
  const indisponibili = {};
  miei.slice(0, quanti).forEach(a => { indisponibili[a[0]] = { motivo: 'Infortunato' }; });
  return { aggiornato: '2026-09-18T07:00:00+00:00', giornata: 5, squadre: [], titolari: {}, panchina: {}, indisponibili };
};
const dati = q => ({ 'titolari.json': fuori(q), 'infortuni.json': null, 'squadre.json': null, 'statistiche.json': null,
                     'orari.json': { ...orari, aggiornato: '2026-09-18T07:00:00+00:00' } });
const iscr = e => JSON.stringify({ endpoint: 'https://web.push.apple.com/' + e, expirationTime: null,
                                   keys: { p256dh: 'chiave-p256dh', auth: 'chiave-auth' } });
function pushFinto(errore) {
  const spediti = [];
  const spedisci = async (sub, m, chiavi) => {
    if (errore === 'rete') throw new Error('rete assente');
    if (errore) { const e = new Error('rifiutata'); e.statusCode = errore; throw e; }
    spediti.push({ sub, ...m, chiavi });
  };
  return { spediti, spedisci };
}
/* esegue main() raccogliendo le righe di log */
async function conLog(opzioni) {
  const righe = [], vero = console.log;
  console.log = (...a) => righe.push(a.join(' '));
  try { return { r: await main(opzioni), righe }; } finally { console.log = vero; }
}

(async () => {
  const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'notifiche-'));
  const registro = path.join(cartella, 'notifiche.json');
  const canali = (p, altro = {}) => ({ iscrizione: iscr('uno'), chiave: 'chiave-privata', spedisci: p.spedisci, registro, ...altro });

  console.log('\n1. Notifiche di Jarvis non attive');
  let p = pushFinto();
  let r = await main({ ...canali(p, { iscrizione: '' }), adesso: venerdi, dati: dati(1) });
  verifica('senza iscrizione non invia niente', p.spediti.length === 0 && r.nuovi.length > 0, r.nuovi.length + ' avvisi in attesa');
  verifica('e non segna niente', !fs.existsSync(registro));
  r = await main({ ...canali(p, { chiave: '' }), adesso: venerdi, dati: dati(1) });
  verifica('senza chiave privata: non invia e non segna', p.spediti.length === 0 && !fs.existsSync(registro));
  r = await main({ ...canali(p, { iscrizione: 'incollata male' }), adesso: venerdi, dati: dati(1) });
  verifica('iscrizione incollata male: non invia e non segna', p.spediti.length === 0 && r.inviati.length === 0 && !fs.existsSync(registro));

  console.log('\n2. Primo giro con l\'iscrizione');
  p = pushFinto();
  r = await main({ ...canali(p), adesso: venerdi, dati: dati(1) });
  verifica('invia gli avvisi da Jarvis', p.spediti.length > 0 && p.spediti.length === r.nuovi.length && r.daJarvis === p.spediti.length,
           p.spediti.map(x => x.titolo).join(' | '));
  verifica('chiave pubblica presa dall\'app, privata dai Secrets', p.spediti.every(x => x.chiavi.chiave === 'chiave-privata'
           && /^B[A-Za-z0-9_-]{86}$/.test(x.chiavi.pubblica) && x.sub.endpoint.endsWith('/uno')));
  const scad = p.spediti.find(x => /^Formazione entro/.test(x.titolo));
  verifica('scadenza del giorno con livello urgente', scad && scad.livello === 'urgente');
  verifica('tuo giocatore fuori', p.spediti.some(x => x.titolo === miei[0][1] + ' non gioca'));
  const testoReg = fs.readFileSync(registro, 'utf8');
  verifica('registro con i soli codici, senza segreti', JSON.parse(testoReg).inviati.length === p.spediti.length
           && !/chiave-privata|web\.push\.apple\.com|chiave-auth/.test(testoReg));

  console.log('\n3. Giro successivo');
  p = pushFinto();
  r = await main({ ...canali(p), adesso: venerdi + 3600000, dati: dati(1) });
  verifica('niente doppioni', p.spediti.length === 0, r.nuovi.length + ' nuovi');
  p = pushFinto();
  await main({ ...canali(p), adesso: new Date('2026-09-18T18:30:00+02:00').getTime(), dati: dati(1) });
  verifica('sotto le 3 ore arriva l\'ultima chiamata', p.spediti.some(x => /^Ultima chiamata/.test(x.titolo)), p.spediti.map(x => x.titolo).join(' | '));

  console.log('\n4. Limiti ed errori');
  fs.rmSync(registro, { force: true });
  p = pushFinto();
  await main({ ...canali(p), adesso: venerdi, dati: dati(10) });
  verifica(`mai più di ${MASSIMO} per giro`, p.spediti.length === MASSIMO, p.spediti.length);
  fs.rmSync(registro, { force: true });
  p = pushFinto(500);
  r = await main({ ...canali(p), adesso: venerdi, dati: dati(1) });
  verifica('errore del servizio: niente segnato, si riprova al giro dopo', r.inviati.length === 0 && r.nuovi.length > 0 && !fs.existsSync(registro));
  const { righe } = await conLog({ ...canali(p), adesso: venerdi, dati: dati(1) });
  verifica('il log dice che si riprova, senza altri canali', righe.some(x => /riprovo al prossimo giro/.test(x)) && righe.every(x => /^\[notifiche\] /.test(x)), righe[0]);
  p = pushFinto('rete');
  r = await main({ ...canali(p), adesso: venerdi, dati: dati(1) });
  verifica('rete assente: nessun errore, niente segnato, si riprova', r.inviati.length === 0 && !fs.existsSync(registro));

  console.log('\n5. Iscrizione chiusa dall\'iPhone');
  fs.rmSync(registro, { force: true });
  p = pushFinto(410);
  const chiusa = await conLog({ ...canali(p), adesso: venerdi, dati: dati(1) });
  const avviso = chiusa.righe.filter(x => x.startsWith('::warning::'));
  verifica('410: nessun invio e nessun avviso segnato', chiusa.r.inviati.length === 0 && chiusa.r.nuovi.length > 0
           && JSON.parse(fs.readFileSync(registro, 'utf8')).inviati.length === 0);
  verifica('una sola riga di annotazione per GitHub Actions', avviso.length === 1 && /Secret PUSH_ISCRIZIONE/.test(avviso[0]) && chiusa.righe.length === 2, chiusa.righe.length + ' righe');
  const testoScad = fs.readFileSync(registro, 'utf8');
  verifica('nel registro solo un\'impronta dell\'iscrizione', /"push_scaduta":"[0-9a-f]{12}"/.test(testoScad) && !/web\.push/.test(testoScad));
  fs.rmSync(registro, { force: true });
  r = await main({ ...canali(pushFinto(404)), adesso: venerdi, dati: dati(1) });
  verifica('anche con 404 l\'iscrizione si segna scaduta', /"push_scaduta"/.test(fs.readFileSync(registro, 'utf8')) && r.inviati.length === 0);
  fs.rmSync(registro, { force: true });
  await main({ ...canali(pushFinto(410)), adesso: venerdi, dati: dati(1) });
  let chiamate = 0;
  const conta = { spedisci: async () => { chiamate++; } };
  const dopo = await conLog({ ...canali(conta), adesso: new Date('2026-09-18T18:30:00+02:00').getTime(), dati: dati(1) });
  verifica('la stessa iscrizione non si riprova: niente invio, niente segnato, «nessun canale»', chiamate === 0 && dopo.r.inviati.length === 0
           && dopo.r.nuovi.length > 0 && dopo.righe.some(x => /nessun canale impostato/.test(x)) && !dopo.righe.some(x => x.startsWith('::warning::')));
  r = await main({ ...canali(conta, { iscrizione: iscr('due') }), prova: true,
                   adesso: new Date('2026-09-18T18:40:00+02:00').getTime(), dati: dati(1) });
  verifica('iscrizione nuova: si torna a Jarvis', chiamate > 0 && chiamate === r.nuovi.length && r.inviati.length === r.nuovi.length, chiamate + ' invii');
  verifica('notifica di prova su richiesta', r.nuovi[0].titolo === 'Notifica di prova');

  console.log('\n5bis. Consiglio salvato prima della scadenza');
  fs.rmSync(registro, { force: true });
  const consigli = path.join(cartella, 'consigli.json');
  fs.rmSync(consigli, { force: true });
  p = pushFinto();
  await main({ ...canali(p, { iscrizione: '' }), adesso: venerdi, dati: dati(1) });
  let cs = JSON.parse(fs.readFileSync(consigli, 'utf8'));
  const c1 = cs.giornate && cs.giornate['1'];
  verifica('undici e panchina per ognuno dei sette moduli, anche senza canali di notifica', c1 && c1.sa === 5
           && Object.keys(c1.undici).length === 7 && Object.values(c1.undici).every(u => u.length === 11) && c1.panchina['3-5-2'].length > 0,
           c1 && Object.keys(c1.undici).join(', '));
  /* più leghe: la seconda ha i suoi consigli nella sua cartella e avvisi con prefisso */
  {
    const tmpQ = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jarvis-qi-'));
    fs.mkdirSync(path.join(tmpQ, 'qi'));
    const r = await main({ iscrizione: '', adesso: Date.parse('2026-10-09T10:00:00Z'), registro: path.join(tmpQ, 'notifiche.json'), lega: 'qi' });
    const f = path.join(tmpQ, 'qi', 'consigli.json');
    const cq = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
    const g = cq && Object.values(cq.giornate || {})[0];
    verifica('seconda lega: consigli in dati/qi/, sette moduli, avvisi col prefisso della lega',
             !!g && Object.keys(g.undici).length === 7 && r.nuovi.every(a => a.id.startsWith('qi:') && a.titolo.startsWith('Fantalega QI')),
             g ? Object.keys(g.undici).join(', ') : 'nessun consiglio salvato');
  }
  verifica('con il modello, anche l\'undici del calcolo di prima (per il confronto)',
           !fs.existsSync(path.join(__dirname, '..', 'dati', 'modello.json'))
           || (c1 && c1.undici_vecchio && c1.undici_vecchio['4-3-3'].length === 11 && c1.panchina_vecchio['4-3-3'].length > 0));
  const primaVolta = c1.salvato;
  await main({ ...canali(p, { iscrizione: '' }), adesso: new Date('2026-09-18T21:00:00+02:00').getTime(), dati: dati(1) });
  cs = JSON.parse(fs.readFileSync(consigli, 'utf8'));
  verifica('dopo la scadenza resta l\'ultimo salvato prima', cs.giornate['1'].salvato === primaVolta);

  console.log('\n5ter. Chi salta o torna in dubbio');
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'salta-'));
    const reg = path.join(dir, 'notifiche.json'), file = path.join(dir, 'consigli.json');
    const nome = id => (base.p.find(a => String(a[0]) === String(id)) || [])[1];
    const ruolo = id => base.p.find(a => String(a[0]) === String(id))[3];
    /* le probabili di Serie A 5: tutti i miei titolari al 90%, con le variazioni del giro */
    const prob = ({ ko = [], dubbi = [], panchina = [], perc = {} } = {}) => {
      const titolari = {}, pan = {}, indisponibili = {}, d = {};
      miei.forEach(a => { titolari[a[0]] = 90; });
      Object.assign(titolari, perc);
      panchina.forEach(id => { delete titolari[id]; pan[id] = 0; });
      ko.forEach(id => { indisponibili[id] = { motivo: 'Infortunato' }; });
      dubbi.forEach(id => { d[id] = 'in forte dubbio'; });
      return { ...dati(0), 'titolari.json': { aggiornato: '2026-09-18T07:00:00+00:00', giornata: 5,
               squadre: [...new Set(miei.map(a => a[2]))], titolari, panchina: pan, indisponibili, dubbi: d } };
    };
    let ora = venerdi;
    const giro = async (mod, errore) => {
      const p = pushFinto(errore);
      await main({ iscrizione: iscr('uno'), chiave: 'k', spedisci: p.spedisci, registro: reg, consigli: file, adesso: ora += 60000, dati: prob(mod) });
      const voce = JSON.parse(fs.readFileSync(file, 'utf8')).giornate['1'];
      return { voce, p, di: id => p.spediti.filter(x => new RegExp('^(salta|dubbio|fuori)-' + id + '-').test(x.id)) };
    };
    const da0 = async () => { fs.rmSync(reg, { force: true }); fs.rmSync(file, { force: true }); ora = venerdi;
      await giro(); return giro(); };      // due giri: il secondo smaltisce gli avvisi generali oltre il tetto
    const undiciDiVoce = v => v.undici[v.modulo].map(String);
    let g0 = await da0();
    const att = undiciDiVoce(g0.voce).filter(id => ruolo(id) === 'A'), x = att[att.length - 1];
    verifica('il consiglio salva modulo e stati dei titolari', !!g0.voce.modulo && undiciDiVoce(g0.voce).every(id => g0.voce.stati[id].s === 'ok' && g0.voce.stati[id].n === 0));

    // 1. in dubbio e tolto nello stesso giro
    let r = await giro({ dubbi: [x], panchina: [x] });
    const entrato = undiciDiVoce(r.voce).find(id => !undiciDiVoce(g0.voce).includes(id) && ruolo(id) === 'A');
    verifica('1. in dubbio e fuori dall\'undici: un avviso solo, con chi entra', !undiciDiVoce(r.voce).includes(x) && !!entrato
             && r.di(x).length === 1 && r.di(x)[0].id === 'salta-' + x + '-5-1' && r.di(x)[0].titolo === nome(x) + ' salta, dentro ' + nome(entrato)
             && r.di(x)[0].testo === 'In forte dubbio.' && r.di(x)[0].livello === 'urgente', JSON.stringify(r.di(x).map(a => [a.id, a.titolo, a.testo])));
    verifica('e nel registro solo codici, senza nomi', !fs.readFileSync(reg, 'utf8').includes(nome(x)));
    r = await giro({ dubbi: [x], panchina: [x] });
    verifica('6. giro ripetuto sugli stessi dati: niente doppioni', r.di(x).length === 0 && r.voce.stati[x].per === entrato);

    // 2. ok → dubbio → ok → dubbio, restando nell'undici
    g0 = await da0();
    const tutti = [];
    for (const mod of [{ dubbi: [x] }, { dubbi: [x] }, { dubbi: [x] }, {}, { dubbi: [x] }]) tutti.push(...(await giro(mod)).di(x).map(a => a.id));
    verifica('2. due passaggi in dubbio: due codici; tre giri di fila: uno solo', tutti.join() === 'dubbio-' + x + '-5,dubbio-' + x + '-5-2', tutti.join());

    // 3. dubbio nell'undici, poi fuori
    g0 = await da0();
    r = await giro({ dubbi: [x] });
    const prima = r.di(x);
    r = await giro({ ko: [x] });
    verifica('3. da in dubbio a fuori: secondo avviso «salta», senza «non gioca»', prima.length === 1 && prima[0].titolo === nome(x) + ' in dubbio'
             && r.di(x).length === 1 && r.di(x)[0].id === 'salta-' + x + '-5-1' && /^Infortunato, salta/.test(r.di(x)[0].testo), r.di(x).map(a => a.id + ' ' + a.titolo).join(' | '));

    // 4. ne escono due dello stesso ruolo
    g0 = await da0();
    const due = undiciDiVoce(g0.voce).filter(id => ruolo(id) === 'D').slice(-2);
    r = await giro({ ko: due });
    const titoli = due.map(id => (r.di(id)[0] || {}).titolo || '');
    const dentro = titoli.map(t => t.split(' salta, dentro ')[1]).filter(Boolean);
    verifica('4. due fuori: ognuno il suo avviso, nessun nome ripetuto', titoli.every(t => / salta/.test(t)) && new Set(dentro).size === dentro.length && dentro.length > 0, titoli.join(' | '));

    // 5. soli punti
    g0 = await da0();
    r = await giro({ perc: { [x]: 1 } });
    verifica('5. fuori per i soli punti: nessun avviso', !undiciDiVoce(r.voce).includes(x) && r.di(x).length === 0 && r.voce.stati[x].s === 'ok', r.di(x).map(a => a.id).join());

    // 6. invio fallito
    g0 = await da0();
    r = await giro({ ko: [x] }, 500);
    const fallito = r.p.spediti.length;
    r = await giro({ ko: [x] });
    verifica('6. invio fallito: al giro dopo l\'avviso parte, una volta sola', fallito === 0 && r.di(x).length === 1 && (await giro({ ko: [x] })).di(x).length === 0);

    // dopo la scadenza
    const salvati = JSON.stringify(r.voce.stati);
    ora = new Date('2026-09-18T21:00:00+02:00').getTime();
    r = await giro({ dubbi: [att[0]], ko: [x] });
    verifica('dopo la scadenza gli stati non cambiano', JSON.stringify(r.voce.stati) === salvati);

    // ... e chi torna in dubbio a scadenza passata non ha un codice nuovo
    g0 = await da0();
    r = await giro({ dubbi: [x] }); r = await giro();
    ora = new Date('2026-09-18T21:00:00+02:00').getTime();
    r = await giro({ dubbi: [x] });
    verifica('dopo la scadenza nessun secondo avviso', r.di(x).length === 0, r.di(x).map(a => a.id).join());

    // 8. file vecchio, rotto, voce rotta
    for (const [come, testo] of [['senza stati', JSON.stringify({ giornate: { '1': { sa: 5, undici: g0.voce.undici } } })], ['rotto', '{{{'],
                                 ['null', 'null'], ['voce rotta', '{"giornate":{"1":{"stati":{"' + x + '":null},"modulo":"9-9-9"}}}']]) {
      fs.rmSync(reg, { force: true }); fs.writeFileSync(file, testo); ora = venerdi;
      let err = null;
      try { r = await giro({ dubbi: [x] }); } catch (e) { err = e.message; }
      verifica('8. consigli ' + come + ': come oggi', !err && r.di(x).map(a => a.id).join() === 'dubbio-' + x + '-5', err || r.di(x).map(a => a.id).join());
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }

  /* 4, 7, 8, 10 sul solo passaggio degli stati, con un consiglio inventato */
  {
    const c = (u, s = {}) => ({ modulo: 'm', undici: { m: u },
                                giocatori: Object.fromEntries([1, 2, 3, 4, 5, 6].map(i => [i, [i === 6 ? 'C' : 'D', s[i] || 'ok', true]])) });
    const passo = (prima, u, s) => { const n = c(u, s); return { ...n, stati: aggiornaStati(prima, n) }; };
    let a = passo(undefined, [1, 2]);
    let b = passo(a, [3, 4], { 1: 'ko', 2: 'ko' });
    verifica('4. due entrati per due usciti, uno a testa', b.stati[1].per === '3' && b.stati[2].per === '4', JSON.stringify(b.stati));
    b = passo(a, [2, 6], { 1: 'ko' });
    verifica('4. cambia il modulo, nessuno del ruolo: senza nome', b.stati[1].per === null);
    b = passo(a, [2, 3]);
    verifica('7. chi esce sano resta ok', b.stati[1].s === 'ok' && b.stati[1].n === 0 && b.stati[1].per === null);
    b = passo(a, [3, 2], { 1: 'ko' });
    const d = passo(b, [4, 2], { 1: 'ko', 3: 'dubbio' });
    verifica('10. chi entra ed è a sua volta in dubbio: stato suo, e il suo sostituto', d.stati[3].s === 'dubbio' && d.stati[3].n === 1 && d.stati[3].per === '4'
             && d.stati[1].per === null, JSON.stringify(d.stati));
    verifica('8. giornata nuova: stati da zero', Object.values(passo(undefined, [1, 2], { 1: 'dubbio' }).stati).map(e => e.n).join() === '1,0');
    const senza = c([1, 2]); senza.giocatori[1][2] = false;
    verifica('probabili sparite per un giro: lo stato non torna ok da solo', aggiornaStati(passo(a, [1, 2], { 1: 'dubbio' }), senza)[1].s === 'dubbio');
  }

  {
    // infortunio rientrato prima che escano le probabili: è guarito davvero, la volta dopo conta di nuovo
    const c = (s, visto) => ({ modulo: 'm', undici: { m: [1] }, giocatori: { 1: ['D', s, visto] } });
    let v = null;
    for (const [s, visto] of [['ok', false], ['ko', false], ['ok', false], ['dubbio', true]]) { const n = c(s, visto); v = { ...n, stati: aggiornaStati(v, n) }; }
    verifica('guarito prima delle probabili: alla seconda n vale 2', v.stati[1].n === 2, JSON.stringify(v.stati));
  }

  /* 11. la seconda lega: stati nel suo file, codici col suo prefisso */
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'salta-qi-')), file = path.join(dir, 'consigli.json');
    const bq = JSON.parse(fs.readFileSync(path.join(REPO, 'dati', 'qi', 'base.json'), 'utf8'));
    const adesso = Date.parse('2026-10-09T10:00:00Z');
    const giro = async dati => {
      const p = pushFinto();
      await main({ iscrizione: iscr('uno'), chiave: 'k', spedisci: p.spedisci, registro: path.join(dir, 'notifiche.json'), consigli: file, adesso, lega: 'qi', dati });
      return { p, voce: Object.values(JSON.parse(fs.readFileSync(file, 'utf8')).giornate)[0] };
    };
    const vuote = sa => ({ aggiornato: '2026-10-09T07:00:00+00:00', giornata: sa, squadre: [], titolari: {}, panchina: {}, indisponibili: {}, dubbi: {} });
    let r = await giro({ 'titolari.json': null });
    const sa = r.voce.sa, id = r.voce.undici[r.voce.modulo].slice(-1)[0];
    await giro({ 'titolari.json': vuote(sa) });
    r = await giro({ 'titolari.json': { ...vuote(sa), indisponibili: { [id]: { motivo: 'Infortunato' } } } });
    const a = r.p.spediti.filter(z => /salta-/.test(z.id));
    verifica('11. seconda lega: avviso col prefisso e stati suoi', a.length === 1 && a[0].id.startsWith('qi:salta-' + id + '-')
             && a[0].titolo.startsWith('Fantalega QI · ' + (bq.p.find(z => z[0] === id) || [])[1] + ' salta') && r.voce.stati[id].s === 'ko', a.map(z => z.id + ' ' + z.titolo).join(' | '));
    fs.rmSync(dir, { recursive: true, force: true });
  }

  console.log('\n6. Richiesta vera per il servizio di Apple (con web-push installato)');
  let webpush = null;
  try { webpush = require('web-push'); } catch (e) { console.log('  --   web-push non installato qui: prova saltata (il workflow lo installa)'); }
  if (webpush) {
    const crypto = require('crypto');
    const telefono = crypto.createECDH('prime256v1'); telefono.generateKeys();
    const segreto = crypto.randomBytes(16);
    const sub = { endpoint: 'https://web.push.apple.com/QOprova',
                  keys: { p256dh: telefono.getPublicKey().toString('base64url'), auth: segreto.toString('base64url') } };
    const usaEGetta = webpush.generateVAPIDKeys();   // la chiave privata vera sta solo nei Secrets
    const m = { id: 'x', livello: 'urgente', titolo: 'Prova', testo: 'Ciao da Jarvis' };
    const det = webpush.generateRequestDetails(sub, JSON.stringify(m),
                                               opzioniPush(m, { chiave: usaEGetta.privateKey, pubblica: usaEGetta.publicKey }));
    verifica('richiesta cifrata e firmata come vuole il protocollo', det.endpoint === sub.endpoint
             && det.headers['Content-Encoding'] === 'aes128gcm' && /^vapid t=.+, k=/.test(det.headers.Authorization)
             && det.headers.Urgency === 'high' && det.headers.TTL === 86400, Object.keys(det.headers).join(', '));
    const firma = JSON.parse(Buffer.from(det.headers.Authorization.match(/t=([^,]+)/)[1].split('.')[1], 'base64url').toString());
    verifica('mittente: l\'indirizzo di Jarvis; destinatario: il servizio di Apple',
             firma.sub === 'https://manzochinaglia.github.io/JARVIS/' && firma.aud === 'https://web.push.apple.com', JSON.stringify(firma));
    let chiaro = null;
    try { chiaro = require('http_ece').decrypt(det.body, { version: 'aes128gcm', privateKey: telefono, authSecret: segreto }).toString(); }
    catch (e) { chiaro = 'errore: ' + e.message; }
    verifica('il telefono la decifra e legge titolo e testo', chiaro === JSON.stringify(m), chiaro);
    const valida = (() => { try { const k = crypto.createECDH('prime256v1'); k.generateKeys();
                                  k.computeSecret(Buffer.from(chiavePubblica(), 'base64url')); return true; }
                            catch (e) { return false; } })();
    verifica('la chiave pubblica dell\'app è una chiave P-256 valida', valida);
  }

  fs.rmSync(cartella, { recursive: true, force: true });
  console.log('\n' + (esiti - falliti) + '/' + esiti + ' verifiche superate');
  process.exit(falliti ? 1 : 0);
})().catch(e => { console.error('ERRORE', e); process.exit(2); });
