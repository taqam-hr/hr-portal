// FE-012: الشركة متربطة والاتصال فشل → زرار «إعادة المحاولة» من غير ما المستخدم يلصق الرابط تاني أو يتعمله خروج
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, openPage, fakeServer, dep } from './helpers.mjs';

const A = 'AKfycbA_current_company_deployment_0001';
const user = { uid: '1', name: 'موظف', role: 'موظف', empId: '1' };
let srv;
test.before(async () => { srv = await serve(); });
test.after(() => srv.close());

test('السيرفر واقع: رسالة الخطأ + «إعادة المحاولة»، ولما يرجع التطبيق يفتح بنفس الجلسة', async () => {
  let down = true;
  const base = fakeServer({});
  const server = (a, p) => (down && a === 'config' ? { __error: 'الخادم غير متاح' } : base(a, p));
  const tok = JSON.stringify({ token: 't', user });
  const t = await openPage(srv.url, { [A]: server }, { storage: { hrp_api: dep(A), hrp_token: tok } });
  try {
    await t.page.locator('#su-retry:not(.hidden)').waitFor({ timeout: 10000 });
    assert.match(await t.page.locator('#su-err').textContent(), /الخادم غير متاح/);
    // محاولة تانية والسيرفر لسه واقع: الزرار يرجع يشتغل والرسالة تظهر تاني، وزرار واحد بس
    await t.page.click('#su-retry');
    await t.page.locator('#su-err:not(.hidden)').waitFor();
    await t.page.waitForFunction(() => !document.getElementById('su-retry').disabled);
    assert.equal(await t.page.locator('#su-retry').count(), 1);
    // السيرفر رجع
    down = false;
    await t.page.click('#su-retry');
    await t.page.locator('#app:not(.hidden)').waitFor({ timeout: 10000 });
    assert.ok(await t.page.locator('#setup').evaluate((e) => e.classList.contains('hidden')));
    assert.equal(await t.page.evaluate(() => localStorage.getItem('hrp_token')), tok, 'الجلسة زي ما هي');
    assert.equal(await t.page.evaluate(() => localStorage.getItem('hrp_api')), dep(A));
  } finally { await t.close(); }
});

test('أول مرة على الجهاز (مفيش شركة محفوظة): مفيش زرار إعادة محاولة', async () => {
  const t = await openPage(srv.url, {}, {});
  try {
    await t.page.locator('#setup:not(.hidden)').waitFor();
    await t.page.waitForTimeout(500);
    assert.equal(await t.page.locator('#su-retry:not(.hidden)').count(), 0);
  } finally { await t.close(); }
});

test('رابط غلط في شاشة الإعداد بعد فشل الاتصال: زرار إعادة المحاولة بيستخبى', async () => {
  const t = await openPage(srv.url, { [A]: () => ({ __error: 'الخادم غير متاح' }) }, { storage: { hrp_api: dep(A) } });
  try {
    await t.page.locator('#su-retry:not(.hidden)').waitFor({ timeout: 10000 });
    await t.page.fill('#su-url', 'مش رابط');
    await t.page.click('#su-go');
    await t.page.locator('#su-err:not(.hidden)').waitFor();
    assert.match(await t.page.locator('#su-err').textContent(), /الرابط غير صحيح/);
    assert.equal(await t.page.locator('#su-retry:not(.hidden)').count(), 0);
  } finally { await t.close(); }
});
