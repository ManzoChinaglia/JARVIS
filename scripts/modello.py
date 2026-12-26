"""Il modello del fantavoto atteso (STORIA.md, «Da fare: il cervello di Jarvis», B2).

Impara dallo storico dei voti (dati/storico/) quanto contano, ruolo per ruolo, la storia
del giocatore, la sua quotazione, il giocare in casa, l'avversario e la forza della sua
squadra, per il fantavoto e per il voto (che serve al modificatore di difesa). Scrive
dati/modello.json: i coefficienti e, per ogni giocatore delle rose, la parte che dipende
solo da lui. L'app ci aggiunge la partita (casa, avversario, squadra) e la titolarità.

Onestà del modello, verificata e da tenere:
- ogni cosa che vede di una partita era nota PRIMA della partita: la storia del
  giocatore fino alla giornata prima, la quotazione iniziale della stagione (non quella
  finale, che si muove col rendimento), la forza delle squadre misurata come fa l'app
  (casa e fuori separati, stagione in corso mescolata con quella prima fino alla decima
  partita, neopromosse come le retrocesse);
- si verifica da solo sulle ultime due stagioni tenute da parte, contro un'imitazione del
  calcolo di prima (fantamedia avvicinata alla quotazione, più PESI per l'avversario); i
  numeri finiscono nel file, in «verifica»;
- un modello lineare, così l'app può dire perché («in casa +0,2, avversario −0,3»).

Due serie di coefficienti (13/10/2026, passo 4 del cervello calcistico): «senza quote» (quella di
sempre) e «con quote» (`fantavoto_quote`, `voto_quote`): al posto di avversario, attacco e difesa
squadra, i gol attesi dalle quote dei bookmaker (scripts/quote.py, storico in
dati/quote-storico.json.gz). Stesse voci, stesso ordine: cambiano gli ingressi (avversario = 0) e
i coefficienti, quindi l'app usa la stessa formula con l'una o con l'altra. Un ruolo usa le quote
solo se in verifica, sulle stesse partite, batte la serie senza quote (`usa`).

Gira nel giro automatico dopo aggiorna.py: Python puro, nessuna libreria, pochi secondi.
Il file si riscrive solo se cambia qualcosa, e solo se il risultato è plausibile.

Uso: python scripts/modello.py              addestra e scrive dati/modello.json
     python scripts/modello.py --verifica   solo i numeri, non scrive niente
"""
import glob, gzip, json, math, os, sys
from collections import Counter, defaultdict
from datetime import datetime, timezone

QUI = os.path.dirname(os.path.abspath(__file__))
DATI = os.path.join(os.path.dirname(QUI), 'dati')
RUOLI = 'PDCA'
K = 12             # presenze «di fiducia»: con meno, conta di più la quotazione
DECAD = 0.97       # memoria della storia del giocatore: circa le ultime 33 presenze
LAMBDA = 1.0       # ridge: tiene piccoli i coefficienti delle voci che dicono poco
MEZZA_VITA = 3     # stagioni per dimezzare il peso dello storico nell'addestramento
K_APP = 5          # presenze «di fiducia» del calcolo di prima (per verifica)
PESI_APP = {'P': 1.0, 'D': 0.8, 'C': 0.4, 'A': 0.8}    # l'avversario nel calcolo di prima
PRIOR_VOTO_APP = 4                                        # votoAtteso di prima
VOCI = ['costante', 'storia', 'senza storia', 'quotazione', 'in casa', 'avversario',
        'attacco squadra', 'difesa squadra']
MINIMO_RIGHE = 20000
VERSIONE = 1
# senza la stagione prima nel feed (per il 2017-18 manca il 2016-17): medie tipiche della
# Serie A in casa e fuori, [partite, gol fatti, gol subiti] per partita
NEUTRO = {'casa': [1.0, 1.28, 1.15], 'fuori': [1.0, 1.15, 1.28]}


class Storia:
    """La storia di un giocatore: medie pesate (le presenze recenti contano di più) di
    fantavoto e voto, e quanto ballano."""
    __slots__ = ('W', 'Sf', 'Sv', 'Qf', 'Qv', 'n')

    def __init__(self):
        self.W = self.Sf = self.Sv = self.Qf = self.Qv = 0.0
        self.n = 0

    def aggiungi(self, voto, fv):
        d = DECAD
        self.W = d * self.W + 1
        self.Sf, self.Sv = d * self.Sf + fv, d * self.Sv + voto
        self.Qf, self.Qv = d * self.Qf + fv * fv, d * self.Qv + voto * voto
        self.n += 1

    def media(self, quale):
        return (self.Sf if quale == 'fv' else self.Sv) / self.W if self.W else None

    def ballo(self, quale):
        if self.n < 5:
            return None
        m = self.media(quale)
        return math.sqrt(max(0.0, (self.Qf if quale == 'fv' else self.Qv) / self.W - m * m))


def voci(storia, quale, qi, casa, avv, att, dif):
    """Le voci del modello, nell'ordine di VOCI. La storia pesa tanto più quante più
    presenze ha (lam); il resto lo fa la quotazione."""
    lam = storia.W / (storia.W + K) if storia else 0.0
    m = storia.media(quale) if storia else 0.0
    return [1.0, lam * m, 1.0 - lam, (1.0 - lam) * qi, float(casa), avv, att, dif]


def contesto_quote(lam, lega, casa):
    """attacco e difesa della propria squadra dai gol attesi delle quote (lam = (casa, trasf)),
    come differenza dalla media del campionato prima, nel campo giusto: gli ingressi «attacco
    squadra» e «difesa squadra» della serie con quote (l'avversario resta 0)."""
    c_mio = 'casa' if casa else 'fuori'
    mio, suo = (lam[0], lam[1]) if casa else (lam[1], lam[0])
    return mio - lega[c_mio][1] / lega[c_mio][0], lega[c_mio][2] / lega[c_mio][0] - suo


# ---- forza delle squadre, come perPartita e forzaSa in index.html ----
def tabella(partite):
    """[partite, gol fatti, gol subiti] per squadra, in casa e fuori"""
    t = {}
    for _, h, a, gh, ga in partite:
        if gh is None or ga is None:
            continue
        for sq, campo, f, s in ((h, 'casa', gh, ga), (a, 'fuori', ga, gh)):
            x = t.setdefault(sq, {'casa': [0, 0, 0], 'fuori': [0, 0, 0]})[campo]
            x[0] += 1; x[1] += f; x[2] += s
    return t


def precedente(partite_prec, squadre):
    """La stagione prima di ogni squadra (neopromosse: la media delle retrocesse, come
    fa aggiorna.py) e la media del campionato, in casa e fuori."""
    if not partite_prec:
        return {sq: {c: v[:] for c, v in NEUTRO.items()} for sq in squadre}, {c: v[:] for c, v in NEUTRO.items()}
    t = tabella(partite_prec)
    lega = {c: [sum(v[c][k] for v in t.values()) for k in range(3)] for c in ('casa', 'fuori')}
    retro = [sq for sq in t if sq not in squadre]
    out = {}
    for sq in squadre:
        if sq in t:
            out[sq] = t[sq]
        else:
            fonte = retro or list(t)
            out[sq] = {c: [sum(t[r][c][k] for r in fonte) / len(fonte) for k in range(3)] for c in ('casa', 'fuori')}
    return out, lega


def per_partita(ora, prec, sq, campo, i):
    vuota = {'casa': [0, 0, 0], 'fuori': [0, 0, 0]}
    o = ora.get(sq, vuota)
    a, b = o[campo], prec.get(sq, NEUTRO)[campo]
    w = min(1.0, (o['casa'][0] + o['fuori'][0]) / 10) if a[0] else 0.0
    return w * (a[i] / a[0] if a[0] else 0.0) + (1 - w) * (b[i] / b[0])


def contesto(ora, prec, lega, sq, avv, casa, ruolo):
    """avversario (come forzaSa: positivo = favorevole), attacco e difesa della propria
    squadra, tutti come differenza dalla media del campionato prima, nel campo giusto"""
    c_avv = 'fuori' if casa else 'casa'
    dietro = ruolo in 'PD'
    i = 1 if dietro else 2
    media = lega[c_avv][i] / lega[c_avv][0]
    val = per_partita(ora, prec, avv, c_avv, i)
    d_avv = media - val if dietro else val - media
    c_mio = 'casa' if casa else 'fuori'
    att = per_partita(ora, prec, sq, c_mio, 1) - lega[c_mio][1] / lega[c_mio][0]
    dif = lega[c_mio][2] / lega[c_mio][0] - per_partita(ora, prec, sq, c_mio, 2)
    return d_avv, att, dif


def mediana(v):
    v = sorted(v)
    return v[len(v) // 2] if v else None


# ---- dalle stagioni alle righe di addestramento ----
def righe_e_storie(stagioni, quote=None):
    """Una riga per ogni presenza con voto in una partita abbinata al calendario:
    (stagione, ruolo, fantavoto, voto, voci fv, voci voto, parti per il calcolo di prima, voci fv
    con quote, voci voto con quote: queste due None se la partita non ha quote, giornata, id del
    giocatore: queste ultime due servono a prove/pesi.py).
    Le storie dei giocatori si aggiornano DOPO ogni giornata, mai prima."""
    storie, righe, quote = {}, [], quote or {}
    for k, st in enumerate(stagioni):
        s, partite = st['stagione'], st.get('partite') or []
        quot = st.get('quotazioni') or {}
        qi_ruolo = {r: mediana([q[0] for q in quot.values() if q[2] == r]) or 10 for r in RUOLI}
        if partite:
            turno = defaultdict(list)
            for g, h, a, _, _ in partite:
                turno[(h, g)].append((a, 1)); turno[(a, g)].append((h, 0))
            squadre = {h for _, h, _, _, _ in partite} | {a for _, _, a, _, _ in partite}
            prec, lega = precedente(stagioni[k - 1].get('partite') if k else None, squadre)
            ora = {}
        stag = defaultdict(lambda: [0, 0.0, 0.0])     # presenze, somma fv, somma voto nella stagione
        for n in range(1, 39):
            g = st['giornate'].get(str(n), {})
            if partite:
                for i, r in g.items():
                    voto, fv, ruolo, sq = r[0], r[1], r[2], r[3]
                    m = turno.get((sq, n), []) if ruolo in RUOLI else []
                    if len(m) != 1:
                        continue                  # giornata del feed non abbinabile (rinvii): si scarta
                    avv, casa = m[0]
                    d_avv, att, dif = contesto(ora, prec, lega, sq, avv, casa, ruolo)
                    q = quot.get(i)
                    lq = quote.get(s, {}).get((sq, avv) if casa else (avv, sq))
                    qa, qd = contesto_quote(lq, lega, casa) if lq else (None, None)
                    qi = q[0] if q else qi_ruolo[ruolo]
                    h = storie.get(i)
                    ns, sf, sv = stag[i]
                    righe.append((s, ruolo, fv, voto, voci(h, 'fv', qi, casa, d_avv, att, dif),
                                  voci(h, 'voto', qi, casa, d_avv, att, dif),
                                  (ns, sf / ns if ns else 0.0, sv / ns if ns else 0.0, qi, d_avv),
                                  voci(h, 'fv', qi, casa, 0.0, qa, qd) if lq else None,
                                  voci(h, 'voto', qi, casa, 0.0, qa, qd) if lq else None, n, i))
            for i, r in g.items():
                if r[2] not in RUOLI:
                    continue
                storie.setdefault(i, Storia()).aggiungi(r[0], r[1])
                x = stag[i]; x[0] += 1; x[1] += r[1]; x[2] += r[0]
            if partite:
                for gg, h, a, gh, ga in partite:
                    if gg != n or gh is None or ga is None:
                        continue
                    for sq, campo, f, su in ((h, 'casa', gh, ga), (a, 'fuori', ga, gh)):
                        x = ora.setdefault(sq, {'casa': [0, 0, 0], 'fuori': [0, 0, 0]})[campo]
                        x[0] += 1; x[1] += f; x[2] += su
    return righe, storie


def _nome_stagione(orari, storiche=()):
    """Nome 'AAAA-AA' dalla data `inizio` della prima giornata in orari."""
    for k in sorted(orari, key=int):
        inizio = (orari[k] or {}).get('inizio')
        if inizio:
            dt = datetime.fromisoformat(inizio)
            a = dt.year if dt.month >= 7 else dt.year - 1
            return f'{a}-{(a + 1) % 100:02d}'
    if storiche:
        a = max(int(s['stagione'][:4]) for s in storiche) + 1
        return f'{a}-{(a + 1) % 100:02d}'
    return 'corrente'


def squadre_voti(vecchio, voti, listone, stagione):
    """Mappa {giornata: {squadra: [id, ...]}} per la stagione in corso: per ogni giornata gli id
    già in `vecchio` restano nella loro squadra; quelli nuovi in `voti` usano il `listone` attuale.
    Giornate senza id riconosciuti non si scrivono."""
    valido = (isinstance(vecchio, dict) and vecchio.get('stagione') == stagione
              and isinstance(vecchio.get('giornate'), dict)
              and all(isinstance(g, dict) and all(isinstance(ids, list) for ids in g.values())
                      for g in vecchio['giornate'].values()))
    giornate = {str(k): {str(sq): list(ids) for sq, ids in g.items() if ids}
                for k, g in vecchio['giornate'].items() if any(g.values())} if valido else {}
    sq_listone = {str(x['id']): (x['id'], x.get('squadra'))
                  for x in (listone or ()) if isinstance(x, dict) and 'id' in x and x.get('squadra')}
    for n, presenze in (voti or {}).items():
        n = str(n)
        if not presenze:
            continue
        per_sq = defaultdict(list, {sq: list(ids) for sq, ids in (giornate.get(n) or {}).items() if ids})
        gia = {str(pid) for ids in per_sq.values() for pid in ids}
        for pid in presenze:
            spid = str(pid)
            if spid in gia:
                continue
            voce = sq_listone.get(spid)
            if voce:
                per_sq[voce[1]].append(voce[0])
                gia.add(spid)
        if per_sq:
            giornate[n] = {sq: sorted(per_sq[sq]) for sq in sorted(per_sq)}
        else:
            giornate.pop(n, None)
    chiavi = sorted(giornate, key=lambda s: (0, int(s)) if s.isdigit() else (1, s))
    return {'stagione': stagione, 'giornate': {k: giornate[k] for k in chiavi}}


def stagione_corrente(voti, orari, listone, iniziali, storiche, basi, squadre=None):
    """La stagione in corso nel formato di dati/storico/: (stagione, presenze scartate per motivo,
    id senza quotazione iniziale). La squadra è quella registrata per la giornata in `squadre` o,
    in mancanza, quella del listone di oggi; il ruolo quello delle rose (basi) e, in mancanza,
    dello storico più recente."""
    ruoli = {}
    for st in sorted(storiche, key=lambda s: s['stagione']):
        ruoli.update({i: q[2] for i, q in (st.get('quotazioni') or {}).items()})
    for base in basi:
        ruoli.update({str(a[0]): a[3] for a in base.get('p', [])})
    squadra = {str(x['id']): x.get('squadra') for x in listone}
    nome_st = _nome_stagione(orari, storiche)
    sq_giornate = (squadre.get('giornate') or {}) if (
        isinstance(squadre, dict) and squadre.get('stagione') in (None, nome_st)) else {}
    partite = [[int(n), p[0], p[1], p[3] if len(p) > 3 else None, p[4] if len(p) > 4 else None]
               for n, g in orari.items() for p in ((g or {}).get('partite') or [])]
    turni = Counter((sq, p[0]) for p in partite if p[3] is not None and p[4] is not None for sq in p[1:3])
    giornate, scarti, senza = {}, Counter(), set()
    for n, presenze in voti.items():
        g = giornate[n] = {}
        sq_g = {str(pid): nome_sq
                for nome_sq, ids in (sq_giornate.get(str(n)) or {}).items()
                for pid in (ids or ())}
        for i, (voto, fv) in presenze.items():
            ruolo, sq = ruoli.get(i, '?'), sq_g.get(i) or squadra.get(i)
            g[i] = [voto, fv, ruolo, sq]           # ruolo '?': righe_e_storie la salta del tutto
            if ruolo not in RUOLI:
                scarti['ruolo sconosciuto'] += 1
            elif not sq:
                scarti['squadra sconosciuta'] += 1
            elif turni[(sq, int(n))] != 1:
                scarti['partita non abbinata'] += 1
                g[i][3] = None                     # la storia resta, nessuna riga per questa giornata
            elif not iniziali.get(i):
                scarti['senza quotazione iniziale'] += 1
                senza.add(i)                       # la storia resta, la riga si toglie (togli)
    quot = {i: [q, q, ruoli[i]] for i, q in iniziali.items() if q and i in ruoli}
    return {'stagione': nome_st, 'giornate': giornate,
            'partite': partite, 'quotazioni': quot}, scarti, senza


def togli(righe, senza, stagione=None):
    """Via le righe della stagione in corso di chi non ha la quotazione iniziale."""
    if not senza:
        return righe
    if stagione is None:
        stagione = max((x[0] for x in righe), default=None)
    return [x for x in righe if not (x[0] == stagione and x[10] in senza)]


# ---- ridge in Python puro ----
def risolvi(A, b):
    n = len(b)
    M = [A[i][:] + [b[i]] for i in range(n)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c]))
        M[c], M[p] = M[p], M[c]
        for r in range(n):
            if r != c and M[c][c]:
                f = M[r][c] / M[c][c]
                M[r] = [M[r][j] - f * M[c][j] for j in range(n + 1)]
    return [M[i][n] / M[i][i] for i in range(n)]


def ridge(X, y, lam=None, pesi=None):
    if lam is None:
        lam = LAMBDA
    k = len(X[0])
    A = [[0.0] * k for _ in range(k)]
    b = [0.0] * k
    for i, (xi, yi) in enumerate(zip(X, y)):
        w = pesi[i] if pesi is not None else 1.0
        for a in range(k):
            xa = w * xi[a]
            b[a] += xa * yi
            Aa = A[a]
            for c in range(a, k):
                Aa[c] += xa * xi[c]
    for a in range(k):
        for c in range(a):
            A[a][c] = A[c][a]
    for a in range(1, k):
        A[a][a] += lam
    return risolvi(A, b)


def prevedi(beta, x):
    return sum(b * v for b, v in zip(beta, x))


def correlazione(p, v):
    n = len(p)
    if n < 2:
        return None
    mp, mv = sum(p) / n, sum(v) / n
    cp = sum((a - mp) * (b - mv) for a, b in zip(p, v))
    d = math.sqrt(sum((a - mp) ** 2 for a in p) * sum((b - mv) ** 2 for b in v))
    return cp / d if d else None


def rmse(p, v):
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(p, v)) / len(p)) if p else None


def addestra(righe, quale, fuori=(), quote=False, esame=None):
    """{ruolo: {'coef', 'sd'}} addestrati sulle righe delle stagioni non in «fuori»; con
    `quote` sulle voci con le quote (solo le partite che le hanno)"""
    j, t = ((7, 2) if quale == 'fv' else (8, 3)) if quote else ((4, 2) if quale == 'fv' else (5, 3))
    out = {}
    for r in RUOLI:
        tr = [x for x in righe if x[1] == r and x[0] not in fuori and x[j] is not None]
        anno_es = int(esame[:4]) if esame else max(int(x[0][:4]) for x in tr) + 1
        pesi = [2.0 ** (-(anno_es - int(x[0][:4])) / MEZZA_VITA) for x in tr]
        beta = ridge([x[j] for x in tr], [x[t] for x in tr], pesi=pesi)
        res = [x[t] - prevedi(beta, x[j]) for x in tr]
        out[r] = {'coef': beta, 'sd': math.sqrt(sum(e * e for e in res) / len(res))}
    return out


def verifica(righe, prova):
    """Addestra senza le stagioni «prova» e le usa come esame, contro il calcolo di prima."""
    esito = {'fantavoto': {}, 'voto': {}}
    es = min(prova) if prova else None
    for quale, nome, j, t in (('fv', 'fantavoto', 4, 2), ('voto', 'voto', 5, 3)):
        mod = addestra(righe, quale, prova, esame=es)
        for r in RUOLI:
            tr = [x for x in righe if x[1] == r and x[0] not in prova]
            te = [x for x in righe if x[1] == r and x[0] in prova]
            if not te:
                continue
            vero = [x[t] for x in te]
            pm = [prevedi(mod[r]['coef'], x[j]) for x in te]
            if quale == 'fv':
                # la retta fantavoto ~ quotazione, come STIME nell'app, sulle righe di addestramento
                q = [x[6][3] for x in tr]; f = [x[2] for x in tr]
                mq, mf = sum(q) / len(q), sum(f) / len(f)
                sq = sum((a - mq) ** 2 for a in q)
                bq = max(0.0, sum((a - mq) * (b - mf) for a, b in zip(q, f)) / sq) if sq else 0.0
                aq = mf - bq * mq
                pa = [(x[6][0] * x[6][1] + K_APP * (aq + bq * x[6][3])) / (x[6][0] + K_APP) + PESI_APP[r] * x[6][4] for x in te]
            else:
                mv = sum(x[3] for x in tr) / len(tr)
                pa = [(x[6][0] * x[6][2] + PRIOR_VOTO_APP * mv) / (x[6][0] + PRIOR_VOTO_APP) for x in te]
            esito[nome][r] = {'righe': len(te),
                              'modello': {'corr': round(correlazione(pm, vero), 4), 'rmse': round(rmse(pm, vero), 4)},
                              'prima': {'corr': round(correlazione(pa, vero), 4), 'rmse': round(rmse(pa, vero), 4)}}
    return esito


def verifica_quote(righe, prova):
    """Come `verifica`, ma solo sulle partite con le quote e contro la serie senza quote sulle
    stesse righe: la serie con quote si usa per un ruolo solo se ordina meglio."""
    esito = {'fantavoto': {}, 'voto': {}}
    es = min(prova) if prova else None
    for quale, nome, j, jq, t in (('fv', 'fantavoto', 4, 7, 2), ('voto', 'voto', 5, 8, 3)):
        senza = addestra(righe, quale, prova, esame=es)
        con = addestra(righe, quale, prova, quote=True, esame=es)
        for r in RUOLI:
            te = [x for x in righe if x[1] == r and x[0] in prova and x[jq] is not None]
            if not te:
                continue
            vero = [x[t] for x in te]
            ps = [prevedi(senza[r]['coef'], x[j]) for x in te]
            pq = [prevedi(con[r]['coef'], x[jq]) for x in te]
            esito[nome][r] = {'righe': len(te),
                              'con_quote': {'corr': round(correlazione(pq, vero), 4), 'rmse': round(rmse(pq, vero), 4)},
                              'senza_quote': {'corr': round(correlazione(ps, vero), 4), 'rmse': round(rmse(ps, vero), 4)}}
    return esito


def persistenza(stagioni, fino_a):
    """Quanto il «ballo» di un giocatore (deviazione in una stagione, almeno 15 presenze)
    si ritrova nella stagione dopo: la correlazione, per ruolo, di fantavoto e voto."""
    out = {'fantavoto': {}, 'voto': {}}
    for quale, idx in (('fantavoto', 1), ('voto', 0)):
        sd = {}
        for st in stagioni:
            if st['stagione'] > fino_a:
                continue
            acc = defaultdict(list)
            for g in st['giornate'].values():
                for i, r in g.items():
                    acc[(i, r[2])].append(r[idx])
            for (i, ruolo), v in acc.items():
                if len(v) >= 15:
                    m = sum(v) / len(v)
                    sd[(i, st['stagione'])] = (ruolo, math.sqrt(sum((x - m) ** 2 for x in v) / len(v)))
        nomi = sorted({s for _, s in sd})
        dopo = {a: b for a, b in zip(nomi, nomi[1:])}
        for r in RUOLI:
            coppie = [(v[1], sd[(i, dopo[s])][1]) for (i, s), v in sd.items()
                      if v[0] == r and s in dopo and (i, dopo[s]) in sd]
            out[quale][r] = correlazione([a for a, _ in coppie], [b for _, b in coppie]) if len(coppie) > 10 else None
    return out


def n0(corr):
    """Quante presenze servono perché il ballo del giocatore conti quanto quello del
    ruolo: tante più quanto meno il ballo si conserva da una stagione all'altra."""
    c = max(0.02, corr or 0.0)
    return round(min(1000.0, max(5.0, 25 * (1 - c) / c)), 1)


def costruisci(stagioni, voti_correnti, rose, iniziali, quot_attuali, adesso=None, quote=None, altre_rose=(), corrente=None):
    """Tutto il modello, pronto per dati/modello.json."""
    st_corr, _, senza_corr = corrente if corrente else (None, None, None)
    nomi_stor = {s['stagione'] for s in stagioni}
    aggiunta = st_corr is not None and st_corr['stagione'] not in nomi_stor
    tutte_st = stagioni + [st_corr] if aggiunta else stagioni
    righe_tutte, storie = righe_e_storie(tutte_st, quote)
    if st_corr is None:
        for sa in sorted(voti_correnti, key=int):
            for i, v in voti_correnti[sa].items():
                storie.setdefault(i, Storia()).aggiungi(v[0], v[1])
    elif aggiunta:
        righe_tutte = togli(righe_tutte, senza_corr, st_corr['stagione'])
    nome_corr = st_corr['stagione'] if aggiunta else None
    righe = [x for x in righe_tutte if x[0] != nome_corr] if aggiunta else righe_tutte
    con_partite = sorted({x[0] for x in righe})
    prova = con_partite[-2:]
    pers = persistenza(stagioni, con_partite[-1] if con_partite else '')
    add = {'stagioni': con_partite, 'righe': len(righe), 'verifica_su': prova}
    if nome_corr is not None:
        add['corrente'] = nome_corr
        add['righe_corrente'] = len(righe_tutte) - len(righe)
    modello = {'versione': VERSIONE, 'voci': VOCI, 'K': K,
               'addestramento': add,
               'verifica': verifica(righe, prova)}
    if quote:
        modello['addestramento']['righe_quote'] = sum(1 for x in righe if x[7] is not None)
        modello['verifica_quote'] = verifica_quote(righe, prova)
    for quale, nome in (('fv', 'fantavoto'), ('voto', 'voto')):
        mod = addestra(righe_tutte, quale, esame=nome_corr)
        # il modello si usa per un ruolo solo se nella verifica ordina i giocatori meglio del
        # calcolo di prima: il 15/09/2026 per il voto dei portieri no (quasi imprevedibile)
        usa = lambda r: bool(modello['verifica'][nome].get(r)) and \
            modello['verifica'][nome][r]['modello']['corr'] >= modello['verifica'][nome][r]['prima']['corr']
        modello[nome] = {r: {'coef': [round(c, 5) for c in mod[r]['coef']], 'sd': round(mod[r]['sd'], 4),
                             'persistenza': None if pers[nome][r] is None else round(pers[nome][r], 3),
                             'n0': n0(pers[nome][r]), 'usa': usa(r)} for r in RUOLI}
        if quote:
            modq = addestra(righe_tutte, quale, quote=True, esame=nome_corr)
            vq = modello['verifica_quote'][nome]
            usaq = lambda r: bool(vq.get(r)) and vq[r]['con_quote']['corr'] >= vq[r]['senza_quote']['corr']
            modello[nome + '_quote'] = {r: {'coef': [round(c, 5) for c in modq[r]['coef']], 'sd': round(modq[r]['sd'], 4),
                                            'usa': usaq(r)} for r in RUOLI}
    giocatori, qi_ruolo = {}, defaultdict(list)
    # le rose delle altre leghe (26/10/2026): solo la parte del giocatore, la quotazione mediana
    # per ruolo resta quella della lega principale (così i suoi numeri non cambiano)
    dentro = {pid for pid, _ in rose}
    for pid, ruolo in list(rose) + [x for x in altre_rose if x[0] not in dentro]:
        h = storie.get(pid)
        qi = iniziali.get(pid) or quot_attuali.get(pid) or None
        if qi and pid in dentro:
            qi_ruolo[ruolo].append(qi)
        tondo = lambda x: None if x is None else round(x, 3)
        giocatori[pid] = [tondo(h.W) if h else 0, tondo(h.media('fv')) if h else None, tondo(h.media('voto')) if h else None,
                          tondo(h.ballo('fv')) if h else None, tondo(h.ballo('voto')) if h else None, h.n if h else 0, qi]
    modello['giocatori'] = giocatori
    modello['qi_ruolo'] = {r: mediana(qi_ruolo[r]) or 10 for r in RUOLI}
    modello['aggiornato'] = (adesso or datetime.now(timezone.utc)).isoformat(timespec='seconds')
    return modello


def plausibile(m):
    ok = m['addestramento']['righe'] >= MINIMO_RIGHE
    for nome in ('fantavoto', 'voto'):
        for r in RUOLI:
            x = m[nome][r]
            ok = ok and all(math.isfinite(c) for c in x['coef']) and 0.1 < x['sd'] < 5
    return ok and len(m['giocatori']) >= 200


def scrivi(percorso, m):
    """Scrive solo se plausibile e diverso da quello che c'è (a parte la data)."""
    if not plausibile(m):
        print('[modello] risultato non plausibile: resta il file di prima.')
        return False
    try:
        with open(percorso, encoding='utf-8') as f:
            vecchio = json.load(f)
        vecchio.pop('aggiornato', None)
        if vecchio == {k: v for k, v in json.loads(json.dumps(m)).items() if k != 'aggiornato'}:
            print('[modello] niente di nuovo.')
            return False
    except (OSError, ValueError):
        pass
    with open(percorso, 'w', encoding='utf-8') as f:
        json.dump(m, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    print(f'[modello] scritto, {len(m["giocatori"])} giocatori.')
    return True


def leggi_json(nome):
    try:
        with open(os.path.join(DATI, nome), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def quote_storico(percorso=os.path.join(DATI, 'quote-storico.json.gz')):
    """{stagione: {(casa, trasferta): (gol attesi casa, trasferta)}} da dati/quote-storico.json.gz
    (scripts/quote.py --storico); {} se manca: la serie con quote allora non si addestra."""
    try:
        with gzip.open(percorso, 'rt', encoding='utf-8') as f:
            return {s: {(c, t): (a, b) for c, t, a, b in v} for s, v in json.load(f).items()}
    except (OSError, ValueError):
        return {}


def altre_rose():
    """i giocatori delle rose delle altre leghe (dati/<cartella>/base.json, da leghe.json)"""
    out = []
    for l in leggi_json('leghe.json').get('leghe') or []:
        if l.get('cartella'):
            out += [(str(a[0]), a[3]) for a in leggi_json(os.path.join(l['cartella'], 'base.json')).get('p', [])]
    return out


def stagioni_storico(cartella=os.path.join(DATI, 'storico')):
    out = []
    for p in sorted(glob.glob(os.path.join(cartella, '*.json.gz'))):
        with gzip.open(p, 'rt', encoding='utf-8') as f:
            out.append(json.load(f))
    return out


def _dt_utc(testo):
    dt = datetime.fromisoformat(testo)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _scrivi_squadre(percorso, obj):
    try:
        with open(percorso, encoding='utf-8') as f:
            if json.load(f) == obj:
                return False
    except (OSError, ValueError):
        pass
    with open(percorso, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    print(f'[modello] squadre-voti scritto ({len(obj.get("giornate") or {})} giornate).')
    return True


def voti_di_altra_stagione(voti, orari, adesso=None):
    """True se una giornata con voti ha `inizio` in `orari` nel futuro rispetto ad `adesso`."""
    if not isinstance(voti, dict) or not isinstance(orari, dict):
        return False
    ora = adesso if adesso is not None else datetime.now(timezone.utc)
    if ora.tzinfo is None:
        ora = ora.replace(tzinfo=timezone.utc)
    for n, presenze in voti.items():
        inizio = (orari.get(str(n)) or {}).get('inizio')
        if presenze and inizio:
            try:
                if _dt_utc(inizio) > ora:
                    return True
            except (TypeError, ValueError):
                pass
    return False


def prepara_corrente(storiche, quote, base, st, adesso=None, squadre_nuove=None):
    """Costruisce la stagione in corso dai file di dati/ e aggiunge le sue quote a `quote`.
    Ritorna None se manca o non è valido uno tra orari.json, voti.json, listone.json, oppure se
    voti.json contiene giornate con `inizio` nel futuro rispetto ad `adesso` (cambio stagione)."""
    orari, voti, listone, q_ora = (leggi_json(n) for n in ('orari.json', 'voti.json', 'listone.json', 'quote.json'))
    o_g, v_g = (d.get('giornate') if isinstance(d, dict) else None for d in (orari, voti))
    if not (isinstance(o_g, dict) and any((g or {}).get('inizio') for g in o_g.values())
            and isinstance(v_g, dict) and isinstance(listone, list) and listone):
        print('[modello] stagione in corso non caricata: file di dati/ mancanti o non validi.')
        return None
    try:
        if voti_di_altra_stagione(v_g, o_g, adesso):
            print('[modello] stagione in corso non caricata: voti nel futuro (cambio stagione).')
            return None
        basi = [base] + [leggi_json(os.path.join(l['cartella'], 'base.json'))
                        for l in leggi_json('leghe.json').get('leghe') or [] if l.get('cartella')]
        nome_st = _nome_stagione(o_g, storiche)
        nuovo_sq = squadre_voti(leggi_json('squadre-voti.json'), v_g, listone, nome_st)
        corr = stagione_corrente(v_g, o_g, listone, st.get('iniziali') or {}, storiche, basi, squadre=nuovo_sq)
        if isinstance(squadre_nuove, dict):
            squadre_nuove.clear()
            squadre_nuove.update(nuovo_sq)
        q_g = q_ora.get('giornate') if isinstance(q_ora, dict) else None
        if quote and isinstance(q_g, dict):
            try:
                quote[corr[0]['stagione']] = {(c, t): (a, b) for g in q_g.values() for c, t, a, b, *_ in g}
            except (KeyError, TypeError, ValueError, IndexError):
                pass
        return corr
    except (KeyError, TypeError, ValueError, IndexError) as e:
        print(f'[modello] stagione in corso non caricata ({type(e).__name__}).')
        return None


if __name__ == '__main__':
    base, st = leggi_json('base.json'), leggi_json('statistiche.json')
    storiche, quote = stagioni_storico(), quote_storico()
    sq_nuove = {}
    corr = prepara_corrente(storiche, quote, base, st, squadre_nuove=sq_nuove)
    voti_oggi = leggi_json('voti.json').get('giornate') or {}
    if voti_di_altra_stagione(voti_oggi, leggi_json('orari.json').get('giornate') or {}):
        voti_oggi = {}
    m = costruisci(storiche, voti_oggi,
                   [(str(a[0]), a[3]) for a in base.get('p', [])], st.get('iniziali') or {},
                   {k: v[3] for k, v in (st.get('giocatori') or {}).items() if len(v) > 3 and v[3]},
                   quote=quote, altre_rose=altre_rose(), corrente=corr)
    add = m['addestramento']
    corr_info = f', in corso {add["corrente"]} ({add["righe_corrente"]} righe)' if 'corrente' in add else ''
    print(f'[modello] {add["righe"]} righe, stagioni {add["stagioni"][0]} - '
          f'{add["stagioni"][-1]}{corr_info}, verifica su {", ".join(add["verifica_su"])}')
    for nome in ('fantavoto', 'voto'):
        for r in RUOLI:
            v = m['verifica'][nome].get(r)
            if v:
                print(f'  {nome:<9} {r}: modello corr {v["modello"]["corr"]:.3f} rmse {v["modello"]["rmse"]:.3f}'
                      f'  |  prima corr {v["prima"]["corr"]:.3f} rmse {v["prima"]["rmse"]:.3f}'
                      f'  |  n0 {m[nome][r]["n0"]}')
    for nome in ('fantavoto', 'voto'):
        for r in RUOLI:
            v = (m.get('verifica_quote') or {}).get(nome, {}).get(r)
            if v:
                print(f'  {nome:<9} {r}: con quote corr {v["con_quote"]["corr"]:.3f} rmse {v["con_quote"]["rmse"]:.3f}'
                      f'  |  senza quote corr {v["senza_quote"]["corr"]:.3f} rmse {v["senza_quote"]["rmse"]:.3f}'
                      f'  |  {v["righe"]} righe  usa {m[nome + "_quote"][r]["usa"]}')
    if '--verifica' not in sys.argv:
        ok = scrivi(os.path.join(DATI, 'modello.json'), m)
        if plausibile(m) and corr is not None and sq_nuove:
            _scrivi_squadre(os.path.join(DATI, 'squadre-voti.json'), sq_nuove)
        sys.exit(0 if ok or plausibile(m) else 1)
