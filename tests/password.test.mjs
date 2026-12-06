// 2.3.2: شاشة «أنشئ كلمة مرور» عند أول دخول (pwGate) + رسالة «نسيت كلمة المرور» بعد الدخول برمز البريد.
// الاتنين بيظهروا بس لما السيرفر يبعت mustPw / otp — من غيرهم البوابة شغالة زي الأول.
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, openPage, fakeServer, dep } from './helpers.mjs';

const A = 'AKfycbA_current_company_deployment_0001';
const user = (extra) => ({ uid: '1', name: 'موظف', role: 'موظف', empId: '1', ...extra });
let srv;
test.before(async () => { srv = await serve(); });
test.after(() => srv.close());

test('mustPw: شاشة إنشاء كلمة مرور قبل أي حاجة، وبعد الحفظ التطبيق يفتح', async () => {
  const base = fakeServer({});
  let sent = null;
  const server = (a, p) => { if (a === 'setPw') { sent = p; return { user: user({}) }; } return base(a, p); };
  const t = await openPage(srv.url, { [A]: server }, { storage: { hrp_api: dep(A), hrp_token: JSON.stringify({ token: 't', user: user({ mustPw: true }) }) } });
  try {
    await t.page.locator('#pg-n').waitFor();
    assert.ok(await t.page.locator('#app').evaluate((e) => e.classList.contains('hidden')), 'التطبيق مستخبي');
    assert.equal(await t.page.locator('.ov .md-x').count(), 0, 'مفيش زرار إغلاق');
    await t.page.fill('#pg-n', '123'); await t.page.click('#pg-ok');
    assert.match(await t.page.locator('#pg-e').textContent(), /6/);
    await t.page.fill('#pg-n', 'Abc12345'); await t.page.fill('#pg-n2', 'Abc12346'); await t.page.click('#pg-ok');
    assert.match(await t.page.locator('#pg-e').textContent(), /متطابقتين/);
    assert.equal(sent, null, 'ما اتبعتش حاجة للسيرفر قبل ما البيانات تبقى صح');
    await t.page.fill('#pg-n2', 'Abc12345'); await t.page.click('#pg-ok');
    await t.page.locator('#app:not(.hidden)').waitFor();
    assert.deepEqual(sent, { pin: 'Abc12345' });
    const saved = JSON.parse(await t.page.evaluate(() => localStorage.getItem('hrp_token')));
    assert.equal(saved.user.mustPw, undefined);
  } finally { await t.close(); }
});

test('من غير mustPw: مفيش شاشة كلمة مرور', async () => {
  const t = await openPage(srv.url, { [A]: fakeServer({}) }, { storage: { hrp_api: dep(A), hrp_token: JSON.stringify({ token: 't', user: user({}) }) } });
  try {
    await t.page.locator('#app:not(.hidden)').waitFor();
    assert.equal(await t.page.locator('#pg-n').count(), 0);
  } finally { await t.close(); }
});

async function loginByEmail(otp) {
  const base = fakeServer({});
  const server = (a, p) => {
    if (a === 'loginStart') return { sentTo: 'e***@x.com' };
    if (a === 'loginVerify') return { token: 't', user: user(otp ? { otp: Date.now() } : {}) };
    return base(a, p);
  };
  const t = await openPage(srv.url, { [A]: server }, { storage: { hrp_api: dep(A) } });
  await t.page.locator('#login:not(.hidden)').waitFor();
  await t.page.fill('#lg-uid', '1');
  await t.page.click('#lg-send');
  await t.page.locator('#lg-s2:not(.hidden)').waitFor();
  await t.page.fill('#lg-code', '123456');
  await t.page.locator('#app:not(.hidden)').waitFor();
  return t;
}

test('الدخول برمز البريد (otp): بتظهر رسالة «نسيت كلمة المرور؟»، وخانة كلمة المرور الحالية بتستخبى', async () => {
  const t = await loginByEmail(true);
  try {
    await t.page.getByText('نسيت كلمة المرور؟', { exact: false }).waitFor({ timeout: 5000 });
    // شاشة تغيير كلمة المرور: خانة «كلمة المرور الحالية» مستخبية خلال 30 دقيقة من الدخول بالرمز
    await t.page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<button id="pin-change">x</button>'; document.body.appendChild(d); bindPin(d); d.querySelector('#pin-change').click(); });
    await t.page.locator('#cp-o').waitFor({ state: 'attached' });
    assert.equal(await t.page.locator('#cp-o').evaluate((e) => getComputedStyle(e.closest('.field')).display), 'none');
  } finally { await t.close(); }
});

test('الدخول برمز البريد من غير otp: مفيش رسالة', async () => {
  const t = await loginByEmail(false);
  try {
    await t.page.waitForTimeout(2000);
    assert.equal(await t.page.getByText('نسيت كلمة المرور؟', { exact: false }).count(), 0);
  } finally { await t.close(); }
});
