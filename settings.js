/* إعدادات المنصة: حجم الخط + الثيم — تتطبق قبل الرسم */
(function(){
  var D={size:'md',theme:'dark'}; /* الافتراضي ليل — ونور متاح من الإعدادات */
  var S=Object.assign({},D);
  try{var raw=localStorage.getItem('hessa.settings');if(raw)S=Object.assign({},D,JSON.parse(raw)||{})}catch(e){}
  var r=document.documentElement;
  function apply(){
    r.setAttribute('data-size',(S.size==='sm'||S.size==='lg')?S.size:'md');
    r.setAttribute('data-theme',S.theme==='light'?'light':'dark');
  }
  apply();
  window.HESSA_SETTINGS=S;
  window.hessaSaveSettings=function(patch){
    S=Object.assign({},S,patch||{});
    try{localStorage.setItem('hessa.settings',JSON.stringify(S))}catch(e){}
    apply();
    window.HESSA_SETTINGS=S;
    return S;
  };
})();
