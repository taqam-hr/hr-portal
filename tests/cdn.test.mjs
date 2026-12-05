// بند 2: كل ملفات الـ CDN محمّلة بـ integrity (SRI) و crossorigin="anonymous"
// معلّق (todo) لحد ما بصمات cdnjs تتحسب من الملفات الفعلية — الجلسة دي ما تقدرش توصل لـ cdnjs.
// خطوط Google Fonts مستثناة: ملف الـ CSS بتاعها بيتغيّر حسب المتصفح فمينفعش يتثبّت ببصمة.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ROOT } from './helpers.mjs';

const html = fs.readFileSync(ROOT + '/index.html', 'utf8');
const CDN = /https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/[^'"]+\.(?:js|css)/g;

test('ملاحظة ترقية xlsx للنسخة الرسمية موجودة في الكود', () => {
  assert.match(html, /ترقية لـ 0\.20\.3 من cdn\.sheetjs\.com الرسمي/);
});

test('كل ملف CDN معاه integrity sha384/sha512 و crossorigin', { todo: 'بانتظار بصمات cdnjs الفعلية' }, () => {
  const urls = [...new Set(html.match(CDN))];
  assert.ok(urls.length >= 3, 'leaflet js + css + xlsx');
  for (const u of urls) {
    const i = html.indexOf(u), near = html.slice(i, i + 400);
    assert.match(near, /integrity\s*=\s*'sha(384|512)-[A-Za-z0-9+/=]{40,}'/, 'integrity: ' + u);
    assert.match(near, /crossOrigin\s*=\s*'anonymous'/, 'crossorigin: ' + u);
  }
});

// تحقق اختياري إن البصمات مطابقة للملفات اللي على cdnjs فعلاً: CHECK_CDN=1 node --test tests/
test('البصمات مطابقة لملفات cdnjs الفعلية', { skip: !process.env.CHECK_CDN }, async () => {
  const { createHash } = await import('node:crypto');
  for (const u of [...new Set(html.match(CDN))]) {
    const i = html.indexOf(u), m = html.slice(i, i + 400).match(/integrity\s*=\s*'(sha(384|512))-([^']+)'/);
    assert.ok(m, 'integrity: ' + u);
    const buf = Buffer.from(await (await fetch(u)).arrayBuffer());
    assert.equal(createHash(m[1]).update(buf).digest('base64'), m[3], u);
  }
});
