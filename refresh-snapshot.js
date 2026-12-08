#!/usr/bin/env node
/* به‌روزرسانی snapshot محلی از محتوای منتشرشدهٔ سرور (فقط خواندن).
   اجرا:  node tools/refresh-snapshot.js
   خروجی: data/snapshot.js  (همان فایلی که نسخهٔ محلی می‌خواند)
   هیچ چیزی روی سرور نوشته نمی‌شود؛ فقط صفحه‌های عمومی خوانده می‌شوند. */

'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');

const SUPABASE_URL = 'https://qlpnwgiidmwykpabrxps.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_OpgdWYA88oJtnTsfRZz0RA_Q3YGvVp7';
const TOTAL = 95;

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: { apikey: PUBLISHABLE_KEY, Authorization: 'Bearer ' + PUBLISHABLE_KEY, Accept: 'application/json' }
    }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', d => (body += d));
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode + ': ' + body.slice(0, 200)));
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

(async () => {
  const rows = [];
  const pageSize = 25;
  for (let offset = 0; ; offset += pageSize) {
    const batch = await get(`${SUPABASE_URL}/rest/v1/app_pages?select=page_id,content,version,updated_at` +
      `&order=page_id.asc&offset=${offset}&limit=${pageSize}`);
    if (!Array.isArray(batch) || !batch.length) break;
    rows.push(...batch);
    process.stdout.write(`\rدریافت ${rows.length} صفحه…`);
    if (batch.length < pageSize) break;
  }
  process.stdout.write('\n');

  const present = new Set(rows.map(r => Number(r.page_id)));
  const hidden = [];
  for (let n = 1; n <= TOTAL; n++) if (!present.has(n)) hidden.push(n);

  const pages = rows.map(r => {
    const content = (r.content && typeof r.content === 'object') ? r.content : {};
    return Object.assign({ pageId: Number(r.page_id), version: r.version, updatedAt: r.updated_at }, content);
  });

  const snapshot = {
    mode: 'local-readonly',
    generatedAt: new Date().toISOString().slice(0, 19) + 'Z',
    source: 'app_pages (public read)',
    hiddenPages: hidden,
    pages
  };

  const out = path.join(__dirname, '..', 'data', 'snapshot.js');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, '/* snapshot محلی — ساخته‌شده در ' + snapshot.generatedAt + ' */\n' +
    'window.LOCAL_SNAPSHOT=' + JSON.stringify(snapshot) + ';\n', 'utf8');

  console.log(`✅ ${pages.length} صفحه نوشته شد در ${out}`);
  if (hidden.length) console.log('   صفحه‌های بدون محتوا (از پیمایش پنهان): ' + hidden.join(', '));
  console.log('   حالا صفحه را در مرورگر دوباره باز کنید (Ctrl+F5).');
})().catch(err => {
  console.error('❌ به‌روزرسانی ناموفق بود:', err.message);
  process.exit(1);
});
