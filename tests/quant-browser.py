from pathlib import Path
import re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'docs/quant'
def strip(path):
    return re.sub(r'(?m)^export ', '',path.read_text())
def bundle(test=False):
    a=strip(ROOT/'docs/research/analytics.mjs')
    d=strip(ROOT/'docs/research/data-engine.mjs')
    engine=re.sub(r'(?m)^import [^\n]+\n','',strip(SITE/'engine.mjs'))
    app=re.sub(r'(?m)^import [^\n]+\n','',(SITE/'app.mjs').read_text())
    stub="Promise.resolve({fetchPaperQuotes: async()=>{if(window.__providerFailure)throw Error('QA failure');return {items:[{symbol:'PETR4',name:'QA fixture',history:fixture('QA').rows.map(r=>[Date.parse(r.day+'T00:00:00Z'),Math.round(r.close*100)])}]};}})" if test else "Promise.reject(Error('Standalone preview: provider unavailable'))"
    app=app.replace("import('../market-data.js')",stub)
    code=a+'\nconst {parseDailyCSV,MAX_FILE_BYTES}=(()=>{'+d+'\nreturn {parseDailyCSV,MAX_FILE_BYTES};})();\n'+engine+'\n'+app
    html=(SITE/'index.html').read_text().replace('<link rel="stylesheet" href="styles.css">','<style>'+(SITE/'styles.css').read_text()+'</style>').replace('<script type="module" src="app.mjs"></script>','<script type="module">\n'+code+'\n</script>')
    return html
if __name__=='__main__':
    (ROOT/'preview.html').write_text(bundle())
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        for width,height in [(1440,1040),(820,1180),(390,844),(320,680)]:
            page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<560,device_scale_factor=1)
            errors=[];requests=[]
            page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url));page.route('**/*',lambda r:r.abort())
            page.set_content(bundle(True),wait_until='load')
            page.wait_for_function("document.querySelector('#equity-chart svg')")
            assert 'DEMO' in page.locator('#source').inner_text()
            assert page.locator('#range').inner_text().find('65 observações')>=0
            assert page.locator('#dd-chart svg').count()==1
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
            page.screenshot(path=str(ROOT/f'quant-{width}.png'),full_page=True)
            page.locator('#strategy').select_option('momentum');assert page.locator('#equity-chart svg').count()==0
            page.locator('#period').fill('1');page.locator('#fee').fill('100');page.locator('#run').click();assert page.locator('#equity-chart svg').count()==1
            page.locator('#import summary').click();page.locator('#symbol').fill('NASDAQ:TEST');page.locator('#currency').select_option('USD');page.locator('#origin').fill('QA synthetic fixture');page.locator('#file').set_input_files({'name':'test.csv','mimeType':'text/csv','buffer':b'Date,Close\n2025-01-01,100\n2025-01-02,110\n2025-01-03,100\n2025-01-04,80\n2025-01-05,120'});page.locator('#authorized').check();page.locator('#load-file').click()
            page.wait_for_function("document.querySelector('#asset').value==='NASDAQ:TEST'")
            assert page.locator('#return').inner_text()=='-21,59%';assert page.locator('#benchmark').inner_text()=='18,80%';assert page.locator('#count').inner_text()=='2';assert 'USD' in page.locator('#trades').inner_text()
            assert 'não verificada' in page.locator('#source').inner_text()
            page.locator('#file').set_input_files({'name':'bad.csv','mimeType':'text/csv','buffer':b'Date,Close\n2025-01-01,100\n2025-01-01,110'});page.locator('#load-file').click();page.wait_for_function("document.querySelector('#import-status').textContent.includes('rejeitada')");assert page.locator('#return').inner_text()=='-21,59%'
            page.locator('#live').click();page.wait_for_function("document.querySelector('#asset').value==='PETR4'");assert page.locator('#equity-chart svg').count()==1
            page.evaluate('window.__providerFailure=true');page.locator('#live').click();page.wait_for_function("document.querySelector('#source').textContent.includes('indisponível')");assert page.locator('#equity-chart svg').count()==0;assert page.locator('#run').is_disabled();assert page.locator('#return').inner_text()=='—'
            page.locator('#demo').click();assert 'DEMO' in page.locator('#source').inner_text();assert page.locator('#equity-chart svg').count()==1
            assert not errors,errors
            assert not requests,requests
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
            page.close();print(f'PASS {width}x{height}: chart, strategy, CSV, fees, invalid import, provider success/failure, no fallback, no network or overflow')
        browser.close()
