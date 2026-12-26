"""Ricostruisce i dati di JARVIS com'erano prima di ogni giornata k di Serie A.

Uso:
  python prove/epoca.py <cartella d'uscita> [--da 5] [--a 16] [--modello <altro modello.py>]
  python prove/epoca.py --prova
"""
import argparse, importlib.util, inspect, json, os, subprocess, sys, tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE_GIT = ('squadre.json', 'statistiche.json', 'infortuni.json', 'titolari.json', 'listone.json')
ANTICIPO_TAGLIO = timedelta(minutes=15)


def parse_dt(testo):
    dt = datetime.fromisoformat(testo)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def valida_uscita(uscita, repo=REPO):
    if Path(uscita).resolve().is_relative_to(Path(repo).resolve()):
        raise ValueError(f"Cartella d'uscita dentro il repository: {uscita}")


def commit_prima(repo, rel_path, taglio_dt):
    righe = subprocess.check_output(
        ['git', '-C', repo, 'log', '--format=%H %cI', '--', rel_path], text=True, encoding='utf-8'
    ).splitlines()
    voci = sorted((r.split(' ', 1) for r in righe if r), key=lambda x: parse_dt(x[1]), reverse=True)
    for h, data_iso in voci:
        if parse_dt(data_iso) >= taglio_dt:
            continue
        raw = subprocess.check_output(['git', '-C', repo, 'show', f'{h}:{rel_path}'])
        doc = json.loads(raw)
        if isinstance(doc, dict) and doc.get('aggiornato') and parse_dt(doc['aggiornato']) >= taglio_dt:
            continue
        return h[:7], data_iso, raw, doc
    raise FileNotFoundError(f'{rel_path}: nessun commit valido prima di {taglio_dt.isoformat()}')


def controlla_squadre(sq_doc, orari_doc, k):
    attesi = {}
    for gk, g in (orari_doc.get('giornate') or {}).items():
        if int(gk) < k:
            for p in g.get('partite') or []:
                if len(p) >= 5:
                    attesi[p[0]] = attesi.get(p[0], 0) + p[3]
                    attesi[p[1]] = attesi.get(p[1], 0) + p[4]
    avvisi = []
    for nome, info in sorted((sq_doc.get('squadre') or {}).items()):
        att = info.get('attuale') or {}
        partite = att['casa'][0] + att['fuori'][0]
        gol = att['casa'][1] + att['fuori'][1]
        if partite != k - 1:
            avvisi.append(f'squadre.json {nome}: {partite} partite (attese {k - 1})')
        if gol != attesi.get(nome, 0):
            avvisi.append(f'squadre.json {nome}: {gol} gol (attesi {attesi.get(nome, 0)})')
    return avvisi


def _carica_modello(percorso):
    spec = importlib.util.spec_from_file_location('modello_epoca', percorso)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _leggi(percorso):
    with open(percorso, encoding='utf-8') as f:
        return json.load(f)


def _scrivi_json(percorso, obj):
    with open(percorso, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)


def ricostruisci(uscita, da=5, a=16, mod=None, repo=REPO, dati=None, stagioni=None, quote_st=None, altre_rose=None):
    valida_uscita(uscita, repo)
    mod = mod or _carica_modello(os.path.join(repo, 'scripts', 'modello.py'))
    d = os.path.join(repo, 'dati')
    if hasattr(mod, 'DATI'):
        mod.DATI = d  # mantiene le altre rose su questo repo anche con --modello esterno
    if dati is None:
        nomi = {'orari': 'orari.json', 'voti': 'voti.json', 'quote': 'quote.json',
                'titolari_storico': 'titolari-storico.json', 'base': 'base.json', 'statistiche_oggi': 'statistiche.json'}
        dati = {k: _leggi(os.path.join(d, f)) for k, f in nomi.items()}
    stagioni = mod.stagioni_storico(os.path.join(d, 'storico')) if stagioni is None else stagioni
    quote_st = mod.quote_storico(os.path.join(d, 'quote-storico.json.gz')) if quote_st is None else quote_st
    altre_rose = mod.altre_rose() if altre_rose is None else altre_rose
    rose = [(str(x[0]), x[3]) for x in dati['base'].get('p', [])]
    os.makedirs(uscita, exist_ok=True)
    indice = {}
    for k in range(da, a + 1):
        taglio_dt = parse_dt(dati['orari']['giornate'][str(k)]['inizio']) - ANTICIPO_TAGLIO
        taglio_str = taglio_dt.isoformat()
        dir_k = os.path.join(uscita, str(k))
        os.makedirs(dir_k, exist_ok=True)
        file_idx, docs = {}, {}
        for nome in FILE_GIT:
            h7, data_iso, raw, doc = commit_prima(repo, f'dati/{nome}', taglio_dt)
            Path(dir_k, nome).write_bytes(raw)
            file_idx[nome], docs[nome] = {'hash': h7, 'data': data_iso}, doc
        avvisi = []
        if docs['titolari.json'].get('giornata') != k:
            avvisi.append(f'titolari.json: giornata {docs["titolari.json"].get("giornata")} != {k}')
        avvisi.extend(controlla_squadre(docs['squadre.json'], dati['orari'], k))
        voti_k = {**dati['voti'], 'giornate': {gk: gv for gk, gv in dati['voti']['giornate'].items() if int(gk) < k}}
        quote_k = {**dati['quote'], 'giornate': {gk: gv for gk, gv in dati['quote']['giornate'].items() if int(gk) <= k}}
        ts_k = {**dati['titolari_storico'], 'giornate': {gk: gv for gk, gv in dati['titolari_storico']['giornate'].items() if int(gk) < k}}
        orari_k = {**dati['orari'], 'aggiornato': taglio_str, 'giornate': {
            gk: (g if int(gk) < k else {**g, 'partite': [p[:3] for p in g.get('partite') or []]})
            for gk, g in dati['orari']['giornate'].items()
        }}
        quot_att = {pid: v[3] for pid, v in (docs['statistiche.json'].get('giocatori') or {}).items() if len(v) > 3 and v[3]}
        basi_k = [dati['base'], {'p': [[pid, '', '', r] for pid, r in altre_rose]}]
        iniziali_k = docs['statistiche.json'].get('iniziali') or {}
        if hasattr(mod, 'stagione_corrente'):
            kw_corr = {'squadre': None} if 'squadre' in inspect.signature(mod.stagione_corrente).parameters else {}
            corr = mod.stagione_corrente(voti_k['giornate'], orari_k['giornate'], docs['listone.json'],
                                         iniziali_k, stagioni, basi_k, **kw_corr)
        else:
            corr = None
        quote_k_mod = {**quote_st, corr[0]['stagione']: {(c, t): (a, b) for g in quote_k['giornate'].values()
                       for c, t, a, b, *_ in g}} if corr and quote_st else quote_st
        mod_doc = mod.costruisci(stagioni, voti_k['giornate'], rose, iniziali_k, quot_att, adesso=taglio_dt,
                                 quote=quote_k_mod, altre_rose=altre_rose,
                                 **({'corrente': corr} if corr is not None else {}))
        for nome, obj in (('voti.json', voti_k), ('quote.json', quote_k), ('titolari-storico.json', ts_k),
                          ('orari.json', orari_k), ('modello.json', mod_doc)):
            _scrivi_json(os.path.join(dir_k, nome), obj)
        indice[str(k)] = {'taglio': taglio_str, 'file': file_idx, 'avvisi': avvisi}
    out = {'giornate': indice}
    _scrivi_json(os.path.join(uscita, 'indice.json'), out)
    return out


def _prova():
    esiti = falliti = 0
    def verifica(nome, cond, dettaglio=''):
        nonlocal esiti, falliti
        esiti += 1
        falliti += not cond
        print(('  ok   ' if cond else '  NO   ') + nome + (f'  ->  {dettaglio}' if dettaglio != '' else ''))

    def git_commit(r, rel, contenuto, data_iso):
        p = Path(r, rel); p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(contenuto, encoding='utf-8', newline='\n')
        subprocess.run(['git', '-C', r, 'add', rel], check=True, capture_output=True)
        env = {**os.environ, 'GIT_AUTHOR_DATE': data_iso, 'GIT_COMMITTER_DATE': data_iso,
               'GIT_AUTHOR_NAME': 'T', 'GIT_AUTHOR_EMAIL': 't@e', 'GIT_COMMITTER_NAME': 'T', 'GIT_COMMITTER_EMAIL': 't@e'}
        subprocess.run(['git', '-C', r, 'commit', '-m', rel], check=True, env=env, capture_output=True)

    def prova_sicura(fn):
        try: return fn(), None
        except Exception as exc: return None, exc

    with tempfile.TemporaryDirectory() as tmp:
        r = os.path.join(tmp, 'repo')
        os.makedirs(r)
        subprocess.run(['git', '-C', r, 'init'], check=True, capture_output=True)
        git_commit(r, 'dati/infortuni.json', '{"aggiornato":"2026-09-18T18:00:00Z","voci":["v1"]}', '2026-09-18T20:00:00+02:00')
        git_commit(r, 'dati/infortuni.json', '{"aggiornato":"2026-09-18T18:50:00Z","voci":["v2"]}', '2026-09-18T19:50:00+01:00')
        git_commit(r, 'dati/statistiche.json', '{"aggiornato":"2026-09-18T17:00:00+00:00","giocatori":{"1":[1,6,6,10]},"iniziali":{"1":10}}', '2026-09-18T17:05:00+00:00')
        git_commit(r, 'dati/statistiche.json', '{"aggiornato":"2026-09-18T19:00:00+00:00","giocatori":{"1":[1,6,6,99]},"iniziali":{"1":10}}', '2026-09-18T18:30:00+00:00')
        git_commit(r, 'dati/titolari.json', '{"aggiornato":"2026-09-18T12:00:00Z","giornata":4}', '2026-09-18T12:00:00Z')
        git_commit(r, 'dati/squadre.json', json.dumps({'aggiornato': '2026-09-18T12:00:00Z', 'squadre': {
            'Alfa': {'attuale': {'casa': [2, 3, 1, 1], 'fuori': [1, 1, 1, 0]}},
            'Beta': {'attuale': {'casa': [2, 5, 2, 1], 'fuori': [2, 1, 2, 1]}},
        }}), '2026-09-18T12:00:00Z')
        git_commit(r, 'dati/listone.json', '[{"id":1}]', '2026-09-18T20:00:00Z')

        taglio = parse_dt('2026-09-18T18:45:00+00:00')
        res1, e1 = prova_sicura(lambda: commit_prima(r, 'dati/infortuni.json', taglio))
        verifica('1. fusi diversi confrontati come istanti (+02:00/+01:00 vs Z)', e1 is None and res1[3].get('voci') == ['v1'], e1 or res1[1])
        res2, e2 = prova_sicura(lambda: commit_prima(r, 'dati/statistiche.json', taglio))
        verifica('2. aggiornato >= taglio fa scendere al commit precedente', e2 is None and res2[3]['giocatori']['1'][3] == 10, e2 or res2[1])
        _, e6 = prova_sicura(lambda: commit_prima(r, 'dati/listone.json', taglio))
        verifica('6. file assente prima del taglio da errore chiaro col nome', isinstance(e6, FileNotFoundError) and 'listone.json' in str(e6), e6)
        _, e7 = prova_sicura(lambda: valida_uscita(os.path.join(r, 'sotto'), r))
        verifica('7. cartella uscita dentro il repo rifiutata', isinstance(e7, ValueError), e7)

        giornate_base = {
            '1': ('2026-08-22T16:30:00Z', 'Alfa', 'Beta', 2, 1), '2': ('2026-08-29T16:30:00Z', 'Beta', 'Alfa', 0, 2),
            '3': ('2026-09-05T16:30:00Z', 'Alfa', 'Beta', 0, 0), '4': ('2026-09-12T16:30:00Z', 'Beta', 'Alfa', 1, 0),
            '5': ('2026-09-18T18:45:00+00:00', 'Alfa', 'Beta', 3, 2),
        }
        orari_base = {'aggiornato': '2026-12-01T00:00:00+00:00', 'giornate': {
            k: {'inizio': dt, 'partite': [[c, t, dt, gc, gt]]} for k, (dt, c, t, gc, gt) in giornate_base.items()
        }}
        avv5 = controlla_squadre(commit_prima(r, 'dati/squadre.json', taglio)[3], orari_base, 5)
        verifica('5. squadre in ritardo/anticipo segnalano squadra e numero',
                 any('Alfa' in x and '3' in x for x in avv5) and any('Beta' in x and '6' in x for x in avv5), avv5)

        git_commit(r, 'dati/listone.json', '[{"id":1,"v":1}]', '2026-09-18T12:00:00Z')
        mod = _carica_modello(os.path.join(REPO, 'scripts', 'modello.py'))
        st_finte = [{
            'stagione': f'202{s}-2{s + 1}',
            'partite': [[n, 'Alfa' if n % 2 else 'Beta', 'Beta' if n % 2 else 'Alfa', 2, 1] for n in range(1, 39)],
            'quotazioni': {str(10 + i): [10 + i % 5, 10, 'PDCA'[i % 4]] for i in range(8)},
            'giornate': {str(n): {str(10 + i): [6.0 + ((i + n) % 3) * 0.4, 6.2 + ((i + s) % 3), 'PDCA'[i % 4],
                                               'Alfa' if i < 4 else 'Beta'] for i in range(8)} for n in range(1, 39)},
        } for s in range(3)]

        def dati_con(v5, g5, iniz_oggi=10, q6=1.2):
            o = json.loads(json.dumps(orari_base))
            o['giornate']['5']['partite'][0][3:] = g5
            return {
                'orari': o, 'voti': {'aggiornato': '2026-12-01T00:00:00Z', 'giornate': {'4': {'1': [6.0, 6.5]}, '5': {'1': v5}}},
                'quote': {'aggiornato': '2026-12-01T00:00:00Z', 'giornate': {'5': [['Alfa', 'Beta', 1.5, 1.1, 't']], '6': [['Beta', 'Alfa', q6, q6, 't']]}},
                'titolari_storico': {'aggiornato': '2026-12-01T00:00:00Z', 'giornate': {'4': {'t': {'1': 90}}, '5': {'t': {'1': 10}}}},
                'base': {'p': [[1, 'P1', 'Alfa', 'P', 'S1']]}, 'statistiche_oggi': {'iniziali': {'1': iniz_oggi}},
            }

        q_st_finto = {s['stagione']: {('Alfa', 'Beta'): (1.6, 1.1), ('Beta', 'Alfa'): (1.4, 1.2)} for s in st_finte}
        u1, u2 = os.path.join(tmp, 'out1'), os.path.join(tmp, 'out2')
        ind1 = ricostruisci(u1, 5, 5, mod=mod, repo=r, dati=dati_con([6.0, 6.0], [3, 2], 10, 1.2), stagioni=st_finte, quote_st=q_st_finto, altre_rose=())
        ind2 = ricostruisci(u2, 5, 5, mod=mod, repo=r, dati=dati_con([9.5, 15.0], [0, 7], 99, 3.9), stagioni=st_finte, quote_st=q_st_finto, altre_rose=())
        verifica('3. titolari con giornata != k produce avviso nell indice',
                 any('titolari' in x and '4' in x for x in ind1['giornate']['5']['avvisi']), ind1)
        verifica('4. perturbazione voti/gol >= k, quote > k e iniziali_oggi lascia identici modello, voti, orari e titolari-storico',
                 all(Path(u1, '5', n).read_bytes() == Path(u2, '5', n).read_bytes() for n in ('modello.json', 'voti.json', 'orari.json', 'titolari-storico.json')))
        q5, o5 = _leggi(os.path.join(u1, '5', 'quote.json'))['giornate'], _leggi(os.path.join(u1, '5', 'orari.json'))
        verifica('8. quote <= k e orari >= k senza gol con aggiornato = taglio',
                 list(q5) == ['5'] and len(o5['giornate']['5']['partite'][0]) == 3 and o5['aggiornato'] == ind1['giornate']['5']['taglio'])

        # h. taglio = inizio - 15 min: commit 5 min prima NON usato, commit 20 min prima si'
        r_h = os.path.join(tmp, 'repo_h')
        os.makedirs(r_h)
        subprocess.run(['git', '-C', r_h, 'init'], check=True, capture_output=True)
        for rel, contenuto in (
            ('dati/statistiche.json', '{"aggiornato":"2026-09-18T12:00:00Z","giocatori":{"1":[1,6,6,10]},"iniziali":{"1":10}}'),
            ('dati/titolari.json', '{"aggiornato":"2026-09-18T12:00:00Z","giornata":5}'),
            ('dati/squadre.json', json.dumps({'aggiornato': '2026-09-18T12:00:00Z', 'squadre': {
                'Alfa': {'attuale': {'casa': [2, 2, 1, 1], 'fuori': [2, 1, 1, 0]}},
                'Beta': {'attuale': {'casa': [2, 1, 1, 0], 'fuori': [2, 1, 2, 1]}},
            }})),
            ('dati/listone.json', '[{"id":1,"squadra":"Alfa"}]'),
        ):
            git_commit(r_h, rel, contenuto, '2026-09-18T12:00:00Z')
        git_commit(r_h, 'dati/infortuni.json', '{"aggiornato":"2026-09-18T18:25:00Z","voci":["v20"]}', '2026-09-18T18:25:00Z')
        git_commit(r_h, 'dati/infortuni.json', '{"aggiornato":"2026-09-18T18:40:00Z","voci":["v5"]}', '2026-09-18T18:40:00Z')
        u_h = os.path.join(tmp, 'out_h')
        ind_h = ricostruisci(u_h, 5, 5, mod=mod, repo=r_h, dati=dati_con([6.0, 6.0], [3, 2]), stagioni=st_finte, quote_st={}, altre_rose=())
        inf_h = _leggi(os.path.join(u_h, '5', 'infortuni.json'))
        verifica('9. taglio = inizio - 15 min: commit -20 min usato, commit -5 min escluso',
                 inf_h.get('voci') == ['v20'] and ind_h['giornate']['5']['taglio'] == '2026-09-18T18:30:00+00:00',
                 (inf_h.get('voci'), ind_h['giornate']['5']['taglio']))

    print(f'\n{esiti - falliti}/{esiti} verifiche superate')
    return 1 if falliti else 0


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('uscita', nargs='?')
    p.add_argument('--da', type=int, default=5)
    p.add_argument('--a', type=int, default=16)
    p.add_argument('--modello', default=os.path.join(REPO, 'scripts', 'modello.py'))
    p.add_argument('--prova', action='store_true')
    args = p.parse_args()
    if args.prova:
        sys.exit(_prova())
    if not args.uscita:
        p.error("serve la cartella d'uscita oppure --prova")
    ricostruisci(args.uscita, args.da, args.a, _carica_modello(args.modello))
