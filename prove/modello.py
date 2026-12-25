"""Prova di scripts/modello.py (B2, il fantavoto atteso): prima su stagioni finte costruite
apposta, dove si sa cosa il modello deve ritrovare; poi sui dati veri di dati/storico/.

Uso: python prove/modello.py
"""
import importlib.util, json, math, os, random, sys, tempfile, time

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('modello', os.path.join(REPO, 'scripts', 'modello.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

esiti = falliti = 0
def verifica(nome, cond, dettaglio=''):
    global esiti, falliti
    esiti += 1
    falliti += not cond
    print(('  ok   ' if cond else '  NO   ') + nome + (f'  ->  {dettaglio}' if dettaglio != '' else ''))


print('\n1. Stagioni finte: il modello ritrova quello che ci abbiamo messo')
random.seed(7)
SQUADRE = ['Alfa', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta']
FORMA = 'PDDDDCCCAAA'
talento = {}
def stagione_finta(nome):
    """8 squadre da 11, 38 giornate. Fantavoto = 6 + talento + 0,6 in casa + rumore;
    voto = 6 + 0,3·talento + 0,2 in casa + rumore. La quotazione segue il talento."""
    giornate, partite, quot = {}, [], {}
    for k, sq in enumerate(SQUADRE):
        for j, ruolo in enumerate(FORMA):
            pid = str(1000 + 20 * k + j)
            talento.setdefault(pid, random.gauss(0, 0.5))
            quot[pid] = [round(15 + 10 * talento[pid]), 15, ruolo]
    for n in range(1, 39):
        giro = SQUADRE[n % 8:] + SQUADRE[:n % 8]
        g = {}
        for c in range(4):
            casa, fuori = (giro[c], giro[7 - c]) if n % 2 else (giro[7 - c], giro[c])
            partite.append([n, casa, fuori, random.randint(0, 3), random.randint(0, 3)])
            for sq, in_casa in ((casa, 1), (fuori, 0)):
                k = SQUADRE.index(sq)
                for j, ruolo in enumerate(FORMA):
                    pid = str(1000 + 20 * k + j)
                    t = talento[pid]
                    g[pid] = [6 + 0.3 * t + 0.2 * in_casa + random.gauss(0, 0.3), 6 + t + 0.6 * in_casa + random.gauss(0, 0.8),
                              ruolo, sq] + [0] * 8
        giornate[str(n)] = g
    return {'stagione': nome, 'giornate': giornate, 'partite': partite, 'quotazioni': quot}
finte = [stagione_finta(s) for s in ('2019-20', '2020-21', '2021-22')]
righe, storie = mod.righe_e_storie(finte)
verifica('una riga per ogni presenza con partita abbinata', len(righe) == 3 * 38 * 88, len(righe))
fv = mod.addestra(righe, 'fv')
casa = {r: fv[r]['coef'][mod.VOCI.index('in casa')] for r in mod.RUOLI}
verifica('ritrova l\'effetto «in casa» del fantavoto (0,6)', all(abs(v - 0.6) < 0.25 for v in casa.values()),
         {r: round(v, 2) for r, v in casa.items()})
voto = mod.addestra(righe, 'voto')
casa_v = {r: voto[r]['coef'][mod.VOCI.index('in casa')] for r in mod.RUOLI}
verifica('e quello del voto (0,2)', all(abs(v - 0.2) < 0.12 for v in casa_v.values()), {r: round(v, 2) for r, v in casa_v.items()})
verifica('la storia del giocatore conta (il talento resta da una stagione all\'altra)',
         all(fv[r]['coef'][mod.VOCI.index('storia')] > 0.2 for r in 'DCA'),
         {r: round(fv[r]['coef'][mod.VOCI.index('storia')], 2) for r in mod.RUOLI})
# niente sbirciate: il voto di una partita non entra mai nelle voci di quella stessa partita
cambiata = json.loads(json.dumps(finte))
cambiata[1]['giornate']['20']['1045'][1] = 30.0
righe2, _ = mod.righe_e_storie(cambiata)
diverse = [k for k, (a, b) in enumerate(zip(righe, righe2)) if a[2] != b[2]]
k = diverse[0] if len(diverse) == 1 else None
verifica('niente sbirciate: cambia il fantavoto di una partita, le voci di quella partita restano uguali',
         k is not None and righe[k][4] == righe2[k][4] and righe[:k] == righe2[:k], diverse[:3])
verifica('e cambiano solo le voci delle partite dopo', k is not None and any(a[4] != b[4] for a, b in zip(righe[k + 1:], righe2[k + 1:])))
rose = [(str(1000 + 20 * k + j), r) for k in range(8) for j, r in enumerate(FORMA)]
a = mod.costruisci(finte, {}, rose, {}, {}, adesso=mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc))
b = mod.costruisci(finte, {}, rose, {}, {}, adesso=mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc))
verifica('stessi dati, stesso modello', json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True))
verifica('si verifica da solo sulle ultime due stagioni', a['addestramento']['verifica_su'] == ['2020-21', '2021-22'],
         a['addestramento']['verifica_su'])
verifica('un giocatore per ogni membro delle rose, con storia, medie e quotazione', len(a['giocatori']) == 88
         and a['giocatori']['1001'][0] > 0 and a['giocatori']['1001'][5] == 3 * 38, a['giocatori']['1001'])
with tempfile.TemporaryDirectory() as cartella:
    p = os.path.join(cartella, 'modello.json')
    verifica('troppe poche righe: non si scrive (i dati non si svuotano mai)', not mod.scrivi(p, a) and not os.path.exists(p))
verifica('il ballo del giocatore conta di più dove si conserva tra le stagioni', mod.n0(0.5) < mod.n0(0.25) < mod.n0(0.05) <= 1000
         and mod.n0(None) == 1000, [mod.n0(0.5), mod.n0(0.25), mod.n0(0.05)])

print('\n2. Dati veri (dati/storico/)')
stagioni = mod.stagioni_storico(os.path.join(REPO, 'dati', 'storico'))
if not stagioni or not any(s.get('partite') for s in stagioni):
    print('  --   storico senza calendari: prova saltata')
else:
    leggi = lambda n: json.load(open(os.path.join(REPO, 'dati', n), encoding='utf-8')) if os.path.exists(os.path.join(REPO, 'dati', n)) else {}
    base, st = leggi('base.json'), leggi('statistiche.json')
    rose_vere = [(str(x[0]), x[3]) for x in base['p']]
    t0 = time.time()
    m = mod.costruisci(stagioni, leggi('voti.json').get('giornate') or {}, rose_vere, st.get('iniziali') or {},
                       {k: v[3] for k, v in (st.get('giocatori') or {}).items() if len(v) > 3 and v[3]})
    durata = time.time() - t0
    verifica('abbastanza righe e un risultato plausibile', mod.plausibile(m), m['addestramento']['righe'])
    fv_v = m['verifica']['fantavoto']
    verifica('fantavoto: in verifica il modello ordina meglio del calcolo di prima, in tutti i ruoli',
             all(fv_v[r]['modello']['corr'] > fv_v[r]['prima']['corr'] for r in mod.RUOLI),
             {r: (fv_v[r]['modello']['corr'], fv_v[r]['prima']['corr']) for r in mod.RUOLI})
    verifica('e sbaglia di meno', all(fv_v[r]['modello']['rmse'] < fv_v[r]['prima']['rmse'] for r in mod.RUOLI))
    verifica('il modello si usa solo dove batte il calcolo di prima', all(
        m[n][r]['usa'] == (m['verifica'][n][r]['modello']['corr'] >= m['verifica'][n][r]['prima']['corr'])
        for n in ('fantavoto', 'voto') for r in mod.RUOLI), {n: [r for r in mod.RUOLI if not m[n][r]['usa']] for n in ('fantavoto', 'voto')})
    verifica('ogni giocatore delle rose ha la sua riga', set(m['giocatori']) == {p for p, _ in rose_vere}, len(m['giocatori']))
    medie = [v[1] for v in m['giocatori'].values() if v[5] > 0]
    verifica('medie di fantavoto credibili per chi ha storia', medie and all(2 < x < 12 for x in medie), (min(medie), max(medie)))
    verifica('incertezza credibile per ruolo', all(0.3 < m[n][r]['sd'] < 3 for n in ('fantavoto', 'voto') for r in mod.RUOLI),
             {r: m['fantavoto'][r]['sd'] for r in mod.RUOLI})
    verifica('veloce: si può rifare a ogni giro automatico', durata < 60, f'{durata:.1f} s')

print('\n4. Due serie: senza quote e con quote (passo 4 del cervello calcistico)')
quote_finte = {st['stagione']: {(h, aw): (1.5, 1.0) for _, h, aw, _, _ in st['partite']} for st in finte}
senza_q = mod.costruisci(finte, {}, rose, {}, {}, adesso=mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc))
con_q = mod.costruisci(finte, {}, rose, {}, {}, adesso=mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc), quote=quote_finte)
verifica('senza quote: nessuna serie con quote, e il resto identico a prima',
         'fantavoto_quote' not in senza_q and 'verifica_quote' not in senza_q and all(con_q[k] == senza_q[k] for k in ('fantavoto', 'voto', 'verifica', 'giocatori')))
verifica('con quote: due serie, stesse voci e stesso ordine', all(len(con_q[n + '_quote'][r]['coef']) == len(mod.VOCI) for n in ('fantavoto', 'voto') for r in mod.RUOLI))
verifica("con quote l'avversario vale 0 (ingresso nullo: lo fanno i gol attesi)",
         all(con_q[n + '_quote'][r]['coef'][mod.VOCI.index('avversario')] == 0 for n in ('fantavoto', 'voto') for r in mod.RUOLI))
verifica('righe con quote contate e verifica a coppie sulle stesse partite',
         con_q['addestramento']['righe_quote'] == con_q['addestramento']['righe'] and con_q['verifica_quote']['fantavoto']['D']['righe'] > 0)
verifica("un ruolo usa le quote solo se in verifica ordina meglio della serie senza quote", all(
    con_q[n + '_quote'][r]['usa'] == (con_q['verifica_quote'][n][r]['con_quote']['corr'] >= con_q['verifica_quote'][n][r]['senza_quote']['corr'])
    for n in ('fantavoto', 'voto') for r in mod.RUOLI))
lega_q = {'casa': [10, 13, 11], 'fuori': [10, 11.5, 12.8]}
att, dif = mod.contesto_quote((1.5, 1.0), lega_q, True)
verifica('contesto_quote in casa: gol attesi propri meno media casa; media subiti meno gol attesi dell\'avversario',
         abs(att - 0.2) < 1e-9 and abs(dif - 0.1) < 1e-9, (att, dif))
att, dif = mod.contesto_quote((1.5, 1.0), lega_q, False)
verifica('contesto_quote fuori casa: gli stessi gol attesi letti dalla parte della trasferta, con la media fuori',
         abs(att - (-0.15)) < 1e-9 and abs(dif - (-0.22)) < 1e-9, (att, dif))
verifica("senza il file dello storico delle quote la serie non si addestra e non c'e' errore", mod.quote_storico('/non/esiste.gz') == {})

print('\n5. Stagione in corso, pesi per eta\' e casi cattivi')
st_c = stagione_finta('2022-23')
orari_c = {str(n): {'inizio': '2022-08-22T16:30:00+00:00' if n == 1 else f'2022-09-{min(n, 28):02d}T16:30:00+00:00',
                    'partite': [[h, a, '2022-08-22T16:30:00+00:00', gh, ga] for g, h, a, gh, ga in st_c['partite'] if g == n]}
           for n in range(1, 11)}
voti_c = {str(n): {pid: [v[0], v[1]] for pid, v in st_c['giornate'][str(n)].items()} for n in range(1, 11)}
listone_c = [{'id': int(pid), 'squadra': sq} for k, sq in enumerate(SQUADRE) for j in range(len(FORMA))
             for pid in [str(1000 + 20 * k + j)]]
iniziali_c = {pid: q[0] for pid, q in st_c['quotazioni'].items()}
basi_c = [{'p': [[int(pid), '', '', r] for pid, r in rose]}]

# 1. le storie: con corrente i voti della stagione in corso contano una volta sola
corr_c = mod.stagione_corrente(voti_c, orari_c, listone_c, iniziali_c, finte, basi_c)
adesso_finto = mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc)
m_senza_c = mod.costruisci(finte, voti_c, rose, iniziali_c, {}, adesso=adesso_finto)
m_con_c = mod.costruisci(finte, voti_c, rose, iniziali_c, {}, adesso=adesso_finto, corrente=corr_c)
verifica('1. storie: con corrente i voti della stagione in corso contano una volta sola',
         corr_c[0]['stagione'] == '2022-23'
         and m_con_c['giocatori'] == m_senza_c['giocatori']
         and m_con_c['qi_ruolo'] == m_senza_c['qi_ruolo']
         and m_con_c['addestramento']['corrente'] == '2022-23'
         and m_con_c['addestramento']['righe_corrente'] == 10 * 88
         and m_con_c['addestramento']['righe'] == m_senza_c['addestramento']['righe'])

# 2. stagione in corso gia' presente nello storico: non entra due volte
orari_dup = {**orari_c, '1': {**orari_c['1'], 'inizio': '2021-08-22T16:30:00+00:00'}}
corr_dup = mod.stagione_corrente(voti_c, orari_dup, listone_c, iniziali_c, finte, basi_c)
m_dup = mod.costruisci(finte, voti_c, rose, iniziali_c, {}, adesso=adesso_finto, corrente=corr_dup)
m_solo_st = mod.costruisci(finte, {}, rose, iniziali_c, {}, adesso=adesso_finto)
verifica('2. stagione in corso gia\' presente nello storico: non entra due volte',
         m_dup['addestramento']['righe'] == m_solo_st['addestramento']['righe']
         and m_dup['addestramento']['stagioni'] == m_solo_st['addestramento']['stagioni']
         and 'corrente' not in m_dup['addestramento']
         and m_dup['giocatori'] == m_solo_st['giocatori'])

# 3. fuga: cambiare voti e gol della stagione in corso non cambia verifica e verifica_quote
orari_c2 = json.loads(json.dumps(orari_c))
for g in orari_c2.values():
    for p in g['partite']:
        p[3], p[4] = 9, 0
voti_c2 = {n: {pid: [1.0, 25.0] for pid in g} for n, g in voti_c.items()}
corr_c2 = mod.stagione_corrente(voti_c2, orari_c2, listone_c, iniziali_c, finte, basi_c)
qf_1 = {**quote_finte, '2022-23': {(h, aw): (1.5, 1.0) for _, h, aw, _, _ in st_c['partite']}}
qf_2 = {**quote_finte, '2022-23': {(h, aw): (4.0, 0.2) for _, h, aw, _, _ in st_c['partite']}}
m_q1 = mod.costruisci(finte, voti_c, rose, iniziali_c, {}, adesso=adesso_finto, quote=qf_1, corrente=corr_c)
m_q2 = mod.costruisci(finte, voti_c2, rose, iniziali_c, {}, adesso=adesso_finto, quote=qf_2, corrente=corr_c2)
verifica('3. fuga: voti e gol della stagione in corso non cambiano verifica e verifica_quote',
         m_q1['verifica'] == m_q2['verifica'] and m_q1['verifica_quote'] == m_q2['verifica_quote']
         and m_q1['fantavoto'] != m_q2['fantavoto'])

# 4. giornata rinviata o senza voti, partita senza gol, senza ruolo, senza squadra, senza quotazione iniziale
orari_bad = {
    '1': {'inizio': '2026-08-22T16:30:00+00:00',
          'partite': [['Alfa', 'Beta', '2026-08-22T16:30:00+00:00', 1, 0],
                      ['Gamma', 'Delta', '2026-08-22T18:45:00+00:00']]},
    '2': {'inizio': '2026-08-29T16:30:00+00:00', 'partite': []},
    '3': {'inizio': '2026-09-05T16:30:00+00:00', 'partite': [['Alfa', 'Beta', '2026-09-05T16:30:00+00:00', 2, 1]]},
}
voti_bad = {'1': {'10': [6.5, 7.0], '11': [6.0, 6.0], '12': [6.0, 6.0], '13': [6.0, 6.0], '14': [6.0, 6.0]},
            '2': {'10': [6.0, 6.0]}}
listone_bad = [{'id': 10, 'squadra': 'Alfa'}, {'id': 11, 'squadra': 'Alfa'},
               {'id': 12}, {'id': 13, 'squadra': 'Alfa'}, {'id': 14, 'squadra': 'Gamma'}]
st_bad, sc_bad, senza_bad = mod.stagione_corrente(voti_bad, orari_bad, listone_bad, {'10': 12, '11': 8, '12': 9, '14': 10},
                                                  finte, [{'p': [[10, '', '', 'D'], [12, '', '', 'C'], [13, '', '', 'A'], [14, '', '', 'C']]}])
righe_bad = mod.togli(mod.righe_e_storie([st_bad])[0], senza_bad, st_bad['stagione'])
verifica('4. giornata rinviata/senza voti, partita senza gol, senza ruolo/squadra/qi: nessun errore, solo riga valida',
         st_bad['stagione'] == '2026-27' and [x[10] for x in righe_bad] == ['10']
         and dict(sc_bad) == {'ruolo sconosciuto': 1, 'squadra sconosciuta': 1, 'senza quotazione iniziale': 1, 'partita non abbinata': 2})

# 5. inizio stagione: corrente senza nessuna giornata giocata
orari_vuoto = {'1': {'inizio': '2022-08-22T16:30:00+00:00', 'partite': [['Alfa', 'Beta', '2022-08-22T16:30:00+00:00']]}}
corr_vuota = mod.stagione_corrente({}, orari_vuoto, listone_c, iniziali_c, finte, basi_c)
m_vuota = mod.costruisci(finte, {}, rose, iniziali_c, {}, adesso=adesso_finto, corrente=corr_vuota)
m_base = mod.costruisci(finte, {}, rose, iniziali_c, {}, adesso=adesso_finto, corrente=None)
orari_gen = {'1': {'inizio': '2027-01-15T16:30:00+00:00', 'partite': [['Alfa', 'Beta', '2027-01-15T16:30:00+00:00']]}}
corr_gen = mod.stagione_corrente({}, orari_gen, listone_c, iniziali_c, finte, basi_c)
m_gen = mod.costruisci(finte, {}, rose, iniziali_c, {}, adesso=adesso_finto, corrente=corr_gen)
exp_gen = mod.addestra(righe, 'fv', esame='2026-27')
verifica('5. inizio stagione: corrente vuota equivale a corrente=None con esame = quella stagione, nessuna divisione per zero',
         m_vuota['fantavoto'] == m_base['fantavoto'] and m_vuota['voto'] == m_base['voto']
         and m_vuota['addestramento']['righe_corrente'] == 0
         and corr_gen[0]['stagione'] == '2026-27'
         and all(m_gen['fantavoto'][r]['coef'] == [round(c, 5) for c in exp_gen[r]['coef']] for r in mod.RUOLI))

# 6. pesi: raddoppiare una stagione di eta' 3 (peso 1/2) equivale a contarla con peso 1
finte_6 = [finte[1], stagione_finta('2023-24')]
righe_6, _ = mod.righe_e_storie(finte_6)
righe_doppie = righe_6 + [x for x in righe_6 if x[0] == '2020-21']
c_pesata = mod.addestra(righe_doppie, 'fv', esame='2023-24')
prima_mv = mod.MEZZA_VITA
try:
    mod.MEZZA_VITA = math.inf
    c_unw = mod.addestra(righe_6, 'fv', esame='2023-24')
finally:
    mod.MEZZA_VITA = prima_mv
verifica('6. pesi: raddoppiare una stagione di eta\' 3 equivale a contarla con peso 1 (1e-9)',
         all(abs(a - b) < 1e-9 for r in mod.RUOLI for a, b in zip(c_pesata[r]['coef'], c_unw[r]['coef'])))

# 7. la K del calcolo di prima e' ancora 5: verifica[...]['prima'] identica a prima
v_nuova = mod.verifica(righe, ['2020-21', '2021-22'])
prima_klm = (mod.K, mod.LAMBDA, mod.MEZZA_VITA)
try:
    mod.K, mod.LAMBDA, mod.MEZZA_VITA = 5, 10.0, math.inf
    v_vecchia = mod.verifica(righe, ['2020-21', '2021-22'])
finally:
    mod.K, mod.LAMBDA, mod.MEZZA_VITA = prima_klm
verifica('7. K del calcolo di prima resta 5: verifica[...][\'prima\'] identica a prima del cambio',
         mod.K == 12 and all(v_nuova[n][r]['prima'] == v_vecchia[n][r]['prima']
                               for n in ('fantavoto', 'voto') for r in mod.RUOLI))

print('\n6. Casi cattivi: squadra per giornata, cambio stagione, storico duplicato, ruoli, quote assenti')
def _tenta(fn):
    try:
        return fn(), None
    except Exception as exc:
        return None, exc

# a. cambio club tra giornata 3 e 4; lanciare due volte non cambia nulla
orari_tr = {
    '1': {'inizio': '2026-08-22T16:30:00+00:00', 'partite': [['Alfa', 'Gamma', '2026-08-22T16:30:00+00:00', 2, 0], ['Delta', 'Beta', '2026-08-22T18:45:00+00:00', 0, 1]]},
    '2': {'inizio': '2026-08-29T16:30:00+00:00', 'partite': [['Alfa', 'Gamma', '2026-08-29T16:30:00+00:00', 3, 0], ['Delta', 'Beta', '2026-08-29T18:45:00+00:00', 1, 2]]},
    '3': {'inizio': '2026-09-05T16:30:00+00:00', 'partite': [['Alfa', 'Gamma', '2026-09-05T16:30:00+00:00', 1, 0], ['Delta', 'Beta', '2026-09-05T18:45:00+00:00', 0, 2]]},
    '4': {'inizio': '2026-09-12T16:30:00+00:00', 'partite': [['Gamma', 'Alfa', '2026-09-12T16:30:00+00:00', 1, 1], ['Beta', 'Delta', '2026-09-12T18:45:00+00:00', 2, 0]]},
}
voti_tr_3 = {str(n): {'1000': [6.5, 7.0], '1001': [6.0, 6.0]} for n in range(1, 4)}
voti_tr_4 = {**voti_tr_3, '4': {'1000': [6.5, 7.5], '1001': [6.0, 6.0]}}
listone_a1 = [{'id': 1000, 'squadra': 'Alfa'}, {'id': 1001, 'squadra': 'Beta'}]
listone_a2 = [{'id': 1000, 'squadra': 'Beta'}, {'id': 1001, 'squadra': 'Beta'}]
basi_tr = [{'p': [[1000, '', '', 'A'], [1001, '', '', 'D']]}]
def _caso_a():
    sq1 = mod.squadre_voti(None, voti_tr_3, listone_a1, '2026-27')
    sq2 = mod.squadre_voti(sq1, voti_tr_4, listone_a2, '2026-27')
    sq3 = mod.squadre_voti(sq2, voti_tr_4, listone_a2, '2026-27')
    corr = mod.stagione_corrente(voti_tr_4, orari_tr, listone_a2, {'1000': 15, '1001': 10}, finte, basi_tr, squadre=sq2)
    r_tr = [x for x in mod.righe_e_storie([corr[0]])[0] if x[10] == '1000']
    r_beta = [x for x in mod.righe_e_storie([corr[0]])[0] if x[10] == '1001']
    # g1-3 Alfa gioca in casa contro Gamma (casa=1), g4 Beta gioca in casa contro Delta (casa=1, ma g1-3 di Beta era fuori casa=0)
    # verifichiamo che g1-3 di 1000 siano in casa (1.0) come Alfa e diverse da 1001, mentre g4 sia in casa (1.0) con d_avv di Beta (= 1001)
    casa_1_3 = [x[4][4] for x in r_tr if x[9] in (1, 2, 3)]
    avv_2_alfa = r_tr[1][6][4] != r_beta[1][6][4]
    avv_4_beta = r_tr[3][6][4] == r_beta[3][6][4]
    return sq2 == sq3 and len(r_tr) == 4 and casa_1_3 == [1.0, 1.0, 1.0] and avv_2_alfa and avv_4_beta
ra, ea = _tenta(_caso_a)
verifica('a. cambio club tra g3 e g4: righe 1-3 col club vecchio, g4 col nuovo, idempotente', ea is None and ra, ea or ra)

# b. giocatore sparisce dal listone dopo g3: le righe 1-3 restano
listone_b = [{'id': 1001, 'squadra': 'Beta'}]
def _caso_b():
    sq1 = mod.squadre_voti(None, voti_tr_3, listone_a1, '2026-27')
    sq2 = mod.squadre_voti(sq1, voti_tr_3, listone_b, '2026-27')
    corr = mod.stagione_corrente(voti_tr_3, orari_tr, listone_b, {'1000': 15, '1001': 10}, finte, basi_tr, squadre=sq2)
    r_tr = [x for x in mod.righe_e_storie([corr[0]])[0] if x[10] == '1000']
    return [x[9] for x in r_tr] == [1, 2, 3]
rb, eb = _tenta(_caso_b)
verifica('b. giocatore uscito dal listone dopo g3: le sue righe 1-3 restano', eb is None and rb, eb or rb)

# c. squadre-voti assente, rotto, o di stagione precedente: si riparte senza errore
def _caso_c():
    s_none = mod.squadre_voti(None, voti_tr_3, listone_a1, '2026-27')
    s_rotto = mod.squadre_voti({'stagione': '2026-27', 'giornate': 'rotto'}, voti_tr_3, listone_a1, '2026-27')
    s_tipo = mod.squadre_voti(['non-dict'], voti_tr_3, listone_a1, '2026-27')
    s_vecchio = mod.squadre_voti({'stagione': '2025-26', 'giornate': {'1': {'Zeta': [999]}}}, voti_tr_3, listone_a1, '2026-27')
    return (s_none == s_rotto == s_tipo == s_vecchio
            and s_none['stagione'] == '2026-27' and 'Zeta' not in s_none['giornate'].get('1', {}))
rc, ec = _tenta(_caso_c)
verifica('c. squadre-voti assente, rotto o di stagione vecchia: riparte da vuoto senza errori', ec is None and rc, ec or rc)

# d. voti stagione vecchia con orari della nuova: prepara_corrente -> None, quote invariato, nessun file scritto
def _caso_d():
    with tempfile.TemporaryDirectory() as tmp:
        for nome, obj in (
            ('orari.json', {'giornate': {'1': {'inizio': '2027-08-22T16:30:00+00:00', 'partite': [['Alfa', 'Beta', '2027-08-22T16:30:00+00:00']]}}}),
            ('voti.json', {'giornate': {'1': {'1000': [6.5, 7.0]}}}),
            ('listone.json', listone_a1),
            ('quote.json', {'giornate': {'1': [['Alfa', 'Beta', 1.5, 1.0]]}}),
            ('leghe.json', {'leghe': []}),
        ):
            with open(os.path.join(tmp, nome), 'w', encoding='utf-8') as f:
                json.dump(obj, f)
        prima_dati = mod.DATI
        q_in = {'2019-20': {('Alfa', 'Beta'): (1.5, 1.0)}}
        q_prima = {'2019-20': {('Alfa', 'Beta'): (1.5, 1.0)}}
        try:
            mod.DATI = tmp
            res = mod.prepara_corrente(finte, q_in, basi_tr[0], {'iniziali': {'1000': 15}},
                                       adesso=mod.datetime(2027, 7, 15, tzinfo=mod.timezone.utc))
        finally:
            mod.DATI = prima_dati
        return res is None and q_in == q_prima and not os.path.exists(os.path.join(tmp, 'squadre-voti.json'))
rd, ed = _tenta(_caso_d)
verifica('d. voti vecchi con orari nuovi: prepara_corrente da None, quote invariato, nessun file scritto', ed is None and rd, ed or rd)

# e. stagione in corso gia' nello storico: presenze storia uguali e corrente non dichiarata
def _caso_e():
    pid = '1000'
    return (m_dup['giocatori'][pid][5] == m_solo_st['giocatori'][pid][5]
            and 'corrente' not in m_dup['addestramento']
            and 'righe_corrente' not in m_dup['addestramento']
            and m_dup['fantavoto'] == m_solo_st['fantavoto'])
re_res, ee = _tenta(_caso_e)
verifica('e. stagione in corso gia nello storico: presenze uguali e stagione in corso non dichiarata', ee is None and re_res, ee or re_res)

# f. ruolo C nello storico e D nella rosa di quest'anno: le righe di quest'anno sono D (e tra due basi vince l'ultima)
def _caso_f():
    pid_c = next(i for i, q in finte[-1]['quotazioni'].items() if q[2] == 'C')
    b1 = {'p': [[int(pid_c), '', '', 'C']]}
    b2 = {'p': [[int(pid_c), '', '', 'D']]}
    corr_f = mod.stagione_corrente({'1': {pid_c: [6.5, 7.0]}}, orari_c, [{'id': int(pid_c), 'squadra': 'Alfa'}],
                                   {pid_c: 12}, finte, [b1, b2])
    r_f = [x for x in mod.righe_e_storie([corr_f[0]])[0] if x[10] == pid_c]
    return len(r_f) == 1 and r_f[0][1] == 'D' and corr_f[0]['giornate']['1'][pid_c][2] == 'D'
rf, ef = _tenta(_caso_f)
verifica('f. ruolo C nello storico e D nella rosa di quest anno: righe D e tra due basi vince ultima', ef is None and rf, ef or rf)

# g. quote.json assente: stagione in corso entra, righe con quote senza la stagione in corso
def _caso_g():
    with tempfile.TemporaryDirectory() as tmp:
        for nome, obj in (
            ('orari.json', {'giornate': orari_c}),
            ('voti.json', {'giornate': voti_c}),
            ('listone.json', listone_c),
            ('leghe.json', {'leghe': []}),
        ):
            with open(os.path.join(tmp, nome), 'w', encoding='utf-8') as f:
                json.dump(obj, f)
        prima_dati = mod.DATI
        q_in = {st['stagione']: {(h, aw): (1.5, 1.0) for _, h, aw, _, _ in st['partite']} for st in finte}
        try:
            mod.DATI = tmp
            corr_g = mod.prepara_corrente(finte, q_in, basi_c[0], {'iniziali': iniziali_c},
                                          adesso=mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc))
        finally:
            mod.DATI = prima_dati
        if corr_g is None:
            return False
        m_g = mod.costruisci(finte, {}, rose, iniziali_c, {}, adesso=adesso_finto, quote=q_in, corrente=corr_g)
        m_senza_q_st = mod.costruisci(finte, {}, rose, iniziali_c, {}, adesso=adesso_finto, quote=quote_finte)
        return ('2022-23' not in q_in
                and m_g['addestramento'].get('corrente') == '2022-23'
                and m_g['addestramento']['righe_corrente'] > 0
                and m_g['addestramento']['righe_quote'] == m_senza_q_st['addestramento']['righe_quote'])
rg, eg = _tenta(_caso_g)
verifica('g. quote.json assente: stagione in corso entra, righe con quote senza la stagione in corso', eg is None and rg, eg or rg)

# h. voti_di_altra_stagione e __main__ con listone mancante
def _caso_h1():
    ora = mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc)
    return mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, {'1': {'inizio': '2026-08-22T16:30:00+00:00'}}, adesso=ora) is False
rh1, eh1 = _tenta(_caso_h1)
verifica('h1. voti_di_altra_stagione: voti con inizio passato -> False', eh1 is None and rh1, eh1 or rh1)

def _caso_h2():
    ora = mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc)
    return mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, {'1': {'inizio': '2027-08-22T16:30:00+00:00'}}, adesso=ora) is True
rh2, eh2 = _tenta(_caso_h2)
verifica('h2. voti_di_altra_stagione: giornata con voti e inizio futuro -> True', eh2 is None and rh2, eh2 or rh2)

def _caso_h3():
    ora = mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc)
    return mod.voti_di_altra_stagione({'1': {}}, {'1': {'inizio': '2027-08-22T16:30:00+00:00'}}, adesso=ora) is False
rh3, eh3 = _tenta(_caso_h3)
verifica('h3. voti_di_altra_stagione: giornata futura senza voti -> False', eh3 is None and rh3, eh3 or rh3)

def _caso_h4():
    ora = mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc)
    return (mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, {}, adesso=ora) is False
            and mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, {'1': {}}, adesso=ora) is False
            and mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, None, adesso=ora) is False)
rh4, eh4 = _tenta(_caso_h4)
verifica('h4. voti_di_altra_stagione: orari vuoto o senza inizio -> False, nessun errore', eh4 is None and rh4, eh4 or rh4)

def _caso_h5():
    ora = mod.datetime(2026, 9, 15, tzinfo=mod.timezone.utc)
    return (mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, {'1': {'inizio': '2027-08-22T16:30:00Z'}}, adesso=ora) is True
            and mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, {'1': {'inizio': '2026-08-22T16:30:00Z'}}, adesso=ora) is False
            and mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, {'1': {'inizio': '2027-08-22T16:30:00'}}, adesso=ora) is True
            and mod.voti_di_altra_stagione({'1': {'1000': [6.5]}}, {'1': {'inizio': '2026-08-22T16:30:00'}}, adesso=ora) is False)
rh5, eh5 = _tenta(_caso_h5)
verifica('h5. voti_di_altra_stagione: date con Z e senza fuso', eh5 is None and rh5, eh5 or rh5)

def _caso_h6():
    import gzip, shutil, subprocess
    with tempfile.TemporaryDirectory() as tmp:
        os.makedirs(os.path.join(tmp, 'scripts'))
        os.makedirs(os.path.join(tmp, 'dati', 'storico'))
        shutil.copy2(os.path.join(REPO, 'scripts', 'modello.py'), os.path.join(tmp, 'scripts', 'modello.py'))
        stagioni_nomi = ('2015-16', '2016-17', '2017-18', '2018-19', '2019-20', '2020-21', '2021-22')
        for idx, nome in enumerate(stagioni_nomi):
            st = dict(finte[idx % len(finte)], stagione=nome)
            with gzip.open(os.path.join(tmp, 'dati', 'storico', f'{nome}.json.gz'), 'wt', encoding='utf-8') as f:
                json.dump(st, f)
        p_base = [[int(pid), '', '', q[2]] for pid, q in finte[0]['quotazioni'].items()]
        for k in range(2000, 2130):
            p_base.append([k, '', '', 'C'])
        for nome, obj in (
            ('base.json', {'p': p_base}),
            ('statistiche.json', {'iniziali': {str(a[0]): 15 for a in p_base}}),
            ('orari.json', {'giornate': {'1': {'inizio': '2022-08-13T16:30:00+00:00'}}}),
            ('voti.json', {'giornate': {'1': {'1000': [7.0, 10.0]}}}),
        ):
            with open(os.path.join(tmp, 'dati', nome), 'w', encoding='utf-8') as f:
                json.dump(obj, f)
        proc = subprocess.run([sys.executable, os.path.join(tmp, 'scripts', 'modello.py')],
                              cwd=tmp, capture_output=True, text=True, timeout=60)
        if proc.returncode != 0:
            return f'rc={proc.returncode} err={proc.stderr}'
        with open(os.path.join(tmp, 'dati', 'modello.json'), encoding='utf-8') as f:
            m_out = json.load(f)
        return ('corrente' not in m_out['addestramento']
                and m_out['giocatori']['1000'][5] == len(stagioni_nomi) * 38 + 1)
rh6, eh6 = _tenta(_caso_h6)
verifica('h6. __main__ con listone mancante: voti di quest anno restano nelle storie', eh6 is None and rh6 is True, eh6 or rh6)

# i. squadre_voti: congelamento per singolo giocatore
def _caso_i1():
    sq1 = mod.squadre_voti(None, {'3': {'1000': [6.5, 6.5]}}, [{'id': 1000, 'squadra': 'Alfa'}, {'id': 1001, 'squadra': 'Beta'}], '2026-27')
    sq2 = mod.squadre_voti(sq1, {'3': {'1000': [6.5, 6.5], '1001': [7.0, 10.0]}},
                           [{'id': 1000, 'squadra': 'Gamma'}, {'id': 1001, 'squadra': 'Beta'}], '2026-27')
    return sq2['giornate'].get('3') == {'Alfa': [1000], 'Beta': [1001]}
ri1, ei1 = _tenta(_caso_i1)
verifica('i1. recupero in g3 gia registrata: id nuovo entra, vecchi restano nel club di prima', ei1 is None and ri1, ei1 or ri1)

def _caso_i2():
    sq1 = mod.squadre_voti(None, {'3': {'1000': [6.5, 6.5]}}, [{'id': 1000, 'squadra': 'Alfa'}], '2026-27')
    sq2 = mod.squadre_voti(sq1, {'3': {'1000': [6.5, 6.5], '1001': [7.0, 7.0]}},
                           [{'id': 1000, 'squadra': 'Gamma'}, {'id': 1001, 'squadra': 'Gamma'}], '2026-27')
    g3 = sq2['giornate'].get('3', {})
    volte_1000 = sum(ids.count(1000) for ids in g3.values())
    return volte_1000 == 1 and g3.get('Alfa') == [1000] and g3.get('Gamma') == [1001]
ri2, ei2 = _tenta(_caso_i2)
verifica('i2. id registrato non finisce in due squadre', ei2 is None and ri2, ei2 or ri2)

def _caso_i3():
    voti_scon = {'1': {'9999': [6.0, 6.0]}}
    sq1 = mod.squadre_voti(None, voti_scon, [{'id': 1000, 'squadra': 'Alfa'}], '2026-27')
    sq2 = mod.squadre_voti(sq1, voti_scon, [{'id': 1000, 'squadra': 'Alfa'}, {'id': 9999, 'squadra': 'Beta'}], '2026-27')
    return '1' not in sq1['giornate'] and sq2['giornate'].get('1') == {'Beta': [9999]}
ri3, ei3 = _tenta(_caso_i3)
verifica('i3. giornata con soli id sconosciuti: assente, poi registrata quando il listone li conosce', ei3 is None and ri3, ei3 or ri3)

def _caso_i4():
    voti_p = {'1': {'1000': [6.5, 6.5], '1001': [7.0, 7.0]}, '2': {'1000': [6.0, 6.0]}}
    list_p = [{'id': 1000, 'squadra': 'Alfa'}, {'id': 1001, 'squadra': 'Beta'}]
    sq1 = mod.squadre_voti(None, voti_p, list_p, '2026-27')
    sq2 = mod.squadre_voti(sq1, voti_p, list_p, '2026-27')
    with tempfile.TemporaryDirectory() as tmp:
        p = os.path.join(tmp, 'squadre-voti.json')
        scritto1 = mod._scrivi_squadre(p, sq1)
        with open(p, 'rb') as f:
            b1 = f.read()
        scritto2 = mod._scrivi_squadre(p, sq2)
        with open(p, 'rb') as f:
            b2 = f.read()
        return scritto1 is True and scritto2 is False and b1 == b2
ri4, ei4 = _tenta(_caso_i4)
verifica('i4. due passaggi uguali: stesso risultato byte per byte', ei4 is None and ri4, ei4 or ri4)

print(f'\n{esiti - falliti}/{esiti} verifiche superate')
sys.exit(1 if falliti else 0)
