// بند 2: كل ملفات الـ CDN محمّلة بـ integrity (SRI) و crossorigin="anonymous"
// الملفات من jsDelivr (نسخة طبق الأصل من حزم npm)، والبصمات محسوبة من الحزم بعد التأكد من dist.integrity.
// خطوط Google Fonts مستثناة: ملف الـ CSS بتاعها بيتغيّر حسب المتصفح فمينفعش يتثبّت ببصمة.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ROOT } from './helpers.mjs';

const html = fs.readFileSync(ROOT + '/index.html', 'utf8');
const CDN = /https:\/\/(?:cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|cdn\.sheetjs\.com)\/[^'"]+\.(?:js|css)/g;

test('ملاحظة ترقية xlsx للنسخة الرسمية موجودة في الكود', () => {
  assert.match(html, /ترقية لـ 0\.20\.3 من cdn\.sheetjs\.com الرسمي/);
});

test('كل ملف CDN معاه integrity sha384/sha512 و crossorigin', () => {
  const urls = [...new Set(html.match(CDN))];
  assert.ok(urls.length >= 3, 'leaflet js + css + xlsx');
  for (const u of urls) {
    const i = html.indexOf(u), near = html.slice(i, i + 400);
    assert.match(near, /integrity\s*=\s*'sha(384|512)-[A-Za-z0-9+/=]{40,}'/, 'integrity: ' + u);
    assert.match(near, /crossOrigin\s*=\s*'anonymous'/, 'crossorigin: ' + u);
  }
});

// تحقق اختياري إن البصمات مطابقة للملفات اللي على cdnjs فعلاً: CHECK_CDN=1 node --test tests/
test('البصمات مطابقة لملفات الـ CDN الفعلية', { skip: !process.env.CHECK_CDN }, async () => {
  const { createHash } = await import('node:crypto');
  for (const u of [...new Set(html.match(CDN))]) {
    const i = html.indexOf(u), m = html.slice(i, i + 400).match(/integrity\s*=\s*'(sha(384|512))-([^']+)'/);
    assert.ok(m, 'integrity: ' + u);
    const buf = Buffer.from(await (await fetch(u)).arrayBuffer());
    assert.equal(createHash(m[1]).update(buf).digest('base64'), m[3], u);
  }
});

// تحقق بدون إنترنت: البصمات مطابقة لملفات حزم npm (لو الحزم متنزّلة: NPM_PKG_DIR=<فولدر فيه leaflet-1.9.4/ و xlsx-0.18.5/ من npm pack>)
test('البصمات مطابقة لملفات حزم npm الرسمية', { skip: !process.env.NPM_PKG_DIR }, async () => {
  const { createHash } = await import('node:crypto');
  const map = { 'leaflet@1.9.4/dist/leaflet.js': 'leaflet-1.9.4/package/dist/leaflet.js', 'leaflet@1.9.4/dist/leaflet.css': 'leaflet-1.9.4/package/dist/leaflet.css', 'xlsx@0.18.5/dist/xlsx.full.min.js': 'xlsx-0.18.5/package/dist/xlsx.full.min.js' };
  for (const [k, f] of Object.entries(map)) {
    const u = 'https://cdn.jsdelivr.net/npm/' + k, i = html.indexOf(u);
    assert.ok(i >= 0, 'الرابط موجود: ' + u);
    const m = html.slice(i, i + 400).match(/integrity\s*=\s*'sha384-([^']+)'/);
    assert.equal(createHash('sha384').update(fs.readFileSync(process.env.NPM_PKG_DIR + '/' + f)).digest('base64'), m[1], u);
  }
});

// تحميل فعلي في المتصفح: بنقدّم ملفات حزم npm مكان jsDelivr؛ لو البصمة غلط المتصفح بيرفض الملف والاختبار يفشل.
// وملف متلاعب فيه لازم يترفض (يعني الـ integrity شغّال فعلاً).
test('المتصفح بيحمّل Leaflet وxlsx بالبصمات، وبيرفض ملف متلاعب فيه', { skip: !process.env.NPM_PKG_DIR }, async () => {
  const { serve, openPage, fakeServer, dep } = await import('./helpers.mjs');
  const srv = await serve(), A = 'AKfycbA_current_company_deployment_0001';
  const run = async (tamper) => {
    const t = await openPage(srv.url, { [A]: fakeServer({}) }, { storage: { hrp_api: dep(A) } });
    await t.page.context().route('https://cdn.jsdelivr.net/npm/**', (r) => {
      const m = new URL(r.request().url()).pathname.match(/^\/npm\/(leaflet|xlsx)@([\d.]+)\/(.+)$/);
      let body = fs.readFileSync(`${process.env.NPM_PKG_DIR}/${m[1]}-${m[2]}/package/${m[3]}`);
      if (tamper) body = Buffer.concat([body, Buffer.from('\n/*x*/')]);
      r.fulfill({ status: 200, body, headers: { 'Content-Type': m[3].endsWith('.css') ? 'text/css' : 'text/javascript', 'Access-Control-Allow-Origin': '*' } });
    });
    await t.page.locator('#login:not(.hidden)').waitFor();
    const out = await t.page.evaluate(async () => {
      const r = {};
      try { await loadLeaflet(); r.leaflet = typeof window.L === 'object'; } catch (e) { r.leaflet = false; }
      try { const X = await loadXlsx(); r.xlsx = !!(X && X.utils); } catch (e) { r.xlsx = false; }
      return r;
    });
    await t.close();
    return out;
  };
  try {
    assert.deepEqual(await run(false), { leaflet: true, xlsx: true });
    assert.deepEqual(await run(true), { leaflet: false, xlsx: false });
  } finally { srv.close(); }
});
