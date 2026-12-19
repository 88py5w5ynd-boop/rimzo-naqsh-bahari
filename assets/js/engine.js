/* engine.js — نفس المنطق في كل المواقع: بيانات من Supabase + localStorage، وربط النصوص، وأنيميشن */
(function () {
  'use strict';
  var M = window.SITE_META || {};
  var SUPA = 'https://synmqwwtpxarffkrhpkz.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN5bm1xd3d0cHhhcmZma3JocGt6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1OTgzNzgsImV4cCI6MjExMzE3NDM3OH0.g0cvCsb8FfA7zJPsgdCg65FKiLKEyB9eb1SM6FUKVHQ';
  var KEY = M.key;
  var DEF = window.DEFAULTS || {};

  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function merge(base, over) {
    if (Array.isArray(base)) return Array.isArray(over) ? over : base;
    if (isObj(base)) {
      var out = {}, k;
      for (k in base) out[k] = base[k];
      if (isObj(over)) for (k in over) out[k] = (k in base) ? merge(base[k], over[k]) : over[k];
      return out;
    }
    return (over === undefined || over === null) ? base : over;
  }
  window.mergeData = merge;

  var DATA = merge(DEF, {});
  try {
    var cached = localStorage.getItem(KEY);
    if (cached) DATA = merge(DEF, JSON.parse(cached));
  } catch (e) {}
  window.DATA = DATA;

  function pullCloud(done) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
    fetch(SUPA + '/rest/v1/site_data?site_id=eq.' + encodeURIComponent(M.site) +
      '&key=eq.' + encodeURIComponent(KEY) + '&select=value',
      { headers: { apikey: ANON, Authorization: 'Bearer ' + ANON }, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (rows) {
        clearTimeout(timer);
        if (!rows || !rows.length || !rows[0].value) return done(false);
        var v = rows[0].value;
        var obj = typeof v === 'string' ? JSON.parse(v) : v;
        var next = merge(DEF, obj);
        var changed = JSON.stringify(next) !== JSON.stringify(DATA);
        DATA = next; window.DATA = next;
        try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch (e) {}
        done(changed);
      })
      .catch(function () { clearTimeout(timer); done(false); });
  }

  function get(path) {
    var p = String(path).split('.'), o = DATA, i;
    for (i = 0; i < p.length; i++) { if (o === null || o === undefined) return ''; o = o[p[i]]; }
    return (o === null || o === undefined) ? '' : o;
  }
  window.dget = get;

  window.money = function (n) {
    n = Number(n) || 0;
    return n.toLocaleString('en-US');
  };
  window.waLink = function (text) {
    var num = String(get('brand.whatsapp') || '').replace(/[^0-9]/g, '');
    return 'https://wa.me/' + num + (text ? '?text=' + encodeURIComponent(text) : '');
  };
  window.telLink = function () {
    return 'tel:' + String(get('brand.phone') || '').replace(/[^0-9+]/g, '');
  };

  function bind(root) {
    root = root || document;
    var i, els;
    els = root.querySelectorAll('[data-edit]');
    for (i = 0; i < els.length; i++) els[i].textContent = get(els[i].getAttribute('data-edit'));
    els = root.querySelectorAll('[data-html]');
    for (i = 0; i < els.length; i++) {
      els[i].innerHTML = String(get(els[i].getAttribute('data-html'))).split('\n')
        .filter(function (s) { return s.trim(); })
        .map(function (p) { return '<p>' + p + '</p>'; }).join('');
    }
    els = root.querySelectorAll('[data-img]');
    for (i = 0; i < els.length; i++) {
      var v = get(els[i].getAttribute('data-img'));
      if (!v) continue;
      if (els[i].tagName === 'IMG') els[i].src = v; else els[i].style.backgroundImage = 'url("' + v + '")';
    }
    els = root.querySelectorAll('[data-wa]');
    for (i = 0; i < els.length; i++) els[i].href = window.waLink(els[i].getAttribute('data-wa') || '');
    els = root.querySelectorAll('[data-tel]');
    for (i = 0; i < els.length; i++) els[i].href = window.telLink();
    els = root.querySelectorAll('[data-ig]');
    for (i = 0; i < els.length; i++) if (get('brand.insta')) els[i].href = get('brand.insta');
    var bar = document.querySelector('[data-announce]');
    if (bar) {
      var ann = get('settings.announcement');
      if (ann) { bar.textContent = ann; bar.hidden = false; } else { bar.hidden = true; }
    }
    var yr = document.querySelector('[data-year]');
    if (yr) yr.textContent = new Date().getFullYear();
    var acc = get('settings.accent'), acc2 = get('settings.accent2');
    if (acc) document.documentElement.style.setProperty('--accent', acc);
    if (acc2) document.documentElement.style.setProperty('--accent2', acc2);
    if (get('brand.name')) document.title = get('brand.name') + ' — ' + get('brand.tag');
  }
  window.bindSite = bind;

  window.renderList = function (path, target, tpl) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    var items = get(path);
    if (!Array.isArray(items)) items = [];
    el.innerHTML = items.map(function (it, i) { return tpl(it, i); }).join('');
  };

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.prefersReduced = !!reduce;

  function revealInit() {
    var els = [].slice.call(document.querySelectorAll('.rv'));
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach(function (e) { e.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    els.forEach(function (e) { io.observe(e); });
  }

  function counters() {
    var els = [].slice.call(document.querySelectorAll('[data-count]'));
    if (!els.length) return;
    function run(el) {
      var to = parseFloat(el.getAttribute('data-count')) || 0;
      var suf = el.getAttribute('data-suffix') || '';
      if (reduce) { el.textContent = to.toLocaleString('en-US') + suf; return; }
      var t0 = null, dur = 1100;
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * e).toLocaleString('en-US') + suf;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    if (!('IntersectionObserver' in window)) { els.forEach(run); return; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.4 });
    els.forEach(function (e) { io.observe(e); });
  }

  function parallax() {
    var els = [].slice.call(document.querySelectorAll('[data-parallax]'));
    if (!els.length || reduce) return;
    var ticking = false;
    function upd() {
      var vh = window.innerHeight;
      els.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        var sp = parseFloat(el.getAttribute('data-parallax')) || 0.07;
        var off = (r.top + r.height / 2 - vh / 2) * sp;
        el.style.transform = 'translate3d(0,' + (-off).toFixed(1) + 'px,0)';
      });
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(upd); }
    }, { passive: true });
    upd();
  }

  function chrome() {
    var h = document.querySelector('[data-header]');
    if (h) {
      var on = function () { h.classList.toggle('stuck', window.scrollY > 20); };
      window.addEventListener('scroll', on, { passive: true });
      on();
    }
    var btn = document.querySelector('[data-nav-toggle]');
    var nav = document.querySelector('[data-nav]');
    if (btn && nav) {
      btn.addEventListener('click', function () {
        var o = nav.classList.toggle('open');
        btn.setAttribute('aria-expanded', o ? 'true' : 'false');
        document.body.classList.toggle('nav-open', o);
      });
      [].forEach.call(nav.querySelectorAll('a'), function (a) {
        a.addEventListener('click', function () {
          nav.classList.remove('open');
          document.body.classList.remove('nav-open');
        });
      });
    }
  }

  function orderForm() {
    var f = document.querySelector('[data-order]');
    if (!f) return;
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var lines = [f.getAttribute('data-order') || 'طلب من الموقع'];
      [].forEach.call(f.querySelectorAll('input,select,textarea'), function (el) {
        if (!el.name) return;
        var v = (el.value || '').trim();
        if (!v) return;
        lines.push((el.getAttribute('data-label') || el.name) + ': ' + v);
      });
      window.open(window.waLink(lines.join('\n')), '_blank');
    });
  }

  function copyYear() {
    var y = document.querySelector('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
  }

  function paint() {
    bind();
    if (window.afterBind) window.afterBind();
    revealInit();
    counters();
    parallax();
  }

  document.addEventListener('DOMContentLoaded', function () {
    paint();
    chrome();
    orderForm();
    copyYear();
    pullCloud(function (changed) { if (changed) paint(); });
  });

  window.Cloud = {
    signIn: function (pw) {
      return fetch(SUPA + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { apikey: ANON, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: M.owner, password: pw })
      }).then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok) throw new Error(j.error_description || j.msg || 'كلمة السر غلط');
          localStorage.setItem('rimzo_sess', JSON.stringify({
            access_token: j.access_token, refresh_token: j.refresh_token,
            expires_at: Date.now() + (j.expires_in || 3600) * 1000
          }));
          return j;
        });
      });
    },
    signOut: function () { localStorage.removeItem('rimzo_sess'); },
    session: function () {
      try {
        var s = JSON.parse(localStorage.getItem('rimzo_sess') || 'null');
        if (!s || !s.access_token) return null;
        if (s.expires_at && Date.now() > s.expires_at - 60000) return null;
        return s;
      } catch (e) { return null; }
    },
    refresh: function () {
      var s = null;
      try { s = JSON.parse(localStorage.getItem('rimzo_sess') || 'null'); } catch (e) {}
      if (!s || !s.refresh_token) return Promise.reject(new Error('لازم تدخل تاني'));
      return fetch(SUPA + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: s.refresh_token })
      }).then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok) { localStorage.removeItem('rimzo_sess'); throw new Error('لازم تدخل تاني'); }
          localStorage.setItem('rimzo_sess', JSON.stringify({
            access_token: j.access_token, refresh_token: j.refresh_token,
            expires_at: Date.now() + (j.expires_in || 3600) * 1000
          }));
        });
      });
    },
    pull: function () {
      return fetch(SUPA + '/rest/v1/site_data?site_id=eq.' + encodeURIComponent(M.site) +
        '&key=eq.' + encodeURIComponent(KEY) + '&select=value',
        { headers: { apikey: ANON, Authorization: 'Bearer ' + ANON } })
        .then(function (r) { return r.json(); })
        .then(function (rows) {
          if (!rows || !rows.length || !rows[0].value) return null;
          var v = rows[0].value;
          return typeof v === 'string' ? JSON.parse(v) : v;
        });
    },
    push: function (data) {
      var self = this;
      var s = this.session();
      if (!s) return this.refresh().then(function () { return self.push(data); });
      return fetch(SUPA + '/rest/v1/site_data?on_conflict=site_id,key', {
        method: 'POST',
        headers: {
          apikey: ANON, Authorization: 'Bearer ' + s.access_token,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify([{ site_id: M.site, key: KEY, value: data, updated_at: new Date().toISOString() }])
      }).then(function (r) {
        if (r.status === 401) return self.refresh().then(function () { return self.push(data); });
        if (!r.ok) return r.text().then(function (tx) { throw new Error(tx.slice(0, 160)); });
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
      });
    },
    upload: function (file) {
      var self = this;
      return new Promise(function (res, rej) {
        var img = new Image();
        img.onload = function () {
          var w = img.width, h = img.height, sc = Math.min(1, 1500 / Math.max(w, h));
          var cv = document.createElement('canvas');
          cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) {
            if (!b) return rej(new Error('الصورة مش مقروءة'));
            var name = M.site + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.jpg';
            var go = function () {
              var s = self.session();
              if (!s) return self.refresh().then(go).catch(rej);
              fetch(SUPA + '/storage/v1/object/product-images/' + name, {
                method: 'POST',
                headers: {
                  apikey: ANON, Authorization: 'Bearer ' + s.access_token,
                  'Content-Type': 'image/jpeg', 'x-upsert': 'true'
                },
                body: b
              }).then(function (r) {
                if (r.status === 401) return self.refresh().then(go).catch(rej);
                if (!r.ok) return r.text().then(function (tx) { rej(new Error(tx.slice(0, 140))); });
                res(SUPA + '/storage/v1/object/public/product-images/' + name);
              }).catch(rej);
            };
            go();
          }, 'image/jpeg', 0.82);
        };
        img.onerror = function () { rej(new Error('الصورة مش مقروءة')); };
        img.src = URL.createObjectURL(file);
      });
    }
  };
})();
