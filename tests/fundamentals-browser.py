from pathlib import Path
import json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
base=root/'docs/fundamentals'
html=(base/'index.html').read_text().replace('<link rel="stylesheet" href="styles.css">','<style>'+ (base/'styles.css').read_text()+'</style>')
engine=(base/'engine.mjs').read_text().replace('export ','')
data=(base/'companies.mjs').read_text().split('\n',1)[1].replace('export ','')
app='\n'.join((base/'app.mjs').read_text().splitlines()[2:])
html=html.replace('<script type="module" src="app.mjs"></script>','<script type="module">'+engine+'\n'+data+'\n'+app+'</script>')
(root/'preview.html').write_text(html)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width,height in [(1440,1100),(820,1180),(390,844),(320,680)]:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<600)
        errors=[]; requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:requests.append(r.url))
        page.route('**/*',lambda route:route.abort())
        page.set_content(html,wait_until='load')
        page.wait_for_function("document.querySelector('#identity').textContent==='Apple Inc.'")
        assert '478.834' in page.locator('#metrics').inner_text()
        assert 'SEC EDGAR' in page.locator('#source').inner_text()
        assert page.locator('#filing').get_attribute('href').endswith('aapl-20260926.htm')
        page.screenshot(path=str(root/f'desktop-{width}.png'),full_page=True)
        page.locator('#period').select_option('2024-09-28');assert '—' in page.locator('#ratios').inner_text()
        page.locator('#company').select_option('1');assert '331.839' in page.locator('#metrics').inner_text()
        page.locator('#cap').fill('1337490');assert '10,00x' in page.locator('#multiples').inner_text()
        page.locator('[data-tab="cash"]').click();assert '115.948' in page.locator('#rows').inner_text()
        page.locator('#chart-field').select_option('fcf');assert '66.987' in page.locator('#history').inner_text()
        page.locator('#company').select_option('2');assert page.locator('#cap').input_value()=='';assert '19.720' in page.locator('#metrics').inner_text();assert 'IFRS' in page.locator('#meta').inner_text()
        page.locator('[data-tab="balance"]').click();assert '75.565' in page.locator('#rows').inner_text()
        page.locator('#theme').click();assert page.locator('body').evaluate("e=>e.classList.contains('dark')")
        page.locator('.import summary').click()
        def load(data):
            page.locator('#file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(data).encode()});page.locator('#consent').check();page.locator('#import-button').click();page.wait_for_function("!document.querySelector('#import-button').disabled")
        d={'symbol':'B3:TEST3','name':'<img src=x onerror=alert(1)>','currency':'BRL','standard':'IFRS','source':'Synthetic QA only','rows':[{'end':'2024-12-31','revenue':100,'net':-10,'cfo':-10,'capex':5},{'end':'2025-12-31','revenue':110,'net':5,'cfo':12,'capex':3}]}
        load(d);page.wait_for_function("document.querySelector('#identity').textContent.startsWith('<img')")
        assert page.locator('#identity img').count()==0;assert page.locator('#filing').is_hidden();assert 'BRL 110 mi' in page.locator('#metrics').inner_text();assert page.locator('.fill.neg').count()==1
        load(d);assert 'recusada' in page.locator('#import-status').inner_text();assert page.locator('#company option').count()==4
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),f'overflow {width}'
        assert not errors and not requests,(errors,requests)
        page.close();print(f'PASS {width}x{height}: selection, period, statements, scenario, chart, theme, import, escaping, duplicate and overflow')
    browser.close()
