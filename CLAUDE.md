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
- `CHECK_CDN=1 node --test tests/*.test.mjs` بيتأكد إن بصمات SRI مطابقة لملفات cdnjs (محتاج إنترنت).

## البناء
- `index.html` بيتولد من `Index.html` بتاع Apps Script عن طريق `build.py`. شاشة الإعداد وشاشة تأكيد الشركة (`?c=`) ودالة `call` موجودين في `build.py` نفسه — أي تعديل فيهم يتعمل في الاتنين
  (السكربت بيقرأ `/home/user/hr-portal/Index.html`).
- ملفات المصدر على درايف المالك — اطلبها منه. (`Index.html` و `Code.gs`)
- المكتبة المركزية **Taqam** على Apps Script — النسخة 5.

