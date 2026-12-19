/* طبقة السحابة — بيانات الموقع بتتحفظ في Supabase وبتظهر لكل الزوار، مش على جهاز واحد */
(function () {
  'use strict';
  var SITE = 'naqsh-bahari';
  var KEY = 'naqsh_store_v2';
  var SUPA = 'https://synmqwwtpxarffkrhpkz.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN5bm1xd3d0cHhhcmZma3JocGt6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1OTgzNzgsImV4cCI6MjExMzE3NDM3OH0.g0cvCsb8FfA7zJPsgdCg65FKiLKEyB9eb1SM6FUKVHQ';
  var SESS = 'cloud_sess_v1';
  var OWNER_EMAIL = 'owner@rimzo.shop';
  var isAdmin = /admin\.html$/.test(location.pathname);
  var rowUrl = SUPA + '/rest/v1/site_data?site_id=eq.' + encodeURIComponent(SITE) + '&key=eq.' + encodeURIComponent(KEY);

  /* ---------- بنجيب بيانات المحل من السحابة قبل ما الصفحة (أو اللوحة) تقرا ---------- */
  function hydrate() {
    try {
      var x = new XMLHttpRequest();
      x.open('GET', rowUrl + '&select=value', false);
      x.setRequestHeader('apikey', ANON);
      x.setRequestHeader('Authorization', 'Bearer ' + ANON);
      x.send();
      if (x.status === 200) {
        var rows = JSON.parse(x.responseText || '[]');
        if (rows.length && rows[0].value) {
          var v = rows[0].value;
          localStorage.setItem(KEY, typeof v === 'string' ? v : JSON.stringify(v));
        }
      }
    } catch (e) {}
  }
  hydrate();
  if (!isAdmin) return;

  /* ---------- لوحة التحكم: كل حفظ بيتبعت للسحابة ---------- */
  function sess() { try { return JSON.parse(localStorage.getItem(SESS) || 'null'); } catch (e) { return null; } }
  function setSess(j) {
    localStorage.setItem(SESS, JSON.stringify({
      access_token: j.access_token, refresh_token: j.refresh_token,
      expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || ''
    }));
  }
  function clearSess() { localStorage.removeItem(SESS); }

  function token() {
    var s = sess();
    if (!s || !s.access_token) return null;
    if (s.expires_at && Date.now() > s.expires_at - 60000) return null;
    return s.access_token;
  }
  function refresh() {
    var s = sess();
    if (!s || !s.refresh_token) return Promise.reject(new Error('لازم تدخل تاني'));
    return fetch(SUPA + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) { clearSess(); throw new Error('لازم تدخل تاني'); } setSess(j); }); });
  }

  function push() {
    var raw = localStorage.getItem(KEY);
    if (!raw) return Promise.resolve();
    var val;
    try { val = JSON.parse(raw); } catch (e) { return Promise.resolve(); }
    function send(tok) {
      return fetch(SUPA + '/rest/v1/site_data?on_conflict=site_id,key', {
        method: 'POST',
        headers: {
          apikey: ANON, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify([{ site_id: SITE, key: KEY, value: val, updated_at: new Date().toISOString() }])
      }).then(function (r) {
        if (r.status === 401) { return refresh().then(function () { return send(token()); }); }
        if (!r.ok) return r.text().then(function (t) { throw new Error('مش قادر ينشر: ' + t.slice(0, 120)); });
        badge('اتنشر على الموقع ✓', true);
      });
    }
    var t = token();
    if (!t) return refresh().then(function () { return send(token()); }).catch(function (e) { badge(e.message, false); });
    return send(t).catch(function (e) { badge(e.message, false); });
  }

  var timer = null, badgeEl = null;
  function badge(msg, ok) {
    if (!badgeEl) {
      badgeEl = document.createElement('div');
      badgeEl.style.cssText = 'position:fixed;bottom:16px;left:16px;z-index:9999;background:' + (ok ? '#2F5D3A' : '#B23A2E') + ';color:#fff;font:700 13px/1.4 system-ui;padding:8px 14px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.2)';
      document.body.appendChild(badgeEl);
    }
    badgeEl.textContent = msg;
    badgeEl.style.display = 'block';
    clearTimeout(badgeEl._t);
    badgeEl._t = setTimeout(function () { badgeEl.style.display = 'none'; }, 2600);
  }

  var origSet = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function (k, v) {
    origSet(k, v);
    if (k !== KEY) return;
    clearTimeout(timer);
    timer = setTimeout(function () { push(); }, 700);
  };

  /* ---------- شريط دخول صاحب المحل ---------- */

  /* لو الدخول للسحابة نجح واللوحة لسه مقفولة، بنكمّل الدخول تلقائي */
  function autoRetryGate() {
    var tries = 0;
    (function tick() {
      tries++;
      var pw = Array.prototype.slice.call(document.querySelectorAll('input[type=password]')).filter(function (i) {
        return i.offsetParent !== null;
      })[0];
      if (!pw || !token()) return;
      var form = pw.closest('form');
      var btn = form ? form.querySelector('button, input[type=submit]') : null;
      if (!btn) {
        btn = Array.prototype.slice.call(document.querySelectorAll('button, input[type=submit]')).filter(function (b) {
          return b.offsetParent !== null && /دخول/i.test(b.textContent || b.value || '');
        })[0];
      }
      if (btn) btn.click();
      if (tries < 4) setTimeout(tick, 700);
    })();
  }


  var loggingIn = false, tried = {};
  function cloudLogin(pw) {
    if (!pw) return Promise.resolve(false);
    if (loggingIn) return Promise.resolve(false);
    if (tried[pw]) return Promise.resolve(false);
    tried[pw] = 1; loggingIn = true;
    return fetch(SUPA + '/auth/v1/token?grant_type=password', {
      method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: OWNER_EMAIL, password: pw })
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error('كلمة السر غلط');
        setSess(j);
        var b = document.getElementById('cloudLogin'); if (b) b.remove();
        document.body.style.paddingTop = '';
        badge('مربوط بالسحابة ✓ أي تعديل هينشر على الموقع', true);
        autoRetryGate();
        return true;
      });
    }).catch(function (e) {
      var err = document.getElementById('cloudErr'); if (err) err.textContent = e.message;
      return false;
    }).then(function (ok) { loggingIn = false; return ok; });
  }

  function loginBar() {
    if (document.getElementById('cloudLogin')) return;
    var bar = document.createElement('div');
    bar.id = 'cloudLogin';
    bar.style.cssText = 'position:fixed;top:0;right:0;left:0;z-index:9998;background:#1F1B16;color:#fff;padding:10px 12px;display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;font:14px system-ui';
    bar.innerHTML = '<span style="opacity:.8">اكتب كلمة السر عشان التعديلات تنشر على الموقع</span>' +
      '<input id="cloudPw" type="password" placeholder="كلمة السر" autocomplete="current-password" style="padding:8px 10px;border-radius:8px;border:0;font:14px system-ui;min-width:160px">' +
      '<button id="cloudGo" type="button" style="padding:8px 16px;border-radius:8px;border:0;background:#C08A5A;color:#fff;font:700 14px system-ui;cursor:pointer">دخول</button>' +
      '<span id="cloudErr" style="color:#FFB4A8"></span>';
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.style.paddingTop = '56px';
    document.getElementById('cloudGo').onclick = function () {
      var pw = document.getElementById('cloudPw').value;
      var err = document.getElementById('cloudErr'); if (err) err.textContent = '';
      cloudLogin(pw);
    };
  }

  /* لو المستخدم كتب الباسورد في خانة اللوحة نفسها، بنستخدمه للسحابة كمان من غير ما نطلب مرتين */
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.type === 'password' && t.value && t.value.length >= 4 && !token()) cloudLogin(t.value);
  }, true);

  window.CLOUD = { has: function () { return !!token(); }, login: cloudLogin };
  if (!token()) loginBar();
  else badge('مربوط بالسحابة ✓', true);
})();
