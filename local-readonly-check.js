/* Playwright را از هر جایی که نصب است پیدا می‌کند */
const chromium = (function loadChromium(){
  const candidates = ['playwright','playwright-core',process.env.PLAYWRIGHT_PATH,
    '/home/user/.npm/_npx/a78846c3c5730f70/node_modules/playwright-core'].filter(Boolean);
  for (const c of candidates) { try { return require(c).chromium; } catch (_) {} }
  console.error('❌ Playwright پیدا نشد. نصب:  npm i playwright  &&  npx playwright install chromium');
  process.exit(2);
})();
const APP_URL=process.env.LOCAL_URL||'http://localhost:8099/index.html';
const SHOTS=process.env.LOCAL_SHOTS||__dirname;
const ORIGIN=new URL(APP_URL).origin;
const results=[];
const ok=(name,cond,extra='')=>{results.push({name,pass:!!cond,extra});console.log((cond?'PASS  ':'FAIL  ')+name+(extra?'  '+extra:''));};
(async()=>{
  const b=await chromium.launch({args:['--no-sandbox']});
  const p=await b.newPage({viewport:{width:1440,height:950}});
  const errors=[],supabaseReqs=[],anyExtReq=[];
  p.on('pageerror',e=>errors.push(e.message.slice(0,160)));
  p.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,160));});
  p.on('request',r=>{const u=r.url();if(/supabase\.co|supabase\.in/.test(u))supabaseReqs.push(u);if(!u.startsWith(ORIGIN)&&!/^data:/.test(u))anyExtReq.push(u);});
  // شبکهٔ بیرونی کاملاً بسته (شبیه‌سازی آفلاین)
  await p.route('**/*',route=>{
    const u=route.request().url();
    if(u.startsWith(ORIGIN))return route.continue();
    return route.abort();
  });
  await p.goto(APP_URL,{waitUntil:'load',timeout:60000});
  await p.waitForTimeout(3500);

  const boot=await p.evaluate(()=>({ready:document.documentElement.dataset.appReady,local:document.documentElement.dataset.localMode,
    badge:(document.querySelector('.local-badge')?.textContent||'').trim(),
    pageText:(document.querySelector('[data-editor="intro"] .editor')?.innerText||'').slice(0,60),
    rows:document.querySelectorAll('table.data-table tbody tr').length,
    meta:document.getElementById('pageMeta')?.textContent||''}));
  ok('اپ محلی بالا می‌آید (appReady)',boot.ready==='true',`pageMeta=${boot.meta}`);
  ok('حالت محلی فعال است',boot.local==='1');
  ok('نشان «فقط مشاهده» دیده می‌شود',/فقط مشاهده/.test(boot.badge),boot.badge.slice(0,60));
  ok('محتوای صفحهٔ ۱ نمایش داده می‌شود',boot.pageText.length>5,`intro="${boot.pageText}" rows=${boot.rows}`);

  const guard=await p.evaluate(()=>{
    const eds=[...document.querySelectorAll('[contenteditable="true"]')].map(el=>el.id||el.className);
    const toolboxes=[...document.querySelectorAll('.text-toolbox')].filter(el=>{const r=el.getBoundingClientRect();return r.width>1&&r.height>1&&!el.hidden;}).length;
    const vis=id=>{const el=document.getElementById(id);if(!el)return false;const r=el.getBoundingClientRect();const s=getComputedStyle(el);return r.width>1&&r.height>1&&s.display!=='none'&&s.visibility!=='hidden';};
    return {eds,toolboxes,ui:{register:vis('registerBtn'),login:vis('loginBtn'),cloud:vis('cloudPanel'),style:vis('styleSelect')},
      readonlyEditors:[...document.querySelectorAll('.editor')].every(el=>el.getAttribute('contenteditable')==='false')};
  });
  ok('هیچ کادر محتوایی قابل ویرایش نیست',guard.readonlyEditors,JSON.stringify(guard.eds));
  ok('هیچ نوار ابزار ویرایشی دیده نمی‌شود',guard.toolboxes===0,`toolboxes=${guard.toolboxes}`);
  ok('ثبت‌نام/ورود/وضعیت سرور/سبک صفحه پنهان است',!guard.ui.register&&!guard.ui.login&&!guard.ui.cloud&&!guard.ui.style,JSON.stringify(guard.ui));

  // تلاش برای ویرایش: کلیک و تایپ در متن اصلی
  const before=await p.evaluate(()=>document.querySelector('[data-editor="intro"] .editor').innerHTML);
  await p.click('[data-editor="intro"] .editor',{force:true}).catch(()=>{});
  await p.keyboard.type('تست ویرایش غیرمجاز');
  await p.waitForTimeout(400);
  const after=await p.evaluate(()=>document.querySelector('[data-editor="intro"] .editor').innerHTML);
  ok('تایپ در محتوا اثری ندارد (فقط‌خواندنی واقعی)',before===after);

  // پیمایش صفحه
  const p1=boot.meta;
  await p.evaluate(()=>document.getElementById('nextBtn').click());
  await p.waitForTimeout(1200);
  const p2=await p.evaluate(()=>document.getElementById('pageMeta')?.textContent||'');
  const p2text=await p.evaluate(()=>(document.querySelector('[data-editor="intro"] .editor')?.innerText||'').slice(0,40));
  ok('رفتن به صفحهٔ بعد کار می‌کند',p1!==p2,`${p1} → ${p2} | "${p2text}"`);

  // جست‌وجو در کتاب
  await p.evaluate(()=>{const f=document.getElementById('companySearchInput');f.textContent='پمپ';f.dispatchEvent(new Event('input',{bubbles:true}));});
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('searchBtn').click());
  await p.waitForTimeout(1500);
  const s1=await p.evaluate(()=>({hits:document.querySelectorAll('#resultList .sr-hit').length,
    tiles:document.querySelectorAll('#resultList .sr-page-tile').length,
    summary:document.getElementById('searchSummary')?.textContent||'',
    overlay:document.getElementById('results')?.classList.contains('show')}));
  ok('جست‌وجو در کتاب نتیجه می‌دهد',s1.hits>0&&s1.overlay,`hits=${s1.hits} tiles=${s1.tiles} · ${s1.summary.slice(0,50)}`);

  const openedTile=await p.evaluate(()=>{const t=document.querySelector('#resultList .sr-page-tile');if(!t)return null;
    const label=(t.textContent||'').trim().slice(0,30);t.click();return label;});
  await p.waitForTimeout(1400);
  const afterSearch=await p.evaluate(()=>({meta:document.getElementById('pageMeta')?.textContent||'',
    text:(document.querySelector('[data-editor="intro"] .editor')?.innerText||'').slice(0,30)}));
  ok('کلیک روی نتیجه به همان صفحه می‌رود',!!openedTile&&afterSearch.meta!==p2,`tile="${openedTile}" → ${afterSearch.meta} | "${afterSearch.text}"`);

  // بستن نتایج و جست‌وجوی دیگری (شرکت)
  await p.evaluate(()=>{const c=document.getElementById('closeResults');if(c)c.click();});
  await p.waitForTimeout(400);
  await p.evaluate(()=>{const f=document.getElementById('companySearchInput');f.textContent='چرخ';f.dispatchEvent(new Event('input',{bubbles:true}));});
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('searchBtn').click());
  await p.waitForTimeout(1600);
  const s2=await p.evaluate(()=>({hits:document.querySelectorAll('#resultList .sr-hit').length,
    tiles:document.querySelectorAll('#resultList .sr-page-tile').length,
    summary:document.getElementById('searchSummary')?.textContent||''}));
  ok('جست‌وجوی واژهٔ دیگر هم پاسخ می‌دهد',s2.hits>0,`hits=${s2.hits} · ${s2.summary.slice(0,40)}`);
  // جست‌وجوی بی‌نتیجه
  await p.evaluate(()=>{const c=document.getElementById('closeResults');if(c)c.click();});
  await p.waitForTimeout(300);
  await p.evaluate(()=>{const f=document.getElementById('companySearchInput');f.textContent='ززززنویسانش';f.dispatchEvent(new Event('input',{bubbles:true}));});
  await p.evaluate(()=>document.getElementById('searchBtn').click());
  await p.waitForTimeout(1200);
  const s3=await p.evaluate(()=>document.getElementById('resultList')?.innerText||'');
  ok('جست‌وجوی بی‌نتیجه پیام «یافت نشد» می‌دهد',/پیدا نشد|یافت نشد|No match/i.test(s3),s3.trim().slice(0,40));
  await p.evaluate(()=>{const c=document.getElementById('closeResults');if(c)c.click();});
  await p.waitForTimeout(400);

  // سوییچ زبان و حالت شب
  await p.evaluate(()=>document.getElementById('langBtn').click());await p.waitForTimeout(700);
  const en=await p.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir,badge:(document.querySelector('.local-badge')?.textContent||'').trim()}));
  ok('تغییر زبان کار می‌کند',en.lang==='en',`badge="${en.badge.slice(0,40)}"`);
  await p.evaluate(()=>document.getElementById('langBtn').click());await p.waitForTimeout(500);
  await p.evaluate(()=>document.getElementById('darkBtn').click());await p.waitForTimeout(500);
  const dark=await p.evaluate(()=>document.body.classList.contains('dark-mode'));
  ok('حالت شب کار می‌کند',dark);
  await p.evaluate(()=>document.getElementById('darkBtn').click());await p.waitForTimeout(400);

  // چند صفحهٔ دیگر را باز کن
  const pages=await p.evaluate(async()=>{
    const out=[];
    for(const n of [3,10,25,47,60,91]){
      document.getElementById('pageNumber').value=String(n);
      document.getElementById('pageNumber').dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(r=>setTimeout(r,700));
      out.push({n,meta:document.getElementById('pageMeta')?.textContent||'',
        text:(document.querySelector('[data-editor="intro"] .editor')?.innerText||'').trim().slice(0,30),
        rows:document.querySelectorAll('table.data-table tbody tr').length});
    }
    return out;
  });
  const rendered=pages.filter(x=>x.text.length>2).length;
  ok('صفحه‌های مختلف از snapshot نمایش داده می‌شوند',rendered>=5,JSON.stringify(pages.map(x=>`${x.n}:${x.text.slice(0,12)}`)));

  ok('هیچ درخواستی به Supabase نرفت',supabaseReqs.length===0,supabaseReqs.slice(0,2).join(','));
  ok('هیچ درخواست بیرونی‌ای نرفت (کاملاً آفلاین)',anyExtReq.length===0,anyExtReq.slice(0,3).join(','));
  ok('بدون خطای JS',errors.length===0,errors.slice(0,3).join(' | '));

  await p.goto(APP_URL,{waitUntil:'load'});await p.waitForTimeout(2500);
  await p.screenshot({path:SHOTS+'/local-readonly-page.png'});
  await p.evaluate(()=>document.getElementById('nextBtn').click());await p.waitForTimeout(1200);
  await p.screenshot({path:SHOTS+'/local-readonly-page2.png'});
  await p.evaluate(()=>{const f=document.getElementById('companySearchInput');f.textContent='پمپ';f.dispatchEvent(new Event('input',{bubbles:true}));});
  await p.evaluate(()=>document.getElementById('searchBtn').click());await p.waitForTimeout(1500);
  await p.screenshot({path:SHOTS+'/local-readonly-search.png'});

  const failed=results.filter(r=>!r.pass);
  console.log(`\n${results.length-failed.length}/${results.length} PASSED`);
  await b.close();
  process.exit(failed.length?1:0);
})();
