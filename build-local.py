#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ساخت نسخهٔ محلی (Local) فقط‌خواندنی از اپ اصلی.

ورودی : uploads/index.html (+ فایل‌های همراه)
خروجی : local/index.html  و فایل‌های همراه
هر جابه‌جایی متن با assert بررسی می‌شود تا اگر ساختار سورس عوض شد، ساخت بی‌صدا خراب نشود.
"""
import io, os, shutil, sys

ROOT = '/home/user'
SRC = os.path.join(ROOT, 'uploads')
OUT = os.path.join(ROOT, 'local')

def patch(s, old, new, label, count=1):
    assert s.count(old) == count, f'{label}: expected {count} match, found {s.count(old)}'
    return s.replace(old, new, count)

src = io.open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()

# ۱) حذف Supabase و افزودن runtime محلی + snapshot
src = patch(src,
    '<script src="supabase-js.js"></script>\n<script src="supabase.js"></script>',
    '<script src="data/snapshot.js"></script>\n<script src="local-readonly.js"></script>',
    'supabase-scripts')

# ۲) قالب محلی: استایل فقط‌خواندنی
src = patch(src,
    '<link id="bsCss" rel="stylesheet" href="bootstrap.rtl.min.css">',
    '<link id="bsCss" rel="stylesheet" href="bootstrap.rtl.min.css">\n<link rel="stylesheet" href="local-readonly.css">',
    'css-link')

# ۳) هیچ کاربری ویرایشگر نیست
src = patch(src,
    'const isEditor=()=>!!(activeUser?.canEdit && BookCloud.sanitizerReady() && !pageLoading && Number(activeUser.pageNumber) === Number(current));',
    'const isEditor=()=>false; /* نسخهٔ محلی: فقط مشاهده و جست‌وجو */',
    'isEditor')

# ۴) صفحه‌های بدون محتوا در پیمایش پنهان شوند
src = patch(src,
    'const HIDDEN_PAGES=new Set([7]);',
    'const HIDDEN_PAGES=new Set(Array.isArray(window.LOCAL_HIDDEN_PAGES)&&window.LOCAL_HIDDEN_PAGES.length?window.LOCAL_HIDDEN_PAGES:[7]);',
    'hidden-pages')

# ۵) رکوردهای جست‌وجو از snapshot
src = patch(src,
    'async function allRecords(){return (await runRead(STORE,s=>readAllFromStore(s)))||[];}',
    'async function allRecords(){if(window.LOCAL_MODE&&window.LOCAL_RECORDS)return window.LOCAL_RECORDS();return (await runRead(STORE,s=>readAllFromStore(s)))||[];}',
    'allRecords')

# ۶) خواندن صفحه از snapshot (بدون شبکه)
src = patch(src,
    'try{rec=await cloud.loadPage(n,legacy);}',
    'try{rec=(window.LOCAL_MODE&&window.LOCAL_PAGE)?window.LOCAL_PAGE(n):await cloud.loadPage(n,legacy);}',
    'loadPage')

# ۷) جست‌وجوی کتاب: بدون درخواست سرور
src = patch(src,
    'const remoteSearch=await cloud.searchPages(records);records=remoteSearch.records;',
    'const remoteSearch=window.LOCAL_MODE?{online:true,records}:await cloud.searchPages(records);records=remoteSearch.records;',
    'search-book')

# ۸) جست‌وجوی یکپارچه (شرکت/تجهیز/کتاب): بدون درخواست سرور
src = patch(src,
    'remote=await cloud.searchPages(records);',
    'remote=window.LOCAL_MODE?{online:true,records}:await cloud.searchPages(records);',
    'search-company')

# ۹) وضعیت سرور در نسخهٔ محلی نمایش داده نمی‌شود
src = patch(src,
    'function renderCloudState(view=cloudView){\n  cloudView=view;',
    'function renderCloudState(view=cloudView){\n  cloudView=view;\n  if(window.LOCAL_MODE)return; /* نسخهٔ محلی: سروری وجود ندارد */',
    'renderCloudState')

# ۱۰) خطای ورود (که در نسخهٔ محلی معنا ندارد) به کاربر نشان داده نشود
src = patch(src,
    'if(startupAuthError)toast(authErrorMessage(startupAuthError));',
    'if(startupAuthError&&!window.LOCAL_MODE)toast(authErrorMessage(startupAuthError));',
    'auth-toast')


# ۱۱) قلم وزیرمتن به‌صورت محلی (بدون Google Fonts)
src = patch(src,
    "@import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&family=Inter:wght@400;600;700&family=Roboto:wght@400;500;700&family=Open+Sans:wght@400;600;700&family=Poppins:wght@400;600;700&family=Lato:wght@400;700&family=Noto+Kufi+Arabic:wght@400;600;700&family=Noto+Naskh+Arabic:wght@400;600;700&family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Tajawal:wght@400;500;700&family=Almarai:wght@400;700;800&family=Noto+Nastaliq+Urdu:wght@400;600;700&display=swap');",
    "@import url('fonts/vazirmatn.css'); /* نسخهٔ محلی: قلم همراه بسته، بدون اینترنت */",
    'fonts')

# ۱۲) بررسی تصویر با مدل بیرونی (CDN) در نسخهٔ محلی خاموش است
src = patch(src,
    "  const MODEL_URL='https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm';",
    "  const MODEL_URL=window.LOCAL_MODE?'':'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm';",
    'model-url')
src = patch(src,
    "    lib=await import(MODEL_URL);",
    "    if(!MODEL_URL)throw Object.assign(new Error('local build: image check disabled'),{code:'local_mode'});\n    lib=await import(MODEL_URL);",
    'model-import')

# نوشتن خروجی
io.open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(src)

# فایل‌های همراه لازم (بدون supabase)
for name in ['bootstrap.min.css', 'bootstrap.rtl.min.css', 'bootstrap.bundle.min.js',
             'purify.min.js', 'cloud.js', 'source-format.js']:
    shutil.copy2(os.path.join(SRC, name), os.path.join(OUT, name))

# سرور کوچک محلی
server = '''const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = __dirname;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8',
  '.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const port = Number(process.env.PORT || 8099);
http.createServer((req, rep) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    rep.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'}); rep.end('not found'); return;
  }
  rep.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(rep);
}).listen(port, '0.0.0.0', () => console.log('Local read-only app: http://localhost:' + port));
'''
io.open(os.path.join(OUT, 'server.js'), 'w', encoding='utf-8').write(server)

print('built local/index.html', os.path.getsize(os.path.join(OUT, 'index.html')), 'bytes')
