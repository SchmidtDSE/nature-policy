"""Build the methods corpus for the app's chat: passages of the regulations and the
Nature Positive guidance, with the document, section and paragraph (or page) of each.

Usage: python3 -I corpus/build.py DOWNLOAD_DIR OUT_DIR
Downloads the EU law texts into DOWNLOAD_DIR (once) and reads the Nature Positive
texts from sources/nature-positive/. Writes documents.parquet and passages.parquet.
"""
import os, re, sys, json, subprocess, urllib.request
from bs4 import BeautifulSoup

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
DL, OUT = sys.argv[1], sys.argv[2]
os.makedirs(DL, exist_ok=True); os.makedirs(OUT, exist_ok=True)
DOCS = json.load(open(os.path.join(HERE, 'documents.json')))
MAX = 2500  # characters in a passage before it is split at a sentence end

def fetch(doc):
    path = os.path.join(DL, doc['doc_id'] + '.html')
    if not os.path.exists(path):
        urllib.request.urlretrieve(doc['fetch_url'], path)
    return path

def clean(t):
    t = t.replace('\xa0', ' ')
    t = re.sub('\xad\\s*', '', t)  # soft hyphens
    t = t.replace('\x08', ' ')  # tab leaders in the tables of contents
    t = re.sub(r'[\x00-\x08\x0b-\x1f\x7f]', ' ', t)  # other control characters from the PDF text
    t = re.sub(r'[ \t\r\n]+', ' ', t)
    t = re.sub(r' ([,.;:)])', r'\1', t)
    t = re.sub(r'\s*\(\s*\)', '', t)  # footnote calls left empty by removing the notes
    t = re.sub(r'(\w) \(s\)', r'\1(s)', t)
    return t.strip()

HEADING = {'title-article-norm': 'article', 'oj-ti-art': 'article',
           'stitle-article-norm': 'subtitle', 'oj-sti-art': 'subtitle',
           'title-division-1': 'division', 'title-division-2': 'division',
           'title-annex-1': 'annex', 'oj-doc-ti': 'doc', 'oj-ti-grseq-1': 'group',
           'title-gr-seq-level-1': 'group', 'oj-ti-section-1': 'division', 'oj-ti-section-2': 'division'}

def lines_of(path):
    """(kind, text) in document order: headings by class, other text by leaf block."""
    soup = BeautifulSoup(open(path, encoding='utf-8').read(), 'html.parser')
    for n in soup.select('.oj-note, .footnote, .modref, .arrow, .oj-super, .superscript, script, style'):
        n.decompose()
    out = []
    for el in soup.find_all(['p', 'div', 'span']):
        cls = el.get('class') or []
        kind = next((HEADING[c] for c in cls if c in HEADING), None)
        if kind:
            out.append((kind, clean(el.get_text(' '))))
            continue
        if any(p.get('class') and set(p.get('class')) & set(HEADING) for p in el.parents):
            continue
        # a leaf text block: no block children of its own
        if el.name == 'span':
            par = el.parent
            pcls = (par.get('class') or []) if par else []
            if not ('no-parag' in cls or 'grid-list-column-1' in pcls or (par is not None and par.name == 'td')):
                continue
        if el.find(['p', 'div', 'table']) is not None:
            continue
        if el.name == 'div' and 'inline-element' not in cls and 'norm' not in cls:
            continue
        t = clean(el.get_text(' '))
        if t:
            out.append(('text', t))
    return out

START = re.compile(r'^(\d{1,3}\.|AR \d+\b|\(\d{1,3}\))(\s|$)')

def split_long(text):
    if len(text) <= MAX:
        return [text]
    parts, cur = [], ''
    for s in re.split(r'(?<=[.;:])\s+(?=[A-Z(‘])', text):
        if cur and len(cur) + len(s) > MAX:
            parts.append(cur); cur = s
        else:
            cur = (cur + ' ' + s).strip()
    parts = parts + [cur] if cur else parts
    out = []
    for p in parts:  # text with no sentence ends, such as a list of products
        while len(p) > MAX:
            cut = p.rfind(' ', 0, MAX)
            out.append(p[:cut]); p = p[cut + 1:]
        out.append(p)
    return out

def law_passages(doc):
    rows, part, heading, sub, label, buf = [], doc['title'], '', '', '', []
    in_glossary = False
    def flush():
        nonlocal buf
        text = ' '.join(buf).strip()
        if len(text) > 20:
            for piece in split_long(text):
                rows.append(dict(part=part, heading=' '.join(x for x in (heading, sub) if x), label=label, page=None, text=piece))
        buf = []
    pending_marker = ''
    for kind, t in lines_of(fetch(doc)):
        if kind != 'text':
            flush(); label = ''
            if kind == 'doc':
                part = t if len(t) < 200 else part; heading = sub = ''
            elif kind in ('article', 'annex', 'division'):
                if re.match(r'^(Article|ANNEX|Annex)\b', t) or kind == 'division':
                    heading, sub = t, ''
                    if kind == 'annex': part = t
            elif kind == 'subtitle':
                sub = t
            elif kind == 'group':
                if re.match(r'^ESRS (1|2|E\d|S\d|G1)\b', t) and len(t) < 90:
                    part, heading, sub = t, '', ''
                elif t.startswith('Disclosure Requirement'):
                    heading, sub = t, ''
                elif re.match(r'^(APPLICATION REQUIREMENTS|Appendix|Glossary)', t, re.I):
                    sub = t
                else:
                    heading, sub = t, ''
            continue
        if re.fullmatch(r'(\d{1,3}\.|\(\d{1,3}\)|\([a-z]{1,4}\)|\([ivx]+\)|AR \d+.*for para.*)', t) and len(t) < 40:
            if START.match(t):
                flush(); label = t.rstrip('.').strip()
            pending_marker = t
            buf.append(t)
            continue
        if 'Glossary' in part and len(t) < 70 and not t.endswith(('.', ';', ':')) and not pending_marker and t[:1].isupper():
            flush(); label = t  # a glossary term starts its own passage
        m = START.match(t)
        if m and not pending_marker:
            flush(); label = m.group(1).rstrip('.')
        pending_marker = ''
        buf.append(t)
    flush()
    return rows

def page_passages(doc):
    text = open(os.path.join(REPO, doc['text_file']), encoding='utf-8').read()
    rows = []
    for m in re.finditer(r'===PAGE (\d+)===\n(.*?)(?=\n===PAGE |\Z)', text, re.S):
        page, body = int(m.group(1)), m.group(2)
        # Drop the running heads and page numbers at the top and foot of a page.
        lines = body.split('\n')
        def is_head(line):
            line = line.strip()
            folio = line.isdigit() and abs(int(line) - page) <= 2
            return not line or folio or any(re.fullmatch(h, line) for h in doc.get('running_heads', []))
        while lines and is_head(lines[0]):
            lines.pop(0)
        while lines and is_head(lines[-1]):
            lines.pop()
        body = '\n'.join(lines)
        body = re.sub(r'-\n(?=[a-z])', '', body)
        body = clean(body)
        if len(body) < 40:
            continue
        for piece in split_long(body):
            rows.append(dict(part=doc['title'], heading='', label=f'p. {page}', page=page, text=piece))
    return rows

def cite(doc, r):
    if r['page'] is not None:
        return f"{doc['short']}, p. {r['page']}"
    lab = r['label']
    if doc['doc_id'] == 'eudr-recitals':
        return f"EUDR recital {lab}"
    if doc['doc_id'] == 'eudr':
        m = re.match(r'(Article \d+[a-z]?|ANNEX [IVX]+)', r['heading'])
        head = m.group(1) if m else r['heading'][:40]
        if not lab: return f"EUDR {head}"
        return f"EUDR {head}{lab if lab.startswith('(') else '(' + lab + ')'}"
    m = re.match(r'(ESRS (?:1|2|E\d|S\d|G1))', r['part'])
    std = m.group(1) if m else ''
    m2 = re.match(r'(Article \d+|ANNEX [IVX]+)', r['heading'])
    if not std and m2:
        return f"Delegated Regulation (EU) 2026/1563 {m2.group(1)}" + (f" ({lab})" if lab else '')
    if 'Glossary' in r['part']:
        return f"Revised ESRS glossary, {lab}" if lab else "Revised ESRS glossary"
    if lab.startswith('AR'):
        return f"{std} {lab}".strip()
    return f"{std} paragraph {lab}".strip() if lab else (std or doc['short'])

passages, documents = [], []
for doc in DOCS:
    rows = law_passages(doc) if doc.get('fetch_url') else page_passages(doc)
    if doc['doc_id'] == 'eudr-recitals':  # the articles come from the consolidated text
        rows = [r for r in rows if r['heading'] == '' and r['label'].startswith('(')]
    for r in rows:
        r['cite'] = cite(doc, r)
    for i, r in enumerate(rows):
        r.update(passage_id=f"{doc['doc_id']}-{i:05d}", doc_id=doc['doc_id'], ordinal=i)
        passages.append(r)
    documents.append({k: doc.get(k) for k in ('doc_id', 'title', 'short', 'kind', 'edition', 'year', 'url', 'licence', 'citation')} | {'passages': len(rows)})
    print(doc['doc_id'], len(rows), flush=True)

import pyarrow as pa, pyarrow.parquet as pq
pq.write_table(pa.Table.from_pylist(documents), os.path.join(OUT, 'documents.parquet'))
cols = ['passage_id', 'doc_id', 'ordinal', 'cite', 'part', 'heading', 'label', 'page', 'text']
pq.write_table(pa.Table.from_pylist([{c: r.get(c) for c in cols} for r in passages]), os.path.join(OUT, 'passages.parquet'))
print('passages', len(passages))
