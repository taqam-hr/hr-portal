// بند 3: تنبيه أصفر لـ HR جوه التطبيق لما «وضع التجربة» يكون شغّال
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, openPage, fakeServer, dep } from './helpers.mjs';

const A = 'AKfycbA_current_company_deployment_0001';
const sess = (role) => JSON.stringify({ token: 't', user: { uid: '1', name: 'س', role, empId: role === 'موظف' ? '1' : '' } });
let srv;
test.before(async () => { srv = await serve(); });
test.after(() => srv.close());

async function open(role, testMode) {
  const t = await openPage(srv.url, { [A]: fakeServer({ test: testMode }) }, { storage: { hrp_api: dep(A), hrp_token: sess(role) } });
  await t.page.locator('#app:not(.hidden)').waitFor();
  return t;
}
const visible = (t, sel) => t.page.locator(sel).evaluate((e) => !e.classList.contains('hidden') && getComputedStyle(e).display !== 'none');

test('HR + وضع التجربة: تنبيه أصفر ظاهر فيه زرار الإعدادات', async () => {
  const t = await open('HR', true);
  try {
    assert.ok(await visible(t, '#hr-testbar'));
    assert.equal(await t.page.locator('#hr-testbar').evaluate((e) => getComputedStyle(e).backgroundColor), 'rgb(254, 240, 138)');
    assert.match(await t.page.locator('#hr-testbar').textContent(), /وضع التجربة مفعّل/);
    assert.equal(await t.page.locator('#hr-testbar-go').count(), 1);
    assert.ok(!(await visible(t, '#testbar')), 'الشريط الرفيع القديم مستخبي لـ HR');
  } finally { await t.close(); }
});

test('HR + التجربة مقفولة: مفيش تنبيه', async () => {
  const t = await open('HR', false);
  try { assert.ok(!(await visible(t, '#hr-testbar'))); assert.ok(!(await visible(t, '#testbar'))); } finally { await t.close(); }
});

test('موظف + وضع التجربة: مفيش تنبيه HR، الشريط الرفيع بس', async () => {
  const t = await open('موظف', true);
  try { assert.ok(!(await visible(t, '#hr-testbar'))); assert.ok(await visible(t, '#testbar')); } finally { await t.close(); }
});

test('تسجيل الخروج بيخفي تنبيه HR', async () => {
  const t = await open('HR', true);
  try {
    await t.page.evaluate(() => logout(true));
    assert.ok(!(await visible(t, '#hr-testbar')));
  } finally { await t.close(); }
});
