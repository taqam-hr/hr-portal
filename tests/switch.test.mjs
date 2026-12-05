// بند 1: رابط ?c= ما يبدّلش السيرفر ولا يمسح الجلسة غير بعد ما المستخدم يشوف اسم الشركة ويوافق
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, openPage, fakeServer, dep } from './helpers.mjs';

const A = 'AKfycbA_current_company_deployment_0001', B = 'AKfycbB_other_company_deployment_99999';
const SESSION = JSON.stringify({ token: 'tok-A', user: { uid: '1', name: 'موظف', role: 'موظف', empId: '1' } });
let srv;
test.before(async () => { srv = await serve(); });
test.after(() => srv.close());

const servers = () => ({ [A]: fakeServer({ company: 'شركة الأمل' }), [B]: fakeServer({ company: 'شركة النور', companyEn: 'Al Noor Co.' }) });
const ls = (page, k) => page.evaluate((k) => localStorage.getItem(k), k);

test('رابط لسيرفر تاني بيظهر شاشة تأكيد باسم الشركة الجديدة ورقم السيرفر المختصر، والجلسة الحالية ما اتمسحتش', async () => {
  const t = await openPage(srv.url, servers(), { storage: { hrp_api: dep(A), hrp_token: SESSION }, query: '?c=' + B });
  try {
    await t.page.locator('#switch:not(.hidden) .sw-co').waitFor();
    assert.equal(await t.page.locator('.sw-co').textContent(), 'شركة النور');
    assert.equal(await t.page.locator('#sw-id').textContent(), 'AKfycb…_99999');
    assert.match(await t.page.locator('#sw-body').textContent(), /شركة الأمل/); // الشركة الحالية ظاهرة للمقارنة
    assert.equal(await ls(t.page, 'hrp_api'), dep(A));
    assert.equal(await ls(t.page, 'hrp_token'), SESSION);
    assert.ok(!t.calls.some((c) => c.id === B && c.action !== 'config'), 'ما يتبعتش للسيرفر الجديد غير config قبل الموافقة');
    assert.ok(!t.page.url().includes('?c='), 'الرابط اتشال من شريط العنوان');
  } finally { await t.close(); }
});

test('إلغاء: يفضل على السيرفر والجلسة الحاليين', async () => {
  const t = await openPage(srv.url, servers(), { storage: { hrp_api: dep(A), hrp_token: SESSION }, query: '?c=' + B });
  try {
    await t.page.locator('#switch:not(.hidden) .sw-co').waitFor();
    await t.page.click('#sw-no');
    await t.page.locator('#app:not(.hidden)').waitFor();
    assert.equal(await ls(t.page, 'hrp_api'), dep(A));
    assert.equal(await ls(t.page, 'hrp_token'), SESSION);
  } finally { await t.close(); }
});

test('موافقة: يتبدّل السيرفر ويتمسح الجلسة ويظهر تسجيل الدخول للشركة الجديدة', async () => {
  const t = await openPage(srv.url, servers(), { storage: { hrp_api: dep(A), hrp_token: SESSION }, query: '?c=' + B });
  try {
    await t.page.locator('#switch:not(.hidden) .sw-co').waitFor();
    await t.page.click('#sw-ok');
    await t.page.locator('#login:not(.hidden)').waitFor();
    assert.equal(await ls(t.page, 'hrp_api'), dep(B));
    assert.equal(await ls(t.page, 'hrp_token'), null);
    assert.equal((await t.page.locator('#lg-co').textContent()).trim(), 'شركة النور');
  } finally { await t.close(); }
});

test('رابط سيرفر مش شغّال: رسالة خطأ وزرار المتابعة مقفول ومفيش أي تغيير', async () => {
  const s = servers(); s[B] = () => ({ __error: 'عملية غير معروفة' });
  const t = await openPage(srv.url, s, { storage: { hrp_api: dep(A), hrp_token: SESSION }, query: '?c=' + B });
  try {
    await t.page.locator('#sw-body .err').waitFor();
    assert.ok(await t.page.locator('#sw-ok').isDisabled());
    assert.equal(await ls(t.page, 'hrp_api'), dep(A));
    assert.equal(await ls(t.page, 'hrp_token'), SESSION);
  } finally { await t.close(); }
});

test('اسم الشركة من السيرفر الجديد بيظهر كنص (مفيش XSS)', async () => {
  const s = servers(); s[B] = fakeServer({ company: '<img src=x onerror="window.__pwned=1">' });
  const t = await openPage(srv.url, s, { storage: { hrp_api: dep(A) }, query: '?c=' + B });
  try {
    await t.page.locator('#switch:not(.hidden) .sw-co').waitFor();
    assert.equal(await t.page.locator('.sw-co').textContent(), '<img src=x onerror="window.__pwned=1">');
    assert.equal(await t.page.locator('#sw-body img').count(), 0);
    assert.equal(await t.page.evaluate(() => window.__pwned), undefined);
  } finally { await t.close(); }
});

test('أول مرة على الجهاز (مفيش شركة محفوظة): برضه تأكيد قبل الربط', async () => {
  const t = await openPage(srv.url, servers(), { query: '?c=' + B });
  try {
    await t.page.locator('#switch:not(.hidden) .sw-co').waitFor();
    assert.equal(await ls(t.page, 'hrp_api'), null);
    await t.page.click('#sw-ok');
    await t.page.locator('#login:not(.hidden)').waitFor();
    assert.equal(await ls(t.page, 'hrp_api'), dep(B));
  } finally { await t.close(); }
});

test('نفس السيرفر المحفوظ في الرابط: من غير شاشة تأكيد والجلسة زي ما هي', async () => {
  const t = await openPage(srv.url, servers(), { storage: { hrp_api: dep(A), hrp_token: SESSION }, query: '?c=' + A });
  try {
    await t.page.locator('#app:not(.hidden)').waitFor();
    assert.ok(await t.page.locator('#switch').evaluate((e) => e.classList.contains('hidden')));
    assert.equal(await ls(t.page, 'hrp_token'), SESSION);
  } finally { await t.close(); }
});
