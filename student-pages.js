/* صفحات الطالب: المدرسون + دروسي + صفحتي */
function stars(t,mine){const v=mine??Math.round(rate(t).avg);return[1,2,3,4,5].map(i=>`<button class="star ${i<=v?'on':''}" ${mine===undefined?'disabled':`data-a="rate" data-id="${t}" data-v="${i}"`} aria-label="${i} نجوم">★</button>`).join('')}
function teacherCard(t,u,top){const sub=D.subs.some(x=>x.s===u.id&&x.t===t.id),mine=D.ratings.find(x=>x.s===u.id&&x.t===t.id);return`<div class="card ${top?'top':''}">${top?'<div class="mute">🏆 الأعلى تقييماً</div>':''}<div class="row">${av(t)}<div><h3>${esc(t.name)}</h3><span class="mute">${esc(t.subject)} · ${count(t.id)} طالب</span></div></div><div class="mute">${rtxt(t.id)}</div><div dir="ltr" style="text-align:right">${stars(t.id,mine?mine.v:0)}</div><div class="row"><button class="${sub?'':'p'}" data-a="sub" data-id="${t.id}">${sub?'إلغاء الاشتراك':'اشترك'}</button>${sub?`<button data-a="open" data-id="${t.id}">الدروس</button>`:''}</div>${sub?liveLink(t.id):''}</div>`}
function teachers(u){const l=by('teacher').sort((a,b)=>rate(b.id).avg-rate(a.id).avg||rate(b.id).n-rate(a.id).n);return`<p class="mute">اضغط على النجوم لتقييم المدرس. الترتيب من الأعلى تقييماً.</p><div class="grid">${l.map((t,i)=>teacherCard(t,u,i===0&&rate(t.id).n>0)).join('')}</div>`}
function lessons(u){const t=user(new URLSearchParams(location.search).get('t')),mine=D.subs.filter(x=>x.s===u.id).map(x=>user(x.t)).filter(Boolean);const l=t&&mine.includes(t)?[t]:mine;return l.map(t=>`<div class="card"><h2>${esc(t.name)} · ${esc(t.subject)}</h2>${liveLink(t.id)}${vids(t.id)}</div>`).join('')||'<p class="mute">اشترك مع مدرس لترى دروسه هنا.</p>'}
function profile(u){return`<div class="card"><h2>صفحتي</h2><div class="row">${av(u)}<div><h3>${esc(u.name)}</h3><span class="mute">${esc(u.email)}</span></div></div><dl class="kv"><div><dt>الصف الدراسي</dt><dd>${esc(u.grade||'—')}</dd></div><div><dt>رقم التليفون</dt><dd dir="ltr">${esc(u.phone||'—')}</dd></div>${u.alt_phone?`<div><dt>رقم احتياطي</dt><dd dir="ltr">${esc(u.alt_phone)}</dd></div>`:''}</dl><p>صورتي الشخصية</p><input id="photo" type="file" accept="image/*"></div>`}

const studentActions={
sub:async({id})=>{if(D.subs.some(x=>x.s===me&&x.t===id))await ok(sb.from('subscriptions').delete().match({student_id:me,teacher_id:id}));
  else await ok(sb.from('subscriptions').insert({student_id:me,teacher_id:id}))},
rate:async({id,v})=>{await ok(sb.from('ratings').upsert({student_id:me,teacher_id:id,stars:+v}))},
open:async({id})=>{location.href='student-lessons.html?t='+encodeURIComponent(id);return false}
};
