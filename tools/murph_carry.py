#!/usr/bin/env python3
"""Murph carry-over for the Hey Murph "Murph page" (v100d).

What it does
  Reads a COPY of heymurph-data.json (never writes it), looks at the earlier days of the book and finds
  written-but-not-ticked lines on DAY pages dated before today (Today's tasks, Top 3, Calls and emails,
  Notes for tomorrow, Pending). v100e: task-page lines (DC, PDC, Overdue, Necessary, QW, Thankless) and anything
  dated today or later are never carried; the app also hides such entries already in older notes files
  plus Kannan -> Murph notes Murph has not acknowledged.  New items are appended for today's date by writing a
  NEW immutable file  murph-notes/<timestamp>-carry.json  next to heymurph-data.json.  Nothing existing is
  ever edited, overwritten or deleted.  The app reads every file in /murph-notes and merges them.

v100f additions: --visits-file adds "Visits (from intranet)" lines to ANY day page; --done-file ticks specific
  day-page lines in the app (and they are never carried).  Both are written into the same new immutable file.

Modes
  default   dry run: prints exactly what would be added, writes nothing.
  --apply   writes the new file into --out-dir (local) and prints its name; upload it as a NEW file.
  --dropbox direct Dropbox API mode (needs HM_DROPBOX_TOKEN); reads data + notes, uploads the new file with
            mode "add" (never overwrite).  Without a token, use the Dropbox connector (see MURPH-NOTES.md).
Stdlib only.  Python 3.9+.
"""
import argparse, datetime, hashlib, json, os, struct, sys, urllib.request, urllib.error
from zoneinfo import ZoneInfo

IST = ZoneInfo('Asia/Calcutta')
DAY_SECS = [('tdy', "Today's tasks"), ('pri', 'Top 3 priorities'), ('calls', 'Calls and emails'), ('pend', 'Pending')]
TK_PAGES = [('tk-dc', 'Damage Control'), ('tk-pdc', 'Preventive Damage Control'), ('tk-od', 'Overdue'),
            ('tk-nt', 'Necessary'), ('tk-qw', 'Quick Wins'), ('tk-th', 'Thankless')]
DONE_SECS = {'tdy': "Today's tasks", 'pri': 'Top 3 priorities', 'calls': 'Calls and emails', 'pend': 'Pending', 'ev': 'Events'}
DATE_OK = lambda s: len(s) == 10 and s[4] == '-' and s[7] == '-' and s[:4].isdigit()


def norm(t):
    return ' '.join(str(t or '').split()).lower()


def tkey(t):
    return 'c' + hashlib.sha1(norm(t).encode('utf-8')).hexdigest()[:10]


def text_hash(s):  # identical to SyncCore.textHash in the app (FNV-1a over UTF-16 code units of the trimmed text)
    s = str(s or '').replace('\r\n', '\n').replace('\r', '\n').strip()
    b = s.encode('utf-16-le')
    h = 0x811c9dc5
    for (u,) in struct.iter_unpack('<H', b):
        h ^= u
        h = (h * 0x01000193) & 0xffffffff
    return '%08x' % h


def ist_date(ms):
    return datetime.datetime.fromtimestamp(ms / 1000, IST).date().isoformat()


def lst(v):
    return [x for x in v if isinstance(x, dict)] if isinstance(v, list) else []


def load_notes_dir(path):
    st = {'days': {}, 'acks': {}, 'files': [], 'done': []}
    if not path or not os.path.isdir(path):
        return st
    for fn in sorted(os.listdir(path)):
        if not fn.endswith('.json'):
            continue
        try:
            doc = json.load(open(os.path.join(path, fn), encoding='utf-8'))
        except Exception as e:
            print('WARN skipped unreadable notes file', fn, e, file=sys.stderr)
            continue
        merge_notes(st, doc)
        st['files'].append(fn)
    return st


def merge_notes(st, doc):
    for k, v in (doc.get('days') or {}).items():
        t = st['days'].setdefault(k, {'notes': [], 'carried': [], 'visits': []})
        t.setdefault('visits', [])
        for n in v.get('visits') or []:
            if n.get('id') and not any(x['id'] == n['id'] for x in t['visits']):
                t['visits'].append(n)
        for n in v.get('notes') or []:
            if n.get('id') and not any(x['id'] == n['id'] for x in t['notes']):
                t['notes'].append(n)
        for n in v.get('carried') or []:
            if n.get('id') and not any(x['id'] == n['id'] for x in t['carried']):
                t['carried'].append(n)
    for m in doc.get('done') or []:
        if m.get('date') and m.get('sec') in DONE_SECS and not any(
                x['date'] == m['date'] and x['sec'] == m['sec'] and norm(x['t']) == norm(m['t']) for x in st.setdefault('done', [])):
            st['done'].append(m)
    for k, a in (doc.get('acks') or {}).items():
        if a and (k not in st['acks'] or a.get('ts', 0) > st['acks'][k].get('ts', 0)):
            st['acks'][k] = a


def plan(data, notes, today, days=30):
    d = ((data.get('meta') or {}).get('book') or {}).get('d') or {}
    t0 = (datetime.date.fromisoformat(today) - datetime.timedelta(days=days)).isoformat()
    # 1. what Kannan already ticked / cleared on the Murph page (latest state per item id wins)
    state = {}
    for k, v in d.items():
        if DATE_OK(k) and isinstance(v, dict):
            for cid, s in (v.get('mx') or {}).items():
                if isinstance(s, dict) and s.get('ts', 0) >= state.get(cid, (0, 0))[0]:
                    state[cid] = (s.get('ts', 0), bool(s.get('done') or s.get('clr')))
    closed = {cid for cid, (_, c) in state.items() if c}
    # 2. collect lines
    openi, donetx, today_open = [], {}, set()   # donetx: text-key -> latest date it was ticked
    def see(text, done, sec, src):
        if not str(text or '').strip():
            return
        k = tkey(text)
        if done:
            if src > donetx.get(k, ''):
                donetx[k] = src
        elif src == today:
            today_open.add(k)
        elif src < today:
            openi.append({'id': k, 'src': src, 'sec': sec, 't': ' '.join(str(text).split()), 'kind': 'open'})
    for D in sorted(x for x in d if DATE_OK(x) and x <= today):
        v = d[D]
        if not isinstance(v, dict):
            continue
        in_win = D >= t0
        for f, name in DAY_SECS:
            for e in lst(v.get(f)):
                if in_win or D == today:
                    see(e.get('t'), e.get('done'), name, D)
        tm = [x.strip() for x in str(v.get('tmr') or '').splitlines() if x.strip()]
        nxt = (datetime.date.fromisoformat(D) + datetime.timedelta(days=1)).isoformat()
        yt = (d.get(nxt) or {}).get('yt') if isinstance(d.get(nxt), dict) else None
        yt = yt if isinstance(yt, list) else []
        for i, line in enumerate(tm):
            y = yt[i] if i < len(yt) else False
            done = bool(y.get('done') if isinstance(y, dict) else y)
            if in_win and D < today:
                see(line, done, 'Notes for tomorrow', D)
    for key, name in TK_PAGES:
        v = d.get(key)
        if isinstance(v, dict):
            src = min(ist_date(v.get('updatedAt', 0)), today) if v.get('updatedAt') else today
            for e in lst(v.get('b')):
                if str(e.get('t') or '').strip():
                    k = tkey(e['t'])
                    if e.get('done'):
                        donetx[k] = max(donetx.get(k, ''), src)
                    # v100e: unticked task-page lines are NOT carried (standing lists on their own pages);
                    # a ticked one still counts as "done elsewhere" for the same text on a day page.
    # 3. Kannan -> Murph notes not acknowledged
    km = []
    for D in sorted(x for x in d if DATE_OK(x) and x <= today):
        v = d[D]
        txt = (v.get('km') or '') if isinstance(v, dict) else ''
        if txt.strip():
            h = text_hash(txt)
            a = notes['acks'].get(D)
            if not a or a.get('h') != h:
                km.append({'date': D, 'hash': h, 'text': txt.strip()})
    # done marks written by Murph (v100f): the line is treated as done and never carried
    marks = {(m['date'], tkey(m['t'])) for m in notes.get('done', [])}
    for m in notes.get('done', []):
        k = tkey(m['t'])
        if m['date'] > donetx.get(k, ''):
            donetx[k] = m['date']
    # 4. decide
    existing = {c['id'] for c in notes['days'].get(today, {}).get('carried', [])}
    add, skipped, seen = [], [], {}
    for it in sorted(openi, key=lambda x: (x['src'], x['sec'])):
        k = it['id']
        why = None
        if (it['src'], k) in marks: why = 'marked done by Murph (notes file)'
        elif k in closed: why = 'ticked/cleared on the Murph page'
        elif k in existing: why = 'already carried into today'
        elif k in today_open: why = "already open on today's own page"
        elif k in donetx and donetx[k] >= ('' if it.get('tk') else it['src']): why = 'same text is ticked done elsewhere (' + donetx[k] + ')'
        elif k in seen:
            seen[k]['also'].append(f"{it['sec']} {it['src']}"); continue
        if why:
            skipped.append((it, why)); continue
        c = {'id': k, 'src': it['src'], 'sec': it['sec'], 't': it['t'], 'kind': 'open'}
        seen[k] = {'item': c, 'also': []}
        add.append(c)
    for e in add:
        if seen[e['id']]['also']:
            e['sec'] += ' (also ' + ', '.join(seen[e['id']]['also']) + ')'
    for n in km:
        if n['date'] < today:
            cid = 'k' + n['date'].replace('-', '') + n['hash']
            if cid in closed or cid in existing:
                continue
            add.append({'id': cid, 'src': n['date'], 'sec': 'Kannan → Murph', 'kind': 'km',
                        't': 'Your note to Murph is still waiting: ' + (n['text'] if len(n['text']) < 280 else n['text'][:277] + '…')})
    return add, skipped, km


def build_file(today, add, notes_txt, acks, now, visits=None, done=None):
    """visits: {date: [text,...]} ; done: [{date,sec,t}] (both already filtered against existing files)"""
    doc = {'v': 1, 'run': now.isoformat(timespec='seconds'), 'by': 'murph', 'days': {}, 'acks': {}}
    if add or notes_txt:
        day = doc['days'].setdefault(today, {'notes': [], 'carried': []})
        day['carried'] = add
        for t in notes_txt:
            day['notes'].append({'id': 'n' + hashlib.sha1((t + now.isoformat()).encode()).hexdigest()[:8],
                                 'ts': int(now.timestamp() * 1000), 't': t})
    for D, lines in sorted((visits or {}).items()):
        day = doc['days'].setdefault(D, {})
        day['visits'] = [{'id': 'v' + hashlib.sha1((D + '|' + t).encode('utf-8')).hexdigest()[:10], 't': t} for t in lines]
    if done:
        doc['done'] = [dict(m, ts=int(now.timestamp() * 1000)) for m in done]
    for D, h in acks.items():
        doc['acks'][D] = {'h': h, 'ts': int(now.timestamp() * 1000)}
    return doc


def new_visits(notes, visits):
    out = {}
    for D, lines in (visits or {}).items():
        have = {x['id'] for x in notes['days'].get(D, {}).get('visits', [])}
        fresh = [t for t in ([lines] if isinstance(lines, str) else lines)
                 if 'v' + hashlib.sha1((D + '|' + t).encode('utf-8')).hexdigest()[:10] not in have]
        if fresh:
            out[D] = fresh
    return out


def new_done(notes, done):
    have = notes.get('done', [])
    return [m for m in done if m['sec'] in DONE_SECS and DATE_OK(m['date']) and not any(
        x['date'] == m['date'] and x['sec'] == m['sec'] and norm(x['t']) == norm(m['t']) for x in have)]


# ---------- optional direct Dropbox API mode ----------
class Dbx:
    def __init__(self, tok, root):
        self.tok, self.root = tok, root.rstrip('/')
        self.api = os.environ.get('HM_DROPBOX_API', 'https://api.dropboxapi.com')
        self.content = os.environ.get('HM_DROPBOX_CONTENT', 'https://content.dropboxapi.com')

    def _req(self, url, body=None, hdr=None, data=None):
        h = {'Authorization': 'Bearer ' + self.tok}
        h.update(hdr or {})
        if body is not None:
            h['Content-Type'] = 'application/json'; data = json.dumps(body).encode()
        return urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h, method='POST'), timeout=60)

    def read(self, path):
        try:
            r = self._req(self.content + '/2/files/download', hdr={'Dropbox-API-Arg': json.dumps({'path': self.root + path})})
            return r.read().decode('utf-8')
        except urllib.error.HTTPError as e:
            if e.code == 409: return None
            raise

    def listdir(self, path):
        try:
            r = json.load(self._req(self.api + '/2/files/list_folder', {'path': self.root + path}))
        except urllib.error.HTTPError as e:
            if e.code == 409: return []
            raise
        out = r['entries']
        while r.get('has_more'):
            r = json.load(self._req(self.api + '/2/files/list_folder/continue', {'cursor': r['cursor']})); out += r['entries']
        return [x['name'] for x in out if x.get('.tag') == 'file']

    def add(self, path, text):  # mode add + no autorename: fails rather than overwrites
        r = self._req(self.content + '/2/files/upload', hdr={'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': json.dumps(
            {'path': self.root + path, 'mode': 'add', 'autorename': False, 'mute': True})}, data=text.encode('utf-8'))
        return json.load(r)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--data', help='local COPY of heymurph-data.json (read only)')
    ap.add_argument('--notes-dir', help='local copies of the existing murph-notes/*.json files')
    ap.add_argument('--out-dir', default='murph-notes-out', help='where --apply writes the new file')
    ap.add_argument('--today', help='YYYY-MM-DD (default: today in Asia/Calcutta)')
    ap.add_argument('--days', type=int, default=30, help='look back this many days for day lines (task pages are always read)')
    ap.add_argument('--note', action='append', default=[], help='also add a free Murph note to today (repeatable)')
    ap.add_argument('--ack', action='append', default=[], help='acknowledge Kannan→Murph note of this date (YYYY-MM-DD, repeatable)')
    ap.add_argument('--visits-file', help='JSON {"YYYY-MM-DD": "text" or ["text",...]}: add Visits (from intranet) lines to those day pages')
    ap.add_argument('--done-file', help='JSON [{"date":"YYYY-MM-DD","sec":"tdy|pri|calls|pend|ev","t":"line text"}]: tick those day-page lines in the app')
    ap.add_argument('--apply', action='store_true', help='write the new notes file (otherwise dry run)')
    ap.add_argument('--dropbox', action='store_true', help='read/write through the Dropbox API (HM_DROPBOX_TOKEN; --root for full-access tokens)')
    ap.add_argument('--root', default=os.environ.get('HM_DROPBOX_ROOT', ''), help='e.g. /Apps/HeyMurphSync when the token is full-Dropbox')
    a = ap.parse_args()
    now = datetime.datetime.now(IST)
    today = a.today or now.date().isoformat()
    dbx = None
    if a.dropbox:
        tok = os.environ.get('HM_DROPBOX_TOKEN')
        if not tok: sys.exit('HM_DROPBOX_TOKEN not set')
        dbx = Dbx(tok, a.root)
        raw = dbx.read('/heymurph-data.json')
        if raw is None: sys.exit('heymurph-data.json not found')
        data = json.loads(raw)
        notes = {'days': {}, 'acks': {}, 'files': []}
        for fn in sorted(dbx.listdir('/murph-notes')):
            if fn.endswith('.json'):
                try: merge_notes(notes, json.loads(dbx.read('/murph-notes/' + fn))); notes['files'].append(fn)
                except Exception as e: print('WARN', fn, e, file=sys.stderr)
    else:
        if not a.data: sys.exit('--data FILE required (or use --dropbox)')
        data = json.load(open(a.data, encoding='utf-8'))
        notes = load_notes_dir(a.notes_dir)
    add, skipped, km = plan(data, notes, today, a.days)
    d = ((data.get('meta') or {}).get('book') or {}).get('d') or {}
    acks = {}
    for D in a.ack:
        txt = (d.get(D) or {}).get('km') or ''
        if not txt.strip(): sys.exit(f'no Kannan→Murph note on {D} to acknowledge')
        acks[D] = text_hash(txt)
    print(f'Murph carry-over  today={today}  lookback={a.days}d  existing notes files={len(notes["files"])}')
    print(f'WOULD ADD {len(add)} carried item(s) to {today}:' if not a.apply else f'ADDING {len(add)} carried item(s) to {today}:')
    for c in add: print(f"  + [{c['sec']} · {c['src']}] {c['t']}")
    if skipped:
        print(f'Skipped {len(skipped)}:')
        for it, why in skipped: print(f"  - [{it['sec']} · {it['src']}] {it['t']}  — {why}")
    if km:
        print(f'Kannan → Murph notes not yet acknowledged ({len(km)}):')
        for n in km: print(f"  * {n['date']}: {n['text'][:300]}")
    for D in acks: print(f'  ack {D} (hash {acks[D]})')
    for t in a.note: print('  note:', t)
    visits = new_visits(notes, json.load(open(a.visits_file, encoding='utf-8'))) if a.visits_file else {}
    done = new_done(notes, json.load(open(a.done_file, encoding='utf-8'))) if a.done_file else []
    for D, ls in sorted(visits.items()):
        for t in ls: print(f'  visit {D}: {t}')
    for m in done: print(f"  done  {m['date']} [{m['sec']}] {m['t']}")
    doc = build_file(today, add, a.note, acks, now, visits, done)
    if not (add or a.note or acks or visits or done):
        print('Nothing to write.'); return
    name = now.strftime('%Y%m%d-%H%M%S') + '-carry.json'
    text = json.dumps(doc, ensure_ascii=False, indent=1) + '\n'
    if not a.apply and not a.dropbox:
        print(f'(dry run — nothing written; --apply would create {name})'); return
    if a.dropbox:
        r = dbx.add('/murph-notes/' + name, text); print('Uploaded as a new file:', r.get('path_display') or r.get('name'))
    else:
        os.makedirs(a.out_dir, exist_ok=True)
        p = os.path.join(a.out_dir, name)
        if os.path.exists(p): sys.exit('refusing to overwrite ' + p)
        open(p, 'w', encoding='utf-8').write(text); print('Wrote', p, '— upload it to /Apps/HeyMurphSync/murph-notes/ as a NEW file')


if __name__ == '__main__':
    main()
