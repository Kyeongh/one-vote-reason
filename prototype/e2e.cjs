// 화면 시험 27개. 이 폴더에서 python -m http.server 8000 을 켠 뒤 node e2e.cjs (playwright 필요)
const BASE=process.argv[2]||'http://localhost:8000';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:850}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>console.log(c?'ok ':'FAIL',m);const T=()=>p.innerText('#app');
await p.goto(BASE+'/',{waitUntil:'load'});ok((await T()).includes('먼저 A 또는 B'),'empty');

await p.click('[data-pick=A]');await p.fill('#reason','화면이 보기 좋아서');await p.click('#send');ok((await T()).includes('되묻기'),'ask');
await p.click('[data-chip=ux]');ok(await p.inputValue('#reason')==='화면이 보기 좋아서','text kept');
await p.fill('#reason','A는 첫 화면에서 할 일이 바로 보이는데 B는 버튼이 많아서 헷갈렸어요');await p.click('#send');ok((await T()).includes('기준에 닿음 (UX'),'ok class');
await p.reload();ok((await T()).includes('2 / 6'),'persist');
await p.keyboard.press('ArrowRight');await p.fill('#reason','<img src=x onerror=alert(1)> 쪽수가 많아서');await p.click('#send');
await p.click('[data-pick=A]');await p.click('[data-skip]');
await p.click('[data-pick=B]');await p.fill('#reason','좋아요');await p.click('#send');await p.click('#send');ok((await T()).includes('판단 보류'),'second vague=hold');
await p.click('[data-pick=A]');await p.fill('#reason','B는 형편없는 글자가 너무 작아서 읽기 힘들어요');await p.click('#send');
await p.click('[data-pick=B]');await p.click('[data-skip]');ok((await T()).includes('6번의 비교를 마쳤'),'end');
await p.click('text=운영자 화면 보기');await p.waitForSelector('.stats');console.log((await T()).slice(0,200).replace(/\n/g,' | '));ok(await p.locator('#app img').count()===0,'no html injection');
ok(await p.isDisabled('[data-open]'),'publish blocked');
await p.locator('[data-act^=again]').first().click();ok((await T()).includes('원래 표는 그대로'),'again');await p.locator('[data-undo]').first().click();ok(!(await T()).includes('원래 표는 그대로'),'undo');
const id=await p.locator('[data-cls]').first().getAttribute('data-cls');await p.selectOption(`[data-cls=${id}]`,'ui');ok((await T()).includes('기준에 닿는 이유로 고쳤'),'reclass');await p.click(`[data-undo=${id}]`);
for(const x of await p.$$eval('[data-show^=no]',a=>a.map(e=>e.dataset.show)))await p.click(`[data-show="${x}"]`);
await p.click('[data-open]');await p.click('.pub [data-go=feedback]');await p.waitForSelector('.cols');ok((await T()).includes('8명'),'my reason counted 7->8');
await p.click('[data-more]');await p.click('[data-fix]');await p.keyboard.type('첫 화면 버튼을 5개에서 1개로');
for(const d of '13456'){await p.selectOption('#mine',d);const t=await T();ok(!/쓰레기|한심|형편없/.test(t)&&!/undefined|NaN/.test(t),'design '+d+' '+t.match(/ELO.*익명/)[0])}
await p.selectOption('#mine','2');ok(await p.inputValue('[data-memo]')==='첫 화면 버튼을 5개에서 1개로','memo kept');
for(const w of [360,720]){await p.setViewportSize({width:w,height:780});for(const v of ['vote','check','feedback']){await p.evaluate(v=>location.hash=v,v);await p.waitForTimeout(80);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),w+' '+v);}}
await p.click('#reset');await p.click('#reset');ok((await T()).includes('1 / 6'),'reset');await p.setViewportSize({width:360,height:1100});await p.click('[data-pick=A]');
await p.goto(BASE+'/#feedback');await p.reload();await p.click('[data-fast]');ok((await T()).includes('7명'),'fast path 7');console.log('errors',errs);await b.close()})().catch(e=>{console.log('CRASH',e.message);process.exit(1)})
