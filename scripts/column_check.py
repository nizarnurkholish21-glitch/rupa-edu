import re, glob
mig = ''.join(open(f).read() for f in sorted(glob.glob('supabase/migrations/*.sql')))
cols = {}
for m in re.finditer(r'create table public\.(\w+) \((.*?)\n\);', mig, re.S):
    cols[m.group(1)] = set(re.findall(r'^\s+([a-z_]+)\s', m.group(2), re.M))
for m in re.finditer(r'alter table public\.(\w+) add column (\w+)', mig):
    cols.setdefault(m.group(1), set()).add(m.group(2))
bad = []
for f in glob.glob('src/**/*.ts*', recursive=True):
    s = open(f).read()
    for m in re.finditer(r"from\('(\w+)'\)\s*\.select\('([^']+)'", s):
        t, sel = m.group(1), m.group(2)
        if t not in cols or sel.strip() == '*': continue
        for c in sel.split(','):
            c = c.strip().split(':')[0].split('(')[0]
            if c and c not in cols[t]: bad.append((f, t, c))
print(bad or 'OK')
