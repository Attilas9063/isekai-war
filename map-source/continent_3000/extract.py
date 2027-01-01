# 從 source.map 取出海岸與河流線條，存成 geo.json（需要 playwright）
import os;os.chdir(os.path.dirname(os.path.abspath(__file__)))
import asyncio,json
from playwright.async_api import async_playwright
JS="""()=>{const P=(e,st)=>{const L=e.getTotalLength(),n=Math.ceil(L/st),o=[];for(let i=0;i<n;i++){const p=e.getPointAtLength(L*i/n);o.push([p.x,p.y])}return o};const F={},R={};document.querySelectorAll('#featurePaths path').forEach(e=>F[e.dataset.f]=P(e,1.2));document.querySelectorAll('#rivers path').forEach(e=>{const L=e.getTotalLength(),n=Math.max(2,Math.ceil(L/2/4)),o=[];for(let i=0;i<=n;i++){const a=e.getPointAtLength(L/2*i/n),b=e.getPointAtLength(L-L/2*i/n);o.push([(a.x+b.x)/2,(a.y+b.y)/2])}R[e.id.slice(5)]=o});return{F,R}}"""
async def go():
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page();await pg.set_content(open('source.map',encoding='utf8',newline='').read().split('\r\n')[5]);json.dump(await pg.evaluate(JS),open('geo.json','w'));await b.close()
asyncio.run(go())
