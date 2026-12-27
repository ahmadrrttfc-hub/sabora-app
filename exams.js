/* exams.js: نظام الامتحانات — المدرس بيعمل امتحان والطالب بيحله، والتصحيح جوه الداتابيز */
const EX = {list:[], taking:null, result:null, answers:[], tick:null, qid:0, showForm:false, results:{}, del:'', open:'', ready:false};

async function exCall(fn, args){
  const {data, error} = await sb.rpc(fn, args || {});
  if(error) throw new Error(arErr(error.message));
  return data;
}
async function exLoad(){ EX.list = (await exCall('exam_list')) || []; }
const exG = sel => GRADES.map(g => `<option${g === sel ? ' selected' : ''}>${esc(g)}</option>`).join('');
const exStop = () => { if(EX.tick){ clearInterval(EX.tick); EX.tick = null } };

/* ===== إنشاء أسئلة بالذكاء الاصطناعي — نفس فكرة أداة «صانع الامتحانات» ===== */
const EX_AI_PROMPT = `حوّل الأسئلة اللي هبعتها لك للصيغة دي بالظبط، من غير أي مقدمة أو شرح أو ترقيم:
- سطر فاضي بين كل سؤال والتاني.
- أول سطر هو نص السؤال كله في سطر واحد.
- كل اختيار في سطر لوحده، وعلامة * قبل الإجابة الصحيحة.
- الصح والخطأ: سطرين "صح" و"خطأ" وعلامة * قبل الصحيح.
- السؤال المقالي: سطر السؤال بس من غير اختيارات.

مثال:
وحدة قياس المقاومة؟
فولت
*أوم
أمبير`;

function exParseAI(src){
  const blocks = String(src || '').replace(/^```.*$/gm, '').split(/\n\s*\n/)
    .map(b => b.split('\n').map(l => l.trim()).filter(Boolean)).filter(b => b.length);
  const questions = [], skipped = [];
  blocks.forEach(b => {
    const text = b[0], rest = b.slice(1);
    if(!text) return;
    if(!rest.length){ skipped.push(text); return }
    const options = rest.map(o => o.replace(/^\*\s*/, '').trim());
    const correct = rest.map((o, i) => o.startsWith('*') ? i : -1).filter(i => i >= 0);
    if(options.length < 2 || options.length > 6 || correct.length !== 1 || options.some(o => !o)){ skipped.push(text); return }
    questions.push({ text, options, correct: correct[0], points: 1 });
  });
  return { questions, skipped };
}
function exQCardFrom(q){
  const id = 'q' + (++EX.qid);
  const opts = q.options.map((o, j) => `<div class="row qoptrow"><input type="radio" name="${id}" ${j === q.correct ? 'checked' : ''} aria-label="الإجابة الصحيحة"><input type="text" class="qopt" value="${esc(o)}"></div>`).join('');
  return `<div class="card qcard" data-q="${id}">
    <label>نص السؤال</label><textarea class="qtext" rows="2">${esc(q.text)}</textarea>
    <div class="qopts">${opts}</div>
    <div class="row" style="margin-top:6px"><button type="button" class="fsbtn" data-a="exAddOpt" data-g="${id}">+ اختيار</button>
    <label class="chk" style="margin:0"><span>الدرجة</span></label><input type="number" class="qpts" value="${q.points || 1}" min="0.5" step="0.5" style="width:90px">
    <button type="button" class="d" data-a="exDelQ" data-q="${id}">حذف السؤال</button></div></div>`;
}
async function exAIRead(inp){
  const f = inp && inp.files && inp.files[0]; if(!f) return false;
  try{ const box = $('aiSrc'); if(box) box.value = await f.text(); toast('الملف اتقرأ — دوس «حوّل لأسئلة»', 6000) }
  catch(e){ toast('تعذر قراءة الملف', 6000) }
  return false;
}
function exAIBlockHTML(){
  return `<div class="card" id="exAI"><h3>امتحان بالذكاء الاصطناعي</h3>
  <p class="mute">١) انسخ الأمر وابعته لأي أداة ذكاء اصطناعي ومعاه الأسئلة. ٢) الزق الرد هنا أو ارفعه ملف نصي. ٣) دوس «حوّل لأسئلة» — الأسئلة بتنزل تحت جاهزة تراجعها قبل النشر.</p>
  <div class="row"><button type="button" data-a="exCopyPrompt">انسخ الأمر</button><button type="button" class="fsbtn" data-a="exShowPrompt">اعرض الأمر</button></div>
  <div id="exPromptBox" hidden style="margin-top:8px"><textarea id="exPrompt" rows="6" readonly>${EX_AI_PROMPT}</textarea></div>
  <div class="field wide" style="margin-top:8px"><label for="aiSrc">الرد اللي رجع من الأداة</label><textarea id="aiSrc" rows="6" placeholder="الزق الأسئلة هنا…"></textarea></div>
  <div class="row"><input id="aiFile" type="file" accept=".txt,text/plain" onchange="return exAIRead(this)" style="max-width:260px"><button type="button" class="p" data-a="exParseAI">حوّل لأسئلة</button></div>
  <p class="mute" id="aiMsg"></p></div>`;
}

/* ================= المدرس ================= */
function exOptRowHTML(group, i){
  return `<div class="row qoptrow"><input type="radio" name="${group}" ${i === 0 ? 'checked' : ''} aria-label="الإجابة الصحيحة"><input type="text" class="qopt" placeholder="الاختيار ${i + 1}"></div>`;
}
function exQCardHTML(){
  const id = 'q' + (++EX.qid);
  return `<div class="card qcard" data-q="${id}">
    <label>نص السؤال</label><textarea class="qtext" rows="2" placeholder="مثال: ناتج ٢ + ٣ يساوي كام؟"></textarea>
    <div class="qopts">${exOptRowHTML(id, 0)}${exOptRowHTML(id, 1)}</div>
    <div class="row" style="margin-top:6px"><button type="button" class="fsbtn" data-a="exAddOpt" data-g="${id}">+ اختيار</button>
    <label class="chk" style="margin:0"><span>الدرجة</span></label><input type="number" class="qpts" value="1" min="0.5" step="0.5" style="width:90px">
    <button type="button" class="d" data-a="exDelQ" data-q="${id}">حذف السؤال</button></div></div>`;
}
function exForm(){
  EX.qid = 0;
  return `<div class="card" id="exForm"><h2>امتحان جديد</h2>
  <div class="stack two">
    <div class="field wide"><label for="exTitle">عنوان الامتحان</label><input id="exTitle" placeholder="مثال: امتحان الجبر — الوحدة الأولى"></div>
    <div class="field"><label for="exGrade">الصف الدراسي</label><select id="exGrade"><option value="">اختر الصف</option>${exG('')}</select><span class="hint">الامتحان هيظهر لطلاب الصف ده المشتركين معك واللي مفتوحلهم الفيديوهات.</span></div>
    <div class="field"><label for="exDuration">مدة الحل بالدقايق</label><input id="exDuration" type="number" value="15" min="1" max="300"><span class="hint">الوقت اللي الطالب بيحل فيه بعد ما يبدأ.</span></div>
    <div class="field"><label for="exHours">الامتحان يفضل متاح (بالساعات)</label><input id="exHours" type="number" value="24" min="2" max="720"><span class="hint">مدة إتاحة الامتحان على المنصة من وقت النشر — أقل حاجة ساعتين. بعدها بيتقفل لوحده.</span></div>
  </div>
  ${exAIBlockHTML()}
  <p class="mute">علّم الدايرة اللي جنب الإجابة الصحيحة في كل سؤال.</p>
  <div id="exQs">${exQCardHTML()}</div>
  <p class="err" id="exErr" role="alert"></p>
  <div class="row"><button type="button" class="fsbtn" data-a="exAddQ">+ سؤال جديد</button><button type="button" class="p" data-a="exSave">نشر الامتحان</button><button type="button" data-a="exCancel">إلغاء</button></div>
  </div>`;
}
function exCard(e, admin){
  const res = EX.results[e.id];
  const expMs = e.expires_at ? new Date(e.expires_at).getTime() : 0;
  const live = e.is_open && expMs > Date.now();
  const hrsLeft = expMs ? Math.max(0, Math.round((expMs - Date.now()) / 3600000)) : 0;
  const badge = !e.is_open ? '<span class="badge wait">مقفول</span>'
    : live ? '<span class="badge ok">مفتوح</span>' : '<span class="badge wait">انتهت مدته</span>';
  const avail = !e.is_open ? '' : (live ? ` · متاح لسه ${hrsLeft} ساعة` : ' · انتهت مدة الإتاحة');
  const mine = e.mine && e.mine.submitted_at ? `<div class="mute">نتيجتك: ${esc(String(e.mine.score))} من ${esc(String(e.mine.total))}${e.mine.late ? ' (متأخر)' : ''}</div>` : '';
  return `<div class="card"><div class="row between"><div><h3>${esc(e.title)}</h3>
    <span class="mute">${esc(e.grade)} · ${e.duration} دقيقة · ${e.questions} سؤال · ${e.attempts} تسليم${avail}${admin ? ' · ' + esc(e.teacher_name) : ''}</span></div>${badge}</div>
    ${mine}
    <div class="row" style="margin-top:8px">
      <button data-a="exToggle" data-id="${e.id}">${e.is_open ? 'إغلاق الامتحان' : 'فتح الامتحان'}</button>
      <button data-a="exResults" data-id="${e.id}">${res ? 'إخفاء النتايج' : 'النتايج'}</button>
      <a class="btn" href="exam-print.html?id=${e.id}" target="_blank" rel="noopener">تصدير PDF</a>
      <button class="d" data-a="exDelete" data-id="${e.id}">${EX.del === e.id ? 'تأكيد الحذف' : 'حذف'}</button>
    </div>
    ${res ? exResTable(res) : ''}</div>`;
}
function exResTable(rows){
  if(!rows.length) return '<p class="mute">مفيش طالب سلّم الامتحان ده لسه.</p>';
  return `<table class="exres"><tr><th>الطالب</th><th>الدرجة</th><th>الوقت</th></tr>${rows.map(r => `<tr>
    <td data-label="الطالب">${esc(r.name)}</td>
    <td data-label="الدرجة">${r.submitted_at ? `${esc(String(r.score))} من ${esc(String(r.total))}${r.late ? ' <span class="badge wait">متأخر</span>' : ''}` : '<span class="mute">بيحل دلوقتي</span>'}</td>
    <td class="mute" data-label="الوقت">${r.submitted_at ? new Date(r.submitted_at).toLocaleString('ar-EG') : '—'}</td></tr>`).join('')}</table>`;
}
function examTeacher(u){
  exStop();
  const l = EX.list;
  return `<div class="row" style="margin-bottom:var(--sp-4)"><button class="p" data-a="exNew">+ امتحان جديد</button><span class="mute">${l.length} امتحان</span></div>
  ${EX.showForm ? exForm() : ''}
  ${l.length ? l.map(e => exCard(e, false)).join('') : '<p class="mute">مفيش امتحانات بعد. اضغط «+ امتحان جديد».</p>'}`;
}
function examAdmin(u){
  exStop();
  const l = EX.list;
  return `<div class="card"><div class="num">${l.length}</div>امتحان على المنصة</div>
  ${l.length ? l.map(e => exCard(e, true)).join('') : '<p class="mute">مفيش امتحانات على المنصة بعد.</p>'}`;
}

/* ================= الطالب ================= */
function examStudent(u){
  exStop();
  if(EX.taking) return exTakeView();
  if(EX.result) return exResultView();
  const l = EX.list;
  return `<div class="card"><h2>امتحاناتي</h2><p class="mute">بتظهر هنا امتحانات المدرسين اللي مشترك معهم في نفس صفك.</p></div>
  ${l.length ? l.map(e => {
    const m = e.mine;
    const done = m && m.submitted_at;
    return `<div class="card"><div class="row between"><div><h3>${esc(e.title)}</h3>
      <span class="mute">${esc(e.teacher_name)} · ${esc(e.grade)} · ${e.duration} دقيقة · ${e.questions} سؤال</span></div>
      ${done ? `<span class="badge ok">${esc(String(m.score))} من ${esc(String(m.total))}</span>` : (e.is_open && new Date(e.expires_at).getTime() > Date.now()) ? '<span class="badge ok">متاح</span>' : '<span class="badge wait">انتهت مدته</span>'}</div>
      <div class="row" style="margin-top:8px">
        ${done ? `<button data-a="exView" data-id="${e.id}">النتيجة</button>` : m ? `<button class="p" data-a="exStart" data-id="${e.id}">كمّل الامتحان</button>` : (e.is_open && new Date(e.expires_at).getTime() > Date.now()) ? `<button class="p" data-a="exStart" data-id="${e.id}">ابدأ الامتحان</button>` : ''}
      </div></div>`;
  }).join('') : '<p class="mute">مفيش امتحانات متاحة لك دلوقتي.</p>'}`;
}
function exTakeView(){
  const d = EX.taking;
  if(!EX.tick) setTimeout(exTimerStart, 60);
  return `<div class="card"><div class="row between"><h2>${esc(d.title)}</h2><strong id="exTimer" style="font-variant-numeric:tabular-nums">—</strong></div>
    <p class="mute">الوقت بيتحسب من السيرفر — أول ما تبدأ مبيتوقفش.</p></div>
  ${d.questions.map((q, i) => `<div class="card"><h3>${i + 1}. ${esc(q.text)} <span class="mute">(${esc(String(q.points))} درجة)</span></h3>
    ${q.options.map((o, j) => `<label class="chk qoptrow"><input type="radio" name="a${i}" ${EX.answers[i] === j ? 'checked' : ''} onchange="exPick(${i},${j})"> <span>${esc(o)}</span></label>`).join('')}</div>`).join('')}
  <div class="row"><button class="p" data-a="exSubmit">تسليم الامتحان</button><span class="mute" id="exCnt"></span></div>`;
}
function exResultView(){
  const r = EX.result;
  const totalQ = Number(r.total_questions || 0);
  const correct = Number(r.correct || 0);
  const wrong = Math.max(0, totalQ - correct);
  const p = r.total ? Math.round(r.score / r.total * 100) : 0;
  return `<div class="card"><h2>نتيجتك</h2>
    <div class="num">${esc(String(r.score))} من ${esc(String(r.total))}</div>
    <p>${p}%${r.late ? ' · <span class="badge wait">تسليم بعد الوقت</span>' : ''}</p>
    <div class="row" style="gap:10px;margin-top:10px">
      <div class="card" style="flex:1;text-align:center;margin:0"><div class="num">${correct}</div><div>إجابات صح</div></div>
      <div class="card" style="flex:1;text-align:center;margin:0"><div class="num">${wrong}</div><div>إجابات غلط</div></div>
    </div>
    <p class="mute" style="margin-top:10px">الأسئلة والإجابات مش بتتعرض بعد التسليم.</p>
    <div class="row"><button data-a="exBack">رجوع للامتحانات</button></div></div>`;
}
function exPick(i, j){ EX.answers[i] = j }

function exTimerStart(){
  exStop();
  const end = new Date(EX.taking.ends_at).getTime();
  const upd = () => {
    const box = $('exTimer'); if(!box) return exStop();
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    box.textContent = `الوقت المتبقي ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if(!left){ exStop(); toast('انتهى الوقت — جاري التسليم', 8000); exSend(true) }
  };
  upd(); EX.tick = setInterval(upd, 1000);
}

async function exSend(auto){
  if(EX.busy) return;
  const d = EX.taking; if(!d) return;
  if(!auto){
    const empty = d.questions.filter((q, i) => EX.answers[i] === undefined || EX.answers[i] === null).length;
    if(!confirm(empty ? `فيه ${empty} سؤال بدون إجابة. تسلّم برضه؟` : 'تسلّم الامتحان؟ مش هتقدر تعدّل بعد كده.')) return;
  }
  EX.busy = true;
  try{
    const ans = d.questions.map((q, i) => (EX.answers[i] === undefined ? null : EX.answers[i]));
    const res = await exCall('exam_submit', {p_exam: d.id, p_answers: ans});
    EX.result = res; EX.taking = null; EX.answers = []; exStop();
    toast(`تم التسليم — ${res.score} من ${res.total}`, 6000);
    setTimeout(() => location.reload(), 900);
  }catch(e){ toast('لم يتم التسليم: ' + e.message, 9000) }
  finally{ EX.busy = false }
}

const examActions = {
  exNew: () => { EX.showForm = !EX.showForm; EX.qid = 0 },
  exCancel: () => { EX.showForm = false },
  exCopyPrompt: async () => {
    try{ await navigator.clipboard.writeText(EX_AI_PROMPT); toast('الأمر اتنسخ — الزقه في أداة الذكاء الاصطناعي', 6000) }
    catch(e){ const b = $('exPromptBox'); if(b) b.hidden = false; const t = $('exPrompt'); if(t) t.select(); toast('انسخ النص المتحدد', 6000) }
    return false },
  exShowPrompt: () => { const b = $('exPromptBox'); if(b) b.hidden = !b.hidden; return false },
  exParseAI: () => {
    const src = ($('aiSrc') && $('aiSrc').value) || '';
    const msg = $('aiMsg'), box = $('exQs');
    if(!src.trim()){ if(msg) msg.textContent = 'الزق الأسئلة الأول.'; return false }
    const parsed = exParseAI(src);
    if(!parsed.questions.length){ if(msg) msg.textContent = 'مفيش أسئلة صالحة في النص — اتأكد إن فيه سطر فاضي بين كل سؤال والتاني وعلامة * قبل الإجابة الصح.'; return false }
    if(!box) return false;
    const cards = [...box.querySelectorAll('.qcard')];
    if(cards.length && cards.every(c => !c.querySelector('.qtext').value.trim())) box.innerHTML = '';
    box.insertAdjacentHTML('beforeend', parsed.questions.map(exQCardFrom).join(''));
    if(msg) msg.textContent = `تم تحويل ${parsed.questions.length} سؤال.` + (parsed.skipped.length ? ` فيه ${parsed.skipped.length} سؤال مقالي أو صيغته غلط اتشال — المنصة بتصحح اختيار من متعدد وصح/خطأ بس.` : '');
    toast(`تم تحويل ${parsed.questions.length} سؤال — راجعهم قبل النشر`, 7000);
    return false },
  exAddQ: () => { const box = $('exQs'); if(box) box.insertAdjacentHTML('beforeend', exQCardHTML()); return false },
  exAddOpt: ({g}) => {
    const box = document.querySelector(`input[name="${g}"]`).closest('.qopts');
    if(!box) return false;
    if(box.children.length >= 6){ toast('أقصى ٦ اختيارات'); return false }
    box.insertAdjacentHTML('beforeend', exOptRowHTML(g, box.children.length)); return false },
  exDelQ: ({q}) => { const c = document.querySelector(`.qcard[data-q="${q}"]`); if(c) c.remove(); return false },
  exSave: async () => {
    const err = $('exErr'); if(err) err.textContent = '';
    const title = $('exTitle').value.trim(), grade = $('exGrade').value, duration = +$('exDuration').value;
    const hours = +($('exHours') ? $('exHours').value : 24);
    const qs = [...document.querySelectorAll('.qcard')].map(c => ({
      text: c.querySelector('.qtext').value.trim(),
      options: [...c.querySelectorAll('.qopt')].map(i => i.value.trim()),
      correct: [...c.querySelectorAll('input[type=radio]')].findIndex(r => r.checked),
      points: +c.querySelector('.qpts').value
    }));
    if(!title){ if(err) err.textContent = 'اكتب عنوان الامتحان'; return false }
    if(!grade){ if(err) err.textContent = 'اختار الصف الدراسي'; return false }
    if(!qs.length){ if(err) err.textContent = 'أضف سؤال واحد على الأقل'; return false }
    if(!(hours >= 2)){ if(err) err.textContent = 'مدة الإتاحة أقل حاجة ساعتين'; return false }
    try{
      await exCall('exam_save', {p_title: title, p_grade: grade, p_duration: duration,
        p_questions: qs, p_open_hours: hours});
      EX.showForm = false; EX.qid = 0;
      await exLoad();
      toast('تم نشر الامتحان', 6000);
    }catch(e){ if(err) err.textContent = e.message; return false }
  },
  exToggle: async ({id}) => { await exCall('exam_toggle', {p_exam: id}); await exLoad() },
  exResults: async ({id}) => {
    if(EX.results[id]){ delete EX.results[id]; return }
    EX.results[id] = await exCall('exam_results', {p_exam: id}) },
  exDelete: async ({id}) => {
    if(EX.del !== id){ EX.del = id; return }
    EX.del = '';
    if(!confirm('حذف الامتحان وكل نتايجه؟ مفيش رجوع.')) return false;
    await exCall('exam_delete', {p_exam: id}); await exLoad() },
  exStart: async ({id}) => {
    const d = await exCall('exam_open', {p_exam: id});
    if(d.submitted_at){ EX.result = d; EX.taking = null }
    else { EX.taking = d; EX.answers = [] }
  },
  exView: async ({id}) => { const d = await exCall('exam_open', {p_exam: id}); if(d.submitted_at){ EX.result = d } else { EX.taking = d; EX.answers = [] } },
  exSubmit: async () => { await exSend(false); return false },
  exBack: () => { EX.result = null; EX.taking = null; exStop() }
};
