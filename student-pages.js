/* صفحات الطالب: المدرسون + دروسي + صفحتي */
function stars(t,mine){const v=mine??Math.round(rate(t).avg);return[1,2,3,4,5].map(i=>`<button class="star ${i<=v?'on':''}" ${mine===undefined?'disabled':`data-a="rate" data-id="${t}" data-v="${i}"`} aria-label="${i} نجوم">★</button>`).join('')}
function teacherCard(t,u,top){const st=subState(u.id,t.id),sub=st==='approved',pend=st==='pending',mine=D.ratings.find(x=>x.s===u.id&&x.t===t.id);return`<div class="card ${top?'top':''}">${top?'<div class="mute">🏆 الأعلى تقييماً</div>':''}<div class="row">${av(t)}<div><h3>${esc(t.name)}</h3><span class="mute">${esc(t.subject)} · ${count(t.id)} طالب</span></div></div><div class="mute">${rtxt(t.id)}</div><div dir="ltr" style="text-align:right">${stars(t.id,mine?mine.v:0)}</div><div class="row">${sub?`<button data-a="sub" data-id="${t.id}">إلغاء الاشتراك</button><button data-a="open" data-id="${t.id}">الدروس</button>`:pend?`<span class="badge wait">طلبك مستني موافقة المدرس</span><button data-a="sub" data-id="${t.id}">إلغاء الطلب</button>`:`<button class="p" data-a="sub" data-id="${t.id}">اشترك</button>`}<a class="btn" href="teacher-page.html?t=${t.id}">صفحة المدرس</a></div>${sub?liveLink(t.id):''}</div>`}
function teachers(u){const l=by('teacher').sort((a,b)=>rate(b.id).avg-rate(a.id).avg||rate(b.id).n-rate(a.id).n);return`<p class="mute">اضغط على النجوم لتقييم المدرس. الترتيب من الأعلى تقييماً.</p><div class="grid">${l.map((t,i)=>teacherCard(t,u,i===0&&rate(t.id).n>0)).join('')}</div>`}
function lessons(u){const qid=new URLSearchParams(location.search).get('t'),want=user(qid);const mine=D.subs.filter(x=>x.s===u.id&&x.st==='approved').map(x=>user(x.t)).filter(Boolean);const pend=D.subs.filter(x=>x.s===u.id&&x.st==='pending').map(x=>user(x.t)).filter(Boolean);const l=want&&mine.includes(want)?[want]:mine;const pendHtml=pend.length?`<div class="card"><h2>طلبات لسه مستنية</h2>${pend.map(t=>`<div class="row between"><span>${esc(t.name)} · ${esc(t.subject)}</span><span class="badge wait">مستني موافقة المدرس</span></div>`).join('')}<p class="mute">هتظهر دروس المدرس هنا أول ما يوافق على طلبك.</p></div>`:'';return (l.map(t=>`<div class="card"><h2>${esc(t.name)} · ${esc(t.subject)}</h2>${liveLink(t.id)}${canSee(u.id,t.id)?vids(t.id,{grade:u.grade}):'<p class="badge wait">المدرس لسه مفتحلكش الفيديوهات — أول ما يعلّم جنبك في قائمته هتظهر هنا.</p>'}</div>`).join('')||'<p class="mute">اشترك مع مدرس لترى دروسه هنا.</p>')+pendHtml}
function profile(u){return`<div class="card"><h2>صفحتي</h2><div class="row">${av(u)}<div><h3>${esc(u.name)}</h3><span class="mute">${esc(u.email)}</span></div></div><dl class="kv"><div><dt>الصف الدراسي</dt><dd>${esc(u.grade||'—')}</dd></div><div><dt>رقم التليفون</dt><dd dir="ltr">${esc(u.phone||'—')}</dd></div>${u.alt_phone?`<div><dt>رقم احتياطي</dt><dd dir="ltr">${esc(u.alt_phone)}</dd></div>`:''}</dl></div>`}

/* صفحة مدرس واحدة: اسمه وأرقام تواصله وفيديو تعريفي */
function waNum(n){const d=String(n||'').replace(/\D/g,'');if(!d)return '';const i=d.startsWith('00')?d.slice(2):d;return i.startsWith('20')?i:(i.startsWith('0')?'20'+i.slice(1):i)}
function teacherPage(u){
  const qid=new URLSearchParams(location.search).get('t'),t=user(qid);
  if(!t||t.role!=='teacher')return `<div class="card"><h2>المدرس مش موجود</h2><p class="mute">اللينك مش مظبوط أو الحساب اتشال.</p><a class="btn" href="student-teachers.html">كل المدرسين</a></div>`;
  const st=subState(u.id,t.id),sub=st==='approved',pend=st==='pending';
  const mine=D.ratings.find(x=>x.s===u.id&&x.t===t.id);
  const phone=(t.phone||'').trim(),alt=(t.alt_phone||'').trim();
  const row=(label,n)=>`<div><dt>${label}</dt><dd dir="ltr"><a href="tel:${esc(n)}">${esc(n)}</a>${waNum(n)?` · <a href="https://wa.me/${waNum(n)}" target="_blank" rel="noopener">واتساب</a>`:''}</dd></div>`;
  const intro=D.videos.filter(v=>v.t===t.id&&v.intro)[0];
  return `<div class="card">
    <div class="row">${av(t)}<div><h3>${esc(t.name)}</h3><span class="mute">${esc(t.subject||'')} · ${count(t.id)} طالب</span></div></div>
    <div class="mute">${rtxt(t.id)}</div>
    <div dir="ltr" style="text-align:right">${stars(t.id,mine?mine.v:0)}</div>
    <div class="row">${sub?`<button data-a="sub" data-id="${t.id}">إلغاء الاشتراك</button><button data-a="open" data-id="${t.id}">الدروس</button>`:pend?`<span class="badge wait">طلبك مستني موافقة المدرس</span><button data-a="sub" data-id="${t.id}">إلغاء الطلب</button>`:`<button class="p" data-a="sub" data-id="${t.id}">اشترك</button>`}</div>
    ${sub?liveLink(t.id):''}
  </div>
  <div class="card"><h2>أرقام التواصل</h2>${(phone||alt)?`<dl class="kv">${phone?row('رقم التليفون',phone):''}${alt?row('رقم احتياطي',alt):''}</dl><p class="mute">الأرقام دي المدرس هو اللي كتبها في حسابه.</p>`:'<p class="mute">المدرس لسه ماكتبش رقم تواصل.</p>'}</div>
  <div class="card"><h2>فيديو تعريفي</h2>${intro?player(intro)+`<h3>${esc(intro.title)}</h3>`:'<p class="mute">المدرس لسه ما حطش فيديو تعريفي.</p>'}</div>`;
}

const studentActions={
sub:async({id})=>{const st=subState(me,id);
  if(st)await ok(sb.from('subscriptions').delete().match({student_id:me,teacher_id:id}));
  else {await ok(sb.from('subscriptions').insert({student_id:me,teacher_id:id,status:'pending'}));toast('تم إرسال الطلب — هيظهر لك أول ما المدرس يوافق',6000)}},
rate:async({id,v})=>{await ok(sb.from('ratings').upsert({student_id:me,teacher_id:id,stars:+v}))},
open:async({id})=>{location.href='student-lessons.html?t='+encodeURIComponent(id);return false}
};
