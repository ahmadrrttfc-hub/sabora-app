# سبورة — النسخة اللي بسيرفر (Supabase)

الحسابات والبيانات كلها على Supabase، فبتتفتح من أي موبايل أو جهاز بنفس الحساب.
الفيديوهات على Supabase Storage، ووظيفة `admin-users` هي اللي بتضيف وتحذف الحسابات.

## اللي متعمل فعلاً على المشروع
- مشروع Supabase: `sabora` (المنطقة: أوروبا، الخطة المجانية).
- `supabase/schema.fixed.sql` اتشغّل مرة واحدة في SQL Editor (نسخة آمنة تتشغّل أكتر من مرة).
- وظيفة `admin-users` اترفعت من الـ Dashboard، و **Verify JWT مقفول** (الكود بيتحقق من المستخدم بنفسه).
- `config.js` فيه رابط المشروع والمفتاح العام.
- حساب الإدارة: `ahmadrrttfc@gmail.com` (كلمة المرور في الـ Vault).
- "Confirm email" مقفول للتجربة. **قبل الإطلاق الحقيقي: رجّعه ON** من Authentication > Sign In / Providers.

## لو حبيت تعيد المشروع من الأول
1. مشروع جديد على supabase.com.
2. SQL Editor > الصق `supabase/schema.fixed.sql` > Run.
3. Edge Functions > Deploy a new function > الاسم `admin-users` > الصق `supabase/functions/admin-users/index.ts` > Deploy
   > Settings > اقفل "Verify JWT with legacy secret" > Save.
4. Authentication > Users > Add user (Auto confirm) بالإيميل اللي هيكون إدارة، وبعدين في SQL Editor:

       update public.profiles set role = 'admin', name = 'الإدارة'
       where id = (select id from auth.users where email = 'YOUR@EMAIL.COM');

5. Settings > API Keys > انسخ `sb_publishable_...` وحطه في `config.js` مع رابط المشروع.
6. Authentication > Sign In / Providers > اقفل "Confirm email" (للتجربة بس).
7. Authentication > URL Configuration > حط رابط الموقع في Site URL.
8. ارفع الملفات (ما عدا فولدر `supabase`) على GitHub Pages أو أي استضافة ثابتة.

## حدود الخطة المجانية
- الفيديو الواحد ٥٠ ميجا، والتخزين كله ١ جيجا.
- المشروع بيتوقف مؤقتاً بعد أسبوع من غير نشاط (أول ما تفتحه بيرجع).

## تحديث الموقع بعد أي تعديل
كل الصفحات بتستدعي `style.css` و `config.js` و `common.js` بـ `?v=...` في آخر اللينك، عشان المتصفح مايفضلش شغال بنسخة قديمة من الكاش.
**أي مرة ترفع تعديل، غيّر رقم النسخة في الخمس صفحات كلهم** (مثال: `?v=20261224-3`).

## مصدر الفيديو
كل حاجة عن الفيديو في ملف واحد: `video-sources.js`. كل مصدر (يوتيوب، درايف، ملف على التخزين) كائن مستقل فيه:
- `parse(raw)`: بيقرا اللينك اللي المدرس بيلزقه ويرجّع `{source, url, vertical}`.
- `render(v)`: بيرسم المشغل بتاع المصدر ده.

المشغلين بيشتغلوا بشكلهم القياسي: يوتيوب بـ `controls=1&rel=0`، ودرايف بمشغل درايف، ومفيش أي طبقة فوق الفيديو بتمنع الكليك.

**لإضافة مصدر جديد** (Cloudflare Stream، Bunny، …): ضيف كائن جديد في `SOURCES` بنفس الشكل، وحط اسمه في `LINK_ORDER` لو المفروض يتقري من لينك، وبعدها خزّن `videos.source = 'اسم المصدر'`. مش محتاج تلمس أي صفحة تانية.

## دور «الأدمن» (staff) — صلاحيات من الإدارة

الأدمن مش بيعمل حاجة من نفسه: **الإدارة** هي اللي بتعمله الإيميل والباسورد، وبتحدد له المدرسين،
وكل مدرس بتحدد له صلاحية **رفع الفيديوهات** و/أو **عمل الامتحانات**.

- صفحات الإدارة: `admin-staff.html` (قايمة الأدمنة) · `admin-staff-new.html` (إضافة) · `admin-staff-edit.html` (تعديل/إيقاف/حذف).
- صفحات الأدمن: `staff.html` (مدرسينه بس) · `staff-videos.html` · `staff-video-upload.html` · `staff-exams.html` · `staff-exam-new.html`.
- الأدمن بيدخل من نفس `index.html` بالإيميل والباسورد، وبيتحوّل على `staff.html` لوحده.
- الصلاحيات متحققة في **الداتابيز نفسها** (RLS + دوال `staff_can` / `staff_path_ok` / `staff_exam_*`)،
  مش إخفاء أزرار بس: مدرس مش متسجل للأدمن = مفيش وصول لا من الصفحة ولا من الـAPI، ولا حتى بروفايله بيظهر له.
- ترقية الداتابيز: `supabase-staff.sql` (آمنة تتشغّل أكتر من مرة، إضافية بالكامل).
- حساب الأدمن بيتعمل من صفحة الإدارة كحساب عادي، وبعدها `staff_promote` بتحوّله لدور `staff` وتحفظ صلاحياته في خطوة واحدة.
