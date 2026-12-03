# Audit aksesibilitas otomatis (axe-core, WCAG 2.2 A/AA) untuk halaman publik.
# Pakai: npm run build && npx next start -p 3118, lalu: python3 scripts/a11y_audit.py
# Butuh: pip install playwright, Google Chrome di /usr/bin/google-chrome (atau ubah CHROME).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
AXE = open(os.path.join(os.path.dirname(__file__), '..', 'node_modules', 'axe-core', 'axe.min.js')).read()
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
BASE = os.environ.get('BASE', 'http://localhost:3118')
PAGES = ['/art-lab/'+x for x in ['warna','perspektif','komposisi','pola','gelap-terang','racik-warna','cetak','anyaman','mozaik','proporsi','gambar-bentuk','lukis','permainan','panggung','kuis-kilat','kartu-memori','kelompokkan','urutkan','teka-teki-silang','cari-kata','tebak-motif']] + ['/', '/perpustakaan', '/art-lab', '/art-lab/warna', '/art-lab/batik', '/art-lab/poster', '/art-lab/patung', '/galeri', '/masuk', '/daftar', '/cakupan', '/nusantara', '/privasi', '/panduan', '/panduan/guru', '/panduan/siswa', '/panduan/persetujuan-wali', '/desain-muda', '/seni-berdampak', '/akun/keamanan']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844})
        bad=[]; csp=[]; pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text or m.type=='error' else None)
        for path in PAGES:
            await pg.goto(BASE+path); await pg.wait_for_timeout(600)
            await pg.add_script_tag(content=AXE)
            r = await pg.evaluate("axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}).then(r => r.violations.map(v => ({id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0,2).map(n => n.target.join(' '))})))")
            print(path, 'OK' if not r else json.dumps(r)[:600]); bad.append(path) if r else None
        print('Galat konsol/CSP:', csp[:8] or 'tidak ada')
        await b.close()
        sys.exit(1 if bad or csp else 0)
asyncio.run(main())
