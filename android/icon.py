import re
from playwright.sync_api import sync_playwright
s=open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/../assets/app.js').read(); svg=re.search(r"viewBox=\"0 0 120 130\" aria-hidden=\"true\">(.*?)</svg>'",s,re.S).group(1)
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130">{svg}</svg>'
R=__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/res/'
with sync_playwright() as p:
    b=p.chromium.launch()
    def shot(px,html,path,bg=False):
        g=b.new_page(viewport=dict(width=px,height=px)); g.set_content(f'<style>*{{margin:0}}body{{width:{px}px;height:{px}px;display:grid;place-items:center;overflow:hidden}}</style>{html}'); g.screenshot(path=path,omit_background=True); g.close()
    shot(324,f'<div style="width:184px;height:200px">{svg}</div>',R+'drawable-xxhdpi/ic_fg.png')
    for d,px in(('xxhdpi',144),('xhdpi',96)): shot(px,f'<div style="width:{px}px;height:{px}px;border-radius:24%;background:#ffd23f;display:grid;place-items:center"><div style="width:{int(px*.8)}px">{svg}</div></div>',R+f'mipmap-{d}/ic_launcher.png')
