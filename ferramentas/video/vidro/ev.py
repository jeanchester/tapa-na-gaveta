from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page();g.on('pageerror',lambda e:print('ERR',e));g.goto('http://localhost:8790/build/index.html?render');json.dump(g.evaluate('VIDEO.eventos'),open('ev.json','w'));b.close()
