/* admin.js — لوحة إدارة واحدة لكل المواقع، بتتبني من SCHEMA */
(function () {
  'use strict';
  var M = window.SITE_META || {};
  var SCHEMA = window.SCHEMA || {};
  var state = null;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function getPath(o, p) {
    var parts = p.split('.'), i;
    for (i = 0; i < parts.length; i++) { if (o == null) return undefined; o = o[parts[i]]; }
    return o;
  }
  function setPath(o, p, v) {
    var parts = p.split('.'), i;
    for (i = 0; i < parts.length - 1; i++) {
      if (o[parts[i]] == null || typeof o[parts[i]] !== 'object') o[parts[i]] = {};
      o = o[parts[i]];
    }
    o[parts[parts.length - 1]] = v;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function toast(msg, bad) {
    var t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.className = 'toast'; }, 3200);
  }

  /* ---------- الدخول ---------- */
  function boot() {
    $('#site-name').textContent = M.title || M.site;
    if ($('#site-name2')) $('#site-name2').textContent = M.title || M.site;
    if (window.Cloud.session()) showEditor();
    $('#login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var pw = $('#pw').value.trim();
      if (!pw) return;
      $('#login-btn').disabled = true;
      $('#login-btn').textContent = 'بيدخل...';
      window.Cloud.signIn(pw).then(function () {
        $('#pw').value = '';
        showEditor();
      }).catch(function (err) {
        toast(err.message || 'كلمة السر غلط', true);
      }).then(function () {
        $('#login-btn').disabled = false;
        $('#login-btn').textContent = 'دخول';
      });
    });
    $('#logout').addEventListener('click', function () {
      window.Cloud.signOut();
      location.reload();
    });
  }

  function showEditor() {
    $('#login').hidden = true;
    $('#app').hidden = false;
    window.Cloud.pull().then(function (saved) {
      state = window.mergeData(clone(window.DEFAULTS || {}), saved || {});
      render();
    }).catch(function (err) {
      toast('مش عارف يجيب البيانات: ' + err.message, true);
      state = clone(window.DEFAULTS || {});
      render();
    });
  }

  /* ---------- الرسم ---------- */
  function field(f, value, path) {
    var id = 'f_' + path.replace(/[^a-z0-9]/gi, '_');
    var v = value == null ? '' : value;
    if (f.t === 'area') {
      return '<label class="fld"><span>' + esc(f.l) + '</span><textarea id="' + id + '" data-path="' + path + '" rows="3">' + esc(v) + '</textarea></label>';
    }
    if (f.t === 'img') {
      return '<label class="fld imgfld"><span>' + esc(f.l) + '</span>' +
        '<div class="imgrow"><img id="' + id + '_prev" src="' + esc(v) + '" alt="">' +
        '<div class="imgbtns"><input type="file" accept="image/*" id="' + id + '_file" data-up="' + path + '" hidden>' +
        '<button type="button" class="btn small" data-pick="' + id + '_file">ارفع صورة</button>' +
        '<input type="text" id="' + id + '" data-path="' + path + '" value="' + esc(v) + '" placeholder="رابط الصورة"></div></div></label>';
    }
    if (f.t === 'num') {
      return '<label class="fld"><span>' + esc(f.l) + '</span><input type="number" inputmode="numeric" id="' + id + '" data-path="' + path + '" value="' + esc(v) + '"></label>';
    }
    if (f.t === 'color') {
      return '<label class="fld"><span>' + esc(f.l) + '</span><input type="color" id="' + id + '" data-path="' + path + '" value="' + esc(v || '#000000') + '"></label>';
    }
    if (f.t === 'csv') {
      var txt = Array.isArray(v) ? v.join(', ') : v;
      return '<label class="fld"><span>' + esc(f.l) + '</span><input type="text" id="' + id + '" data-path="' + path + '" data-csv="1" value="' + esc(txt) + '"></label>';
    }
    return '<label class="fld"><span>' + esc(f.l) + '</span><input type="text" id="' + id + '" data-path="' + path + '" value="' + esc(v) + '"></label>';
  }

  function render() {
    var html = '';
    /* بيانات المحل */
    html += '<section class="card"><h2>بيانات المحل</h2><div class="grid">';
    (SCHEMA.brand || []).forEach(function (f) {
      html += field(f, getPath(state, 'brand.' + f.k), 'brand.' + f.k);
    });
    html += '</div></section>';

    /* المنتجات */
    if (SCHEMA.products) {
      var pf = SCHEMA.products.fields || [];
      html += '<section class="card"><div class="cardhead"><h2>' + esc(SCHEMA.products.l || 'المنتجات') +
        '</h2><button class="btn" data-add="products">+ أضف منتج</button></div>' +
        '<p class="hint">' + esc(SCHEMA.products.hint || '') + '</p><div id="products" class="items">';
      (state.products || []).forEach(function (p, i) {
        html += '<div class="item" data-idx="' + i + '"><div class="itemhead"><strong>' + esc(p.name || 'منتج جديد') +
          '</strong><div class="rowbtns"><button class="btn small ghost" data-up1="' + i + '">▲</button>' +
          '<button class="btn small ghost" data-down="' + i + '">▼</button>' +
          '<button class="btn small danger" data-del="products:' + i + '">حذف</button></div></div><div class="grid">';
        pf.forEach(function (f) {
          html += field(f, p[f.k], 'products.' + i + '.' + f.k);
        });
        html += '</div></div>';
      });
      html += '</div></section>';
    }

    /* الشحن */
    if (SCHEMA.shipping) {
      var sf = SCHEMA.shipping.fields || [];
      html += '<section class="card"><div class="cardhead"><h2>' + esc(SCHEMA.shipping.l || 'الشحن') +
        '</h2><button class="btn" data-add="shipping">+ أضف سطر</button></div><div class="items">';
      (state.shipping || []).forEach(function (s, i) {
        html += '<div class="item"><div class="grid">';
        sf.forEach(function (f) { html += field(f, s[f.k], 'shipping.' + i + '.' + f.k); });
        html += '</div><button class="btn small danger" data-del="shipping:' + i + '">حذف</button></div>';
      });
      html += '</div></section>';
    }

    /* الأقسام */
    (SCHEMA.lists || []).forEach(function (L) {
      html += '<section class="card"><div class="cardhead"><h2>' + esc(L.l) + '</h2>' +
        '<button class="btn" data-add="' + L.k + '">+ ' + esc(L.add || 'أضف') + '</button></div>' +
        (L.hint ? '<p class="hint">' + esc(L.hint) + '</p>' : '') + '<div class="items">';
      (state[L.k] || []).forEach(function (it, i) {
        html += '<div class="item"><div class="grid">';
        L.fields.forEach(function (f) { html += field(f, it[f.k], L.k + '.' + i + '.' + f.k); });
        html += '</div><button class="btn small danger" data-del="' + L.k + ':' + i + '">حذف</button></div>';
      });
      html += '</div></section>';
    });

    /* الإعدادات */
    if (SCHEMA.settings) {
      html += '<section class="card"><h2>إعدادات</h2><div class="grid">';
      SCHEMA.settings.forEach(function (f) { html += field(f, getPath(state, 'settings.' + f.k), 'settings.' + f.k); });
      html += '</div></section>';
    }

    $('#panels').innerHTML = html;
    wire();
  }

  function wire() {
    $$('[data-path]').forEach(function (el) {
      var ev = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(ev, function () {
        var p = el.getAttribute('data-path');
        var v = el.value;
        if (el.getAttribute('data-csv')) v = v.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        if (el.type === 'number') v = v === '' ? '' : Number(v);
        setPath(state, p, v);
        if (el.type === 'color') document.documentElement.style.setProperty('--accent', v);
      });
    });
    $$('[data-pick]').forEach(function (b) {
      b.addEventListener('click', function () { $('#' + b.getAttribute('data-pick')).click(); });
    });
    $$('[data-up]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var p = inp.getAttribute('data-up');
        toast('بيرفع الصورة...');
        window.Cloud.upload(f).then(function (url) {
          setPath(state, p, url);
          var t = $('#' + inp.id.replace('_file', ''));
          if (t) t.value = url;
          var pr = $('#' + inp.id.replace('_file', '_prev'));
          if (pr) pr.src = url;
          toast('الصورة اترفعت. اضغط حفظ.');
        }).catch(function (err) { toast('الرفع فشل: ' + err.message, true); });
      });
    });
    $$('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-add');
        if (!state[k]) state[k] = [];
        if (k === 'products') {
          var it = {};
          ((SCHEMA.products && SCHEMA.products.fields) || []).forEach(function (f) { it[f.k] = ''; });
          if ('name' in it) it.name = 'منتج جديد';
          if ('title' in it) it.title = 'عمل جديد';
          state[k].push(it);
        }
        else if (k === 'shipping') state[k].push({ label: 'توصيل', price: 0, note: '' });
        else state[k].push({});
        render();
      });
    });
    $$('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-del').split(':');
        state[v[0]].splice(Number(v[1]), 1);
        render();
      });
    });
    $$('[data-up1]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-up1'));
        if (i < 1) return;
        var a = state.products[i - 1]; state.products[i - 1] = state.products[i]; state.products[i] = a;
        render();
      });
    });
    $$('[data-down]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-down'));
        if (i >= state.products.length - 1) return;
        var a = state.products[i + 1]; state.products[i + 1] = state.products[i]; state.products[i] = a;
        render();
      });
    });
  }

  function save() {
    var btn = $('#save');
    btn.disabled = true;
    btn.textContent = 'بيحفظ...';
    window.Cloud.push(state).then(function () {
      toast('اتحفظ. التعديل ظاهر للزوار دلوقتي.');
    }).catch(function (err) {
      toast('الحفظ فشل: ' + err.message, true);
    }).then(function () {
      btn.disabled = false;
      btn.textContent = 'حفظ';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    boot();
    $('#save').addEventListener('click', save);
    $('#view').addEventListener('click', function () { window.open('./', '_blank'); });
    window.addEventListener('beforeunload', function (e) {
      if (state && $('#app') && !$('#app').hidden) { e.preventDefault(); e.returnValue = ''; }
    });
  });
})();
