"""Offline Chromium test of real HTML, shared CSS and native ESM modules.
The browser sandbox denies HTTP navigation. Import maps resolve local source
modules to data URLs; only relative import specifiers are rewritten. External
requests are rejected; localStorage is a controlled memory boundary. This is
not a hosted HTTP/CORS or real provider test.
"""
from pathlib import Path
from urllib.parse import urljoin
import base64, json, posixpath, re
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]; DOCS=ROOT/'docs'
BASE='https://example.test/PxEconomy/'
PAGES=['','research/','fundamentals/','portfolio/','quant/','risk/','economy/']
BOOT={
 '':"document.querySelector('#hero-equity').textContent.includes('100.000') && document.querySelector('#connection-label').textContent !== 'Conectando fontes'",
 'research/':"Number(document.querySelector('#sessions').textContent)>0",
 'fundamentals/':"document.querySelector('#company').options.length>=3",
 'portfolio/':"document.querySelector('#ledger-status').textContent.includes('0 operações')",
 'quant/':"document.querySelector('#asset').options.length>0",
 'risk/':"document.querySelector('#histogram svg')!==null",
 'economy/':"document.querySelectorAll('#overview tr').length===8",
}
# Explicit local fixture boundary; no actual quotes, real orders or stored secrets.
BOOTSTRAP='''<script>
const local=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>local.has(k)?local.get(k):null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)}});
window.fetch=async()=>{throw Error('Offline QA: source unavailable')};
</script>'''

def bundle(section, scripts=True):
    path=DOCS/section/'index.html'; html=path.read_text(); relative=path.parent.relative_to(DOCS).as_posix()
    html=re.sub(r'<link[^>]*rel="(?:preconnect|icon)"[^>]*>','',html)
    def css(match):
        p=path.parent/match[1]
        return '<style>'+p.read_text()+'</style>'
    html=re.sub(r'<link rel="stylesheet" href="([^"]+)"\s*>',css,html)
    if not scripts:return re.sub(r'<script\b[^>]*>[\s\S]*?</script>','',html)
    imports={}
    for file in [*DOCS.rglob('*.mjs'),*DOCS.rglob('*.js')]:
        key=file.relative_to(DOCS).as_posix();source=file.read_text()
        if not key.startswith('vendor/'):
            def fix(m):
                target=posixpath.normpath(posixpath.join(posixpath.dirname(key),m[3]));assert (DOCS/target).is_file(),target
                return m[1]+m[2]+'px:'+target+m[2]
            source=re.sub(r'((?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+))([\'"])(\.{1,2}/[^\'"\r\n]+)\2',fix,source)
        imports['px:'+key]='data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()
    def script(m):
        key=posixpath.normpath(posixpath.join(relative,m[1]));assert 'px:'+key in imports
        return '<script type="module">import "px:'+key+'";</script>'
    html=re.sub(r'<script type="module" src="([^"]+)"></script>',script,html)
    return html.replace('<head>','<head>'+BOOTSTRAP+'<script type="importmap">'+json.dumps({'imports':imports})+'</script>',1)

def nav_check(page,section):
    nav=page.get_by_role('navigation',name='Módulos do PxEconomy');assert nav.count()==1,'shared workspace navigation absent'
    links=nav.get_by_role('link');assert links.count()==7
    active=nav.locator('a[aria-current="page"]');assert active.count()==1
    assert urljoin(BASE+section,active.get_attribute('href'))==BASE+section
    assert [urljoin(BASE+section,link.get_attribute('href')) for link in links.all()]==[BASE+p for p in PAGES]
    assert nav.evaluate('(e)=>e.getBoundingClientRect().right<=innerWidth+1 && e.scrollWidth<=e.clientWidth+1')
    for link in links.all():assert link.evaluate('(e)=>e.getBoundingClientRect().height>=40')

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in [1440,820,390,320]:
        for section in PAGES:
            context=browser.new_context(viewport={'width':width,'height':950},service_workers='block');context.route('**/*',lambda r:r.abort())
            page=context.new_page();page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_content(bundle(section),wait_until='load');nav_check(page,section)
            page.wait_for_function(BOOT[section]);assert page.locator('#px-content').count()==1
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(section,width,page.evaluate('document.documentElement.scrollWidth'))
            page.locator('.px-skip').focus();page.keyboard.press('Enter');assert page.evaluate('document.activeElement.id')=='px-content'
            if section in ('research/','fundamentals/'):
                page.locator('#theme').click();assert page.locator('body').evaluate('e=>e.classList.contains("dark")');nav_check(page,section)
                page.locator('#theme').click();assert not page.locator('body').evaluate('e=>e.classList.contains("dark")')
            if width in (1440,320) and section in ('','research/','economy/'):
                page.evaluate('document.activeElement.blur();scrollTo(0,0)');page.screenshot(path=str(ROOT/f'platform-{section.strip("/") or "market"}-{width}.png'),full_page=False,animations='disabled')
            assert not errors,(section,width,errors)
            context.close();print(f'PASS {width}px {section or "market"}',flush=True)
    context=browser.new_context(java_script_enabled=False,viewport={'width':320,'height':800});page=context.new_page()
    page.set_content(bundle('research/',False));assert page.get_by_role('navigation',name='Módulos do PxEconomy').get_by_role('link').count()==7
    assert page.get_by_role('link',name='Economia',exact=True).get_attribute('href')=='../economy/'
    print('PASS JavaScript disabled: all static links present',flush=True);context.close();browser.close()
