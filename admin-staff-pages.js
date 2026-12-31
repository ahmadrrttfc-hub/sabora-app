/* admin-staff-pages.js: صفحات الإدارة لإدارة «الأدمنة» — الحساب والمدرسين والصلاحيات */

function staffGrantsOf(id){ return (D.grants||[]).filter(g=>g.s===id && g.active) }

function staffAccounts(u){
  const list=by('staff');
  const rows=list.map(s=>{
    const gs=staffGrantsOf(s.id);
    const lines=gs.map(g=>{const t=user(g.t);return t?`<div class="mute">• ${esc(t.name)} — ${g.videos?'يرفع فيديو':'من غير فيديوهات'} · ${g.exams?'يعمل امتحانات':'من غير امتحانات'}</div>`:''}).join('');
    return `<div class="card"><div class="row between">
        <div><h3>${esc(s.name)} ${s.suspended?'<span class="badge wait">موقوف</span>':'<span class="badge ok">شغال</span>'}</h3>
        <span class="mute" dir="ltr">${esc(s.email||'')}</span></div>
        <div class="row"><a class="btn" href="admin-staff-edit.html?id=${encodeURIComponent(s.id)}">تعديل</a></div></div>
      <div style="margin-top:8px">${lines||'<span class="mute">مفيش مدرسين متسجلين له</span>'}</div></div>`}).join('');
  return `<div class="row" style="margin-bottom:var(--sp-4)"><a class="btn p" href="admin-staff-new.html">+ إضافة أدمن</a><span class="mute">${list.length} أدمن</span></div>
    <div class="card"><h2>إيه اللي بيعمله الأدمن؟</h2><p class="mute">الأدمن مش بيعمل حاجة من نفسه: الإدارة هي اللي بتعمله الإيميل والباسورد، وبتحدد له المدرسين، وكل مدرس بتحدد له صلاحية رفع الفيديوهات و/أو عمل الامتحانات.</p></div>
    ${list.length?rows:'<div class="card"><p class="mute">مفيش أدمنة لسه. اضغط «+ إضافة أدمن».</p></div>'}`;
}

function staffForm(x){
  const edit=!!x;
  const gs=edit?staffGrantsOf(x.id):[];
  const gOf=id=>gs.find(g=>g.t===id)||{};
  const ts=by('teacher');
  return `<div class="card"><h2>${edit?'تعديل أدمن':'إضافة أدمن'}</h2>
  <form class="stack two" onsubmit="return false">
    <div class="field"><label for="sName">الاسم</label><input id="sName" maxlength="80" value="${edit?esc(x.name):''}" placeholder="اسم الأدمن"></div>
    <div class="field"><label for="sEmail">البريد الإلكتروني</label><input id="sEmail" type="email" dir="ltr" autocomplete="off" value="${edit?esc(x.email||''):''}" placeholder="name@example.com"></div>
    <div class="field wide"><label for="sPass">${edit?'كلمة مرور جديدة':'كلمة المرور'}</label><input id="sPass" type="password" autocomplete="new-password" placeholder="${edit?'سيبها فاضية لو مش هتغيّرها':'8 أحرف على الأقل'}"><span class="hint">8 أحرف على الأقل — سلّمها له بعد الإضافة.</span></div>
  </form>
  <h3 style="margin-top:18px">المدرسين والصلاحيات</h3>
  <p class="mute">علّم المدرس اللي الأدمن ده مسموح له، وحدد يعمل إيه: يرفع فيديو، أو يعمل امتحان. اللي مش معلّم عليه مش هيشوفه أصلاً.</p>
  ${ts.length?ts.map(t=>{const g=gOf(t.id);return `<div class="card" style="margin:8px 0;padding:12px">
      <label class="chk"><input type="checkbox" class="st-t" data-t="${t.id}" ${g.t?'checked':''}> <span>${esc(t.name)}${t.subject?' · '+esc(t.subject):''}</span></label>
      <div class="row" style="margin-inline-start:22px;margin-top:6px">
        <label class="chk"><input type="checkbox" class="st-v" data-t="${t.id}" ${g.videos?'checked':''}> <span>رفع فيديو</span></label>
        <label class="chk"><input type="checkbox" class="st-e" data-t="${t.id}" ${g.exams?'checked':''}> <span>امتحانات</span></label>
      </div></div>`}).join(''):'<p class="mute">مفيش مدرسين على المنصة لسه — ضيف مدرس الأول من «المدرسون».</p>'}
  <p class="err" id="sErr" role="alert"></p>
  <div class="row" style="margin-top:12px">
    <button type="button" class="p" data-a="sSave" data-id="${edit?x.id:''}">${edit?'حفظ التعديلات':'إضافة الأدمن'}</button>
    ${edit?`<button class="d" data-a="sDelete" data-id="${x.id}">${shown.del===x.id?'تأكيد الحذف':'حذف الحساب'}</button>`:''}
    <a class="back" href="admin-staff.html">إلغاء</a>
  </div>
  ${edit?`<div class="row" style="margin-top:10px"><button data-a="sSuspend" data-id="${x.id}" data-v="${x.suspended?'0':'1'}">${x.suspended?'رجّع الحساب شغال':'إيقاف الحساب'}</button>
    <span class="mute">${x.suspended?'الحساب موقوف: مش بيدخل ومش بيشوف حاجة.':'الإيقاف بيقفل الدخول والصلاحيات من غير ما يمسح حاجة.'}</span></div>`:''}
  </div>`}

function staffCollect(){
  return [...document.querySelectorAll('.st-t')].filter(c=>c.checked).map(c=>{
    const id=c.dataset.t;
    const v=document.querySelector('.st-v[data-t="'+id+'"]');
    const e=document.querySelector('.st-e[data-t="'+id+'"]');
    return {teacher_id:id,videos:!!(v&&v.checked),exams:!!(e&&e.checked)};
  });
}

const staffAdminActions={
  sSave:async({id})=>{const box=$('sErr');if(box)box.textContent='';
    const name=$('sName').value.trim(), email=$('sEmail').value.trim(), pass=$('sPass').value;
    const grants=staffCollect();
    try{
      if(!id){
        if(!name||!email||pass.length<8){if(box)box.textContent='اكتب الاسم والإيميل وكلمة مرور من 8 أحرف على الأقل';return false}
        await admin({action:'create',role:'student',name,email,password:pass});
        try{await ok(sb.rpc('staff_promote',{p_email:email,p_grants:grants}))}
        catch(e){throw new Error('اتعمل الحساب بس مش اتحوّل لأدمن: '+(e.message||e)+' — امسح الحساب من «الطلاب» وجرّب تاني')}
      }else{
        await admin({action:'update',id,name,email,password:pass||''});
        await ok(sb.rpc('staff_set_grants',{p_staff:id,p_grants:grants}));
      }
      location.href='admin-staff.html?ok=1';return false
    }catch(e){if(box)box.textContent=(e&&e.message)||'حصل خطأ';toast('لم يتم الحفظ — شوف الرسالة',7000);return false}},
  sSuspend:async({id,v})=>{await ok(sb.rpc('staff_suspend',{p_id:id,p_on:v==='1'}));
    toast(v==='1'?'تم إيقاف الحساب':'الحساب رجع شغال',6000)},
  sDelete:async({id},u,render)=>{if(shown.del!==id){shown={del:id};render();return false}
    const {error}=await sb.rpc('admin_delete_user',{p_id:id});
    if(error)throw new Error(arErr(error.message));
    shown={};toast('تم حذف الحساب',6000);setTimeout(()=>{location.href='admin-staff.html'},700);return false}
};
