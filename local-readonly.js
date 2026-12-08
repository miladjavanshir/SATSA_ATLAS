/* ==========================================================================
   نسخهٔ محلی (Local) — فقط مشاهده و جست‌وجو
   --------------------------------------------------------------------------
   این فایل فقط در نسخهٔ محلی بارگذاری می‌شود و کارهای زیر را انجام می‌دهد:
   ۱) محتوا را از snapshot همراه بسته می‌خواند (بدون اینترنت، بدون Supabase)؛
   ۲) هیچ ویرایشی ممکن نیست: isEditor() در این نسخه همیشه false است و هر
      contenteditable که از راه دیگری روشن شود، بلافاصله خاموش می‌شود؛
   ۳) سرویس ابری خاموش است و تابع دسترسی به Supabase عمداً خطا می‌دهد
      (هیچ درخواستی به بیرون فرستاده نمی‌شود).
   ========================================================================== */
(function () {
  'use strict';

  window.LOCAL_MODE = true;
  document.documentElement.dataset.localMode = '1';

  var snapshot = window.LOCAL_SNAPSHOT || { pages: [] };
  var pages = Array.isArray(snapshot.pages) ? snapshot.pages : [];
  var byPage = new Map();
  pages.forEach(function (p) {
    if (p && p.pageId != null) byPage.set(Number(p.pageId), p);
  });

  window.LOCAL_BY_PAGE = byPage;
  window.LOCAL_HIDDEN_PAGES = Array.isArray(snapshot.hiddenPages) && snapshot.hiddenPages.length
    ? snapshot.hiddenPages.slice()
    : [7];

  /* صفحهٔ موردنظر برای نمایش (کپی مستقل؛ ویرایش ساختار داده نباید snapshot را دست بزند) */
  window.LOCAL_PAGE = function (n) {
    var p = byPage.get(Number(n));
    if (!p) return {};
    var copy;
    try { copy = JSON.parse(JSON.stringify(p)); } catch (_) { copy = Object.assign({}, p); }
    copy.pageId = Number(n);
    return copy;
  };

  /* همهٔ صفحه‌های snapshot به‌شکل رکوردهای جست‌وجو */
  window.LOCAL_RECORDS = function () {
    return Array.from(byPage.values()).map(function (p) {
      var copy;
      try { copy = JSON.parse(JSON.stringify(p)); } catch (_) { copy = Object.assign({}, p); }
      copy.pageId = Number(p.pageId);
      return copy;
    });
  };

  window.LOCAL_INFO = {
    generatedAt: snapshot.generatedAt || '',
    pageCount: pages.length
  };

  /* --- سرویس ابری کاملاً خاموش ------------------------------------------- */
  var offline = function () {
    return Object.assign(new Error('local build: offline'), { code: 'local_mode' });
  };
  window.getSupabaseClient = function () { throw offline(); };
  ['supabaseCurrentUser', 'supabaseLogin', 'supabaseRegister', 'supabaseLogout',
   'supabaseUpdateProfile', 'supabaseSession', 'supabasePhotoThumbnail'].forEach(function (name) {
    if (typeof window[name] !== 'function') window[name] = function () { return Promise.reject(offline()); };
  });

  /* --- قفل ویرایش: هر عنصر قابل‌ویرایشی که روشن شود، خاموش می‌شود ---------- */
  var SEARCH_SELECTOR = '#companySearchInput, .cs-editor';

  function lockEditors(root) {
    var holder = root && root.querySelectorAll ? root : document;
    holder.querySelectorAll('[contenteditable="true"]').forEach(function (el) {
      if (el.matches && el.matches(SEARCH_SELECTOR)) return; // کادر جست‌وجو باید کار کند
      el.setAttribute('contenteditable', 'false');
      el.setAttribute('aria-readonly', 'true');
    });
    holder.querySelectorAll('[data-text-tools]').forEach(function (el) {
      if (!el.closest || !el.closest('.text-toolbox')) return;
      el.closest('.text-toolbox').hidden = true;
    });
  }

  function installGuard() {
    lockEditors(document);
    if (!('MutationObserver' in window)) return;
    var queued = false;
    var observer = new MutationObserver(function (records) {
      var relevant = false;
      for (var i = 0; i < records.length && !relevant; i++) {
        var r = records[i];
        if (r.type === 'attributes' && r.attributeName === 'contenteditable') relevant = true;
        else if (r.type === 'childList' && (r.addedNodes.length || r.removedNodes.length)) relevant = true;
      }
      if (!relevant || queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; lockEditors(document); });
    });
    observer.observe(document.documentElement, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['contenteditable']
    });
  }

  /* --- نشان «فقط مشاهده» + عنوان صفحه ----------------------------------- */
  function badgeHtml() {
    var gen = window.LOCAL_INFO.generatedAt ? new Date(window.LOCAL_INFO.generatedAt) : null;
    var date = gen ? gen.toLocaleDateString(document.documentElement.lang === 'en' ? 'en-GB' : 'fa-IR') : '';
    var fa = 'نسخهٔ محلی — فقط مشاهده و جست‌وجو' + (date ? ' · ' + date : '');
    var en = 'Local copy — view & search only' + (date ? ' · ' + date : '');
    return '<span class="local-badge-dot" aria-hidden="true"></span>' +
      '<span class="local-badge-fa">' + fa + '</span>' +
      '<span class="local-badge-en">' + en + '</span>';
  }

  function buildBadge() {
    if (document.querySelector('.local-badge')) return;
    var el = document.createElement('div');
    el.className = 'local-badge';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = badgeHtml();
    document.body.append(el);
    var lang = document.documentElement.lang === 'en' ? 'en' : 'fa';
    el.dataset.lang = lang;
    if ('MutationObserver' in window) {
      new MutationObserver(function () {
        el.dataset.lang = document.documentElement.lang === 'en' ? 'en' : 'fa';
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }
  }

  function start() {
    installGuard();
    buildBadge();
    document.documentElement.dataset.readonly = 'true';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
