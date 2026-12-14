// 2.3.3: ملف البنك بيرفض المسودة + مبالغ بالهللة، HR برمز البريد → pwGate، auth:true → شاشة الدخول، pwGate مايتقفلش بـ Escape
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, openPage, fakeServer, dep } from './helpers.mjs';

const A = 'AKfycbA_current_company_deployment_0001';
const HR = (extra) => ({ uid: '1', name: 'مدير', role: 'HR', empId: '1', ...extra });
let srv;
test.before(async () => { srv = await serve(); });
test.after(() => srv.close());

const CFG = { hours: 8, gosiNew: 0.0975, gosiOld: 0.0975, gosiCap: 45000 };
const ROW = { id: '2400000001', name: 'موظف', en: 'Emp One', dept: 'إدارة', basic: 3333.333, housing: 833.337, transport: 0, other: 0, total: 4166.67, days: 30, gosiType: '', iban: 'SA0380000000608010167519', bank: 'RJHI', ibanOk: true };

test('ملف البنك: مرفوض والمسير مسودة، وبعد «اعتماد وقفل الشهر» بيتنزّل بالهللة', async () => {
  let locked = false;
  const base = fakeServer({});
  const server = (a, p) => {
    if (a === 'payroll') return { month: '2026-11', saved: false, rows: [{ ...ROW }], cfg: CFG, lock: locked ? { locked: true, by: 'مدير', at: '2026-12-01' } : null };
    if (a === 'payApprove') { locked = true; return { month: p.month, net: 4166.67 }; }
    return base(a, p);
  };
  const t = await openPage(srv.url, { [A]: server }, { storage: { hrp_api: dep(A), hrp_token: JSON.stringify({ token: 't', user: HR({}) }) } });
  try {
    await t.page.locator('#app:not(.hidden)').waitFor();
    await t.page.evaluate(() => {
      window.__bank = null;
      dlXlsx = function (name, aoa) { window.__bank = { name, aoa }; return Promise.resolve(); };
      const el = document.createElement('div'); el.id = 'pay-test'; document.querySelector('#app').appendChild(el); payRunView(el, '2026-11');
    });
    await t.page.locator('#pr-bank').waitFor();
    await t.page.click('#pr-bank');
    await t.page.getByText('اعتمد المسير وأقفل الشهر أولاً', { exact: false }).waitFor({ timeout: 5000 });
    assert.equal(await t.page.evaluate(() => window.__bank), null, 'ما اتنزّلش ملف وهو مسودة');

    t.page.once('dialog', (dl) => dl.accept()); // تأكيد «اعتماد وقفل الشهر»
    await t.page.click('#pr-approve');
    await t.page.locator('#pr-unlock').waitFor({ timeout: 5000 });
    await t.page.click('#pr-bank');
    await t.page.waitForFunction(() => window.__bank);
    const b = await t.page.evaluate(() => window.__bank);
    assert.match(b.name, /2026-11/);
    assert.equal(b.aoa.length, 2);
    for (const x of b.aoa[1].slice(4)) assert.equal(Math.round(x * 100) / 100, x, 'مبلغ بالهللة: ' + x);
    assert.equal(b.aoa[1][4], 3333.33);
    assert.equal(b.aoa[1][5], 833.34);
  } finally { await t.close(); }
});

test('HR بيدخل برمز البريد بس (mustPw): شاشة إنشاء كلمة مرور، ومش بتتقفل بـ Escape', async () => {
  const base = fakeServer({});
  const server = (a, p) => {
    if (a === 'loginStart') return { sentTo: 'h***@x.com' };
    if (a === 'loginVerify') return { token: 't', user: HR({ mustPw: true, otp: Date.now() }) };
    return base(a, p);
  };
  const t = await openPage(srv.url, { [A]: server }, { storage: { hrp_api: dep(A) } });
  try {
    await t.page.locator('#login:not(.hidden)').waitFor();
    await t.page.fill('#lg-uid', '1');
    await t.page.click('#lg-send');
    await t.page.locator('#lg-s2:not(.hidden)').waitFor();
    await t.page.fill('#lg-code', '123456');
    await t.page.locator('#pg-n').waitFor();
    await t.page.keyboard.press('Escape');
    await t.page.mouse.click(5, 5);
    await t.page.waitForTimeout(300);
    assert.equal(await t.page.locator('#pg-n').count(), 1, 'الشاشة لسه موجودة');
    assert.ok(await t.page.locator('#app').evaluate((e) => e.classList.contains('hidden')), 'التطبيق مستخبي');
  } finally { await t.close(); }
});

test('auth:true (اتغيّرت كلمة المرور من جهاز تاني): رجوع لشاشة الدخول', async () => {
  let expired = false;
  const base = fakeServer({});
  const t = await openPage(srv.url, { [A]: (a, p) => base(a, p) }, { storage: { hrp_api: dep(A), hrp_token: JSON.stringify({ token: 't', user: HR({}) }) } });
  try {
    await t.page.locator('#app:not(.hidden)').waitFor();
    await t.page.context().route(/script\.google\.com/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, auth: true, error: 'انتهت الجلسة، سجّل الدخول من جديد' }) }));
    const msg = await t.page.evaluate(() => call('notifs', {}).then(() => 'ok', (e) => e.message));
    assert.match(msg, /الجلسة/);
    await t.page.locator('#login:not(.hidden)').waitFor({ timeout: 5000 });
    assert.equal(await t.page.evaluate(() => localStorage.getItem('hrp_token')), null);
  } finally { await t.close(); }
});
