/* صفحات المدرس: طلابي والبث + فيديوهاتي + السبورة */
/* سطر طالب واحد — مستخدم في صفحة الطلاب وصفحة الصف */
function tStudentRow(u,x){const pd=pendingOf(u.id);const pend=pd.some(p=>p.id===x.id);const r=subRow(x.id,u.id);
  return `<div class="srow"><div class="row">${av(x)}<div><h3>${esc(x.name)}</h3><span class="mute">${esc(x.grade||'من غير صف')}${x.phone?' · '+esc(x.phone):''}</span></div></div><div class="row">${pend?`<span class="badge wait">مستني موافقتك</span><button class="p" data-a="approve" data-id="${x.id}">موافقة</button><button class="d" data-a="reject" data-id="${x.id}">رفض</button>`:`<label class="chk"><input type="checkbox" data-a="access" data-id="${x.id}" ${r.va?'checked':''}> <span>${r.va?'الفيديوهات مفتوحة':'مفتوح للفيديوهات؟'}</span></label><span class="badge ${r.va?'ok':'wait'}">${r.va?'✓ يشوف الفيديوهات':'مش شايف الفيديوهات'}</span><button class="d" data-a="reject" data-id="${x.id}">إزالة</button>`}</div></div>`}

function tGroups(u){const all=[...subsOf(u.id),...pendingOf(u.id)];
  const groups=GRADES.map(g=>({g,list:all.filter(x=>(x.grade||'')===g)})).filter(x=>x.list.length);
  const noGrade=all.filter(x=>!x.grade||GRADES.indexOf(x.grade)<0);
  if(noGrade.length)groups.push({g:'',list:noGrade});
  return groups}

function tDash(u){const ap=subsOf(u.id),pd=pendingOf(u.id);
  const groups=tGroups(u);
  const gradeBtns=groups.map(x=>{const pend=x.list.filter(s=>pd.some(p=>p.id===s.id)).length;
    return `<a class="gbtn" href="teacher-grade.html?g=${encodeURIComponent(x.g)}"><span class="gname">${esc(x.g||'من غير صف')}</span><span class="gc">${x.list.length} طالب${pend?` · <b>${pend} طلب</b>`:''}</span><span class="gopen">افتح ←</span></a>`}).join('');
  return `<div class="card"><div class="num">${ap.length}</div>طالب مشترك معك · ${rtxt(u.id)}${pd.length?`<p><span class="badge wait">${pd.length} طلب مستني موافقتك</span></p>`:''}</div>
<div class="card"><h2>الطلاب حسب الصف</h2>${groups.length?`<div class="gbtns">${gradeBtns}</div><p class="mute" style="margin-top:8px">دوس على الصف تشوف طلابه في صفحة لوحدها.</p>`:'<p class="mute">مفيش طلاب لسه.</p>'}</div>
<div class="card"><h2>البث المباشر</h2>${D.live[u.id]?`${liveLink(u.id)}<p class="mute">افتح الرابط وابدأ الغرفة. لمشاركة السبورة اختر «مشاركة الشاشة» داخل البث ثم تبويب المنصة.</p><button class="d" data-a="live">إنهاء البث</button>`:'<p class="mute">يظهر رابط البث لطلابك المشتركين.</p><button class="p" data-a="live">بدء بث مباشر</button>'}</div>`}

/* اسم الصف من العنوان — مستخدم في عنوان الصفحة */
function gradeParam(){try{return new URLSearchParams(location.search).get('g')||''}catch(e){return ''}}
function gradeTitle(){return gradeParam()||'من غير صف'}

/* صفحة صف واحد */
function tGradePage(u){const g=gradeParam();
  const groups=tGroups(u);
  const sel=groups.find(x=>x.g===g);
  const pd=pendingOf(u.id);
  if(!sel){return `<div class="card"><h2>${esc(g||'من غير صف')}</h2><p class="mute">مفيش طلاب في الصف ده عندك.</p><a class="btn" href="teacher-students.html">رجوع لطلابي</a></div>`}
  const pend=sel.list.filter(s=>pd.some(p=>p.id===s.id)).length;
  return `<div class="card"><h2>${esc(sel.g||'من غير صف')} <span class="mute">· ${sel.list.length} طالب${pend?` · ${pend} طلب مستني`:''}</span></h2>${sel.list.map(x=>tStudentRow(u,x)).join('')}</div>
<p class="mute" style="margin-top:8px"><a href="teacher-students.html">كل الصفوف</a></p>`}

function tVideos(u){const l=D.videos.filter(v=>v.t===u.id);
return `<div class="row" style="margin-bottom:var(--sp-4)"><a class="btn p" href="teacher-video-upload.html">+ رفع فيديو</a><a class="btn" href="teacher-video-link.html">+ إضافة فيديو بلينك</a><span class="mute">${l.length} فيديو</span></div>
${vids(u.id,{del:true,all:true})}`}

/* ===== رفع فيديو — صفحة لوحده ===== */
function videoUpload(){return `<div class="card"><h2>رفع فيديو</h2>
<form class="stack two" onsubmit="return false">
<div class="field wide"><label for="vTitle">عنوان الدرس</label><input id="vTitle" placeholder="مثال: الدرس الأول - الجبر"></div>
<div class="field wide"><label for="vFile">ملف الفيديو</label><input id="vFile" type="file" accept="video/*"><span class="hint">الحد الأقصى ٥٠ ميجا للملف.</span></div>
<div class="field"><label for="vGrade">الصف الدراسي</label><select id="vGrade"><option value="">اختر الصف</option>${gradeOpts('')}</select><span class="hint">الفيديو هيظهر لطلاب الصف ده بس.</span></div>
<div class="field wide"><label class="chk"><input id="vVert" type="checkbox"> <span>الفيديو طولي (Short / عمودي)</span></label><span class="hint">سيبها فاضية لو الفيديو عريض عادي.</span></div>
<div class="field wide"><label class="chk"><input id="lVert" type="checkbox"> <span>الفيديو طولي (Short / عمودي)</span></label><span class="hint">بيتظبط لوحده مع لينكات shorts — علّمها لو اللينك youtu.be لفيديو طولي.</span></div>
<p class="err wide" id="lErr" role="alert"></p>
<div class="row wide"><button type="button" class="p" data-a="upload">رفع الفيديو</button><a class="back" href="teacher-videos.html">إلغاء</a></div>
</form></div>`}

/* ===== إضافة فيديو بلينك — صفحة لوحده ===== */
function videoLink(){return `<div class="card"><h2>إضافة فيديو بلينك</h2>
<form class="stack two" onsubmit="return false">
<div class="field wide"><label for="lTitle">عنوان الدرس</label><input id="lTitle" placeholder="مثال: مراجعة ليلة الامتحان"></div>
<div class="field"><label for="lGrade">الصف الدراسي</label><select id="lGrade"><option value="">اختر الصف</option>${gradeOpts('')}</select><span class="hint">الفيديو هيظهر لطلاب الصف ده بس.</span></div>
<div class="field wide"><label for="lUrl">لينك الفيديو</label><input id="lUrl" dir="ltr" placeholder="https://youtu.be/... أو https://youtube.com/shorts/... أو https://drive.google.com/file/d/..."><span class="hint">الصيغ المقبولة — يوتيوب: <bdi dir="ltr">youtu.be/ID</bdi> · <bdi dir="ltr">youtube.com/watch?v=ID</bdi> · <bdi dir="ltr">youtube.com/shorts/ID</bdi> — درايف: <bdi dir="ltr">drive.google.com/file/d/ID/view</bdi> · <bdi dir="ltr">drive.google.com/open?id=ID</bdi>. ملف الدرايف لازم يكون «أي حد عنده اللينك».</span></div>
<div class="field wide"><label class="chk"><input id="lVert" type="checkbox"> <span>الفيديو طولي (Short / عمودي)</span></label><span class="hint">بيتظبط لوحده مع لينكات shorts — علّمها لو اللينك youtu.be لفيديو طولي.</span></div>
<p class="err wide" id="lErr" role="alert"></p>
<div class="row wide"><button type="button" class="p" data-a="addLink">إضافة اللينك</button><a class="back" href="teacher-videos.html">إلغاء</a></div>
</form></div>`}

function board(){return`<div class="card"><div class="row" style="margin-bottom:8px"><select id="tool" style="width:auto"><option value="pen">قلم</option><option value="erase">ممحاة</option><option value="text">كتابة نص</option></select><input id="color" type="color" value="#0f3d91" style="width:52px;height:40px" aria-label="اللون"><input id="size" type="range" min="2" max="24" value="4" style="width:110px" aria-label="السمك"><input id="txt" placeholder="النص ثم اضغط على السبورة" style="width:200px"><button data-a="img">إضافة صورة</button><input id="imgFile" type="file" accept="image/*" hidden><button data-a="undo">تراجع</button><button class="d" data-a="clear">مسح الكل</button><button data-a="full">تكبير</button></div><div id="wrap" style="background:var(--card)"><canvas id="cv" width="1280" height="720"></canvas></div></div>`}

function initBoard(){const c=$('cv'),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.lineCap=x.lineJoin='round';
if(boardData){const i=new Image;i.onload=()=>x.drawImage(i,0,0);i.src=boardData}
let down=false,last;const pos=e=>{const r=c.getBoundingClientRect(),s=Math.min(r.width/c.width,r.height/c.height),ox=(r.width-c.width*s)/2,oy=(r.height-c.height*s)/2;return[(e.clientX-r.left-ox)/s,(e.clientY-r.top-oy)/s]};
const snap=()=>{history_.push(c.toDataURL());if(history_.length>20)history_.shift()};
const line=(a,b)=>{x.strokeStyle=$('tool').value==='erase'?'#fff':$('color').value;x.lineWidth=$('size').value*($('tool').value==='erase'?5:1);x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()};
c.onpointerdown=e=>{snap();if($('tool').value==='text'){x.fillStyle=$('color').value;x.font=`${20+$('size').value*3}px Cairo,Tahoma`;x.direction='rtl';x.textAlign='right';x.fillText($('txt').value,...pos(e));boardData=c.toDataURL();return}down=true;c.setPointerCapture(e.pointerId);last=pos(e);line(last,last)};
c.onpointermove=e=>{if(!down)return;const p=pos(e);line(last,p);last=p};
c.onpointerup=c.onpointercancel=()=>{if(down){down=false;boardData=c.toDataURL()}};
$('imgFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const b=await createImageBitmap(f),s=Math.min(900/b.width,600/b.height,1);snap();x.drawImage(b,(1280-b.width*s)/2,(720-b.height*s)/2,b.width*s,b.height*s);boardData=c.toDataURL()}catch(z){toast('تعذر قراءة الصورة')}e.target.value=''}}

const teacherActions={
approve:async({id})=>{await ok(sb.from('subscriptions').update({status:'approved'}).match({student_id:id,teacher_id:me}))},
access:async({id},u,render)=>{const r=subRow(id,me);await ok(sb.from('subscriptions').update({video_access:!r.va}).match({student_id:id,teacher_id:me}))},
reject:async({id})=>{await ok(sb.from('subscriptions').delete().match({student_id:id,teacher_id:me}))},
live:async()=>{if(D.live[me])await ok(sb.from('live').delete().eq('teacher_id',me));
  else await ok(sb.from('live').upsert({teacher_id:me,room:'sabora-'+crypto.randomUUID().replace(/-/g,'')}))},
upload:async()=>{const f=$('vFile').files[0],title=$('vTitle').value.trim(),grade=$('vGrade').value;
  if(!f||!title){toast('اكتب العنوان واختر الفيديو',6000);return false}
  if(!grade){toast('اختار الصف الدراسي',6000);return false}
  if(f.size>50*1024*1024){toast('الحد الأقصى 50 ميجا للفيديو',6000);return false}
  toast('جارٍ الرفع…', 180000);
  const path=`${me}/${crypto.randomUUID()}.${(f.name.split('.').pop()||'mp4').replace(/[^a-z0-9]/gi,'')}`;
  await ok(sb.storage.from('videos').upload(path,f,{contentType:f.type}));
  const vertical=!!($('vVert')&&$('vVert').checked);
  try{await ok(sb.from('videos').insert({teacher_id:me,title,path,source:'file',grade,vertical}))}
  catch(e){await sb.storage.from('videos').remove([path]);throw e}
  location.href='teacher-videos.html?ok=upload';return false},
addLink:async()=>{const box=$('lErr');if(box)box.textContent='';
  const title=$('lTitle').value.trim(),raw=$('lUrl').value.trim(),grade=$('lGrade').value;
  if(!title){if(box)box.textContent='اكتب عنوان الدرس';return false}
  if(!grade){if(box)box.textContent='اختار الصف الدراسي';return false}
  const p=VideoSources.parse(raw);
  if(!p){if(box)box.textContent='اللينك مش صالح. الصيغ المقبولة: '+VideoSources.formats();return false}
  const vertical=!!p.vertical||!!($('lVert')&&$('lVert').checked);
  try{await ok(sb.from('videos').insert({teacher_id:me,title,source:p.source,url:p.url,path:null,vertical,grade}));
    location.href='teacher-videos.html?ok=link';return false}
  catch(e){if(box)box.textContent=e.message||'حصل خطأ';return false}},
setGrade:async({id,v})=>{await ok(sb.from('videos').update({grade:v}).eq('id',id))},
setVert:async({id,v})=>{await ok(sb.from('videos').update({vertical:v==='1'}).eq('id',id))},
setIntro:async({id,v})=>{if(v==='1'){await ok(sb.from('videos').update({intro:false}).eq('teacher_id',me).eq('intro',true))}
  await ok(sb.from('videos').update({intro:v==='1'}).eq('id',id).eq('teacher_id',me));
  toast(v==='1'?'الفيديو ده بقى الفيديو التعريفي في صفحتك':'اتشال من صفحة المدرس')},
vis:({id},u,render)=>{shown.vis=shown.vis===id?null:id;render();return false},
toggleVis:async({id,s})=>{const hid=D.hidden.some(h=>h.v===id&&h.s===s);
  if(hid)await ok(sb.from('video_hidden').delete().match({video_id:id,student_id:s}));
  else await ok(sb.from('video_hidden').insert({video_id:id,student_id:s}))},
delVideo:async({id},u,render)=>{if(shown.del!==id){shown={del:id};render();return false}
  const v=D.videos.find(x=>x.id===id);shown={};
  if(v&&v.path)await ok(sb.storage.from('videos').remove([v.path]));
  await ok(sb.from('videos').delete().eq('id',id))},
img:()=>{$('imgFile').click();return false},
undo:()=>{const d=history_.pop();if(d){boardData=d;initBoard()}return false},
clear:()=>{history_.push($('cv').toDataURL());boardData=null;initBoard();return false},
full:async()=>{const w=$('wrap');try{await w.requestFullscreen()}catch(e){toast('التكبير غير متاح هنا')}return false}
};
