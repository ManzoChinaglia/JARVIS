"""Prova di scripts/importa_formazioni.py: una pagina ricostruita dalla rosa vera
(dati/base.json) deve ridare gli stessi Id; pagine non plausibili devono
fermarsi senza scrivere niente.

Uso: python prove/formazioni.py
"""
import importlib.util, json, os, sys

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('importa_formazioni', os.path.join(REPO, 'scripts', 'importa_formazioni.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
with open(os.path.join(REPO, 'dati', 'base.json'), encoding='utf-8') as f:
    base = json.load(f)

esiti = falliti = 0
def verifica(nome, cond, dettaglio=''):
    global esiti, falliti
    esiti += 1
    falliti += not cond
    print(('  ok   ' if cond else '  NO   ') + nome + (f'  ->  {dettaglio}' if dettaglio != '' else ''))

def fallisce(f, cosa=None):
    try:
        f()
        return False, 'nessun errore'
    except ValueError as e:
        return (cosa is None or cosa in str(e)), str(e).splitlines()[0]

rosa_me = [p for p in base['p'] if p[4] == base['me']]
altra_squadra = next(s for s in {p[4] for p in base['p']} if s != base['me'])
rosa_altra = [p for p in base['p'] if p[4] == altra_squadra]

def scegli(rosa, d, c, a):
    """11 titolari (1 P + d D + c C + a A, nell'ordine della rosa) e il resto in panchina."""
    per_ruolo = {r: [p for p in rosa if p[3] == r] for r in 'PDCA'}
    titolari = per_ruolo['P'][:1] + per_ruolo['D'][:d] + per_ruolo['C'][:c] + per_ruolo['A'][:a]
    panchina = [p for p in rosa if p not in titolari]
    return titolari, panchina

def pagina(nome_a, modulo_a, titolari_a, panchina_a, nome_b, modulo_b, titolari_b, panchina_b, non_schierata=False):
    """Il testo di una pagina round/<giornata>, come lo restituisce get_page_text
    (solo l'articolo della partita): intestazione, titolari, «Panchina», panchina."""
    righe = [nome_a, 'Proprietario A', 'Non schierata' if non_schierata else modulo_a]
    if not non_schierata:
        righe += ['1', '70', '-', '1', '65']
    righe += [nome_b, 'Proprietario B', 'Non schierata' if non_schierata else modulo_b]
    if non_schierata:
        righe.append('Formazione non inserita')
    else:
        for p in titolari_a + titolari_b:
            righe += [p[1], '6', '6']
        righe.append('Panchina')
        for p in panchina_a + panchina_b:
            righe.append(p[1])            # nessun voto: come chi non è entrato
    righe += ['Totale parziali', '65', 'solo voti', '65', 'con bonus/malus', '65']
    return '\n'.join(righe)

print('\n1. Pagina vera (dalla rosa reale), modulo 4-3-3')
tit, panc = scegli(rosa_me, 4, 3, 3)
tit_altra, panc_altra = scegli(rosa_altra, 4, 4, 2)
testo = pagina(base['me'], '4-3-3', tit, panc, altra_squadra, '4-4-2', tit_altra, panc_altra)
riga = mod.importa(testo, base)
verifica('modulo letto', riga['modulo'] == '4-3-3')
verifica('titolari giusti, nello stesso ordine della pagina', riga['titolari'] == [p[0] for p in tit], riga['titolari'])
verifica('panchina giusta', sorted(riga['panchina']) == sorted(p[0] for p in panc))

print('\n2. La tua squadra può comparire per prima o per seconda nella pagina')
testo2 = pagina(altra_squadra, '4-4-2', tit_altra, panc_altra, base['me'], '4-3-3', tit, panc)
riga2 = mod.importa(testo2, base)
verifica('stesso risultato, a prescindere dalla posizione', riga2 == riga)
corta = pagina(altra_squadra, '4-4-2', tit_altra, panc_altra[:9], base['me'], '4-3-3', tit, panc)
verifica('avversario con panchina corta, lui per primo', mod.importa(corta, base)['panchina'] == riga['panchina'])
corta2 = pagina(base['me'], '4-3-3', tit, panc, altra_squadra, '4-4-2', tit_altra, panc_altra[:9])
verifica('avversario con panchina corta, tu per primo', mod.importa(corta2, base)['panchina'] == riga['panchina'])

print('\n3. Formazione non ancora inserita')
testo3 = pagina(base['me'], '', [], [], altra_squadra, '', [], [], non_schierata=True)
ok, msg = fallisce(lambda: mod.importa(testo3, base), 'non ancora inserita')
verifica('si ferma con un messaggio chiaro, non inventa niente', ok, msg)

print('\n4. Pagine non plausibili')
rotta = testo.replace(tit[0][1], 'Un Nome Mai Visto')
ok, msg = fallisce(lambda: mod.importa(rotta, base), 'non è nella rosa')
verifica('un nome non nella rosa: si ferma', ok, msg)

sballato = testo.replace('4-3-3', '4-5-1', 1)     # titolari letti restano 4 D, 3 C, 3 A
ok, msg = fallisce(lambda: mod.importa(sballato, base), 'non corrispondono al modulo')
verifica('titolari e modulo dichiarato non tornano: si ferma', ok, msg)

senza_panchina = '\n'.join(r for r in testo.splitlines() if r != 'Panchina')
ok, _ = fallisce(lambda: mod.importa(senza_panchina, base))
verifica('senza la sezione «Panchina»: si ferma', ok)

altrove = pagina('Una Squadra Mai Vista', '4-3-3', tit, panc, altra_squadra, '4-4-2', tit_altra, panc_altra)
ok, msg = fallisce(lambda: mod.importa(altrove, base), 'non compare')
verifica('la tua squadra non è in questa pagina (giornata sbagliata): si ferma', ok, msg)

base_rotta = {**base, 'p': [p for p in base['p'] if not (p[4] == base['me'] and p[3] == 'A')]}
ok, msg = fallisce(lambda: mod.importa(testo, base_rotta), 'invece di')
verifica('la tua rosa in base.json non è di 25: si ferma prima ancora di leggere la pagina', ok, msg)

print('\n5. Fantavoto negativo (portiere che prende tanti gol)')
negativa = testo
for p, valore in ((tit[0], '-1'), (tit[1], '-0.5')):
    negativa = negativa.replace(f'{p[1]}\n6\n6\n', f'{p[1]}\n6\n{valore}\n', 1)
ok, msg = fallisce(lambda: mod.importa(negativa, base))
verifica('«-1» e «-0.5» sono voti, non nomi: la formazione si importa', not ok and mod.importa(negativa, base) == riga, msg)

print('\n6. schiera.py --cosa-serve e --tutto (giornata intera, tutte le leghe)')
import io, tempfile
from contextlib import redirect_stdout
spec_s = importlib.util.spec_from_file_location('schiera', os.path.join(REPO, 'scripts', 'schiera.py'))
schiera = importlib.util.module_from_spec(spec_s)
spec_s.loader.exec_module(schiera)
veri = schiera.esegui, schiera.DATI, schiera.lega_cfg.DATI

def scrivi(percorso, dato):
    with open(percorso, 'w', encoding='utf-8') as f:
        f.write(dato if isinstance(dato, str) else json.dumps(dato))

def leggi(percorso):
    with open(percorso, encoding='utf-8') as f:
        return json.load(f)

def mondo():
    # dati finti: BF dalla 5ª di Serie A, QI dalla 6ª; Serie A 5-7 finite, la 8 no.
    # Quindi BF ha finito le giornate di lega 1, 2, 3 e QI la 1 e la 2.
    d = tempfile.mkdtemp(dir=radice.name)
    dati, pagine = os.path.join(d, 'dati'), os.path.join(d, 'pagine')
    os.makedirs(os.path.join(dati, 'qi'))
    os.makedirs(pagine)
    scrivi(os.path.join(dati, 'leghe.json'), {'predefinita': 'bf', 'leghe': [
        {'id': 'bf', 'cartella': '', 'leghe_slug': 'lega-a', 'leghe_id': 111, 'prima_giornata_serie_a': 5},
        {'id': 'qi', 'cartella': 'qi/', 'leghe_slug': 'lega-b', 'leghe_id': 222, 'prima_giornata_serie_a': 6}]})
    scrivi(os.path.join(dati, 'orari.json'), {'giornate': {
        str(n): {'ufficiale': True, 'fine': ('2000' if n <= 7 else '2999') + '-01-01T00:00:00+00:00'}
        for n in range(1, 39)}})
    for sotto in ('', 'qi'):
        scrivi(os.path.join(dati, sotto, 'base.json'), {'g': [[n, 0, 0, []] for n in range(1, 11)]})
        scrivi(os.path.join(dati, sotto, 'lega.json'), {'risultati': {'1': ['vecchio']}})
        scrivi(os.path.join(dati, sotto, 'formazioni.json'), {'giornate': {'1': {}}})
    schiera.DATI, schiera.lega_cfg.DATI = dati, dati
    return dati, pagine

def pagine_di(cartella, *nomi):
    for n in nomi:
        scrivi(os.path.join(cartella, n + '.txt'), 'testo')

TUTTE = ['bf-classifica', 'bf-calendario', 'bf-g2', 'bf-g3', 'qi-classifica', 'qi-calendario', 'qi-g2']

def lancia(*argomenti, guasti=(), calendario_rotto=(), ctrl_c=None):
    # esegui finto (anche per il lucchetto): nessun processo vero; gli import scrivono nei dati finti
    chiamate = []
    def finto(comando):
        if comando[0] == 'node':
            chiamate.append(comando[-1])
            return 1 if comando[-1] in guasti else 0
        script = os.path.basename(comando[1])
        if script.startswith('importa_'):
            if not os.path.isabs(comando[2]):       # il processo vero parte dalla radice del repo
                return 1
            lid = comando[comando.index('--lega') + 1]
            sotto = 'qi' if lid == 'qi' else ''
            cosa = f'{lid}-classifica' if script == 'importa_lega.py' else f'{lid}-g{comando[3]}'
        else:
            cosa = script
        chiamate.append(cosa)
        if cosa == ctrl_c:
            raise KeyboardInterrupt
        if cosa in guasti:
            return 1
        if script.startswith('importa_') and '--prova' not in comando:
            nome = 'lega.json' if script == 'importa_lega.py' else 'formazioni.json'
            percorso = os.path.join(schiera.DATI, sotto, nome)
            dato = leggi(percorso)
            if script == 'importa_formazioni.py':
                dato['giornate'][comando[3]] = {}
            elif lid not in calendario_rotto:
                for n in range(2, 4 if lid == 'bf' else 3):
                    dato['risultati'][str(n)] = ['nuovo']
            scrivi(percorso, dato)
        return 0
    schiera.esegui = finto
    argv, uscita, codice = sys.argv, io.StringIO(), 0
    sys.argv = ['schiera.py', *argomenti]
    try:
        with redirect_stdout(uscita):
            schiera.main()
    except SystemExit as e:
        codice = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
        uscita.write('' if isinstance(e.code, int) or e.code is None else str(e.code))
    except KeyboardInterrupt:
        codice = 'ctrl-c'
    except Exception as e:
        codice = repr(e)
    finally:
        sys.argv = argv
    return codice, uscita.getvalue(), chiamate

def riga(testo, lid):
    return next((r for r in reversed(testo.splitlines()) if r.startswith(lid + ': ')), '')

PROVE = ['lega.py', 'formazioni.py', 'privacy.py']
with tempfile.TemporaryDirectory() as nome_radice:
    radice = type('R', (), {'name': nome_radice})
    dati, pagine = mondo()
    codice, out, ch = lancia('--cosa-serve', pagine)
    attese = ['/lega-a/classifica', '/lega-a/calendario', '/lega-a/view/competition/111/round/2',
              '/lega-a/view/competition/111/round/3', '/lega-b/view/competition/222/round/2'] + [t + '.txt' for t in TUTTE]
    verifica('cosa serve: pagine e nomi dei file delle due leghe', codice == 0 and all(a in out for a in attese), (codice, out))
    verifica('cosa serve: BF fino alla 3, QI fino alla 2 (Serie A - prima + 1)',
             '111/round/4' not in out and '222/round/3' not in out and 'round/1 ' not in out)
    verifica('cosa serve: non lancia niente e non scrive niente', ch == [] and os.listdir(pagine) == [], ch)

    scrivi(os.path.join(dati, 'base.json'), {'g': [[n, 0, 0, []] for n in range(1, 3)]})
    codice, out, _ = lancia('--cosa-serve')
    verifica('lega finita (calendario di 2 giornate): niente oltre la 2', '111/round/3' not in out and '111/round/2' in out, out)
    scrivi(os.path.join(dati, 'base.json'), {'g': [[1, 0, 0, []]]})
    scrivi(os.path.join(dati, 'qi', 'base.json'), {'g': [[1, 0, 0, []]]})
    codice, out, _ = lancia('--cosa-serve')
    verifica('niente da fare: «tutto aggiornato»', codice == 0 and 'tutto aggiornato' in out and '/lega-' not in out, out)

    dati, pagine = mondo()
    pagine_di(pagine, *TUTTE)
    codice, out, ch = lancia('--tutto', pagine)
    verifica('tutto: un solo apri e chiudi, classifica prima delle formazioni in ordine, poi le tre prove',
             codice == 0 and ch == ['apri', 'bf-classifica', 'bf-g2', 'bf-g3', 'qi-classifica', 'qi-g2', 'chiudi'] + PROVE,
             (codice, ch))
    verifica('riassunto: una riga per lega con cosa è entrato',
             all(x in riga(out, 'bf') for x in ('classifica e calendario', 'g2', 'g3')) and 'g2' in riga(out, 'qi'), out)
    prima = [leggi(os.path.join(dati, n)) for n in ('lega.json', 'formazioni.json')]
    codice, out, ch = lancia('--tutto', pagine)
    verifica('seconda esecuzione: nessun errore, nessun doppione',
             codice == 0 and prima == [leggi(os.path.join(dati, n)) for n in ('lega.json', 'formazioni.json')], (codice, out))

    dati, pagine = mondo()
    pagine_di(pagine, 'bf-classifica', 'bf-calendario', 'bf-g2', 'bf-g3')
    codice, out, ch = lancia('--tutto', pagine)
    verifica('file di una lega sola: importa quella', ch[:5] == ['apri', 'bf-classifica', 'bf-g2', 'bf-g3', 'chiudi'], ch)
    verifica('... dice cosa manca dell\'altra, codice 1',
             codice == 1 and all(x in riga(out, 'qi') for x in ('manca', 'classifica', 'calendario', 'g2')), out)

    for solo, altro in (('classifica', 'calendario'), ('calendario', 'classifica')):
        dati, pagine = mondo()
        pagine_di(pagine, *[t for t in TUTTE if t != 'bf-' + altro])
        codice, out, ch = lancia('--tutto', pagine)
        verifica(f'{solo} senza {altro}: lega saltata con messaggio, formazioni importate, codice 1',
                 codice == 1 and 'bf-classifica' not in ch and 'bf-g2' in ch and 'bf-g3' in ch
                 and altro in riga(out, 'bf') and 'saltat' in riga(out, 'bf'), (codice, ch, out))

    dati, pagine = mondo()
    pagine_di(pagine, *TUTTE)
    codice, out, ch = lancia('--tutto', pagine, calendario_rotto=('bf',))
    verifica('calendario non plausibile (uscita 0, giornate assenti): non riuscita, codice 1, l\'altra passa',
             codice == 1 and 'non riuscit' in riga(out, 'bf') and 'non riuscit' not in riga(out, 'qi'), out)
    verifica('... e i risultati di prima restano', leggi(os.path.join(dati, 'lega.json'))['risultati'] == {'1': ['vecchio']})

    dati, pagine = mondo()
    pagine_di(pagine, *TUTTE)
    codice, out, ch = lancia('--tutto', pagine, guasti=('bf-g2',))
    verifica('una formazione fallisce: le altre passano, chiudi, codice 1',
             codice == 1 and ch == ['apri', 'bf-classifica', 'bf-g2', 'bf-g3', 'qi-classifica', 'qi-g2', 'chiudi'] + PROVE
             and 'non riuscit' in riga(out, 'bf') and 'g3' in riga(out, 'bf'), (codice, ch, out))

    codice, out, ch = lancia('--tutto', pagine, guasti=('apri',))
    verifica('apri fallisce: nessun import, nessun chiudi, codice 1', codice == 1 and ch == ['apri'], (codice, ch))
    codice, out, ch = lancia('--tutto', pagine, ctrl_c='bf-g2')
    verifica('Ctrl+C a metà: il lucchetto si richiude lo stesso', codice == 'ctrl-c' and ch[-1] == 'chiudi', (codice, ch))
    codice, out, ch = lancia('--tutto', pagine, guasti=('chiudi',))
    verifica('chiudi fallisce: lo dice, codice 1', codice == 1 and 'NON richiuso' in out, out)
    codice, out, ch = lancia('--tutto', pagine, guasti=('privacy.py',))
    verifica('una prova rossa: codice 1', codice == 1 and 'privacy.py' in out, out)

    dati, pagine = mondo()
    for cartella, nome in ((os.path.join(pagine, 'non-esiste'), 'inesistente'), (pagine, 'vuota')):
        codice, out, ch = lancia('--tutto', cartella)
        verifica(f'cartella {nome}: messaggio, codice 1, niente lucchetto', codice == 1 and out and ch == [], (codice, out))
    codice, out, ch = lancia('--tutto')
    verifica('--tutto senza cartella: messaggio, niente lucchetto', codice == 1 and ch == [], (codice, ch))
    pagine_di(pagine, 'bf-gX', 'boh', 'zz-g2', *[t for t in TUTTE if t != 'bf-g2'])
    scrivi(os.path.join(pagine, 'bf-g2.txt'), '\ufeff\r\n')
    codice, out, ch = lancia('--tutto', pagine)
    verifica('nomi sconosciuti e giornata non numerica: segnalati e ignorati',
             all(n + '.txt' in out for n in ('bf-gX', 'boh', 'zz-g2')) and len([c for c in ch if '-g' in c]) == 2, (ch, out))
    verifica('file vuoto: come mancante', codice == 1 and 'bf-g2' not in ch and 'manca g2' in riga(out, 'bf'), (codice, out))

    dati, pagine = mondo()
    pagine_di(pagine, *TUTTE)
    prima = leggi(os.path.join(dati, 'lega.json'))
    codice, out, ch = lancia('--tutto', pagine, '--prova')
    verifica('--prova: import in prova, nessun chiudi, nessuna prova, niente scritto',
             codice == 0 and ch == ['apri', 'bf-classifica', 'bf-g2', 'bf-g3', 'qi-classifica', 'qi-g2']
             and leggi(os.path.join(dati, 'lega.json')) == prima, (codice, ch))
    dati, pagine = mondo()
    pagine_di(pagine, *TUTTE)
    qui = os.getcwd()
    os.chdir(pagine)
    try:
        codice, out, _ = lancia('--tutto', '.')
    finally:
        os.chdir(qui)
    verifica('cartella relativa: agli import arrivano percorsi assoluti', codice == 0, (codice, out))
schiera.esegui, schiera.DATI, schiera.lega_cfg.DATI = veri

print(f'\n{esiti - falliti}/{esiti} verifiche superate')
sys.exit(1 if falliti else 0)
