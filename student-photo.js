/* رفع صورة الطالب الشخصية */
const studentAfter = (u,refresh)=>{
  if($('photo'))$('photo').onchange=async e=>{const f=e.target.files[0];if(!f)return;
    try{const b=await createImageBitmap(f),c=document.createElement('canvas'),s=Math.min(b.width,b.height);
      c.width=c.height=160;c.getContext('2d').drawImage(b,(b.width-s)/2,(b.height-s)/2,s,s,0,0,160,160);
      const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.8)),path=me+'/photo.jpg';
      await ok(sb.storage.from('avatars').upload(path,blob,{upsert:true,contentType:'image/jpeg'}));
      const {data}=sb.storage.from('avatars').getPublicUrl(path);
      await ok(sb.from('profiles').update({photo_url:data.publicUrl+'?v='+Date.now()}).eq('id',me));
      await refresh()}
    catch(x){toast('تعذر رفع الصورة: '+x.message)}}};
