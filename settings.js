/* إعدادات المنصة: حجم الخط + الثيم + لون التمييز — تتطبق قبل الرسم */
(function(){
  var D={size:'md',theme:'dark',accent:'green'};
  var S=D;
  try{var raw=localStorage.getItem('hessa.settings');if(raw)S=Object.assign({},D,JSON.parse(raw)||{})}catch(e){}
  var SIZES={sm:'15px',md:'17px',lg:'19px'};
  var ACC={green:'#22c98a',blue:'#3b82f6',purple:'#8b5cf6'};
  var r=document.documentElement;
  r.style.fontSize=SIZES[S.size]||SIZES.md;
  r.setAttribute('data-theme',S.theme==='light'?'light':'dark');
  r.setAttribute('data-accent',ACC[S.accent]?S.accent:'green');
  r.style.setProperty('--brand',ACC[S.accent]||ACC.green);
  window.HESSA_SETTINGS=S;
  window.hessaSaveSettings=function(patch){
    S=Object.assign({},S,patch||{});
    try{localStorage.setItem('hessa.settings',JSON.stringify(S))}catch(e){}
    var sz=SIZES[S.size]||SIZES.md, ac=ACC[S.accent]||ACC.green;
    r.style.fontSize=sz;
    r.setAttribute('data-theme',S.theme==='light'?'light':'dark');
    r.setAttribute('data-accent',S.accent);
    r.style.setProperty('--brand',ac);
    window.HESSA_SETTINGS=S;
  };
})();
