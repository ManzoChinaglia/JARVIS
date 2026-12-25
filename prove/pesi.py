"""Misura fuori campione se i pesi del modello del fantavoto (scripts/modello.py) si possono
migliorare: «oggi» contro candidato, a origine mobile, con l'incertezza da bootstrap a blocchi di
giornata. Misura soltanto: non scrive niente. Gira solo sul PC (usa numpy).

Uso: python prove/pesi.py           misura completa
     python prove/pesi.py --prova   le verifiche, su stagioni finte
"""
import importlib.util, itertools, json, math, os, random, sys, time
from collections import Counter
import numpy as np

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('modello', os.path.join(REPO, 'scripts', 'modello.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

# ---------------------------------------------------------------- misura
OGGI = dict(corso=False, h=math.inf, lam=mod.LAMBDA, K=mod.K)
SCELTA = ['2019-20', '2020-21', '2021-22', '2022-23', '2023-24']
CONFERMA = ['2024-25', '2025-26', '2026-27']
CORRENTE = '2026-27'
GRIGLIA = dict(corso=(False, True), h=(math.inf, 6, 3, 1.5), lam=(10.0, 1, 100, 1000), K=(5, 3, 8, 12))
RICAMPIONI, SEME = 2000, 20261225


def stagione_corrente(voti, orari, listone, iniziali, storiche, basi):
    """La stagione in corso nel formato di dati/storico/: (stagione, presenze scartate per motivo,
    id senza quotazione iniziale). La squadra è quella del listone di oggi, il ruolo quello dello
    storico più recente e, in mancanza, delle rose (basi)."""
    ruoli = {}
    for base in basi:
        ruoli.update({str(a[0]): a[3] for a in base.get('p', [])})
    for st in sorted(storiche, key=lambda s: s['stagione']):
        ruoli.update({i: q[2] for i, q in (st.get('quotazioni') or {}).items()})
    squadra = {str(x['id']): x['squadra'] for x in listone}
    partite = [[int(n), p[0], p[1], p[3] if len(p) > 3 else None, p[4] if len(p) > 4 else None]
               for n, g in orari.items() for p in g.get('partite', [])]
    turni = Counter((sq, p[0]) for p in partite for sq in p[1:3])
    giornate, scarti, senza = {}, Counter(), set()
    for n, presenze in voti.items():
        g = giornate[n] = {}
        for i, (voto, fv) in presenze.items():
            ruolo, sq = ruoli.get(i, '?'), squadra.get(i)
            g[i] = [voto, fv, ruolo, sq]           # ruolo '?': righe_e_storie la salta del tutto
            if ruolo not in mod.RUOLI:
                scarti['ruolo sconosciuto'] += 1
            elif sq is None:
                scarti['squadra sconosciuta'] += 1
            elif turni[(sq, int(n))] != 1:
                scarti['partita non abbinata'] += 1
            elif not iniziali.get(i):
                scarti['senza quotazione iniziale'] += 1
                senza.add(i)                       # la storia resta, la riga si toglie (togli)
    quot = {i: [q, q, ruoli[i]] for i, q in iniziali.items() if q and i in ruoli}
    return {'stagione': CORRENTE, 'giornate': giornate, 'partite': partite, 'quotazioni': quot}, scarti, senza


def togli(righe, senza):
    """Via le righe della stagione in corso di chi non ha la quotazione iniziale."""
    return [x for x in righe if not (x[0] == CORRENTE and x[10] in senza)]


class Serie:
    """Le righe di un ruolo per (fantavoto o voto, con o senza quote) in vettori, con le equazioni
    normali A = Σxxᵀ e b = Σxy già sommate per stagione e giornata."""
    def __init__(self, righe, nomi, quale, conq, ruolo):
        j, t = ((7, 2) if quale == 'fv' else (8, 3)) if conq else ((4, 2) if quale == 'fv' else (5, 3))
        tr = [x for x in righe if x[1] == ruolo and x[j] is not None]
        self.X = np.array([x[j] for x in tr], float).reshape(len(tr), len(mod.VOCI))
        self.y = np.array([x[t] for x in tr], float)
        self.s = np.array([nomi.index(x[0]) for x in tr], int)
        self.n = np.array([x[9] for x in tr], int)
        k = self.X.shape[1]
        self.A, self.b = np.zeros((len(nomi), 39, k, k)), np.zeros((len(nomi), 39, k))
        np.add.at(self.A, (self.s, self.n), self.X[:, :, None] * self.X[:, None, :])
        np.add.at(self.b, (self.s, self.n), self.X * self.y[:, None])


def coefficienti(se, S, cfg):
    """I coefficienti per l'esame della stagione numero S: uno per giornata (39 × voci) con
    `corso`, altrimenti uno solo ripetuto. Entrano solo le stagioni prima di S e, con `corso`,
    le giornate < n di S. NaN dove non c'è niente su cui addestrare."""
    # peso 2^(-età/h): la stagione prima ha età 1, quella in corso 0.
    # I pesi riducono le righe effettive, quindi a parità di LAMBDA il ridge pesa di più con h
    # piccolo (e un poco anche la stagione in corso): voluto, non si corregge.
    w = 2.0 ** (-(S - np.arange(S)) / cfg['h'])
    A = np.tensordot(w, se.A[:S].sum(axis=1), 1)
    b = np.tensordot(w, se.b[:S].sum(axis=1), 1)
    A, b = np.repeat(A[None], 39, 0), np.repeat(b[None], 39, 0)
    if cfg['corso']:
        A[1:] += np.cumsum(se.A[S], axis=0)[:-1]
        b[1:] += np.cumsum(se.b[S], axis=0)[:-1]
    pieno = A[:, 0, 0] > 0
    pena = cfg['lam'] * np.eye(A.shape[1])
    pena[0, 0] = 0                                  # la costante non si penalizza, come in ridge()
    beta = np.full(b.shape, np.nan)
    beta[pieno] = np.linalg.solve(A[pieno] + pena, b[pieno][..., None])[..., 0]
    return beta


class Dati:
    """Le righe per ogni K (K entra nelle voci, quindi si ricalcolano) e le serie già pronte."""
    def __init__(self, stagioni, quote, senza=frozenset()):
        self.stagioni, self.quote, self.senza = stagioni, quote, senza
        self.nomi = [s['stagione'] for s in stagioni]
        self._righe, self._serie = {}, {}

    def righe(self, K):
        if K not in self._righe:
            prima, mod.K = mod.K, K
            try:
                self._righe[K] = togli(mod.righe_e_storie(self.stagioni, self.quote)[0], self.senza)
            finally:
                mod.K = prima
        return self._righe[K]

    def serie(self, K, quale, conq, ruolo):
        chiave = (K, quale, conq, ruolo)
        if chiave not in self._serie:
            self._serie[chiave] = Serie(self.righe(K), self.nomi, quale, conq, ruolo)
        return self._serie[chiave]

    def previsioni(self, cfg, esami, quale, conq, ruolo):
        """(previsioni, veri, blocchi [stagione, giornata]) sulle righe degli esami"""
        se = self.serie(cfg['K'], quale, conq, ruolo)
        p, y, blocco = [], [], []
        for nome in esami:
            S = self.nomi.index(nome)
            m = se.s == S
            p.append(np.einsum('ij,ij->i', se.X[m], coefficienti(se, S, cfg)[se.n[m]]))
            y.append(se.y[m])
            blocco.append(np.stack([se.s[m], se.n[m]], 1))
        return np.concatenate(p), np.concatenate(y), np.concatenate(blocco)


def ranghi(v):
    _, dove, quanti = np.unique(v, return_inverse=True, return_counts=True)
    return (np.cumsum(quanti) - (quanti - 1) / 2)[dove]


def spearman(p, y):
    a, b = ranghi(p), ranghi(y)
    a, b = a - a.mean(), b - b.mean()
    d = math.sqrt((a @ a) * (b @ b))
    return (a @ b) / d if d else None


def intervallo(num, den):
    """95% del rapporto Σnum/Σden ricampionando i blocchi (giornate) con ripetizione."""
    B = len(num)
    volte = np.random.default_rng(SEME).multinomial(B, np.full(B, 1 / B), size=RICAMPIONI)
    lo, hi = np.percentile((volte @ num) / (volte @ den), [2.5, 97.5])
    return float(lo), float(hi)


def confronto(pc, po, y, blocco):
    """Candidato (pc) contro oggi (po) sulle stesse righe: differenza di errore quadratico medio e
    di Spearman dentro (stagione, giornata) con almeno 8 giocatori, pesata sui giocatori."""
    if np.isnan(pc).any() or np.isnan(po).any():
        raise ValueError('righe senza previsione: niente su cui addestrare')
    _, quale = np.unique(blocco[:, 0] * 100 + blocco[:, 1], return_inverse=True)
    quanti = np.bincount(quale).astype(float)
    d = np.bincount(quale, (pc - y) ** 2 - (po - y) ** 2)
    num, den, oggi = [], [], []
    for g in range(len(quanti)):
        m = quale == g
        if quanti[g] >= 8:
            rc, ro = spearman(pc[m], y[m]), spearman(po[m], y[m])
            if rc is not None and ro is not None:
                num.append((rc - ro) * quanti[g]); den.append(quanti[g]); oggi.append(ro * quanti[g])
    num, den = np.array(num), np.array(den)
    return {'n': len(y), 'mse': float(np.mean((po - y) ** 2)), 'dmse': float(d.sum() / quanti.sum()),
            'ci_mse': intervallo(d, quanti), 'rho': float(sum(oggi) / den.sum()),
            'drho': float(num.sum() / den.sum()), 'ci_rho': intervallo(num, den)}


def giudizio(ci, buono):
    """buono = il segno che vuol dire meglio (-1 per l'errore, +1 per l'ordinamento)"""
    lo, hi = ci
    if lo <= 0 <= hi:
        return 'non distinguibile'
    return 'migliora' if (lo > 0) == (buono > 0) else 'peggiora'


def misura(dati, cfg, esami, quale, conq, ruolo):
    pc, y, blocco = dati.previsioni(cfg, esami, quale, conq, ruolo)
    po, yo, _ = dati.previsioni(OGGI, esami, quale, conq, ruolo)
    assert np.array_equal(y, yo)
    return confronto(pc, po, y, blocco)


def ripiego(dati, nome, ruolo):
    """Il calcolo di prima per l'esame `nome`: PESI_APP contro il peso dell'avversario ristimato
    (minimi quadrati, senza intercetta) sulle sole stagioni prima, retta compresa."""
    S = dati.nomi.index(nome)
    tutte = [x for x in dati.righe(OGGI['K']) if x[1] == ruolo]
    prima = [x for x in tutte if dati.nomi.index(x[0]) < S]
    esame = [x for x in tutte if x[0] == nome]
    q, f = np.array([x[6][3] for x in prima], float), np.array([x[2] for x in prima], float)
    var = ((q - q.mean()) ** 2).sum()
    bq = max(0.0, float((q - q.mean()) @ (f - f.mean()) / var)) if var else 0.0
    aq = f.mean() - bq * q.mean()

    def parti(righe):
        ns, media, _, qi, d = np.array([x[6] for x in righe], float).T
        return (ns * media + OGGI['K'] * (aq + bq * qi)) / (ns + OGGI['K']), d
    base, d = parti(prima)
    peso = float(d @ (f - base) / (d @ d))
    base, d = parti(esame)
    return {'peso': peso, 'oggi': base + mod.PESI_APP[ruolo] * d, 'nuovo': base + peso * d,
            'y': np.array([x[2] for x in esame], float),
            'blocco': np.array([[S, x[9]] for x in esame], int)}


# ---------------------------------------------------------------- stampa
def nome_cfg(cfg):
    pezzi = [f'{k}={"sì" if v is True else v}' for k, v in cfg.items() if v != OGGI[k]]
    return ' '.join(pezzi) or 'oggi'


def riga(testa, m):
    a, b = m['ci_mse']
    c, d = m['ci_rho']
    print(f'{testa} n={m["n"]:>5} | mse {m["mse"]:.4f} Δ {m["dmse"]:+.4f} [{a:+.4f} {b:+.4f}] {giudizio(m["ci_mse"], -1):<17}'
          f' | rho {m["rho"]:.3f} Δ {m["drho"]:+.4f} [{c:+.4f} {d:+.4f}] {giudizio(m["ci_rho"], 1)}')


def tabella(dati, candidati, titolo, esami):
    print(f'\n--- {titolo} (Δ = candidato - oggi; mse: negativo è meglio; rho: positivo è meglio)')
    for (quale, nome), (conq, serie) in itertools.product((('fv', 'fantavoto'), ('voto', 'voto')),
                                                         ((True, 'con quote'), (False, 'senza quote'))):
        print(f'\n[{nome}, {serie}]')
        for cfg, r in itertools.product(candidati, mod.RUOLI):
            riga(f'{nome_cfg(cfg):<28} {r}', misura(dati, cfg, esami, quale, conq, r))


def punteggio(dati, cfg):
    """Il criterio di scelta: errore quadratico medio del fantavoto con quote, somma dei ruoli,
    sui soli esami di SCELTA."""
    tot = 0.0
    for r in mod.RUOLI:
        p, y, _ = dati.previsioni(cfg, SCELTA, 'fv', True, r)
        tot += float(np.mean((p - y) ** 2))
    return tot


def dati_veri():
    storiche = mod.stagioni_storico()
    basi = [mod.leggi_json('base.json'), mod.leggi_json(os.path.join('qi', 'base.json'))]
    st, scarti, senza = stagione_corrente(
        mod.leggi_json('voti.json')['giornate'], mod.leggi_json('orari.json')['giornate'], mod.leggi_json('listone.json'),
        mod.leggi_json('statistiche.json')['iniziali'], storiche, basi)
    quote = mod.quote_storico()
    quote[CORRENTE] = {(c, t): (a, b) for g in mod.leggi_json('quote.json')['giornate'].values() for c, t, a, b, _ in g}
    dati = Dati(storiche + [st], quote, senza)
    totale = sum(len(g) for g in st['giornate'].values())
    qui = [x for x in dati.righe(OGGI['K']) if x[0] == CORRENTE]
    print(f'stagione in corso: giornate {min(map(int, st["giornate"]))}-{max(map(int, st["giornate"]))}, {totale} presenze, '
          f'{len(qui)} righe, {sum(1 for x in qui if x[7] is None)} senza quote; fuori {sum(scarti.values())}: {dict(scarti)}')
    assert len(qui) + sum(scarti.values()) == totale
    return dati


def main():
    t0 = time.time()
    dati = dati_veri()
    singoli = [{**OGGI, k: v} for k, valori in GRIGLIA.items() for v in valori[1:]]
    griglia = [dict(zip(GRIGLIA, v)) for v in itertools.product(*GRIGLIA.values())]     # la prima è oggi
    punti = sorted(((punteggio(dati, c), i) for i, c in enumerate(griglia)))
    migliore = griglia[punti[0][1]]
    base = punteggio(dati, OGGI)
    print(f'\n=== FASE 1, SCELTA (solo esami {SCELTA[0]} … {SCELTA[-1]}): somma sui ruoli del mse fantavoto con quote')
    print(f'oggi {base:.4f}; le prime 8 di {len(griglia)} combinazioni:')
    for p, i in punti[:8]:
        print(f'  {p:.4f}  Δ {p - base:+.4f}  {nome_cfg(griglia[i])}')
    print(f'SCELTA: {nome_cfg(migliore)}')
    candidati = singoli + ([migliore] if migliore != OGGI and migliore not in singoli else [])
    tabella(dati, candidati, f'scelta, esami {SCELTA[0]} … {SCELTA[-1]} (la combinazione scelta qui è ottimista)', SCELTA)

    print(f'\n=== FASE 2, CONFERMA (non cambia la scelta: {nome_cfg(migliore)})')
    for nome in CONFERMA:
        tabella(dati, candidati, f'conferma {nome}', [nome])

    print('\n=== e) PESI del calcolo di ripiego: oggi contro ristimati sulle stagioni prima (fantavoto)')
    for nome in CONFERMA:
        print(f'\n--- conferma {nome}')
        for r in mod.RUOLI:
            x = ripiego(dati, nome, r)
            riga(f'PESI {r} {mod.PESI_APP[r]} -> {x["peso"]:+.3f}       ', confronto(x['nuovo'], x['oggi'], x['y'], x['blocco']))
    print(f'\ntempo: {time.time() - t0:.0f} s; bootstrap {RICAMPIONI} ricampioni di giornate, seme {SEME}')


# ---------------------------------------------------------------- verifiche
SQUADRE = ['Alfa', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta']
FORMA = 'PDDDDCCCAAA'
NOMI = ['2021-22', '2022-23', '2023-24', '2024-25']


def stagione_finta(nome, caso):
    giornate, partite, quot = {}, [], {}
    for k, sq in enumerate(SQUADRE):
        for j, ruolo in enumerate(FORMA):
            quot[str(1000 + 20 * k + j)] = [caso.randint(5, 30), 10, ruolo]
    for n in range(1, 39):
        giro = SQUADRE[n % 8:] + SQUADRE[:n % 8]
        g = {}
        for c in range(4):
            casa, fuori = giro[c], giro[7 - c]
            partite.append([n, casa, fuori, caso.randint(0, 3), caso.randint(0, 3)])
            for sq, in_casa in ((casa, 1), (fuori, 0)):
                for j, ruolo in enumerate(FORMA):
                    pid = str(1000 + 20 * SQUADRE.index(sq) + j)
                    g[pid] = [6 + caso.gauss(0, 0.5), 6 + quot[pid][0] / 30 + 0.5 * in_casa + caso.gauss(0, 1), ruolo, sq]
        giornate[str(n)] = g
    return {'stagione': nome, 'giornate': giornate, 'partite': partite, 'quotazioni': quot}


def finte():
    caso = random.Random(3)
    st = [stagione_finta(s, caso) for s in NOMI]
    quote = {s['stagione']: {(h, a): (caso.uniform(0.6, 2.4), caso.uniform(0.6, 2.4))
                             for _, h, a, _, _ in s['partite']} for s in st}
    return st, quote


CANDIDATI_PROVA = [dict(corso=True), dict(h=1.5), dict(lam=100), dict(K=3), dict(corso=True, h=3, lam=1, K=12)]


def caso_fuga():
    st, quote = finte()
    rotta, n = json.loads(json.dumps(st)), 20
    for g in range(n, 39):
        for r in rotta[3]['giornate'][str(g)].values():
            r[0], r[1] = 1.0, 25.0
    for p in rotta[3]['partite']:
        if p[0] >= n:
            p[3], p[4] = 9, 0
    a, b = Dati(st, quote), Dati(rotta, quote)
    uguali, cambiate_dopo = True, False
    for c, quale, conq in itertools.product([{}] + CANDIDATI_PROVA, ('fv', 'voto'), (False, True)):
        cfg = {**OGGI, **c}
        pa, _, ba = a.previsioni(cfg, [NOMI[3]], quale, conq, 'D')
        pb, _, _ = b.previsioni(cfg, [NOMI[3]], quale, conq, 'D')
        della_n = ba[:, 1] == n
        uguali &= della_n.sum() > 0 and np.array_equal(pa[della_n], pb[della_n])
        cambiate_dopo |= not np.array_equal(pa[ba[:, 1] > n], pb[ba[:, 1] > n])
    ra, rb = ripiego(a, NOMI[3], 'D'), ripiego(b, NOMI[3], 'D')
    uguali &= ra['peso'] == rb['peso'] and all(
        np.array_equal(ra[k][ra['blocco'][:, 1] == n], rb[k][rb['blocco'][:, 1] == n]) for k in ('oggi', 'nuovo'))
    return uguali and cambiate_dopo


def caso_uguale_a_oggi():
    st, quote = finte()
    d = Dati(st, quote)
    m = misura(d, dict(corso=False, h=math.inf, lam=10, K=5), NOMI[2:], 'fv', True, 'C')
    return m['dmse'] == 0 and m['drho'] == 0 and m['ci_mse'] == (0, 0) and m['ci_rho'] == (0, 0)


def caso_coefficienti():
    st, quote = finte()
    d = Dati(st, quote)
    righe, _ = mod.righe_e_storie(st, quote)
    for quale, conq, r in itertools.product(('fv', 'voto'), (False, True), mod.RUOLI):
        loro = mod.addestra(righe, quale, fuori=(NOMI[3],), quote=conq)[r]['coef']
        miei = coefficienti(d.serie(5, quale, conq, r), 3, OGGI)
        if not np.allclose(miei, loro, rtol=0, atol=1e-6):
            return False
    return True


def caso_senza_quote():
    st, quote = finte()
    quote = {s: {k: v for i, (k, v) in enumerate(sorted(q.items())) if i % 2} for s, q in quote.items()}
    d = Dati(st, quote)
    attese = sum(1 for x in d.righe(5) if x[0] == NOMI[3] and x[1] == 'D' and x[7] is not None)
    tutte = sum(1 for x in d.righe(5) if x[0] == NOMI[3] and x[1] == 'D')
    m = misura(d, {**OGGI, 'lam': 100}, [NOMI[3]], 'fv', True, 'D')
    s = misura(d, {**OGGI, 'lam': 100}, [NOMI[3]], 'fv', False, 'D')
    return 0 < attese < tutte and m['n'] == attese and s['n'] == tutte


def caso_scarti():
    voti = {'1': {i: [6.0, 6.5] for i in ('1', '2', '3', '4', '5')}}
    orari = {'1': {'partite': [['Alfa', 'Beta', 'ora', 1, 0], ['Eta', 'Theta', 'ora']]}}
    listone = [{'id': 1, 'squadra': 'Alfa'}, {'id': 2, 'squadra': 'Alfa'}, {'id': 3, 'squadra': 'Alfa'},
               {'id': 4, 'squadra': 'Gamma'}]
    storiche = [{'stagione': '2025-26', 'quotazioni': {'1': [9, 9, 'D'], '3': [9, 9, 'C'], '5': [9, 9, 'A']}}]
    st, scarti, senza = stagione_corrente(voti, orari, listone, {'1': 12, '4': 7, '5': 3}, storiche,
                                          [{'p': [[4, 'x', 'Gamma', 'A']]}])
    righe = togli(mod.righe_e_storie([st])[0], senza)
    return (dict(scarti) == {'ruolo sconosciuto': 1, 'senza quotazione iniziale': 1, 'partita non abbinata': 1,
                             'squadra sconosciuta': 1}
            and [x[10] for x in righe] == ['1'] and '2' not in st['quotazioni']
            and st['partite'] == [[1, 'Alfa', 'Beta', 1, 0], [1, 'Eta', 'Theta', None, None]]
            and st['giornate']['1']['2'][2] == '?')


def caso_incertezza():
    caso = np.random.default_rng(1)
    blocco = np.array([(0, n) for n in range(30) for _ in range(10)])
    y = caso.normal(6, 1, 300)
    po = y + caso.normal(0, 1, 300)
    rumore = confronto(po + caso.normal(0, 0.01, 300), po, y, blocco)
    netto = confronto(y + 0.1 * (po - y), po, y, blocco)
    return (giudizio(rumore['ci_mse'], -1) == 'non distinguibile' and giudizio(rumore['ci_rho'], 1) == 'non distinguibile'
            and giudizio(netto['ci_mse'], -1) == 'migliora' and giudizio(netto['ci_rho'], 1) == 'migliora'
            and giudizio((0.1, 0.2), -1) == 'peggiora' and giudizio((-0.2, -0.1), 1) == 'peggiora')


def caso_K():
    st, quote = finte()
    d = Dati(st, quote)
    altre = d.righe(12)
    dopo_bene = mod.K
    try:
        Dati([{'stagione': 'rotta'}], {}).righe(8)      # senza «giornate»: esplode a metà
    except KeyError:
        pass
    return dopo_bene == 5 and mod.K == 5 and altre[-1][4] != d.righe(5)[-1][4]


def prova():
    casi = [('1. fuga: la giornata n non vede n e successive, con ogni candidato', caso_fuga),
            ('2a. il candidato uguale a oggi dà differenza esattamente 0', caso_uguale_a_oggi),
            ('2b. fino al 2023-24 gli stessi coefficienti di modello.addestra', caso_coefficienti),
            ('3. righe senza quote fuori dalla serie con quote, per entrambi i lati', caso_senza_quote),
            ('4. senza ruolo, quotazione, squadra o partita: contati e scartati', caso_scarti),
            ('5. differenza dentro l\'incertezza: «non distinguibile»', caso_incertezza),
            ('6. K torna sempre a posto, anche dopo un errore', caso_K)]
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
