/* announcements.js — إعلانات المنصة: بانر في الصفحة الرئيسية + صفحة إدارة كاملة
   الجدول والصلاحيات في supabase-announcements.sql:
   الإدارة بس بتكتب/تعدّل/تحذف، والقراءة حسب الجمهور والدور — بالـRLS في الداتابيز نفسها. */

const ANN_AUD = { students: 'الطلاب', teachers: 'المدرسين', all: 'الكل' };
const ANN_KEY = 'hessa-ann-dismissed';

/* ===== الستايل من هنا، عشان مانلمسش style.css ===== */
(function annStyle() {
  if (document.getElementById('annStyle')) return;
  const s = document.createElement('style');
  s.id = 'annStyle';
  s.textContent = `
.annwrap{display:grid;gap:12px;margin-bottom:var(--sp-4)}
.ann-banner{display:flex;gap:14px;align-items:flex-start;padding:14px 16px;margin:0;
  border:1px solid rgba(34,201,138,.38);border-radius:var(--r-lg);
  background:linear-gradient(180deg,rgba(34,201,138,.13),rgba(34,201,138,.02)),var(--surface);
  box-shadow:var(--shadow-sm)}
.ann-banner .ann-img{flex:none;width:92px;height:92px;object-fit:cover;border-radius:14px;border:1px solid var(--line)}
.ann-body{flex:1 1 auto;min-width:0}
.ann-head{display:flex;align-items:flex-start;gap:8px;justify-content:space-between}
.ann-title{margin:0;font-size:calc(var(--fs-md) + 1px);line-height:1.5;color:var(--ink);overflow-wrap:anywhere}
.ann-text{margin:4px 0 0;color:var(--ink-2);font-size:var(--fs-sm);line-height:1.8;white-space:pre-line;overflow-wrap:anywhere}
.ann-link{display:inline-flex;align-items:center;gap:6px;margin-top:10px;min-height:40px;padding:8px 16px;
  border-radius:var(--r-pill);background:var(--brand);color:#04140f;font-weight:800;text-decoration:none;
  font-size:var(--fs-sm)}
.ann-link:hover{background:var(--brand-strong);color:#04140f}
.ann-x{flex:none;width:34px;height:34px;min-height:34px;padding:0;border-radius:50%;line-height:1;
  font-size:19px;font-weight:700;color:var(--ink-3);background:var(--surface-2);border:1px solid var(--line)}
.ann-x:hover{color:var(--ink);border-color:var(--line-strong)}
.ann-row{padding:14px 0;border-top:1px solid var(--line)}
.ann-row:first-of-type{border-top:0;padding-top:0}
.ann-row .ann-title{font-size:var(--fs-md)}
.ann-tag{display:inline-flex;align-items:center;gap:5px;font-size:var(--fs-xs);font-weight:800;
  color:var(--ink-2);background:var(--surface-2);border:1px solid var(--line);border-radius:999px;padding:3px 10px;
  white-space:nowrap}
.ann-thumb{width:64px;height:64px;object-fit:cover;border-radius:12px;border:1px solid var(--line);flex:none}
.ann-prev{width:100%;max-width:320px;border-radius:14px;border:1px solid var(--line);display:block;margin-top:8px}
.ann-note{margin:0 0 var(--sp-3);color:var(--ink-3);font-size:var(--fs-xs);line-height:1.7}
@media(max-width:600px){
  .ann-banner{flex-direction:column}
  .ann-banner .ann-img{width:100%;height:auto;max-height:190px}
  .ann-row .row.between{align-items:flex-start}
}`;
  document.head.appendChild(s);
})();

/* ===== أدوات ===== */
const annDate = v => v ? new Date(v).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : '';
function annDismissed() { try { return new Set(JSON.parse(localStorage.getItem(ANN_KEY + ':' + me) || '[]')) } catch (e) { return new Set() } }
function annDismissedSave(s) { try { localStorage.setItem(ANN_KEY + ':' + me, JSON.stringify([...s])) } catch (e) {} }

/* الإعلان ظاهر دلوقتي؟ مفعّل + جوه الفترة. الجمهور بيتفلتر في الداتابيز بالـRLS */
function annLive(a) {
  if (!a || a.active === false) return false;
  const t = Date.now();
  if (a.starts_at && new Date(a.starts_at).getTime() > t) return false;
  if (a.ends_at && new Date(a.ends_at).getTime() < t) return false;
  return true;
}
function annStatus(a) {
  if (a.active === false) return ['موقوف', 'wait'];
  if (a.ends_at && new Date(a.ends_at).getTime() < Date.now()) return ['انتهى', 'wait'];
  if (a.starts_at && new Date(a.starts_at).getTime() > Date.now()) return ['مجدول', 'wait'];
  return ['ظاهر دلوقتي', 'ok'];
}
/* الجمهور: نفس منطق الـRLS في الداتابيز (الإدارة بتشوف الكل في صفحة الإدارة،
   لكن البانر عندها بيبقى لإعلانات «الكل» بس لأنها مش جمهور) */
function annAudienceOk(a) {
  const r = ((typeof user === 'function' ? user(me) : null) || {}).role || '';
  const aud = a.audience || 'all';
  if (aud === 'all') return true;
  if (r === 'admin') return false;
  if (aud === 'teachers') return r === 'teacher' || r === 'staff';
  return r === 'student';
}
/* اللي المفروض يظهر لليوزر الحالي (بعد شيل اللي قفله) */
function annForMe() {
  const dis = annDismissed();
  return (D.ann || []).filter(a => annLive(a) && annAudienceOk(a) && !dis.has(a.id));
}

/* ===== البانر في الصفحة الرئيسية ===== */
function annBanner(u) {
  const list = annForMe();
  if (!list.length) return '';
  return `<div class="annwrap">${list.map(a => `<div class="card ann-banner" data-ann="${esc(a.id)}" role="status">
    ${a.image_url ? `<img class="ann-img" src="${esc(a.image_url)}" alt="" loading="lazy">` : ''}
    <div class="ann-body">
      <div class="ann-head">
        <h3 class="ann-title">${esc(a.title)}</h3>
        <button class="ann-x" data-a="annDismiss" data-id="${esc(a.id)}" aria-label="إغلاق الإعلان" title="إغلاق">×</button>
      </div>
      <p class="ann-text">${esc(a.body)}</p>
      ${a.link_url ? `<a class="ann-link" href="${esc(a.link_url)}" target="_blank" rel="noopener">افتح اللينك ↗</a>` : ''}
    </div>
  </div>`).join('')}</div>`;
}

/* ===== صفحة الإدارة: قايمة الإعلانات ===== */
function annAdminPage() {
  const list = [...(D.ann || [])].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const liveN = list.filter(annLive).length;
  return `<div class="row" style="margin-bottom:var(--sp-4)">
    <a class="btn p" href="admin-announcement-new.html">+ إعلان جديد</a>
    <span class="mute">${list.length} إعلان · ${liveN} ظاهر دلوقتي</span></div>
  <div class="card"><h2>الإعلانات</h2>
    <p class="ann-note">الإعلان بيظهر بانر في الصفحة الرئيسية للجمهور اللي تختاره بس، والمستخدم يقدر يقفله من عنده.
      الإيقاف بيشيله على طول من غير ما يتمسح.</p>
    ${list.length ? list.map(annRow).join('') : '<p class="mute">مفيش إعلانات لسه — اضغط «إعلان جديد».</p>'}
  </div>`;
}
function annRow(a) {
  const [st, cls] = annStatus(a);
  const when = (a.starts_at || a.ends_at)
    ? `من ${a.starts_at ? annDate(a.starts_at) : 'النهاردة'} لحد ${a.ends_at ? annDate(a.ends_at) : 'ما يتوقف'}`
    : 'من غير تاريخ بداية ونهاية';
  return `<div class="ann-row">
    <div class="row between">
      <div class="row" style="min-width:0">
        ${a.image_url ? `<img class="ann-thumb" src="${esc(a.image_url)}" alt="" loading="lazy">` : ''}
        <div style="min-width:0">
          <h3 class="ann-title">${esc(a.title)}</h3>
          <div class="row" style="margin-top:6px">
            <span class="badge ${cls}">${st}</span>
            <span class="ann-tag">${esc(ANN_AUD[a.audience] || 'الكل')}</span>
          </div>
        </div>
      </div>
      <div class="row">
        <a class="btn" href="admin-announcement-new.html?id=${encodeURIComponent(a.id)}">تعديل</a>
        <button data-a="annToggle" data-id="${esc(a.id)}" data-v="${a.active === false ? '1' : '0'}">${a.active === false ? 'تفعيل' : 'إيقاف'}</button>
        <button class="d" data-a="annDelete" data-id="${esc(a.id)}">${shown.del === a.id ? 'تأكيد الحذف' : 'حذف'}</button>
      </div>
    </div>
    <p class="ann-text" style="margin-top:8px">${esc(a.body)}</p>
    <div class="mute" style="margin-top:6px">${when}</div>
  </div>`;
}

/* ===== صفحة الإضافة/التعديل ===== */
function annToLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function annForm() {
  const id = new URLSearchParams(location.search).get('id');
  const a = id ? (D.ann || []).find(x => x.id === id) : null;
  if (id && !a) return `<div class="card"><p class="mute">الإعلان مش موجود أو اتحذف.</p><a class="back" href="admin-announcements.html">رجوع للإعلانات</a></div>`;
  const aud = a ? a.audience : 'all';
  const audOpts = Object.keys(ANN_AUD).map(k => `<option value="${k}"${k === aud ? ' selected' : ''}>${ANN_AUD[k]}</option>`).join('');
  return `<div class="card"><h2>${a ? 'تعديل إعلان' : 'إعلان جديد'}</h2>
  <form class="stack two" onsubmit="return false">
    <input type="hidden" id="annId" value="${a ? esc(a.id) : ''}">
    <input type="hidden" id="annImgUrl" value="${a && a.image_url ? esc(a.image_url) : ''}">
    <div class="field wide"><label for="annTitle">العنوان</label>
      <input id="annTitle" maxlength="120" value="${a ? esc(a.title) : ''}" placeholder="مثال: امتحان الرياضيات يوم الخميس"></div>
    <div class="field wide"><label for="annBody">النص</label>
      <textarea id="annBody" rows="4" maxlength="2000" placeholder="اكتب التفاصيل اللي عايز الطلاب أو المدرسين يعرفوها">${a ? esc(a.body) : ''}</textarea></div>
    <div class="field"><label for="annAudience">مين يشوفه</label>
      <select id="annAudience">${audOpts}</select>
      <span class="hint">الطلاب بس، المدرسين بس، أو الكل.</span></div>
    <div class="field"><label for="annLink">لينك (اختياري)</label>
      <input id="annLink" dir="ltr" maxlength="500" value="${a && a.link_url ? esc(a.link_url) : ''}" placeholder="https://...">
      <span class="hint">لو حطيته بيظهر زرار «افتح اللينك» جوه البانر.</span></div>
    <div class="field wide"><label for="annImg">صورة (اختياري)</label>
      <div class="row"><button type="button" class="btn" data-a="annPick">اختار صورة</button>
        <button type="button" class="btn" data-a="annClearImg">شيل الصورة</button>
        <span class="mute">بتتصغّر ١٢٠٠ بكسل أوتوماتيك.</span></div>
      <input id="annImg" type="file" accept="image/*" hidden onchange="return annUpload(this)">
      <img id="annPrev" class="ann-prev" alt="" ${a && a.image_url ? `src="${esc(a.image_url)}"` : 'hidden'}></div>
    <div class="field"><label for="annFrom">يبدأ من (اختياري)</label><input id="annFrom" type="datetime-local" value="${a ? annToLocal(a.starts_at) : ''}"></div>
    <div class="field"><label for="annTo">ينتهي في (اختياري)</label><input id="annTo" type="datetime-local" value="${a ? annToLocal(a.ends_at) : ''}"></div>
    <div class="field wide"><label class="chk"><input id="annActive" type="checkbox" ${!a || a.active !== false ? 'checked' : ''}> <span>مفعّل — يظهر في الصفحة الرئيسية</span></label></div>
    <p class="err wide" id="annErr" role="alert"></p>
    <div class="row wide"><button type="button" class="p" data-a="annSave">${a ? 'حفظ التعديلات' : 'حفظ الإعلان'}</button>
      <a class="back" href="admin-announcements.html">إلغاء</a></div>
  </form></div>`;
}

/* رفع صورة الإعلان (بكت announcements) */
async function annUpload(el) {
  const f = el && el.files && el.files[0];
  if (!f) return false;
  if (!/^image\//.test(f.type || '')) { toast('اختار صورة'); return false }
  try {
    const bmp = await createImageBitmap(f);
    const sc = Math.min(1, 1200 / bmp.width);
    const w = Math.max(1, Math.round(bmp.width * sc)), h = Math.max(1, Math.round(bmp.height * sc));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    const path = 'ann-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.jpg';
    await ok(sb.storage.from('announcements').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
    const { data } = sb.storage.from('announcements').getPublicUrl(path);
    const hid = $('annImgUrl'); if (hid) hid.value = data.publicUrl;
    const pv = $('annPrev'); if (pv) { pv.src = data.publicUrl; pv.hidden = false }
    toast('تم رفع الصورة', 4000);
  } catch (x) { toast('تعذر رفع الصورة: ' + ((x && x.message) || x), 7000) }
  return false;
}

/* ===== الأكشنز ===== */
const annActions = {
  annDismiss: ({ id }) => {
    const s = annDismissed(); s.add(id); annDismissedSave(s);
    const el = document.querySelector('.ann-banner[data-ann="' + id + '"]');
    const wrap = el && el.parentElement;
    if (el) el.remove();
    if (wrap && !wrap.children.length) wrap.remove();
    return false;
  },
  annToggle: async ({ id, v }) => {
    await ok(sb.from('announcements').update({ active: v === '1' }).eq('id', id));
    toast(v === '1' ? 'تم تفعيل الإعلان' : 'تم إيقاف الإعلان — اختفى من الصفحة الرئيسية', 5000);
  },
  annDelete: async ({ id }, u, render) => {
    if (shown.del !== id) { shown = { del: id }; render(); return false }
    await ok(sb.from('announcements').delete().eq('id', id));
    shown = {}; toast('تم حذف الإعلان', 5000);
  },
  annPick: () => { const el = $('annImg'); if (el) el.click(); return false },
  annClearImg: () => {
    const hid = $('annImgUrl'); if (hid) hid.value = '';
    const pv = $('annPrev'); if (pv) { pv.hidden = true; pv.removeAttribute('src') }
    const el = $('annImg'); if (el) el.value = '';
    return false;
  },
  annSave: async () => {
    const box = $('annErr'); if (box) box.textContent = '';
    const val = i => { const el = $(i); return el ? el.value.trim() : '' };
    const fail = m => { if (box) box.textContent = m; toast(m, 6000); return false };
    const id = val('annId'), title = val('annTitle'), body = val('annBody');
    const link = val('annLink'), img = val('annImgUrl'), aud = val('annAudience') || 'all';
    const active = !!($('annActive') && $('annActive').checked);
    if (!title) return fail('اكتب عنوان الإعلان');
    if (!body) return fail('اكتب نص الإعلان');
    if (link && !/^https?:\/\//i.test(link)) return fail('اللينك لازم يبدأ بـ https://');
    if (img && !/^https?:\/\//i.test(img)) return fail('الصورة مش مظبوطة — ارفعها تاني');
    const iso = v => v ? new Date(v).toISOString() : null;
    const s = iso(val('annFrom')), e = iso(val('annTo'));
    if (s && e && new Date(e) <= new Date(s)) return fail('تاريخ النهاية لازم يكون بعد البداية');
    const row = { title, body, audience: aud, active, image_url: img || null, link_url: link || null, starts_at: s, ends_at: e };
    if (id) await ok(sb.from('announcements').update(row).eq('id', id));
    else await ok(sb.from('announcements').insert(row));
    location.href = 'admin-announcements.html?ok=' + (id ? 'edit' : 'add');
    return false;
  }
};
