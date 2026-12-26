from playwright.sync_api import sync_playwright
import json
o='build/img/'
cen=open('cen.json').read()
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':760},device_scale_factor=2,color_scheme='dark',locale='pt-BR')
    c.add_init_script("localStorage.setItem('tng.copas2027',%s)"%json.dumps(cen))
    g=c.new_page();g.route('**/site.api*/**',lambda r:r.abort())
    g.goto('http://localhost:8780/#/libertadores');g.wait_for_timeout(2500)
    g.add_style_tag(content=".head,.toast,.aviso,[role=status],[role=tablist]{display:none!important}")
    def sh(n,js):
        g.wait_for_timeout(900);g.evaluate("f=>{const e=eval(f);scrollTo(0,e.getBoundingClientRect().top+scrollY-16)}",js);g.wait_for_timeout(500);g.screenshot(path=o+n+'.jpg',type='jpeg',quality=84)
    ab=lambda a:g.evaluate("a=>document.querySelector('[data-aba='+a+']').click()",a)
    ab('previa');sh('previa',"[...document.querySelectorAll('h3')].find(x=>x.textContent=='Fase 2')")
    ab('grupos');sh('grupos',"document.querySelector('.cp-grupos')")
    ab('mata');sh('mata',"document.querySelector('.cp-campeao')||[...document.querySelectorAll('h3')].find(x=>x.textContent=='Oitavas')")
    b.close()
