// أدوات مشتركة للاختبارات: سيرفر محلي للمستودع + سيرفرات Apps Script وهمية (مفيش أي اتصال حقيقي)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
// Playwright متثبّت عالمياً؛ لو عندك نسخة محلية: npm i -D playwright
const { chromium } = createRequire(import.meta.url)('playwright');

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

export function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() }));
  });
}

export const dep = (id) => `https://script.google.com/macros/s/${id}/exec`;

/** servers: { [deploymentId]: (action, payload) => data | {__error: msg} } */
export async function openPage(base, servers, { storage = {}, query = '' } = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const calls = [];
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.origin === new URL(base).origin) return route.continue();
    const m = u.href.match(/^https:\/\/script\.google\.com\/macros\/s\/([\w-]+)\/exec/);
    if (m && servers[m[1]]) {
      const body = JSON.parse(route.request().postData() || '{}');
      calls.push({ id: m[1], action: body.action, token: body.token });
      const out = servers[m[1]](body.action, body.payload || {});
      const json = out && out.__error ? { ok: false, error: out.__error } : { ok: true, data: out === undefined ? null : out };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json) });
    }
    return route.abort(); // خطوط/CDN/أي حاجة بره: ممنوعة في الاختبار
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((st) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v);
  }, storage);
  await page.goto(base + query);
  return { page, calls, errors, close: () => browser.close() };
}

/** سيرفر وهمي بسيط: config + أي عملية تانية بترجع بيانات فاضية */
export function fakeServer(cfg) {
  return (action) => {
    if (action === 'config') return { company: 'شركة', app: 'بوابة الموارد البشرية', color: '#0f766e', ver: '2.3.1', test: false, logo: '', ...cfg };
    if (action === 'batch') return [];
    return {};
  };
}
