"""Misura se l'assenza di un titolare fisso cambia il rendimento dei compagni di reparto
oltre ciò che il modello del fantavoto (scripts/modello.py) sa già. Misura soltanto.

Uso: python prove/assenti.py           misura completa
     python prove/assenti.py --prova   verifiche sui casi cattivi
"""
import importlib.util, json, os, sys, time
from collections import defaultdict
import numpy as np

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('pesi', os.path.join(REPO, 'prove', 'pesi.py'))
pesi = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pesi)
mod = pesi.mod


def assenze_stagioni(stagioni):
    """Per ogni (stagione, giornata, id) con squadra a >=5 gare giocate prima di n e >=11 voti in n:
    (fisso, ass) dove ass conta gli altri titolari fissi di (squadra, ruolo) assenti in n."""
    out = {}
    for st in stagioni:
        nome, storia = st['stagione'], defaultdict(list)
        for n in range(1, 39):
            in_n = defaultdict(dict)
            for pid, r in st['giornate'].get(str(n), {}).items():
                if r[3] is not None:
                    in_n[r[3]][pid] = r[2]
            for sq, pres in in_n.items():
                if len(pres) < 11:
                    continue
                if len(storia[sq]) >= 5:
                    ultime5 = storia[sq][-5:]
                    fissi = defaultdict(set)
                    for pid in {p for u in ultime5 for p in u}:
                        for ruolo in mod.RUOLI:
                            if sum(1 for u in ultime5 if u.get(pid) == ruolo) >= 4:
                                fissi[ruolo].add(pid)
                    for pid, ruolo in pres.items():
                        if ruolo in mod.RUOLI:
                            ass = sum(1 for p in fissi[ruolo] if p != pid and pres.get(p) != ruolo)
                            out[(nome, n, pid)] = (pid in fissi[ruolo], ass)
                storia[sq].append(pres)
    return out


def serie_definite(dati, assenze, esami, quale, ruolo):
    po, y, bl = dati.previsioni(pesi.OGGI, esami, quale, True, ruolo)
    j = 7 if quale == 'fv' else 8
    righe = dati.righe(pesi.OGGI['K'])
    chiavi = [(x[0], x[9], x[10]) for nome in esami for x in righe if x[0] == nome and x[1] == ruolo and x[j] is not None]
    ok = np.array([c in assenze for c in chiavi], bool)
    fisso = np.array([assenze[c][0] for c, m in zip(chiavi, ok) if m], bool)
    ass = np.array([assenze[c][1] for c, m in zip(chiavi, ok) if m], int)
    return po[ok], y[ok], bl[ok], fisso, ass


def stima_g(dati, assenze, S, quale, ruolo):
    nomi_prec = dati.nomi[1:S]
    g = {False: [0.0, 0.0, 0.0], True: [0.0, 0.0, 0.0]}
    if not nomi_prec:
        return g
    po, y, _, fisso, ass = serie_definite(dati, assenze, nomi_prec, quale, ruolo)
    res = y - po
    ok = ~np.isnan(res)
    for f in (False, True):
        for a in (0, 1, 2):
            m = ok & (fisso == f) & (np.minimum(ass, 2) == a)
            n = int(m.sum())
            if n:
                g[f][a] = float(res[m].sum() / (n + 200))
    return g


def misura_a(po, y, blocco, fisso, ass):
    res = y - po
    _, quale = np.unique(blocco[:, 0] * 100 + blocco[:, 1], return_inverse=True)
    B = int(quale.max()) + 1 if len(quale) else 0
    out = {}
    for f in (True, False):
        m0, m1 = (fisso == f) & (ass == 0), (fisso == f) & (ass >= 1)
        n0, n1 = int(m0.sum()), int(m1.sum())
        if not n0 or not n1:
            out[f] = {'n0': n0, 'n1': n1}
            continue
        s1, k1 = np.bincount(quale, res * m1, B), np.bincount(quale, m1.astype(float), B)
        s0, k0 = np.bincount(quale, res * m0, B), np.bincount(quale, m0.astype(float), B)
        volte = np.random.default_rng(pesi.SEME).multinomial(B, np.full(B, 1 / B), size=pesi.RICAMPIONI)
        d1, d0 = volte @ k1, volte @ k0
        validi = (d1 > 0) & (d0 > 0)
        boot = (volte[validi] @ s1) / d1[validi] - (volte[validi] @ s0) / d0[validi]
        lo, hi = np.percentile(boot, [2.5, 97.5])
        out[f] = {'n0': n0, 'n1': n1, 'm0': float(res[m0].mean()), 'm1': float(res[m1].mean()),
                  'diff': float(res[m1].mean() - res[m0].mean()), 'ci': (float(lo), float(hi))}
    return out


def misura_b(dati, assenze, esami, quale, ruolo):
    pcs, pos, ys, bls = [], [], [], []
    for nome in esami:
        po, y, bl, fisso, ass = serie_definite(dati, assenze, [nome], quale, ruolo)
        g = stima_g(dati, assenze, dati.nomi.index(nome), quale, ruolo)
        pc = po + np.array([g[bool(f)][min(int(a), 2)] for f, a in zip(fisso, ass)])
        pcs.append(pc); pos.append(po); ys.append(y); bls.append(bl)
    return pesi.confronto(np.concatenate(pcs), np.concatenate(pos), np.concatenate(ys), np.concatenate(bls))


def verdetto_ruolo(m):
    return pesi.giudizio(m['ci_mse'], -1)


def main():
    t0 = time.time()
    dati = pesi.dati_veri()
    assenze = assenze_stagioni(dati.stagioni)
    print('\nNOTA: l\'assenza vera nella giornata n è nota solo a fatti avvenuti; usarla come se si sapesse prima dà il TETTO MASSIMO del guadagno.')
    for quale, titolo in (('fv', 'fantavoto'), ('voto', 'voto')):
        print(f'\n=== [{titolo}, con quote] a) residuo medio (vero - OGGI) su SCELTA + CONFERMA')
        for r in mod.RUOLI:
            po, y, bl, fisso, ass = serie_definite(dati, assenze, pesi.SCELTA + pesi.CONFERMA, quale, r)
            a = misura_a(po, y, bl, fisso, ass)
            print(f'{r} (righe ass>=1: {int((ass >= 1).sum())}/{len(ass)})')
            for f, et in ((True, '  compagni (fisso)    '), (False, '  sostituti (non fisso)')):
                x = a[f]
                if 'diff' not in x:
                    print(f'{et}: ass=0 n={x["n0"]}, ass>=1 n={x["n1"]} (dati insufficienti)')
                else:
                    print(f'{et}: ass=0 {x["m0"]:+.4f} (n={x["n0"]}) | ass>=1 {x["m1"]:+.4f} (n={x["n1"]}) | Δ {x["diff"]:+.4f} [{x["ci"][0]:+.4f} {x["ci"][1]:+.4f}]')
        print(f'\n=== [{titolo}, con quote] b) correzione fuori campione (g ristretta n/(n+200)) contro OGGI')
        for et, es in [('SCELTA', pesi.SCELTA)] + [(f'CONFERMA {c}', [c]) for c in pesi.CONFERMA]:
            print(f'\n--- {et}')
            for r in mod.RUOLI:
                pesi.riga(f'{r:<28}', misura_b(dati, assenze, es, quale, r))
        print(f'\n--- Verdetto finale [{titolo}] su CONFERMA insieme')
        for r in mod.RUOLI:
            m = misura_b(dati, assenze, pesi.CONFERMA, quale, r)
            print(f'  {r}: {verdetto_ruolo(m)} (Δmse {m["dmse"]:+.4f} [{m["ci_mse"][0]:+.4f} {m["ci_mse"][1]:+.4f}])')
    print(f'\ntempo: {time.time() - t0:.0f} s')


# ---------------------------------------------------------------- verifiche
def caso_fuga():
    st, quote = pesi.finte()
    rotta, n = json.loads(json.dumps(st)), 20
    for g in range(n, 39):
        for r in rotta[3]['giornate'][str(g)].values():
            r[0], r[1] = 1.0, 25.0
    a, b = pesi.Dati(st, quote), pesi.Dati(rotta, quote)
    aa, ab = assenze_stagioni(st), assenze_stagioni(rotta)
    fissi_uguali = all(aa.get((pesi.NOMI[3], n, k)) == ab.get((pesi.NOMI[3], n, k))
                       for k in st[3]['giornate'][str(n)]) and len(aa) > 0
    return fissi_uguali and stima_g(a, aa, 3, 'fv', 'D') == stima_g(b, ab, 3, 'fv', 'D')


def caso_rinviata():
    st, _ = pesi.finte()
    s, sq = st[0], pesi.SQUADRE[0]
    for pid in [k for k, v in list(s['giornate']['6'].items()) if v[3] == sq]:
        del s['giornate']['6'][pid]
    tolto = next(k for k, v in s['giornate']['7'].items() if v[3] == sq and v[2] == 'D')
    del s['giornate']['7'][tolto]
    s['giornate']['7']['9999'] = [6.0, 6.0, 'D', sq]
    ass = assenze_stagioni([s])
    nessuno_in_6 = not any(k[1] == 6 and s['giornate']['6'].get(k[2], [None]*4)[3] == sq for k in ass)
    compagno_7 = next(k for k, v in s['giornate']['7'].items() if v[3] == sq and v[2] == 'D' and k != '9999')
    return nessuno_in_6 and ass.get((s['stagione'], 6, tolto)) is None and ass[(s['stagione'], 7, compagno_7)] == (True, 1)


def caso_cambio_squadra():
    st, _ = pesi.finte()
    s, vecchia, nuova = st[0], pesi.SQUADRE[0], pesi.SQUADRE[1]
    pid = next(k for k, v in s['giornate']['1'].items() if v[3] == vecchia and v[2] == 'C')
    for g in range(10, 20):
        del s['giornate'][str(g)][pid]
        s['giornate'][str(g)]['9999'] = [6.0, 6.0, 'C', vecchia]
        s['giornate'][str(g)][pid] = [6.0, 6.0, 'C', nuova]
    ass = assenze_stagioni([s])
    comp_v = next(k for k, v in s['giornate']['11'].items() if v[3] == vecchia and v[2] == 'C' and k != '9999')
    comp_n = next(k for k, v in s['giornate']['10'].items() if v[3] == nuova and v[2] == 'C' and k != pid)
    return (ass[(s['stagione'], 11, pid)][0] is False and ass[(s['stagione'], 11, comp_v)][1] == 1
            and ass[(s['stagione'], 14, pid)][0] is True and ass[(s['stagione'], 12, comp_v)][1] == 0
            and ass[(s['stagione'], 10, comp_n)][0] is True)


def caso_non_conta_se_stesso():
    st, _ = pesi.finte()
    ass = assenze_stagioni([st[0]])
    pid = next(k for k, v in st[0]['giornate']['10'].items() if v[2] == 'P')
    return ass[(st[0]['stagione'], 10, pid)] == (True, 0)


def caso_effetto_piantato():
    st, quote = pesi.finte()
    m0 = misura_b(pesi.Dati(st, quote), assenze_stagioni(st), [pesi.NOMI[3]], 'fv', 'D')
    st_eff = json.loads(json.dumps(st))
    for s in st_eff:
        for n in range(6, 39):
            if n % 5 == 0:
                g = s['giornate'][str(n)]
                for sq in pesi.SQUADRE:
                    ass_d = [k for k, v in list(g.items()) if v[3] == sq and v[2] == 'D']
                    del g[ass_d[0]]
                    g['999' + sq] = [6.0, 6.0, 'D', sq]
                    for k in ass_d[1:]:
                        g[k][1] += 0.8
    d1, a1 = pesi.Dati(st_eff, quote), assenze_stagioni(st_eff)
    g1, m1 = stima_g(d1, a1, 3, 'fv', 'D'), misura_b(d1, a1, [pesi.NOMI[3]], 'fv', 'D')
    return g1[True][1] > 0.3 and verdetto_ruolo(m1) == 'migliora' and verdetto_ruolo(m0) != 'migliora'


def caso_incertezza():
    return verdetto_ruolo({'ci_mse': (-0.05, 0.04)}) == 'non distinguibile'


def prova():
    casi = [('1. fuga: fissi e g non vedono la giornata/stagione esaminata né le successive', caso_fuga),
            ('2. giornata rinviata: nessun assente e non conta fra le ultime 5 giocate', caso_rinviata),
            ('3. cambio squadra: non fisso finché 4/5 lì, non assente nella vecchia oltre 5 gare', caso_cambio_squadra),
            ('4. il giocatore stesso non conta mai fra i propri assenti', caso_non_conta_se_stesso),
            ('5. effetto finto piantato (+0,8) ritrovato e «migliora»; senza effetto non «migliora»', caso_effetto_piantato),
            ('6. differenza dentro l\'incertezza -> «non distinguibile»', caso_incertezza)]
    buoni = 0
    for nome, f in casi:
        try:
            ok, perche = bool(f()), ''
        except Exception as e:
            ok, perche = False, f'  ->  {type(e).__name__}: {e}'
        buoni += ok
        print(('  ok   ' if ok else '  NO   ') + nome + perche)
    print(f'{buoni}/{len(casi)} verifiche superate')
    return 0 if buoni == len(casi) else 1


if __name__ == '__main__':
    if '--prova' in sys.argv:
        sys.exit(prova())
    main()
