#!/usr/bin/env python3
"""
Un solo giro per la «formazione schierata» (PROCEDURE.md): apre il lucchetto,
importa una o più giornate, richiude e lancia le prove. Non tocca Leghe (il testo
delle pagine lo cattura Claude dal Chrome dell'utente, con la sua conferma) e non
fa commit.

Uso:
  python scripts/schiera.py --cosa-serve [<cartella>]
      per tutte le leghe, le pagine da leggere e il nome del file in cui salvarle
      (<id>-classifica.txt, <id>-calendario.txt, <id>-g<N>.txt); non scrive niente.
  python scripts/schiera.py --tutto <cartella> [--prova]
      chiude la giornata: un apri solo, per ogni lega classifica e calendario e poi le
      formazioni dai file della cartella, chiudi, prove. Un guasto in una lega non ferma
      l'altra; con --prova non scrive, non chiude e non lancia le prove.
  python scripts/schiera.py [--lega <id>] --mancanti
      elenca le giornate finite da almeno due ore, già in lega.json, di cui manca la tua
      formazione; non scrive niente. Se la lega ha giocato una giornata senza che tu
      abbia inserito la formazione, Leghe dice «Formazione non inserita»: non c'è nulla
      da recuperare.
  python scripts/schiera.py <giornata>=<file di testo> [<giornata>=<file> ...] [--prova]
      importa ogni giornata con importa_formazioni.py; con --prova non scrive.
      Se una giornata non passa i controlli, si ferma: le precedenti restano
      salvate, i dati di prima non si perdono, e il lucchetto viene comunque richiuso.
"""
import codecs, json, os, re, subprocess, sys
import lega_cfg
from datetime import datetime, timedelta, timezone

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATI = os.path.join(RADICE, 'dati')
RE_PAGINA = re.compile(r'^(.+)-(classifica|calendario|g(\d+))\.txt$')


def esegui(comando):
    return subprocess.run(comando, cwd=RADICE).returncode


def lucchetto(azione):
    return esegui(['node', 'scripts/lucchetto.js', azione])


def carica(nome, cfg=None):
    try:
        with open((lega_cfg.percorso(cfg, nome) if cfg and nome in lega_cfg.PROTETTI else os.path.join(DATI, nome)), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError):
        return {}


def finita(n, prima, orari, ora):
    """La giornata di lega n è finita da almeno due ore (orari ufficiali di Serie A)."""
    g = orari.get(str(n + prima - 1)) or {}
    return bool(g.get('ufficiale')) and datetime.fromisoformat(g['fine']) + timedelta(hours=2) <= ora


def mancanti(ora=None, cfg=None):
    ora = ora or datetime.now(timezone.utc)
    schierate = set((carica('formazioni.json', cfg).get('giornate') or {}))
    giocate = set((carica('lega.json', cfg).get('risultati') or {}))   # la lega le ha giocate
    # giornata di lega n = giornata di Serie A n + prima - 1 (BF dalla 5ª, QI dalla 6ª)
    prima = (cfg or lega_cfg.lega()).get('prima_giornata_serie_a', 1)
    orari = carica('orari.json').get('giornate') or {}
    return sorted(int(n) for n in giocate - schierate if finita(int(n), prima, orari, ora))


def da_fare(cfg):
    """(giornate di lega finite senza risultato, finite senza formazione). Solo le
    giornate del calendario della lega (base.json): a lega finita non si chiede altro."""
    ora = datetime.now(timezone.utc)
    calendario = carica('base.json', cfg).get('g')
    orari = carica('orari.json').get('giornate')
    if not calendario or not orari:
        raise ValueError('base.json o orari.json non leggibili (lucchetto aperto almeno una volta?)')
    prima = cfg.get('prima_giornata_serie_a', 1)
    finite = sorted(g[0] for g in calendario if finita(g[0], prima, orari, ora))
    risultati = carica('lega.json', cfg).get('risultati') or {}
    schierate = carica('formazioni.json', cfg).get('giornate') or {}
    return ([n for n in finite if str(n) not in risultati],
            [n for n in finite if str(n) not in schierate])


def cosa_serve(cartella):
    serve, esito = False, 0
    for cfg in lega_cfg.tutte()['leghe']:
        try:
            senza_risultato, senza_formazione = da_fare(cfg)
        except ValueError as e:
            print(f'{cfg["id"]}: {e}')
            esito = 1
            continue
        pagine = [('classifica', 'classifica'), ('calendario', 'calendario')] if senza_risultato else []
        pagine += [(f'view/competition/{cfg["leghe_id"]}/round/{n}', f'g{n}') for n in senza_formazione]
        for pagina, nome in pagine:
            serve = True
            print(f'/{cfg["leghe_slug"]}/{pagina} -> {os.path.join(cartella, cfg["id"] + "-" + nome + ".txt")}')
    if not serve and not esito:
        print('tutto aggiornato')
    sys.exit(esito)


def file_pagine(cartella):
    """{id lega: {'classifica' | 'calendario' | giornata: percorso}}, solo i file
    riconosciuti e non vuoti. Percorsi assoluti: gli import girano dalla radice."""
    trovati = {l['id']: {} for l in lega_cfg.tutte()['leghe']}
    for nome in sorted(os.listdir(cartella)):
        m = RE_PAGINA.match(nome)
        percorso = os.path.abspath(os.path.join(cartella, nome))
        if not m or m[1] not in trovati:
            print(f'file ignorato, nome sconosciuto: {nome}')
            continue
        try:
            with open(percorso, 'rb') as f:
                vuoto = not f.read().replace(codecs.BOM_UTF8, b'').strip()
        except OSError:
            vuoto = True
        if vuoto:
            print(f'file vuoto o illeggibile, come se mancasse: {nome}')
            continue
        trovati[m[1]][int(m[3]) if m[3] else m[2]] = percorso
    return trovati


def chiudi_lega(cfg, file, prova, dentro, no):
    """Importa i file di una lega; riempie dentro (entrato) e no (non riuscito, perché)."""
    senza_risultato, senza_formazione = da_fare(cfg)
    coda = ['--lega', cfg['id']] + (['--prova'] if prova else [])
    presenti = [k for k in ('classifica', 'calendario') if k in file]
    if len(presenti) == 2:
        if esegui([sys.executable, 'scripts/importa_lega.py', file['classifica'], file['calendario'], *coda]) != 0:
            no.append('classifica e calendario (import fallito, vedi sopra)')
        else:
            # importa_lega esce 0 anche col calendario non plausibile: si guardano i risultati
            risultati = carica('lega.json', cfg).get('risultati') or {}
            assenti = [] if prova else [str(n) for n in senza_risultato if str(n) not in risultati]
            dentro.append('classifica' if assenti else 'classifica e calendario')
            if assenti:
                no.append(f'risultati (giornate {", ".join(assenti)} assenti dopo l\'import: '
                          'calendario non plausibile o non ancora calcolate)')
    elif presenti:
        altro = 'calendario' if presenti == ['classifica'] else 'classifica'
        no.append(f'manca {altro}: classifica e calendario saltati')
    elif senza_risultato:
        no.append('manca classifica e calendario')
    for n in sorted(set(senza_formazione) | {k for k in file if isinstance(k, int)}):
        if n not in file:
            no.append(f'manca g{n}')
        elif esegui([sys.executable, 'scripts/importa_formazioni.py', file[n], str(n), *coda]) != 0:
            no.append(f'g{n} (import fallito, vedi sopra)')
        else:
            dentro.append(f'g{n}')


def tutto(cartella, prova):
    if not os.path.isdir(cartella):
        sys.exit(f'cartella non trovata: {cartella}')
    file = file_pagine(cartella)
    if not any(file.values()):
        sys.exit(f'nessun file da importare in {cartella} (i nomi li dice --cosa-serve)')
    if lucchetto('apri') != 0:
        sys.exit('lucchetto non aperto: mi fermo.')
    esito, righe = 0, []
    try:
        for cfg in lega_cfg.tutte()['leghe']:
            dentro, no = [], []
            try:
                chiudi_lega(cfg, file[cfg['id']], prova, dentro, no)
            except Exception as e:          # il guasto di una lega non ferma l'altra
                no.append(f'errore {type(e).__name__}, lega interrotta')
            parti = []
            if dentro:
                parti.append(('controllato in prova, niente scritto: ' if prova else 'entrato: ') + ', '.join(dentro))
            if no:
                parti.append('non riuscito: ' + ', '.join(no))
                esito = 1
            righe.append(f'{cfg["id"]}: ' + ('; '.join(parti) or 'niente da importare'))
    finally:
        if not prova and lucchetto('chiudi') != 0:
            esito = 1
            righe.append('ATTENZIONE: lucchetto NON richiuso, non fare commit.')
            print(righe[-1])
    if not prova:
        for prova_py in ('prove/lega.py', 'prove/formazioni.py', 'prove/privacy.py'):
            if esegui([sys.executable, prova_py]) != 0:
                esito = 1
                righe.append(f'prova rossa: {prova_py}')
    print('\nriassunto\n' + '\n'.join(righe))
    sys.exit(esito)


def main():
    id_lega = lega_cfg.id_da_argomenti()
    cfg = lega_cfg.lega(id_lega)
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    prova = '--prova' in sys.argv
    if '--cosa-serve' in sys.argv:
        cosa_serve(args[0] if args else '')
    if '--mancanti' not in sys.argv and not args:
        print(__doc__)
        sys.exit(1)
    if '--tutto' in sys.argv:
        tutto(args[0], prova)

    if lucchetto('apri') != 0:
        sys.exit('lucchetto non aperto: mi fermo.')
    esito = 0
    try:
        if '--mancanti' in sys.argv:
            m = mancanti(cfg=cfg)
            print('formazione mancante per le giornate: ' + (', '.join(map(str, m)) or 'nessuna'))
            return
        coppie = []
        for a in args:
            n, _, percorso = a.partition('=')
            if not n.isdigit() or not percorso:
                sys.exit(f'argomento non valido «{a}»: serve <giornata>=<file>')
            coppie.append((n, percorso))
        for n, percorso in coppie:
            comando = [sys.executable, 'scripts/importa_formazioni.py', percorso, n, '--lega', cfg['id']]
            if prova:
                comando.append('--prova')
            if esegui(comando) != 0:
                esito = 1
                break
    finally:
        if '--mancanti' not in sys.argv and not prova:
            lucchetto('chiudi')          # dopo ogni import, prima del commit
    if esito == 0 and '--mancanti' not in sys.argv and not prova:
        for prova_py in ('prove/formazioni.py', 'prove/privacy.py'):
            if esegui([sys.executable, prova_py]) != 0:
                esito = 1
    sys.exit(esito)


if __name__ == '__main__':
    main()
