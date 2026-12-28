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

  /* ===== مشغل يوتيوب بتاع المنصة =====
     بنستخدم YouTube IFrame Player API وبنرسم كنترولز بتاعتنا (أزرار حقيقية فوق المشغل،
     مفيش طبقة شفافة بتمنع اللمس عن يوتيوب). */
  const I = {
    play: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>',
    vol: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M15.5 8.8a4.6 4.6 0 010 6.4M18.2 6.4a8.2 8.2 0 010 11.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    fs: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    skip: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 6a6.5 6.5 0 1 1-6.2 4.6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M12 2.2 8.2 6 12 9.8z" fill="currentColor"/></svg>'
  };
  const fmtT = s => { s = Math.max(0, Math.floor(s || 0)); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0') };

  const ytPlayer = (v, ytId) => `<div class="vbox ytv${v.vertical ? ' vert' : ''}" data-vb="${esc(v.id)}">
      <div class="stage"><div class="ytm" data-yt="${ytId}"></div></div>
      <div class="skel" aria-hidden="true"></div>
      <button class="cbtn cskip cback" data-cb="-10" type="button" aria-label="ترجيع 10 ثواني">${I.skip}<span>10</span></button>
      <button class="cbtn cplay" data-cp type="button" aria-label="تشغيل">${I.play}</button>
      <button class="cbtn cskip cfwd" data-cb="10" type="button" aria-label="تقديم 10 ثواني">${I.skip}<span>10</span></button>
      <div class="ctrls">
        <div class="cbar" data-cbar role="slider" aria-label="شريط التقدم"><div class="cfill" data-cfill></div><div class="cthumb" data-cthumb></div></div>
        <span class="ctime" data-ctime>0:00 / 0:00</span>
        <button class="cbtn" data-cv type="button" aria-label="الصوت">${I.vol}</button>
        <button class="cbtn" data-cf type="button" aria-label="تكبير الفيديو">${I.fs}</button>
      </div></div>`;

  let apiP = null;
  function loadApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (apiP) return apiP;
    apiP = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('yt timeout')), 12000);
      window.onYouTubeIframeAPIReady = () => { clearTimeout(t); res() };
      const sc = document.createElement('script');
      sc.src = 'https://www.youtube.com/iframe_api';
      sc.onerror = () => { clearTimeout(t); rej(new Error('yt load')) };
      document.head.appendChild(sc);
    });
    return apiP;
  }
  function poke(box) {
    box.classList.add('show');
    clearTimeout(box._hide);
    box._hide = setTimeout(() => {
      let st = -1; try { st = box._yt.getPlayerState() } catch (e) {}
      if (st === 1) box.classList.remove('show');
    }, 4000);
  }
  function paint(box) {
    const p = box._yt; if (!p) return;
    let st = -1, d = 0, t = 0;
    try { st = p.getPlayerState(); d = p.getDuration() || 0; t = p.getCurrentTime() || 0 } catch (e) { return }
    const pct = d ? (t / d * 100) : 0;
    const fill = box.querySelector('[data-cfill]'); if (fill) fill.style.width = pct + '%';
    const th = box.querySelector('[data-cthumb]'); if (th) th.style.left = pct + '%';
    const lab = box.querySelector('[data-ctime]'); if (lab) lab.textContent = fmtT(t) + ' / ' + fmtT(d);
    const btn = box.querySelector('[data-cp]'); if (btn) btn.innerHTML = st === 1 ? I.pause : I.play;
    const vol = box.querySelector('[data-cv]'); if (vol) { try { vol.innerHTML = p.isMuted() ? I.mute : I.vol } catch (e) {} }
    box.classList.toggle('paused', st !== 1);
  }
  /* تكبير داخل الصفحة نفسها (شغال في أي WebView من غير أي دعم أصلي) */
  function pfsOn(box) {
    box.classList.add('pfs');
    document.documentElement.classList.add('pfs-on');
    /* ستايل داخلي كمان، عشان التكبير يشتغل حتى لو نسخة الـCSS قديمة عند المستخدم */
    const st = box.style;
    st.position = 'fixed'; st.top = '0'; st.left = '0'; st.right = '0'; st.bottom = '0';
    st.width = '100vw'; st.height = '100vh'; st.maxWidth = 'none'; st.maxHeight = 'none';
    st.aspectRatio = 'auto'; st.margin = '0'; st.borderRadius = '0'; st.background = '#000';
    st.zIndex = '99999';
    const vid = box.querySelector('video');
    if (vid) { vid.style.objectFit = 'contain'; vid.style.width = '100%'; vid.style.height = '100%' }
    /* الإطار الاحتياطي بتاع درايف ميتعرضش فوق الفيديو */
    [].slice.call(box.querySelectorAll('iframe.embed')).forEach(f => { if (f.hidden || !f.getAttribute('src')) f.style.display = 'none' });
    poke(box);
  }
  function pfsOff(box) {
    box.classList.remove('pfs');
    document.documentElement.classList.remove('pfs-on');
    box.style.cssText = '';
    const vid = box.querySelector('video');
    if (vid) { vid.style.objectFit = ''; vid.style.width = ''; vid.style.height = '' }
  }
  function full(box) {
    if (box.classList.contains('pfs')) { pfsOff(box); return }
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document); return;
    }
    const vid = box.querySelector('video');
    const nativeFull = () => { try { if (vid && vid.webkitEnterFullscreen) { vid.webkitEnterFullscreen(); return true } } catch (e) {} return false };
    const fallback = () => { if (!nativeFull()) pfsOn(box) };
    const req = box.requestFullscreen || box.webkitRequestFullscreen || box.msRequestFullscreen;
    if (!req) { fallback(); return }
    try { Promise.resolve(req.call(box)).catch(fallback) } catch (e) { fallback() }
    /* لو التكبير الأصلي ما اشتغلش فعلًا (WebView)، نكبر جوه الصفحة */
    setTimeout(() => {
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      if (box.classList.contains('pfs')) return;
      fallback();
    }, 600);
  }
  if (!window.__pfsEsc) {
    window.__pfsEsc = 1;
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const b = document.querySelector('.vbox.pfs');
      if (b) { pfsOff(b); e.preventDefault() }
    });
  }
  /* ===== علامة مائية باسم المشاهد وإيميله =====
     بتتحرك على الفيديو، وبتتبع الحساب اللي بيفتح المشغل فعلًا. مش بتمنع التسجيل،
     بس أي تسريب بيتعرف منه صاحب الحساب اللي شغّل الفيديو. */
  const WM_SPOTS = [[6, 6], [56, 6], [6, 30], [56, 30], [6, 54], [56, 54]];
  function viewerTag() {
    try {
      if (typeof me === 'undefined' || !me) return null;
      const u = (typeof D !== 'undefined' && D.users ? D.users.filter(x => x.id === me)[0] : null) || {};
      const name = String(u.name || '').trim();
      const email = String(u.email || '').trim();
      if (!name && !email) return null;
      return { name: name, email: email };
    } catch (e) { return null }
  }
  function paintMark(box) {
    const tag = viewerTag();
    if (!tag) return;
    let w = box.querySelector('.vwn');
    if (!w) {
      w = document.createElement('span');
      w.className = 'vwn';
      w.setAttribute('aria-hidden', 'true');
      box.appendChild(w);
    }
    w.textContent = [tag.name, tag.email].filter(Boolean).join(' · ');
    const step = () => {
      const p = WM_SPOTS[Math.floor(Math.random() * WM_SPOTS.length)];
      w.style.left = p[0] + '%';
      w.style.top = p[1] + '%';
      w.style.opacity = (0.30 + Math.random() * 0.14).toFixed(2);
    };
    step();
    if (w._tm) clearInterval(w._tm);
    w._tm = setInterval(step, 9000);
    /* لو اتشالت أو اتخبّت من الـdevtools، بترجع تاني */
    if (!w._gd) {
      w._gd = 1;
      new MutationObserver(() => {
        if (!box.contains(w)) { box.appendChild(w); step(); }
      }).observe(box, { childList: true });
      new MutationObserver(() => {
        const st = w.style;
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) {
          st.display = ''; st.visibility = ''; step();
        }
      }).observe(w, { attributes: true, attributeFilter: ['style'] });
    }
  }

  function wire(box) {
    if (box._wired) return; box._wired = 1;
    paintMark(box);
    box.addEventListener('pointermove', () => poke(box));
    box.addEventListener('touchstart', () => poke(box), { passive: true });
    let drag = false;
    const preview = clientX => {
      const bar = box.querySelector('[data-cbar]'); if (!bar) return 0;
      const r = bar.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      let d = 0; try { d = box._yt.getDuration() || 0 } catch (e) {}
      const fill = box.querySelector('[data-cfill]'); if (fill) fill.style.width = (f * 100) + '%';
      const th = box.querySelector('[data-cthumb]'); if (th) th.style.left = (f * 100) + '%';
      const lab = box.querySelector('[data-ctime]'); if (lab) lab.textContent = fmtT(f * d) + ' / ' + fmtT(d);
      return f;
    };
    box.addEventListener('pointerdown', e => {
      const bar = e.target.closest('[data-cbar]'); if (!bar) return;
      drag = true; try { bar.setPointerCapture(e.pointerId) } catch (x) {}
      preview(e.clientX); poke(box); e.preventDefault();
    });
    box.addEventListener('pointermove', e => { if (drag) { preview(e.clientX); e.preventDefault() } });
    box.addEventListener('pointerup', e => {
      if (!drag) return; drag = false;
      const f = preview(e.clientX);
      try { box._yt.seekTo(f * (box._yt.getDuration() || 0), true) } catch (x) {}
      paint(box); poke(box);
    });
    box.addEventListener('pointercancel', () => { drag = false });
    box.addEventListener('click', e => {
      const cp = e.target.closest('[data-cp]'), cv = e.target.closest('[data-cv]'), cf = e.target.closest('[data-cf]'), cb = e.target.closest('[data-cb]'), bar = e.target.closest('[data-cbar]');
      if (cb) {
        e.preventDefault();
        const d = +cb.dataset.cb;
        try { box._yt.seekTo(Math.max(0, (box._yt.getCurrentTime() || 0) + d), true) } catch (x) {}
        paint(box); poke(box); return;
      }
      if (cp) { e.preventDefault(); try { box._yt.getPlayerState() === 1 ? box._yt.pauseVideo() : box._yt.playVideo() } catch (x) {} poke(box); return }
      if (cv) { e.preventDefault(); try { box._yt.isMuted() ? box._yt.unMute() : box._yt.mute() } catch (x) {} paint(box); poke(box); return }
      if (cf) { e.preventDefault(); full(box); return }
      if (bar) {
        e.preventDefault();
        const r = bar.getBoundingClientRect(); const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        try { box._yt.seekTo(frac * (box._yt.getDuration() || 0), true) } catch (x) {}
        paint(box); poke(box); return;
      }
    });
  }
  function fb(el, box) {
    if (!el || !box || box.dataset.fb) return; box.dataset.fb = '1';
    el.innerHTML = `<iframe src="https://www.youtube.com/embed/${el.dataset.yt}?rel=0&playsinline=1" title="فيديو" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen webkitallowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    box.classList.add('ready');
  }
  /* أي <video> عادي (تخزين المنصة أو درايف) بنلفّه بنفس كنترولز المنصة */
  function bindNative(box, vid) {
    box._yt = {
      getCurrentTime: () => vid.currentTime || 0,
      getDuration: () => vid.duration || 0,
      getPlayerState: () => (vid.paused || vid.ended ? 2 : 1),
      seekTo: t => { try { vid.currentTime = t } catch (e) {} },
      playVideo: () => { const p = vid.play(); if (p && p.catch) p.catch(() => {}) },
      pauseVideo: () => vid.pause(),
      isMuted: () => vid.muted,
      mute: () => { vid.muted = true },
      unmute: () => { vid.muted = false }
    };
    ['timeupdate', 'play', 'pause', 'ended', 'volumechange'].forEach(ev => vid.addEventListener(ev, () => { paint(box); poke(box) }));
    vid.addEventListener('loadedmetadata', () => {
      if (vid.videoHeight && vid.videoHeight > vid.videoWidth && !box.classList.contains('vert') && !box.classList.contains('drv')) box.classList.add('vert');
      box.classList.add('ready');
      paint(box); poke(box);
      clearInterval(box._iv); box._iv = setInterval(() => paint(box), 500);
    });
    paint(box); poke(box);
    return box._yt;
  }

  function initFile() {
    [].slice.call(document.querySelectorAll('.vbox:not(.drv) video.dvid')).forEach(vid => {
      const box = vid.closest('.vbox'); if (!box || box._finit) return; box._finit = 1;
      wire(box);
      bindNative(box, vid);
    });
  }

  function initDrive() {
    [].slice.call(document.querySelectorAll('.vbox.drv')).forEach(box => {
      if (box._drw) return; box._drw = 1;
      wire(box);
      const vid = box.querySelector('video.dvid');
      const fr = box.querySelector('iframe.embed');
      const dropCtrls = () => {
        [].slice.call(box.querySelectorAll('[data-cp],[data-cb],[data-cv],.ctrls')).forEach(e => e.remove());
        const h = box.querySelector('.dhint'); if (h) h.remove();
      };
      /* مش قادر يشغّل الملف مباشرة → نرجع لإطار درايف، ولو ده كمان فشل تظهر رسالة واضحة */
      const toIframe = () => {
        if (box.dataset.fb) return; box.dataset.fb = '1';
        if (vid) vid.remove();
        dropCtrls();
        box._yt = null;
        if (fr) { fr.hidden = false; if (!fr.getAttribute('src')) fr.src = fr.dataset.src; }
        box.classList.add('ready');
      };
      if (!vid) { toIframe(); return }
      bindNative(box, vid);
      vid.addEventListener('error', toIframe, { once: true });
      vid.src = vid.dataset.src;
      setTimeout(() => { if (!box.classList.contains('ready')) toIframe() }, 6000);
    });
  }

  let tapBound = 0;
  function initPlayers() {
    const mounts = [].slice.call(document.querySelectorAll('.ytm[data-yt]'));
    if (!mounts.length) return;
    if (!tapBound) {
      tapBound = 1;
      document.addEventListener('pointerdown', () => {
        [].slice.call(document.querySelectorAll('.vbox.ytv,.vbox.drv')).forEach(b => { if (b._yt) poke(b) });
      }, true);
    }
    loadApi().then(() => {
      mounts.forEach(el => {
        if (el.dataset.init) return; el.dataset.init = '1';
        const box = el.closest('.vbox'); if (!box) return;
        wire(box);
        try {
          box._yt = new window.YT.Player(el, {
            videoId: el.dataset.yt,
            playerVars: { controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, fs: 0, disablekb: 0 },
            events: {
              onReady: ev => {
                box.classList.add('ready');
                const f = ev.target.getIframe();
                f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen');
                f.setAttribute('allowfullscreen', '');
                f.setAttribute('title', 'فيديو');
                paint(box); poke(box);
                clearInterval(box._iv); box._iv = setInterval(() => paint(box), 500);
              },
              onStateChange: () => { paint(box); poke(box) }
            }
          });
        } catch (err) { fb(el, box) }
      });
    }).catch(() => mounts.forEach(el => fb(el, el.closest('.vbox'))));
  }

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
        return ytPlayer(v, id);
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
      render(v) {
        const id = (String(v.url || '').match(/\/d\/([-\w]{10,})/) || String(v.url || '').match(/[?&]id=([-\w]{10,})/) || [])[1] || '';
        if (!id) return '<div class="vbox drv"><div class="dno"><b>لينك درايف مش صالح</b><span>الصق لينك الفيديو من درايف تاني.</span></div></div>';
        const prev = 'https://drive.google.com/file/d/' + id + '/preview';
        /* جوه التطبيق (WebView) الطلبات بتطلع من غير Referer، ومفتاح درايف مقيّد بالموقع فبيرجع 403.
           فبنستخدم مشغل درايف نفسه (إطار) — من غير مفتاح ولا Referer. */
        const ua = navigator.userAgent || '';
        const inApp = /;\s*wv\)/i.test(ua) || /Version\/4\.0/i.test(ua);
        if (inApp) return `<div class="vbox drv${v.vertical ? ' vert' : ''}" data-vb="${esc(v.id)}" data-id="${esc(id)}">
      <div class="stage"><iframe class="embed" title="فيديو درايف" src="${esc(prev)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen webkitallowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <div class="skel" aria-hidden="true"></div>
      </div>`;
        const key = (typeof DRIVE_API_KEY !== 'undefined' && DRIVE_API_KEY) ? String(DRIVE_API_KEY) : '';
        /* بمفتاح Drive API: اللينك بيسمح للمشغل بتاعنا يقرأ ويقطّع (Range) فالسحب شغال.
           من غير مفتاح: اللينك المباشر القديم (درايف بتمنعه بـCORP فبيرجع لإطار درايف). */
        const direct = key
          ? 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media&key=' + encodeURIComponent(key)
          : 'https://drive.usercontent.google.com/download?id=' + id + '&export=view';
        const corsAttr = key ? ' crossorigin="anonymous"' : '';
        return `<div class="vbox drv${v.vertical ? ' vert' : ''}" data-vb="${esc(v.id)}" data-id="${esc(id)}">
      <div class="stage">
        <video class="dvid" playsinline preload="metadata"${corsAttr} data-src="${esc(direct)}"></video>
        <iframe class="embed" title="فيديو درايف" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen webkitallowfullscreen referrerpolicy="strict-origin-when-cross-origin" data-src="${esc(prev)}" hidden></iframe>
        <div class="dno" data-dno hidden><b>لينك درايف مش صالح</b><span>الصق لينك الفيديو من درايف تاني.</span></div>
      </div>
      <div class="skel" aria-hidden="true"></div>
      <button class="cbtn cskip cback" data-cb="-10" type="button" aria-label="ترجيع 10 ثواني">${I.skip}<span>10</span></button>
      <button class="cbtn cplay" data-cp type="button" aria-label="تشغيل">${I.play}</button>
      <button class="cbtn cskip cfwd" data-cb="10" type="button" aria-label="تقديم 10 ثواني">${I.skip}<span>10</span></button>
      <div class="ctrls">
        <div class="cbar" data-cbar role="slider" aria-label="شريط التقدم"><div class="cfill" data-cfill></div><div class="cthumb" data-cthumb></div></div>
        <span class="ctime" data-ctime>0:00 / 0:00</span>
        <button class="cbtn" data-cv type="button" aria-label="الصوت">${I.vol}</button>
        <button class="cbtn" data-cf type="button" aria-label="تكبير الفيديو">${I.fs}</button>
      </div>
      <button class="cbtn cfs2" data-cf type="button" aria-label="تكبير الفيديو">${I.fs}</button>
      </div>`;
      }
    },

    /* ملف مرفوع على تخزين المنصة: بيتعرض بمشغل الفيديو العادي */
    file: {
      label: 'ملف على التخزين',
      hint: '',
      parse() { return null }, /* الملفات بتترفع من «فيديوهاتي»، مش بلينك */
      render(v) {
        return `<div class="vbox${v.vertical ? ' vert' : ''}" data-vb="${esc(v.id)}">
      <div class="stage"><video class="dvid" playsinline preload="metadata" data-v="${esc(v.id)}"></video></div>
      <div class="skel" aria-hidden="true"></div>
      <button class="cbtn cskip cback" data-cb="-10" type="button" aria-label="ترجيع 10 ثواني">${I.skip}<span>10</span></button>
      <button class="cbtn cplay" data-cp type="button" aria-label="تشغيل">${I.play}</button>
      <button class="cbtn cskip cfwd" data-cb="10" type="button" aria-label="تقديم 10 ثواني">${I.skip}<span>10</span></button>
      <div class="ctrls">
        <div class="cbar" data-cbar role="slider" aria-label="شريط التقدم"><div class="cfill" data-cfill></div><div class="cthumb" data-cthumb></div></div>
        <span class="ctime" data-ctime>0:00 / 0:00</span>
        <button class="cbtn" data-cv type="button" aria-label="الصوت">${I.vol}</button>
        <button class="cbtn" data-cf type="button" aria-label="تكبير الفيديو">${I.fs}</button>
      </div>
      </div>`;
      }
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
    initPlayers();
    initFile();
    initDrive();
  }

  /* ===== الفيديو الطولي (عمودي) =====
     الطولي بيتحدد من تلات حاجات: لينك shorts وقت الإضافة، أو أبعاد الملف المرفوع،
     أو اختيار المدرس نفسه (زرار «تحويل لعمودي» في فيديوهاتي). */
  function markVerticalFiles() {
    for (const el of document.querySelectorAll('video[data-v]')) {
      const box = el.closest('.vbox'); if (!box || box.classList.contains('vert')) continue;
      const check = () => { if (el.videoHeight && el.videoHeight > el.videoWidth) box.classList.add('vert') };
      if (el.readyState >= 1) check(); else el.addEventListener('loadedmetadata', check, { once: true });
    }
  }

  /* الصيغ المقبولة للعرض في فورم الإضافة */
  const formats = () => LINK_ORDER.map(k => SOURCES[k].hint).join(' — ');

  return { SOURCES, parse, render, mount, formats };
})();
