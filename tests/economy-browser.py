"""Offline Chromium: exercise actual modules with controlled HTTP responses."""
from pathlib import Path
import json, re, datetime
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
D=ROOT/'docs/economy'
html=(D/'index.html').read_text()
css=(D/'styles.css').read_text()
modules=[]
for name in ['engine.mjs','snapshot.mjs','request.mjs','app.mjs']:
    s=(D/name).read_text()
    s=re.sub(r'^import .*?;\n','',s,flags=re.M)
    s=re.sub(r'^export ','',s,flags=re.M)
    # Module boundaries: request helper's MAX_BYTES is private in ESM.
    if name=='request.mjs': s=s.replace('MAX_BYTES','REQUEST_MAX_BYTES')
    modules.append(s)
preview=html.replace('<link rel="stylesheet" href="styles.css">','<style>'+css+'</style>').replace('<script type="module" src="app.mjs"></script>','<script type="module">\n'+'\n'.join(modules)+'\n</script>')
# Standalone preview keeps the real reference snapshot. Requests deliberately
# disabled; it is not hosted ESM and does not call an external provider.
standalone=preview.replace('<script type="module">','<script>window.fetch=async()=>{throw Error("Offline preview")}</script><script type="module">',1)
(ROOT/'economy-preview.html').write_text(standalone)
mock=r'''
window.calls=[];
window.failAnnual=false;window.failBCB=false;
window.fetch=async function(url,options){
 const u=new URL(url);window.calls.push(u.href);
 if(options.credentials!=='omit'||options.redirect!=='error')throw Error('bad options');
 if(u.hostname==='api.worldbank.org'){
  if(window.failAnnual) return new Response('{}',{status:503});
  const code=u.pathname.split('/').at(-1),mk=(c,d,v)=>({countryiso3code:c,date:d,indicator:{id:code},value:v,obs_status:''});
  const rows=[mk('BRA','2022',1.3),mk('BRA','2023',null),mk('BRA','2024',-1.5),mk('BRA','2025',2.5),mk('USA','2025',0),mk('CHN','2025',null)];
  return new Response(JSON.stringify([{page:1,pages:1,total:rows.length,lastupdated:'2026-09-01'},rows]));
 }
 if(u.hostname==='api.bcb.gov.br'){
  if(window.failBCB)return new Response('{}',{status:503});
  return new Response(JSON.stringify([{data:'01/10/2026',valor:'12.50'},{data:'01/11/2026',valor:'12.25'}]));
 }
 throw Error('unexpected network');
};
'''
# Synthetic network responses are QA-only. Snapshot itself remains real.
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in [1440,820,390,320]:
        page=browser.new_page(viewport={'width':width,'height':1000},device_scale_factor=1)
        errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
        requests=[];page.on('request',lambda req:requests.append(req.url))
        page.set_content(preview.replace('<script type="module">','<script>'+mock+'</script><script type="module">',1),wait_until='load')
        page.wait_for_function("document.querySelectorAll('#overview tr').length===8")
        assert page.evaluate('window.calls.length')==0
        assert page.locator('#coverage').inner_text()=='8/8 economias · 2025'
        assert '2,28' in page.locator('#overview tr').first.inner_text()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        page.screenshot(path=str(ROOT/f'economy-{width}.png'),full_page=True)
        page.locator('#indicator').select_option('FP.CPI.TOTL.ZG')
        assert page.locator('#coverage').inner_text()=='7/8 economias · 2025'
        assert page.locator('#comparison .bar-row').nth(1).locator('.bar-value').inner_text()=='—'
        page.locator('#year').select_option('2024');assert '1/8' in page.locator('#coverage').inner_text()
        page.locator('#country').select_option('USA');assert '2,9%' in page.locator('#history').inner_text()
        page.locator('#indicator').select_option('NY.GDP.MKTP.KD.ZG')
        page.locator('#fetch-annual').click();page.wait_for_function("document.querySelector('#annual-meta').textContent.startsWith('Consulta WDI')")
        page.locator('#year').select_option('2025');assert '2/8' in page.locator('#coverage').inner_text()
        page.locator('#country').select_option('BRA');assert page.locator('#history svg').count()==1
        assert page.locator('#history svg path').get_attribute('d').count('M')==2
        assert page.locator('#comparison .bar-row').nth(1).locator('.bar-value').inner_text()=='0%'
        page.locator('#year').select_option('2024');assert page.locator('#comparison .negative').count()==1
        page.locator('#fetch-annual').click();assert 'cache' in page.locator('#annual-status').inner_text();assert page.evaluate('window.calls.length')==1
        page.locator('#reset').click();assert 'Recorte local' in page.locator('#annual-meta').inner_text()
        # Structural import accepts only the selected indicator, and leaves prior data on rejection.
        page.locator('details summary').click();data=[{'page':1,'pages':1,'total':1},[{'countryiso3code':'BRA','date':'2025','indicator':{'id':'NY.GDP.MKTP.KD.ZG'},'value':-3.2}]]
        page.locator('#json-file').set_input_files({'name':'controlled.json','mimeType':'application/json','buffer':json.dumps(data).encode()});page.locator('#import-submit').click();page.wait_for_function("document.querySelector('#annual-meta').textContent.startsWith('Arquivo local')")
        page.locator('#year').select_option('2025');assert '-3,2%' in page.locator('#comparison').inner_text()
        data[1][0]['countryiso3code']='WLD';page.locator('#json-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(data).encode()});page.locator('#import-submit').click();page.wait_for_function("document.querySelector('#annual-status').textContent.startsWith('Arquivo rejeitado')");assert '-3,2%' in page.locator('#comparison').inner_text()
        page.locator('#fetch-bcb').click();page.wait_for_function("document.querySelector('#bcb-value').textContent==='12,25%'");assert page.locator('#bcb-chart svg').count()==1
        page.locator('#bcb-series').select_option('usd');assert page.locator('#bcb-value').inner_text()=='—'
        page.locator('#fetch-bcb').click();assert '15 segundos' in page.locator('#bcb-status').inner_text()
        assert page.evaluate('window.calls.length')==2
        # Advance controlled clock, not wall time, for intentional request throttle checks.
        page.evaluate('()=>{const real=Date.now.bind(Date);Date.now=()=>real()+16000;window.failBCB=true;window.failAnnual=true}')
        page.locator('#fetch-bcb').click();page.wait_for_function("document.querySelector('#bcb-status').textContent.includes('indisponível')");assert page.locator('#bcb-value').inner_text()=='—'
        page.locator('#indicator').select_option('GC.DOD.TOTL.GD.ZS');page.locator('#fetch-annual').click();page.wait_for_function("document.querySelector('#annual-status').textContent.includes('indisponível')");assert '0/8' in page.locator('#coverage').inner_text()
        assert not errors,errors;assert not requests,requests;assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        print(f'PASS {width}px: snapshot, annual selection/gaps, local import, controlled WDI/SGS success and failure, cache, no real network, no overflow')
        page.close()
    browser.close()
