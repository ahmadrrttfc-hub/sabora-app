/* المعاينة بتعرض شاشات الطالب مهما كان نوع الحساب اللي داخل */
try{window.myRole=async()=>"student"}catch(e){}
/* معاينة: تنقّل بين صفحات المعاينة + منع أي كتابة + كارت ترحيب في الرئيسية */
(function(){
  var MAP={
    'student.html':'preview-student.html',
    'student-lessons.html':'preview-lessons.html',
    'student-exams.html':'preview-exams.html',
    'student-profile.html':'preview-profile.html'
  };
  var SAFE={out:1,update:1,theme:1};

  function fixNav(){
    document.querySelectorAll('nav a[href]').forEach(function(a){
      var h=a.getAttribute('href');
      if(MAP[h]) a.setAttribute('href',MAP[h]);
    });
  }

  function hero(){
    var app=document.getElementById('app');
    if(!app||app.querySelector('.pv-hero'))return;
    if(document.body.getAttribute('data-pv')!=='home')return;
    try{
      var u=(typeof user==='function'&&me)?user(me):null;
      if(!u)return;
      var d=document.createElement('div');
      d.className='pv-hero';
      d.innerHTML='<div class="pv-hi">أهلاً '+esc(u.name.split(' ')[0])+'</div>'
        +'<div class="pv-sub">'+(esc(u.grade||'')||'كمّل من المكان اللي وقفت عنده')+'</div>'
        +'<div class="pv-tiles">'
        +'<a class="pv-t" href="preview-lessons.html"><b>دروسي</b><span>فيديوهات المدرسين</span></a>'
        +'<a class="pv-t" href="preview-exams.html"><b>الامتحانات</b><span>امتحاناتك المتاحة</span></a>'
        +'<a class="pv-t" href="preview-profile.html"><b>حسابي</b><span>بياناتك</span></a>'
        +'</div>';
      app.insertBefore(d,app.firstChild);
    }catch(e){}
  }

  function tick(){fixNav();hero()}
  document.addEventListener('DOMContentLoaded',tick);
  var app=document.getElementById('app');
  if(app&&window.MutationObserver){new MutationObserver(function(){tick()}).observe(app,{childList:true})}

  /* أي زرار بيكتب في الداتا: في المعاينة بيتقفل ويطلع تنبيه */
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-a]');
    if(!b)return;
    if(SAFE[b.dataset.a])return;
    e.preventDefault();e.stopPropagation();
    if(typeof toast==='function')toast('المعاينة للعرض بس — مفيش أي تعديل بيتم هنا',4000);
  },true);
  document.addEventListener('change',function(e){
    var s=e.target.closest&&e.target.closest('select[data-a],input[data-a]');
    if(!s)return;
    e.preventDefault();e.stopPropagation();
    if(typeof toast==='function')toast('المعاينة للعرض بس — مفيش أي تعديل بيتم هنا',4000);
  },true);
})();

  function tick(){fixNav();hero()}
  document.addEventListener('DOMContentLoaded',tick);
  var app=document.getElementById('app');
  if(app&&window.MutationObserver){new MutationObserver(function(){tick()}).observe(app,{childList:true})}

  /* أي زرار بيكتب في الداتا: في المعاينة بيتقفل ويطلع تنبيه */
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-a]');
    if(!b)return;
    if(SAFE[b.dataset.a])return;
    e.preventDefault();e.stopPropagation();
    if(typeof toast==='function')toast('المعاينة للعرض بس — مفيش أي تعديل بيتم هنا',4000);
  },true);
  document.addEventListener('change',function(e){
    var s=e.target.closest&&e.target.closest('select[data-a],input[data-a]');
    if(!s)return;
    e.preventDefault();e.stopPropagation();
    if(typeof toast==='function')toast('المعاينة للعرض بس — مفيش أي تعديل بيتم هنا',4000);
  },true);
})();
