from pathlib import Path
import re
from datetime import date,timedelta
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'docs/risk'
def strip(path):
    return re.sub(r'(?m)^import [^\n]+\n','',re.sub(r'(?m)^export ','',path.read_text()))
def bundle(test=False):
    a=strip(ROOT/'docs/research/analytics.mjs')
    d=strip(ROOT/'docs/research/data-engine.mjs')
    engine=strip(SITE/'engine.mjs')
    app=strip(SITE/'app.mjs')
    stub="Promise.resolve({fetchPaperQuotes: async()=>{if(window.__providerFailure)throw Error('QA failure');return {items:['PETR4','VALE3'].map(symbol=>({symbol,name:'Synthetic QA fixture',history:fixture(symbol).rows.map(r=>[Date.parse(r.day+'T00:00:00Z'),Math.round(r.close*100)])}))};}})" if test else "Promise.reject(Error('Standalone preview: provider unavailable'))"
    app=app.replace("import('../market-data.js')",stub)
    code=a+'\nconst {parseDailyCSV,appendImported,compatibleSeries,MAX_FILE_BYTES}=(()=>{'+d+'\nreturn {parseDailyCSV,appendImported,compatibleSeries,MAX_FILE_BYTES};})();\nconst {alignAssets,portfolioReturns,tailRisk,riskMetrics,correlationMatrix,simulate,stressReturn}=(()=>{'+engine+'\nreturn {alignAssets,portfolioReturns,tailRisk,riskMetrics,correlationMatrix,simulate,stressReturn};})();\n'+app
    return (SITE/'index.html').read_text().replace('<link rel="stylesheet" href="styles.css">','<style>'+(SITE/'styles.css').read_text()+'</style>').replace('<script type="module" src="app.mjs"></script>','<script type="module">\n'+code+'\n</script>')
def csv(n,reverse=False):
    rows=['Date,Close'];price=100
    for i in range(n):
        if i:price*=1+(0.01 if (i%2==0)!=reverse else -0.01)
        rows.append(f'{date(2025,1,1)+timedelta(days=i)},{price:.8f}')
    return ('\n'.join(rows)+'\n').encode()
if __name__=='__main__':
    (ROOT/'risk-preview.html').write_text(bundle())
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        for width,height in [(1440,1040),(820,1180),(390,844),(320,680)]:
            page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<560,device_scale_factor=1)
            errors=[];requests=[]
            page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url));page.route('**/*',lambda r:r.abort())
            page.set_content(bundle(True),wait_until='load')
            page.wait_for_function("document.querySelector('#histogram svg')")
            assert 'DEMO' in page.locator('#source').inner_text()
            assert page.locator('#sample').inner_text()=='83 intervalos comuns'
            assert page.locator('#matrix tbody tr').count()==4
            assert page.locator('#stress').inner_text()=='-20,00%'
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
            page.screenshot(path=str(ROOT/f'risk-{width}.png'),full_page=True)
            page.locator('#confidence').select_option('0.99');page.locator('#run').click()
            assert page.locator('#hvar').inner_text()=='\u2014'
            assert 'insuficiente' in page.locator('#tail-warning').inner_text()
            assert page.locator('#histogram svg').count()==1
            for e in page.locator('[data-weight]').all():e.fill('0')
            page.locator('#run').click();assert page.locator('#cash').inner_text()=='100,00%';assert page.locator('#median').inner_text()=='0,00%';assert page.locator('#stress').inner_text()=='0,00%';assert page.locator('#sharpe').inner_text()=='\u2014'
            page.locator('[data-weight]').nth(0).fill('60');page.locator('[data-weight]').nth(1).fill('60');page.locator('#run').click();assert 'Pesos' in page.locator('#error').inner_text();assert page.locator('#histogram svg').count()==0
            page.locator('#equal').click();page.locator('#run').click();assert page.locator('#histogram svg').count()==1
            page.locator('#import summary').click();page.locator('#symbol').fill('NASDAQ:TEST');page.locator('#currency').select_option('USD');page.locator('#origin').fill('QA local fixture');page.locator('#authorized').check();page.locator('#file').set_input_files({'name':'a.csv','mimeType':'text/csv','buffer':csv(80)});page.locator('#load-file').click();page.wait_for_function("document.querySelector('#import-status').textContent.includes('adicionado')")
            assert 'USD' in page.locator('#source').inner_text();assert page.locator('#matrix tbody tr').count()==1
            page.locator('#symbol').fill('NASDAQ:TESTB');page.locator('#file').set_input_files({'name':'b.csv','mimeType':'text/csv','buffer':csv(80,True)});page.locator('#load-file').click();page.wait_for_function("document.querySelectorAll('#matrix tbody tr').length===2")
            assert page.locator('#matrix tbody tr').nth(0).locator('td').nth(1).inner_text()=='-1,00'
            page.locator('#symbol').fill('NASDAQ:TESTC');page.locator('#currency').select_option('EUR');page.locator('#load-file').click();page.wait_for_function("document.querySelector('#import-status').textContent.includes('rejeitada')");assert page.locator('#matrix tbody tr').count()==2
            page.locator('#currency').select_option('USD');page.locator('#file').set_input_files({'name':'bad.csv','mimeType':'text/csv','buffer':b'Date,Close\n2025-01-01,100\n2025-01-01,110'});page.locator('#load-file').click();page.wait_for_function("document.querySelector('#import-status').textContent.includes('duplicada')");assert page.locator('#matrix tbody tr').count()==2
            page.get_by_role('button',name='Remover NASDAQ:TESTB').click();assert page.locator('#matrix tbody tr').count()==1
            page.locator('#live').click();page.wait_for_function("document.querySelector('#source').textContent.includes('provedor B3')");assert page.locator('#matrix tbody tr').count()==2
            page.evaluate('window.__providerFailure=true');page.locator('#live').click();page.wait_for_function("document.querySelector('#source').textContent.includes('indispon')");assert page.locator('#histogram svg').count()==0;assert page.locator('#run').is_disabled()
            page.locator('#demo').click();assert 'DEMO' in page.locator('#source').inner_text();assert page.locator('#histogram svg').count()==1
            assert not errors,errors
            assert not requests,requests
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
            page.close();print(f'PASS {width}x{height}: tail, cash, leverage rejection, import, correlation, incompatible units, bad CSV, remove, provider and no fallback/overflow')
        browser.close()
