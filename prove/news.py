"""Misura se le news dei giorni prima dicono qualcosa in più delle sole probabili su chi prenderà voto.

Uso: python prove/news.py <cartella epoca> <cartella news>
     python prove/news.py --prova
"""
import json, os, sys, tempfile
from collections import defaultdict
from datetime import datetime, timedelta
import numpy as np

GRUPPI = ('infortunio', 'convocati+conferenza+probabili', 'squalifica', 'qualsiasi', 'infortunio_non_indisp')
FASCE = ('tit>=80', 'tit60-79', 'tit<60', 'panchina')


def _gruppi_riga(tags, ha_news=True):
    g = {'qualsiasi'} if ha_news else set()
    if 'infortunio' in tags:
        g.add('infortunio')
    if 'squalifica' in tags:
        g.add('squalifica')
    if tags & {'convocati', 'conferenza', 'probabili'}:
        g.add('convocati+conferenza+probabili')
    return g


def misura(epoca, cartella_news, voti_path=None, B=1000, seme=20261225):
    """Carica epoca, voti e news; calcola statistiche per fascia/gruppo e Brier fuori campione."""
    repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    voti_path = voti_path or os.path.join(repo, 'dati', 'voti.json')
    with open(os.path.join(epoca, 'indice.json'), encoding='utf-8') as f:
        indice = json.load(f).get('giornate', {})
    with open(voti_path, encoding='utf-8') as f:
        voti = json.load(f).get('giornate', {})

    righe, saltate, righe_rotte = [], [], 0
    for k in sorted(indice, key=lambda x: (0, int(x)) if str(x).isdigit() else (1, str(x))):
        p_tit = os.path.join(epoca, str(k), 'titolari.json')
        if not os.path.exists(p_tit):
            saltate.append(str(k)); continue
        with open(p_tit, encoding='utf-8') as f:
            tit = json.load(f)
        if str(tit.get('giornata')) != str(k):
            saltate.append(str(k)); continue
        taglio = datetime.fromisoformat(indice[k]['taglio'].replace('Z', '+00:00')).date()
        d_min, d_max = taglio - timedelta(days=4), taglio - timedelta(days=1)
        news_g = defaultdict(set)
        for delta in range(1, 5):
            g_d = taglio - timedelta(days=delta)
            p_n = os.path.join(cartella_news, f'{g_d.year:04d}', f'{g_d.month:02d}', f'{g_d.day:02d}.jsonl')
            if not os.path.exists(p_n):
                continue
            with open(p_n, encoding='utf-8') as f:
                for line in f:
                    if not line.strip():
                        continue
                    try:
                        obj = json.loads(line)
                    except Exception:
                        righe_rotte += 1; continue
                    if obj.get('data') and not (d_min.isoformat() <= obj['data'] <= d_max.isoformat()):
                        continue
                    gr = _gruppi_riga(set(obj.get('tag') or ()))
                    for gi in (obj.get('giocatori') or ()):
                        if isinstance(gi, dict) and gi.get('id') is not None:
                            news_g[str(gi['id'])].update(gr)

        p_list = os.path.join(epoca, str(k), 'listone.json')
        squadra = {}
        if os.path.exists(p_list):
            with open(p_list, encoding='utf-8') as f:
                squadra = {str(x['id']): x['squadra'] for x in json.load(f)}
        voti_k = voti.get(str(k), {})
        sq_ok = {squadra[p] for p, v in voti_k.items() if p in squadra and v and v[0] is not None}
        indisp = {str(p) for p in (tit.get('indisponibili') or {})}
        for orig, blocco in (('titolari', tit.get('titolari') or {}), ('panchina', tit.get('panchina') or {})):
            for pid, perc in blocco.items():
                pid = str(pid)
                if pid in squadra and squadra[pid] not in sq_ok:
                    continue
                fascia = 'panchina' if orig == 'panchina' else ('tit>=80' if perc >= 80 else ('tit60-79' if perc >= 60 else 'tit<60'))
                esito = 1 if (pid in voti_k and voti_k[pid] and voti_k[pid][0] is not None) else 0
                gr = set(news_g.get(pid, ()))
                if 'infortunio' in gr and pid not in indisp:
                    gr.add('infortunio_non_indisp')
                righe.append((str(k), fascia, esito, gr))

    rng = np.random.default_rng(seme)
    tabella, brier, prev_g1 = {}, {}, {}
    righe_f = {fa: [r for r in righe if r[1] == fa] for fa in FASCE}
    righe_uscita = [f'Giornate saltate (giornata!=k): {", ".join(saltate) if saltate else "nessuna"} | Righe news rotte: {righe_rotte}']
    for fa in FASCE:
        rf = righe_f[fa]
        gk = sorted({r[0] for r in rf}, key=lambda x: (0, int(x)) if x.isdigit() else (1, x))
        if not gk:
            continue
        idx_b = rng.integers(0, len(gk), size=(B, len(gk)))
        for gr in GRUPPI:
            tot_n = np.array([sum(1 for r in rf if r[0] == k) for k in gk], float)
            tot_y = np.array([sum(r[2] for r in rf if r[0] == k) for k in gk], float)
            con_n = np.array([sum(1 for r in rf if r[0] == k and gr in r[3]) for k in gk], float)
            con_y = np.array([sum(r[2] for r in rf if r[0] == k and gr in r[3]) for k in gk], float)
            nc, ns = int(con_n.sum()), int((tot_n - con_n).sum())
            pc = float(con_y.sum() / nc) if nc else float('nan')
            ps = float((tot_y - con_y).sum() / ns) if ns else float('nan')
            bc_n, bs_n = con_n[idx_b].sum(1), (tot_n - con_n)[idx_b].sum(1)
            ok = (bc_n > 0) & (bs_n > 0)
            bd = np.where(ok, con_y[idx_b].sum(1) / np.where(ok, bc_n, 1) - (tot_y - con_y)[idx_b].sum(1) / np.where(ok, bs_n, 1), np.nan)
            ic_a = tuple(np.nanpercentile(bd, [2.5, 97.5]).tolist()) if ok.any() else (float('nan'), float('nan'))
            tabella[(fa, gr)] = {'n_con': nc, 'n_senza': ns, 'p_con': pc, 'p_senza': ps, 'diff': pc - ps, 'ic': ic_a}

            db = np.zeros(len(gk))
            for i in range(len(gk)):
                atn, aty = tot_n.sum() - tot_n[i], tot_y.sum() - tot_y[i]
                base = aty / atn if atn > 0 else 0.5
                na, ya = con_n.sum() - con_n[i], con_y.sum() - con_y[i]
                cand = min(1.0, max(0.0, base + ((ya / na - base) * (na / (na + 30.0)) if na > 0 else 0.0)))
                if i == 0:
                    prev_g1[(fa, gr)] = (base, cand)
                db[i] = con_y[i] * ((cand - 1) ** 2 - (base - 1) ** 2) + (con_n[i] - con_y[i]) * (cand ** 2 - base ** 2)
            diff_b = float(db.sum() / tot_n.sum())
            bb = db[idx_b].sum(1) / tot_n[idx_b].sum(1)
            lo, hi = np.percentile(bb, [2.5, 97.5]).tolist()
            giud = 'migliora' if hi < 0 else ('peggiora' if lo > 0 else 'non distinguibile')
            brier[(fa, gr)] = {'diff': diff_b, 'ic': (lo, hi), 'giudizio': giud}
            nota = ' [troppo pochi]' if nc < 30 else ''
            righe_uscita.append(f'{fa:8s} | {gr:30s} | n={nc:3d}{nota:14s} | d_voto={pc-ps:+.3f} [{ic_a[0]:+.3f},{ic_a[1]:+.3f}] | d_brier={diff_b:+.4f} [{lo:+.4f},{hi:+.4f}] -> {giud}')
    return {'n_righe': len(righe), 'righe_rotte': righe_rotte, 'saltate': saltate, 'tabella': tabella,
            'brier': brier, 'prev_g1': prev_g1, 'testo': '\n'.join(righe_uscita)}


def _scrivi_json(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(obj, f)


def _crea_finti(radice, extra_news=None, rinviata_sq=None, effetto=False, rotta=False):
    epoca, news_dir, voti_path = os.path.join(radice, 'epoca'), os.path.join(radice, 'news'), os.path.join(radice, 'voti.json')
    giornate_idx, voti_g, rng = {}, {}, np.random.default_rng(42)
    for k in range(1, 13):
        ks, taglio = str(k), datetime(2026, 9, 1).date() + timedelta(days=7 * k)
        giornate_idx[ks] = {'taglio': f'{taglio.isoformat()}T18:00:00+00:00'}
        _scrivi_json(os.path.join(epoca, ks, 'listone.json'), [{'id': i, 'squadra': 'SqA' if i < 25 else 'SqB'} for i in range(1, 51)])
        _scrivi_json(os.path.join(epoca, ks, 'titolari.json'),
                     {'giornata': k, 'squadre': ['SqA', 'SqB'], 'titolari': {str(i): 85 for i in range(1, 41)}, 'panchina': {}, 'indisponibili': {}})
        g_n = taglio - timedelta(days=1)
        p_n = os.path.join(news_dir, f'{g_n.year:04d}', f'{g_n.month:02d}', f'{g_n.day:02d}.jsonl')
        os.makedirs(os.path.dirname(p_n), exist_ok=True)
        with open(p_n, 'w', encoding='utf-8', newline='\n') as f:
            for ip in range(1, 6):
                riga = {'data': g_n.isoformat(), 'tag': ['infortunio'], 'giocatori': [{'id': ip if ip % 2 else str(ip)}],
                        'titolo': 'TITOLO_SEGRETO', 'sommario': 'SOMMARIO_SEGRETO', 'link': 'https://segreto.example'}
                f.write(json.dumps(riga) + ('\n' + json.dumps(riga) if ip == 1 else '') + '\n')
            if extra_news:
                extra_news(f, taglio, k)
            if rotta and k == 1:
                f.write('{json rotto\n')
        voti_k = {}
        for i in range(1, 51):
            sq = 'SqA' if i < 25 else 'SqB'
            if rinviata_sq == sq and k == 1:
                continue
            if rng.random() < ((0.4 if i <= 5 else 0.9) if effetto else 0.85):
                voti_k[str(i)] = [6.0, 6.0]
        voti_g[ks] = voti_k
    _scrivi_json(os.path.join(epoca, 'indice.json'), {'giornate': giornate_idx})
    _scrivi_json(voti_path, {'giornate': voti_g})
    return epoca, news_dir, voti_path


def esegui_prove():
    esiti = falliti = 0
    def verifica(nome, cond, dettaglio=''):
        nonlocal esiti, falliti
        esiti += 1; falliti += not cond
        print(('  ok   ' if cond else '  NO   ') + nome + (f'  ->  {dettaglio}' if dettaglio != '' else ''))

    with tempfile.TemporaryDirectory() as d:
        ep1, nw1, vp1 = _crea_finti(os.path.join(d, 'p1'), effetto=True)
        r1 = misura(ep1, nw1, vp1, B=300)
        r2 = misura(*_crea_finti(os.path.join(d, 'p1b'), effetto=True,
                    extra_news=lambda f, t, k: f.write(json.dumps({'data': t.isoformat(), 'tag': ['squalifica'], 'giocatori': [{'id': 10}]}) + '\n')), B=300)
        verifica('1a. fuga: news del giorno del taglio ignorata', r1['testo'] == r2['testo'])
        v_mod = json.load(open(vp1, encoding='utf-8'))
        v_mod['giornate']['1'] = {'24': [6.0, 6.0], '45': [6.0, 6.0]}
        vp1z = os.path.join(d, 'voti_1z.json')
        _scrivi_json(vp1z, v_mod)
        verifica('1b. fuga: voti della giornata lasciata fuori non cambiano la sua previsione', r1['prev_g1'] == misura(ep1, nw1, vp1z, B=300)['prev_g1'])
        r3 = misura(*_crea_finti(os.path.join(d, 'p2'), rinviata_sq='SqA'), B=200)
        verifica('2. partita rinviata: squadra senza voti esclusa dal conto', r3['n_righe'] == 11 * 40 + 16, r3['n_righe'])
        verifica('3. news doppie contano una volta', r1['tabella'][('tit>=80', 'infortunio')]['n_con'] == 60)
        r4 = misura(*_crea_finti(os.path.join(d, 'p4'), rotta=True,
                    extra_news=lambda f, t, k: f.write(json.dumps({'data': (t - timedelta(days=1)).isoformat(), 'tag': ['infortunio'], 'giocatori': []}) + '\n')), B=200)
        verifica('4. riga rotta contata, news senza giocatori e id int/str gestiti', r4['righe_rotte'] == 1 and r4['tabella'][('tit>=80', 'infortunio')]['n_con'] == 60)
        verifica('5a. effetto piantato ritrovato e migliora', r1['brier'][('tit>=80', 'infortunio')]['giudizio'] == 'migliora', r1['brier'][('tit>=80', 'infortunio')])
        r0 = misura(*_crea_finti(os.path.join(d, 'p5'), effetto=False), B=300)
        verifica('5b. nessun effetto -> non migliora', r0['brier'][('tit>=80', 'infortunio')]['giudizio'] != 'migliora', r0['brier'][('tit>=80', 'infortunio')])
        verifica('6. nessun titolo, sommario o link in uscita', not any(s in r1['testo'] for s in ('TITOLO_SEGRETO', 'SOMMARIO_SEGRETO', 'segreto.example')))
    print(f'\n{esiti - falliti}/{esiti} verifiche superate')
    sys.exit(1 if falliti else 0)


if __name__ == '__main__':
    if len(sys.argv) == 2 and sys.argv[1] == '--prova':
        esegui_prove()
    elif len(sys.argv) == 3:
        print(misura(sys.argv[1], sys.argv[2])['testo'])
    else:
        sys.exit('Uso: python prove/news.py <epoca> <news> | --prova')
