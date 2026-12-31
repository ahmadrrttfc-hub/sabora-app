/* staff-pages.js: صفحات «الأدمن» — بيشوف المدرسين المسموحين له بس،
   ومنهم يرفع فيديو أو يعمل امتحان حسب الصلاحية اللي الإدارة مدياها له. */

function staffT(){ try{ return new URLSearchParams(location.search).get('t')||'' }catch(e){ return '' } }
function staffGrantOf(t){ return (D.grants||[]).find(g=>g.t===t && g.active) }
function staffCan(t,cap){ const g=staffGrantOf(t); return !!(g && g[cap]) }
function staffMyTeachers(){ return (D.grants||[]).filter(g=>g.active).map(g=>user(g.t)).filter(Boolean) }
function staffNoAccess(msg){ return `<div class="card"><h2>مش مسموح</h2><p class="mute">${esc(msg||'المدرس ده مش متسجل لك. الإدارة هي اللي بتحدد المدرسين والصلاحيات.')}</p><a class="btn" href="staff.html">رجوع لمدرسيني</a></div>` }

/* ===== الصفحة الرئيسية: المدرسين المسموحين ===== */
function staffHome(u){
  const ts=staffMyTeachers();
  const head=`<div class="card"><h2>مدرسيني</h2><p class="mute">الإدارة هي اللي بتحدد المدرسين والصلاحيات بتاعتك. أي مدرس مش مكتوب هنا مش مسموح لك.</p></div>`;
  if(!ts.length) return head+`<div class="card"><p class="mute">مفيش مدرسين متسجلين لك لسه — كلّم الإدارة.</p></div>`;
  return head+ts.map(t=>{const g=staffGrantOf(t.id);
    return `<div class="card"><div class="row between"><div class="row">${av(t)}<div><h3>${esc(t.name)}</h3><span class="mute">${esc(t.subject||'من غير مادة')}</span></div></div>
      <div class="row">${g.videos?'<span class="badge ok">فيديوهات</span>':'<span class="badge wait">من غير فيديوهات</span>'}${g.exams?'<span class="badge ok">امتحانات</span>':'<span class="badge wait">من غير امتحانات</span>'}</div></div>
      <div class="row" style="margin-top:10px">
        ${g.videos?`<a class="btn p" href="staff-video-upload.html?t=${t.id}">رفع فيديو</a><a class="btn" href="staff-videos.html?t=${t.id}">فيديوهات المدرس</a>`:''}
        ${g.exams?`<a class="btn p" href="staff-exam-new.html?t=${t.id}">امتحان جديد</a><a class="btn" href="staff-exams.html?t=${t.id}">امتحانات المدرس</a>`:''}
      </div></div>`}).join('');
}

/* ===== فيديوهات المدرس (أو كل المدرسين) ===== */
function staffVideoCards(t){
  const l=D.videos.filter(v=>v.t===t.id);
  if(!l.length) return `<p class="mute">مفيش فيديوهات للمدرس ده لسه.</p>`;
  return `<div class="grid vgrid">${l.map(v=>`<div class="card">${player(v)}
    <div class="row between"><h3>${esc(v.title)}</h3><button class="d" data-a="sDelVideo" data-id="${v.id}">${shown.del===v.id?'تأكيد الحذف':'حذف'}</button></div>
    <div class="mute">${v.grade?esc(v.grade):'من غير صف'} · ${v.src==='file'?'فيديو مرفوع':(v.src==='drive'?'لينك درايف':'لينك يوتيوب')}</div>
    <div class="row" style="margin-top:8px"><select data-a="sGrade" data-id="${v.id}" style="width:auto"><option value="">من غير صف</option>${gradeOpts(v.grade)}</select></div>
  </div>`).join('')}</div>`}

function staffVideos(u){
  const t=staffT();
  if(t){ const x=user(t);
    if(!x||!staffCan(t,'videos')) return staffNoAccess();
    return `<div class="row" style="margin-bottom:var(--sp-4)"><a class="btn p" href="staff-video-upload.html?t=${t}">+ رفع فيديو</a><a class="btn" href="staff.html">كل المدرسين</a></div>
      <div class="card"><h2>فيديوهات ${esc(x.name)}</h2></div>${staffVideoCards(x)}` }
  const ts=staffMyTeachers().filter(x=>staffCan(x.id,'videos'));
  if(!ts.length) return staffNoAccess('مفيش مدرس متسجل لك بصلاحية فيديوهات.');
  return ts.map(x=>`<div class="card"><div class="row between"><h2>${esc(x.name)}</h2><a class="btn" href="staff-videos.html?t=${x.id}">صفحة المدرس</a></div></div>${staffVideoCards(x)}`).join('');
}

/* ===== رفع فيديو للمدرس ===== */
function staffUpload(){
  const t=staffT(), x=user(t);
  if(!x||!staffCan(t,'videos')) return staffNoAccess();
  return `<div class="card"><h2>رفع فيديو لـ ${esc(x.name)}</h2>
  <form class="stack two" onsubmit="return false">
    <div class="field wide"><label for="vTitle">عنوان الدرس</label><input id="vTitle" placeholder="مثال: الدرس الأول - الجبر"></div>
    <div class="field"><label for="vGrade">الصف الدراسي</label><select id="vGrade"><option value="">اختر الصف</option>${gradeOpts('')}</select><span class="hint">الفيديو هيظهر لطلاب الصف ده بس.</span></div>
    <div class="field wide"><label for="vFile">ملف الفيديو</label><input id="vFile" type="file" accept="video/*"><span class="hint">الحد الأقصى ٥٠ ميجا. سيبها فاضية لو هتحط لينك.</span></div>
    <div class="field wide"><label for="vUrl">أو لينك فيديو (يوتيوب / درايف)</label><input id="vUrl" dir="ltr" placeholder="https://youtu.be/... أو https://drive.google.com/file/d/..."><span class="hint">لو اخترت ملف، اللينك بيتجاهل.</span></div>
    <div class="field wide"><label class="chk"><input id="vVert" type="checkbox"> <span>الفيديو طولي (Short / عمودي)</span></label></div>
    <p class="err wide" id="sErr" role="alert"></p>
    <div class="row wide"><button type="button" class="p" data-a="sUpload">رفع الفيديو</button><a class="back" href="staff-videos.html?t=${t}">إلغاء</a></div>
  </form></div>`}

/* ===== امتحانات المدرس ===== */
function staffExCard(e){
  const expMs=e.expires_at?new Date(e.expires_at).getTime():0, stMs=e.starts_at?new Date(e.starts_at).getTime():0;
  const notStarted=stMs>Date.now(), live=e.is_open&&!notStarted&&expMs>Date.now();
  const badge=!e.is_open?'<span class="badge wait">مقفول</span>':notStarted?'<span class="badge wait">لسه مفتحش</span>':live?'<span class="badge ok">مفتوح</span>':'<span class="badge wait">انتهت مدته</span>';
  const res=EX.results[e.id];
  return `<div class="card"><div class="row between"><div><h3>${esc(e.title)}</h3>
    <span class="mute">${esc(e.grade)} · ${e.duration} دقيقة · ${e.questions} سؤال · ${e.attempts} تسليم</span></div>${badge}</div>
    <div class="row" style="margin-top:8px">
      <button data-a="exToggle" data-id="${e.id}">${e.is_open?'إغلاق الامتحان':'فتح الامتحان'}</button>
      <button data-a="exResults" data-id="${e.id}">${res?'إخفاء النتايج':'النتايج'}</button>
      <button class="d" data-a="exDelete" data-id="${e.id}">${EX.del===e.id?'تأكيد الحذف':'حذف'}</button>
    </div>${res?exResTable(res):''}</div>`}

function staffExams(u){
  const t=staffT();
  let list=EX.list||[];
  if(t){ const x=user(t);
    if(!x||!staffCan(t,'exams')) return staffNoAccess();
    list=list.filter(e=>e.teacher_id===t);
    return `<div class="row" style="margin-bottom:var(--sp-4)"><a class="btn p" href="staff-exam-new.html?t=${t}">+ امتحان جديد</a><a class="btn" href="staff.html">كل المدرسين</a><span class="mute">${list.length} امتحان</span></div>
      <div class="card"><h2>امتحانات ${esc(x.name)}</h2></div>
      ${list.length?list.map(staffExCard).join(''):'<div class="card"><p class="mute">مفيش امتحانات للمدرس ده لسه.</p></div>'}` }
  const allowed=staffMyTeachers().filter(x=>staffCan(x.id,'exams')).map(x=>x.id);
  list=list.filter(e=>allowed.includes(e.teacher_id));
  if(!allowed.length) return staffNoAccess('مفيش مدرس متسجل لك بصلاحية امتحانات.');
  return list.length?list.map(staffExCard).join(''):'<div class="card"><p class="mute">مفيش امتحانات لسه.</p></div>';
}

/* ===== امتحان جديد للمدرس ===== */
function staffExamNew(){
  const t=staffT(), x=user(t);
  if(!x||!staffCan(t,'exams')) return staffNoAccess();
  return `<div class="card"><h2>امتحان جديد لـ ${esc(x.name)}</h2><p class="mute">الامتحان هيتسجل باسم المدرس ده، وهو اللي هيشوف نتايجه.</p></div>`+exForm();
}

/* ===== تحميل امتحانات الأدمن من السيرفر ===== */
async function staffExLoad(){ EX.list = (await exCall('staff_exam_list')) || [] }

const staffActions={
  sUpload:async()=>{const box=$('sErr');if(box)box.textContent='';
    const T=staffT(), title=$('vTitle').value.trim(), grade=$('vGrade').value;
    const f=$('vFile')&&$('vFile').files[0], raw=$('vUrl')?$('vUrl').value.trim():'';
    const vertical=!!($('vVert')&&$('vVert').checked);
    if(!title){if(box)box.textContent='اكتب عنوان الدرس';return false}
    if(!grade){if(box)box.textContent='اختار الصف الدراسي';return false}
    if(!f&&!raw){if(box)box.textContent='اختار ملف فيديو أو حط لينك';return false}
    try{
      if(f){
        if(f.size>50*1024*1024){if(box)box.textContent='الحد الأقصى 50 ميجا للفيديو';return false}
        toast('جارٍ الرفع…',180000);
        const path=`${T}/${crypto.randomUUID()}.${(f.name.split('.').pop()||'mp4').replace(/[^a-z0-9]/gi,'')}`;
        await ok(sb.storage.from('videos').upload(path,f,{contentType:f.type}));
        try{await ok(sb.from('videos').insert({teacher_id:T,title,path,source:'file',grade,vertical}))}
        catch(e){await sb.storage.from('videos').remove([path]);throw e}
      }else{
        const p=VideoSources.parse(raw);
        if(!p){if(box)box.textContent='اللينك مش صالح. الصيغ المقبولة: '+VideoSources.formats();return false}
        await ok(sb.from('videos').insert({teacher_id:T,title,source:p.source,url:p.url,path:null,vertical:vertical||!!p.vertical,grade}));
      }
      location.href='staff-videos.html?t='+T+'&ok=upload';return false
    }catch(e){if(box)box.textContent=(e&&e.message)||'حصل خطأ';toast('لم يتم الرفع',7000);return false}},
  sDelVideo:async({id},u,render)=>{if(shown.del!==id){shown={del:id};render();return false}
    const v=D.videos.find(x=>x.id===id);shown={};
    if(v&&v.path)await ok(sb.storage.from('videos').remove([v.path]));
    await ok(sb.from('videos').delete().eq('id',id))},
  sGrade:async({id,v})=>{await ok(sb.from('videos').update({grade:v}).eq('id',id))}
};

const staffExamActions={
  ...(typeof examActions!=='undefined'?examActions:{}),
  exToggle:async({id})=>{await exCall('staff_exam_toggle',{p_exam:id,p_open:null});await staffExLoad()},
  exResults:async({id})=>{if(EX.results[id]){delete EX.results[id];return}EX.results[id]=await exCall('staff_exam_results',{p_exam:id})},
  exDelete:async({id})=>{if(EX.del!==id){EX.del=id;return}EX.del='';
    if(!confirm('حذف الامتحان وكل نتايجه؟ مفيش رجوع.'))return false;
    await exCall('staff_exam_delete',{p_exam:id});await staffExLoad()},
  exSave:async()=>{const err=$('exErr');if(err)err.textContent='';
    const T=staffT();
    const title=$('exTitle').value.trim(), grade=$('exGrade').value, duration=+$('exDuration').value;
    const hours=+($('exHours')?$('exHours').value:24);
    const startsEl=$('exStarts');let startsAt=null;
    if(startsEl&&startsEl.value){startsAt=new Date(startsEl.value);if(isNaN(startsAt.getTime())){if(err)err.textContent='ميعاد البداية مش صحيح';return false}}
    const qs=[...document.querySelectorAll('.qcard')].map(c=>{
      const type=c.dataset.type||'mcq';
      const text=c.querySelector('.qtext').value.trim();
      const points=+c.querySelector('.qpts').value;
      const options=type==='tf'?['صح','خطأ']:[...c.querySelectorAll('.qopt')].map(i=>i.value.trim());
      const correct=[...c.querySelectorAll('.qbody input[type=radio]')].findIndex(r=>r.checked);
      return {text,options,correct,points}});
    if(!title){if(err)err.textContent='اكتب عنوان الامتحان';return false}
    if(!grade){if(err)err.textContent='اختار الصف الدراسي';return false}
    if(!qs.length){if(err)err.textContent='أضف سؤال واحد على الأقل';return false}
    if(!(hours>=2)){if(err)err.textContent='مدة الإتاحة أقل حاجة ساعتين';return false}
    try{
      await exCall('staff_exam_save',{p_teacher:T,p_title:title,p_grade:grade,p_duration:duration,
        p_questions:qs,p_open_hours:hours,p_starts_at:startsAt?startsAt.toISOString():null});
      toast('تم نشر الامتحان',6000);
      location.href='staff-exams.html?t='+T+'&ok=exam';return false
    }catch(e){if(err)err.textContent=e.message;return false}},
  exCancel:()=>{location.href='staff-exams.html'+(staffT()?'?t='+staffT():'');return false}
};
