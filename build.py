# يبني index.html (نسخة GitHub Pages) من Index.html الخاص بـ Apps Script
import re, sys
src = open('/home/user/hr-portal/Index.html', encoding='utf8').read()
def rep(a, b, s):
    assert s.count(a) == 1, a[:60]
    return s.replace(a, b)

s = src
s = rep('<base target="_top">', '''<meta name="theme-color" content="#0f766e">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="بوابة HR">
<title>بوابة الموارد البشرية</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">''', s)

# الاتصال: fetch بدل google.script.run
s = re.sub(r"function call\(action, payload\)\{.*?\n\}\n", lambda m: '''var API_KEY='hrp_api';
function apiUrl(){ return lsGet(API_KEY); }
/* إعادة المحاولة تلقائياً لما السيرفر يكون مشغول (ضغط عالي): «busy» آمنة دايماً لأن العملية ما اتنفذتش،
   وأخطاء الشبكة/500 بنعيدها للقراءة بس (مش لعمليات الحفظ عشان ما تتكررش). */
var CALL_WRITE_RE=/save|submit|punch|decide|cancel|request|ack|add|del|approve|set|send|import|upload|reply|grievance|object|fix|change|create|issue|run|lock|close|reset/i;
function callWait(n){ return new Promise(function(r){ setTimeout(r, 1200*Math.pow(2,n)+Math.random()*1500); }); }
function call(action, payload, _n){
  var url=apiUrl(), n=_n||0;
  if (!url) { showSetup(); return Promise.reject(new Error('لم يُحدَّد رابط الاتصال بعد')); }
  var retry=function(e){ if (n<3) return callWait(n).then(function(){ return call(action, payload, n+1); }); throw e; };
  return fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({token:S.token,action:action,payload:payload||{}}),redirect:'follow'})
    .then(function(r){ if (!r.ok) { var er=new Error('السيرفر رد بخطأ ('+r.status+')'); er.http=r.status; throw er; } return r.text(); })
    .then(function(t){ var res; try { res=JSON.parse(t); } catch(e){ var er=new Error('هذا الرابط ليس رابط البوابة، أو أن الكود يحتاج إلى تحديث (doPost).'); er.html=1; throw er; }
      if (res.auth) { logout(true); throw new Error(res.error); }
      if (res.busy) { var eb=new Error(res.error||'النظام مشغول'); eb.busy=1; throw eb; }
      if (!res.ok) throw new Error(res.error||'خطأ');
      return res.data; })
    .catch(function(e){
      var readOnly=!CALL_WRITE_RE.test(action);
      if (e.busy || ((e instanceof TypeError || e.http>=500 || (e.html && n>0)) && readOnly)) return retry(e);
      if (e instanceof TypeError) throw new Error('تعذّر الاتصال. تأكد من اتصال الإنترنت، ومن أن رابط التطبيق صحيح ومنشور لـ «أي شخص».'); throw e; });
}
''', s, count=1, flags=re.S)
assert 'fetch(url' in s

# شاشة إعداد رابط الاتصال
s = rep('<div id="login" class="login hidden">', '''<div id="setup" class="login hidden">
  <div class="box">
    <div id="su-lang"></div>
    <div class="logo">⚙</div>
    <h1>ربط التطبيق</h1>
    <div class="sub">مرة واحدة فقط — الصق رابط تطبيق الويب الخاص بشركتك</div>
    <div id="su-err" class="err hidden"></div>
    <div class="field"><label for="su-url">رابط التطبيق (المنتهي بـ ‎/exec)</label>
      <input id="su-url" class="inp" dir="ltr" placeholder="https://script.google.com/macros/s/.../exec"></div>
    <button class="btn primary block" id="su-go">ربط</button>
    <p class="note">تحصل على هذا الرابط من الموارد البشرية، أو افتح البوابة من الرابط المرسل إليك وسترتبط تلقائياً.</p>
  </div>
</div>

<div id="login" class="login hidden">''', s)
s = rep('<p class="note">ليس لديك رمز أو نسيته؟ <button class="link" id="lg-send">أرسل لي رمزاً على البريد</button></p>',
        '<p class="note">ليس لديك رمز أو نسيته؟ <button class="link" id="lg-send">أرسل لي رمزاً على البريد</button></p>\n      <p class="note" style="margin-top:18px"><button class="link" id="lg-reset" style="color:var(--muted)">تغيير الشركة / رابط الاتصال</button></p>', s)

# البداية: قراءة الرابط من ?c= أو ?api= أو التخزين
s = re.sub(r"\(function init\(\)\{.*?\}\)\(\);", lambda m: '''function normApi(v){
  v=String(v||'').trim(); if (!v) return '';
  if (/^AKfyc[\\w-]+$/.test(v)) return 'https://script.google.com/macros/s/'+v+'/exec';
  var m=v.match(/^https:\\/\\/script\\.google\\.com\\/(?:a\\/[^\\/]+\\/)?macros\\/s\\/([\\w-]+)\\/(?:exec|dev)/);
  return m ? 'https://script.google.com/macros/s/'+m[1]+'/exec' : '';
}
function showSetup(msg){
  ['login','app'].forEach(function(i){ $(i).classList.add('hidden'); }); $('setup').classList.remove('hidden');
  var e=$('su-err'); if (msg){ e.textContent=msg; e.classList.remove('hidden'); } else e.classList.add('hidden');
}
function boot(){
  call('config').then(function(c){
    applyCfg(c); $('setup').classList.add('hidden');
    var saved=lsGet(LS_KEY);
    if (saved) { try { var r=JSON.parse(saved); S.token=r.token; S.user=r.user; startApp(); return; } catch(e){} }
    showLogin();
  }).catch(function(e){ showSetup(e.message); });
}
$('su-go').onclick=function(){
  var u=normApi($('su-url').value); if (!u) { showSetup('الرابط غير صحيح. يجب أن يكون رابط تطبيق ويب من script.google.com وينتهي بـ ‎/exec'); return; }
  lsSet(API_KEY,u); lsSet(LS_KEY,null); S.token=null; boot();
};
$('lg-reset').onclick=function(){ if (!confirm('سيُفصل التطبيق عن الشركة الحالية. هل أنت متأكد؟')) return; lsSet(API_KEY,null); lsSet(LS_KEY,null); S.token=null; showSetup(); };
(function init(){
  var q=new URLSearchParams(location.search), p=normApi(q.get('c')||q.get('api'));
  if (p) { if (p!==lsGet(API_KEY)) { lsSet(API_KEY,p); lsSet(LS_KEY,null); } try { history.replaceState(null,'',location.pathname+location.hash); } catch(e){} }
  if (!apiUrl()) { showSetup(); } else boot();
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(function(){}); }
})();''', s, count=1, flags=re.S)
assert 'function boot()' in s
# history.replaceState في go() بيمسح الـ query — تمام. كمان شيل أي "<?"
assert '<?' not in s
open('index.html','w',encoding='utf8').write(s)
print('ok', len(s))
