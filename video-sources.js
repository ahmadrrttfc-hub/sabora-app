/* video-sources.js — مصدر الفيديو في مكان واحد
   كل نوع مصدر = كائن مستقل: parse() بيقرا اللينك، و render() بيرسم المشغل.
   عشان تضيف أو تغيّر مصدر (Cloudflare Stream، Bunny، ملف على التخزين…) بتضيف كائن واحد هنا،
   وبتخزن في videos.source اسم المصدر — مفيش أي مكان تاني في المنصة محتاج تعديل.
   الأعمدة في جدول videos: source, url, path, vertical. */

const VideoSources = (() => {

  /* ===== أدوات مساعدة ===== */
  const toUrl = raw => {
    let u = String(raw ?? '').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u00a0]/g, '').trim();
    const found = u.match(/https?:\/\/[^\s"'<>]+/i);
    u = found ? found[0] : u.replace(/\s+/g, '');
    if (!u) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = 'https://' + u.replace(/^\/+/, '');
    try {
      const p = new URL(u);
      return { host: p.hostname.toLowerCase().replace(/^(?:www\.|m\.|music\.)/, ''), path: p.pathname, search: p.search };
    } catch (e) { return null; }
  };
  /* src لازم يبقى جاهز للـ HTML (بيتبني هنا أو بيعدي على esc قبل ما يدخل) */
  const frame = (v, src, extra) => `<div class="vbox ${extra}${v.vertical ? ' vert' : ''}" data-vb="${esc(v.id)}">
      <iframe class="embed" src="${src}" title="${esc(v.title || 'فيديو')}" loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
        referrerpolicy="strict-origin-when-cross-origin" allowfullscreen webkitallowfullscreen></iframe></div>`;

  /* ===== المصادر ===== */
  const SOURCES = {

    /* يوتيوب: المشغل القياسي بتاع يوتيوب — التحكم والكليك كله جوّه الإطار */
    youtube: {
      label: 'يوتيوب',
      hint: 'يوتيوب: youtu.be/ID أو youtube.com/watch?v=ID أو youtube.com/shorts/ID',
      parse(raw) {
        const p = toUrl(raw); if (!p) return null;
        const isYt = p.host === 'youtu.be' || p.host === 'youtube.com' || p.host === 'youtube-nocookie.com'
          || /(^|\.)youtube(-nocookie)?\.com$/.test(p.host);
        if (!isYt) return null;
        const ok = id => /^[-\w]{6,}$/.test(id || '');
        let id = null;
        if (p.host === 'youtu.be') id = p.path.split('/')[1];
        else if (/^\/watch\/?$/.test(p.path)) id = new URLSearchParams(p.search).get('v');
        else { const m = p.path.match(/^\/(?:shorts|embed|live|v|e)\/([-\w]{6,})/); if (m) id = m[1]; }
        if (!ok(id)) id = new URLSearchParams(p.search).get('v');
        if (!ok(id)) return null;
        return { source: 'youtube', url: 'https://www.youtube.com/embed/' + id, vertical: /^\/shorts\//.test(p.path) };
      },
      render(v) {
        const id = (String(v.url || '').match(/\/embed\/([-\w]{6,})/) || [])[1] || '';
        if (!id) return '<p class="mute">لينك الفيديو مش صالح.</p>';
        return frame(v, `https://www.youtube.com/embed/${id}?rel=0&amp;controls=1`, 'ytv');
      }
    },

    /* جوجل درايف: مشغل درايف بتاعه زي ما هو */
    drive: {
      label: 'درايف',
      hint: 'درايف: drive.google.com/file/d/ID/view أو drive.google.com/open?id=ID',
      parse(raw) {
        const p = toUrl(raw); if (!p) return null;
        const isDrive = /(^|\.)drive\.google\.com$/.test(p.host) || (/(^|\.)google\.com$/.test(p.host) && /^drive\./.test(p.host));
        if (!isDrive) return null;
        const ok = id => /^[-\w]{10,}$/.test(id || '');
        let id = null;
        const m = p.path.match(/^\/(?:file\/)?d\/([-\w]{10,})/); if (m) id = m[1];
        if (!ok(id)) id = new URLSearchParams(p.search).get('id');
        if (!ok(id)) return null;
        return { source: 'drive', url: 'https://drive.google.com/file/d/' + id + '/preview', vertical: false };
      },
      render(v) { return frame(v, v.url, 'drv'); }
    },

    /* ملف مرفوع على تخزين المنصة: بيتعرض بمشغل الفيديو العادي */
    file: {
      label: 'ملف على التخزين',
      hint: '',
      parse() { return null }, /* الملفات بتترفع من «فيديوهاتي»، مش بلينك */
      render(v) { return `<div class="vbox" data-vb="${esc(v.id)}"><video controls playsinline preload="metadata" data-v="${esc(v.id)}"></video></div>` }
    }

    /* مصدر جديد؟ ضيف كائن هنا وخلاص، مثال:
    stream: {
      label: 'Cloudflare Stream',
      hint: 'Stream: customer-xxxx.cloudflarestream.com/VIDEO_ID',
      parse(raw){ const p = toUrl(raw); if(!p || !/cloudflarestream\.com$/.test(p.host)) return null;
        return { source:'stream', url:'https://'+p.host+p.path, vertical:false } },
      render(v){ return frame(v, esc(v.url), 'str') }
    },
    */
  };

  const LINK_ORDER = ['youtube', 'drive'];

  /* أول مصدر يفهم اللينك */
  function parse(raw) {
    for (const k of LINK_ORDER) { const r = SOURCES[k].parse(raw); if (r) return r }
    return null;
  }
  /* رسم المشغل حسب المصدر المخزّن (D.videos بيسيب اسم المصدر في v.src) */
  function render(v) {
    const key = v && (v.src || v.source);
    return (SOURCES[key] || SOURCES.file).render(v);
  }

  /* روابط مؤقتة لفيديوهات التخزين (الملفات الخاصة) */
  const urls = {};
  async function mount() {
    for (const el of document.querySelectorAll('video[data-v]')) {
      const v = D.videos.find(x => x.id === el.dataset.v); if (!v || !v.path) continue;
      if (!urls[v.path]) {
        const { data } = await sb.storage.from('videos').createSignedUrl(v.path, 7200);
        if (data) urls[v.path] = data.signedUrl;
      }
      if (urls[v.path]) el.src = urls[v.path];
    }
    markVerticalFiles();
    detectVertical();
  }

  /* ===== الفيديو الطولي (عمودي) =====
     بنعرف الطولي من تلات حاجات: لينك shorts وقت الإضافة، أو أبعاد الملف المرفوع،
     أو صورة الغلاف الطولية بتاعة يوتيوب (oardefault) لو الفيديو Short. */
  const probeCache = {};
  function probeYt(ytId) {
    if (ytId in probeCache) return probeCache[ytId];
    probeCache[ytId] = new Promise(res => {
      const img = new Image();
      img.onload = () => res(img.naturalHeight > img.naturalWidth);
      img.onerror = () => res(false);
      img.src = 'https://i.ytimg.com/vi/' + ytId + '/oardefault.jpg';
    });
    return probeCache[ytId];
  }
  function markVerticalFiles() {
    for (const el of document.querySelectorAll('video[data-v]')) {
      const box = el.closest('.vbox'); if (!box || box.classList.contains('vert')) continue;
      const check = () => { if (el.videoHeight && el.videoHeight > el.videoWidth) box.classList.add('vert') };
      if (el.readyState >= 1) check(); else el.addEventListener('loadedmetadata', check, { once: true });
    }
  }
  function detectVertical() {
    for (const box of document.querySelectorAll('.vbox.ytv')) {
      if (box.classList.contains('vert')) continue;
      const v = D.videos.find(x => x.id === box.dataset.vb); if (!v || v.vertical) continue;
      const m = String(v.url || '').match(/\/embed\/([-\w]{6,})/); if (!m) continue;
      probeYt(m[1]).then(isV => { if (isV) box.classList.add('vert') });
    }
  }

  /* الصيغ المقبولة للعرض في فورم الإضافة */
  const formats = () => LINK_ORDER.map(k => SOURCES[k].hint).join(' — ');

  return { SOURCES, parse, render, mount, formats };
})();
