from pathlib import Path
import re
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'docs'/'portfolio'
HTML=(SITE/'index.html').read_text()
CSS=(SITE/'styles.css').read_text()
CORE=(ROOT/'docs'/'paper-core.js').read_text()
ENGINE=re.sub(r'^import .*?;\n','',(SITE/'engine.mjs').read_text(),flags=re.M)
APP=re.sub(r'^import .*?;\n','',(SITE/'app.mjs').read_text(),flags=re.M)
FIXTURE='''
// Controlled external boundaries, only for the local browser harness.
const NOW=Date.now(),DAY=86400000;
const order=(symbol,side,qty,price)=>({symbol,side,qty,price,at:NOW-2000,quoteAt:NOW-3000});
const quote=(symbol,price,first)=>({symbol,price,at:NOW-1000,receivedAt:NOW,history:Array.from({length:44},(_,i)=>[NOW-(45-i)*DAY,Math.round(first+(price-first)*i/43+Math.sin(i/3)*first*.025)])});
window.__fixtureOrders=[order('PETR4','buy',1200,3000),order('VALE3','buy',600,6000),order('PETR4','sell',200,4000)];
window.__rawLedger=JSON.stringify(window.__fixtureOrders);window.__writes=0;
Object.defineProperty(window,'localStorage',{value:{getItem:k=>k==='pxeconomy.paper.v1'?window.__rawLedger:null,setItem(){window.__writes++;throw Error('Write forbidden');},removeItem(){window.__writes++;throw Error('Write forbidden');},clear(){window.__writes++;throw Error('Write forbidden');}}});
window.__quotes=[quote('PETR4',4000,3100),quote('VALE3',6500,5400),quote('ITUB4',3500,3300),quote('MGLU3',900,1200)];
window.__failure=false;
async function fetchPaperQuotes(){if(window.__failure)throw Error('Simulated provider failure');return {items:window.__quotes,source:'fixture',fetchedAt:NOW};}
'''

def bundle():
    page=HTML.replace('<link rel="stylesheet" href="styles.css">','<style>'+CSS+'</style>')
    page=page.replace('<div class="heading">','<p style="background:#fff4d6;color:#6b4b00;padding:10px;margin-bottom:12px;font-weight:650">DEMONSTRAÇÃO DE QA · valores e histórico fictícios; não são cotações reais.</p><div class="heading">')
    return page.replace('<script type="module" src="app.mjs"></script>','<script type="module">\n'+CORE+'\n'+ENGINE+'\n'+FIXTURE+'\n'+APP+'\n</script>')

if __name__=='__main__':
    html=bundle()
    (ROOT/'portfolio-preview.html').write_text(html)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        for width,height in [(1440,1120),(820,1180),(390,844),(320,680)]:
            page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<560,device_scale_factor=1)
            errors=[];requests=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('request',lambda r:requests.append(r.url))
            page.route('**/*',lambda route:route.abort())
            page.set_content(html,wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#ledger-status').textContent.includes('3 operações')")
            assert page.locator('#total').inner_text()=='—'
            assert page.locator('#cash').inner_text().replace('\xa0',' ')=='R$ 36.000,00',page.locator('#cash').inner_text()
            assert page.locator('#calculate').is_disabled()
            page.locator('#refresh').click();page.wait_for_function("document.querySelector('#total').textContent.includes('115.000')")
            assert page.locator('#return').inner_text()=='15,00%'
            assert page.locator('#realized').inner_text().replace('\xa0',' ')=='R$ 2.000,00'
            assert page.locator('#unrealized').inner_text().replace('\xa0',' ')=='R$ 13.000,00'
            assert page.locator('#positions tr').count()==2
            assert page.locator('#history-chart svg').count()==1
            assert page.locator('#history-count').inner_text()=='44'
            page.locator('#benchmark').select_option('ITUB4')
            assert page.locator('#history-chart svg').get_attribute('aria-label').find('ITUB4')>=0
            for key,value in [('PETR4','30'),('VALE3','30'),('ITUB4','10'),('MGLU3','0'),('CASH','30')]:page.locator('#target-'+key).fill(value)
            page.locator('#calculate').click();assert page.locator('#target-results tr').count()==5
            assert page.locator('#target-results').inner_text().find('34.500,00')>=0
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
            page.screenshot(path=str(ROOT/f'portfolio-{width}.png'),full_page=True)
            page.locator('#target-CASH').fill('29');assert page.locator('#calculate').is_disabled()
            page.evaluate("window.__quotes[0].receivedAt=Date.now()-900001")
            page.locator('#refresh').click();page.wait_for_function("!document.querySelector('#refresh').disabled && document.querySelector('#total').textContent==='—'")
            assert page.locator('#hhi').inner_text()=='—';assert page.locator('#history-chart svg').count()==0
            page.evaluate("window.__failure=true");page.locator('#refresh').click();page.wait_for_function("document.querySelector('#quote-status').textContent.includes('indisponível')")
            assert page.locator('#total').inner_text()=='—'
            page.evaluate("window.__rawLedger='broken';window.dispatchEvent(new Event('focus'))")
            assert 'Não foi possível' in page.locator('#ledger-status').inner_text()
            assert page.locator('#cash').inner_text()=='—'
            page.evaluate("window.__rawLedger=null;window.dispatchEvent(new Event('focus'))")
            assert page.locator('#total').inner_text().replace('\xa0',' ')=='R$ 100.000,00'
            assert page.evaluate('window.__writes')==0
            assert not errors,errors
            assert not requests,requests
            print(f'PASS {width}x{height}: marks, scenario, history, stale quote, provider failure, invalid and empty ledger, no writes, no overflow, no network')
            page.close()
        browser.close()
