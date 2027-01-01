/* صفحات الإدارة: الرئيسية + الإحصائيات + المدرسون + الطلاب + صفحات الفورم */
function adminHome(u){
  return `<div class="grid">${sumCard('admin-students.html','الطلاب',by('student').length)}
${sumCard('admin-teachers.html','المدرسون',by('teacher').length)}
${sumCard('admin-stats.html','الاشتراكات',D.subs.length,'عدد الاشتراكات النشطة')}
${sumCard('admin-staff.html','الأدمنة',by('staff').length,'حسابات بصلاحيات من الإدارة')}
${sumCard('admin-announcements.html','الإعلانات',(D.ann||[]).filter(a=>typeof annLive==='function'?annLive(a):a.active!==false).length,'بانر ظاهر دلوقتي للطلاب/المدرسين/الكل')}</div>` + home(u);
}


/* ===== قوائم المدرسين (للإدارة): كل مدرس وطلابه بالصفوف وحالة الفيديوهات ===== */
function teacherLists(){
  const ts=by('teacher');
  if(!ts.length) return '<p class="mute">مفيش مدرسين.</p>';
  return ts.map(t=>{
    const rows=D.subs.filter(s=>s.t===t.id);
    const uOf=s=>user(s.s)||{name:'—'};
    const row=s=>{const u=uOf(s);return `<div class="srow"><div class="row">${av(u)}<div><h3>${esc(u.name)}</h3><span class="mute">${esc(u.grade||'من غير صف')}</span></div></div><div class="row">${s.st==='pending'?'<span class="badge wait">مستني موافقة</span>':(s.va?'<span class="badge ok">✓ يشوف الفيديوهات</span>':'<span class="badge wait">مش شايف الفيديوهات</span>')}</div></div>`};
    const groups=GRADES.map(g=>({g,list:rows.filter(s=>(uOf(s).grade||'')===g)})).filter(x=>x.list.length);
    const ng=rows.filter(s=>GRADES.indexOf(uOf(s).grade||'')<0);
    const pend=rows.filter(s=>s.st==='pending');
    return `<div class="card"><h2>${esc(t.name)} <span class="mute">· ${esc(t.subject||'')} · ${rows.length} طالب</span></h2>${pend.length?`<p><span class="badge wait">${pend.length} طلب مستني موافقة</span></p>`:''}${rows.length?(groups.map(g=>`<h3 style="margin-top:12px">${esc(g.g)}</h3>${g.list.map(row).join('')}`).join('')+(ng.length?`<h3 style="margin-top:12px">من غير صف</h3>${ng.map(row).join('')}`:'')):'<p class="mute">مفيش طلاب لسه.</p>'}</div>`;
  }).join('');
}

function stats(){return`<div class="grid" style="margin-bottom:14px">${[['الطلاب',by('student').length],['المدرسون',by('teacher').length],['الاشتراكات',D.subs.length]].map(([n,v])=>`<div class="card"><div class="num">${v}</div>${n}</div>`).join('')}</div>
<div class="card"><h2>المشتركون مع كل مدرس</h2><div class="scroll"><table><tr><th>المدرس</th><th>المادة</th><th>الطلاب</th><th>التقييم</th></tr>${by('teacher').map(t=>`<tr><td data-label="المدرس">${esc(t.name)}</td><td data-label="المادة">${esc(t.subject)}</td><td data-label="الطلاب">${count(t.id)}</td><td data-label="التقييم">${rtxt(t.id)}</td></tr>`).join('')}</table></div></div>`}

/* ===== فورم إضافة طالب أو مدرس — في صفحة لوحده ===== */
function newPerson(role){const T=role==='teacher';const back=T?'admin-teachers.html':'admin-students.html';
return `<div class="card"><h2>${T?'إضافة مدرس':'إضافة طالب'}</h2>
<form class="stack two" onsubmit="return false">
<div class="field"><label for="nName">الاسم</label><input id="nName" maxlength="80" placeholder="${T?'اسم المدرّس':'اسم الطالب'}"></div>
<div class="field"><label for="nEmail">البريد الإلكتروني</label><input id="nEmail" type="email" dir="ltr" placeholder="name@example.com" autocomplete="off"></div>
<div class="field"><label for="nPass">كلمة المرور</label><input id="nPass" type="password" placeholder="8 أحرف على الأقل" autocomplete="new-password"><span class="hint">8 أحرف على الأقل — سلّمها له بعد الإضافة.</span></div>
${T?'<div class="field"><label for="nSub">المادة</label><input id="nSub" placeholder="مثال: رياضيات"></div>':`<div class="field"><label for="nGrade">الصف الدراسي</label><select id="nGrade"><option value="">اختر الصف</option>${gradeOpts("")}</select><span class="hint">الفيديوهات اللي بصفه هيظهرله على طول.</span></div>`}
<p class="err wide" id="fErr" role="alert"></p>
<div class="row wide"><button type="button" class="p" data-a="add" data-v="${role}">${T?'إضافة مدرس':'إضافة طالب'}</button><a class="back" href="${back}">إلغاء</a></div>
</form></div>`}

/* ===== قايمة الطلاب أو المدرسين: قايمة + زر إضافة بس ===== */
function people(role){const T=role==='teacher';const list=by(role);
return `<div class="row" style="margin-bottom:var(--sp-4)"><a class="btn p" href="${T?'admin-teacher-new.html':'admin-student-new.html'}">+ ${T?'إضافة مدرس':'إضافة طالب'}</a><span class="mute">${list.length} ${T?'مدرس':'طالب'}</span></div>
<div class="card"><h2>${T?'المدرسون':'الطلاب'}</h2><div class="scroll"><table><tr><th>الاسم</th><th>البريد</th>${T?'<th>المادة</th>':'<th>الصف</th><th>رقم ولي الأمر</th>'}<th></th></tr>${list.map(x=>`<tr><td data-label="الاسم">${esc(x.name)}</td><td data-label="البريد" dir="ltr">${esc(x.email)}</td>${T?`<td data-label="المادة">${esc(x.subject||'—')}</td>`:`<td data-label="الصف">${esc(x.grade||'—')}</td><td data-label="رقم ولي الأمر" dir="ltr">${esc(x.phone||'—')}</td>`}<td class="acts"><a class="btn" href="admin-user-edit.html?id=${encodeURIComponent(x.id)}">تعديل</a> <button class="d" data-a="delUser" data-id="${x.id}">${shown.del===x.id?'تأكيد الحذف':'حذف'}</button></td></tr>`).join('')}</table></div></div>`}

/* ===== تعديل بيانات مستخدم — صفحة لوحده ===== */
function editUser(){const id=new URLSearchParams(location.search).get('id');const x=D.users.find(u=>u.id===id);
if(!x)return `<div class="card"><p class="mute">المستخدم مش موجود أو اتحذف.</p><a class="back" href="admin.html">رجوع للرئيسية</a></div>`;
const T=x.role==='teacher';
return `<div class="card"><h2>تعديل بيانات ${esc(x.name)}</h2><form class="stack two" onsubmit="return false">
<div class="field"><label for="edName">الاسم</label><input id="edName" maxlength="80" value="${esc(x.name)}"></div>
<div class="field"><label for="edEmail">البريد الإلكتروني</label><input id="edEmail" type="email" dir="ltr" value="${esc(x.email||'')}"></div>
<div class="field"><label for="edPhone">${T?'رقم التليفون':'رقم ولي الأمر'}</label><input id="edPhone" type="tel" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(x.phone||'')}"><span class="hint">${T?'اختياري':'مطلوب'} — ١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015.</span><p class="err" id="edPhoneErr" role="alert"></p></div>
<div class="field"><label for="edAlt">رقم الواتساب</label><input id="edAlt" type="tel" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(x.alt_phone||'')}"><span class="hint">اختياري — رقم الواتساب اللي عليه التواصل، لو مختلف عن ${T?'رقم التليفون':'رقم ولي الأمر'}.</span><p class="err" id="edAltErr" role="alert"></p></div>
${T?`<div class="field"><label for="edSubject">المادة</label><input id="edSubject" maxlength="60" value="${esc(x.subject||'')}"></div>`:`<div class="field"><label for="edGrade">الصف الدراسي</label><select id="edGrade"><option value="">من غير صف</option>${gradeOpts(x.grade)}</select></div>`}
<div class="field wide"><label>الصورة الشخصية</label><div class="row">${x.photo?`<img class="av" src="${esc(x.photo)}" alt="">`:`<span class="av">${esc((x.name||'?')[0]||'?')}</span>`}<button type="button" class="btn" data-a="photoPickAdmin">تغيير الصورة</button><input id="edPhoto" type="file" accept="image/*" hidden onchange="return savePhotoFor('${x.id}')"><span class="mute">بتتصغّر ١٦٠×١٦٠ أوتوماتيك.</span></div></div>
<div class="field"><label for="edPass">كلمة مرور جديدة</label><input id="edPass" type="password" autocomplete="new-password" placeholder="سيبها فاضية لو مش هتغيّرها"><span class="hint">٨ أحرف على الأقل.</span></div>
<p class="err wide" id="edErr" role="alert"></p>
<div class="row wide"><button type="button" class="p" data-a="saveEdit" data-id="${x.id}">حفظ التعديلات</button><a class="back" href="${T?'admin-teachers.html':'admin-students.html'}">إلغاء</a></div>
</form></div>`}

/* رفع صورة لأي مستخدم من الإدارة — بتتصغّر 160×160 وبتتحفظ في مجلد الأدمن */
async function savePhotoFor(id){
  const el=$('edPhoto'),f=el&&el.files&&el.files[0];if(!f)return false;
  if(!/^image\//.test(f.type||'')){toast('اختار صورة');return false}
  try{
    const b=await createImageBitmap(f),c=document.createElement('canvas'),s=Math.min(b.width,b.height);
    c.width=c.height=160;
    c.getContext('2d').drawImage(b,(b.width-s)/2,(b.height-s)/2,s,s,0,0,160,160);
    const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85)),path=me+'/u-'+id+'.jpg';
    await ok(sb.storage.from('avatars').upload(path,blob,{upsert:true,contentType:'image/jpeg'}));
    const {data}=sb.storage.from('avatars').getPublicUrl(path);
    await ok(sb.from('profiles').update({photo_url:data.publicUrl+'?v='+Date.now()}).eq('id',id));
    toast('تم تحديث الصورة');
    setTimeout(()=>location.reload(),800);
  }catch(x){toast('تعذر رفع الصورة: '+((x&&x.message)||x),7000)}
  return false}

const peopleActions={
  photoPickAdmin:()=>{const el=$('edPhoto');if(el)el.click();return false},
add:async({v})=>{const box=$('fErr');if(box)box.textContent='';
  const name=$('nName').value.trim(),email=$('nEmail').value.trim(),password=$('nPass').value;
  if(!name||!email||password.length<8){if(box)box.textContent='اكتب الاسم والبريد وكلمة مرور من 8 أحرف على الأقل';return false}
  try{
    await admin({action:'create',role:v,name,email,password,subject:$('nSub')?.value.trim()||'',grade:$('nGrade')?.value||''});
    location.href=(v==='teacher'?'admin-teachers.html':'admin-students.html')+'?ok=add';return false
  }catch(e){
    if(box)box.textContent=(e&&e.message)||'حصل خطأ غير متوقع';
    toast('لم تتم الإضافة — شوف الرسالة في الفورم',6000);return false}
},
saveEdit:async({id})=>{const box=$('edErr');if(box)box.textContent='';
  const val=i=>{const el=$(i);return el?el.value.trim():undefined};
  /* نفس تحقق التسجيل: مصري ١١ رقم يبدأ بـ 010/011/012/015، والواتساب اختياري ومختلف عن رقم ولي الأمر */
  const EG=/^01[0125][0-9]{8}$/;
  const nrm=s=>{let d=String(s||'').replace(/[^0-9]/g,'');
    if(d.startsWith('0020'))d=d.slice(4);
    if(d.startsWith('20')&&d.length===12)d=d.slice(2);
    if(d.length===10&&d.startsWith('1'))d='0'+d;
    return d};
  const setE=(i,m)=>{const el=$(i);if(el)el.textContent=m||''};
  const phone=nrm(val('edPhone')),alt=nrm(val('edAlt'));
  const target=D.users.find(x=>x.id===id),isStudent=!target||target.role==='student';
  const PH='رقم ولي الأمر لازم ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015',
        AL='رقم الواتساب مش صحيح — لازم ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015';
  setE('edPhoneErr','');setE('edAltErr','');
  const stop=(msg,errId)=>{if(box)box.textContent=msg;setE(errId,msg);const el=$(errId==='edPhoneErr'?'edPhone':'edAlt');if(el)el.focus();toast('شوف الرسالة تحت الحقل',6000);return false};
  if(!phone&&isStudent)return stop('كمّل رقم ولي الأمر الأول','edPhoneErr');
  if(phone&&!EG.test(phone))return stop(PH,'edPhoneErr');
  if(alt&&!EG.test(alt))return stop(AL,'edAltErr');
  if(alt&&alt===phone)return stop('رقم الواتساب لازم يكون مختلف عن رقم ولي الأمر','edAltErr');
  const body={action:'update',id,name:val('edName'),email:val('edEmail'),phone,alt_phone:alt,password:val('edPass')||''};
  if($('edGrade'))body.grade=val('edGrade');
  if($('edSubject'))body.subject=val('edSubject');
  try{await admin(body);const u=D.users.find(x=>x.id===id);
    location.href=(u&&u.role==='teacher'?'admin-teachers.html':'admin-students.html')+'?ok=edit';return false}
  catch(e){if(box)box.textContent=(e&&e.message)||'حصل خطأ';toast('لم يتم الحفظ — شوف الرسالة في الفورم',7000);return false}},
delUser:async({id},u,render)=>{if(shown.del!==id){shown={del:id};render();return false}
  const {error}=await sb.rpc('admin_delete_user',{p_id:id});
  if(error) throw new Error(arErr(error.message));
  toast('تم حذف الحساب',6000)}
};
