from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1]
html=(root/'docs/research/index.html').read_text()
css=(root/'docs/research/terminal.css').read_text()
analytics=re.sub(r'(?m)^export ', '', (root/'docs/research/analytics.mjs').read_text())
engine=re.sub(r'(?m)^export ', '', (root/'docs/research/data-engine.mjs').read_text())
tools=re.sub(r'(?m)^export ', '', (root/'docs/research/chart-tools.mjs').read_text())
ui=re.sub(r'(?m)^import [^\n]+\n', '', (root/'docs/research/terminal.mjs').read_text()).replace("import('../market-data.js')", "Promise.resolve({fetchPaperQuotes:async()=>({items:[]})})")
bundle=html.replace('<link rel="stylesheet" href="terminal.css">','<style>'+css+'</style>').replace('<script type="module" src="terminal.mjs"></script>','<script type="module">\n'+analytics+'\nconst {parseDailyCSV,appendImported,compatibleSeries,MAX_FILE_BYTES}=(()=>{'+engine+'\nreturn {parseDailyCSV,appendImported,compatibleSeries,MAX_FILE_BYTES};})();\n'+tools+'\n'+ui+'\n</script>')
(root/'preview.html').write_text(bundle)
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    for width,height,label in [(1440,1000,'desktop'),(820,1100,'tablet'),(390,844,'mobile'),(320,680,'small-mobile')]:
        page=b.new_page(viewport={'width':width,'height':height},device_scale_factor=1,has_touch=width<560,is_mobile=width<560)
        page.set_default_timeout(5000);page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda r:r.abort())
        page.set_content(bundle,wait_until='load');page.wait_for_function("document.querySelector('#sessions').textContent==='84'")
        page.locator('[data-count="22"]').click();assert page.locator('#sessions').inner_text()=='22'
        old=page.locator('#last-date').inner_text();page.locator('#older').click();assert page.locator('#last-date').inner_text()!=old
        assert page.locator('#window-position').inner_text()=='52\u201373 / 84';page.locator('#latest').click();assert page.locator('#last-date').inner_text()==old
        page.locator('[data-draw="level"]').click();page.locator('#plot').focus();page.keyboard.press('End');page.keyboard.press('Enter');assert '1 desenho' in page.locator('#draw-status').inner_text()
        page.locator('[data-draw="trend"]').click();page.locator('#plot').focus();page.keyboard.press('Home');page.keyboard.press('Enter');page.keyboard.press('End');page.keyboard.press('Enter');assert '2 desenho' in page.locator('#draw-status').inner_text()
        page.locator('[data-draw="fib"]').click();page.locator('#plot').focus();page.keyboard.press('Home');page.keyboard.press('Enter');page.keyboard.press('End');page.keyboard.press('Enter');assert '3 desenho' in page.locator('#draw-status').inner_text()
        page.locator('#focus-chart').click();assert page.locator('#focus-chart').get_attribute('aria-pressed')=='true';page.wait_for_timeout(150)
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'),f'overflow {label}'
        page.screenshot(path=str(root/f'chart-{label}.png'),full_page=True)
        page.locator('#focus-chart').click();page.locator('#older').click();assert '3 desenho' in page.locator('#draw-status').inner_text()
        page.locator('#undo-drawing').click();assert '2 desenho' in page.locator('#draw-status').inner_text()
        page.locator('#assets button').nth(1).click();assert '0 desenho' in page.locator('#draw-status').inner_text()
        page.locator('#assets button').nth(0).click();assert '2 desenho' in page.locator('#draw-status').inner_text()
        page.locator('[data-mode="compare"]').click();assert page.locator('[data-draw="level"]').is_disabled();assert not page.locator('#pair-panel').is_hidden()
        page.locator('[data-mode="drawdown"]').click();assert page.locator('[data-draw="level"]').is_disabled()
        page.locator('[data-mode="candles"]').click();page.locator('#clear-drawings').click();assert '0 desenho' in page.locator('#draw-status').inner_text()
        page.locator('#theme').click();assert page.locator('body').evaluate('e=>e.classList.contains("dark")')
        page.locator('[data-draw="level"]').click();c=page.locator('#plot');c.scroll_into_view_if_needed()
        if width<560:c.tap(position={'x':40,'y':40})
        else:c.click(position={'x':40,'y':40})
        assert '1 desenho' in page.locator('#draw-status').inner_text()
        page.locator('#data-import summary').click();page.locator('#import-symbol').fill('NASDAQ:TEST');page.locator('#import-currency').select_option('USD');page.locator('#import-basis').select_option('raw');page.locator('#import-source').fill('Synthetic QA only')
        page.locator('#import-file').set_input_files({'name':'qa.csv','mimeType':'text/csv','buffer':b'Date,Close\n2026-01-05,100\n2026-01-06,110\n2026-01-07,112'});page.locator('#import-authorize').check();page.locator('#import-submit').click()
        page.wait_for_function("document.querySelector('#asset-name').textContent==='NASDAQ:TEST'");assert page.locator('#last').inner_text()=='USD 112,00';assert page.locator('#sessions').inner_text()=='3';assert '0 desenho' in page.locator('#draw-status').inner_text()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'),f'overflow {label}'
        page.close();print(label,'PASS')
    b.close()
assert not errors,errors
print('PASS: no page errors; offline browser, blocked network, controlled provider stub.')
