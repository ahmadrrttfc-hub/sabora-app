/* صفحات الإدارة: الصفحة العامة + الإحصائيات + المدرسون + الطلاب */
function adminHome(u){
  return `<div class="grid">${sumCard('admin-students.html','الطلاب',by('student').length)}
${sumCard('admin-teachers.html','المدرسون',by('teacher').length)}
${sumCard('admin-stats.html','الاشتراكات',D.subs.length,'عدد الاشتراكات النشطة')}</div>` + home(u);
}

function stats(){return`<div class="grid" style="margin-bottom:14px">${[['الطلاب',by('student').length],['المدرسون',by('teacher').length],['الاشتراكات',D.subs.length]].map(([n,v])=>`<div class="card"><div class="num">${v}</div>${n}</div>`).join('')}</div>
<div class="card"><h2>المشتركون مع كل مدرس</h2><div class="scroll"><table><tr><th>المدرس</th><th>المادة</th><th>الطلاب</th><th>التقييم</th></tr>${by('teacher').map(t=>`<tr><td>${esc(t.name)}</td><td>${esc(t.subject)}</td><td>${count(t.id)}</td><td>${rtxt(t.id)}</td></tr>`).join('')}</table></div></div>`}



function editPanel(){const x=D.users.find(u=>u.id===shown.edit);if(!x)return '';const T=x.role==='teacher';
return `<div class="card"><h2>تعديل بيانات ${esc(x.name)}</h2><form class="stack two" onsubmit="return false">
<div class="field"><label for="edName">الاسم</label><input id="edName" maxlength="80" value="${esc(x.name)}"></div>
<div class="field"><label for="edEmail">البريد الإلكتروني</label><input id="edEmail" type="email" dir="ltr" value="${esc(x.email||'')}"></div>
<div class="field"><label for="edPhone">رقم التليفون</label><input id="edPhone" type="tel" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(x.phone||'')}"></div>
<div class="field"><label for="edAlt">رقم تليفون احتياطي</label><input id="edAlt" type="tel" dir="ltr" placeholder="اختياري" value="${esc(x.alt_phone||'')}"></div>
${T?`<div class="field"><label for="edSubject">المادة</label><input id="edSubject" maxlength="60" value="${esc(x.subject||'')}"></div>`:`<div class="field"><label for="edGrade">الصف الدراسي</label><select id="edGrade"><option value="">من غير صف</option>${gradeOpts(x.grade)}</select></div>`}
<div class="field"><label for="edPass">كلمة مرور جديدة</label><input id="edPass" type="password" autocomplete="new-password" placeholder="سيبها فاضية لو مش هتغيّرها"><span class="hint">٨ أحرف على الأقل.</span></div>
<p class="err wide" id="edErr" role="alert"></p>
<div class="row wide"><button type="button" class="p" data-a="saveEdit" data-id="${x.id}">حفظ التعديلات</button><button type="button" data-a="cancelEdit">إلغاء</button></div>
</form></div>`}

function people(role){const T=role==='teacher';return`${shown.edit?editPanel():''}<div class="card"><h2>${T?'إضافة مدرس':'إضافة طالب'}</h2><form class="stack two" onsubmit="return false"><div class="field"><label for="nName">الاسم</label><input id="nName" maxlength="80" placeholder="${T?'اسم المدرّس':'اسم الطالب'}"></div><div class="field"><label for="nEmail">البريد الإلكتروني</label><input id="nEmail" type="email" dir="ltr" placeholder="name@example.com" autocomplete="off"></div><div class="field"><label for="nPass">كلمة المرور</label><input id="nPass" type="password" placeholder="8 أحرف على الأقل" autocomplete="new-password"><span class="hint">8 أحرف على الأقل — سلّمها له بعد الإضافة.</span></div>${T?'<div class="field"><label for="nSub">المادة</label><input id="nSub" placeholder="مثال: رياضيات"></div>':`<div class="field"><label for="nGrade">الصف الدراسي</label><select id="nGrade"><option value="">اختر الصف</option>${gradeOpts("")}</select><span class="hint">الفيديوهات اللي بصفه هيظهرله على طول.</span></div>`}<p class="err wide" id="fErr" role="alert"></p><button type="button" class="p btn-block wide" data-a="add" data-v="${role}">${T?'إضافة مدرس':'إضافة طالب'}</button></form></div>
<div class="card"><h2>${T?'المدرسون':'الطلاب'}</h2><div class="scroll"><table><tr><th>الاسم</th><th>البريد</th>${T?'':'<th>الصف</th><th>التليفون</th>'}<th>كلمة المرور</th><th></th></tr>${by(role).map(x=>`<tr><td>${esc(x.name)}</td><td dir="ltr">${esc(x.email)}</td>${T?'':`<td>${esc(x.grade||'—')}</td><td dir="ltr">${esc(x.phone||'—')}</td>`}<td>${shown.reset===x.id?`<input id="rp" type="password" placeholder="كلمة المرور الجديدة" style="width:170px" autocomplete="new-password"> <button class="p" data-a="saveReset" data-id="${x.id}">حفظ</button>`:`<button data-a="reset" data-id="${x.id}">تغيير</button>`}</td><td><button data-a="edit" data-id="${x.id}">تعديل</button> <button class="d" data-a="delUser" data-id="${x.id}">${shown.del===x.id?'تأكيد الحذف':'حذف'}</button></td></tr>`).join('')}</table></div></div>`}

const peopleActions={
add:async({v})=>{const box=$('fErr');if(box)box.textContent='';
  const name=$('nName').value.trim(),email=$('nEmail').value.trim(),password=$('nPass').value;
  if(!name||!email||password.length<8){if(box)box.textContent='اكتب الاسم والبريد وكلمة مرور من 8 أحرف على الأقل';return false}
  try{
    await admin({action:'create',role:v,name,email,password,subject:$('nSub')?.value.trim()||'',grade:$('nGrade')?.value||''});
    toast((v==='teacher'?'تمت إضافة المدرس: ':'تمت إضافة الطالب: ')+name,6000);return true
  }catch(e){
    if(box)box.textContent=(e&&e.message)||'حصل خطأ غير متوقع';
    toast('لم تتم الإضافة — شوف الرسالة في الفورم',6000);return false}
},
edit:({id},u,render)=>{shown={edit:id};render();return false},
cancelEdit:(d,u,render)=>{shown={};render();return false},
saveEdit:async({id})=>{const box=$('edErr');if(box)box.textContent='';
  const val=i=>{const el=$(i);return el?el.value.trim():undefined};
  const body={action:'update',id,name:val('edName'),email:val('edEmail'),phone:val('edPhone'),alt_phone:val('edAlt'),password:val('edPass')||''};
  if($('edGrade'))body.grade=val('edGrade');
  if($('edSubject'))body.subject=val('edSubject');
  try{await admin(body);shown={};toast('تم حفظ التعديلات',6000);return true}
  catch(e){if(box)box.textContent=(e&&e.message)||'حصل خطأ';toast('لم يتم الحفظ — شوف الرسالة في الفورم',7000);return false}},
reset:({id},u,render)=>{shown={reset:id};render();return false},
saveReset:async({id})=>{const password=$('rp').value;if(password.length<8){toast('8 أحرف على الأقل');return false}
  await admin({action:'reset',id,password});shown={};toast('تم تغيير كلمة المرور')},
delUser:async({id},u,render)=>{if(shown.del!==id){shown={del:id};render();return false}
  await admin({action:'delete',id});shown={}}
};
