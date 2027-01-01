/* common.js: الربط بالسيرفر + الدخول + الصفحة العامة */
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY,{
  /* الجلسة بتفضل في الذاكرة المؤقتة للتاب/التطبيق بس — أول ما يقفل، يرجع لتسجيل الدخول */
  auth:{ storage: window.sessionStorage, persistSession: true, autoRefreshToken: true }
});

let D = {users:[],subs:[],ratings:[],posts:[],videos:[],hidden:[],live:{},stats:{},grants:[],ann:[]}, me = null, tab = 'home', shown = {};
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const user = id => D.users.find(u => u.id === id);
const by = r => D.users.filter(u => u.role === r);
const subsOf = t => D.subs.filter(x => x.t === t && x.st === 'approved').map(x => user(x.s)).filter(Boolean);
const pendingOf = t => D.subs.filter(x => x.t === t && x.st === 'pending').map(x => user(x.s)).filter(Boolean);
const subState = (s,t) => (D.subs.find(x => x.s === s && x.t === t) || {}).st || '';
const subRow = (s,t) => D.subs.find(x => x.s === s && x.t === t) || {};
const canSee = (s,t) => { const r = subRow(s,t); return r.st === 'approved' && r.va === true };
const count = t => D.stats[t]?.subs ?? 0;
const rate = t => ({n: D.stats[t]?.votes ?? 0, avg: D.stats[t]?.avg ?? 0});
const GRADES = ['الصف الرابع الابتدائي','الصف الخامس الابتدائي','الصف السادس الابتدائي',
  'الصف الأول الإعدادي','الصف الثاني الإعدادي','الصف الثالث الإعدادي',
  'الصف الأول الثانوي','الصف الثاني الثانوي','الصف الثالث الثانوي','طالب جامعي','أخرى'];
const gradeOpts = sel => GRADES.map(g=>`<option${g===sel?' selected':''}>${esc(g)}</option>`).join('');
const LIVE_TTL = 6 * 3600e3; /* بث قديم أكتر من ٦ ساعات مايتعرضش */
let tm; function toast(m,ms=4000){const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(tm);tm=setTimeout(()=>t.style.display='none',ms)}
const av = u => (u.photo && u.role !== 'student') ? `<img class="av" src="${esc(u.photo)}" alt="">` : `<span class="av">${esc(u.name.replace('أ. ','')[0])}</span>`;

/* أي طلب للسيرفر يمر من هنا، ولو فشل يطلع رسالة */
/* أي رسالة خطأ من السيرفر بتتحول لعربي مفهوم قبل ما توصل للمستخدم */
function arErr(msg){
  const m=String(msg||''),t=m.toLowerCase();
  if(t.includes('invalid_credentials')||t.includes('invalid_grant')||t.includes('invalid login credentials'))
    return 'الإيميل أو الباسورد غلط';
  if(t.includes('email_not_confirmed')||t.includes('email not confirmed'))
    return 'الإيميل لسه مش متفعل';
  if(t.includes('already been registered')||t.includes('already registered')||t.includes('user already exists')||t.includes('already exists'))
    return 'الإيميل ده متسجل قبل كده — جرّب إيميل تاني';
  if(t.includes('invalid email')||t.includes('email address is invalid')||t.includes('unable to validate email'))
    return 'الإيميل مش صحيح — اكتبه زي name@example.com';
  if(t.includes('password')&&(t.includes('short')||t.includes('at least')||t.includes('6 characters')||t.includes('weak')))
    return 'كلمة المرور قصيرة — 8 أحرف على الأقل';
  if(t.includes('rate limit')||t.includes('too many')||t.includes('security purposes')||t.includes('after 60 seconds'))
    return 'محاولات كتير في وقت قصير — استنى دقيقة وجرّب تاني';
  if(t.includes('failed to fetch')||t.includes('networkerror')||t.includes('load failed')||t.includes('network error'))
    return 'النت قطع — اتأكد من الاتصال وجرّب تاني';
  if(t.includes('jwt')||t.includes('session')||t.includes('token')||t.includes('سجّل الدخول'))
    return 'الجلسة انتهت — اعمل خروج وادخل تاني';
  if(t.includes('permission')||t.includes('row-level security')||t.includes('policy'))
    return 'مالكش صلاحية للعملية دي';
  if(/^[\x20-\x7e]+$/.test(m)&&/[a-z]/i.test(m))
    return 'حصل خطأ من السيرفر — جرّب تاني';
  return m;
}

async function ok(q){const {data,error}=await q;if(error)throw new Error(arErr(error.message));return data}
async function admin(body){
  const {data,error}=await sb.functions.invoke('admin-users',{body});
  if(error){let m=error.message;try{const j=await error.context.json();m=j.error||m}catch(e){}throw new Error(arErr(m))}
  return data}

/* الإعلانات: لو الجدول لسه ماتعملش في الداتابيز، الصفحة بتشتغل عادي من غيره */
const annLoad=()=>sb.from('announcements').select('*').order('created_at',{ascending:false})
  .then(r=>(r&&!r.error&&Array.isArray(r.data))?r.data:[]).catch(()=>[]);
async function load(){
  const [p,c,s,r,po,v,l,st,hd,ph,gr,an]=await Promise.all([
    ok(sb.from('profiles').select('id,role,name,subject,photo_url,grade,suspended')), ok(sb.from('contacts').select('*')),
    ok(sb.from('subscriptions').select('*')), ok(sb.from('ratings').select('*')),
    ok(sb.from('posts').select('*').order('created_at')), ok(sb.from('videos').select('*').order('created_at')),
    ok(sb.from('live').select('*')), ok(sb.rpc('teacher_stats')),
    ok(sb.from('video_hidden').select('*')), ok(sb.rpc('contact_phones')),
    ok(sb.from('staff_grants').select('*')), annLoad()]);
  const mail=Object.fromEntries(c.map(x=>[x.id,x.email]));
  const tel=Object.fromEntries((ph||[]).map(x=>[x.id,x]));
  D={users:p.map(x=>({id:x.id,role:x.role,name:x.name,subject:x.subject,photo:x.photo_url,email:mail[x.id],phone:(tel[x.id]||{}).phone||'',alt_phone:(tel[x.id]||{}).alt_phone||'',grade:x.grade,suspended:!!x.suspended})),
    subs:s.map(x=>({s:x.student_id,t:x.teacher_id,st:x.status||'approved',va:!!x.video_access,at:x.created_at})),
    ratings:r.map(x=>({s:x.student_id,t:x.teacher_id,v:x.stars})),
    posts:po.map(x=>({id:x.id,by:x.author_id,text:x.body,at:x.created_at})),
    videos:v.map(x=>({id:x.id,t:x.teacher_id,title:x.title,path:x.path,src:x.source||'file',url:x.url||'',vertical:!!x.vertical,grade:x.grade||'',intro:!!x.intro})),
    hidden:hd.map(x=>({v:x.video_id,s:x.student_id})),
    live:Object.fromEntries(l.filter(x=>Date.now()-new Date(x.started_at||0).getTime()<LIVE_TTL).map(x=>[x.teacher_id,x.room])),
    stats:Object.fromEntries(st.map(x=>[x.teacher_id,{subs:+x.subs,votes:+x.votes,avg:+x.average}])),
    grants:(gr||[]).map(x=>({s:x.staff_id,t:x.teacher_id,videos:!!x.can_videos,exams:!!x.can_exams,active:x.active!==false})),
    ann:an.map(x=>({id:x.id,title:x.title,body:x.body,image_url:x.image_url,link_url:x.link_url,audience:x.audience,
      active:x.active!==false,starts_at:x.starts_at,ends_at:x.ends_at,created_at:x.created_at}))};
  saveSnap()}

/* ===== الفيديو: كل نوع مصدر (يوتيوب / درايف / ملف على التخزين) ليه كائن مستقل في video-sources.js ===== */
const player = v => typeof VideoSources !== 'undefined' ? VideoSources.render(v) : '';

const visPanel=v=>{
  if(!v.grade) return '<p class="mute">حدد صف الفيديو الأول عشان تتحكم مين يشوفه.</p>';
  const st=subsOf(v.t).filter(s=>s.grade===v.grade);
  if(!st.length) return `<p class="mute">مفيش طلاب في ${esc(v.grade)} مشتركين معك لسه.</p>`;
  const hid=new Set(D.hidden.filter(h=>h.v===v.id).map(h=>h.s));
  if(shown.vis!==v.id) return `<button data-a="vis" data-id="${v.id}">الظهور للطلاب · ${st.length-hid.size} من ${st.length}</button>`;
  return `<div class="vis"><p class="mute">شيل العلامة من أي طالب عايز تخفي عنه الفيديو، وارجّعها لما تحب.</p>${st.map(s=>`<label class="chk"><input type="checkbox" data-a="toggleVis" data-id="${v.id}" data-s="${s.id}" ${hid.has(s.id)?'':'checked'}> <span>${esc(s.name)}</span></label>`).join('')}</div>`};
const vids=(t,opts)=>{opts=opts||{};let l=D.videos.filter(v=>v.t===t);
  if(opts.intro) l=l.filter(v=>v.intro); else if(!opts.all) l=l.filter(v=>!v.intro);
  if(opts.grade!==undefined) l=l.filter(v=>v.grade&&v.grade===opts.grade);return l.length?`<div class="grid vgrid">${l.map(v=>`<div class="card">${player(v)}<div class="row between"><h3>${esc(v.title)}</h3><div class="row"><button class="fsbtn" data-fs="${v.id}" title="تكبير الفيديو" aria-label="تكبير الفيديو"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg> تكبير</button>${opts.del?`<button class="d" data-a="delVideo" data-id="${v.id}">${shown.del===v.id?'تأكيد الحذف':'حذف'}</button>`:''}</div></div>${opts.del?`${v.intro?'<div class="badge wait">فيديو تعريفي في صفحتك</div>':''}<div class="mute">${v.src==='file'?'فيديو مرفوع':'لينك '+(v.src==='drive'?'درايف':'يوتيوب')}${v.grade?' · '+esc(v.grade):' · من غير صف'}</div>${opts.del?`<div class="row" style="margin-top:8px"><button class="fsbtn" data-a="setVert" data-id="${v.id}" data-v="${v.vertical?'0':'1'}">${v.vertical?'تحويل لعريض':'تحويل لعمودي'}</button><button class="fsbtn" data-a="setIntro" data-id="${v.id}" data-v="${v.intro?'0':'1'}">${v.intro?'شيل الفيديو التعريفي':'خليه فيديو تعريفي'}</button><select data-a="setGrade" data-id="${v.id}" style="width:auto"><option value="">من غير صف</option>${gradeOpts(v.grade)}</select></div>`:''}${visPanel(v)}`:''}</div>`).join('')}</div>`:'<p class="mute">لا توجد فيديوهات بعد.</p>'};
const liveLink=t=>D.live[t]?`<p><span class="live">● بث مباشر الآن</span> <a href="https://meet.jit.si/${esc(D.live[t])}" target="_blank" rel="noopener">انضم للبث</a></p>`:'';
const rtxt=t=>{const r=rate(t);return r.n?`${r.avg.toFixed(1)} من 5 (${r.n} تقييم)`:'لا يوجد تقييم بعد'};

const fmtWhen=t=>{try{const d=new Date(t);return d.toLocaleDateString('ar-EG',{day:'2-digit',month:'2-digit',year:'numeric'})+'، '+d.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})}catch(e){return ''}};
const svgi=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;

/* الهيرو: عنوان الصفحة + الوصف + الإجراء الأساسي */
function heroBlock(u){
  const admin=u.role==='admin',teacher=u.role==='teacher';
  const eyebrow=admin?'لوحة الإدارة':(teacher?'مساحة المدرس':'مساحة الطالب');
  const sub=admin?'كل اللي بيوصل للمنصة من منشورات وإعلانات، في مكان واحد.'
    :(teacher?'آخر الأخبار اللي وصلت من الإدارة.':'آخر الأخبار من الإدارة ومدرسينك.');
  const act=admin
    ?`<a class="btn btn-p" href="post-new.html">${svgi('plus')} منشور جديد</a><a class="btn btn-s" href="admin-stats.html">الإحصائيات</a>`
    :(teacher
      ?`<a class="btn btn-p" href="post-new.html">${svgi('plus')} منشور جديد</a><a class="btn btn-s" href="teacher-students.html">طلابي</a>`
      :`<a class="btn btn-p" href="student-teachers.html">${svgi('users')} المدرسون</a><a class="btn btn-s" href="student-lessons.html">دروسي</a>`);
  return `<section class="hero"><div><div class="eyebrow">${eyebrow}</div><h1 class="page-title">الصفحة العامة</h1><div class="sub">${sub}</div></div><div class="hero-act">${act}</div></section>`}

/* لوحة الأرقام (الإدارة) */
function statsPanel(){
  const t=[['cap','الطلاب',by('student').length,'admin-students.html'],
    ['users','المدرسون',by('teacher').length,'admin-teachers.html'],
    ['stats','الاشتراكات',D.subs.length,'admin-stats.html'],
    ['user','الأدمنة',by('staff').length,'admin-staff.html'],
    ['list','الإعلانات',(D.ann||[]).filter(a=>typeof annLive==='function'?annLive(a):a.active!==false).length,'admin-announcements.html']];
  return `<div class="panel">${t.map(([i,l,n,h])=>`<a class="tile" href="${h}"><div class="k">${svgi(i)}${l}</div><div class="v">${n}</div><div class="a">افتح القائمة ←</div></a>`).join('')}</div>`}

/* الفيد */
function feedHTML(u){
  const l=[...D.posts].reverse();
  if(!l.length) return '<p class="mute">لا توجد منشورات.</p>';
  return l.map(p=>{const w=user(p.by)||{name:'حساب محذوف',role:'admin'};
    const isT=w.role==='teacher',canDel=u.role==='admin'||p.by===u.id;
    return `<article class="post">
  <div class="post-h"><span class="av${isT?' warm':''}">${esc((w.name||'').replace('أ. ','')[0]||'?')}</span>
    <div><div class="nm">${esc(w.name)}${isT?' <span class="chip n">مدرس</span>':''}</div><div class="tm">${fmtWhen(p.at)}</div></div></div>
  <p>${esc(p.text)}</p>
  <div class="post-f"><span class="meta">${u.role==='student'?'منشور عام':'ظاهر للطلاب والمدرسين'}</span>${canDel?`<button class="del" data-a="delPost" data-id="${p.id}">حذف</button>`:''}</div>
</article>`}).join('')}

/* العمود الجانبي */
function qlinks(u){
  const admin=u.role==='admin',teacher=u.role==='teacher';
  return admin
    ?[['stats','الإحصائيات','admin-stats.html'],['list','قوائم المدرسين','admin-teacher-lists.html'],['users','المدرسون','admin-teachers.html'],['cap','الطلاب','admin-students.html'],['exams','الامتحانات','admin-exams.html']]
    :(teacher
      ?[['users','طلابي','teacher-students.html'],['video','فيديوهاتي','teacher-videos.html'],['board','السبورة','teacher-board.html'],['exams','الامتحانات','teacher-exams.html']]
      :[['book','دروسي','student-lessons.html'],['users','المدرسون','student-teachers.html'],['exams','الامتحانات','student-exams.html'],['user','صفحتي','student-profile.html']])}
function railHTML(u){
  const admin=u.role==='admin',teacher=u.role==='teacher';
  const links=qlinks(u);
  const arw=`<svg class="arw" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>`;
  const quick=`<div class="r-card"><div class="r-title">روابط سريعة</div>${links.map(([i,l,h])=>`<a class="r-link" href="${h}">${svgi(i)}<span>${l}</span>${arw}</a>`).join('')}</div>`;
  const extra=admin
    ?`<div class="r-card"><div class="r-title">الإعلانات</div><div class="empty"><span class="ring">${svgi('bell')}</span><p><b>مفيش إعلان شغال</b>البانر بيظهر للطلاب والمدرسين أول ما تنشر إعلان.</p></div><a class="mini-btn" href="admin-announcement-new.html">اعمل إعلان</a></div>`
    :(teacher
      ?`<div class="r-card"><div class="r-title">البث المباشر</div><div class="empty"><span class="ring">${svgi('live')}</span><p><b>مفيش بث دلوقتي</b>لما تفتح بث، اللينك هيظهر لطلابك.</p></div></div>`
      :`<div class="r-card"><div class="r-title">البث المباشر</div><div class="empty"><span class="ring">${svgi('live')}</span><p><b>مفيش بث دلوقتي</b>لما مدرسك يفتح بث، اللينك هيظهر هنا.</p></div></div>`);
  return `<aside class="rail">${quick}${extra}</aside>`}

function home(u){
  const posts=D.posts.length;
  const q=qlinks(u);
  const crumb=u.role==='admin'?'الإدارة':(u.role==='teacher'?'المدرس':'الطالب');
  const cnt=posts===1?'منشور واحد':posts===2?'منشورين':posts.toLocaleString('ar-EG')+' منشورات';
  return `<div class="hs">
<div class="top"><div class="crumb"><span>${crumb}</span> / <b>الصفحة العامة</b></div>
  <div class="top-act"><button class="ico" data-a="update" title="تحديث"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.refresh}</svg></button>
  <a class="ico" href="settings.html" title="الإعدادات"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.gear}</svg></a></div></div>
<div class="wrap">
  ${heroBlock(u)}
  ${u.role==='admin'?statsPanel():''}
  <div class="quick${q.length===4?' q4':''}">${q.map(([i,l,h])=>`<a class="q" href="${h}">${svgi(i)}<span>${l}</span></a>`).join('')}</div>
  <div class="sec-h"><h2>المنشورات</h2><span>${cnt}</span></div>
  <div class="feed">${feedHTML(u)}</div>
</div></div>`}

/* فورم المنشور في صفحة لوحده */
const postForm=()=>`<div class="card"><h2>منشور جديد</h2><form onsubmit="return false"><div class="field wide"><label for="post">نص المنشور</label><textarea id="post" placeholder="اكتب الخبر أو الإعلان"></textarea></div><div class="row"><button class="p" data-a="post">نشر</button><a class="back" href="#" onclick="history.back();return false">إلغاء</a></div></form></div>`;

const PAGE={admin:'admin.html',teacher:'teacher.html',student:'student.html',staff:'staff.html'};
async function myRole(id){return (await ok(sb.from('profiles').select('role').eq('id',id).single())).role}
async function goHome(id){location.href=PAGE[await myRole(id)]}
async function logout(){try{sessionStorage.removeItem(SNAP)}catch(e){}await sb.auth.signOut();location.href='index.html'}

/* ===== صفحات القوايم: كل قسم بقى صفحة لوحده، والتنقل بينها من الشريط ===== */
const ICONS={
home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5.5h5V20"/>',
users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c0-3 2.7-5 6-5s6 2 6 5"/><path d="M16.5 6.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14.6c2.1.6 3.5 2.3 3.5 4.9"/>',
video:'<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M10.5 9.5 15 12l-4.5 2.5z"/>',
board:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7.5 8.5h9"/><path d="M7.5 12h5"/><path d="M12 16v3.5"/><path d="M8.5 19.5h7"/>',
exams:'<rect x="5" y="4.5" width="14" height="16.5" rx="2.5"/><path d="M9 4.5V3h6v1.5"/><path d="M8.5 11h7"/><path d="M8.5 15h4.5"/>',
stats:'<path d="M5 20v-6"/><path d="M12 20V6"/><path d="M19 20v-9"/><path d="M3 20h18"/>',
list:'<path d="M8.5 6h12"/><path d="M8.5 12h12"/><path d="M8.5 18h12"/><circle cx="4.5" cy="6" r="1.1"/><circle cx="4.5" cy="12" r="1.1"/><circle cx="4.5" cy="18" r="1.1"/>',
cap:'<path d="M12 4 2.5 8.5 12 13l9.5-4.5z"/><path d="M6.5 10.8V16c0 1.6 2.5 2.9 5.5 2.9s5.5-1.3 5.5-2.9v-5.2"/>',
book:'<path d="M12 6.6C10.4 5.2 8.4 4.5 6 4.5H3.5v13H6c2.4 0 4.4.7 6 2 1.6-1.3 3.6-2 6-2h2.5v-13H18c-2.4 0-4.4.7-6 2.1z"/><path d="M12 6.6v12.9"/>',
user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5"/>',
plus:'<path d="M12 5v14"/><path d="M5 12h14"/>',
refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z"/>',
out:'<path d="M15 17l5-5-5-5"/><path d="M20 12H9"/><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"/>'
};
const NAVS={
  admin:[['admin.html','الصفحة العامة','home'],['admin-stats.html','الإحصائيات','stats'],['admin-teacher-lists.html','قوائم المدرسين','list'],['admin-teachers.html','المدرسون','users'],['admin-students.html','الطلاب','cap'],['admin-staff.html','الأدمنة','user'],['admin-exams.html','الامتحانات','exams']],
  teacher:[['teacher.html','الصفحة العامة','home'],['teacher-students.html','طلابي والبث','users'],['teacher-videos.html','فيديوهاتي','video'],['teacher-board.html','السبورة','board'],['teacher-exams.html','الامتحانات','exams']],
  student:[['student.html','الصفحة العامة','home'],['student-teachers.html','المدرسون','users'],['student-lessons.html','دروسي','book'],['student-exams.html','الامتحانات','exams'],['student-profile.html','صفحتي','user']],
  staff:[['staff.html','مدرسيني','users'],['staff-videos.html','الفيديوهات','video'],['staff-exams.html','الامتحانات','exams']]
};
/* مجموعات السايدبار (زي الموكاب المعتمد) — الترتيب نفسه ترتيب NAVS */
const NAVG={
  admin:['الرئيسية','الرئيسية','الحسابات','الحسابات','الحسابات','الحسابات','التعليم'],
  teacher:['الرئيسية','الرئيسية','المحتوى','المحتوى','التعليم'],
  student:['الرئيسية','الرئيسية','دراستي','دراستي',''],
  staff:['الرئيسية','التعليم','التعليم']
};
let curRole='',curPage='';
function navHTML(page){
  const l=NAVS[curRole]||[];
  const g=NAVG[curRole]||[];
  const ic=i=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[i]||''}</svg>`;
  const restFrom=l.length<=5?l.length:4, inRest=l.slice(restFrom).some(([h])=>h===page);
  const items=l.map(([h,n,i],k)=>`${g[k]&&g[k]!==g[k-1]?`<div class="grp">${g[k]}</div>`:''}<a href="${h}" class="${h===page?'on':''}${k>=restFrom?' nav-rest':''}" title="${n}" aria-label="${n}">${ic(i)}<span class="navlbl">${n}</span></a>`).join('');
  const more=l.length>restFrom?`<button class="navmore${inRest?' on':''}" data-a="navmore" title="المزيد" aria-label="المزيد"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg><span class="navlbl">المزيد</span></button>`:'';
  const sheet=l.length>restFrom?`<div class="sheet" id="sheet" hidden><div class="sheet-in"><div class="sheet-h"><span>كل الصفحات</span><button class="sheet-x" data-a="navmore" aria-label="إغلاق">×</button></div>${l.slice(restFrom).map(([h,n,i])=>`<a class="sheet-link${h===page?' on':''}" href="${h}">${ic(i)}<span>${n}</span></a>`).join('')}</div></div>`:'';
  return `<nav id="nav">${items}${more}</nav>${sheet}`}
/* كارت ملخص بيفتح صفحة القايمة */
const sumCard=(href,label,val,note)=>`<a class="card sum" href="${href}"><div class="num">${val}</div><div>${label}</div>${note?`<div class="mute">${note}</div>`:''}<span class="sum-more">افتح القايمة ←</span></a>`;

/* تكبير الفيديو على الشاشة — بيشتغل على صندوق المشغل نفسه، فمش معتمد على زر يوتيوب جوه الإطار */
function fsToggle(id){
  const box=document.querySelector(`.vbox[data-vb="${id}"]`);
  if(!box){return}
  if(box.classList.contains('pfs')){box.classList.remove('pfs');document.documentElement.classList.remove('pfs-on');return}
  if(document.fullscreenElement||document.webkitFullscreenElement){
    (document.exitFullscreen||document.webkitExitFullscreen||function(){}).call(document);return}
  const vid=box.querySelector('video');
  const nativeFull=()=>{try{if(vid&&vid.webkitEnterFullscreen){vid.webkitEnterFullscreen();return true}}catch(e){}return false};
  const pfs=()=>{box.classList.add('pfs');document.documentElement.classList.add('pfs-on')};
  const fallback=()=>{if(!nativeFull())pfs()};
  const req=box.requestFullscreen||box.webkitRequestFullscreen||box.msRequestFullscreen;
  if(!req){fallback();return}
  try{Promise.resolve(req.call(box)).catch(fallback)}catch(e){fallback()}
  setTimeout(()=>{if(!document.fullscreenElement&&!document.webkitFullscreenElement&&!box.classList.contains('pfs'))fallback()},600);
}
/* ===== انتقالات سلسة بين الصفحات ===== */
const SNAP='hessa-snap-v1';
function saveSnap(){try{sessionStorage.setItem(SNAP,JSON.stringify({me,D,at:Date.now()}))}catch(e){}}
function readSnap(){try{const s=JSON.parse(sessionStorage.getItem(SNAP)||'null');return (s&&s.me&&s.D&&s.D.users)?s:null}catch(e){return null}}
const skel=()=>`<div class="card skel-card"><span class="sk-line w40"></span><span class="sk-line w70"></span><span class="sk-line w55"></span></div><div class="card skel-card"><span class="sk-line w60"></span><span class="sk-line w80"></span><span class="sk-line w35"></span></div>`;
function prefetch(href){
  try{
    const u=new URL(href,location.href);
    if(u.origin!==location.origin||!/\.html?$/.test(u.pathname))return;
    if(document.querySelector('link[rel="prefetch"][href="'+u.pathname+'"]'))return;
    const l=document.createElement('link');l.rel='prefetch';l.href=u.pathname+u.search;document.head.appendChild(l);
  }catch(e){}
}
(function transitionInit(){
  if(window.__pgT)return; window.__pgT=1;
  document.addEventListener('pointerover',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(a)prefetch(a.getAttribute('href'))},{passive:true});
  document.addEventListener('touchstart',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(a)prefetch(a.getAttribute('href'))},{passive:true});
  if('startViewTransition' in document)return; /* المتصفح بيعمل الانتقال بنفسه */
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const a=e.target.closest&&e.target.closest('a[href]');
    if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
    const href=a.getAttribute('href')||'';
    if(!href||href.charAt(0)==='#'||/^(mailto:|tel:|https?:)/i.test(href))return;
    let u;try{u=new URL(href,location.href)}catch(_){return}
    if(u.origin!==location.origin)return;
    if(u.pathname===location.pathname&&u.search===location.search)return;
    e.preventDefault();
    document.documentElement.classList.add('pg-out');
    setTimeout(()=>{location.href=u.href},110);
    setTimeout(()=>document.documentElement.classList.remove('pg-out'),1500);
  });
})();

function bindActions(all,render){
  let busy=false;
  document.addEventListener('click',e=>{
    const f=e.target.closest('[data-fs]');if(!f)return;
    e.preventDefault();fsToggle(f.dataset.fs);
  });
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-a]');if(!b||b.tagName==='SELECT'||!all[b.dataset.a]||busy)return;
    const label=b.textContent;busy=true;b.disabled=true;
    const guard=setTimeout(()=>{busy=false;toast('السيرفر مش بيرد — جرّب تاني',7000)},25000);
    try{if(await all[b.dataset.a](b.dataset,user(me),render)!==false)await (render&&render.refresh?render.refresh():0)}
    catch(err){toast('لم تتم العملية: '+((err&&err.message)||err),7000)}
    finally{clearTimeout(guard);busy=false;if(b.isConnected){b.disabled=false;b.textContent=label}}
  });
  document.addEventListener('change',async e=>{
    const s=e.target.closest('select[data-a],input[type=checkbox][data-a]');if(!s||busy)return;
    const fn=all[s.dataset.a];if(!fn)return;busy=true;
    const val=s.type==='checkbox'?(s.checked?'1':'0'):s.value;
    try{if(await fn({...s.dataset,v:val},user(me),render)!==false)await (render&&render.refresh?render.refresh():0)}
    catch(err){toast('لم تتم العملية: '+((err&&err.message)||err),7000)}
    finally{busy=false}
  });
}

/* mount: رسم فوري من آخر نسخة محفوظة + تحديث من السيرفر + تنقل سلس */
async function mount(role,opts){
  curRole=role;curPage=opts.page||'';
  let painted=false;
  const refresh=async()=>{await load();render()};
  const render=()=>{const u=user(me);if(!u)return;
    const RL={admin:'أدمن',teacher:'مدرس',student:'طالب',staff:'مدرس'};
    $('who').innerHTML=`${av(u)}<div class="who-id"><div class="nm2">${esc(u.name)}</div><div class="rl">${RL[u.role]||'عضو'}</div></div><button data-a="update" class="theme-btn m-only" title="تحديث المنصة" aria-label="تحديث"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.refresh}</svg></button><a class="theme-btn m-only" href="settings.html" title="الإعدادات" aria-label="الإعدادات"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.gear}</svg></a><button class="out" data-a="out" title="خروج" aria-label="خروج"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.out}</svg></button>`;
    const bar=opts.title?`<div class="pagebar"><a class="back" href="${opts.back||PAGE[role]}">رجوع →</a><h2>${esc(opts.title)}</h2></div>`:'';
    let hn=document.getElementById('hdrnav');
    if(!hn){const hd=document.querySelector('header');hn=document.createElement('div');hn.id='hdrnav';hd.insertBefore(hn,$('who'))}
    hn.innerHTML=navHTML(curPage);
    $('app').innerHTML=bar+opts.view(u);
    if(!painted){painted=true;$('app').classList.add('first');try{performance.mark('hessa-content')}catch(e){}}
    if(typeof VideoSources!=='undefined')VideoSources.mount();
    opts.after&&opts.after(u,refresh)};
  render.refresh=refresh;
  const all={out:logout,navmore:()=>{const sh=$('sheet');if(sh)sh.hidden=!sh.hidden},
    update:()=>updateMenu(document.querySelector('[data-a="update"]')),...(opts.actions||{})};
  bindActions(all,render);

  let session=null;
  try{const r=await sb.auth.getSession();session=r.data.session}catch(e){}
  if(!session){location.replace('index.html');return}
  me=session.user.id;

  const snap=readSnap();
  const snapU=(snap&&snap.me===me&&snap.D&&snap.D.users)?snap.D.users.filter(x=>x.id===me)[0]:null;
  try{document.documentElement.dataset.snap=snapU?'hit':'miss'}catch(e){}
  if(snapU){
    D=snap.D;
    if(snapU.role!==role){location.replace(PAGE[snapU.role]);return}
    render();
    try{performance.mark('hessa-first')}catch(e){}
  }else{
    const bar=opts.title?`<div class="pagebar"><a class="back" href="${opts.back||PAGE[role]}">رجوع →</a><h2>${esc(opts.title)}</h2></div>`:'';
    $('app').innerHTML=navHTML(curPage)+bar+skel();
    try{performance.mark('hessa-first')}catch(e){}
  }

  try{
    const r=await myRole(me);
    if(r!==role){location.replace(PAGE[r]);return}
    await load();
    const meU=user(me);
    if(meU&&meU.suspended){toast('الحساب موقوف — كلّم الإدارة',9000);await sb.auth.signOut();
      setTimeout(()=>location.replace('index.html'),1200);return}
  }catch(e){toast('تعذر الاتصال بالسيرفر: '+e.message);return}
  render();

  const okq=new URLSearchParams(location.search).get('ok');
  if(okq&&opts.okMsg){toast(opts.okMsg[okq]||opts.okMsg.default||'تم الحفظ',6000);history.replaceState({},'',location.pathname)}
}

/* نشر المنشورات — مشترك بين صفحات الإدارة والمدرس والطالب */
const postActions={
  post:async()=>{const body=$('post').value.trim();if(!body){toast('اكتب نص المنشور');return false}
    await ok(sb.from('posts').insert({author_id:me,body}));
    location.href=PAGE[curRole]+'?ok=post';return false},
  delPost:async({id})=>{await ok(sb.from('posts').delete().eq('id',id))},
};


/* إعادة تثبيت اللون المختار لو الصفحة رجعت من الكاش أو حصل أي تغيير */

/* ===== تحديث إجباري: يمسح الكاش والـservice worker ويعيد التحميل (من غير ما يمسح تسجيل الدخول) ===== */
const BUILD='20261225-51';
async function doForceUpdate(){
  toast('بيحدّث المنصة… استنى لحظة',8000);
  try{const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}catch(e){}
  try{const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}catch(e){}
  try{const u=new URL(location.href);u.searchParams.set('u',Date.now());location.replace(u.toString())}
  catch(e){location.reload()}
}
function updateMenu(anchor){
  const open=document.getElementById('updateMenu');
  if(open){open.remove();return}
  const m=document.createElement('div');
  m.id='updateMenu';m.className='theme-menu update-menu';
  m.innerHTML='<div class="um-t">هيتم تحديث المنصة لأحدث نسخة.<br><span class="mute">تسجيل الدخول هيفضل زي ما هو.</span></div>'
    +'<button class="um-go" data-update-go="1">تحديث الآن</button>'
    +'<button data-update-cancel="1">إلغاء</button>';
  document.body.appendChild(m);
  const r=anchor.getBoundingClientRect();
  m.style.top=Math.round(r.bottom+8)+'px';
  m.style.left=Math.round(Math.min(r.left, innerWidth-m.offsetWidth-10))+'px';
  m.addEventListener('click',e=>{
    if(e.target.closest('[data-update-cancel]')){m.remove();return}
    if(e.target.closest('[data-update-go]')){m.remove();doForceUpdate()}
  });
  setTimeout(()=>document.addEventListener('click',function h(ev){
    if(!m.isConnected){document.removeEventListener('click',h);return}
    if(m.contains(ev.target)||ev.target.closest('[data-a="update"]'))return;
    m.remove();document.removeEventListener('click',h)}),0);
}
/* ---- PWA: مانيفست + تسجيل service worker (هيكل التطبيق فقط) ---- */
(function(){
  try{
    var h=document.head;
    function add(tag,attrs){var el=document.createElement(tag);for(var k in attrs){el.setAttribute(k,attrs[k]);}h.appendChild(el);return el;}
    if(!h.querySelector('link[rel="manifest"]')){add('link',{rel:'manifest',href:'app.webmanifest'});}
    if(!h.querySelector('meta[name="theme-color"]')){add('meta',{name:'theme-color',content:'#0d6b52'});}
    if(!h.querySelector('meta[name="apple-mobile-web-app-capable"]')){add('meta',{name:'apple-mobile-web-app-capable',content:'yes'});}
    if(!h.querySelector('meta[name="apple-mobile-web-app-title"]')){add('meta',{name:'apple-mobile-web-app-title',content:'حصة'});}
  }catch(e){}
  if('serviceWorker' in navigator){
    window.addEventListener('load',function(){navigator.serviceWorker.register('service-worker.js',{updateViaCache:'none'}).catch(function(){});});
  }
})();


