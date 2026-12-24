#!/usr/bin/env python3
"""Three-way merge for this project's long lines: what clashes line by line is merged again word by word.
   python3 scripts/gabung_kata.py <ours, is written> <base> <theirs>      prints what still clashes and leaves it marked"""
import re, subprocess, sys, tempfile, os
ours, base, theirs = sys.argv[1:4]
def mf(a, o, b):
    n = []
    for t in (a, o, b):
        f = tempfile.NamedTemporaryFile('w', delete=False, newline=''); f.write(t); f.close(); n.append(f.name)
    r = subprocess.run(['git', 'merge-file', '-p', '--diff3', '-L', 'A', '-L', 'O', '-L', 'B', *n], capture_output=True, text=True); [os.unlink(x) for x in n]
    return r.returncode, r.stdout
rd = lambda p: open(p, newline='').read()
left = 0
def words(m):
    global left
    A, O, B = m.group(1), m.group(2), m.group(3)
    # one token per line; the real line breaks become a sign of their own
    tok = lambda s: '\n'.join(t.replace('\n', '\x01') for t in re.findall(r'\w+|\s+|[^\w\s]', s)) + '\n'
    n, out = mf(tok(A), tok(O), tok(B))
    if n:
        left += 1; print('MASIH BENTROK:', A[:100].strip()); 
        for c in re.findall(r'<<<<<<< A\n(.*?)\|\|\|\|\|\|\| O\n(.*?)=======\n(.*?)>>>>>>> B\n', out, re.S): print('  punya kita :', c[0].replace('\n', '')[:300]); print('  asal       :', c[1].replace('\n', '')[:300]); print('  punya mereka:', c[2].replace('\n', '')[:300])
        return m.group(0)
    return out[:-1].replace('\n', '').replace('\x01', '\n') if out else ''
n, out = mf(rd(ours), rd(base), rd(theirs))
out = re.sub(r'<<<<<<< A\n(.*?)\|\|\|\|\|\|\| O\n(.*?)=======\n(.*?)>>>>>>> B\n', words, out, flags=re.S)
open(ours, 'w', newline='').write(out); print(f'{ours}: {n} bentrok per baris, {left} masih tersisa'); sys.exit(left > 0)
