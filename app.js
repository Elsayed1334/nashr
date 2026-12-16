/* مركز النشر — شبكة إتقان
   لوحة واحدة: تحرير منشور + اختيار الصفحات + معاينة + طابور «جاهز للنشر» في Firestore. */
(function () {
  'use strict';

  var FB = { k: 'AIzaSyCWFxI-jWaO6XjdHCC8AAb780wjeWThg8U', p: 'itqan-ifrs' };
  var COLL = 'hub_posts';
  var LS_KEY = 'itqan-hub-local-queue';

  var PLATFORMS = {
    facebook: { label: 'فيسبوك', limit: 63206, cls: 'fb' },
    instagram: { label: 'انستجرام', limit: 2200, cls: 'ig' },
    tiktok: { label: 'تيك توك', limit: 2200, cls: 'tt' },
    x: { label: 'إكس', limit: 280, cls: 'x' },
    youtube: { label: 'يوتيوب', limit: 5000, cls: 'yt' },
    linkedin: { label: 'لينكدإن', limit: 3000, cls: 'fb' }
  };

  var ACCOUNTS = [
    { id: 'fb-nour', plat: 'facebook', name: 'نور الله', sub: 'صفحة فيسبوك', live: true },
    { id: 'fb-hawadeet', plat: 'facebook', name: 'حواديت آخر الليل', sub: 'صفحة فيسبوك', live: true },
    { id: 'fb-hatstaghreb', plat: 'facebook', name: 'هتستغرب', sub: '61596809290956', live: true },
    { id: 'fb-jawib', plat: 'facebook', name: 'جاوب لو تقدر', sub: '61596678736730', live: true },
    { id: 'fb-zakirat', plat: 'facebook', name: 'ذاكرة الحضارات', sub: 'لسه بتتفتح', live: false },
    { id: 'ig-main', plat: 'instagram', name: 'حساب انستجرام', sub: 'محتاج ربط الحساب', live: false },
    { id: 'tt-main', plat: 'tiktok', name: 'حساب تيك توك', sub: 'محتاج ربط الحساب', live: false },
    { id: 'x-main', plat: 'x', name: 'إكس — Elsayed22764905', sub: 'حساب شخصي', live: true },
    { id: 'li-main', plat: 'linkedin', name: 'لينكدإن — Elsayed Ibrahim', sub: 'حساب شخصي', live: true },
    { id: 'yt-nour', plat: 'youtube', name: 'قناة نور الله', sub: 'يوتيوب', live: true },
    { id: 'yt-hatstaghreb', plat: 'youtube', name: 'هتستغرب', sub: 'يوتيوب', live: true },
    { id: 'yt-zakirat', plat: 'youtube', name: 'ذاكرة الحضارات', sub: 'لسه بتتفتح', live: false }
  ];

  var API_STATE = [
    { name: 'فيسبوك (الصفحات)', st: 'يحتاج موافقة', cls: 'warn',
      txt: 'Meta Graph API للنشر على صفحة يحتاج Meta App + Page Access Token بصلاحية pages_manage_posts ومراجعة من ميتا. غير متاح حاليًا، فالنشر بيتم من جلسات الصفحات عندنا.' },
    { name: 'انستجرام', st: 'يحتاج موافقة', cls: 'warn',
      txt: 'يحتاج حساب Instagram Business أو Creator مربوط بصفحة فيسبوك، وصلاحية instagram_content_publish مع مراجعة. الأصعب بعد تيك توك.' },
    { name: 'تيك توك', st: 'الأشد', cls: 'warn',
      txt: 'Content Posting API بيتطلب app audit ومراجعة استخدام، ومحدود للحسابات الموثقة. أشد المنصات كلها، واللينكات فيها بتقلل الوصول.' },
    { name: 'إكس (تويتر)', st: 'يحتاج حساب مطوّر', cls: 'warn',
      txt: 'X API v2 للنشر بيتطلب حساب مطوّر وخطة مدفوعة (Basic تقريبًا 200 دولار شهريًا). الحساب المجاني مابينشرش.' },
    { name: 'يوتيوب', st: 'ممكن لاحقًا', cls: 'ok',
      txt: 'YouTube Data API v3 بيرفع الفيديو بـ OAuth، بس الكوتة 10,000 وحدة/يوم والفيديو الواحد تقريبًا 1,600، يعني 6 فيديوهات باليوم، ومحتاج audit للقناة.' },
    { name: 'الطابور (الحالي)', st: 'شغال', cls: 'ok',
      txt: 'كل منشور بيتحفظ في Firestore بحالته لكل صفحة، وبيتنفّذ من فريق إتقان بنفس النص والصورة على الصفحات اللي اخترتها.' }
  ];

  var state = {
    user: null, db: null, auth: null, mode: 'local',
    text: '', link: '', media: '', mediaType: '', ytTitle: '', ytDesc: '',
    targets: {}, previewTab: 'facebook', queue: [], local: []
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function arDate(ms) {
    try {
      return new Date(ms).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return new Date(ms).toISOString(); }
  }

  /* ---------- firebase ---------- */
  function initFirebase() {
    if (typeof firebase === 'undefined') { state.mode = 'local'; return; }
    try {
      firebase.initializeApp({
        apiKey: FB.k,
        authDomain: FB.p + '.firebaseapp.com',
        projectId: FB.p,
        storageBucket: FB.p + '.appspot.com'
      });
      state.auth = firebase.auth();
      state.db = firebase.firestore();
      state.mode = 'cloud';
    } catch (e) {
      state.mode = 'local';
      console.warn('firebase init failed', e);
    }
  }

  function renderAuth() {
    var area = $('auth-area');
    if (state.mode === 'local') {
      area.innerHTML = '<span class="who">وضع محلي (بدون اتصال)</span>';
      $('login-card').hidden = true;
      return;
    }
    if (state.user) {
      area.innerHTML = '<span class="who">' + esc(state.user.email || state.user.displayName || 'داخل') +
        '</span><button class="btn ghost sm" id="btn-logout">خروج</button>';
      $('login-card').hidden = true;
      $('compose-hint').textContent = 'الزرار بيحفظ المنشور في الطابور وبيجهّز طلب لإنستنكت بالنص والصورة والصفحات.';
      $('btn-logout').onclick = function () { state.auth.signOut(); };
    } else {
      area.innerHTML = '<button class="btn ghost" id="btn-login">تسجيل الدخول</button>';
      $('btn-login').onclick = function () { $('login-card').hidden = false; $('li-email').focus(); };
      $('login-card').hidden = false;
      $('compose-hint').textContent = 'بدون تسجيل دخول: المنشور بيتحفظ على جهازك وبيتجهّز طلب لإنستنكت. سجّل الدخول لو عايزه يتحفظ في الطابور على السحابة.';
    }
  }

  function loginError(msg) {
    var p = $('login-err');
    p.textContent = msg; p.hidden = !msg;
  }

  function wireAuth() {
    if (state.mode === 'local') return;
    $('btn-email-login').onclick = function () {
      loginError('');
      var em = $('li-email').value.trim(), pw = $('li-pass').value;
      if (!em || !pw) { loginError('اكتب البريد وكلمة المرور'); return; }
      state.auth.signInWithEmailAndPassword(em, pw).catch(function (e) {
        loginError(translateAuthError(e));
      });
    };
    $('btn-google-login').onclick = function () {
      loginError('');
      var prov = new firebase.auth.GoogleAuthProvider();
      state.auth.signInWithPopup(prov).catch(function (e) {
        loginError(translateAuthError(e));
      });
    };
    state.auth.onAuthStateChanged(function (u) {
      state.user = u || null;
      renderAuth();

      if (u) { loginError(''); $('li-pass').value = ''; }
      loadQueue();
    });
  }

  function translateAuthError(e) {
    var c = (e && e.code) || '';
    if (c.indexOf('wrong-password') >= 0 || c.indexOf('invalid-credential') >= 0) return 'كلمة المرور غير صحيحة';
    if (c.indexOf('user-not-found') >= 0) return 'مفيش حساب بالبريد ده';
    if (c.indexOf('popup-closed') >= 0) return 'اتقفلت نافذة جوجل قبل الدخول';
    if (c.indexOf('unauthorized-domain') >= 0) return 'الدومين ده مش مصرّح بيه في Firebase (لازم يتضاف في Authorized domains)';
    if (c.indexOf('too-many-requests') >= 0) return 'محاولات كتير، جرب بعد شوية';
    return (e && e.message) || 'حصل خطأ في الدخول';
  }

  /* ---------- queue ---------- */
  function loadLocal() {
    try { state.local = JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (e) { state.local = []; }
    state.queue = state.local.slice();
    renderQueue();
  }
  function saveLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state.local)); } catch (e) {}
    state.queue = state.local.slice();
    renderQueue();
  }

  function loadQueue() {
    if (state.mode === 'local' || !state.db) { loadLocal(); return; }
    if (!state.user) {
      state.queue = [];
      renderQueue();
      $('queue-list').innerHTML = '<div class="empty">سجّل الدخول عشان تشوف طابور «جاهز للنشر». الطابور خاص بحسابك.</div>';
      return;
    }
    state.db.collection(COLL).orderBy('ts', 'desc').limit(60).onSnapshot(function (snap) {
      var rows = [];
      snap.forEach(function (d) {
        var v = d.data() || {};
        v.id = d.id;
        rows.push(v);
      });
      state.queue = rows;
      renderQueue();
    }, function (err) {
      console.warn('queue error', err);
      var box = $('queue-list');
      box.innerHTML = '<div class="empty">مش قادر أقرأ الطابور: ' + esc(err.code || err.message || 'خطأ') +
        '<br>لو الرسالة permission-denied يبقى قواعد Firestore محتاجة تتحدّث (الملف firestore.rules في المستودع).</div>';
    });
  }

  function renderQueue() {
    var box = $('queue-list');
    var rows = state.queue || [];
    $('queue-count').textContent = rows.length;
    if (!rows.length) {
      box.innerHTML = '<div class="empty">مفيش منشورات في الطابور. اكتب منشور فوق واضغط «انشر».</div>';
      return;
    }
    var html = '';
    rows.forEach(function (p) {
      var chips = (p.targets || []).map(function (t) {
        var a = ACCOUNTS.filter(function (x) { return x.id === t; })[0];
        return '<span class="chip">' + esc(a ? a.name : t) + '</span>';
      }).join('');
      var st = p.status === 'published' ? '<span class="chip ok">اتنشر</span>' : '<span class="chip warn">جاهز للنشر</span>';
      html += '<div class="qi" data-id="' + esc(p.id) + '">' +
        '<div class="qi-top"><div class="qi-text">' + esc((p.text || '').slice(0, 420)) + '</div>' + st + '</div>' +
        (p.link ? '<div class="qi-meta" dir="ltr" style="text-align:left">' + esc(p.link) + '</div>' : '') +
        '<div class="qi-meta">' + chips + '<span>·</span><span>' + esc(arDate(p.ts || Date.now())) + '</span></div>' +
        '<div class="qi-actions" style="margin-top:10px">' +
        '<button class="btn ghost xs" data-act="copy">نسخ النص</button>' +
        '<button class="btn ghost xs" data-act="edit">تعديل</button>' +
        (p.status === 'published' ? '' : '<button class="btn ghost xs" data-act="done">تم النشر</button>') +
        '<button class="btn ghost xs" data-act="del">حذف</button>' +
        '</div></div>';
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('.qi'), function (el) {
      var id = el.getAttribute('data-id');
      var post = rows.filter(function (r) { return r.id === id; })[0];
      el.addEventListener('click', function (ev) {
        var act = ev.target && ev.target.getAttribute('data-act');
        if (!act || !post) return;
        if (act === 'copy') {
          copyText(post.text || '');
        } else if (act === 'edit') {
          loadIntoComposer(post);
        } else if (act === 'done') {
          setStatus(post, 'published');
        } else if (act === 'del') {
          removePost(post);
        }
      });
    });
  }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { toast('اتنسخ'); }, function () { toast('مش قادر أنسخ'); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('اتنسخ'); } catch (e) { toast('مش قادر أنسخ'); }
      document.body.removeChild(ta);
    }
  }

  function setStatus(post, status) {
    if (state.mode === 'local' || !state.db) {
      post.status = status;
      state.local = state.local.map(function (r) { return r.id === post.id ? post : r; });
      saveLocal(); toast('اتحدّث محليًا'); return;
    }
    state.db.collection(COLL).doc(post.id).update({ status: status })
      .then(function () { toast('اتحدّث'); })
      .catch(function (e) { toast('فشل التحديث: ' + (e.code || e.message)); });
  }

  function removePost(post) {
    if (!confirm('تحذف المنشور من الطابور؟')) return;
    if (state.mode === 'local' || !state.db) {
      state.local = state.local.filter(function (r) { return r.id !== post.id; });
      saveLocal(); return;
    }
    state.db.collection(COLL).doc(post.id).delete()
      .then(function () { toast('اتحذف'); })
      .catch(function (e) { toast('فشل الحذف: ' + (e.code || e.message)); });
  }

  function loadIntoComposer(p) {
    $('post-text').value = p.text || '';
    $('post-link').value = p.link || '';
    $('post-media-url').value = (p.media && p.mediaType !== 'image') ? p.media : '';
    state.media = (p.mediaType === 'image') ? (p.media || '') : '';
    state.mediaType = state.media ? 'image' : '';
    $('yt-title').value = p.ytTitle || '';
    $('yt-desc').value = p.ytDesc || '';
    state.targets = {};
    (p.targets || []).forEach(function (t) { state.targets[t] = true; });
    syncComposer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('المنشور اتحمّل في المحرر');
  }

  /* ---------- composer ---------- */
  function renderTargets() {
    var box = $('targets');
    var html = '';
    var order = ['facebook', 'linkedin', 'instagram', 'tiktok', 'x', 'youtube'];
    order.forEach(function (pl) {
      var list = ACCOUNTS.filter(function (a) { return a.plat === pl; });
      if (!list.length) return;
      html += '<div class="tgroup">' + esc(PLATFORMS[pl].label) + '</div>';
      list.forEach(function (a) {
        var on = !!state.targets[a.id];
        html += '<label class="titem' + (on ? ' on' : '') + '" data-id="' + esc(a.id) + '">' +
          '<input type="checkbox"' + (on ? ' checked' : '') + '>' +
          '<span class="dot' + (a.live ? ' live' : '') + '"></span>' +
          '<span><span class="tname">' + esc(a.name) + '</span><br><span class="tsub">' + esc(a.sub) + '</span></span>' +
          '</label>';
      });
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('.titem'), function (el) {
      var cb = el.querySelector('input');
      cb.addEventListener('change', function () {
        var id = el.getAttribute('data-id');
        if (cb.checked) { state.targets[id] = true; el.classList.add('on'); }
        else { delete state.targets[id]; el.classList.remove('on'); }
        renderPreview();
      });
    });
  }

  function selectedPlatforms() {
    var set = {};
    Object.keys(state.targets).forEach(function (id) {
      var a = ACCOUNTS.filter(function (x) { return x.id === id; })[0];
      if (a) set[a.plat] = true;
    });
    return set;
  }

  function renderPreviewTabs() {
    var sel = selectedPlatforms();
    var keys = Object.keys(sel);
    if (!keys.length) keys = ['facebook'];
    if (keys.indexOf(state.previewTab) < 0) state.previewTab = keys[0];
    $('preview-tabs').innerHTML = keys.map(function (k) {
      return '<button class="tab' + (k === state.previewTab ? ' on' : '') + '" data-tab="' + k + '">' +
        esc(PLATFORMS[k].label) + '</button>';
    }).join('');
    Array.prototype.forEach.call($('preview-tabs').querySelectorAll('.tab'), function (b) {
      b.onclick = function () { state.previewTab = b.getAttribute('data-tab'); renderPreviewTabs(); renderPreview(); };
    });
  }

  function previewAccount(plat) {
    var id = Object.keys(state.targets).filter(function (t) {
      var a = ACCOUNTS.filter(function (x) { return x.id === t; })[0];
      return a && a.plat === plat;
    })[0];
    return ACCOUNTS.filter(function (x) { return x.id === id; })[0] || { name: PLATFORMS[plat].label };
  }

  function renderPreview() {
    renderPreviewTabs();
    var plat = state.previewTab;
    var meta = PLATFORMS[plat];
    var acc = previewAccount(plat);
    var text = $('post-text').value || '';
    var link = $('post-link').value || '';
    var media = state.media || $('post-media-url').value || '';
    var isImg = state.mediaType === 'image' || (media && !/\.(mp4|mov|webm)(\?|$)/i.test(media));
    var title = $('yt-title').value || '';

    var body = '';
    if (plat === 'youtube') {
      body = '<div class="pv yt">' +
        '<div class="pv-media">' + (isImg && media ? '<img src="' + esc(media) + '" alt="">' : 'صورة الفيديو (Thumbnail)') + '</div>' +
        '<div class="pv-head"><div class="pv-ava">' + esc((acc.name || 'ق').slice(0, 1)) + '</div>' +
        '<div><div class="pv-name">' + esc(title || 'عنوان الفيديو') + '</div>' +
        '<div class="pv-sub">' + esc(acc.name) + ' · الآن</div></div></div>' +
        '<div class="pv-text">' + esc(($('yt-desc').value || text).slice(0, 600)) + '</div>' +
        '</div>';
    } else {
      body = '<div class="pv ' + meta.cls + '">' +
        '<div class="pv-head"><div class="pv-ava">' + esc((acc.name || 'ص').slice(0, 1)) + '</div>' +
        '<div><div class="pv-name">' + esc(acc.name) + '</div><div class="pv-sub">' +
        (plat === 'x' ? 'الآن' : 'الآن · عام') + '</div></div></div>' +
        '<div class="pv-text">' + esc(text || 'نص المنشور هيظهر هنا') + '</div>' +
        (media ? '<div class="pv-media">' + (isImg ? '<img src="' + esc(media) + '" alt="">' : 'فيديو') + '</div>' : '') +
        (link ? '<div class="pv-link">' + esc(link) + '</div>' : '') +
        '<div class="pv-foot"><span>أعجبني</span><span>تعليق</span><span>مشاركة</span></div>' +
        '</div>';
    }
    var note = '';
    if (plat === 'x' && text.length > 280) note = 'النص أطول من 280 حرف — إكس هيقصه.';
    else if (plat === 'instagram' && !media) note = 'انستجرام محتاج صورة أو فيديو مع المنشور.';
    $('preview-body').innerHTML = body + (note ? '<div class="pv-note">' + esc(note) + '</div>' : '');
  }

  function syncComposer() {
    var t = $('post-text').value || '';
    var n = t.length;
    $('counter').textContent = n + ' حرف';
    renderPreview();
  }

  function compressImage(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1000, w = img.width, h = img.height;
        if (w > max || h > max) {
          var r = Math.min(max / w, max / h);
          w = Math.round(w * r); h = Math.round(h * r);
        }
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        var out = c.toDataURL('image/jpeg', 0.82);
        cb(out);
      };
      img.onerror = function () { cb(null); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  function setMedia(src, type, label) {
    state.media = src; state.mediaType = type;
    var wrap = $('media-preview');
    if (!src) { wrap.hidden = true; $('media-img').hidden = true; renderPreview(); return; }
    wrap.hidden = false;
    if (type === 'image') {
      $('media-img').src = src; $('media-img').hidden = false;
      $('media-meta').textContent = label || ('صورة · ' + Math.round(src.length / 1024) + ' كيلوبايت');
    } else {
      $('media-img').hidden = true;
      $('media-meta').textContent = label || src;
    }
    renderPreview();
  }

  function collectPost(status) {
    var text = $('post-text').value.trim();
    var targets = Object.keys(state.targets);
    if (!text) { toast('اكتب نص المنشور الأول'); return null; }
    if (!targets.length) { toast('اختار صفحة واحدة على الأقل'); return null; }
    var media = state.media || $('post-media-url').value.trim();
    return {
      uid: state.user ? state.user.uid : 'local',
      by: state.user ? (state.user.email || '') : 'local',
      ts: Date.now(),
      text: text,
      link: $('post-link').value.trim(),
      media: media || '',
      mediaType: state.mediaType || (media ? 'link' : ''),
      ytTitle: $('yt-title').value.trim(),
      ytDesc: $('yt-desc').value.trim(),
      targets: targets,
      status: status || 'queued'
    };
  }

  function nameOf(id) {
    var a = ACCOUNTS.filter(function (x) { return x.id === id; })[0];
    return a ? a.name : id;
  }

  function handoffText(post) {
    var lines = ['طلب نشر من مركز النشر'];
    lines.push('الصفحات: ' + (post.targets || []).map(nameOf).join(' · '));
    if (post.ytTitle) lines.push('عنوان يوتيوب: ' + post.ytTitle);
    lines.push('', post.text);
    if (post.link) lines.push('', post.link);
    if (post.media) lines.push('', post.mediaType === 'image' ? '[معاه صورة — محفوظة في اللوحة]' : '[فيديو] ' + post.media);
    if (post.ytDesc) lines.push('', 'وصف يوتيوب: ' + post.ytDesc);
    return lines.join('\n');
  }

  function handoff(post, savedInCloud) {
    var msg = handoffText(post);
    var after = function (how) {
      var base = savedInCloud ? 'اتحفظ في الطابور' : 'اتحفظ على الجهاز';
      if (how === 'shared') toast(base + ' — كمّل إرسال الرسالة لإنستنكت');
      else toast(base + ' — الطلب اتنسخ، ابعته لإنستنكت في المحادثة');
    };
    if (navigator.share) {
      navigator.share({ title: 'طلب نشر — مركز النشر', text: msg })
        .then(function () { after('shared'); })
        .catch(function () { copyText(msg); after('copied'); });
    } else {
      copyText(msg);
      after('copied');
    }
  }

  function submit(status) {
    var post = collectPost(status);
    if (!post) return;
    if (state.mode === 'local' || !state.db || !state.user) {
      post.id = 'l' + Date.now();
      state.local.unshift(post);
      saveLocal();
      clearComposer();
      handoff(post, false);
      return;
    }
    var btn = $('btn-publish'); btn.disabled = true;
    state.db.collection(COLL).add(post).then(function () {
      clearComposer();
      handoff(post, true);
    }).catch(function (e) {
      console.warn(e);
      toast('فشل الحفظ: ' + (e.code || e.message));
    }).then(function () { btn.disabled = false; });
  }

  function clearComposer() {
    $('post-text').value = ''; $('post-link').value = '';
    $('post-media-url').value = ''; $('yt-title').value = ''; $('yt-desc').value = '';
    state.targets = {}; setMedia('', '', ''); renderTargets(); syncComposer();
  }

  /* ---------- api table ---------- */
  function renderApi() {
    $('api-table').innerHTML = API_STATE.map(function (a) {
      return '<div class="api-item"><span class="chip ' + a.cls + ' st">' + esc(a.st) + '</span>' +
        '<b>' + esc(a.name) + '</b><p>' + esc(a.txt) + '</p></div>';
    }).join('');
  }

  /* ---------- boot ---------- */
  function boot() {
    initFirebase();
    renderAuth();
    wireAuth();
    renderTargets();
    renderApi();
    renderPreview();

    $('post-text').addEventListener('input', syncComposer);
    $('post-link').addEventListener('input', renderPreview);
    $('post-media-url').addEventListener('input', function () {
      var u = $('post-media-url').value.trim();
      if (u) setMedia(u, /\.(mp4|mov|webm)(\?|$)/i.test(u) ? 'video' : 'image', u);
      else setMedia('', '', '');
    });
    $('btn-pick-media').onclick = function () { $('post-media-file').click(); };
    $('post-media-file').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      if (f.size > 8 * 1024 * 1024) { toast('الصورة كبيرة — خليها أقل من 8 ميجا'); return; }
      compressImage(f, function (d) {
        if (!d) { toast('مش قادر أقرأ الصورة'); return; }
        setMedia(d, 'image', 'صورة محمّلة · ' + Math.round(d.length / 1024) + ' كيلوبايت');
      });
    });
    $('btn-clear-media').onclick = function () { $('post-media-url').value = ''; setMedia('', '', ''); };
    $('btn-all').onclick = function () { ACCOUNTS.forEach(function (a) { state.targets[a.id] = true; }); renderTargets(); renderPreview(); };
    $('btn-none').onclick = function () { state.targets = {}; renderTargets(); renderPreview(); };
    $('btn-publish').onclick = function () { submit('queued'); };
    $('btn-draft').onclick = function () { submit('draft'); };
    $('btn-refresh').onclick = function () { loadQueue(); toast('اتحدّث'); };
    $('btn-copy-json').onclick = function () {
      var rows = (state.queue || []).map(function (p) {
        return { text: p.text, link: p.link, media: p.media, mediaType: p.mediaType, targets: p.targets, status: p.status, ts: p.ts };
      });
      copyText(JSON.stringify(rows, null, 2));
    };

    /* --- prefill من موقع شريك (اقتباس وغيره) --- */
    try {
      var qp = new URLSearchParams(location.search);
      var pfText = qp.get('text'), pfLink = qp.get('link'), pfImg = qp.get('img'), pfFrom = qp.get('from');
      if (pfText || pfLink || pfImg) {
        if (pfText) { $('post-text').value = pfText; state.text = pfText; }
        if (pfLink) { $('post-link').value = pfLink; state.link = pfLink; }
        if (pfImg) { $('post-media-url').value = pfImg; setMedia(pfImg, 'image', pfImg); }
        syncComposer();
        renderPreview();
        toast('النص جاهز من ' + (pfFrom || 'موقع شريك') + ' — اختار الصفحات وانشر');
      }
    } catch (e) {}

    $('btn-publish').disabled = false;
    $('btn-draft').disabled = false;
    if (state.mode === 'local') loadLocal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
