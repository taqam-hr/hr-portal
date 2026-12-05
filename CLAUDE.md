# طاقم — بوابة الموارد البشرية (PWA)

مشروع «طاقم»: نظام موارد بشرية للشركات السعودية الصغيرة. المستودع ده هو البوابة فقط.
- الموقع المنشور: https://taqam-hr.github.io/hr-portal/
- المستودع: https://github.com/taqam-hr/hr-portal

## قواعد الشغل
- **الرفع على `main` مباشرة دايماً** (GitHub Pages بينشر من main). مفيش فروع.
- **مع كل تعديل في البوابة زوّد رقم الكاش في `sw.js`** (`const CACHE = 'hrp-vNN'`).
- الكلام مع المستخدم **بالمصري، خطوة خطوة، وبروابط مباشرة**.

## الاختبارات
- `node --test tests/*.test.mjs` (بتستخدم Playwright المتثبّت، وسيرفرات Apps Script وهمية — مفيش اتصال حقيقي).
- مكتبات الـ CDN (Leaflet وxlsx) من jsDelivr ببصمات SRI محسوبة من حزم npm. للتحقق: `npm pack leaflet@1.9.4 xlsx@0.18.5` وفك الحزم في فولدر، وبعدين `NPM_PKG_DIR=<الفولدر> node --test tests/*.test.mjs`، أو `CHECK_CDN=1` للتحقق من الـ CDN نفسه (محتاج إنترنت).

## البناء
- `index.html` بيتولد من `Index.html` بتاع Apps Script عن طريق `build.py`. شاشة الإعداد وشاشة تأكيد الشركة (`?c=`) ودالة `call` موجودين في `build.py` نفسه — أي تعديل فيهم يتعمل في الاتنين
  (السكربت بيقرأ `/home/user/hr-portal/Index.html`).
- ملفات المصدر على درايف المالك — اطلبها منه. (`Index.html` و `Code.gs`)
- المكتبة المركزية **Taqam** على Apps Script — النسخة 5.

