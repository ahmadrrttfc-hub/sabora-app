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
