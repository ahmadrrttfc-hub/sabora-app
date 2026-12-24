/* common.js: الربط بالسيرفر + الدخول + الصفحة العامة */
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let D = {users:[],subs:[],ratings:[],posts:[],videos:[],hidden:[],live:{},stats:{}}, me = null, tab = 'home', shown = {};
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const user = id => D.users.find(u => u.id === id);
const by = r => D.users.filter(u => u.role === r);
const subsOf = t => D.subs.filter(x => x.t === t).map(x => user(x.s)).filter(Boolean);
const count = t => D.stats[t]?.subs ?? 0;
const rate = t => ({n: D.stats[t]?.votes ?? 0, avg: D.stats[t]?.avg ?? 0});
const LIVE_TTL = 6 * 3600e3; /* بث قديم أكتر من ٦ ساعات مايتعرضش */
let tm; function toast(m,ms=4000){const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(tm);tm=setTimeout(()=>t.style.display='none',ms)}
const av = u => u.photo ? `<img class="av" src="${esc(u.photo)}" alt="">` : `<span class="av">${esc(u.name.replace('أ. ','')[0])}</span>`;

/* أي طلب للسيرفر يمر من هنا، ولو فشل يطلع رسالة */
/* أي رسالة خطأ من السيرفر بتتحول لعربي مفهوم قبل ما توصل للمستخدم */
function arErr(msg){
  const m=String(msg||''),t=m.toLowerCase();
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

async function load(){
  const [p,c,s,r,po,v,l,st,hd]=await Promise.all([
    ok(sb.from('profiles').select('*')), ok(sb.from('contacts').select('*')),
    ok(sb.from('subscriptions').select('*')), ok(sb.from('ratings').select('*')),
    ok(sb.from('posts').select('*').order('created_at')), ok(sb.from('videos').select('*').order('created_at')),
    ok(sb.from('live').select('*')), ok(sb.rpc('teacher_stats')),
    ok(sb.from('video_hidden').select('*'))]);
  const mail=Object.fromEntries(c.map(x=>[x.id,x.email]));
  D={users:p.map(x=>({id:x.id,role:x.role,name:x.name,subject:x.subject,photo:x.photo_url,email:mail[x.id],phone:x.phone,alt_phone:x.alt_phone,grade:x.grade})),
    subs:s.map(x=>({s:x.student_id,t:x.teacher_id})),
    ratings:r.map(x=>({s:x.student_id,t:x.teacher_id,v:x.stars})),
    posts:po.map(x=>({id:x.id,by:x.author_id,text:x.body,at:x.created_at})),
    videos:v.map(x=>({id:x.id,t:x.teacher_id,title:x.title,path:x.path,src:x.source||'file',url:x.url||''})),
    hidden:hd.map(x=>({v:x.video_id,s:x.student_id})),
    live:Object.fromEntries(l.filter(x=>Date.now()-new Date(x.started_at||0).getTime()<LIVE_TTL).map(x=>[x.teacher_id,x.room])),
    stats:Object.fromEntries(st.map(x=>[x.teacher_id,{subs:+x.subs,votes:+x.votes,avg:+x.average}]))}}

/* الفيديوهات خاصة: نطلب رابط مؤقت لكل فيديو */
const urls={};
async function loadVideos(){
  for(const el of document.querySelectorAll('video[data-v]')){
    const v=D.videos.find(x=>x.id===el.dataset.v);if(!v)continue;
    if(!urls[v.path]){const {data}=await sb.storage.from('videos').createSignedUrl(v.path,7200);if(data)urls[v.path]=data.signedUrl}
    if(urls[v.path])el.src=urls[v.path]}}

/* لينك درايف أو يوتيوب → رابط embed نضيف (بيتقبل كل صيغ اللينك الشايعة) */
const ytEmbed=id=>({src:'youtube',url:'https://www.youtube.com/embed/'+id});
const drvEmbed=id=>({src:'drive',url:'https://drive.google.com/file/d/'+id+'/preview'});
const VID_FORMATS='يوتيوب: youtu.be/ID أو youtube.com/watch?v=ID أو youtube.com/shorts/ID — جوجل درايف: drive.google.com/file/d/ID/view أو drive.google.com/open?id=ID';
function parseVideo(raw){
  let u=String(raw||'')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u00a0]/g,'')
    .trim();
  const found=u.match(/https?:\/\/[^\s"'<>]+/i);
  u=found?found[0]:u.replace(/\s+/g,'');
  if(!u) return null;
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u='https://'+u.replace(/^\/+/, '');
  let host,path,search;
  try{const p=new URL(u);host=p.hostname.toLowerCase().replace(/^(?:www\.|m\.|music\.)/,'');path=p.pathname;search=p.search}
  catch(e){return null}
  const okYt=id=>/^[-\w]{6,}$/.test(id||'');
  const okDr=id=>/^[-\w]{10,}$/.test(id||'');
  if(host==='youtu.be'||host==='youtu.be.'){const id=(path.split('/')[1]||'');if(okYt(id))return ytEmbed(id)}
  if(host==='youtube.com'||host==='youtube-nocookie.com'||/\.youtube\.com$/.test(host)||/\.youtube-nocookie\.com$/.test(host)){
    let id=null;
    if(/^\/watch\/?$/.test(path)) id=new URLSearchParams(search).get('v');
    else{const m=path.match(/^\/(?:shorts|embed|live|v|e)\/([-\w]{6,})/);if(m)id=m[1]}
    if(!id){const v=new URLSearchParams(search).get('v');if(okYt(v))id=v}
    if(okYt(id))return ytEmbed(id);
  }
  if(host==='drive.google.com'||/\.google\.com$/.test(host)&&/^drive\./.test(host)){
    let m=path.match(/^\/(?:file\/)?d\/([-\w]{10,})/);
    if(m&&okDr(m[1]))return drvEmbed(m[1]);
    const id=new URLSearchParams(search).get('id');
    if(okDr(id))return drvEmbed(id);
  }
  return null;
}
const player=v=>v.src==='file'
  ?`<video controls playsinline preload="metadata" data-v="${v.id}"></video>`
  :`<div class="embedwrap"><iframe class="embed" src="${esc(v.url)}" title="${esc(v.title)}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="no-referrer-when-downgrade"></iframe></div>`;
const visPanel=v=>{
  const st=subsOf(v.t);
  if(!st.length) return '<p class="mute">مفيش طلاب مشتركين معك لسه.</p>';
  const hid=new Set(D.hidden.filter(h=>h.v===v.id).map(h=>h.s));
  if(shown.vis!==v.id) return `<button data-a="vis" data-id="${v.id}">الظهور للطلاب · ${st.length-hid.size} من ${st.length}</button>`;
  return `<div class="vis"><p class="mute">شيل العلامة من أي طالب عايز تخفي عنه الفيديو، وارجّعها لما تحب.</p>${st.map(s=>`<label class="chk"><input type="checkbox" data-a="toggleVis" data-id="${v.id}" data-s="${s.id}" ${hid.has(s.id)?'':'checked'}> <span>${esc(s.name)}</span></label>`).join('')}</div>`};
const vids=(t,opts)=>{opts=opts||{};const l=D.videos.filter(v=>v.t===t);return l.length?`<div class="grid">${l.map(v=>`<div class="card">${player(v)}<div class="row between"><h3>${esc(v.title)}</h3>${opts.del?`<button class="d" data-a="delVideo" data-id="${v.id}">${shown.del===v.id?'تأكيد الحذف':'حذف'}</button>`:''}</div>${opts.del?`<div class="mute">${v.src==='file'?'فيديو مرفوع':'لينك '+(v.src==='drive'?'درايف':'يوتيوب')}</div>${visPanel(v)}`:''}</div>`).join('')}</div>`:'<p class="mute">لا توجد فيديوهات بعد.</p>'};
const liveLink=t=>D.live[t]?`<p><span class="live">● بث مباشر الآن</span> <a href="https://meet.jit.si/${esc(D.live[t])}" target="_blank" rel="noopener">انضم للبث</a></p>`:'';
const rtxt=t=>{const r=rate(t);return r.n?`${r.avg.toFixed(1)} من 5 (${r.n} تقييم)`:'لا يوجد تقييم بعد'};

function home(u){const can=u.role!=='student';return`${can?`<div class="card"><h2>منشور جديد</h2><textarea id="post" placeholder="اكتب الخبر أو الإعلان"></textarea><button class="p" data-a="post">نشر</button></div>`:''}
${[...D.posts].reverse().map(p=>{const w=user(p.by)||{name:'حساب محذوف'};return`<div class="card"><div class="row between"><div class="row">${av(w)}<div><h3>${esc(w.name)}</h3><span class="mute">${new Date(p.at).toLocaleString('ar-EG')}</span></div></div>${u.role==='admin'||p.by===u.id?`<button class="d" data-a="delPost" data-id="${p.id}">حذف</button>`:''}</div><p>${esc(p.text)}</p></div>`}).join('')||'<p class="mute">لا توجد منشورات.</p>'}`}

const PAGE={admin:'admin.html',teacher:'teacher.html',student:'student.html'};
async function myRole(id){return (await ok(sb.from('profiles').select('role').eq('id',id).single())).role}
async function goHome(id){location.href=PAGE[await myRole(id)]}
async function logout(){await sb.auth.signOut();location.href='index.html'}

async function start(role,tabs,views,actions,after){
  try{
    const {data:{session}}=await sb.auth.getSession();
    if(!session)return location.replace('index.html');
    me=session.user.id;
    if(await myRole(me)!==role)return location.replace(PAGE[await myRole(me)]);
    await load();
  }catch(e){toast('تعذر الاتصال بالسيرفر: '+e.message);return}
  const render=()=>{const u=user(me);
    $('who').innerHTML=`${av(u)}<span>${esc(u.name)}</span><button data-a="out">خروج</button>`;
    $('app').innerHTML=`<nav>${Object.entries(tabs).map(([k,n])=>`<button class="${k===tab?'on':''}" data-a="tab" data-v="${k}">${n}</button>`).join('')}</nav>${views[tab](u)}`;
    loadVideos();after&&after(u,refresh)};
  const refresh=async()=>{await load();render()};
  /* أزرار لا تغير بيانات السيرفر ترجع false */
  const all={
    out:logout,
    tab:async({v})=>{tab=v;shown={};try{await load()}catch(e){toast(e.message)}render();return false},
    post:async()=>{const body=$('post').value.trim();if(!body){toast('اكتب نص المنشور');return false}await ok(sb.from('posts').insert({author_id:me,body}))},
    delPost:async({id})=>{await ok(sb.from('posts').delete().eq('id',id))},
    ...actions};
  let busy=false;
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-a]');if(!b||!all[b.dataset.a]||busy)return;
    const label=b.textContent;busy=true;b.disabled=true;
    const guard=setTimeout(()=>{busy=false;toast('السيرفر مش بيرد — جرّب تاني',7000)},25000);
    try{if(await all[b.dataset.a](b.dataset,user(me),render)!==false)await refresh()}
    catch(err){toast('لم تتم العملية: '+((err&&err.message)||err),7000)}
    finally{clearTimeout(guard);busy=false;if(b.isConnected){b.disabled=false;b.textContent=label}}
  });
  render()}
