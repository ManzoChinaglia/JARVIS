#!/usr/bin/env python3
"""
Aggiorna i dati vivi di Jarvis: infortunati, probabili formazioni, orari e
rendimento delle squadre.

Scrive cinque file in dati/:
  dati/infortuni.json   { "aggiornato": "...", "voci": { "<id>": {...} } }
  dati/titolari.json    { "aggiornato": "...", "giornata": 5, "squadre": [...],
                          "titolari": { "<id>": 97 }, "panchina": { "<id>": 30 },
                          "indisponibili": { "<id>": { "motivo": "Squalificato", "fino": "28/10" } },
                          "dubbi": { "<id>": "affaticamento al polpaccio, in forte dubbio" } }
  dati/orari.json       { "aggiornato": "...", "giornate": { "<giornata Serie A>": {...} } }
  dati/squadre.json     { "aggiornato": "...", "squadre": { "<squadra>": {...} }, ... }
  dati/jarvis.ics       calendario da sottoscrivere: scadenze di schieramento
  dati/statistiche.json { "aggiornato": "...", "giocatori": { "<id>": [partite, MV, FM, quotazione,
                          gol, gol subiti, rigori parati, assist, ammonizioni, espulsioni,
                          rigori segnati, rigori calciati] } }
  dati/voti.json        { "aggiornato": "...", "giornate": { "<n>": { "<id>": [voto, fantavoto] } } }
  dati/news.json        (--news <cartella>) { "aggiornato": "...", "giocatori": { "<id>": [[data, [tag], link]] },
                          "squadre": { "<squadra>": [...] } }: solo link e tag, dall'archivio privato

Regole di sicurezza:
 - se una fonte non risponde o cambia struttura, il file esistente NON viene toccato
 - ogni scrittura avviene solo se il risultato supera un controllo di plausibilita'
"""
import json, os, re, sys, time, unicodedata
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

try:
    import requests
    from bs4 import BeautifulSoup
except ImportError:
    if '--attesa' not in sys.argv:    # il job «ancora» non installa niente
        raise

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATI = os.path.join(RADICE, 'dati')
LISTONE = os.path.join(DATI, 'listone.json')   # [{id, nome, squadra}, ...]

UA = {'User-Agent': 'Jarvis/1.0 (uso personale; aggiornamento 3 volte al giorno)'}
TIMEOUT = 30


def get(url, **kw):
    """requests.get con 3 tentativi sui guasti di rete (timeout, connessione): le fonti ogni tanto
    non rispondono per un attimo (07/10)."""
    for tentativo in range(3):
        try:
            return requests.get(url, headers=UA, timeout=TIMEOUT, **kw)
        except (requests.Timeout, requests.ConnectionError):
            if tentativo == 2:
                raise
            time.sleep(5)


def guasto(e):
    """Uscita del giro: un guasto di sola rete tiene i dati di prima e non fa fallire il job
    (niente mail di errore a ogni timeout); ogni altro errore sì."""
    return 0 if isinstance(e, requests.RequestException) else 1

URL_INFORTUNI = 'https://www.fantacalcio-online.com/it/infortunati-serie-a'
# probabili della singola giornata: media di quattro redazioni
URL_GIORNATA = 'https://www.fantacalcio-online.com/it/serie-a/2026-2027/probabili-formazioni/{}-giornata'
URL_DUBBI = 'https://www.fantacalcio.it/probabili-formazioni-serie-a'   # distingue infortunati e in dubbio
# formazioni tipo di stagione: servono solo per il modulo abituale, mai per la titolarita'
URL_SQUADRE_TIPO = 'https://www.fantacalcio-online.com/it/consigli-fantacalcio/probabili-formazioni-serie-a'
URL_ORARI = 'https://fixturedownload.com/feed/json/serie-a-2026'
# statistiche e quotazioni pubbliche di fantacalcio.it (senza login), con l'Id del listone nei link
URL_STATISTICHE = 'https://www.fantacalcio.it/statistiche-serie-a/2026-27/fantacalcio/riepilogo'
URL_QUOTAZIONI = 'https://www.fantacalcio.it/quotazioni-fantacalcio'
URL_VOTI = 'https://www.fantacalcio.it/voti-fantacalcio-serie-a/2026-27/{}'   # voti di ogni giornata
ORE_STATISTICHE = 20   # cambiano solo dopo le partite: basta un giro al giorno
URL_PRECEDENTE = 'https://fixturedownload.com/feed/json/serie-a-2025'

# nomi del feed delle partite che differiscono da quelli del listone, anche delle stagioni
# passate per lo storico (confronto fatto stagione per stagione il 15/09/2026)
SQUADRE = {'Internazionale': 'Inter', 'Inter Milan': 'Inter', 'AC Milan': 'Milan', 'Hellas Verona': 'Verona',
           'Chievoverona': 'Chievo', 'Spal': 'SPAL'}

URL_APP = 'https://manzochinaglia.github.io/JARVIS/'
DOMINIO = 'manzochinaglia.github.io'


def norm(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z ]', '', s.lower()).strip()


def carica_listone():
    with open(LISTONE, encoding='utf-8') as f:
        return json.load(f)


def trova(listone, squadra, nome):
    """Abbina un nome a un id del listone. Prima dentro la squadra, poi ovunque."""
    parti = norm(nome).split()
    if not parti:
        return None
    cognome, primo = parti[0], (parti[1] if len(parti) > 1 else None)
    pools = [[p for p in listone if norm(p['squadra']) == norm(squadra)], listone]
    for pool in pools:
        esatto = ripiego = None
        for p in pool:
            pn = norm(p['nome']).split()
            if not pn or pn[0] != cognome:
                continue
            resto = pn[1:]
            if primo:
                if resto and resto[0][0] == primo[0]:
                    esatto = p
                    break
                if not resto and ripiego is None:
                    ripiego = p
            else:
                if not resto:
                    esatto = p
                    break
                if ripiego is None:
                    ripiego = p
        scelto = esatto or ripiego
        if scelto:
            return scelto
    p = trova_composto(listone, squadra, nome)
    if p:
        return p
    alias = ALIAS.get((norm(squadra), norm(nome)))
    return next((p for p in listone if p['id'] == alias), None) if alias else None


# Stesso giocatore scritto con un'iniziale diversa dalla fonte delle probabili e dal listone: la regola
# generale resta «iniziale diversa = nessun abbinamento» (un nuovo acquisto non deve finire su un vecchio).
# Solo casi verificati, uno per uno:
# - 17/10/2026: "ROMERO J" del Parma = Romero D. (7554). Voto in G2-G6 (10 in G4 e G5) mentre il Parma
#   risultava con 10 titolari in G5-G7: il titolare spariva dalle probabili.
ALIAS = {('parma', 'romero j'): 7554}


def iniziale(parole):
    """L'iniziale del nome, se l'ultima parola e' una lettera sola."""
    return parole[-1] if parole and len(parole[-1]) == 1 else None


def trova_composto(listone, squadra, nome):
    """Ripiego per cognomi composti o scritti in altro modo: "DEL PRATO E" e
    "Delprato", "MILINKOVIC V" e "Milinkovic-Savic V.", "NUNO TAVARES" e
    "Tavares N.". Solo dentro la squadra, mai con iniziali diverse, e solo se il
    candidato e' uno: meglio nessun abbinamento che uno sbagliato."""
    parti = norm(nome).split()
    ini = iniziale(parti)
    lungo = ''.join(w for w in parti if len(w) > 1)
    if len(lungo) < 4:
        return None
    candidati = []
    for p in listone:
        if norm(p['squadra']) != norm(squadra):
            continue
        pn = norm(p['nome']).split()
        pini = iniziale(pn)
        if ini and pini and ini != pini:
            continue
        suo = ''.join(w for w in pn if len(w) > 1)
        if len(suo) >= 4 and (suo in lungo or lungo in suo):
            candidati.append(p)
    return candidati[0] if len(candidati) == 1 else None


def scrivi(percorso, contenuto, minimo, etichetta, n=None):
    """Scrive solo se il risultato e' plausibile, altrimenti lascia il file com'e'.
    n: quante voci contare, se non e' la lunghezza della prima raccolta del file."""
    if n is None:
        voci = next((contenuto[k] for k in ('voci', 'stato', 'giornate', 'titolari', 'squadre') if k in contenuto), {})
        n = len(voci)
    if n < minimo:
        print(f'[{etichetta}] solo {n} voci (minimo {minimo}): non aggiorno, tengo i dati precedenti.')
        return False
    os.makedirs(os.path.dirname(percorso), exist_ok=True)
    with open(percorso, 'w', encoding='utf-8') as f:
        json.dump(contenuto, f, ensure_ascii=False)
    print(f'[{etichetta}] scritte {n} voci.')
    return True


def infortuni(listone):
    # la fonte ogni tanto risponde 404 per un attimo (23/09): fino a 3 tentativi
    for tentativo in range(3):
        r = get(URL_INFORTUNI)
        if r.status_code == 200 or tentativo == 2:
            break
        time.sleep(5)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, 'lxml')

    voci, mancati = {}, []
    for tr in soup.select('table tr'):
        celle = [td.get_text(' ', strip=True) for td in tr.find_all('td')]
        if len(celle) < 4:
            continue
        squadra, calciatore, motivo, rientro = celle[0], celle[1], celle[2], celle[3]
        if not re.match(r'\d{2}/\d{2}/\d{4}', rientro):
            continue
        p = trova(listone, squadra, calciatore)
        if p:
            voci[str(p['id'])] = {'rientro': rientro, 'motivo': motivo}
        else:
            mancati.append(f'{squadra} {calciatore}')

    if mancati:
        print('[infortuni] non abbinati:', ', '.join(mancati))
    return {'aggiornato': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'voci': voci}


def leggi_nome(span):
    """"FALCONE <small>W</small>" -> "FALCONE W". Il trattino vuol dire nessuna iniziale."""
    cognome = ' '.join(''.join(span.find_all(string=True, recursive=False)).split())
    small = span.find('small')
    ini = small.get_text(strip=True) if small else ''
    return f'{cognome} {ini}' if ini and ini != '-' else cognome


def percentuale(td):
    m = re.search(r'(\d{1,3})\s*%', td.get_text(' ', strip=True)) if td else None
    return int(m.group(1)) if m else None


def giornata_da_seguire(lega, giornate, ora=None):
    """La giornata di Serie A della prossima giornata di lega: la prima non ancora
    finita. Stessa regola dell'app: finisce due ore dopo l'ultimo calcio d'inizio."""
    ora = ora or datetime.now(timezone.utc)
    for n in lega:
        g = giornate.get(str(n)) or {}
        if not g.get('ufficiale'):
            return n                      # orario non ancora fissato: e' futura
        if datetime.fromisoformat(g['fine']) + timedelta(hours=2) > ora:
            return n
    return None


def titolari(listone, n):
    """Probabili formazioni della giornata n: percentuale media di schierabilita'
    delle quattro redazioni, per i titolari e per la panchina.

    Le squadre per cui nessuna redazione ha ancora pubblicato restano fuori:
    l'app le mostra come "probabili non ancora uscite" invece di indovinare.
    """
    r = get(URL_GIORNATA.format(n))
    r.raise_for_status()
    soup = BeautifulSoup(r.text, 'lxml')
    titolo = soup.title.get_text(strip=True) if soup.title else ''
    if not re.search(rf'\b{n}\s*[ªa°]?\s*giornata', titolo, re.I):
        raise ValueError(f'la pagina non e\' della giornata {n}: {titolo!r}')
    blocchi = soup.select('.prb-squadra')
    if len(blocchi) != 20:
        raise ValueError(f'{len(blocchi)} squadre invece di 20: la fonte ha cambiato struttura')

    tit, panca, indisp, pubblicate, mancati = {}, {}, {}, [], []
    for b in blocchi:
        squadra = b.select_one('.prb-squadra__nome').get_text(' ', strip=True)
        # indisponibili della giornata (infortunati e squalificati): escono prima delle probabili
        for riga in b.select('.prb-fuori__riga'):
            span = riga.select_one('.prb-nome')
            if not span:
                continue
            nome = leggi_nome(span)
            p = trova(listone, squadra, nome)
            if not p:
                mancati.append(f'{squadra} {nome}')
                continue
            etichetta = riga.select_one('.fco-etichetta')
            voce = {'motivo': etichetta.get_text(' ', strip=True) if etichetta else 'Indisponibile'}
            data = riga.select_one('.prb-fuori__data')
            fino = re.search(r'(\d{1,2})/(\d{1,2})', data.get_text()) if data else None
            if fino:
                voce['fino'] = f'{int(fino[1]):02d}/{int(fino[2]):02d}'
            indisp[str(p['id'])] = voce

        tabelle = b.select('table.prb-tabella')
        if not tabelle:
            continue                      # nessuna redazione ha ancora pubblicato
        for i, tabella in enumerate(tabelle[:2]):
            righe = tabella.select('tbody tr')
            if i == 0 and len(righe) != 11:
                raise ValueError(f'{squadra}: {len(righe)} titolari invece di 11')
            for tr in righe:
                span = tr.select_one('.prb-nome')
                perc = percentuale(tr.select_one('.prb-cella--media'))
                if not span or perc is None:
                    continue
                nome = leggi_nome(span)
                p = trova(listone, squadra, nome)
                if p:
                    (tit if i == 0 else panca)[str(p['id'])] = perc
                else:
                    mancati.append(f'{squadra} {nome}')
        pubblicate.append(squadra)

    if mancati:
        print('[titolari] non abbinati:', ', '.join(mancati))
    squalificati = sum(1 for v in indisp.values() if v['motivo'].lower().startswith('squalific'))
    print(f'[titolari] giornata {n}: {len(pubblicate)} squadre pubblicate su 20, '
          f'{len(indisp)} indisponibili ({squalificati} squalificati).')
    t = {'aggiornato': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'giornata': n,
         'squadre': sorted(pubblicate), 'titolari': tit, 'panchina': panca, 'indisponibili': indisp}
    try:
        incrocia_dubbi(t, dubbi_giornata(n))
    except Exception as e:                # senza la seconda fonte valgono gli indisponibili della prima
        print('[titolari] dubbi non letti:', e)
    return t


def id_link(a):
    """L'Id del listone dal link del giocatore («.../squadre/milan/rabiot/2379»)."""
    m = re.search(r'/(\d+)/?$', a.get('href', ''))
    return m[1] if m else None


def perc_lista(soup, selettore):
    """{id: percentuale} di una lista di probabili di fantacalcio.it."""
    uscita = {}
    for li in soup.select(selettore):
        a, barra = li.select_one('a.player-link'), li.select_one('[aria-valuenow]')
        if a and barra and id_link(a):
            uscita[id_link(a)] = int(barra['aria-valuenow'])
    return uscita


def dubbi_giornata(n):
    """Infortunati, in dubbio e probabili di fantacalcio.it, che ha una sola pagina senza numero
    di giornata: vale solo se le sue partite sono quelle della giornata n negli orari salvati."""
    with open(os.path.join(DATI, 'orari.json'), encoding='utf-8') as f:
        attese = {frozenset(m[:2]) for m in json.load(f)['giornate'][str(n)]['partite']}
    r = get(URL_DUBBI)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, 'lxml')
    gare = {frozenset(h.get_text(strip=True) for h in g.select('h3.team-name')) for g in soup.select('li.match-item')}
    if gare != attese:
        raise ValueError(f'la pagina non e\' della giornata {n}: {len(gare & attese)} partite su {len(attese)}')
    dubbi = {}
    for li in soup.select('ul.doubts-list li'):
        a, testo = li.select_one('a.player-link'), li.select_one('.description')
        if a and id_link(a):
            dubbi[id_link(a)] = testo.get_text(' ', strip=True) if testo else 'in dubbio'
    return {'dubbi': dubbi, 'fuori': {id_link(a) for a in soup.select('ul.injured-list a.player-link')} - {None},
            'titolari': perc_lista(soup, 'ul.player-list.starters li'), 'panchina': perc_lista(soup, 'ul.player-list.reserves li')}


def incrocia_dubbi(t, it):
    """Le due fonti a confronto. fantacalcio-online chiama «Infortunato» anche chi e' solo in dubbio:
    se fantacalcio.it lo da' in dubbio o nelle probabili, e non tra gli infortunati, resta schierabile,
    con la sua percentuale. Gli squalificati restano fuori."""
    t['dubbi'] = {}
    candidati = set(it['dubbi']) | {i for i in t['indisponibili'] if i in it['titolari'] or i in it['panchina']}
    for i in candidati - it['fuori']:
        if t['indisponibili'].get(i, {}).get('motivo', '').lower().startswith('squalific'):
            continue
        t['indisponibili'].pop(i, None)
        t['dubbi'][i] = it['dubbi'].get(i, 'in dubbio')
        if i not in t['titolari'] and i not in t['panchina']:
            if i in it['titolari']:
                t['titolari'][i] = it['titolari'][i]
            elif i in it['panchina']:
                t['panchina'][i] = it['panchina'][i]
    print(f"[titolari] {len(t['dubbi'])} in dubbio secondo fantacalcio.it.")


def _voce_quotazione(riga, link, squadre):
    """Estrae (nome, squadra, via) da una riga delle quotazioni; squadra e' None se non riconosciuta."""
    grezzo = riga[3].strip()
    via = grezzo.endswith('*')
    nome = re.sub(r'\s*\*$', '', grezzo).strip()
    m = re.search(r'/squadre/([^/]+)/', link)
    squadra = squadre.get(m.group(1).replace('-', ' ')) if m else None
    return nome, squadra, via


def listone_nuovi(listone, quot=None):
    """Giocatori della pagina delle quotazioni che il listone non ha ancora (arrivi di
    mercato, esordienti): {id, nome, squadra} (+ via: True se hanno l'asterisco, cioe'
    non piu' in Serie A). Squadra dal link («.../serie-a/squadre/udinese/alaba/2404»).
    Un'altra squadra del listone non viene mai inventata."""
    if quot is None:
        _, quot = righe_con_id(URL_QUOTAZIONI, con_link=True)
    squadre = {p['squadra'].lower(): p['squadra'] for p in listone}
    noti = {p['id'] for p in listone}
    nuovi, scartati = [], []
    for i, (riga, link) in sorted(quot.items()):
        if i in noti:
            continue
        nome, squadra, via = _voce_quotazione(riga, link, squadre)
        if nome and squadra:
            voce = {'id': i, 'nome': nome, 'squadra': squadra}
            if via:
                voce['via'] = True
            nuovi.append(voce)
        else:
            scartati.append(f'{i} {nome!r} ({link})')
    if scartati:
        print('[listone] senza squadra riconosciuta, non aggiunti:', '; '.join(scartati))
    return nuovi


def aggiorna_listone(adesso=None):
    """Aggiorna dati/listone.json dalle quotazioni: aggiunge i nuovi, registra i cambi
    di club in 'prima' e le uscite dalla Serie A con 'via': True. Gli Id non cambiano
    e nessuna voce si toglie. Si scrive solo se qualcosa e' cambiato."""
    percorso = os.path.join(DATI, 'listone.json')
    with open(percorso, encoding='utf-8') as f:
        listone = json.load(f)
    _, quot = righe_con_id(URL_QUOTAZIONI, con_link=True)
    oggi = (adesso or datetime.now(timezone.utc)).astimezone(ZoneInfo('Europe/Rome')).date().isoformat()
    squadre = {p['squadra'].lower(): p['squadra'] for p in listone}
    nuovi = listone_nuovi(listone, quot=quot)

    parsed = {i: _voce_quotazione(riga, link, squadre) for i, (riga, link) in quot.items()}
    riconosciuti = sum(1 for _, sq, _ in parsed.values() if sq)
    asterischi = sum(1 for _, _, via in parsed.values() if via)
    cambi = sum(1 for p in listone if p['id'] in parsed and parsed[p['id']][1] and parsed[p['id']][1] != p['squadra'])

    if riconosciuti < 500 or cambi > 60 or asterischi * 3 > len(quot):
        print(f'[listone] risultato non plausibile ({riconosciuti} riconosciuti, {cambi} cambi, '
              f'{asterischi}/{len(quot)} con asterisco): ignoro cambi e asterischi.')
        aggiornato = listone
        nuovi = [{k: v for k, v in p.items() if k != 'via'} for p in nuovi]
    else:
        aggiornato = []
        for p in listone:
            v = dict(p)
            if 'prima' in v:
                v['prima'] = [list(x) for x in v['prima']]
            if p['id'] in parsed:
                _, squadra, via = parsed[p['id']]
                if squadra and squadra != v['squadra']:
                    v['prima'] = v.get('prima', []) + [[v['squadra'], oggi]]
                    v['squadra'] = squadra
                if via:   # anche con un club sconosciuto: chi va all'estero
                    v['via'] = True
                else:
                    v.pop('via', None)
            aggiornato.append(v)

    finale = aggiornato + nuovi
    if finale == listone:
        print('[listone] nessun cambiamento.')
        return False
    with open(percorso, 'w', encoding='utf-8') as f:
        json.dump(finale, f, ensure_ascii=False, separators=(',', ':'))   # come il file originale: diff minimo
    prima = {p['id']: p for p in listone}
    mossi = [f"{v['nome']}: {prima[v['id']]['squadra']} → {v['squadra']}" for v in aggiornato if v['squadra'] != prima[v['id']]['squadra']]
    usciti = [v['nome'] for v in aggiornato if v.get('via') and not prima[v['id']].get('via')]
    testo = (f"[listone] aggiornato: {len(nuovi)} nuovi ({', '.join(p['nome'] for p in nuovi) or '-'}); "
             f"{len(mossi)} cambi club ({', '.join(mossi) or '-'}); lasciano la Serie A: {', '.join(usciti) or '-'}.")
    codifica = getattr(sys.stdout, 'encoding', None) or 'utf-8'   # la console di Windows non ha tutti i caratteri
    print(testo.encode(codifica, 'replace').decode(codifica))
    return True


def titolari_utili(t):
    """Si scrive se ci sono le probabili di almeno una squadra, oppure gli
    indisponibili della giornata, che escono giorni prima delle probabili."""
    return len(t['titolari']) >= 11 or len(t.get('indisponibili', {})) >= 5


def precedenti(percorso, chiave):
    """Il contenuto gia' salvato, per non perdere dati che la fonte non riporta piu'."""
    try:
        with open(percorso, encoding='utf-8') as f:
            return json.load(f).get(chiave) or {}
    except (OSError, ValueError, AttributeError):
        return {}


def orari(vecchie):
    """Primo e ultimo calcio d'inizio di ogni giornata di Serie A.

    La fonte mette a mezzanotte UTC le partite senza orario ufficiale: una
    giornata e' ufficiale solo se nessuna partita e' a mezzanotte. Per le altre
    non si salva nessun orario, perche' sarebbe inventato.
    """
    r = get(URL_ORARI)
    r.raise_for_status()

    partite = {}
    for m in r.json():
        quando = datetime.strptime(m['DateUtc'], '%Y-%m-%d %H:%M:%SZ').replace(tzinfo=timezone.utc)
        casa, fuori = SQUADRE.get(m['HomeTeam'], m['HomeTeam']), SQUADRE.get(m['AwayTeam'], m['AwayTeam'])
        gol = [] if m.get('HomeTeamScore') is None or m.get('AwayTeamScore') is None             else [int(m['HomeTeamScore']), int(m['AwayTeamScore'])]
        partite.setdefault(int(m['RoundNumber']), []).append((quando, casa, fuori, gol))

    giornate = {}
    for n, lista in sorted(partite.items()):
        if len(lista) != 10:
            raise ValueError(f'giornata {n} con {len(lista)} partite: la fonte ha cambiato struttura')
        lista.sort()
        if any((q.hour, q.minute) == (0, 0) for q, *_ in lista):
            vecchia = vecchie.get(str(n))
            if vecchia and vecchia.get('ufficiale'):
                print(f'[orari] giornata {n}: la fonte non ha piu\' l\'orario, tengo quello noto.')
                giornate[str(n)] = vecchia
            else:
                giornate[str(n)] = {'ufficiale': False}
            continue
        primo, casa, fuori, _ = lista[0]
        # un recupero spostato di settimane non deve allungare la giornata
        vicine = [q for q, *_ in lista if q - primo <= timedelta(days=4)]
        giornate[str(n)] = {
            'ufficiale': True,
            'inizio': primo.isoformat(),
            'fine': max(vicine).isoformat(),
            'prima': f'{casa}-{fuori}',
            # ogni partita con il suo orario: l'app dice quando gioca ogni tuo giocatore;
            # dal 28/10/2026 i gol di casa e trasferta in coda, quando la partita è finita
            'partite': [[c, f, q.isoformat()] + gol for q, c, f, gol in lista],
        }

    uff = sum(1 for g in giornate.values() if g['ufficiale'])
    print(f'[orari] {uff} giornate con orario ufficiale su {len(giornate)}.')
    return {'aggiornato': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'giornate': giornate}


def righe_con_id(url, con_link=False):
    """Righe della tabella principale di una pagina di fantacalcio.it: l'Id del
    listone viene dal link del giocatore (…/roma/svilar/5841), non dal nome."""
    r = get(url)
    r.raise_for_status()
    tabella = BeautifulSoup(r.text, 'lxml').find('table')
    if not tabella:
        raise ValueError(f'nessuna tabella in {url}: la fonte ha cambiato struttura')
    intestazione = [c.get_text(' ', strip=True) for c in tabella.find_all('th')]
    righe = {}
    for tr in tabella.find_all('tr'):
        a = tr.find('a', href=re.compile(r'/\d+/?$'))
        if a:
            celle = [c.get_text(' ', strip=True) for c in tr.find_all(['td', 'th'])]
            righe[int(a['href'].rstrip('/').rsplit('/', 1)[1])] = (celle, a['href']) if con_link else celle
    return intestazione, righe


def numero(testo):
    t = (testo or '').replace(',', '.').strip()
    return float(t) if re.fullmatch(r'-?\d+(\.\d+)?', t) else 0.0


BONUS = ['Gol', 'GS', 'Rig', 'RP', 'Ass', 'Amm', 'Esp']


def statistiche():
    """Partite a voto, media voto, fantamedia e quotazione di ogni giocatore, dalle
    pagine pubbliche: sostituiscono l'esportazione settimanale per le statistiche.
    Dalla stessa pagina anche bonus e malus: gol, gol subiti, rigori parati, assist,
    ammonizioni, espulsioni. Se cambiano solo quelle colonne si salvano le
    statistiche principali, senza i bonus: meglio un trattino che un numero sbagliato."""
    testa, stat = righe_con_id(URL_STATISTICHE)
    if testa[5:8] != ['PV', 'MV', 'FM']:
        raise ValueError(f'colonne delle statistiche inattese: {testa[5:8]}')
    bonus = testa[8:15] == BONUS
    if not bonus:
        print(f'[statistiche] colonne dei bonus inattese {testa[8:15]}: salvo senza gol e assist.')
    testaq, quot = righe_con_id(URL_QUOTAZIONI)
    if testaq[5:7] != ['QI', 'QA']:
        raise ValueError(f'colonne delle quotazioni inattese: {testaq[5:7]}')
    giocatori, iniziali = {}, {}
    for i in set(stat) | set(quot):
        s, q = stat.get(i), quot.get(i)
        riga = [int(numero(s[5])) if s else 0, round(numero(s[6]), 2) if s else 0.0,
                round(numero(s[7]), 2) if s else 0.0, int(numero(q[6])) if q else 0]
        if bonus:   # Gol, GS, RP, Ass, Amm, Esp, poi in fondo Rig («segnati / calciati») come due numeri
            riga += [int(numero(s[k])) if s and len(s) > k else 0 for k in (8, 9, 11, 12, 13, 14)]
            rig = re.fullmatch(r'\s*(\d+)\s*/\s*(\d+)\s*', s[10]) if s and len(s) > 10 else None
            riga += [int(rig[1]), int(rig[2])] if rig else [0, 0]
        giocatori[str(i)] = riga
        # la quotazione iniziale, a parte: la usa il modello (scripts/modello.py), perché è
        # nota prima delle partite; quella attuale si muove con il rendimento della stagione
        if q:
            iniziali[str(i)] = int(numero(q[5]))
    print(f'[statistiche] {len(stat)} giocatori con statistiche, {len(quot)} con quotazione.')
    return {'aggiornato': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'giocatori': giocatori,
            'iniziali': iniziali}


# l'Id dal link del giocatore; nelle stagioni passate il link finisce con la stagione
# («.../musso/2792/2021-22»), in quella in corso no («.../carnesecchi/4431»)
ID_GIOCATORE = re.compile(r'/(\d+)(?:/\d{4}-\d{2})?/?$')
# bonus e malus di ogni giocatore nella pagina dei voti, per titolo, in quest'ordine fisso
BONUS_VOTI = ['Gol segnati', 'Gol subiti', 'Autoreti', 'Rigori segnati', 'Rigori sbagliati',
              'Rigori parati', 'Assist', 'Player of the match']


def righe_voti(testo):
    """Ogni giocatore con voto nella pagina dei voti di una giornata: Id, squadra
    (l'intestazione della sua tabella), ruolo, voto e fantavoto della redazione Fantacalcio
    (i primi della riga; poi vengono altre redazioni, che qui non servono) e i bonus e
    malus nell'ordine di BONUS_VOTI (None dove la pagina non li ha). Chi non ha preso
    voto non c'è."""
    def intero(x):
        try:
            return int(x)
        except (TypeError, ValueError):
            return None
    righe = []
    for tabella in BeautifulSoup(testo, 'lxml').select('table.grades-table'):
        th = tabella.select_one('thead th')
        squadra = th.get_text(strip=True) if th else None
        for tr in tabella.select('tbody tr'):
            a = tr.find('a', href=ID_GIOCATORE)
            v, fv = tr.find('span', class_='player-grade'), tr.find('span', class_='player-fanta-grade')
            if not (a and v and fv):
                continue
            try:
                voto = float(v.get('data-value', '').replace(',', '.'))
                fanta = float(fv.get('data-value', '').replace(',', '.'))
            except ValueError:
                continue                              # senza voto
            if not 1 <= voto <= 10:
                continue                              # «s.v.»: la pagina lo scrive come 55
            ruolo = tr.select_one('span.role')
            bonus = {sp.get('title'): sp.get('data-value') for sp in tr.select('span.player-bonus')}
            righe.append({'id': ID_GIOCATORE.search(a['href']).group(1), 'squadra': squadra,
                          'ruolo': (ruolo.get('data-value') or '').upper() or None if ruolo else None,
                          'voto': voto, 'fantavoto': fanta,
                          'bonus': [intero(bonus.get(k)) for k in BONUS_VOTI]})
    return righe


def voti_giornata(n, url=URL_VOTI):
    """Voto e fantavoto della redazione Fantacalcio di ogni giocatore della giornata n di
    Serie A, per Id; url ha {} al posto della giornata (di norma la stagione in corso)."""
    r = get(url.format(n))
    r.raise_for_status()
    return {x['id']: [x['voto'], x['fantavoto']] for x in righe_voti(r.text)}


def voti(giornate_orari, vecchie, ora=None):
    """I voti delle giornate di Serie A finite da almeno 6 ore: quelle nuove e, per tre
    giorni dalla fine, di nuovo (i voti si assestano). Una giornata con meno di 200 voti
    non si salva: la pagina non è ancora pronta o ha cambiato struttura."""
    ora = ora or datetime.now(timezone.utc)
    giornate = dict(vecchie)
    for n, g in sorted(giornate_orari.items(), key=lambda x: int(x[0])):
        if not g.get('ufficiale') or 'fine' not in g:
            continue
        passato = ora - datetime.fromisoformat(g['fine'])
        if passato < timedelta(hours=6) or (n in giornate and passato > timedelta(days=3)):
            continue
        v = voti_giornata(int(n))
        if len(v) >= 200:
            giornate[n] = v
        else:
            print(f'[voti] giornata {n}: solo {len(v)} voti, la salto.')
    return {'aggiornato': ora.isoformat(timespec='seconds'), 'giornate': giornate}


def recente(percorso, ore, ora=None):
    """Vero se il file è stato scritto da meno di `ore` ore."""
    try:
        with open(percorso, encoding='utf-8') as f:
            quando = datetime.fromisoformat(json.load(f)['aggiornato'])
    except (OSError, ValueError, KeyError):
        return False
    return (ora or datetime.now(timezone.utc)) - quando < timedelta(hours=ore)


def rendimento(partite):
    """Per squadra e per campo: [partite, gol fatti, gol subiti, porte inviolate]."""
    tab = {}
    for m in partite:
        if m.get('HomeTeamScore') is None or m.get('AwayTeamScore') is None:
            continue
        casa, fuori = SQUADRE.get(m['HomeTeam'], m['HomeTeam']), SQUADRE.get(m['AwayTeam'], m['AwayTeam'])
        gc, gf = int(m['HomeTeamScore']), int(m['AwayTeamScore'])
        for squadra, campo, fatti, subiti in ((casa, 'casa', gc, gf), (fuori, 'fuori', gf, gc)):
            s = tab.setdefault(squadra, {'casa': [0, 0, 0, 0], 'fuori': [0, 0, 0, 0]})[campo]
            s[0] += 1
            s[1] += fatti
            s[2] += subiti
            s[3] += int(subiti == 0)
    return tab


def somma(righe):
    return [sum(x) for x in zip(*righe)] if righe else [0, 0, 0, 0]


def moduli():
    """Modulo abituale di ogni squadra, dalla tabella delle formazioni tipo di stagione."""
    r = get(URL_SQUADRE_TIPO)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, 'lxml')
    out = {}
    for tr in soup.select('div.art-tabella tr'):
        celle = [td.get_text(' ', strip=True) for td in tr.find_all('td')]
        if len(celle) >= 2 and re.fullmatch(r'[3-5](-[1-5]){2,3}', celle[1]):
            out.setdefault(celle[0], celle[1])
    return out


def squadre(abituali):
    """Rendimento di ogni squadra in casa e fuori, quest'anno e l'anno scorso, e il
    suo modulo abituale. L'app mescola le due stagioni: con poche partite giocate i
    numeri di quest'anno sono rumore.

    Le neopromosse non hanno la Serie A dell'anno scorso: al loro posto si usa la
    media delle tre retrocesse, segnata come stima.
    """
    attuale = get(URL_ORARI)
    attuale.raise_for_status()
    passata = get(URL_PRECEDENTE)
    passata.raise_for_status()
    partite, vecchie = attuale.json(), passata.json()
    if len(vecchie) != 380 or any(m.get('HomeTeamScore') is None for m in vecchie):
        raise ValueError('stagione precedente incompleta: la fonte ha cambiato struttura')

    elenco = sorted({SQUADRE.get(m['HomeTeam'], m['HomeTeam']) for m in partite})
    ora, prima = rendimento(partite), rendimento(vecchie)
    retrocesse = sorted(s for s in prima if s not in elenco)
    if len(elenco) != 20 or len(retrocesse) != 3:
        raise ValueError(f'{len(elenco)} squadre e {len(retrocesse)} retrocesse: la fonte ha cambiato struttura')
    stima = {c: [round(x / 3, 2) for x in somma([prima[s][c] for s in retrocesse])] for c in ('casa', 'fuori')}

    out = {}
    for s in elenco:
        voce = {'attuale': ora.get(s) or {'casa': [0, 0, 0, 0], 'fuori': [0, 0, 0, 0]}}
        if s in prima:
            voce['precedente'] = prima[s]
        else:
            voce['precedente'], voce['neopromossa'] = stima, True
        if abituali.get(s):
            voce['modulo'] = abituali[s]
        out[s] = voce

    return {'aggiornato': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'squadre': out,
            'campionato_precedente': {c: somma([prima[s][c] for s in prima]) for c in ('casa', 'fuori')},
            'retrocesse': retrocesse}


# definizione standard di Europe/Rome, per i client che non la conoscono gia'
FUSO_ROMA = [
    'BEGIN:VTIMEZONE', 'TZID:Europe/Rome',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST',
    'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET',
    'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
]


def testo_ics(s):
    """Testo di una proprieta' iCalendar: barra rovescia, ; , e a capo vanno protetti."""
    return str(s).replace('\\', '\\\\').replace(';', '\\;').replace(',', '\\,').replace('\n', '\\n')


def piega(riga):
    """Righe di al massimo 75 byte; le continuazioni iniziano con uno spazio (RFC 5545)."""
    pezzi, corrente = [], ''
    for c in riga:
        if len((corrente + c).encode('utf-8')) > (74 if pezzi else 75):
            pezzi.append(corrente)
            corrente = c
        else:
            corrente += c
    pezzi.append(corrente)
    return '\r\n '.join(pezzi)


def utc_ics(d):
    return d.astimezone(timezone.utc).strftime('%Y%m%dT%H%M%SZ')


def calendario(base, giornate, ora=None):
    """Calendario da sottoscrivere sull'iPhone.

    Una scadenza per ogni giornata di lega con orario ufficiale, 15 minuti prima
    del primo anticipo, con un avviso 2 ore prima; le altre non ci sono, perche'
    l'orario sarebbe inventato. (Il promemoria del martedi' per esportare la Lista
    calciatori e' stato tolto: le statistiche ora sono automatiche.)

    Gli UID sono stabili: un orario cambiato aggiorna l'evento, non lo duplica.
    Restituisce il testo e il numero di scadenze.
    """
    stamp = utc_ics(ora or datetime.now(timezone.utc))
    me = base['me']
    eventi, scadenze = [], 0
    for n, sa, _, partite in (g[:4] for g in base['g']):
        o = giornate.get(str(sa)) or {}
        if not o.get('ufficiale'):
            continue
        avv = next(((b, True) if a == me else (a, False) for a, b in partite if me in (a, b)), None)
        inizio = datetime.fromisoformat(o['inizio'])
        # niente nome dell'avversario: il file è pubblico e il Calendario dell'iPhone non sa
        # aprire il lucchetto (16/09/2026); l'avversario lo dice Jarvis
        titolo = f'Schiera la formazione · G{n}'
        nota = (f'Si chiude 15 minuti prima del primo anticipo, {o["prima"]}.'
                + (f'\nGiochi {"in casa" if avv[1] else "in trasferta"}.' if avv else '')
                + f'\nApri Jarvis: {URL_APP}')
        eventi += ['BEGIN:VEVENT', f'UID:jarvis-scadenza-g{n}@{DOMINIO}', f'DTSTAMP:{stamp}',
                   f'DTSTART:{utc_ics(inizio - timedelta(minutes=15))}', f'DTEND:{utc_ics(inizio)}',
                   f'SUMMARY:{testo_ics(titolo)}', f'DESCRIPTION:{testo_ics(nota)}', f'URL:{URL_APP}',
                   'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT2H',
                   f'DESCRIPTION:{testo_ics("Tra 2 ore si chiude la formazione")}', 'END:VALARM',
                   'END:VEVENT']
        scadenze += 1

    righe = (['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jarvis//Fantacalcio//IT', 'CALSCALE:GREGORIAN',
              'METHOD:PUBLISH', f'X-WR-CALNAME:{testo_ics("Jarvis · fantacalcio")}', 'X-WR-TIMEZONE:Europe/Rome',
              'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H']
             + FUSO_ROMA + eventi + ['END:VCALENDAR'])
    return '\r\n'.join(piega(r) for r in righe) + '\r\n', scadenze


# giro leggero delle probabili (09/10/2026): ogni 30 minuti, ma solo nella finestra della giornata,
# dalle 36 ore prima del primo calcio d'inizio fino a un'ora dopo (scadenza della formazione)
PRIMA_FINESTRA = timedelta(hours=36)
DOPO_FINESTRA = timedelta(hours=1)


def giornata_in_finestra(giornate, ora=None):
    """La giornata di Serie A la cui finestra delle probabili e' aperta adesso, altrimenti None.
    Va a orari.json, non a base.json: non serve aprire il lucchetto, e vale anche per i turni
    infrasettimanali."""
    ora = ora or datetime.now(timezone.utc)
    n = giornata_da_seguire(sorted(int(k) for k in giornate), giornate, ora)
    if n is None:
        return None
    if not giornate[str(n)].get('ufficiale'):
        return None                       # orario non ancora fissato: niente finestra
    inizio = datetime.fromisoformat(giornate[str(n)]['inizio'])
    return n if inizio - PRIMA_FINESTRA <= ora <= inizio + DOPO_FINESTRA else None


def attesa_ultima_ora(giornate, ora=None):
    """Secondi da aspettare prima di ricontrollare le probabili, o None. Solo nei 70 minuti prima
    della scadenza (15 minuti prima del primo calcio d'inizio): ogni 10 minuti, con l'ultimo
    controllo a 6 minuti dalla scadenza."""
    ora = ora or datetime.now(timezone.utc)
    try:
        n = giornata_da_seguire(sorted(int(k) for k in giornate), giornate, ora)
        g = giornate.get(str(n)) or {}
        if not g.get('ufficiale'):
            return None
        manca = (datetime.fromisoformat(g['inizio']) - timedelta(minutes=15) - ora).total_seconds()
    except (AttributeError, KeyError, TypeError, ValueError):
        return None                       # orari incompleti o rotti: nessuna catena
    return min(600, int(manca - 360)) if 360 < manca <= 70 * 60 else None


def solo_attesa():
    """--attesa: stampa solo i secondi, o niente."""
    attesa = attesa_ultima_ora(precedenti(os.path.join(DATI, 'orari.json'), 'giornate'))
    if attesa is not None:
        print(attesa)
    return 0


def senza_ora(d):
    return {k: v for k, v in d.items() if k != 'aggiornato'}


def registra_storico(t):
    """dati/titolari-storico.json: per ogni giornata, l'ultima versione delle probabili (squadre
    pubblicate, titolari e panchina con percentuale). Serve all'app per stimare la titolarità
    di chi non ha ancora le probabili della giornata nuova: chi parte titolare nelle probabili e
    chi entra dalla panchina si distinguono, cosa che le sole presenze non fanno (13/10/2026)."""
    if not t.get('squadre'):
        return
    percorso = os.path.join(DATI, 'titolari-storico.json')
    try:
        with open(percorso, encoding='utf-8') as f:
            storico = json.load(f)
    except (OSError, ValueError):
        storico = {'giornate': {}}
    voce = {'squadre': t['squadre'], 't': t['titolari'], 'p': t['panchina']}
    if storico['giornate'].get(str(t['giornata'])) == voce:
        return
    storico['giornate'][str(t['giornata'])] = voce
    storico['aggiornato'] = t['aggiornato']
    scrivi(percorso, storico, 0, 'titolari-storico', n=len(storico['giornate']))


def solo_titolari():
    """Aggiorna dati/titolari.json e basta; il file si riscrive solo se le probabili sono cambiate
    (il campo 'aggiornato' da solo non conta), cosi' il giro non fa commit a vuoto."""
    giornate = precedenti(os.path.join(DATI, 'orari.json'), 'giornate')
    n = giornata_in_finestra(giornate)
    if n is None:
        print('[titolari] fuori dalla finestra della giornata: niente da fare.')
        return 0
    try:
        t = titolari(carica_listone(), n)
        if not titolari_utili(t):
            print('[titolari] né probabili né indisponibili per questa giornata: tengo il file precedente.')
            return 0
        registra_storico(t)
        percorso = os.path.join(DATI, 'titolari.json')
        try:
            with open(percorso, encoding='utf-8') as f:
                if senza_ora(json.load(f)) == senza_ora(t):
                    print(f'[titolari] giornata {n}: nessun cambiamento.')
                    return 0
        except (OSError, ValueError):
            pass
        scrivi(percorso, t, 0, 'titolari', n=len(t['titolari']) + len(t['panchina']) + len(t['indisponibili']))
        return 0
    except Exception as e:
        print('[titolari] fallito:', e)
        return guasto(e)


def voti_mancanti(giornate_orari, vecchie, ora=None):
    """Le giornate di Serie A finite da almeno 6 ore (la stessa soglia di voti()) e da meno di
    3 giorni i cui voti non ci sono ancora. Le cerca il giro leggero ogni 30 minuti: il giro
    completo ha tre orari fissi, che GitHub ritarda anche di ore (20/10/2026: i voti della G7
    arrivati solo con un giro lanciato a mano)."""
    ora = ora or datetime.now(timezone.utc)
    mancanti = []
    for n, g in sorted(giornate_orari.items(), key=lambda x: int(x[0])):
        if not g.get('ufficiale') or 'fine' not in g or n in vecchie:
            continue
        passato = ora - datetime.fromisoformat(g['fine'])
        if timedelta(hours=6) <= passato <= timedelta(days=3):
            mancanti.append(n)
    return mancanti


def solo_voti():
    """Scarica i voti delle giornate in voti_mancanti() e basta; il file si riscrive solo se ne
    arriva almeno una (< 200 voti: la pagina non e' pronta, si riprova al giro dopo). Le giornate
    gia' salvate le riscarica il giro completo, per tre giorni."""
    percorso = os.path.join(DATI, 'voti.json')
    vecchie = precedenti(percorso, 'giornate')
    mancanti = voti_mancanti(precedenti(os.path.join(DATI, 'orari.json'), 'giornate'), vecchie)
    if not mancanti:
        print('[voti] nessuna giornata finita senza voti: niente da fare.')
        return 0
    try:
        giornate = dict(vecchie)
        for n in mancanti:
            v = voti_giornata(int(n))
            if len(v) >= 200:
                giornate[n] = v
            else:
                print(f'[voti] giornata {n}: solo {len(v)} voti, riprovo al prossimo giro.')
        if giornate != vecchie:
            scrivi(percorso, {'aggiornato': datetime.now(timezone.utc).isoformat(timespec='seconds'),
                              'giornate': giornate}, 1, 'voti')
        return 0
    except Exception as e:
        print('[voti] fallito:', e)
        return guasto(e)


NEWS_GIORNI = 3     # le news delle ultime 72 ore circa (la data è quella del link)
NEWS_MAX = 3        # per giocatore e per squadra, le più recenti


def news_recenti(cartella, ora=None):
    """Dall'archivio privato JARVIS-conoscenza (news/AAAA/MM/GG.jsonl) le news recenti come
    [data, tag, link], per Id del giocatore e per squadra, le più recenti prima. Niente titoli né
    sommari (copyright): Claude apre il link. Le news senza giocatori contano per le squadre."""
    oggi = (ora or datetime.now(timezone.utc)).date()
    giocatori, squadre = defaultdict(list), defaultdict(list)
    for d in range(NEWS_GIORNI + 1):
        g = oggi - timedelta(days=d)
        f = os.path.join(cartella, f'{g.year:04d}', f'{g.month:02d}', f'{g.day:02d}.jsonl')
        if not os.path.exists(f):
            continue
        with open(f, encoding='utf-8') as fh:
            for riga in fh:
                try:
                    n = json.loads(riga)
                except ValueError:
                    continue
                if not str(n.get('link', '')).startswith('https://www.fantacalcio.it/'):
                    continue
                voce = [n.get('data') or g.isoformat(), list(n.get('tag') or []), n['link']]
                for x in n.get('giocatori') or []:
                    if x.get('id') is not None:
                        giocatori[str(x['id'])].append(voce)
                if not n.get('giocatori'):
                    for s in n.get('squadre') or []:
                        squadre[s].append(voce)
    taglia = lambda dd: {k: sorted(v, key=lambda x: x[0], reverse=True)[:NEWS_MAX] for k, v in sorted(dd.items())}
    return {'aggiornato': datetime.now(timezone.utc).isoformat(timespec='seconds'),
            'giocatori': taglia(giocatori), 'squadre': taglia(squadre)}


def solo_news(cartella):
    """dati/news.json dalle news recenti; un archivio che manca è solo un avviso."""
    if not os.path.isdir(cartella):
        print(f'[news] archivio {cartella} non disponibile: niente news.')
        return 0
    try:
        nuovo = news_recenti(cartella)
        percorso = os.path.join(DATI, 'news.json')
        vecchio = precedenti(percorso, 'giocatori'), precedenti(percorso, 'squadre')
        if (nuovo['giocatori'], nuovo['squadre']) != vecchio:
            scrivi(percorso, nuovo, 0, 'news', n=len(nuovo['giocatori']))
        else:
            print('[news] nessuna news nuova.')
        return 0
    except Exception as e:
        print('[news] fallito:', e)
        return 0


def main():
    if '--attesa' in sys.argv:
        sys.exit(solo_attesa())
    if '--solo-titolari' in sys.argv:
        sys.exit(solo_titolari())
    if '--solo-voti' in sys.argv:
        sys.exit(solo_voti())
    if '--news' in sys.argv:
        sys.exit(solo_news(sys.argv[sys.argv.index('--news') + 1]))
    uscita = 0
    # prima di tutto: i giocatori arrivati dopo l'asta (mercato, esordienti) entrano nel listone,
    # altrimenti le probabili e gli infortuni non li riconoscono
    try:
        aggiorna_listone()
    except Exception as e:
        print('[listone] fallito:', e)
        uscita = max(uscita, guasto(e))
    listone = carica_listone()
    print(f'listone: {len(listone)} calciatori')

    try:
        scrivi(os.path.join(DATI, 'infortuni.json'), infortuni(listone), 5, 'infortuni')
    except Exception as e:
        print('[infortuni] fallito:', e)
        uscita = max(uscita, guasto(e))

    percorso = os.path.join(DATI, 'orari.json')
    try:
        scrivi(percorso, orari(precedenti(percorso, 'giornate')), 38, 'orari')
    except Exception as e:
        print('[orari] fallito:', e)
        uscita = max(uscita, guasto(e))

    # i voti di ogni giornata finita: «com'è andata» e l'andamento dei giocatori.
    # Il file si riscrive solo se cambia qualcosa, per non fare un commit a ogni giro.
    percorso_voti = os.path.join(DATI, 'voti.json')
    try:
        vecchie = precedenti(percorso_voti, 'giornate')
        v = voti(precedenti(percorso, 'giornate'), vecchie)
        if v['giornate'] != vecchie:
            scrivi(percorso_voti, v, 1, 'voti')
        else:
            print('[voti] niente di nuovo.')
    except Exception as e:
        print('[voti] fallito:', e)
        uscita = max(uscita, guasto(e))

    # le probabili della giornata che interessa la lega, secondo gli orari salvati
    try:
        with open(os.path.join(DATI, 'base.json'), encoding='utf-8') as f:
            lega = [g[1] for g in json.load(f)['g']]
        n = giornata_da_seguire(lega, precedenti(percorso, 'giornate'))
        if n is None:
            print('[titolari] campionato finito, niente da scaricare.')
        else:
            t = titolari(listone, n)
            if titolari_utili(t):
                registra_storico(t)
                scrivi(os.path.join(DATI, 'titolari.json'), t, 0, 'titolari',
                       n=len(t['titolari']) + len(t['panchina']) + len(t['indisponibili']))
            else:
                print('[titolari] né probabili né indisponibili per questa giornata: tengo il file precedente.')
    except Exception as e:
        print('[titolari] fallito:', e)
        uscita = max(uscita, guasto(e))

    percorso_st = os.path.join(DATI, 'statistiche.json')
    try:
        if recente(percorso_st, ORE_STATISTICHE):
            print(f'[statistiche] aggiornate da meno di {ORE_STATISTICHE} ore: salto.')
        else:
            st = statistiche()
            scrivi(percorso_st, st, 400, 'statistiche', n=len(st['giocatori']))
    except Exception as e:
        print('[statistiche] fallito:', e)
        uscita = max(uscita, guasto(e))

    # senza nessuna scadenza il file non si riscrive: l'iPhone cancellerebbe gli eventi
    try:
        with open(os.path.join(DATI, 'base.json'), encoding='utf-8') as f:
            testo, scadenze = calendario(json.load(f), precedenti(percorso, 'giornate'))
        if scadenze == 0:
            print('[calendario] nessuna scadenza con orario ufficiale: non aggiorno, tengo il file precedente.')
        else:
            with open(os.path.join(DATI, 'jarvis.ics'), 'w', encoding='utf-8', newline='') as f:
                f.write(testo)
            print(f'[calendario] scritte {scadenze} scadenze.')
    except Exception as e:
        print('[calendario] fallito:', e)
        uscita = max(uscita, guasto(e))

    try:
        try:
            abituali = moduli()
        except Exception as e:
            print('[moduli] fallito, proseguo senza:', e)
            abituali = {}
        scrivi(os.path.join(DATI, 'squadre.json'), squadre(abituali), 20, 'squadre')
    except Exception as e:
        print('[squadre] fallito:', e)
        uscita = max(uscita, guasto(e))

    sys.exit(uscita)


if __name__ == '__main__':
    main()
